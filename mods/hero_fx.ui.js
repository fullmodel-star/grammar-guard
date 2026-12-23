// 外掛：hero_fx（畫面端）— 疾風弓手、冰雪法師、森林精靈共用的三級絕招演出、
//   三位的普攻投射物（箭／冰晶／葉片）、樹靈造型、回血、夥伴版騎士與森林精靈的特效。⑤演出組的檔；合約 mods/CONTRACT_hero.md §11。2026-11-29
// 只畫演出，不改任何遊戲數值：傷害、控場、回血、樹靈全部由引擎端（mods/hero_*.js、hero_core.js）決定。
// 全部 Canvas 2D 自繪（不用圖檔／字型／emoji）；音效沿用 TGUI.beep（尊重靜音）。美術檔（art/*-art.js）有載入就用 ART.drawDeer／drawTreeSpirit／*_FX，沒載入有退路。
//
// ───────────── 介面（window.HeroFX；有 TGUI 時也掛在 TGUI.heroFx）─────────────
//   event(ev, G, run)    引擎事件：heroUlt／slash（只處理弓手、法師、精靈）／spirit／heroHeal／cmpWall／cmpSpirit／弓手追加箭（chain 帶 elf）／
//                        樹靈出手的 chain／spiritHit／elfCrit／mageCrit／mageShard／mageHeart；其他事件一律忽略（騎士不受影響）
//   update(realDt, G)    每幀推進（真實秒數）｜drawGround(ctx, G)｜drawTop(ctx, G, run)｜allyDraw(ctx, ally, G) → true＝樹靈畫好了
//   timeScale()          0＝短停格、0.25＝傳說級慢動作、1＝平常｜cameraTransform()＝拉近與震動（沒有＝null）
//   busy()               絕招大字演出中（手感外掛的中央橫幅這段時間暫停）｜casting(idx)＝這位英雄正在放招（給美術的施放姿勢）
//   ownsSlash(ev, G)     true＝這個普攻事件由本檔畫投射物（index.html 可以不畫預設的白色斜線）
//   ownsEvent(ev, G)     同上，再加弓手追加箭與樹靈出手的 chain 事件（index.html 可以不畫預設的藍白閃電線）
//   reset()／create(cfg)（獨立實例，測試與預覽用）｜stats、MAX_P、MAX_S
//
// ───────────── heroUlt 事件（欄位缺了也不會當掉，缺什麼就自己推）─────────────
//   必要：{ k:"heroUlt", ult }；有就用：hero, hit, castId, x, y, targets:[{x,y,id}], text
//   選用（引擎端給了畫面更準）：dur（持續秒：連射／暴風雪／祝福）、cx＋cy＋radius（暴風雪範圍）、from＋to（穿雲一箭的線；舊名 x2＋y2 也收）、
//     route／allRoutes（箭雨、萬獸奔騰的路線）、armorTime（冰晶爆裂破甲秒數）、text（冰封用它決定字念到哪一級；連射用它決定彈射浮現哪個字）
//   持續類效果用遊戲時間 G.time 計時（加速時跟著變短）；一次性的演出用真實時間。
//
// ───────────── 效能與無障礙 ─────────────
//   粒子固定物件池 MAX_P＝140（省電時 70）、投射物 MAX_S＝24，都重複使用；光暈是 64px 快取貼圖。
//   quality＝"auto"：繪圖多次超過 8ms 就切省電（粒子與雪花減量，關掉震動、閃光與大光暈），遊戲中維持省電。
//   文字（招式名、英文字）畫成快取貼圖（最多 48 張）。
//   prefers-reduced-motion：停用鏡頭、閃光、慢動作與文字彈跳，保留短停格、文字和基本光效。
(function (root) {
  "use strict";
  const W = root;
  const FW = 300, FH = 400, MAX_P = 140, MAX_S = 24, MAX_ARROWS = 36, MAX_AURA = 16;
  const PI = Math.PI, TAU = PI * 2;
  const INK = "#0c1122", GOLDL = "#F3D494";
  const FONT_EN = "'Segoe UI','Helvetica Neue',Arial,system-ui,sans-serif";
  const FONT_ZH = "'Microsoft JhengHei','PingFang TC','Noto Sans TC',system-ui,sans-serif";
  const SPIRIT_KIND = "treeSpirit";

  const fin = v => typeof v === "number" && isFinite(v);
  const num = (v, d) => fin(v) ? v : d;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, u) => a + (b - a) * u;
  const easeOut = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  const easeOutBack = u => { u = clamp(u, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
  const env = (t, a, b, fi, fo) => t < a || t > b ? 0 : Math.max(0, Math.min(1, fi > 0 ? (t - a) / fi : 1, fo > 0 ? (b - t) / fo : 1));
  const nowS = () => (W.performance && W.performance.now ? W.performance.now() : Date.now()) / 1000;
  // 固定雜湊亂數：同一個 i 每幀得到同一個值（雪花、落箭位置不需要另開陣列）
  const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // 顏色：收 "r,g,b" 或 "#rrggbb" → "r,g,b"
  function rgbOf(c, d) {
    if (typeof c === "string") {
      if (/^\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*$/.test(c)) return c;
      const m = /^#([0-9a-f]{6})$/i.exec(c);
      if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)).join(",");
    }
    return d;
  }
  const rgba = (rgb, a) => "rgba(" + rgb + "," + clamp(num(a, 0), 0, 1).toFixed(3) + ")";

  // ═════ 三位九招的規格（名稱與英文字以資料檔 TG.Hero.kit(id).cfg.ULTS 為準，這裡是缺資料時的退路）
  const HERO = {
    elf: { rgb: "170,255,140", flash: "200,255,160", title: "#d8ff9a", proj: "arrow" },
    mage: { rgb: "150,215,255", flash: "200,235,255", title: "#d4f2ff", proj: "ice" },
    sylph: { rgb: "175,255,150", flash: "215,255,180", title: "#ffd1e6", proj: "leaf" }
  };
  //   gap：字和字之間的符號（"→"＝詞形一路變化、"·"＝並列）；rise：字的大小一個比一個大
  const ULTS = {
    rain: { hero: "elf", name: "箭雨", words: ["down", "off", "out"], cols: ["#d8ff8a", "#ffe27a", "#8affd6"], gap: "·" },
    pierce: { hero: "elf", name: "穿雲一箭", words: ["through"], cols: ["#fff3b0"], gap: "·", along: true },
    volley: { hero: "elf", name: "疾風連射", words: ["in", "on", "at"], cols: ["#8affd6", "#d8ff8a", "#ffe27a"], gap: "→", dur: 8 },
    freeze: { hero: "mage", name: "冰封", words: ["cold", "colder", "coldest"], cols: ["#9fd8ff", "#d2efff", "#ffffff"], gap: "→", rise: true, byText: true },
    blizzard: { hero: "mage", name: "暴風雪", words: ["more", "most"], cols: ["#cdeeff", "#ffffff"], gap: "→", rise: true, dur: 6 },
    burst: { hero: "mage", name: "冰晶爆裂", words: ["the hardest"], cols: ["#ffffff"], gap: "·" },
    treeGuard: { hero: "sylph", name: "樹靈守衛", words: ["grow", "grew", "grown"], cols: ["#d8ff8a", "#9dff9a", "#ffe27a"], gap: "→" },
    blessing: { hero: "sylph", name: "森之祝福", words: ["may", "can", "will"], cols: ["#ffc8e4", "#d8ff8a", "#ffe27a"], gap: "·", dur: 6 },
    stampede: { hero: "sylph", name: "萬獸奔騰", words: ["run", "ran", "running"], cols: ["#ffe2a8", "#d8ff8a", "#9dffd6"], gap: "→" }
  };
  // 正式遊戲直接讀騎士規格。單獨載入外掛的預覽與測試也有同一組預設值。
  const TIERS = {
    1: { name: "普通", T: 0.85, stop: 0.05, zoom: 1.1, slow: 1, slowT: 0, flashA: 0.38, flashT: 0.12, shake: 5, shakeT: 0.22, parts: 24, cap: 28 },
    2: { name: "華麗", T: 0.9, stop: 0.10, zoom: 1.15, slow: 1, slowT: 0, flashA: 0.4, flashT: 0.12, shake: 8, shakeT: 0.3, parts: 40, cap: 48 },
    3: { name: "傳說", T: 1.6, stop: 0.15, zoom: 1.3, slow: 0.25, slowT: 0.5, flashA: 0.6, flashT: 0.15, shake: 12, shakeT: 0.35, parts: 80, cap: 96 }
  };
  const HIT_T = 0.16, WORD_STEP = 0.16, WORD_T = 1.22;

  function detectReduced() { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }

  // ═════ 放射貼圖快取（光暈、閃光、霜框）：沒有 document（node）就回 null，用退路畫法
  const SPR = {};
  function radialSprite(key, rgb, stops) {
    if (SPR[key]) return SPR[key];
    let c = null;
    try {
      if (typeof document !== "undefined") {
        c = document.createElement("canvas"); c.width = c.height = 64;
        const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        for (const [o, a] of stops) gr.addColorStop(o, "rgba(" + rgb + "," + a + ")");
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      }
    } catch (e) { c = null; }
    if (c) SPR[key] = c;
    return c;
  }

  // ═════ 形狀小工具（只用路徑）
  function leafPath(ctx, x, y, len, wd, ang) {
    const ux = Math.cos(ang), uy = Math.sin(ang), x0 = x - ux * len / 2, y0 = y - uy * len / 2, x1 = x + ux * len / 2, y1 = y + uy * len / 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x - uy * wd, y + ux * wd, x1, y1); ctx.quadraticCurveTo(x + uy * wd, y - ux * wd, x0, y0); ctx.closePath();
  }
  function diamond(ctx, x, y, len, wd, ang) {
    const ux = Math.cos(ang), uy = Math.sin(ang);
    ctx.beginPath(); ctx.moveTo(x + ux * len * 0.55, y + uy * len * 0.55); ctx.lineTo(x - uy * wd / 2, y + ux * wd / 2);
    ctx.lineTo(x - ux * len * 0.45, y - uy * len * 0.45); ctx.lineTo(x + uy * wd / 2, y - ux * wd / 2); ctx.closePath();
  }
  function flakePath(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + i * PI / 3, ux = Math.cos(a), uy = Math.sin(a);
      ctx.moveTo(x, y); ctx.lineTo(x + ux * r, y + uy * r);
      if (r > 3.5) for (const k of [-1, 1]) { const bx = x + ux * r * 0.55, by = y + uy * r * 0.55; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + k * 0.8) * r * 0.36, by + Math.sin(a + k * 0.8) * r * 0.36); }
    }
  }
  function heartPath(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.6, y - r * 0.1, x, y + r); ctx.closePath();
  }
  function shieldPath(ctx, x, y, w, h) {
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x + w / 2, y - h); ctx.lineTo(x + w / 2, y - h * 0.48);
    ctx.quadraticCurveTo(x + w / 2, y - h * 0.12, x, y); ctx.quadraticCurveTo(x - w / 2, y - h * 0.12, x - w / 2, y - h * 0.48); ctx.closePath();
  }
  function boxPath(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // 箭：(x,y)＝箭尖
  function arrowShape(ctx, x, y, ang, len, rgb, fletch, k) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, tx = x - ux * len, ty = y - uy * len;
    ctx.lineCap = "round";
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * k; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x - ux * 2, y - uy * 2); ctx.stroke();
    ctx.strokeStyle = "rgb(" + rgb + ")"; ctx.lineWidth = 1.2 * k; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + ux * 1.5 * k, y + uy * 1.5 * k); ctx.lineTo(x - ux * 4 * k + nx * 2.4 * k, y - uy * 4 * k + ny * 2.4 * k); ctx.lineTo(x - ux * 4 * k - nx * 2.4 * k, y - uy * 4 * k - ny * 2.4 * k); ctx.closePath();
    ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.strokeStyle = fletch; ctx.lineWidth = 1.3 * k; ctx.beginPath();
    for (const d of [0, 2.6 * k]) for (const s of [-1, 1]) { ctx.moveTo(tx + ux * d, ty + uy * d); ctx.lineTo(tx + ux * (d - 2.4 * k) + nx * s * 2.6 * k, ty + uy * (d - 2.4 * k) + ny * s * 2.6 * k); }
    ctx.stroke();
  }

  // 第三階演出：蓄勢 → 展開英雄印記 → 餘光散去。只讀取既有演出時間，不延長戰鬥。
  const SIGIL = { knight: ["#ffb73d","#fff1a0"], elf: ["#43dcb2","#d4fff1"],
    mage: ["#888dff","#bff6ff"], sylph: ["#a5ed66","#ffe3a6"] };
  function legend(c, id, x, y, time, still, lite) {
    const tint = SIGIL[id];
    if (!tint || !fin(x) || !fin(y) || time > 1.04) return;
    const t = still ? .44 : time;
    const a = env(t, 0, 1.04, .13, .45);
    if (a <= 0) return;
    const charge = easeOut(t / .31), lift = easeOut((t - .2) / .34);
    const release = easeOut((t - .56) / .46);
    const simple = lite || still || W.innerWidth < 480;
    const [ink, edge] = tint;
    c.save();
    c.translate(x, y - 6);
    c.lineCap = "round"; c.lineJoin = "round";
    const alpha = c.globalAlpha * a;
    // 地面半環向內聚合，施放後向外擴散。
    c.save(); c.scale(1,.38); c.lineWidth = 3;
    const r = 58 - 25 * charge + 38 * release;
    for (let i = 0; i < 3; i++) {
      const ang = i * TAU / 3 + .9 * charge + release;
      c.beginPath(); c.arc(0, 0, r, ang, ang + 1.93 * charge);
      c.globalAlpha = alpha * .76; c.strokeStyle = ink; c.stroke();
      diamond(c, Math.cos(ang)*r, Math.sin(ang)*r, 11, 8, ang);
      c.fillStyle = edge; c.fill();
    }
    c.restore();
    c.translate(0, -14 - 7 * lift - 12 * release);
    c.scale(.52 + lift * .48, .55 + charge * .45);
    c.strokeStyle = edge; c.fillStyle = ink; c.lineWidth = 1.3;
    if (id === "knight") {
      // 向兩側張開的鎧翼，中間留出英雄與原有盾牌。
      for (const side of [-1,1]) {
        c.save(); c.scale(side,1);
        for (let i = 0; i < 4; i++) {
          const y0 = i*7 - 11, tip = 26 + (35 - 7*i) * lift + 17*release;
          c.beginPath(); c.moveTo(12,y0);
          c.quadraticCurveTo(29,y0-2,tip,y0-24*lift+i*3);
          c.lineTo(tip-9,y0-7*lift+i*2); c.lineTo(13,y0+6); c.closePath();
          c.globalAlpha = alpha * .46; c.fill();
          c.globalAlpha = alpha * .94; c.stroke();
        }
        c.restore();
      }
      shieldPath(c,0,-13,18,20); c.globalAlpha = alpha*.7; c.fill(); c.stroke();
    } else if (id === "elf") {
      // 弦月分裂成三道星軌。
      for (const side of [-1,1]) {
        c.save(); c.scale(side,1);
        c.globalAlpha = alpha*.73; c.beginPath(); c.moveTo(0,-26);
        c.quadraticCurveTo(39,-22,51,11); c.quadraticCurveTo(29,-15,0,-19); c.fill();
        c.beginPath(); c.moveTo(51,11); c.lineTo(0,18-43*lift); c.stroke(); c.restore();
      }
      for (let i=-1;i<=1;i++) {
        c.save(); c.rotate(i*.67); c.globalAlpha=alpha;
        const k = -16 - 21*lift - 30*release;
        c.beginPath(); c.moveTo(0,k+18); c.lineTo(0,k); c.stroke();
        diamond(c,0,k,15,6,-PI/2); c.fillStyle=edge; c.fill(); c.restore();
      }
    } else {
      const ice = id === "mage", n = ice ? 6 : 8;
      c.rotate(ice ? .5*charge-.9*release : -.45*lift);
      for(let i=0;i<n;i++){
        c.rotate(TAU/n);
        const d=15+13*lift+release*23, len=10+lift*(i%2?20:28);
        if(ice) diamond(c,0,-d,len,13,-PI/2);
        else leafPath(c,0,-d,len,16,-PI/2+.35*lift);
        c.globalAlpha=alpha*.42; c.fill(); c.globalAlpha=alpha*.94; c.stroke();
        if(!simple){
          c.beginPath(); c.moveTo(0,-d+6); c.lineTo(0,-d-10); c.stroke();
        }
      }
    }
    if(!simple){
      c.fillStyle = edge; c.globalAlpha = alpha*lift;
      for(let i=0;i<10;i++){
        const ang=i*TAU/10 + t*.55, d=33+hash(i)*14+release*24;
        diamond(c,Math.cos(ang)*d,Math.sin(ang)*d,4+6*hash(i+5),2,ang); c.fill();
      }
    }
    c.restore();
  }
  // 覺醒追擊只標出這次實際生效的位置，沒有回復或命中就不畫。
  function echo(c, ev, t, lite) {
    const [ink, edge] = SIGIL[ev.hero];
    const pts = ev.targets;
    c.save(); c.lineWidth = 1.5;
    for(let i=0;i<Math.min(pts.length,lite?2:5);i++){
      const p=pts[i], dt=t-.2-.035*i;
      if(dt<=0||dt>=.74)continue;
      const u=easeOut(dt/.39);
      const tx=p.x,ty=p.y-10;
      if(!fin(tx)||!fin(ty))continue;
      c.globalAlpha=env(dt,0,.74,.09,.32); c.strokeStyle=edge; c.fillStyle=ink;
      if(ev.hero==="elf"){
        const a=Math.atan2(ty-ev.y,tx-ev.x);
        arrowShape(c,lerp(ev.x,tx,u),lerp(ev.y,ty,u),a,19,"111,255,206",edge,1);
      }else if(ev.hero==="knight"){
        shieldPath(c,tx,ty+7,15*u,17*u); c.stroke();
      }else if(ev.hero==="mage"){
        flakePath(c,tx,ty,11*u,u); c.stroke();
      }else{
        heartPath(c,tx,ty-11*u,7*u); c.fill(); c.stroke();
      }
    }
    c.restore();
  }
  const demoTargets = [{x:84,y:156},{x:153,y:134},{x:207,y:191},{x:102,y:250}];
  function awakePreview(c, hero, t, still, targets = demoTargets) {
    if(!SIGIL[hero])return;
    const elapsed=still ? .58 : t;
    legend(c,hero,150,217,elapsed,still,W.innerWidth<480);
    echo(c,{hero,x:150,y:217,targets},elapsed,false);
  }

  // Shared replay and battle layer. The engine already chose the hit points.
  // No camera, flash, timers, DOM work or persistent particle objects.
  function advanced(c, ev, elapsed, still, lite) {
    const { ult, x, y, targets } = ev;
    if (ev.tier === 3) legend(c, ev.hero, x, y, elapsed, still, lite);
    const t = still ? .64 : elapsed, detail = !still && !lite;
    const ring = (r, color, width, start = 0, arc = TAU) => {
      c.beginPath(); c.arc(0, 0, r, start, start + arc);
      c.strokeStyle = color; c.lineWidth = width; c.stroke();
    };
    const glint = (x, y, size, color) => {
      c.fillStyle = color;
      diamond(c, x, y, size, size * .22, PI / 2); c.fill();
      diamond(c, x, y, size * .72, size * .16, 0); c.fill();
    };
    const sun = ult === "sunfall", nova = ult === "nova";
    if (sun || nova) {
      const center = sun ? ev : targets[0] || ev;
      const u = easeOut((t - .08) / .54), r = (sun ? 85 : 58) * u;
      const tint = sun ? "#ffb939" : "#9f96ff", rim = sun ? "#fff3aa" : "#bbfaff";
      c.save(); c.translate(center.x, center.y);
      c.globalAlpha *= .8;
      ring(r, tint + "77", 7); ring(r, rim, 1.6);
      if (detail) ring(r * .89, tint, 1);
      const n = sun ? 12 : 8;
      c.rotate(t * (sun ? .45 : -.7));
      for (let i = 0; i < n; i++) {
        c.rotate(TAU / n);
        c.fillStyle = i % 2 ? tint : rim;
        diamond(c, 0, -r, sun ? 9 + 8 * u : (i % 2 ? 12 : 32), 5, PI / 2); c.fill();
        if (detail && nova) {
          c.strokeStyle = "#d1e8ff88"; c.lineWidth = 1;
          c.beginPath(); c.moveTo(0, -r); c.lineTo(.707 * r, .707 * r); c.stroke();
        }
      }
      if (nova) glint(0, 0, 13 + 27 * (1 - u), "#fff");
      c.restore();
    }
    for (let i = 0; i < targets.length; i++) {
      const p = targets[i], u = easeOut((t - .026 * i) / .48);
      c.save(); c.translate(p.x, p.y); c.lineJoin = "round";
      if (sun) {
        c.scale(1, .48); ring(5 + 11 * u, "#ffc149", 2.2);
        glint(0, -38 * u, 20, "#fff9b4");
      } else if (ult === "oath") {
        // Single-target verdict, a falling golden seal with a shield crest.
        c.scale(1, .58); ring(20, "#ffb73c", 3); ring(24, "#ffe590", 1);
        c.restore(); c.save(); c.translate(p.x, p.y - 76 * (1 - u));
        c.fillStyle = "#f79b2040"; c.fillRect(-8, -48, 16, 56);
        c.fillStyle = "#fff6bd"; c.fillRect(-1.4, -52, 2.8, 60);
        shieldPath(c, 0, -14, 22, 25);
        c.fillStyle = "#7a3e0f"; c.fill(); c.strokeStyle = "#ffd269"; c.lineWidth = 2; c.stroke();
        glint(0, -28, 14, "#fff"); glint(0, 6, 18, "#ffd879");
      } else if (ult === "skyhunt" || ult === "crosswind") {
        const sky = ult === "skyhunt", dx = sky ? 24 : x - p.x, dy = sky ? -80 : y - p.y;
        const bend = (i % 2 ? 1 : -1) * (sky ? 0 : 40);
        const ax = dx * (1 - u), ay = (dy + bend * u) * (1 - u);
        const angle = Math.atan2(-dy + bend * (1 - 2 * u), -dx);
        if (detail || !sky) {
          c.beginPath(); c.moveTo(dx, dy);
          c.quadraticCurveTo(dx * (1 - u / 2), dy * (1 - u / 2) + bend * u / 2, ax, ay);
          c.strokeStyle = "#85ffdc70"; c.lineWidth = 2; c.stroke();
        }
        if (sky) {
          for (let j = 0; j < 4; j++) ring(19 - 6 * u, "#9dfde4", 1.7, j * PI / 2 + .25, .95);
          glint(ax + 10, ay - 30, 12, "#ffefaf");
        } else {
          ring(15, "#7bf2bd", 2.6, t * 5, 3.6);
          ring(11, "#d7ffe5", 1.6, t * 5 + PI, 2.4);
        }
        arrowShape(c, ax, ay, angle, 25, "210,255,239", "#69ffd3", 1.45);
      } else if (ult === "icebind") {
        c.rotate((1 - u) * .7); c.scale(.55 + .45 * u, .55 + .45 * u);
        c.beginPath();
        for (let j = 0; j < 6; j++) {
          const a = j * PI / 3;
          c.lineTo(Math.cos(a) * 17, Math.sin(a) * 21);
        }
        c.closePath(); c.fillStyle = "#469eff50"; c.fill();
        c.strokeStyle = "#baf7ff"; c.lineWidth = 2; c.stroke();
        flakePath(c, 0, -20, 8, .5); c.strokeStyle = "#e9ffff"; c.lineWidth = 1.5; c.stroke();
        if (detail) { c.rotate(PI / 6); ring(14, "#d8f8ff80", 1); }
      } else if (nova) {
        glint(0, 0, 10 + 15 * u, "#fdfaff");
        ring(8 + 4 * u, "#b7baff", 1.5, i + t, 4.5);
      } else if (ult === "briar") {
        c.translate(0, 9); c.scale(1, .16 + .84 * u);
        for (const side of [-1, 1]) {
          c.save(); c.scale(side, 1);
          c.beginPath(); c.moveTo(-8, 0); c.bezierCurveTo(20, 4, 17, -20, 6, -27);
          c.strokeStyle = "#19482e"; c.lineWidth = 4; c.stroke();
          c.strokeStyle = "#c7ff73"; c.lineWidth = 2; c.stroke();
          c.fillStyle = "#90df62";
          leafPath(c, 15, -7, 13, 6, -.6); c.fill();
          diamond(c, 11, -17, 9, 4, .28); c.fill(); c.restore();
        }
      } else if (ult === "bloom") {
        c.rotate(t * .62);
        for (let j = 0; j < 6; j++) {
          c.rotate(PI / 3);
          leafPath(c, 0, -12, 4 + 12 * u, 4 + 5 * u, PI / 2);
          c.fillStyle = j % 2 ? "#ff82bc99" : "#e3a0ff99"; c.fill();
          c.lineWidth = 1; c.strokeStyle = "#ffddf1"; c.stroke();
        }
        ring(5, "#fff2b0", 1.7); glint(0, -20, 10, "#ffefa8");
      }
      c.restore();
    }
  }

  function create(cfg) {
    cfg = cfg || {};
    const I = {
      P: [], nP: 0, pi: 0, S: [], si: 0, show: null, words: [], auras: [], spirits: [], clock: 0, last: null, text: new Map(), q: 2,
      reduced: cfg.reduced != null ? !!cfg.reduced : detectReduced(),
      quality: cfg.quality || "auto", lite: cfg.quality === "low", slowN: 0, cast: {}, flashes: [], seen: Object.create(null), budget: null,
      stats: { maxP: 0, maxS: 0, frames: 0, drawMs: 0, drawAvg: 0, drawMax: 0, played: 0, lite: cfg.quality === "low" }, errLogged: false
    };
    for (let i = 0; i < MAX_P; i++) I.P.push({ on: false, k: "", x: 0, y: 0, vx: 0, vy: 0, g: 0, dr: 1, t: 0, T: 1, s: 1, c: "255,255,255", rot: 0, vr: 0 });
    for (let i = 0; i < MAX_S; i++) I.S.push({ on: false, k: "", x0: 0, y0: 0, x1: 0, y1: 0, t: 0, T: 0.15, rgb: "255,255,255", col: "#fff", big: false });
    const rng = cfg.rng || Math.random;

    const TGx = () => W.TG || null;
    const art = () => W.ART || null;
    const gtime = G => G && fin(G.time) ? G.time : I.clock;

    // ───── 資料（缺欄位就退回本檔的表）
    function ultData(hero, ult) {
      try { const k = TGx().Hero.kit(hero); return (k && ((k.cfg && k.cfg.ULTS && k.cfg.ULTS[ult]) || (k.data && k.data.ults && k.data.ults[ult]))) || null; } catch (e) { return null; }
    }
    function durOf(ev, hero, ult, dflt) {
      const u = ultData(hero, ult) || {};
      for (const v of [ev && ev.dur, ev && ev.time, u.dur, u.time, u.duration]) if (fin(v) && v > 0) return clamp(v, 0.5, 20);
      return dflt;
    }
    function stageOfHero(h) { try { const s = TGx().heroEvo(h); return fin(s) ? clamp(s | 0, 0, 6) : 0; } catch (e) { return 0; } }
    // 美術配色（art/*-art.js 的 ART.ELF_FX／MAGE_FX／SYLPH_FX；沒載入用預設）
    function palette(hero, stage) {
      const A = art(), tab = A && A[hero === "elf" ? "ELF_FX" : hero === "mage" ? "MAGE_FX" : "SYLPH_FX"];
      const f = tab && tab[clamp(stage | 0, 0, tab.length - 1)] || {}, base = HERO[hero] || HERO.elf;
      if (hero === "elf") return { rgb: rgbOf(f.arrow, base.rgb), trail: rgbOf(f.trail, "200,235,140"), accent: typeof f.fletch === "string" ? f.fletch : "#d8e890" };
      if (hero === "mage") return { rgb: rgbOf(f.bolt, base.rgb), trail: rgbOf(f.trail, "205,235,255"), accent: typeof f.core === "string" ? f.core : "#e8f8ff" };
      return { rgb: rgbOf(f.bolt, base.rgb), trail: rgbOf(f.trail, "200,250,130"), accent: typeof f.petal === "string" ? f.petal : "#ff9cc8" };
    }

    // ───── 目標
    const alive = (e, G) => !!e && !(e.hp <= 0) && !(G && G.enemies && G.enemies.indexOf(e) < 0);
    function isFly(e) { try { return !!(e && (e.fly || (e.type && TGx().ENEMIES[e.type].fly))); } catch (er) { return false; } }
    function resolve(list, G) {
      const out = [], es = (G && G.enemies) || [];
      for (const t of Array.isArray(list) ? list : []) {
        if (!t) continue;
        const e = t.id != null ? es.find(o => o && o.id === t.id) : null;
        const x = e && fin(e.x) ? e.x : t.x, y = e && fin(e.y) ? e.y : t.y;
        if (!fin(x) || !fin(y)) continue;
        out.push({ ref: e || null, id: t.id, x, y, fly: isFly(e || t) });
        if (out.length >= 12) break;
      }
      return out;
    }
    function live(p, G) { const r = p.ref; if (r && fin(r.x) && fin(r.y) && alive(r, G)) { p.x = r.x; p.y = r.y; } return p; }
    const bodyY = p => p.y - (p.fly ? 15 : 7);
    const topY = (pts, d) => pts.length ? Math.min.apply(null, pts.map(p => p.y - (p.fly ? 8 : 0))) : d;
    function centroid(pts) { if (!pts.length) return null; let x = 0, y = 0; for (const p of pts) { x += p.x; y += p.y; } return { x: x / pts.length, y: y / pts.length }; }
    const routeAt = (G, r) => G && G.map && G.map.routes && G.map.routes[r] || null;
    function posOn(rt, d) { try { const p = TGx().posOn(rt, clamp(d, 0, rt.len)); return p && fin(p.x) && fin(p.y) ? p : null; } catch (e) { return null; } }
    // 這一招打哪一條路：事件給的 → 目標最多的那條 → 場上怪最多的 → 離 (x,y) 最近的
    function routeFor(ev, tg, G, x, y) {
      const n = (G && G.map && G.map.routes && G.map.routes.length) || 0; if (!n) return -1;
      for (const v of [ev.route, Array.isArray(ev.routes) ? ev.routes[0] : undefined]) if (Number.isInteger(v) && v >= 0 && v < n) return v;
      const count = list => { const c = new Array(n).fill(0); for (const e of list) if (e && e.r >= 0 && e.r < n) c[e.r]++; let b = -1; for (let r = 0; r < n; r++) if (c[r] && (b < 0 || c[r] > c[b])) b = r; return b; };
      let b = count(tg.map(t => t.ref)); if (b < 0) b = count((G.enemies) || []);
      if (b < 0) try { b = TGx().nearOnMap(G.map, x, y).r; } catch (e) { b = 0; }
      return b >= 0 && b < n ? b : 0;
    }
    // 目標在路線上的距離 d（沒有本體就用最近點）
    function distOn(rt, p) {
      if (p.ref && fin(p.ref.d)) return p.ref.d;
      let best = 0, bd = 1e9;
      for (let d = 0; d <= rt.len; d += 8) { const q = posOn(rt, d); if (!q) continue; const h = Math.hypot(q.x - p.x, q.y - p.y); if (h < bd) { bd = h; best = d; } }
      return best;
    }

    // ───── 粒子池
    function spawn(k, x, y, vx, vy, T, s, c, g, dr) {
      const cap = I.lite ? MAX_P >> 1 : MAX_P;
      const sh = I.budget;
      if (I.nP >= cap || (sh && sh.parts >= Math.ceil(sh.tr.cap / (I.lite || I.reduced ? 2 : 1))) || !fin(x) || !fin(y)) return null;
      for (let n = 0; n < MAX_P; n++) {
        const p = I.P[(I.pi + n) % MAX_P];
        if (p.on) continue;
        I.pi = (I.pi + n + 1) % MAX_P;
        p.on = true; p.k = k; p.x = x; p.y = y; p.vx = num(vx, 0); p.vy = num(vy, 0); p.T = Math.max(0.05, num(T, 0.4)); p.t = 0; p.s = Math.max(0.3, num(s, 2)); p.c = c || "255,255,255";
        p.g = g || 0; p.dr = dr == null ? 0.9 : dr; p.rot = rng() * TAU; p.vr = (rng() - 0.5) * 12;
        if (sh) sh.parts++;
        I.nP++; if (I.nP > I.stats.maxP) I.stats.maxP = I.nP;
        return p;
      }
      return null;
    }
    function burst(x, y, n, sp, c, T, size, k, g, up, drag) {
      if (I.lite || I.reduced) n = Math.ceil(n / 2);
      const a0 = rng() * TAU;
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * TAU + (rng() - 0.5) * 0.5, v = sp * (0.5 + rng() * 0.7);
        if (!spawn(k || "spark", x, y, Math.cos(a) * v, Math.sin(a) * v - (up || 0), T * (0.7 + rng() * 0.5), size * (0.75 + rng() * 0.5), c, g == null ? 80 : g, drag)) return;
      }
    }
    const glow = (x, y, r, c, T) => spawn("glow", x, y, 0, 0, T || 0.25, r, c, 0, 1);
    const ring = (x, y, r, c, T) => spawn("ring", x, y, 0, 0, T || 0.35, r, c, 0, 1);

    // ───── 投射物（普攻與彈射）
    function shoot(k, x0, y0, x1, y1, o) {
      if (![x0, y0, x1, y1].every(fin)) return null;
      let q = null;
      for (let n = 0; n < MAX_S; n++) { const s = I.S[(I.si + n) % MAX_S]; if (!s.on) { q = s; I.si = (I.si + n + 1) % MAX_S; break; } }
      if (!q) { q = I.S[I.si]; I.si = (I.si + 1) % MAX_S; }   // 滿了就換掉最舊的位置
      o = o || {};
      q.on = true; q.k = k; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.t = 0; q.T = clamp(0.1 + Math.hypot(x1 - x0, y1 - y0) / 800, 0.1, 0.24);
      q.rgb = o.rgb || "255,255,255"; q.col = o.col || "#ffffff"; q.big = !!o.big;
      let n = 0; for (const s of I.S) if (s.on) n++; if (n > I.stats.maxS) I.stats.maxS = n;
      return q;
    }
    function impact(q) {
      const x = q.x1, y = q.y1;
      if (q.k === "arrow") burst(x, y, q.big ? 6 : 4, 60, q.rgb, 0.22, 1.4);
      else if (q.k === "ice") burst(x, y, 5, 55, q.rgb, 0.3, 2.6, "shard", 120);
      else burst(x, y, 4, 40, q.rgb, 0.4, 4.2, "leaf", 50, 18);
      // 用原有光暈的粒子名額標記實際落點，依投射物方向呈現穿刺、結晶或綻放。
      if (I.lite || I.reduced) return glow(x, y, 8, q.rgb, 0.14);
      const p = spawn(q.k === "arrow" ? "strike" : q.k === "ice" ? "frost" : "bloom", x, y, 0, 0, 0.22, q.big ? 12 : 8, q.rgb);
      if (p) { p.rot = Math.atan2(y - q.y0, x - q.x0); p.vr = 0; }
    }
    const ownKind = h => h && HERO[h.id] ? HERO[h.id].proj : null;
    function ownsSlash(ev, G) { return !!(ev && ev.k === "slash" && ownKind(G && G.heroes && G.heroes[ev.idx || 0])); }
    // chain 事件裡屬於主角的：弓手的追加箭（帶 elf 記號）、樹靈出手（起點是某隻樹靈）
    const P2 = a => Array.isArray(a) && fin(a[0]) && fin(a[1]);
    function chainKind(ev, G) {
      if (!ev || ev.k !== "chain" || !Array.isArray(ev.pts) || ev.pts.length !== 2 || !P2(ev.pts[0]) || !P2(ev.pts[1])) return null;
      if (ev.elf) return "arrow";
      const x = ev.pts[0][0], y = ev.pts[0][1];
      return ((G && G.allies) || []).some(a => a && a.kind === SPIRIT_KIND && Math.abs(a.x - x) < 0.5 && Math.abs(a.y - y) < 0.5) ? "vine" : null;
    }
    const ownsEvent = (ev, G) => ownsSlash(ev, G) || !!chainKind(ev, G);
    function onChain(ev, G) {
      const k = chainKind(ev, G); if (!k) return;
      const x0 = ev.pts[0][0], y0 = ev.pts[0][1], x1 = ev.pts[1][0], y1 = ev.pts[1][1];
      if (k === "arrow") { const pal = palette("elf", stageOfHero(G && G.heroes && G.heroes[0])); shoot("arrow", x0, y0 - 8, x1, y1 - 7, { rgb: pal.rgb, col: "#ffe27a", big: true }); }
      else { addAura({ k: "whip", T: 0.28, x0, y0: y0 - 9, x1, y1: y1 - 6 }); burst(x1, y1 - 6, 4, 45, "180,240,100", 0.35, 3.4, "leaf", 60); }
    }
    function onSlash(ev, G) {
      const h = G && G.heroes && G.heroes[ev.idx || 0], k = ownKind(h); if (!k || !fin(ev.x) || !fin(ev.y) || !fin(h.x) || !fin(h.y)) return;
      const e = ((G.enemies) || []).find(o => o && Math.abs(o.x - ev.x) < 2 && Math.abs(o.y - ev.y) < 2);
      const dir = ev.x >= h.x ? 1 : -1, pal = palette(h.id, stageOfHero(h));
      const big = h.id === "elf" && !ev.idx && I.auras.some(a => a.k === "volley" && gtime(G) < a.end);
      shoot(k, h.x + dir * 8, h.y - (k === "arrow" ? 9 : 15), ev.x, ev.y - (isFly(e) ? 15 : 6), { rgb: pal.rgb, col: pal.accent, big });
    }

    // ───── 浮現英文字（一列）：words 依 at 秒數一個一個出現，出現後留在列上
    function addRow(o) {
      if (I.words.length >= 6) I.words.shift();
      const r = Object.assign({ t: 0, T: 1.6, x: 150, y: 120, words: [], cols: [], at: [], size: 22, gap: "·", rise: false, ang: 0, plate: true }, o);
      I.words.push(r); return r;
    }
    const topEdge = (G, run) => { let r = 0; try { r = W.TGUI.juice.topReserve(G, run) || 0; } catch (e) {} return num(r, 0); };
    // 字列放在動作中心上方，避開上緣（魔王血條、Be 題目）與下緣血條
    function rowSpot(ax, ay, G, run) {
      const top = topEdge(G, run) + 28, bottom = run && run.bbLow ? 330 : 368;
      let y = ay - 50; if (y < top) y = ay + 42;
      return { x: clamp(ax, 40, 260), y: clamp(y, top, bottom) };
    }

    // ═════ 絕招：開始一段演出
    function at(sh, t, fn) { sh.ev.push({ t, fn }); }
    function beep(f, d, type, v) { try { if (!cfg.muted && W.TGUI && W.TGUI.beep && !(W.TGUI.S && W.TGUI.S.muted)) W.TGUI.beep(f, d, type, v); } catch (e) {} }
    const SOUND = {
      elf: [[620, 0.16, "triangle", 0.04], [1240, 0.2, "triangle", 0.03]],
      mage: [[1320, 0.3, "sine", 0.04], [1980, 0.35, "sine", 0.025]],
      sylph: [[392, 0.28, "triangle", 0.045], [784, 0.3, "sine", 0.03]]
    };
    function heroIdOf(ev, G) {
      if (HERO[ev.hero]) return ev.hero;
      if (ULTS[ev.ult]) return ULTS[ev.ult].hero;
      const h = G && G.heroes && G.heroes[0]; return h && HERO[h.id] ? h.id : null;
    }
    function startShow(ev, G, run) {
      const hero = heroIdOf(ev, G); if (!hero) return null;
      const spec = ULTS[ev.ult] || { hero, name: "絕招", words: ev.text ? [String(ev.text)] : [], cols: ["#ffffff"], gap: "·" };
      const data = ultData(hero, ev.ult) || {};
      // 詠唱、狂熱、魔王與徽章都已由 Hero.tier 判定，畫面沿用施放當下的結果。
      const tier = clamp(num(ev.tier, 1) | 0, 1, 3);
      const tr = (W.KnightFX && W.KnightFX.TIERS || TIERS)[tier];
      let words = Array.isArray(data.words) && data.words.length ? data.words.map(String) : spec.words.length ? spec.words : ev.text ? [String(ev.text)] : [];
      if (spec.byText && ev.text) { const k = words.indexOf(String(ev.text)); if (k >= 0) words = words.slice(0, k + 1); }   // 冰封：詠唱等級越高念得越遠 cold → colder → coldest
      const mh = (G && G.heroes && G.heroes[0]) || null;
      const x = num(ev.x, mh ? num(mh.x, 150) : 150), y = num(ev.y, mh ? num(mh.y, 250) : 250);
      const stage = fin(ev.stage) ? clamp(ev.stage | 0, 0, 6) : stageOfHero(mh);
      const targets = resolve(ev.targets, G);
      if (I.show) finishShow(I.show);
      for (let i = I.words.length - 1; i >= 0; i--) if (I.words[i].cast) I.words.splice(i, 1);
      const sh = {
        hero, ult: ev.ult, castId: ev.castId, spec, words, x, y, stage, targets, pal: palette(hero, stage), t: 0, T: tr.T, ev: [], ei: 0,
        tier, tr, hit: HIT_T, flash: false, parts: 0, shown: -1,
        name: (data.name && String(data.name)) || spec.name, arrows: [], beams: [], shells: [], deer: null, route: -1, ax: x, ay: y, row: null, titleY: 250
      };
      const key = hero + "|" + ev.ult;
      I.seen[key] = (I.seen[key] || 0) + 1;
      sh.skippable = I.seen[key] >= 2;
      I.show = sh; I.stats.played++; I.cast[0] = Math.min(0.8, sh.T);
      at(sh, sh.hit, () => {
        while (I.flashes.length && I.clock - I.flashes[0] >= 1) I.flashes.shift();
        if (!I.reduced && !I.lite && I.flashes.length < 3) { sh.flash = true; I.flashes.push(I.clock); }
        for (const s of SOUND[hero]) beep(s[0], s[1], s[2], s[3]);
        crest(sh);
      });
      const setup = SETUP[ev.ult] || SETUP.other;
      setup(sh, ev, G);
      sh.fx = clamp(lerp(x, sh.ax, 0.4), 45, 255);
      sh.fy = clamp(lerp(y - 12, sh.ay, 0.4), 54, 346);
      // 招式名大字的位置在開場就定下來（不會中途跳動）；字列到它自己的時間才出現
      sh.titleY = fin(sh.titleAt) ? sh.titleAt : titleSpot(rowGeom(sh, G, run).y, G, run);
      if (sh.words.length) at(sh, HIT_T, s => {
        if (s.anchor) s.anchor(G);
        const p = rowGeom(s, G, run);
        s.row = addRow({ cast: true, x: p.x, y: p.y, ang: p.ang, words: s.words, cols: s.spec.cols, gap: s.spec.gap, rise: !!s.spec.rise, plate: !p.along,
          size: (s.words.length === 1 ? 25 : 20) + (tier - 1) * 2, t: s.t, T: Math.max(WORD_T, s.T), at: s.words.map((_, i) => HIT_T + i * WORD_STEP) });
        if (s.shown >= 0) revealWord(s, s.shown);
      });
      sh.ev.sort((a, b) => a.t - b.t);
      return sh;
    }
    function crest(sh) {
      const { hero, tier, pal, x, y } = sh;
      const n = Math.round(sh.tr.parts * 0.24), cy = y - 12, speed = I.reduced ? 36 : 60 + tier * 28;
      const types = hero === "elf" ? ["streak", "leaf"] : hero === "mage" ? ["shard", "flake"] : ["leaf", "petal"];
      const accent = hero === "sylph" ? rgbOf(pal.accent, "255,180,215") : hero === "mage" ? "235,248,255" : "215,255,165";
      burst(x, cy, n, speed, pal.rgb, 0.24 + tier * 0.12, 2.4 + tier * 0.5, types[0], 35, 24, 0.98);
      burst(x, cy, n, speed * 0.75, accent, 0.3 + tier * 0.12, 3.2 + tier * 0.45, types[1], 40, 28, 0.98);
    }
    // 字列位置與角度。穿雲一箭：字寫在箭身旁、跟著箭的斜度（太陡就改放箭身旁、橫著寫）
    function rowGeom(sh, G, run) {
      const b = sh.spec.along && sh.beams[0];
      if (!b) { const p = rowSpot(sh.ax, sh.ay, G, run); return { x: p.x, y: p.y, ang: 0, along: false }; }
      const mx = lerp(b.x0, b.x1, b.mid), my = lerp(b.y0, b.y1, b.mid), top = topEdge(G, run) + 24;
      let a = Math.atan2(b.y1 - b.y0, b.x1 - b.x0); if (a > PI / 2) a -= PI; else if (a < -PI / 2) a += PI;
      if (Math.abs(a) <= 1.0) return { x: clamp(mx + Math.sin(a) * 18, 48, 252), y: clamp(my - Math.cos(a) * 18, top, 370), ang: a, along: true };
      return { x: clamp(mx + (mx < 150 ? 54 : -54), 48, 252), y: clamp(my, top, 370), ang: 0, along: true };
    }
    // 連射：彈射到哪，字就提早亮到哪（in → on → at 依序）；一直沒彈到的字照預設時間出現
    function revealWord(sh, i) {
      sh.shown = Math.max(num(sh.shown, -1), i);
      const r = sh.row; if (!r) return;
      for (let j = 0; j <= i && j < r.at.length; j++) r.at[j] = Math.min(r.at[j], Math.max(r.t, j ? r.at[j - 1] + WORD_STEP : HIT_T));
    }
    const titleSpot = (rowY, G, run) => rowY < 205 ? clamp(rowY + 112, 200, 320) : clamp(rowY - 112, topEdge(G, run) + 34, 250);
    function finishShow(sh) { if (I.show === sh) I.show = null; }
    function skip() {
      const sh = I.show;
      if (!sh || !sh.skippable || sh.t <= 0.2) return;
      if (sh.row) sh.row.at.fill(sh.row.at[0]);
      delete I.cast[0];
      finishShow(sh);
    }
    function addAura(a) { if (I.auras.length >= MAX_AURA) I.auras.shift(); a.real = num(a.real, 0); I.auras.push(a); return a; }
    function gameAura(k, G, dur, o) {
      for (let i = I.auras.length - 1; i >= 0; i--) if (I.auras[i].k === k) I.auras.splice(i, 1);
      const t0 = gtime(G); return addAura(Object.assign({ k, t0, end: t0 + dur, dur }, o));
    }

    // ───── 各招：算好要畫的東西、排事件
    const SETUP = {
      // 箭雨：每個目標中 3 箭（分三波落下，對應 down／off／out），路線亮起來
      rain(sh, ev, G) {
        sh.allRoutes = !!ev.allRoutes;
        sh.route = routeFor(ev, sh.targets, G, sh.x, sh.y);
        const rt = routeAt(G, sh.route);
        let pts = sh.targets.slice();
        if (pts.length < 6 && rt) {   // 目標少：沿路線補幾支落空的箭，看得出是「一整條路」的箭雨
          const base = pts.length ? distOn(rt, pts[0]) : rt.len * 0.55;
          for (let i = 0; pts.length < 8 && i < 8; i++) { const q = posOn(rt, base + (i - 3.5) * 26); if (q) pts.push({ ref: null, x: q.x + (hash(i) - 0.5) * 10, y: q.y, fly: false, filler: true }); }
        }
        if (!pts.length) pts = [0, 1, 2, 3, 4].map(i => ({ x: sh.x + (i - 2) * 24, y: sh.y - 40, fly: false, filler: true }));
        let n = 0;
        for (let w = 0; w < 3 && n < MAX_ARROWS; w++) pts.forEach((p, i) => {
          if (n >= MAX_ARROWS || (p.filler && (i + w) % 2)) return;
          n++;
          sh.arrows.push({ p, t: sh.hit + w * WORD_STEP + (i % 5) * 0.014, ox: (w - 1) * 5 + (hash(i * 3 + w) - 0.5) * 6, oy: (hash(i + w * 7) - 0.5) * 5, hit: false, filler: !!p.filler });
        });
        const c = centroid(sh.targets) || centroid(pts); sh.ax = c.x; sh.ay = Math.min.apply(null, (sh.targets.length ? sh.targets : pts).map(p => p.y));
        sh.ay = clamp(sh.ay + 10, 40, 360);
        if (rt && sh.targets.length) { const ds = sh.targets.map(t => distOn(rt, t)); sh.seg = [Math.max(0, Math.min.apply(null, ds) - 40), Math.min(rt.len, Math.max.apply(null, ds) + 40)]; }
        at(sh, 0.02, () => { for (let i = 0; i < 6; i++) spawn("streak", sh.x + (rng() - 0.5) * 14, sh.y - 12, (rng() - 0.5) * 50, -330 - rng() * 120, 0.3, 1.6, sh.pal.rgb, 0, 0.96); glow(sh.x, sh.y - 12, 22, sh.pal.rgb, 0.25); });
      },
      // 穿雲一箭：一直線穿透，箭身寫 through，魔王／精英上準星
      pierce(sh, ev, G) {
        const from = ev.from || {}, to = ev.to || {}, x0 = num(from.x, sh.x), y0 = num(from.y, sh.y) - 10;
        let tx = num(ev.x2, num(to.x, NaN)), ty = num(ev.y2, num(to.y, NaN)) - 7;
        if (!fin(tx) || !fin(ty)) {
          let far = null, fd = 0;
          for (const t of sh.targets) { const d = Math.hypot(t.x - x0, bodyY(t) - y0); if (d > fd) { fd = d; far = t; } }
          if (!far) { const e = ((G && G.enemies) || []).filter(e => fin(e.x) && fin(e.y)).sort((a, b) => b.d - a.d)[0]; if (e) far = { x: e.x, y: e.y, fly: isFly(e) }; }
          if (far) { tx = far.x; ty = bodyY(far); } else { tx = x0; ty = y0 - 120; }
        }
        addBeam(sh, x0, y0, tx, ty, 0.12, sh.targets);
        gameAura("mark", G, 5.5, { targets: sh.targets.slice() });
        const c = centroid(sh.targets) || { x: tx, y: ty }; sh.ax = c.x; sh.ay = c.y;
        at(sh, 0.01, () => { glow(x0, y0, 26, "255,240,170", 0.2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; spawn("spark", x0 + Math.cos(a) * 20, y0 + Math.sin(a) * 20, -Math.cos(a) * 160, -Math.sin(a) * 160, 0.12, 1.8, sh.pal.rgb, 0, 1); } });
      },
      // 疾風連射：弓手身上風圈（剩餘時間環），普攻箭變粗亮；in → on → at 依序浮現
      volley(sh, ev, G) {
        gameAura("volley", G, durOf(ev, "elf", "volley", ULTS.volley.dur), { x: sh.x, y: sh.y, rgb: sh.pal.rgb });
        sh.ax = sh.x; sh.ay = sh.y - 8;
        at(sh, 0.1, () => { ring(sh.x, sh.y - 6, 42, sh.pal.rgb, 0.4); glow(sh.x, sh.y - 10, 34, sh.pal.rgb, 0.3); burst(sh.x, sh.y - 10, 14, 90, sh.pal.rgb, 0.45, 4, "leaf", 0); });
      },
      // 冰封：全場寒霜擴散，打到的怪裹上冰晶（凍住期間一直在）
      freeze(sh, ev, G) {
        if (!sh.targets.length && G) sh.targets = resolve((G.enemies || []).filter(e => e.frozenT > 0), G);
        const c = centroid(sh.targets) || { x: sh.x, y: sh.y - 20 }; sh.ax = c.x; sh.ay = clamp(topY(sh.targets, c.y) + 8, 40, 340);
        gameAura("ice", G, 2.4, { targets: sh.targets.slice() });
        at(sh, 0.02, () => { glow(sh.x, sh.y - 12, 30, sh.pal.rgb, 0.3); });
        at(sh, sh.hit, () => { for (const p of sh.targets) { live(p, G); glow(p.x, bodyY(p), 17, sh.pal.rgb, 0.3); burst(p.x, bodyY(p), 4, 55, "235,248,255", 0.45, 3, "flake", 20); } for (let i = 0; i < (I.lite ? 4 : 12); i++) spawn("flake", 20 + rng() * 260, 30 + rng() * 330, (rng() - 0.5) * 24, 16 + rng() * 26, 0.9, 3 + rng() * 3, "220,242,255", 6, 0.98); });
      },
      // 暴風雪：一塊圓形區域 6 秒飄雪（雪花寫 more／most）
      blizzard(sh, ev, G) {
        const a = ev.area || {};
        let cx = num(ev.cx, num(a.x, NaN)), cy = num(ev.cy, num(a.y, NaN));
        const c = centroid(sh.targets);
        if (!fin(cx) || !fin(cy)) {
          if (c) { cx = c.x; cy = c.y; } else {
            const es = ((G && G.enemies) || []).filter(e => fin(e.x) && fin(e.y));
            let best = null, bn = 0; for (const e of es) { const n = es.filter(o => Math.hypot(o.x - e.x, o.y - e.y) < 55).length; if (n > bn) { bn = n; best = e; } }
            cx = best ? best.x : sh.x; cy = best ? best.y : sh.y - 40;
          }
        }
        let r = num(ev.radius, num(a.r, fin(ev.r) && ev.r > 10 ? ev.r : 0));
        if (!(r > 0)) { const u = ultData("mage", "blizzard") || {}; r = num(u.radius, 0) > 0 ? u.radius : sh.targets.length ? clamp(Math.max.apply(null, sh.targets.map(t => Math.hypot(t.x - cx, t.y - cy))) + 14, 48, 90) : 58; }
        r = clamp(r, 20, 200);
        gameAura("blizzard", G, durOf(ev, "mage", "blizzard", ULTS.blizzard.dur), { x: cx, y: cy, r, rgb: sh.pal.rgb, words: sh.words });
        sh.ax = cx; sh.ay = cy - Math.min(r, 60) + 26;
        at(sh, sh.hit, () => { ring(cx, cy, r, "230,246,255", 0.45); glow(cx, cy, r * 0.8, sh.pal.rgb, 0.4); burst(cx, cy, 16, r * 1.6, "235,248,255", 0.6, 3.4, "flake", 0); });
      },
      // 冰晶爆裂：目標先結成冰殼，再整個碎開
      burst(sh, ev, G) {
        sh.shells = sh.targets.length ? sh.targets : [{ ref: null, x: sh.x, y: sh.y - 24, fly: false }];
        const c = centroid(sh.shells); sh.ax = c.x; sh.ay = clamp(topY(sh.shells, c.y) + 4, 40, 340);
        gameAura("broke", G, clamp(num(ev.armorTime, 6), 0.5, 20), { targets: sh.targets.slice() });
        at(sh, 0.02, () => { for (const p of sh.shells) glow(p.x, bodyY(p), 16, sh.pal.rgb, 0.25); });
        at(sh, sh.hit, () => { for (const p of sh.shells) shatter(live(p, G), sh.pal.rgb, sh.shells.length); });
      },
      // 樹靈守衛：藤蔓從精靈伸到召喚點（長出來的特效在 spirit 事件）；grow → grew → grown 浮在樹靈上方
      treeGuard(sh, ev, G) {
        sh.anchor = g => {
          let pts = I.spirits.filter(s => I.clock - s.t < 0.6);
          if (!pts.length) pts = (((g && g.allies) || []).filter(a => a && a.kind === SPIRIT_KIND && fin(a.x))).slice(-3);
          if (!pts.length) pts = sh.targets;
          sh.spots = pts.map(p => ({ x: p.x, y: p.y }));
          const c = centroid(sh.spots); if (c) { sh.ax = c.x; sh.ay = Math.min.apply(null, sh.spots.map(p => p.y)) + 8; }
        };
        sh.anchor(G);
        at(sh, sh.hit, () => roots(sh.targets, G));
        at(sh, 0.02, () => { glow(sh.x, sh.y - 12, 28, sh.pal.rgb, 0.3); burst(sh.x, sh.y - 12, 10, 60, "190,245,110", 0.5, 4.2, "leaf", 40, 20); });
      },
      // 森之祝福：全部的塔亮起綠光與上升葉片（城堡回血的特效在 heroHeal 事件）
      blessing(sh, ev, G) {
        gameAura("bless", G, durOf(ev, "sylph", "blessing", ULTS.blessing.dur), { rgb: sh.pal.rgb, petal: sh.pal.accent });
        const tw = ((G && G.towers) || []).filter(t => fin(t.x) && fin(t.y));
        // 字列挑一個最不蓋到塔和怪的高度；招式名放在字列的另一側，下緣留給城堡回血的字
        let by = 200, bn = 1e9; for (const cy of [200, 235, 125, 165, 270]) { const n = tw.filter(t => Math.abs(t.y - 14 - cy) < 30).length * 3 + ((G && G.enemies) || []).filter(e => Math.abs(e.y - 8 - cy) < 26).length; if (n < bn) { bn = n; by = cy; } }
        sh.ax = 150; sh.ay = by + 50; sh.titleAt = by > 175 ? by - 70 : by + 80;
        at(sh, 0.02, () => { ring(sh.x, sh.y - 4, 60, sh.pal.rgb, 0.5); glow(sh.x, sh.y - 12, 34, sh.pal.rgb, 0.35); });
        at(sh, 0.3, () => petals(sh.targets, G));
        at(sh, sh.hit, () => { for (const t of tw.slice(0, 14)) { glow(t.x, t.y - 16, 24, sh.pal.rgb, 0.45); burst(t.x, t.y - 14, 4, 34, "190,245,110", 0.7, 4.4, "leaf", -20, 30); spawn("petal", t.x, t.y - 34, 0, -22, 0.9, 4.5, rgbOf(sh.pal.accent, "255,180,215"), 0, 0.98); } });
      },
      // 萬獸奔騰：鹿群沿路線從城堡方向往出怪口衝過去
      stampede(sh, ev, G) {
        sh.route = routeFor(ev, sh.targets, G, sh.x, sh.y);
        const rt = routeAt(G, sh.route), N = 3 + sh.tier, RUN = sh.T * 0.66;
        let d0 = 0, d1 = 0, tds = [];
        if (rt) {
          tds = sh.targets.map(t => distOn(rt, t));
          if (!tds.length) tds = ((G.enemies) || []).filter(e => e.r === sh.route && fin(e.d)).map(e => e.d);
          const lo = tds.length ? Math.min.apply(null, tds) : rt.len * 0.35, hi = tds.length ? Math.max.apply(null, tds) : rt.len * 0.65;
          const mid = (lo + hi) / 2, span = clamp(hi - lo + 200, 250, 340);
          d0 = Math.min(rt.len, mid + span * 0.55); d1 = Math.max(0, d0 - span); if (d0 - d1 < 160) d0 = Math.min(rt.len, d1 + 160);
          const m = posOn(rt, mid); if (m) { sh.ax = m.x; sh.ay = m.y; }
        } else { const c = centroid(sh.targets) || { x: sh.x, y: sh.y - 30 }; sh.ax = c.x; sh.ay = c.y; }
        sh.deer = { N, run: RUN, d0, d1, slots: Array.from({ length: N }, (_, i) => ({ i, x: 0, y: 0, dir: -1, al: 0 })), visible: [] };
        if (rt && d0 > d1) sh.seg = [d1, d0];
        // 目標被撞到的時間：第 2 隻鹿跑到那裡的時候
        sh.targets.forEach((p, i) => {
          const u = rt && d0 > d1 ? clamp((d0 - distOn(rt, p)) / (d0 - d1), 0, 1) : i / Math.max(1, sh.targets.length);
          at(sh, 0.1 + u * RUN, () => { live(p, G); glow(p.x, bodyY(p), 18, "255,236,170", 0.22); burst(p.x, bodyY(p), 6, 90, "255,240,190", 0.35, 1.8, "spark", 100, 20); ring(p.x, p.y, 16, sh.pal.rgb, 0.3); });
        });
      },
      other(sh) { sh.ax = sh.x; sh.ay = sh.y - 12; at(sh, sh.hit, () => { ring(sh.x, sh.y, 60, sh.pal.rgb, 0.4); burst(sh.x, sh.y - 10, 20, 90, sh.pal.rgb, 0.5, 2); }); }
    };
    function addBeam(sh, x0, y0, tx, ty, delay, tg) {
      let dx = tx - x0, dy = ty - y0, L = Math.hypot(dx, dy); if (!(L > 1)) { dx = 0; dy = -1; L = 1; } dx /= L; dy /= L;
      // 延伸到畫面邊緣
      let far = 520;
      if (dx > 1e-3) far = Math.min(far, (FW + 14 - x0) / dx); else if (dx < -1e-3) far = Math.min(far, (-14 - x0) / dx);
      if (dy > 1e-3) far = Math.min(far, (FH + 14 - y0) / dy); else if (dy < -1e-3) far = Math.min(far, (-14 - y0) / dy);
      far = Math.max(40, far);
      // 字放在「打到的那一段」中間：有目標看最遠的目標，沒有就看終點
      const span = tg.length ? Math.max.apply(null, tg.map(p => (p.x - x0) * dx + (bodyY(p) - y0) * dy)) : Math.min(L, far);
      const b = { x0, y0, x1: x0 + dx * far, y1: y0 + dy * far, t: sh.t + delay, fly: 0.16, mid: clamp(Math.max(span, 80) * 0.55 / far, 0.18, 0.6) };
      for (const p of tg) {
        const u = clamp(((p.x - x0) * dx + (bodyY(p) - y0) * dy) / far, 0, 1);
        at(sh, b.t + u * b.fly, () => { live(p, W.TGUI && W.TGUI.G); glow(p.x, bodyY(p), 17, "255,236,160", 0.2); burst(p.x, bodyY(p), 6, 110, sh.pal.rgb, 0.3, 1.8); ring(p.x, bodyY(p), 15, "255,240,180", 0.28); });
      }
      sh.beams.push(b); return b;
    }
    // 樹靈守衛：樹根從腳下竄出
    function roots(tg, G) { for (const p of tg.slice(0, 8)) { live(p, G); addAura({ k: "root", T: 0.5, x: p.x, y: p.y }); burst(p.x, p.y + 2, 3, 45, "180,240,100", 0.4, 3.6, "leaf", 90, 35); } }
    // 森之祝福：花雨落在怪身上
    function petals(tg, G) {
      for (const p of tg.slice(0, 10)) {
        live(p, G);
        for (let i = 0; i < 2; i++) spawn("petal", p.x + (rng() - 0.5) * 16, bodyY(p) - 34 - rng() * 14, (rng() - 0.5) * 16, 95 + rng() * 40, 0.4, 3.6, i ? "255,185,220" : "255,240,170", 0, 0.99);
        glow(p.x, bodyY(p), 11, "255,200,230", 0.22);
      }
    }
    function shatter(p, rgb, many) {
      const n = many > 6 ? 6 : 9;
      glow(p.x, bodyY(p), 24, rgb, 0.28); ring(p.x, bodyY(p), 22, "235,248,255", 0.32);
      burst(p.x, bodyY(p), n, 105, "205,238,255", 0.55, 4.4, "shard", 170, 25);
    }

    // 同一招後續的擊（hit ≥ 1）：只在打到的地方補光效，不重播大字與字列
    function moreHit(ev, G) {
      const sh = I.show && I.show.ult === ev.ult ? I.show : null;
      const hero = heroIdOf(ev, G); if (!hero) return;
      const pal = sh ? sh.pal : palette(hero, num(ev.stage, 0));
      const tg = resolve(ev.targets, G);
      if (ev.ult === "volley") {   // 引擎在前三次彈射各送一個：in → on → at（箭本身由 chain 事件畫）
        if (!tg.length) return;
        const data = ultData("elf", "volley") || {}, words = Array.isArray(data.words) && data.words.length ? data.words.map(String) : ULTS.volley.words;
        let i = words.indexOf(String(ev.text)); if (i < 0) i = clamp((ev.hit | 0) - 1, 0, words.length - 1);
        const p = tg[tg.length - 1];
        ring(p.x, bodyY(p), 17, pal.rgb, 0.3); glow(p.x, bodyY(p), 15, pal.rgb, 0.2);
        if (sh) revealWord(sh, i);
        if (!I.words.some(r => r.cast || r.bounce))   // 被彈到的那隻怪頭上跳一下這個字（一次只跳一個，避免字疊字）
          addRow({ bounce: true, x: p.x, y: Math.max(topEdge(G) + 22, p.y - 28), words: [words[i]], cols: [ULTS.volley.cols[i % 3]], at: [0], size: 17, T: 0.6, plate: false });
        return;
      }
      if (ev.ult === "pierce" && sh) {   // 第二條線（雙穿）
        const to = ev.to || {}, from = ev.from || {}, x0 = num(from.x, sh.x), y0 = num(from.y, sh.y) - 10;
        let tx = num(ev.x2, num(to.x, NaN)), ty = num(ev.y2, num(to.y, NaN)) - 7;
        if ((!fin(tx) || !fin(ty)) && tg.length) { tx = tg[tg.length - 1].x; ty = bodyY(tg[tg.length - 1]); }
        if (fin(tx) && fin(ty)) {
          const ang = Math.atan2(ty - y0, tx - x0);
          const same = sh.beams.some(b => { const d = ang - Math.atan2(b.y1 - b.y0, b.x1 - b.x0); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.1; });
          if (!same && sh.beams.length < 4) {
            sh.ev.splice(0, sh.ei); sh.ei = 0;
            addBeam(sh, x0, y0, tx, ty, 0.1, tg); sh.ev.sort((a, c) => a.t - c.t);
            const m = I.auras.find(a => a.k === "mark"); if (m) m.targets = m.targets.concat(tg);
            return;
          }
        }
      }
      if (ev.ult === "blizzard") {
        const au = I.auras.find(a => a.k === "blizzard"), a = ev.area || {};
        if (au) { au.x = num(ev.cx, num(a.x, au.x)); au.y = num(ev.cy, num(a.y, au.y)); }
      }
      if (ev.ult === "rain" && (!sh || sh.t > 1.1)) for (const p of tg) shoot("arrow", p.x - 20, bodyY(p) - 70, p.x, bodyY(p), { rgb: pal.rgb, col: pal.accent, big: true });
      if (ev.ult === "treeGuard") { roots(tg, G); return; }
      if (ev.ult === "blessing") { petals(tg, G); return; }
      if (ev.ult === "burst") { const au = I.auras.find(a => a.k === "broke"); if (au) for (const p of tg) if (!au.targets.some(q => q.ref && q.ref === p.ref)) au.targets.push(p); }
      if (ev.ult === "freeze") { const au = I.auras.find(a => a.k === "ice"); if (au) for (const p of tg) if (!au.targets.some(q => q.ref && q.ref === p.ref)) au.targets.push(p); }
      for (const p of tg.slice(0, 8)) {
        if (ev.ult === "burst") shatter(p, pal.rgb, tg.length);
        else if (hero === "mage") burst(p.x, bodyY(p), 3, 40, "230,246,255", 0.35, 2.6, "flake", 20);
        else if (hero === "sylph") burst(p.x, bodyY(p), 3, 50, "200,250,130", 0.4, 3.8, "leaf", 60);
        else burst(p.x, bodyY(p), 3, 60, pal.rgb, 0.25, 1.5);
      }
    }
    function onUlt(ev, G, run) {
      if (!ev.ult) return;
      const hero = heroIdOf(ev, G); if (!hero) return;
      const key = hero + "|" + ev.ult + "|" + (ev.castId == null ? "" : ev.castId);
      const fresh = ev.castId != null ? key !== I.last : !(ev.hit > 0);
      if (fresh) { I.last = key; startShow(ev, G, run); } else moreHit(ev, G);
    }
    function onSpirit(ev, G) {
      const a = ev.a; if (!a || !fin(a.x) || !fin(a.y)) return;
      const h = G && G.heroes && G.heroes[a.owner || ev.owner || 0];
      I.spirits.push({ x: a.x, y: a.y, t: I.clock }); if (I.spirits.length > 8) I.spirits.shift();
      addAura({ k: "grow", T: 0.75, x: a.x, y: a.y, fx: h && fin(h.x) ? h.x : a.x, fy: h && fin(h.y) ? h.y - 14 : a.y - 20 });
      burst(a.x, a.y - 4, 9, 55, "180,240,100", 0.6, 4.2, "leaf", 90, 55);
      glow(a.x, a.y - 8, 26, "190,255,140", 0.35);
    }
    function onHeal(ev, G) {
      const end = G && G.map && G.map.end, n = Math.max(0, Math.round(num(ev.n, 0))); if (!n) return;
      const x = clamp(end ? num(end[0], 150) : 150, 36, 264), y = clamp(end ? num(end[1], 372) : 372, 60, 372);
      glow(x, y - 8, 40, "190,255,150", 0.6); ring(x, y - 6, 34, "200,255,160", 0.6);
      for (let i = 0; i < Math.min(8, 3 + n * 2); i++) spawn("heart", x + (rng() - 0.5) * 40, y - 6 - rng() * 12, (rng() - 0.5) * 14, -30 - rng() * 26, 0.9 + rng() * 0.4, 3.4 + rng() * 1.6, i % 3 ? "255,120,150" : "190,255,150", 0, 0.98);
      addRow({ x, y: y - 40, words: ["+" + n + " 命"], cols: ["#d8ffb0"], at: [0], size: 16, T: 1.3, plate: false, zh: true });
      beep(660, 0.18, "sine", 0.035); beep(990, 0.22, "sine", 0.025);
    }
    // 夥伴版騎士盾牆：一圈小盾升起（跟著夥伴騎士；放招期間 wallT > 0 一直在）
    function onCmpWall(ev, G) {
      if (!fin(ev.x) || !fin(ev.y)) return;
      const h = ((G && G.heroes) || []).find((o, i) => i > 0 && o.id === "knight");
      gameAura("cwall", G, clamp(num(ev.t, 5), 0.5, 20), { x: ev.x, y: ev.y, r: clamp(num(ev.r, 60), 20, 120), h: h || null });
      addRow({ x: ev.x, y: Math.max(topEdge(G) + 22, ev.y - 52), words: ["STOP!"], cols: ["#ffe27a"], at: [0.04], size: 17, T: 0.9, plate: false });
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; spawn("dust", ev.x + Math.cos(a) * 40, ev.y + Math.sin(a) * 28, Math.cos(a) * 30, -8, 0.5, 3.4, "200,180,130", -8, 0.9); }
      if (G && G.heroes) { const i = G.heroes.indexOf(h); if (i > 0) I.cast[i] = 0.7; }
    }
    function onCmpSpirit(ev, G) {
      const s = I.spirits[I.spirits.length - 1]; if (!s || I.clock - s.t > 0.4) return;
      addRow({ x: s.x, y: Math.max(topEdge(G) + 22, s.y - 40), words: ["grow"], cols: ["#d8ff8a"], at: [0.05], size: 17, T: 0.9, plate: false });
      const i = ((G && G.heroes) || []).findIndex((o, k) => k > 0 && o.id === "sylph"); if (i > 0) I.cast[i] = 0.7;
    }

    // 永凍之心（法師終極）：城堡危急時自動全場凍住
    function onHeart(ev, G) {
      if (!fin(ev.x) || !fin(ev.y)) return;
      gameAura("ice", G, 2.4, { targets: resolve(((G && G.enemies) || []).filter(e => e.frozenT > 0), G) });
      ring(ev.x, ev.y - 6, 120, "205,240,255", 0.6); glow(ev.x, ev.y - 12, 44, "170,222,255", 0.5);
      addRow({ x: ev.x, y: Math.max(topEdge(G) + 22, ev.y - 46), words: ["永凍之心！"], cols: ["#d4f2ff"], at: [0], size: 17, T: 1.2, plate: false, zh: true });
      beep(1500, 0.35, "sine", 0.035);
    }

    function event(ev, G, run) {
      if (!ev) return;
      switch (ev.k) {
        case "slash": onSlash(ev, G); break;
        case "chain": onChain(ev, G); break;
        case "elfCrit": case "mageCrit": if (fin(ev.x) && fin(ev.y)) { const c = ev.k === "elfCrit" ? "255,236,150" : "190,235,255"; glow(ev.x, ev.y - 7, 17, c, 0.2); burst(ev.x, ev.y - 7, 7, 105, c, 0.28, 1.9); } break;
        case "mageShard": if (fin(ev.x) && fin(ev.y)) { ring(ev.x, ev.y - 5, clamp(num(ev.r, 24), 8, 80), "200,238,255", 0.3); burst(ev.x, ev.y - 7, 7, 80, "205,238,255", 0.4, 3.4, "shard", 140, 20); } break;
        case "mageHeart": onHeart(ev, G); break;
        case "spiritHit": if (fin(ev.x) && fin(ev.y)) burst(ev.x, ev.y - 6, 3, 40, "180,240,100", 0.3, 3, "leaf", 50); break;
        case "heroAwake": {
          I.awake = { ev, start: I.clock };
          const rgb = { knight: "255,218,118", elf: "141,255,228", mage: "148,200,255", sylph: "199,255,134" }[ev.hero];
          if (!rgb) break;
          const pos = rowSpot(ev.x, ev.y, G, run);
          addRow({ x: clamp(pos.x, 66, 234), y: pos.y, words: ["Ⅲ · " + ev.text], cols: ["rgb(" + rgb + ")"], at: [0], size: 15, T: 1.25, zh: true });
          if (!I.reduced) {
            ring(ev.x, ev.y - 8, 30, rgb, .4);
            for (const p of ev.targets.slice(0, I.lite ? 2 : 5)) ring(p.x, p.y - 5, 15, rgb, .35);
          }
          break;
        }
        case "heroUlt": onUlt(ev, G, run); break;
        case "spirit": onSpirit(ev, G); break;
        case "heroHeal": onHeal(ev, G); break;
        case "cmpWall": onCmpWall(ev, G); break;
        case "cmpSpirit": onCmpSpirit(ev, G); break;
      }
    }

    // ═════ 推進
    function update(dt, G) {
      dt = clamp(num(dt, 0), 0, 0.1);
      I.clock += dt;
      if (I.awake && I.clock - I.awake.start >= 1.1) I.awake = null;
      for (const k in I.cast) if ((I.cast[k] -= dt) <= 0) delete I.cast[k];
      if (I.nP) for (let i = 0; i < MAX_P; i++) {
        const p = I.P[i]; if (!p.on) continue;
        p.t += dt; if (p.t >= p.T) { p.on = false; I.nP--; continue; }
        const d = Math.pow(p.dr, dt * 60); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (!I.reduced) p.rot += p.vr * dt;
      }
      for (const q of I.S) { if (!q.on) continue; q.t += dt; if (q.t >= q.T) { q.on = false; impact(q); } }
      const sh = I.show;
      if (sh) {
        sh.t += dt;
        I.budget = sh;
        try {
          while (sh.ei < sh.ev.length && sh.ev[sh.ei].t <= sh.t) { const e = sh.ev[sh.ei++]; try { e.fn(sh); } catch (err) { logErr(err); } }
          for (const a of sh.arrows) if (!a.hit && sh.t >= a.t) {
            a.hit = true; live(a.p, G);
            const x = a.p.x + a.ox, y = (a.filler ? a.p.y : bodyY(a.p)) + a.oy;
            if (a.filler) spawn("dust", x, y + 2, 0, -10, 0.35, 2.4, "200,190,140", 0, 0.9);
            else { burst(x, y, 3, 60, sh.pal.rgb, 0.22, 1.4); glow(x, y, 9, sh.pal.rgb, 0.14); }
          }
        } finally { I.budget = null; }
        if (sh.t >= sh.T) finishShow(sh);
      }
      for (let i = I.words.length - 1; i >= 0; i--) { const r = I.words[i]; if (r !== (sh && sh.row)) r.t += dt; else r.t = sh.t; if (r.t >= r.T) I.words.splice(i, 1); }
      const gt = gtime(G);
      for (let i = I.auras.length - 1; i >= 0; i--) {
        const a = I.auras[i]; a.real = num(a.real, 0) + dt;
        if (a.T != null ? a.real >= a.T : gt >= a.end) I.auras.splice(i, 1);
      }
    }

    function timeScale() {
      const sh = I.show; if (!sh || sh.t < sh.hit) return 1;
      const { tr, t, hit } = sh, stopEnd = hit + tr.stop;
      if (t < stopEnd) return 0;
      if (I.reduced || !tr.slowT) return 1;
      const slowEnd = stopEnd + tr.slowT;
      return lerp(tr.slow, 1, clamp((t - slowEnd) / 0.15, 0, 1));
    }
    function cameraTransform() {
      const sh = I.show; if (!sh || I.reduced) return null;
      const { t, tr } = sh;
      const release = sh.T - (sh.tier === 3 ? 0.42 : 0.26);
      const z = 1 + (tr.zoom - 1) * easeOut(t / 0.14) * (1 - easeOut((t - release) / (sh.T - release)));
      if (z <= 1) return null;
      const x = sh.fx, y = sh.fy;
      const u = (t - sh.hit) / tr.shakeT, a = u < 0 || u >= 1 || I.lite ? 0 : tr.shake * (1 - u) ** 2;
      return { z, x, y,
        dx: clamp(a * Math.sin(t * 91.7) * 0.8, (1 - z) * (FW - x), (z - 1) * x),
        dy: clamp(a * Math.sin(t * 79.1 + 0.6) * 0.8, (1 - z) * (FH - y), (z - 1) * y) };
    }
    const busy = () => !!I.show;
    const casting = idx => (I.cast[idx || 0] || 0) > 0;

    // ═════ 繪圖
    function logErr(e) { if (!I.errLogged) { I.errLogged = true; try { console.error("[HeroFX]", e); } catch (er) {} } }
    function glowAt(ctx, x, y, r, rgb, a) {
      if (!(a > 0) || !(r > 0) || (I.lite && r > 30)) return;
      const spr = radialSprite("g" + rgb, rgb, [[0, 0.7], [0.4, 0.3], [1, 0]]), pa = ctx.globalAlpha;
      ctx.globalAlpha = clamp(a, 0, 1);
      if (spr) ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
      else { ctx.fillStyle = rgba(rgb, 0.3); ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = pa;
    }
    function paintTxt(ctx, str, x, y, size, fill, o) {
      ctx.font = "900 " + size + "px " + (o.zh ? FONT_ZH : FONT_EN);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      if (o.glow && !I.lite) { ctx.strokeStyle = o.glow; ctx.lineWidth = size * 0.55; ctx.strokeText(str, x, y); }
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2.4, size * 0.24); ctx.strokeText(str, x, y);
      ctx.fillStyle = fill; ctx.fillText(str, x, y);
    }
    // 文字貼圖：中文大字的粗描邊每幀重畫很貴 → 同一個字（字級、顏色、解析度相同）只畫一次，之後只貼圖。沒有 document 就直接畫
    function textSprite(str, size, fill, o) {
      if (typeof document === "undefined") return null;
      const key = str + "|" + size + "|" + fill + "|" + (o.zh ? 1 : 0) + "|" + (o.glow && !I.lite ? o.glow : "") + "|" + I.q;
      let e = I.text.get(key); if (e !== undefined) return e;
      e = null;
      try {
        const c = document.createElement("canvas"), g = c.getContext("2d");
        g.font = "900 " + size + "px " + (o.zh ? FONT_ZH : FONT_EN);
        const w = Math.ceil(num(g.measureText(str).width, str.length * size) + size * 0.9), h = Math.ceil(size * 1.9);
        c.width = Math.max(1, Math.ceil(w * I.q)); c.height = Math.max(1, Math.ceil(h * I.q));
        g.setTransform(I.q, 0, 0, I.q, 0, 0); paintTxt(g, str, w / 2, h / 2, size, fill, o);
        e = { c, w, h };
      } catch (er) { e = null; }
      if (I.text.size >= 48) I.text.delete(I.text.keys().next().value);
      I.text.set(key, e); return e;
    }
    // k＝彈出時的放大倍率（貼圖不用重畫）
    function txt(ctx, str, x, y, size, fill, o, k) {
      o = o || {}; k = k || 1; str = String(str); size = Math.max(1, Math.round(size * 2) / 2);
      const sp = textSprite(str, size, fill, o);
      if (sp) ctx.drawImage(sp.c, x - sp.w * k / 2, y - sp.h * k / 2, sp.w * k, sp.h * k);
      else paintTxt(ctx, str, x, y, Math.round(size * k * 2) / 2, fill, o);
    }
    // 持續類光效的淡入淡出（遊戲時間）
    const auraA = (a, G) => { const t = gtime(G); return env(t, a.t0 - 0.001, a.end, 0.2, 0.45) * Math.min(1, 0.25 + a.real / 0.2); };

    // ───── 地面層（怪和英雄腳下）
    function drawGround(ctx, G) {
      if (!I.show && !I.auras.length) return;
      ctx.save();
      try {
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        const sh = I.show;
        if (sh && (sh.ult === "rain" || sh.ult === "stampede")) {   // 被打的路段亮起來
          const all = sh.allRoutes && G && G.map && G.map.routes, a = env(sh.t, 0.04, 1.5, 0.15, 0.4);
          for (const rt of all ? G.map.routes : [routeAt(G, sh.route)]) {
            if (!rt || !(a > 0)) continue;
            const lo = !all && sh.seg ? sh.seg[0] : 0, hi = !all && sh.seg ? sh.seg[1] : rt.len;
            ctx.beginPath(); let first = true;
            for (let d = lo; d <= hi + 9.9; d += 10) { const q = posOn(rt, Math.min(d, hi)); if (!q) continue; if (first) { ctx.moveTo(q.x, q.y + 3); first = false; } else ctx.lineTo(q.x, q.y + 3); }
            ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = rgba(sh.pal.rgb, 0.11 * a); ctx.lineWidth = 24; ctx.stroke();
            ctx.strokeStyle = rgba(sh.pal.rgb, 0.35 * a); ctx.lineWidth = 2; ctx.stroke(); ctx.globalCompositeOperation = "source-over";
          }
        }
        for (const a of I.auras) {
          if (a.k === "blizzard") {
            const al = auraA(a, G); if (al <= 0) continue;
            ctx.fillStyle = rgba("170,220,255", 0.2 * al); ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, TAU); ctx.fill();
            glowAt(ctx, a.x, a.y, a.r * 1.08, "200,235,255", 0.35 * al);
            ctx.setLineDash([7, 5]); ctx.lineDashOffset = I.reduced ? 0 : -(a.real * 22) % 12;
            ctx.strokeStyle = rgba("225,244,255", 0.85 * al); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
          } else if (a.k === "volley") {
            const h = G && G.heroes && G.heroes[0], al = auraA(a, G); if (al <= 0 || (h && h.dead > 0)) continue;
            const x = h && fin(h.x) ? h.x : a.x, y = (h && fin(h.y) ? h.y : a.y) + 5, left = clamp((a.end - gtime(G)) / a.dur, 0, 1);
            glowAt(ctx, x, y - 8, 26, a.rgb, 0.5 * al);
            ctx.strokeStyle = rgba("12,17,34", 0.55 * al); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, 17, 7.5, 0, 0, TAU); ctx.stroke();
            ctx.strokeStyle = rgba(a.rgb, 0.95 * al); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(x, y, 17, 7.5, 0, -PI / 2, -PI / 2 + TAU * Math.max(0.001, left)); ctx.stroke();
          } else if (a.k === "bless") {
            const al = auraA(a, G); if (al <= 0) continue;
            const pulse = I.reduced ? 1 : 0.8 + 0.2 * Math.sin(a.real * 6);
            for (const tw of (G && G.towers) || []) {
              if (!fin(tw.x) || !fin(tw.y)) continue;
              glowAt(ctx, tw.x, tw.y, 24, a.rgb, 0.55 * al * pulse);
              ctx.strokeStyle = rgba(a.rgb, 0.95 * al * pulse); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 2, 19, 8, 0, 0, TAU); ctx.stroke();
            }
          } else if (a.k === "grow") {
            const u = clamp(a.real / a.T, 0, 1), al = 1 - u;
            ctx.strokeStyle = rgba("190,255,130", al); ctx.lineWidth = 2.2 * al + 0.5;
            for (const k of [1, 0.6]) { ctx.beginPath(); ctx.ellipse(a.x, a.y + 4, (8 + 22 * easeOut(u)) * k, (3.4 + 9 * easeOut(u)) * k, 0, 0, TAU); ctx.stroke(); }
            // 藤蔓從精靈伸到召喚點
            const g = easeOut(a.real / 0.28), va = env(a.real, 0, a.T, 0.05, 0.35);
            if (va > 0) {
              const mx = (a.fx + a.x) / 2, my = Math.min(a.fy, a.y) - 30;
              ctx.beginPath(); ctx.moveTo(a.fx, a.fy);
              for (let i = 1; i <= 12; i++) { const s = g * i / 12, q = 1 - s; ctx.lineTo(q * q * a.fx + 2 * q * s * mx + s * s * a.x, q * q * a.fy + 2 * q * s * my + s * s * a.y); }
              ctx.strokeStyle = rgba("20,60,24", 0.7 * va); ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = rgba("160,235,100", va); ctx.lineWidth = 1.6; ctx.stroke();
            }
          }
        }
      } catch (e) { logErr(e); }
      ctx.restore();
    }

    function drawAuraTop(ctx, G) {
      for (const a of I.auras) {
        if (a.k === "blizzard") {
          const al = auraA(a, G); if (al <= 0) continue;
          const n = I.lite ? 12 : I.reduced ? 14 : 26, spin = I.reduced ? 0.08 : 0.55;
          ctx.strokeStyle = rgba("240,250,255", 0.9 * al); ctx.lineWidth = 0.9;
          for (let i = 0; i < n; i++) {
            const rr = a.r * Math.sqrt(0.06 + 0.94 * hash(i + 1)), ang = hash(i + 50) * TAU + a.real * spin * (1.4 - rr / a.r);
            const fall = ((a.real * (I.reduced ? 0.12 : 0.5) * (0.6 + hash(i + 9)) + hash(i + 70)) % 1);
            const x = a.x + Math.cos(ang) * rr, y = a.y + Math.sin(ang) * rr * 0.86 - 22 + fall * 28;
            flakePath(ctx, x, y, 1.8 + hash(i + 20) * 2.8, a.real * 1.5 + i); ctx.globalAlpha = Math.sin(fall * PI); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          // 大雪花上寫 more／most（開場字列結束後輪流飄）
          const words = a.words && a.words.length ? a.words : ULTS.blizzard.words;
          if (a.real > 1.7) for (let i = 0; i < Math.min(2, words.length); i++) {
            const ph = (a.real * 0.34 + i * 0.5) % 1, fa = Math.sin(ph * PI) * al;
            if (fa <= 0.03) continue;
            const x = clamp(a.x + (i ? 1 : -1) * a.r * 0.45 + (I.reduced ? 0 : Math.sin(a.real * 2 + i * 3) * 8), 28, 272), y = a.y - a.r * 0.5 + ph * a.r * 0.8;
            ctx.globalAlpha = fa; flakePath(ctx, x, y, 17, a.real * 0.8); ctx.strokeStyle = rgba("225,244,255", 0.7); ctx.lineWidth = 1.4; ctx.stroke();
            txt(ctx, String(words[i]), x, y, 12.5, i ? "#ffffff" : "#cdeeff"); ctx.globalAlpha = 1;
          }
        } else if (a.k === "volley") {
          const h = G && G.heroes && G.heroes[0], al = auraA(a, G); if (al <= 0 || (h && h.dead > 0)) continue;
          const x = h && fin(h.x) ? h.x : a.x, y = (h && fin(h.y) ? h.y : a.y) - 10, rot = I.reduced ? 0.6 : a.real * 7;
          ctx.globalCompositeOperation = "lighter";
          for (let i = 0; i < 3; i++) {
            const a0 = rot + i * TAU / 3;
            ctx.strokeStyle = rgba(a.rgb, 0.8 * al); ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.ellipse(x, y + (i - 1) * 7, 17 - Math.abs(i - 1) * 2, 6, 0, a0, a0 + 1.9); ctx.stroke();
          }
          ctx.globalCompositeOperation = "source-over";
        } else if (a.k === "root") {
          const u = clamp(a.real / a.T, 0, 1), g = easeOut(u / 0.3), al = 1 - clamp((u - 0.55) / 0.45, 0, 1);
          ctx.globalAlpha = al;
          for (let i = 0; i < 4; i++) {
            const x = a.x + [-11, -4, 5, 12][i], y = a.y + 5 + (i % 2) * 2, h = (i % 2 ? 19 : 13) * g, lean = [-4, 2, -2, 4][i];
            ctx.beginPath(); ctx.moveTo(x - 2.8, y); ctx.quadraticCurveTo(x + lean * 0.2, y - h * 0.6, x + lean, y - h); ctx.quadraticCurveTo(x + lean * 0.4 + 1.6, y - h * 0.45, x + 2.8, y); ctx.closePath();
            ctx.fillStyle = i % 2 ? "#9a6c3a" : "#6cb438"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (a.k === "whip") {
          const u = clamp(a.real / a.T, 0, 1), g = easeOut(u / 0.4), al = 1 - clamp((u - 0.5) / 0.5, 0, 1), mx = (a.x0 + a.x1) / 2, my = Math.min(a.y0, a.y1) - 14;
          ctx.beginPath(); ctx.moveTo(a.x0, a.y0); for (let i = 1; i <= 8; i++) { const s = g * i / 8, q = 1 - s; ctx.lineTo(q * q * a.x0 + 2 * q * s * mx + s * s * a.x1, q * q * a.y0 + 2 * q * s * my + s * s * a.y1); }
          ctx.strokeStyle = rgba("20,60,24", 0.8 * al); ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = rgba("170,240,100", al); ctx.lineWidth = 1.6; ctx.stroke();
        } else if (a.k === "ice") {
          const age = a.real;
          for (const p of a.targets) {
            const r = p.ref; if (r && !alive(r, G)) continue;
            const frozen = r ? r.frozenT > 0.02 : false;
            if (!frozen && age > 0.9) continue;
            live(p, G);
            const al = frozen ? Math.min(1, 0.3 + (r.frozenT || 0) * 2) : env(age, 0, 0.9, 0.1, 0.35), k = easeOutBack((age - 0.14) / 0.2);
            if (age < 0.14 || al <= 0) continue;
            iceShell(ctx, p, k, al);
          }
        } else if (a.k === "mark") {
          for (const p of a.targets) {
            const r = p.ref; if (!r || !alive(r, G) || !(r.knVulnT > 0)) continue;
            live(p, G);
            const x = p.x, y = bodyY(p), rad = 11.5, rot = I.reduced ? 0 : a.real * 2;
            for (const [col, lw] of [[INK, 3.4], ["#ffd75e", 1.7]]) {
              ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke();
              ctx.beginPath(); for (let i = 0; i < 4; i++) { const g = rot + i * PI / 2; ctx.moveTo(x + Math.cos(g) * (rad - 4), y + Math.sin(g) * (rad - 4)); ctx.lineTo(x + Math.cos(g) * (rad + 4), y + Math.sin(g) * (rad + 4)); } ctx.stroke();
            }
          }
        } else if (a.k === "broke") {   // 破甲：裂開的小盾
          for (const p of a.targets) {
            const r = p.ref; if (!r || !alive(r, G) || !(r.knBrkT > 0 || r.knArmT > 0) || a.real < 0.4) continue;
            live(p, G);
            const x = p.x + 10, y = bodyY(p) - 3;
            shieldPath(ctx, x, y, 8, 10); ctx.fillStyle = "#7fb6e0"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + 1, y - 10); ctx.lineTo(x - 1.5, y - 6); ctx.lineTo(x + 1.5, y - 4); ctx.lineTo(x - 0.5, y); ctx.stroke();
          }
        } else if (a.k === "bless") {
          const al = auraA(a, G); if (al <= 0) continue;
          const tws = (G && G.towers) || [], n = I.lite || I.reduced ? 2 : 3;
          for (let j = 0; j < tws.length; j++) {
            const tw = tws[j]; if (!fin(tw.x) || !fin(tw.y)) continue;
            for (let i = 0; i < n; i++) {
              const ph = I.reduced ? (i + 0.5) / n : (a.real * 0.85 + i / n + hash(j + 3)) % 1;
              ctx.globalAlpha = Math.sin(ph * PI) * al;
              leafPath(ctx, tw.x + Math.sin(i * 2.6 + j + ph * 3) * 14, tw.y - 4 - ph * 38, 6.5, 3.4, -PI / 2 + Math.sin(ph * 6 + i) * 0.7);
              ctx.fillStyle = i === 1 ? a.petal || "#ff9cc8" : "#c4f468"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke();
            }
            // 加速箭頭
            const bob = I.reduced ? 0 : Math.sin(a.real * 7 + j) * 2, x = tw.x + 15, y = tw.y - 14 + bob;
            ctx.globalAlpha = al; ctx.beginPath(); for (const dy of [0, 5]) { ctx.moveTo(x - 4, y + dy + 2); ctx.lineTo(x, y + dy - 2); ctx.lineTo(x + 4, y + dy + 2); }
            ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = "#e2ff9a"; ctx.lineWidth = 1.6; ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (a.k === "cwall") {
          const al = auraA(a, G); if (al <= 0) continue;
          const h = a.h; if (h) { if (h.dead > 0 || (a.real > 0.4 && h.wallT !== undefined && !(h.wallT > 0))) continue; if (fin(h.x) && fin(h.y)) { a.x = h.x; a.y = h.y; } }
          const n = I.lite ? 6 : 9, R = a.r * 0.72;
          for (let i = 0; i < n; i++) {
            const g = -PI / 2 + i * TAU / n, k = clamp(easeOutBack((a.real - 0.02 - Math.min(i, n - i) * 0.025) / 0.14), 0, 1.2); if (k <= 0) continue;
            const x = a.x + Math.cos(g) * R, y = a.y + Math.sin(g) * R * 0.7 + 5, fresh = clamp(1 - a.real / 0.9, 0, 1);
            ctx.globalAlpha = al * (0.7 + 0.3 * fresh);
            shieldPath(ctx, x, y, 11, 15 * k); ctx.fillStyle = "#2a4a80"; ctx.fill(); ctx.strokeStyle = "#e8c070"; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x, y - 12.5 * k); ctx.lineTo(x, y - 4 * k); ctx.moveTo(x - 3.2, y - 9.5 * k); ctx.lineTo(x + 3.2, y - 9.5 * k); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    function iceShell(ctx, p, k, a) {
      const x = p.x, y = p.y + (p.fly ? -8 : 2), s = clamp(k, 0, 1.2);
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.moveTo(x - 11 * s, y + 3); ctx.lineTo(x - 12 * s, y - 9 * s); ctx.lineTo(x - 5 * s, y - 17 * s); ctx.lineTo(x - 1, y - 23 * s); ctx.lineTo(x + 5 * s, y - 15 * s); ctx.lineTo(x + 12 * s, y - 11 * s); ctx.lineTo(x + 10 * s, y + 3); ctx.lineTo(x, y + 6 * s); ctx.closePath();
      ctx.fillStyle = "rgba(160,220,255,.34)"; ctx.fill(); ctx.strokeStyle = "rgba(235,250,255,.95)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 8 * s); ctx.lineTo(x - 4 * s, y - 13 * s); ctx.moveTo(x - 9 * s, y - 3); ctx.lineTo(x - 8 * s, y - 5 * s); ctx.moveTo(x + 4 * s, y + 1); ctx.lineTo(x + 8 * s, y - 4 * s);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function drawDeerFallback(ctx, x, y, dir, t, al) {
      const step = Math.sin(t * 18) * 3;
      ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y + 5); ctx.scale(dir, 1);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.beginPath(); for (const [lx, s] of [[-6, step], [-3, -step], [4, -step], [7, step]]) { ctx.moveTo(lx, -8); ctx.lineTo(lx + s, 0); } ctx.stroke();
      ctx.strokeStyle = "#c8844a"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = "#e0a060"; ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, -10, 9, 4.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(10, -17, 4.2, 3, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(7, -27); ctx.lineTo(4, -29); ctx.moveTo(8, -24); ctx.lineTo(11, -28); ctx.strokeStyle = "#f4e0b0"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }
    function drawShow(ctx, G) {
      const sh = I.show; if (!sh) return;
      const t = sh.t, pal = sh.pal;
      // 放招的人身上的光
      const aa = env(t, 0, 0.8, 0.06, 0.35);
      if (aa > 0) { ctx.globalCompositeOperation = "lighter"; glowAt(ctx, sh.x, sh.y - 10, 24, pal.rgb, 0.7 * aa); ctx.globalCompositeOperation = "source-over"; }
      if (sh.ult === "rain") {
        const fall = 0.17;
        for (const a of sh.arrows) {
          const u = (t - (a.t - fall)) / fall; if (u < 0) continue;
          const fa = u <= 1 ? 1 : 1 - (t - a.t - 0.12) / 0.2; if (fa <= 0) continue;
          const tx = a.p.x + a.ox, ty = (a.filler ? a.p.y : bodyY(a.p)) + a.oy, k = Math.min(1, u * u);
          const x = tx - 24 * (1 - k), y = ty - 95 * (1 - k), ang = Math.atan2(95, 24);
          ctx.globalAlpha = Math.min(1, fa);
          if (u < 1) { const k2 = Math.min(1, u * 2); for (const [w, col, al] of [[5, pal.rgb, 0.45], [1.6, "255,255,255", 0.75]]) { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 11 * k2, y - 44 * k2); ctx.stroke(); } }
          arrowShape(ctx, x, y, ang, 18, pal.rgb, pal.accent, 1.55);
        }
        ctx.globalAlpha = 1;
      } else if (sh.ult === "pierce") {
        for (const b of sh.beams) {
          const dt = t - b.t; if (dt < 0) continue;
          const u = clamp(dt / b.fly, 0, 1), fa = 1 - clamp((dt - 0.5) / 0.65, 0, 1); if (fa <= 0) continue;
          const x = lerp(b.x0, b.x1, easeOut(u)), y = lerp(b.y0, b.y1, easeOut(u)), ang = Math.atan2(b.y1 - b.y0, b.x1 - b.x0), thin = 1 - clamp(dt / 0.9, 0, 0.75);
          ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
          for (const [w, col, al] of [[22, pal.rgb, 0.22], [10, "255,226,140", 0.5], [2.6, "255,255,255", 0.95]]) { ctx.strokeStyle = rgba(col, al * fa); ctx.lineWidth = w * thin; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(x, y); ctx.stroke(); }
          // 穿過雲層的氣流圈
          for (let i = 1; i <= 3; i++) {
            const s = i * 0.22, ru = (dt - s * b.fly) / 0.35; if (ru < 0 || ru > 1) continue;
            const rx = lerp(b.x0, b.x1, s), ry = lerp(b.y0, b.y1, s);
            ctx.strokeStyle = rgba("235,255,235", 0.8 * (1 - ru)); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(rx, ry, 3 + ru * 5, 7 + ru * 17, ang, 0, TAU); ctx.stroke();
          }
          ctx.globalCompositeOperation = "source-over";
          if (u < 1) arrowShape(ctx, x, y, ang, 34, "255,236,160", "#9dff9a", 2.4);
        }
      } else if (sh.ult === "freeze") {
        const u = (t - 0.04) / 0.5;
        if (u > 0 && u < 1) {
          const r = 14 + 300 * easeOut(u), a = 1 - u;
          ctx.beginPath(); ctx.arc(sh.x, sh.y - 8, r, 0, TAU);
          if (!I.lite) { ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = rgba(pal.rgb, 0.55 * a); ctx.lineWidth = 18 * a + 2; ctx.stroke(); }   // 寬光環吃填色，省電版只畫細線
          ctx.strokeStyle = rgba("255,255,255", 0.85 * a); ctx.lineWidth = I.lite ? 2.6 : 1.6; ctx.stroke(); ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = rgba("240,250,255", 0.9 * a); ctx.lineWidth = 1.2;
          const n = I.lite ? 6 : 14;
          for (let i = 0; i < n; i++) { const g = i / n * TAU + 0.3; flakePath(ctx, sh.x + Math.cos(g) * r, sh.y - 8 + Math.sin(g) * r, 6, i + (I.reduced ? 0 : t * 4)); ctx.stroke(); }
        }
      } else if (sh.ult === "burst") {
        if (t < sh.hit) for (const p of sh.shells) {
          live(p, G); iceShell(ctx, p, easeOutBack(t / 0.14), Math.min(1, t / 0.06));
          if (t > 0.13) { const x = p.x, y = bodyY(p); ctx.beginPath(); ctx.moveTo(x - 1, y - 12); ctx.lineTo(x + 2, y - 4); ctx.lineTo(x - 3, y + 1); ctx.lineTo(x + 1, y + 8); ctx.moveTo(x + 2, y - 4); ctx.lineTo(x + 8, y - 1); ctx.strokeStyle = "#123a66"; ctx.lineWidth = 1.2; ctx.stroke(); }
        }
        const u = (t - sh.hit) / 0.34;
        if (u >= 0 && u < 1) for (const p of sh.shells) {   // 向外刺出的冰稜
          const x = p.x, y = bodyY(p), a = 1 - u;
          for (let i = 0; i < 6; i++) {
            const g = i / 6 * TAU + 0.4, r = 9 + 15 * easeOut(u);
            ctx.globalAlpha = a; diamond(ctx, x + Math.cos(g) * r, y + Math.sin(g) * r, 15 * (1 - u * 0.5), 5, g); ctx.fillStyle = i % 2 ? "#ffffff" : "#9fd8ff"; ctx.fill(); ctx.strokeStyle = "#1c4a7a"; ctx.lineWidth = 0.8; ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        // 「the hardest」後面的大冰晶
        if (sh.row) {
          const a = env(t, sh.hit, 1.6, 0.06, 0.3); if (a > 0) {
            const k = easeOutBack((t - sh.hit) / 0.18);
            ctx.globalAlpha = 0.75 * a;
            const rx = clamp(sh.row.x, 92, 208);
            for (let i = 0; i < 12; i++) {
              const up = i < 7, j = up ? i - 3 : i - 9, g = (up ? -PI / 2 : PI / 2) + j * (up ? 0.28 : -0.34), len = (up ? 30 - Math.abs(j) * 3 : 20) * k;
              diamond(ctx, rx + j * (up ? 27 : 38), sh.row.y + (up ? -24 : 22) * k, len, len * 0.42, g); ctx.fillStyle = "#8ccfff"; ctx.fill(); ctx.strokeStyle = "#e8f8ff"; ctx.lineWidth = 1; ctx.stroke();
            }
            ctx.globalAlpha = 1;
          }
        }
      } else if (sh.ult === "stampede" && sh.deer) {
        const D = sh.deer, rt = routeAt(G, sh.route), A = art(), has = A && typeof A.drawDeer === "function", list = D.visible;
        list.length = 0;
        const count = I.reduced || I.lite ? Math.ceil(D.N / 2) : D.N;
        for (let i = 0; i < count; i++) {
          const phase = (t - 0.04 - i * 0.062) / D.run; if (phase < 0 || phase > 1.08) continue;
          const u = I.reduced ? 0.36 + i * 0.09 : phase;
          let x, y, nx;
          const side = (i % 3 - 1) * 9;
          if (rt && D.d0 > D.d1) {
            const d = lerp(D.d0, D.d1, clamp(u, 0, 1)), p = posOn(rt, d), q = posOn(rt, d - 7) || p, b = posOn(rt, d + 7) || p; if (!p) continue;
            const vx = q.x - b.x, vy = q.y - b.y, L = Math.hypot(vx, vy) || 1;
            x = p.x - vy / L * side; y = p.y + vx / L * side * 0.6; nx = vx;
          } else { x = lerp(FW + 30, -30, clamp(u, 0, 1)); y = sh.ay + side; nx = -1; }
          const d = D.slots[i];
          if (Math.abs(nx) > 1) d.dir = nx > 0 ? 1 : -1;
          d.x = x; d.y = y; d.al = Math.min(1, phase / 0.08, Math.max(0, (1.08 - phase) / 0.18));
          list.push(d);
        }
        list.sort((a, b) => a.y - b.y);
        for (const d of list) {
          if (d.al <= 0) continue;
          ctx.globalCompositeOperation = "lighter"; glowAt(ctx, d.x, d.y - 8, 22, pal.rgb, 0.55 * d.al); ctx.globalCompositeOperation = "source-over";
          const phase = I.reduced ? 0 : t + d.i * 0.07;
          if (has) A.drawDeer(ctx, d.x, d.y, { kind: d.i % 3, stage: sh.stage, t: phase, dir: d.dir, alpha: d.al, scale: 1.2, noFx: I.lite || I.reduced });
          else drawDeerFallback(ctx, d.x, d.y, d.dir, phase, d.al);
        }
      }
    }
    function drawShots(ctx) {
      for (const q of I.S) {
        if (!q.on) continue;
        const u = clamp(q.t / q.T, 0, 1), dist = Math.hypot(q.x1 - q.x0, q.y1 - q.y0), arc = Math.min(14, dist * 0.12) * (q.k === "arrow" ? 0.6 : 1);
        const x = lerp(q.x0, q.x1, u), y = lerp(q.y0, q.y1, u) - Math.sin(u * PI) * arc;
        const ang = Math.atan2((q.y1 - q.y0) - Math.cos(u * PI) * PI * arc, q.x1 - q.x0);
        const tl = Math.min(dist * u, q.big ? 34 : 22), bx = x - Math.cos(ang) * tl, by = y - Math.sin(ang) * tl;
        ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
        ctx.strokeStyle = rgba(q.rgb, q.k === "leaf" ? 0.4 : 0.6); ctx.lineWidth = q.k === "ice" ? 4 : q.big ? 4.5 : 2.2;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
        if (q.k !== "arrow" || q.big) glowAt(ctx, x, y, q.big ? 12 : 10, q.rgb, 0.85);
        ctx.globalCompositeOperation = "source-over";
        if (q.k === "arrow") arrowShape(ctx, x, y, ang, q.big ? 18 : 14, q.rgb, q.col, q.big ? 1.5 : 1.2);
        else if (q.k === "ice") {
          diamond(ctx, x, y, 14.5, 8, ang); ctx.fillStyle = "#bfe8ff"; ctx.fill(); ctx.strokeStyle = "#143f6e"; ctx.lineWidth = 1; ctx.stroke();
          diamond(ctx, x, y, 8.5, 3, ang); ctx.fillStyle = "#ffffff"; ctx.fill();
        } else {
          const spin = ang + (I.reduced ? 0.5 : q.t * 28);
          leafPath(ctx, x, y, 12.5, 7.4, spin); ctx.fillStyle = "#b4ec54"; ctx.fill(); ctx.strokeStyle = "#1c4a14"; ctx.lineWidth = 0.9; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x - Math.cos(spin) * 3.4, y - Math.sin(spin) * 3.4); ctx.lineTo(x + Math.cos(spin) * 3.4, y + Math.sin(spin) * 3.4); ctx.strokeStyle = "#f4ffd8"; ctx.lineWidth = 0.7; ctx.stroke();
          ctx.fillStyle = q.col; for (const k of [0.45, 0.85]) { ctx.beginPath(); ctx.arc(lerp(x, bx, k), lerp(y, by, k) + Math.sin(k * 9 + q.t * 30) * 2, 1.7 * (1 - k * 0.45), 0, TAU); ctx.fill(); }
        }
      }
    }
    function drawParticles(ctx) {
      if (!I.nP) return;
      for (let pass = 0; pass < 2; pass++) {   // 第 0 遍：一般合成（葉、冰片、塵、愛心）；第 1 遍：發光（火花、光暈、圈、雪）
        ctx.globalCompositeOperation = pass ? "lighter" : "source-over";
        for (let i = 0; i < MAX_P; i++) {
          const p = I.P[i]; if (!p.on) continue;
          const add = p.k === "spark" || p.k === "streak" || p.k === "glow" || p.k === "ring" || p.k === "flake";
          if (add !== !!pass) continue;
          const u = p.t / p.T, a = clamp(1 - u, 0, 1);
          if (p.k === "strike" || p.k === "frost" || p.k === "bloom") {
            const r = p.s * (0.55 + 0.7 * easeOut(u));
            ctx.globalAlpha = Math.min(1, a * 1.5);
            ctx.lineWidth = 1.25; ctx.strokeStyle = INK;
            if (p.k === "strike") {
              diamond(ctx, p.x, p.y, r * 2.8, 3.6 * a, p.rot);
              ctx.fillStyle = "#fff6ad"; ctx.stroke(); ctx.fill();
            } else if (p.k === "frost") {
              flakePath(ctx, p.x, p.y, r, p.rot);
              ctx.lineWidth = 2.8; ctx.strokeStyle = "#244778"; ctx.stroke();
              ctx.lineWidth = 1.25; ctx.strokeStyle = "#ddfaff"; ctx.stroke();
            } else {
              ctx.fillStyle = "#ffcadf";
              for (let j = 0; j < 4; j++) {
                const ang = p.rot + j * PI / 2;
                leafPath(ctx, p.x + r * Math.cos(ang), p.y + r * Math.sin(ang), r, 5, ang);
                ctx.stroke(); ctx.fill();
              }
            }
          } else if (p.k === "spark" || p.k === "streak") {
            const m = Math.hypot(p.vx, p.vy) || 1, L = p.k === "streak" ? 16 : Math.min(9, m * 0.045) + p.s;
            ctx.globalAlpha = a; ctx.strokeStyle = "rgb(" + p.c + ")"; ctx.lineWidth = p.s * (0.6 + a * 0.6);
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx / m * L, p.y - p.vy / m * L); ctx.stroke();
          } else if (p.k === "glow") { glowAt(ctx, p.x, p.y, p.s * (0.65 + 0.35 * easeOut(u)) * (I.lite ? 0.65 : 1), p.c, a); }
          else if (p.k === "ring") { ctx.globalAlpha = a; ctx.strokeStyle = "rgb(" + p.c + ")"; ctx.lineWidth = 2.6 * a + 0.4; ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(0.5, p.s * easeOut(u)), Math.max(0.4, p.s * easeOut(u) * 0.72), 0, 0, TAU); ctx.stroke(); }
          else if (p.k === "flake") { ctx.globalAlpha = Math.min(1, a * 1.5); ctx.strokeStyle = "rgb(" + p.c + ")"; ctx.lineWidth = 0.9; flakePath(ctx, p.x, p.y, p.s, p.rot * 0.4); ctx.stroke(); }
          else if (p.k === "leaf" || p.k === "petal") { ctx.globalAlpha = Math.min(1, a * 1.5); leafPath(ctx, p.x, p.y, p.s * 1.6, p.s * (p.k === "petal" ? 1.2 : 0.85), p.rot); ctx.fillStyle = "rgb(" + p.c + ")"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); }
          else if (p.k === "shard") { ctx.globalAlpha = Math.min(1, a * 1.5); diamond(ctx, p.x, p.y, p.s * 2, p.s * 0.9, p.rot); ctx.fillStyle = "rgb(" + p.c + ")"; ctx.fill(); ctx.strokeStyle = "#1c4a7a"; ctx.lineWidth = 0.6; ctx.stroke(); }
          else if (p.k === "heart") { ctx.globalAlpha = Math.min(1, a * 1.7); heartPath(ctx, p.x, p.y, p.s); ctx.fillStyle = "rgb(" + p.c + ")"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke(); }
          else if (p.k === "dust") { ctx.globalAlpha = 0.5 * a; ctx.fillStyle = "rgb(" + p.c + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.6 + u), 0, TAU); ctx.fill(); }
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
    function drawWords(ctx, cast, cam) {
      for (const r of I.words) {
        if (!!r.cast !== cast) continue;
        const n = r.words.length; if (!n || r.t < num(r.at[0], 0)) continue;
        const out = Math.min(1, Math.max(0, (r.T - r.t) / 0.28));
        const gapW = n > 1 ? 22 : 0;
        if (!r.sizes) {
          r.sizes = r.words.map((_, i) => r.rise && n > 1 ? r.size * (0.82 + 0.42 * i / (n - 1)) : r.size);
          r.widths = r.words.map((w, i) => { ctx.font = "900 " + r.sizes[i] + "px " + (r.zh ? FONT_ZH : FONT_EN); return num(ctx.measureText(w).width, String(w).length * r.sizes[i] * 0.55); });
          r.total = r.widths.reduce((a, b) => a + b, 0) + gapW * (n - 1);
        }
        const { sizes, widths: ws, total } = r;
        const fit = Math.min(1, 272 / Math.max(1, total)), half = total * fit / 2;
        // 彈出瞬間的放大量：長字放大少一點；位置夾回畫面時把放大的部分也算進去，不被切掉
        const popAmt = i => Math.min(0.55, 34 / Math.max(1, ws[i]));
        let grow = 0; if (!I.reduced) for (let i = 0; i < n; i++) { const dt = r.t - num(r.at[i], 0); if (dt >= 0) grow = Math.max(grow, popAmt(i) * Math.max(0, 1 - dt / 0.14) * ws[i] / 2 * fit); }
        const z = cam ? cam.z : 1;
        const rx = cam ? z * r.x + (1 - z) * num(cam.x, 150) + num(cam.dx, 0) : r.x;
        const ry = cam && !r.plate ? z * r.y + (1 - z) * num(cam.y, 200) + num(cam.dy, 0) : r.y;
        const c = Math.abs(Math.cos(r.ang)), m = 12 + (half + grow) * c;
        const cx = m * 2 >= FW ? FW / 2 : clamp(rx, m, FW - m);
        const ey = 20 + (half + grow) * Math.abs(Math.sin(r.ang));
        const cy = clamp(ry, ey, FH - ey);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(r.ang); ctx.scale(fit, fit);
        if (r.plate) {
          const h = Math.max.apply(null, sizes) + 12;
          ctx.globalAlpha = 0.62 * out * clamp((r.t - r.at[0]) / 0.1 + 0.3, 0, 1);
          boxPath(ctx, -total / 2 - 10, -h / 2, total + 20, h, 10); ctx.fillStyle = "#0c1128"; ctx.fill(); ctx.strokeStyle = "rgba(225,184,106,.85)"; ctx.lineWidth = 1.2; ctx.stroke();
        }
        let x = -total / 2;
        for (let i = 0; i < n; i++) {
          const dt = r.t - num(r.at[i], 0), mx = x + ws[i] / 2;
          if (dt >= 0) {
            const a = Math.min(1, dt / 0.06) * out, pop = I.reduced ? 1 : 1 + popAmt(i) * Math.max(0, 1 - dt / 0.14), col = r.cols[i % r.cols.length] || "#ffffff";
            ctx.globalAlpha = a;
            if (i > 0) txt(ctx, r.gap, x - gapW / 2, 0, 12, GOLDL);
            txt(ctx, r.words[i], mx, 0, sizes[i], col, { zh: r.zh, glow: dt < 0.3 || !r.plate ? "rgba(255,255,255,.22)" : null }, pop);
          }
          x += ws[i] + gapW;
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // 同一角色階段只製作一次半身像，最多 3 人 × 5 階，每張 144²。
    const badges = new Map();
    function portrait(sh) {
      if (I.lite || typeof document === "undefined") return null;
      const key = sh.hero + sh.stage;
      if (badges.has(key)) return badges.get(key);
      const draw = art()?.[sh.hero + "Icon"];
      if (!draw) return null;
      const cv = document.createElement("canvas");
      cv.width = cv.height = 144;
      draw(cv, sh.stage, "cast");
      badges.set(key, cv);
      return cv;
    }
    function castBanner(ctx, sh) {
      if(root.guardBanner?.(ctx,sh.hero,sh.name,sh.tier,sh.t,I.reduced||I.lite))return;
      const pal = HERO[sh.hero], color = pal.title, cv = portrait(sh);
      const w = sh.tier === 1 ? 92 : 109, h = sh.tier === 1 ? 19 : 24;
      ctx.fillStyle = sh.hero === "mage" ? "#102747f0" : sh.hero === "sylph" ? "#361b38f0" : "#102f2df0";
      ctx.strokeStyle = color; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-w + 9, -h); ctx.lineTo(w - 8, -h); ctx.lineTo(w, 0);
      ctx.lineTo(w - 9, h); ctx.lineTo(-w + 8, h); ctx.lineTo(-w, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      const cx = -w + 30, r = h + 3;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, 0, r, 0, TAU); ctx.fillStyle = INK;
      ctx.fill(); ctx.stroke(); ctx.clip();
      if (cv) ctx.drawImage(cv, cx - r * 1.65, -r * 1.35, r * 3.3, r * 3.3);
      else {
        ctx.fillStyle = color; ctx.lineWidth = 2;
        if (sh.hero === "mage") { flakePath(ctx, cx, 0, 12, 0); ctx.stroke(); }
        else if (sh.hero === "sylph") { leafPath(ctx, cx, 0, 25, 14, -0.85); ctx.fill(); }
        else { diamond(ctx, cx, 0, 26, 8, -0.85); ctx.fill(); }
      }
      ctx.restore();
      const size = Math.min(19 + sh.tier, (2 * w - 86) / Math.max(1, sh.name.length));
      txt(ctx, sh.name, 20, sh.tier > 1 ? 7 : 0, size, color, { zh: true });
      if (sh.tier > 1) txt(ctx, sh.tr.name, 20, -12, 10, GOLDL, { zh: true });
      ctx.fillStyle = GOLDL;
      for (let i = 0; i < sh.tier; i++) {
        diamond(ctx, w - 14, (i - (sh.tier - 1) / 2) * 8, 6, 4, PI / 2); ctx.fill();
      }
    }
    // ───── 螢幕層：霜框、招式名大字、一次閃光
    function drawScreen(ctx) {
      const sh = I.show; if (!sh) return;
      const t = sh.t;
      if (sh.ult === "freeze") {
        const a = env(t, 0.08, 1.6, 0.18, 0.7);
        if (a > 0 && !I.lite) {   // 只填四邊（省填色），省電版只畫角落雪花
          for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 0, 62, 0, 0, FW, 62], [0, FH, 0, FH - 62, 0, FH - 62, FW, 62], [0, 0, 46, 0, 0, 0, 46, FH], [FW, 0, FW - 46, 0, FW - 46, 0, 46, FH]]) {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            g.addColorStop(0, rgba("205,236,255", 0.6 * a)); g.addColorStop(1, rgba("205,236,255", 0));
            ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
          }
        }
        if (a > 0) {
          ctx.strokeStyle = rgba("240,250,255", 0.85 * a); ctx.lineWidth = 1.3;
          for (const [x, y, r] of [[16, 18, 17], [284, 24, 14], [12, 382, 13], [286, 376, 19], [8, 196, 9], [292, 210, 8]]) { flakePath(ctx, x, y, r * easeOut(t / 0.35), x); ctx.stroke(); }
        }
      }
      const u = (t - sh.hit) / sh.tr.flashT;
      if (sh.flash && !I.reduced && !I.lite && u >= 0 && u < 1) {
        const rgb = (HERO[sh.hero] || HERO.elf).flash, spr = radialSprite("fl" + rgb, rgb, [[0, 1], [0.55, 0.65], [1, 0.45]]);
        ctx.globalAlpha = Math.min(0.32, sh.tr.flashA) * (1 - u * u);
        if (spr) ctx.drawImage(spr, 0, 0, FW, FH); else { ctx.fillStyle = "rgb(" + rgb + ")"; ctx.fillRect(0, 0, FW, FH); }
        ctx.globalAlpha = 1;
      }
      // 同級招式名用相同的進場、停留與淡出時間。
      const a = env(t, 0.02, Math.min(1, sh.T - 0.08), 0.08, 0.22);
      if (a > 0) {
        const k = I.reduced ? 1 : 0.6 + 0.4 * easeOutBack(clamp((t - 0.02) / 0.18, 0, 1));
        ctx.save(); ctx.globalAlpha = a; ctx.translate(150, sh.titleY); ctx.scale(k, k);
        castBanner(ctx, sh);
        ctx.restore();
      }
    }
    function drawTop(ctx, G, run) {
      if (!ctx || (!I.show && !I.nP && !I.words.length && !I.auras.length && !I.S.some(q => q.on))) return;
      const t0 = nowS();
      ctx.save();
      try {
        ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        let v = null; try { v = W.TGUI && W.TGUI.view ? W.TGUI.view() : null; } catch (e) {}
        let q = v && v.s > 0 ? v.s : 0; if (!q && ctx.getTransform) { const m = ctx.getTransform(); q = m && m.a; }
        I.q = clamp(Math.ceil(num(q, 2) * 2) / 2, 1, 4);   // 文字貼圖的解析度
        drawAuraTop(ctx, G);
        if (I.show?.tier === 3 && !W.TGUI?.sheetMode)
          legend(ctx, I.show.hero, I.show.x, I.show.y, I.show.t, I.reduced, I.lite);
        drawShow(ctx, G);
        drawShots(ctx);
        drawParticles(ctx);
        if (I.awake && !W.TGUI?.sheetMode)
          echo(ctx, I.awake.ev, I.reduced ? .58 : I.clock - I.awake.start, I.lite);
        drawWords(ctx, false);
        if (v && v.s > 0 && v.cam) ctx.setTransform(v.s, 0, 0, v.sy || v.s, 0, 0);
        drawScreen(ctx);
        drawWords(ctx, true, v && v.cam);
      } catch (e) { logErr(e); }
      ctx.restore();
      const ms = (nowS() - t0) * 1000, st = I.stats;
      st.frames++; st.drawMs = ms; st.drawAvg += (ms - st.drawAvg) / Math.min(st.frames, 60); if (ms > st.drawMax) st.drawMax = ms;
      if (I.quality === "auto" && !I.lite) {
        I.slowN = I.show ? Math.max(0, I.slowN + (ms > 8 ? 1 : -0.5)) : 0;
        if (I.slowN >= 4) {
          I.lite = st.lite = true;
          for (let i = MAX_P - 1; I.nP > MAX_P / 2 && i >= 0; i--) {
            if (I.P[i].on) { I.P[i].on = false; I.nP--; }
          }
        }
      }
    }

    // ───── 樹靈（取代 companions.ui 的簡單畫法）；沒有美術檔就回 false 讓原本的畫
    function allyDraw(ctx, a, G) {
      if (!a || a.kind !== SPIRIT_KIND) return false;
      const A = art(); if (!A || typeof A.drawTreeSpirit !== "function" || !fin(a.x) || !fin(a.y)) return false;
      const t0 = num(a.t0, 6), left = num(a.t, t0), age = Math.max(0, t0 - left), time = gtime(G);
      const owner = G && G.heroes && G.heroes[a.owner || 0];
      let dir = 1; const rt = routeAt(G, a.r);
      if (rt && fin(a.d)) { const q = posOn(rt, a.d - 12); if (q && q.x < a.x - 0.5) dir = -1; }   // 面向怪來的方向
      let attack = 0;
      if (a.blockedN > 0) { const ph = (time * 1.5 + num(a.d, 0) * 0.07) % 1; attack = ph < 0.4 ? 1 - ph / 0.4 : 0; }
      const king = !!(a.king || a.big);
      ctx.save();
      try {
        A.drawTreeSpirit(ctx, a.x, a.y, { stage: owner ? stageOfHero(owner) : 0, t: I.reduced ? 0 : time, spawn: I.reduced || age >= 0.5 ? 1 : age / 0.5, dir, attack, alpha: left < 0.6 ? clamp(0.35 + left, 0.35, 1) : 1, king, flash: 0, noFx: I.lite || I.reduced });
      } catch (e) { logErr(e); ctx.restore(); return false; }
      // 剩餘時間（綠）；會被打壞的再加血量（紅）
      const w = king ? 20 : 15, y = a.y + 9;
      ctx.fillStyle = "rgba(12,17,34,.85)"; ctx.fillRect(a.x - w / 2 - 0.8, y - 0.8, w + 1.6, 3.8);
      ctx.fillStyle = "#c9f59a"; ctx.fillRect(a.x - w / 2, y, w * clamp(left / (t0 || 1), 0, 1), 2.2);
      if (fin(a.hp) && a.maxHp > 0 && a.hp < a.maxHp) {
        const hy = a.y + (A.treeSpiritTop ? num(A.treeSpiritTop(king), -19) : -19) - 4;
        ctx.fillStyle = "rgba(12,17,34,.85)"; ctx.fillRect(a.x - w / 2 - 0.8, hy - 0.8, w + 1.6, 3.8);
        ctx.fillStyle = "#ff8a7a"; ctx.fillRect(a.x - w / 2, hy, w * clamp(a.hp / a.maxHp, 0, 1), 2.2);
      }
      ctx.restore();
      return true;
    }

    function reset() {
      I.awake = null;
      I.show = null; I.words.length = 0; I.auras.length = 0; I.spirits.length = 0; I.last = null; I.cast = {};
      for (const p of I.P) p.on = false; I.nP = 0; for (const q of I.S) q.on = false;
    }

    const api = {
      legend, awakePreview,
      event, update, drawGround, drawTop, advanced, allyDraw, timeScale, cameraTransform, busy, casting, ownsSlash, ownsEvent, reset, skip, create,
      current: () => I.show, active: () => !!(I.show || I.nP || I.words.length || I.auras.length || I.S.some(q => q.on)),
      particles: () => I.nP, shots: () => I.S.filter(q => q.on).length, ULTS, MAX_P, MAX_S, stats: I.stats, _I: I
    };
    Object.defineProperty(api, "reduced", { get: () => I.reduced, set: v => { I.reduced = !!v; }, enumerable: true });
    Object.defineProperty(api, "quality", { get: () => I.quality, set: v => { I.quality = v === "low" || v === "high" ? v : "auto"; I.lite = I.quality === "low"; I.slowN = 0; I.stats.lite = I.lite; }, enumerable: true });
    return api;
  }

  const HF = create();
  root.HeroFX = HF;

  // ═════ 接 TGUI（mods/CONTRACT_v3.md §9；index 沒載入本檔＝完全不影響）
  const T = root.TGUI;
  if (T && typeof T.add === "function" && root.TG && root.TG.Hero) {
    T.heroFx = HF;
    T.add("start", () => { HF.reset(); });
    T.add("event", (ev, G, run) => { HF.event(ev, G, run); });
    T.add("frame", (G, run, real) => { HF.update(real, G); });
    T.add("drawGround", (ctx, G) => { HF.drawGround(ctx, G); });
    T.add("drawTop", (ctx, G, run) => { HF.drawTop(ctx, G, run); });
    T.add("timeScale", v => v * HF.timeScale());
    T.add("camera", cam => { const c = HF.cameraTransform(); return c ? (T.camMerge ? T.camMerge(cam, c) : c) : cam; });
    T.add("tap", () => { HF.skip(); return false; });   // 跳過演出後，原本的點擊照常處理
    // 樹靈：排在 companions.ui 的簡單畫法前面（合約 §11）
    const draw = (ctx, a, G) => HF.allyDraw(ctx, a, G);
    if (T.hooks && Array.isArray(T.hooks.allyDraw)) T.hooks.allyDraw.unshift(draw); else try { T.add("allyDraw", draw); } catch (e) {}
  }
})(typeof window !== "undefined" ? window : globalThis);
