// 外掛：coach（畫面端，只在瀏覽器載入）— 2026-11-21 模擬試玩 P0-2／P0-4
// ・第 1 關用答題、蓋塔、升級的實際結果引導，提示用過後記在存檔。
// ・字盾騎士、錯字哥布林、第一次能召喚時：暫停遊戲，一張說明卡，按「知道了」繼續（看過記在存檔，不重複）
// ・第二刀（11-21）：第一次出現詞彈怪也一張；說明卡改星夜風、圖示用 ART 自繪
// ・v3（第 8b 組）：升級券退場 → 拿掉「備戰／升級券」兩張卡，新增第一次說明卡：側邊答題（panel）、營地（camp）、狂熱時刻（fever）、騎士怒氣與詠唱（rage）。
//   用語和戰鬥畫面一致：能量、營地、狂熱時刻、怒氣、詠唱。
// ・11-29 四位主角：怒氣卡（每位主角各看一次）、狂熱卡、移動主角的泡泡、失敗秘訣都依目前主角換說法
// ・失敗畫面：依本局紀錄給 1～2 句秘訣；同一關連輸 2 次提供練習模式（減血與加金幣見 TG.practiceText，連輸越多加碼；引擎端在 coach.js）
// 存檔：TGUI.S.mods.coach = { seen:{tut1,elite,goblin,summon,twoPaths}, loss:{關卡序號:連輸次數} }
(function () {
  if (!window.TGUI || !window.TG || !TG.coachTips) return;
  const U = window.TGUI, esc = U.esc, app = document.getElementById("app");
  const pfNow = () => !!(window.TG && TG.pfOn && TG.pfOn(U.G));   // 先備戰再守城（2026-11-25）
  const D = () => { const m = U.S.mods || (U.S.mods = {}); return (m.coach = TG.coachData(m.coach)); };
  // 目前主角：戰鬥中看隊伍第 1 位。short＝句子裡的簡稱、own＝除了答題，還能怎麼累積怒氣
  const HERO = {
    knight: { short: "騎士", own: "騎士<b>擋住怪物</b>" },
    elf: { short: "弓手", own: "弓手自己<b>射倒怪物</b>" },
    mage: { short: "法師", own: "法師<b>讓怪變慢</b>" },
    sylph: { short: "精靈", own: "精靈的<b>樹靈擋住怪物</b>、<b>召喚神獸</b>" }
  };
  const heroId = () => { const h = U.G && U.G.heroes && U.G.heroes[0]; const id = h ? h.id : TG.Hero ? TG.Hero.cur(U.S) : "knight"; return HERO[id] ? id : "knight"; };
  const heroNow = () => HERO[heroId()];
  // 說明卡「看過了」的記號：怒氣卡每位主角分開記（騎士沿用舊的 rage）
  const seenKey = k => (k === "rage" && heroId() !== "knight" ? "rage_" + heroId() : k);

  // ───── 樣式（只作用在 co- 開頭的 class）
  const css = document.createElement("style");
  css.textContent = `
.co-bub{position:absolute;z-index:9;max-width:min(250px,calc(100% - 16px));background:radial-gradient(120% 140% at 50% 30%,#fbf1d6,#ead6a4);color:#2a1d08;border:1px solid #8a6a3a;border-radius:12px;padding:8px 11px;font-size:14px;line-height:1.5;font-weight:800;box-shadow:0 4px 14px #0009;pointer-events:none}
.co-bub small{display:block;font-weight:500;font-size:12px;color:#5a4a20}
.co-bub::after{content:"";position:absolute;left:var(--ax,50%);width:0;height:0;border:8px solid transparent;transform:translateX(-50%)}
.co-bub.down::after{top:100%;border-top-color:#ead6a4}
.co-bub.up::after{bottom:100%;border-bottom-color:#fbf1d6}
.co-bub.flat::after{display:none}
.co-gain{position:absolute;z-index:26;pointer-events:none;display:flex;gap:4px;align-items:center;white-space:nowrap;border-radius:8px;padding:3px 7px;background:#142629;color:#bdffce;border:1px solid #88e8a1;font-size:14px;font-weight:900;box-shadow:0 2px 8px #0009;animation:coGain 2.3s ease-out both}
.co-gain svg{width:14px;height:14px}
.co-gain.hide{display:none}
@keyframes coGain{0%{opacity:0;transform:translateY(6px)}12%,82%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-4px)}}
.co-first .hud #hEnergy .en{display:inline-block;min-width:2ch;text-align:center;margin-left:0}
@media (max-width:420px){.co-first .hud #hEnergy .pips i{width:2px;margin-right:0}}
@media (max-width:360px){.co-first .hud #hEnergy{flex-shrink:0}.co-first .hud #hEnergy .pips{display:none}}
@media (prefers-reduced-motion:reduce){.co-gain{animation:none}}
.bsheet .co-build-note{display:block;margin-top:3px;color:#523b19;font-weight:800;font-size:13px}
.bsheet .tcard.co-pick{position:relative;border-color:#ffd35a;box-shadow:inset 0 0 0 2px #ffd35a,0 0 0 2px #8a5a12,0 0 14px 3px rgba(255,201,79,.85);animation:coPick 1.2s ease-in-out infinite alternate}
.bsheet .tcard.co-pick::before{content:"推薦";position:absolute;top:-9px;left:50%;transform:translateX(-50%);z-index:1;background:#ffd35a;color:#2a1d08;border:1px solid #8a5a12;border-radius:999px;padding:0 8px;font-size:12px;line-height:18px;font-weight:900;white-space:nowrap}
@keyframes coPick{from{box-shadow:inset 0 0 0 2px #ffd35a,0 0 0 2px #8a5a12,0 0 6px 1px rgba(255,201,79,.5)}to{box-shadow:inset 0 0 0 2px #ffd35a,0 0 0 2px #8a5a12,0 0 16px 4px rgba(255,201,79,.95)}}
@media (prefers-reduced-motion:reduce){.bsheet .tcard.co-pick{animation:none}}
.co-ov{position:absolute;inset:0;z-index:28;background:rgba(6,9,20,.62);display:flex;align-items:flex-end;justify-content:center;padding:16px 16px calc(84px + env(safe-area-inset-bottom))}
.co-card{position:relative;width:100%;max-width:380px;background:radial-gradient(130% 90% at 50% 0,#1d2c4a 0,#111a2a 60%,#0c1122);border:1px solid #E1B86A;box-shadow:inset 0 0 0 1px rgba(243,212,148,.25),0 0 0 3px #0c1122,0 10px 30px #000c;border-radius:16px;padding:14px 16px;text-align:left;font-size:15px;line-height:1.65;color:#eef2fa;animation:coIn .35s cubic-bezier(.2,1.4,.4,1)}
@keyframes coIn{0%{transform:translateY(24px) scale(.94);opacity:0}100%{transform:none;opacity:1}}
.co-card .em{float:right;margin:0 0 4px 10px;width:64px;height:64px;display:grid;place-items:center;border-radius:14px;background:radial-gradient(circle at 50% 62%,#2f4868,#121c2e 72%);border:1px solid #E1B86A}
.co-card .em canvas{width:58px;height:58px;display:block;box-shadow:none;border-radius:0;touch-action:auto}
.co-card .em svg{width:40px;height:40px}
.co-card .kick{font-size:12px;font-weight:900;letter-spacing:2px;color:#9fb4d4}
.co-card h3{word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance;margin:0 0 6px;font-size:19px;color:#F3D494;font-family:var(--serif,serif);font-weight:900;text-shadow:0 0 10px rgba(225,184,106,.35)}
.co-card p{margin:4px 0;color:#eef2fa}
.co-card b{color:#ffe08a}
.co-card .demo{clear:both;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;margin:8px 0 2px;padding:8px;border-radius:10px;background:#0a1222;border:1px dashed #4b6478;font-weight:800}
.co-card .demo i{font-style:normal;border:1.5px solid #E1B86A;border-radius:9px;padding:3px 10px;background:linear-gradient(#22344a,#162436)}
.co-card .demo i.ok{background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08}
.co-card .demo svg{width:22px;height:16px}
.co-card button{display:flex;align-items:center;justify-content:center;width:100%;margin-top:10px;border:1px solid #8a6a3a;border-radius:12px;padding:12px;min-height:48px;font-size:16px;font-weight:900;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;box-shadow:0 3px 0 #6b4a1c}
.co-card .pause{font-size:12px;color:#8fa2bd}
.co-card .co-lines{margin:4px 0 0;padding:0 0 0 2px;list-style:none}
.co-card .co-lines li{position:relative;padding-left:14px;margin:3px 0}
.co-card .co-lines li::before{content:"";position:absolute;left:2px;top:.72em;width:5px;height:5px;border-radius:50%;background:#E1B86A}
.co-card .co-flow{clear:both;list-style:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 6px;margin:10px 0 2px;padding:6px 0 0;border-top:1px solid rgba(225,184,106,.28);font-size:14px;font-weight:800;color:#dfe7f3}
.co-card .co-flow .st{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.co-card .co-flow .n{color:#F3D494;font-size:16px}
.co-card .co-flow .ar{color:#9fb4d4;font-weight:900}
.co-card .co-ex{clear:both;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;margin:8px 0 2px;font-weight:800;font-size:14px}
.co-card .co-ex .exl{color:#9fb4d4;font-size:13px}
.co-card .co-ex i{font-style:normal;border-bottom:2px solid #E1B86A;padding:0 4px;color:#eef2fa}
.co-card .co-ex i.ok{color:#ffe08a}
.co-card .co-more{clear:both;margin-top:6px;font-size:14px;color:#c9d4e6}
.co-card .co-more summary{cursor:pointer;color:#9fc7ff;font-weight:800;font-size:14px;padding:2px 0;min-height:40px}
.co-card .co-more p{margin:3px 0;color:#c9d4e6}
@media (prefers-reduced-motion:reduce){.co-card{animation:none}}
@media (min-width:900px) and (min-height:560px){.co-ov{align-items:center;padding:16px 436px 16px 16px}}   /* 11-22：整個畫面都擋住（含右側備戰面板），卡片置中在戰場上 */
/* 第二輪 P1-8（11-24 小安）：橫向手機卡片高 385、頂端被切 79 像素 → 卡片最高＝視窗高 −16、內容可捲；圖放左邊、字縮一點 */
.co-card{max-height:calc(100% - 8px);overflow:auto;overscroll-behavior:contain}
@media (orientation:landscape) and (max-height:500px){
  .co-ov{align-items:center;padding:8px 16px}
  .co-card{max-width:560px;max-height:calc(100dvh - 16px);padding:10px 14px;font-size:14px;line-height:1.5}
  .co-card .em{float:left;margin:0 12px 4px 0;width:52px;height:52px}.co-card .em canvas{width:46px;height:46px}
  .co-card h3{font-size:17px;margin-bottom:2px}.co-card p{margin:2px 0}.co-card .demo{margin:4px 0 0;padding:5px}
  .co-card button{margin-top:6px;min-height:44px;padding:8px}}`;
  document.head.appendChild(css);

  // ───── 教學泡泡
  const bub = document.createElement("div"); bub.className = "co-bub hide"; app.appendChild(bub);
  bub.setAttribute("role", "status");
  const gain = document.createElement("span");
  gain.className = "co-gain hide";
  gain.setAttribute("role", "status");
  app.appendChild(gain);
  let tut = null, gainTimer;   // 第 1 關引導的戰場提示
  function hideBub() { bub.classList.add("hide"); }
  // 把泡泡放在某個點（#app 座標）上方或下方，箭頭指過去
  function placeBub(html, px, py, prefer) {
    if (bub.dataset.h !== html) { bub.innerHTML = html; bub.dataset.h = html; }
    bub.classList.remove("hide", "up", "down", "flat");
    bub.style.maxWidth = "";
    bub.style.left = "0px";   // 先放到左邊再量寬度：原本在右側舊位置量到的是被擠窄的寬度，搬過去後變寬 → 320 寬左右超出 5px（11-22 小美）
    const W = app.clientWidth, bw = Math.min(bub.offsetWidth, W - 16), bh = bub.offsetHeight;
    let left = Math.max(8, Math.min(W - bw - 8, px - bw / 2)), top, cls;
    if (px == null) {   // 置中在地圖上（1440 寬不要橫跨地圖與右側面板）
      const cr = document.getElementById("cv").getBoundingClientRect(), ar = appRect();
      left = Math.max(8, Math.min(W - bw - 8, cr.left - ar.left + (cr.width - bw) / 2)); top = py; cls = "flat"; }
    else if (prefer !== "below" && py - bh - 14 > 4) { top = py - bh - 14; cls = "down"; }
    else { top = py + 14; cls = "up"; }
    // 第二輪 P2（11-24 小安）：泡泡不要蓋住答題面板（「② 按開始第 1 波」原本蓋住第 3、4 個選項／「答一題」橫條）→ 重疊時移到面板上方、不畫箭頭
    try {
      const qp = document.getElementById("qpanel");
      if (qp && !qp.classList.contains("hide") && !qp.classList.contains("away") && qp.offsetParent !== null) {
        const r = qp.getBoundingClientRect(), ar = appRect(), qt = r.top - ar.top, qb = r.bottom - ar.top, ql = r.left - ar.left, qr = r.right - ar.left;
        if (top < qb && top + bh > qt && left < qr && left + bw > ql) {
          if (qt - bh - 8 >= 4) { top = qt - bh - 8; cls = "flat"; }
          else if (ql - 16 >= 160) {   // 11-24 UIUX P1：橫向手機答題面板是滿高的右欄，上方沒位置 → 泡泡改放面板左邊（地圖上），不蓋面板頂端
            bub.style.maxWidth = Math.min(250, ql - 16) + "px";
            const bw2 = bub.offsetWidth; left = Math.max(8, ql - bw2 - 8); top = Math.max(4, Math.min(top, app.clientHeight - bub.offsetHeight - 4)); cls = "flat";
          } else { top = Math.max(4, qt - bh - 8); cls = "flat"; }
        }
      }
    } catch (e) {}
    bub.classList.add(cls);
    bub.style.left = left + "px"; bub.style.top = top + "px";
    if (px != null) bub.style.setProperty("--ax", Math.max(14, Math.min(bw - 14, px - left)) + "px");
  }
  const appRect = () => app.getBoundingClientRect();
  function mapPt(x, y) {   // 地圖邏輯座標（300×400）→ #app 座標
    const cr = document.getElementById("cv").getBoundingClientRect(), ar = appRect();
    const c = U.view().cam;
    if (c) {
      const z = c.z > 0 ? c.z : 1;
      x = x * z + (1 - z) * (c.x ?? 150) + (c.dx || 0);
      y = y * z + (1 - z) * (c.y ?? 200) + (c.dy || 0);
    }
    return [cr.left - ar.left + x / 300 * cr.width, cr.top - ar.top + y / 400 * cr.height];
  }
  function elPt(el, side) {
    const r = el.getBoundingClientRect(), ar = appRect();
    return [r.left - ar.left + r.width / 2, side === "bottom" ? r.bottom - ar.top : r.top - ar.top];
  }
  function mark(k) {
    const seen = D().seen;
    if (seen[k]) return;
    seen[k] = 1;
    U.save();
  }
  function energyFeedback(ev) {
    if (!tut || D().seen.onboardEnergy || !ev || ev.d <= 0) return;
    mark("onboardEnergy");
    gain.innerHTML = U.uic("bolt", false) + "+" + ev.d + " 能量";
    gain.classList.remove("hide");
    gainTimer = setTimeout(() => gain.classList.add("hide"), 2300);
  }
  // 蓋塔選單：在推薦的塔卡片加金框＋「推薦」小標（選單每次打開都重畫，所以每幀補上）
  function markPick(pick) {
    hideBub();
    if (!pick) return;
    const c = document.querySelector('.bsheet .tcard[data-build="' + pick + '"]');
    if (c && !c.classList.contains("co-pick")) { c.classList.add("co-pick"); c.setAttribute("aria-description", "推薦先蓋這座"); }
  }
  const pickNow = () => { const G = U.G; return tut && G && pfNow() && !D().seen.onboardWave && G.wave === 0 && !G.towers.length && TG.coachBuildPick ? TG.coachBuildPick(G) : null; };
  function tutorial(G, real) {
    if (!tut) return;
    const seen = D().seen, m = U.sheetMode;
    tut.target = null;
    const pickStep = m === "build" && pfNow() && !seen.onboardWave && G.wave === 0 && !G.towers.length;   // 蓋塔選單開著：標出推薦的塔
    if ((m && !pickStep) || card || G.over || U.run?.advanced || U.juice?.boss || U.heroFx?.busy?.() || U.knightFx?.busy?.()) return hideBub();

    if (tut.upgraded) {
      tut.left -= real;
      if (tut.left > 0) {
        const t = tut.upgraded, [x, y] = mapPt(t.x, t.y - 14);
        tut.target = t;
        return placeBub("Lv" + t.lv + "！塔變強了", x, y);
      }
      tut.upgraded = null;
    }

    // 第 1 關照原本的節奏，守完第一波才進營地。
    // 12-06 UIUX：分三步，一次只指一個地方 ① 圈一塊推薦空地 ② 蓋塔選單標出推薦的塔 ③ 蓋好才指「開始第 1 波」
    if (pfNow() && !seen.onboardWave) {
      if (G.wave === 0) {
        if (!G.towers.length) {
          const pick = TG.coachBuildPick ? TG.coachBuildPick(G) : null;
          if (m === "build") return markPick(pick);
          if (pick && !m) {
            if (tut.pslot == null || G.towers.some(t => t.slot === tut.pslot)) tut.pslot = TG.coachBuildSlot(G);
            if (tut.pslot >= 0) {
              const [x, y] = G.map.slots[tut.pslot];
              tut.target = { x, y };
              const [px, py] = mapPt(x, y);
              return placeBub("點這裡蓋第一座塔<small>有 ＋ 的空地都能蓋塔</small>", px, py - 12);
            }
          }
        }
        if (m) return hideBub();
        const [x, y] = elPt(document.getElementById("bWave"), "top");
        return placeBub(G.towers.length ? "塔蓋好了！按「開始第 1 波」<small>守完這波，到營地答題拿能量</small>" : "按「開始第 1 波」<small>守完這波，到營地答題拿能量</small>", x, y);
      }
      mark("onboardWave");
    }

    // 答對後才亮塔位，開戰前用來守第一波的塔也可以照常蓋。
    if (seen.onboardEnergy && !seen.onboardBuild) {
      if (tut.slot == null || G.towers.some(t => t.slot === tut.slot)) tut.slot = TG.coachBuildSlot(G);
      if (tut.slot < 0) tut.slot = TG.coachBuildSlot(G);
      if (tut.slot >= 0) {
        const [x, y] = G.map.slots[tut.slot];
        tut.target = { x, y };
        return placeBub("點亮起的 ＋<small>蓋戰鬥塔要花金幣</small>", ...mapPt(x, y));
      }
    }
    if (!seen.onboardUpgrade) {
      const built = G.towers.find(t => t.id === tut.builtId);
      const t = TG.canEnergyUpgrade(G, built) ? built : TG.coachUpgradeTarget(G);
      if (t) {
        tut.target = t;
        const gold = TG.upgradeCost(t.type, t.lv, G), en = G.freeUpN > 0 ? 0 : TG.energyCost("up", G, t);
        return placeBub("點這座塔升級<small>" + gold + " 金幣 ＋ " + en + " 能量</small>", ...mapPt(t.x, t.y - 12));
      }
    }
    return hideBub();
  }

  // 戰鬥中的第一輪提示只引用同一文法點的紀錄。連續答對後就撤掉，
  // 不讓先前的錯題長時間影響已經上手的學生。舊存檔可能只有一種紀錄。
  function needsGrammarCue(gp) {
    const g = U.G, m = U.S?.mods;
    if (!g || !m || g.heroic || g.modes?.iron || g.trial || !/^G\d\d$/.test(gp)) return false;
    const recent = m.modes?.acc?.[gp]?.h;
    const min = TG.ACC_MIN_N || 3;
    if (Array.isArray(recent) && recent.length >= min && TG.accLevel) {
      if (recent.slice(-min).every(v => v === 1)) return false;
      return TG.accLevel(m.modes, gp) < 0;
    }
    const evidence = TG.masteryInfo?.(m.gear, gp);
    return !!evidence && evidence.n >= min && evidence.p < 0.6;
  }
  U.coach = {
    needsGrammarCue,
    buildNote: () => { const p = pickNow(); if (p) return '<small class="co-build-note">第一座先蓋發亮的「' + esc(TG.TOWERS[p].name) + '」，金幣夠</small>';
      return tut && D().seen.onboardEnergy && !D().seen.onboardBuild ? '<small class="co-build-note">蓋戰鬥塔要花金幣</small>' : ""; },
    built(t) {
      if (!tut || TG.TOWERS[t.type].energy || !D().seen.onboardEnergy || D().seen.onboardBuild) return;
      tut.builtId = t.id;
      mark("onboardBuild");
    },
    active: () => !!tut,
    openNote: () => tut && !pfNow() && !D().seen.onboardEnergy ? "：先答一題拿能量" : ""
  };

  // ───── 第一次見到：暫停說明卡
  // 12-06 UIUX：說明卡改成「標題＋最多 3 行短句（body）＋流程 ①→②→③（steps，不像按鈕）＋可展開的「詳細」（more）」
  //   body：每行一句、最多 3 行；steps：純文字流程；more：原本的細節（數字、例外）收起來；ex：示意圖（詞彈字塊長相）
  const INFO = {
    // 11-25 試玩：先答題玩法守城不出題 → 字盾直接裂開、哥布林當一般怪、召喚不排句，說明卡跟著換
    elite: { ic: ["enemy", "elite"], title: "字盾騎士來了！",
      body: () => pfNow() ? ["牠身上有<b>藍色字盾</b>。", "先答題玩法：字盾會<b>自己裂開</b>，交給塔打就好。"] : ["牠身上有<b>藍色字盾</b>，塔很難打痛牠。", "<b>點牠</b>，照中文拼出英文單字就能破盾。"],
      more: () => pfNow() ? null : ["字盾沒破時，塔只打得出三分之一的傷害。", "破盾還有 +12 金幣。電腦可以直接打字。"] },
    goblin: { ic: ["enemy", "goblin"], title: "錯字哥布林",
      body: () => pfNow() ? ["頭上寫著<b>「改錯！」</b>的哥布林。", "先答題玩法：牠就是<b>一般的怪</b>，蓋塔打倒牠。"] : ["頭上寫著<b>「改錯！」</b>，牠帶著一個有錯字的句子。", "<b>點牠</b>，找出錯的那個字：答對直接打倒牠。"],
      more: () => pfNow() ? null : ["答錯不扣東西，牠照原本的速度繼續走。"] },
    twoPaths: { svg: "map", title: "這張地圖有兩條路！", body: ["怪物會從<b>兩個入口</b>同時進來。", "<b>兩條路都要蓋塔</b>，不然怪會直接走到城堡。"] },
    summon: { ic: ["summon", "fox"], title: "可以召喚神獸了！",
      body: () => ["答對題目會累積上方的<b>能量</b>。", "能量夠了，下方<b>召喚獸按鈕</b>會亮起來。", pfNow() ? "守城時按下去就<b>直接召喚</b>，不用答題。" : "按下去、<b>把句子排好</b>就能召喚。"],
      more: () => [pfNow() ? "波與波之間按，要把句子排好：排得越好越強。" : "句子越長越強，全部排對：威力最大。"] },
    // v3 第一次說明卡（第 8b 組）：側邊答題、營地、狂熱時刻、騎士怒氣與詠唱
    panel: { svg: "bolt", kick: "新功能", title: "側邊答題：答對拿能量",
      body: ["戰鬥中旁邊會出題，<b>遊戲不會停</b>。", "答對拿<b>能量</b>；答錯<b>不扣任何東西</b>。", "不會的可以按「略過」。"],
      steps: () => ["答對題目", "拿到能量", "升級塔、召喚"],
      more: () => { const E = TG.ENERGY_GAIN || {}, f = E.first || 1, fs = E.fastSec || 10, fa = f + (E.fast || 0);
        return ["第一次就答對拿 <b>" + fa + " 格能量</b>" + "，第二次機會答對也有 " + (E.retry || 1) + " 格。", "能量用來<b>升級塔</b>（金幣＋能量）、<b>召喚神獸</b>、放<b>同伴大招</b>。"]; } },
    camp: { svg: "flag", kick: "新功能", title: "營地：喘口氣、變更強",
      // 先備戰再守城（2026-11-25）：一輪多題、答完才開打、守城不跳題
      body: () => pfNow() ? ["每波開打前到<b>營地</b>：遊戲暫停、不限時間。", "先答<b>3 題</b>，答對拿<b>能量</b>。", "答完才開打，守城時<b>不會跳題目</b>。"]
        : ["每波開打前到<b>營地</b>：遊戲暫停、不限時間。", "答 1 題，答對拿<b>能量</b>。", "不想答可以直接開戰。"],
      steps: () => pfNow() ? ["答 3 題", "蓋塔、升級", "開始守城"] : ["答 1 題", "蓋塔、升級", "開戰"],
      more: () => pfNow() ? ["想多拿能量，可以再答 3 題。", "答對 2 題以上，守城時放絕招會<b>自動加強</b>" + (assassinLater() ? "，有刺客的關卡還會讓<b>刺客現形</b>" : "") + "。", "插旗子的那一波，最後再答 1 題<b>抽增益卡</b>。"]
        : ["營地可以看上一波的戰果和下一波要來的怪。", "插旗子的那一波還能<b>抽增益卡</b>（答對三選一、答錯也有二選一）。", "之前答錯的題會先出，答對有額外獎勵。"] },
    fever: { svg: "flame", kick: "新功能", title: "狂熱時刻！",
      body: () => { const F = TG.FEVER || {}; return [(pfNow() ? "備戰時" : "") + "連續答對 <b>" + (F.need || 5) + " 題</b>就進入狂熱時刻。", pfNow() ? "每題能量多 " + (F.energy || 1) + " 格，還會<b>帶進下一波</b>。" : "塔打得更快、每題能量多 " + (F.energy || 1) + " 格。", "答錯只是結束狂熱，<b>不扣任何東西</b>。"]; },
      steps: () => ["連對 " + ((TG.FEVER && TG.FEVER.need) || 5) + " 題", "狂熱時刻", "塔打得更快"],
      more: () => { const F = TG.FEVER || {}; return pfNow() ? ["開打後 " + (F.dur || 12) + " 秒內所有塔打得更快、" + heroNow().short + "怒氣漲得更快。"] : ["持續 " + (F.dur || 12) + " 秒或答 " + (F.maxQ || 3) + " 題；" + heroNow().short + "怒氣也漲得更快。"]; } },
    rage: { ic: () => ["hero", heroId()], kick: "新功能", title: () => heroNow().short + "怒氣滿了！",
      body: () => ["<b>答對題目</b>、" + heroNow().own + "都會累積怒氣。", "滿了，下方<b>「絕招」鈕</b>會變大、跳動。", "按下去放出絕招。"],
      steps: () => pfNow() ? ["備戰答對六成", "存 1 次加強", "絕招自動加強"] : ["怒氣滿", "按「絕招」", "多答一題更強"],
      more: () => [pfNow() ? "備戰時一輪答對<b>六成以上</b>，就存 1 次加強：守城時放絕招會<b>自動加強</b>，不用再答題。" : "可以選<b>多答一題</b>（詠唱）：答對絕招更強；答錯也照樣放出，<b>怒氣不會浪費</b>。"] },
    wordbullet: { ic: ["enemy", "slime"], kick: "新功能", title: "詞彈怪：點字塊打牠！",
      body: ["頭上<b>掛著句子</b>的怪，句子缺一個字。", "點畫面下方<b>對的字塊</b>，字會飛過去<b>一擊打倒</b>牠！"],
      ex: () => '<span class="exl">字塊長這樣：</span><i>reads</i><i class="ok">reading</i><i>read</i>',
      more: () => ["點錯只會讓那顆字塊變淡，不會扣分。"] }
  };
  // 營地說明卡：第 3 區（第 11 關）起才有隱形刺客，之前不提（11-25 試玩小安：第 1 關就看到「刺客現形」）
  function assassinLater() { try { const G = U.G; if (!G || !G.stage) return true; return TG.creatureCounts ? [2, 5, 10].some(w => (TG.creatureCounts(G, w) || {}).assassin > 0) : G.stage.i >= 10; } catch (e) { return false; } }
  const queue = []; let card = null, ring = null;   // ring＝說明卡指的那隻怪（畫一圈）
  const ov = document.createElement("div"); ov.className = "co-ov hide"; app.appendChild(ov);
  // 第二輪 P1-18（教學節奏，分工單介面 5）：第 1 關只教蓋塔、答題、升級（＋營地）；怒氣卡第 2 關、詞彈第 3 關、狂熱第 4 關才說明；一波最多一張說明卡
  const MIN_STAGE = { rage: 1, wordbullet: 2, fever: 3 };   // 關卡序號（0 起）
  const stageOk = k => { const G = U.G, m = MIN_STAGE[k]; return !m || !G || !G.stage || G.stage.i >= m; };
  let cardWave = -1;   // 上一張說明卡是在第幾波出的（同一波不再出第二張；營地卡例外：營地畫面一定要先看懂）
  function want(k, eid) { const d = D(); if (d.seen[seenKey(k)] || !stageOk(k) || queue.some(q => q.k === k) || (card && card.k === k)) return; queue.push({ k, eid }); }
  const val = v => (typeof v === "function" ? v() : v);
  const NUM = ["①", "②", "③", "④"];
  // 說明卡內文：短句（最多 3 行）→ 流程 ①→②→③（純文字＋箭頭，不是按鈕）→ 示意 → 收起來的「詳細」
  function cardBody(I) {
    const body = (val(I.body) || []).slice(0, 3), steps = val(I.steps), more = val(I.more), ex = val(I.ex);
    let h = '<ul class="co-lines">' + body.map(t => "<li>" + t + "</li>").join("") + "</ul>";
    if (steps && steps.length) h += '<ol class="co-flow" aria-label="步驟">' + steps.map((s, i) => (i ? '<li class="ar" aria-hidden="true">→</li>' : "") + '<li class="st"><span class="n">' + NUM[i] + "</span>" + esc(s) + "</li>").join("") + "</ol>";
    if (ex) h += '<div class="co-ex">' + ex + "</div>";
    if (more && more.length) h += '<details class="co-more"><summary>詳細</summary>' + more.map(t => "<p>" + t + "</p>").join("") + "</details>";
    return h;
  }
  function showCard(it) {
    const G = U.G; if (!G || G.over) return;
    if (U.sheetMode === "build" || U.sheetMode === "tower") U.closeSheet();   // 蓋塔／塔資訊面板先關；營地（備戰）面板留著，說明卡蓋在上面
    card = it; card.seen = seenKey(it.k); ring = it.eid || null; hideBub(); cardWave = G.wave;
    const I = INFO[it.k];
    const title = typeof I.title === "function" ? I.title() : I.title, icn = typeof I.ic === "function" ? I.ic() : I.ic;
    const pic = icn && U.icHtml ? U.icHtml(icn[0], icn[1], 1, 58, 58) : I.svg && U.uic ? U.uic(I.svg, false) : (I.em || "");
    ov.innerHTML = '<div class="co-card" role="dialog" aria-label="' + esc(title) + '"><span class="em">' + pic + '</span>' + (I.kick ? '<div class="kick">' + esc(I.kick) + '</div>' : '') + '<h3>' + esc(title) + '</h3>' +
      cardBody(I) + '<div class="pause">遊戲暫停中</div><button data-co="ok">知道了，繼續</button></div>';
    if (U.paintIcons) U.paintIcons(ov);
    ov.classList.remove("hide"); U.hold(true);
    const b = ov.querySelector("[data-co]"); b.onclick = closeCard; try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeCard() {
    if (!card) return;
    D().seen[card.seen || card.k] = 1; U.save();
    ringT = card.eid ? 3 : 0; card = null; ov.classList.add("hide"); U.hold(false);
  }
  let ringT = 0;
  // 備戰面板開著時遊戲暫停、frame 掛勾不會跑：另外輪詢，第一次看到備戰就蓋上說明卡（第二刀）
  // 備戰／暫停時 frame 掛勾不跑：教學泡泡（例如「做得好！」）要收掉，不能疊在備戰面板上（11-22 小美）
  // v3：營地（camp.ui，TGUI.camp.isOpen()）或舊的備戰面板（sheetMode "prep"）第一次打開 → 營地說明卡
  const campOpen = () => { try { return U.sheetMode === "prep" || !!(U.camp && U.camp.enabled && U.camp.isOpen && U.camp.isOpen()); } catch (e) { return false; } };
  // 12-08 程式整理：原本每 0.3 秒檢查；改成面板開關、暫停、開打、結束、放棄時檢查
  const coachSync = () => { try { const G = U.G, m = U.sheetMode, co = campOpen(); if ((co || m === "menu" || !G || G.over) && !bub.classList.contains("hide")) hideBub(); if (G && !G.over && !card && co && !tut && !D().seen.camp) showCard({ k: "camp" }); } catch (e) {} };
  ["sheet", "pause", "start", "end", "leave", "screen"].forEach(k => U.add(k, () => setTimeout(coachSync, 0)));
  function resetUi() { queue.length = 0; card = null; ring = null; ringT = 0; cardWave = -1; ov.classList.add("hide"); hideBub(); tut = null; app.classList.remove("co-first"); clearTimeout(gainTimer); gain.classList.add("hide"); }

  // ───── 掛勾
  U.add("start", (G, run) => {
    resetUi(); U.hold(false);
    if (G.giant) return;   // 巨獸由專屬題卡引導，不排入守城教學，也不消耗首次提示。
    run.co = { summons: 0, leaks: {}, summonReady: false };
    if (TG.coachOnboard(G, U.S, U.cleared())) {
      tut = { slot: null, target: null };
      run.co.firstClear = true;
      mark("onboardStarted");
      app.classList.add("co-first");
    }
    if (G.stage && G.map.routes.length > 1) want("twoPaths");   // 11-21 平衡 agent 發現：只顧第 1 條路是新手卡關主因之一
    if (G.practice) { const lv = (D().loss || {})[G.stage.i]; setTimeout(() => { if (U.G === G && !G.over) U.toast("🎯 練習模式：" + (TG.practiceText ? TG.practiceText(lv, G.stage.i) : "怪物血量減少、金幣增加")); }, 1900); }
  });
  U.add("event", (ev, G, run) => {
    const co = run && run.co; if (!co) return;
    if (ev.k === "energy" && ev.why === "answer") energyFeedback(ev);
    if (ev.k === "upgrade" && tut && !D().seen.onboardUpgrade) {
      mark("onboardUpgrade");
      tut.upgraded = ev.tw;
      tut.left = 2.8;
    }
    if (ev.k === "leak" && ev.e) co.leaks[ev.e.type] = (co.leaks[ev.e.type] || 0) + 1;
    else if (ev.k === "fever" && ev.on !== false) want("fever");   // v3 狂熱時刻
    else if (ev.k === "summon") co.summons++;
    else if (ev.k === "spawn" && ev.e) {
      const b = TG.ENEMIES[ev.e.type] || {};
      if (b.shield && !b.boss) want("elite", ev.e.id);
      else if (b.quiz === "fix") want("goblin", ev.e.id);
    }
  });
  U.add("frame", (G, run, real) => {
    if (G.giant) return;
    if (run && run.co && !run.co.summonReady && Object.keys(G.summons).some(id => TG.canSummon(G, id))) { run.co.summonReady = true; want("summon"); }
    if (ringT > 0) { ringT -= real; if (ringT <= 0) ring = null; }
    const m = U.sheetMode;
    if (tut) return tutorial(G, real);
    // 第一次營地（面板開著就直接蓋上說明卡）、第一次出現詞彈怪（排隊等沒有面板時說明）
    if (!card && campOpen() && !D().seen.camp) { showCard({ k: "camp" }); if (card) return; }
    if (!D().seen.wordbullet) { const wb = G.enemies.find(e => e.wbq && e.wb && !e.wb.fired); if (wb) want("wordbullet", wb.id); }
    // v3：側邊面板第一次出題、第一次狂熱（保險：事件漏掉時看局面）、騎士怒氣第一次集滿（這一局是怒氣制時才有：TG.heroRageMax）
    const sd = D().seen;
    if (!sd.panel) { try { if (U.qpanel && U.qpanel.enabled && U.qpanel.busy && U.qpanel.busy()) want("panel"); } catch (e) {} }
    if (!sd.fever && TG.feverOn && TG.feverOn(G)) want("fever");
    if (!sd[seenKey("rage")] && G.heroes[0] && TG.heroRageMax(G, 0) && TG.heroUltReady(G, 0)) want("rage");
    if (!card && queue.length && (!m || m === "build" || m === "tower") && cardWave !== G.wave) {
      const it = queue.shift();
      if (it.eid && !G.enemies.some(e => e.id === it.eid)) {   // 那隻已經不在了：等下一隻同種怪再說明
        const t = G.enemies.find(e => { const b = TG.ENEMIES[e.type] || {}; return it.k === "elite" ? b.shield && !b.boss && e.shield : it.k === "wordbullet" ? e.wbq && e.wb && !e.wb.fired : b.quiz === "fix" && !e.quizDone; });
        if (t) showCard({ k: it.k, eid: t.id });
      } else showCard(it);
      if (card) return;
    }
  });
  U.add("drawTop", (ctx, G) => {
    if (tut && !G.over) {
      // 營地暫停時引擎先保留事件，畫面仍然逐幀更新。
      if (!D().seen.onboardEnergy) energyFeedback(G.events.find(ev => ev.k === "energy" && ev.why === "answer" && ev.d > 0));
      if (!gain.classList.contains("hide")) {
        const [x, y] = elPt(document.getElementById("hEnergy"), "bottom");
        gain.style.left = Math.max(4, x - gain.offsetWidth / 2) + "px";
        gain.style.top = (y - 4) + "px";
      }
      if (tut.target && !U.sheetMode && !U.held) {
        const { x, y } = tut.target;
        const p = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 2 * Math.sin(performance.now() / 170);
        ctx.save();
        ctx.strokeStyle = "#ffe293";
        ctx.shadowColor = "#ffc94f";
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 13 + p, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (ring) {
      const e = G.enemies.find(x => x.id === ring);
      if (e) { const y = (TG.ENEMIES[e.type] || {}).fly ? e.y - 8 : e.y, p = .5 + .5 * Math.sin(Date.now() / 120);
        ctx.save(); ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 2.5; ctx.globalAlpha = .6 + .4 * p; ctx.beginPath(); ctx.arc(e.x, y, 19 + 3 * p, 0, 7); ctx.stroke(); ctx.restore(); }
    }
    if (G.practice) {
      ctx.save(); ctx.font = "bold 10px sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      const t = "🎯練習模式", w = ctx.measureText(t).width + 10;
      ctx.fillStyle = "#000a"; ctx.fillRect(3, 384, w, 14); ctx.fillStyle = "#c9f59a"; ctx.fillText(t, 8, 391.5); ctx.restore();
    }
  });

  // ───── 結算：秘訣＋練習模式
  U.add("end", (G, run, won) => {
    resetUi(); U.hold(false);
    const st = G.stage; if (!st) return;
    if (G.giant) return;   // 12-09 巨獸戰：沒有塔、不用練習模式（減怪血沒意義），秘訣與「只練這幾個」由 giant.ui.js 給
    const m = G.modes || {}, d = D();
    if (won && st.i === 0) d.seen.tut1 = 1;
    const special = !!(m.iron || m.daily || run.heroic);
    const offer = special ? false : TG.coachRecord(d, st.i, won, !!G.practice);
    U.save();
    const normal = { label: "⚔️ 一般模式再挑戰", onClick: () => U.startStage(st, { heroic: false, allowTypes: null }) };
    if (won) {
      if (run.co && run.co.firstClear && !d.seen.onboardWin) {
        mark("onboardWin");
        // 有待複習題時，結算底部的「開始複習」就是唯一的下一步。
        run.co.nextNote = "下一關，怪擠在一起時試著召喚火狐。";
        return;
      }
      return G.practice ? { actions: [normal] } : undefined;
    }
    if (m.iron) return;   // 鐵人挑戰失敗有自己的說明
    const co = run.co || { summons: 0, leaks: {} };
    const slots = G.map.slots.length;
    const r = {
      hero: (G.heroes[0] && G.heroes[0].id) || "knight",
      wave: G.wave, maxWave: G.maxWave, slots, towers: G.towers.length,
      maxTowerLv: G.towers.reduce((a, t) => Math.max(a, t.lv), 0), goldLeft: G.gold,
      summonsHave: Object.keys(G.summons).length > 0, summonReady: co.summonReady, summons: co.summons,
      shields: run.shields, leaks: co.leaks, energy: Math.floor(G.energy || 0), gearIdle: gearIdle(),
      canHitFly: G.towers.some(t => { try { return !!TG.towerStats(t.type, t.lv, t.branch).fly; } catch (e) { return false; } })
    };
    // 輸的時候魔王還在場上（最後一波魔王會停在城門敲）→ 秘訣第一條講魔王（coach.js 的 boss 秘訣）
    try {
      const be = G.enemies.find(e => (TG.ENEMIES[e.type] || {}).boss && e.hp > 0);
      if (be) { const bd = TG.ENEMIES[be.type]; r.boss = { name: bd.name, fly: !!bd.fly, gate: !!(be.atGate || be.sbAtGate), super: !bd.sb }; }
    } catch (e) {}
    // 第二輪 P1-10（交給 B 組 coach.js 判斷秘訣用；欄位選填）：
    //   upGold＝最便宜的升級要幾金幣（沒有能升的塔＝null）、canUp＝當下金幣夠不夠升最便宜那座（叫沒錢的孩子「去用能量升級」是說錯原因）
    //   gearIdleKind＝"talent"（天賦星星沒用）｜"slot"（有裝備沒穿）｜null；talentLeft＝還有幾顆天賦星星可以學
    try {
      const ups = G.towers.filter(t => t.lv < TG.MAX_LV && !TG.needsBranch(t) && !((TG.TOWERS[t.type] || {}).energy)).map(t => TG.upgradeCost(t.type, t.lv, G));
      r.upGold = ups.length ? Math.min(...ups) : null; r.canUp = r.upGold != null && G.gold >= r.upGold;
      const gi = gearIdleInfo(); r.gearIdleKind = gi.kind; r.talentLeft = gi.talentLeft;
    } catch (e) {}
    let tipsRaw = TG.coachTips(r, 2) || [];
    // 「差一點」只在真的快守住時說（11-22：只撐到第 4／8 波也寫差一點）
    const pr = G.maxWave ? G.wave / G.maxWave : 0;
    tipsRaw = tipsRaw.map(x => x && x.k === "general" && pr < 0.75 ? { k: "general", t: "先在路邊多蓋一座塔。\n多一座塔，就能多守一段路。" } : x);
    // 沒用掉的金幣（11-22 小美 P1；能量由 coach.js 的 spend 秘訣提醒）：coach.js 有給同類秘訣就不重複
    const has = re => tipsRaw.some(x => x && (re.test(x.k || "") || re.test(x.t || "")));
    if (G.gold >= 120 && !has(/build|gold|spend|金幣/)) tipsRaw.push({ k: "gold", t: "在路邊空位多蓋一座塔。\n這局還剩 " + G.gold + " 金幣。" });
    const tips = tipsRaw.filter(x => x && x.t).slice(0, 3).map(x => x.t);
    const actions = [];
    if (G.practice) actions.push(normal);
    else if (offer) {
      const n = d.loss[st.i];   // 開局傳連輸次數：引擎依次數加碼（TG.practiceCfg）
      tips.push("可以先玩一次「練習模式」。\n" + (TG.practiceText ? TG.practiceText(n, st.i) : "怪物變弱、金幣變多") + "。過關最多 1 星，獎勵減半。");
      actions.push({ label: "🎯 練習模式", main: true, onClick: () => U.startStage(st, { practice: n || true, heroic: false, allowTypes: null }) });
    }
    return { tips, actions };
  });

  // 結算秘訣用：有打造好的裝備沒裝上（該欄位空著）或天賦星星沒用（gear 外掛的存檔；沒有 gear 外掛＝undefined 讓 coach.js 自己判斷）
  function gearIdle() { const i = gearIdleInfo(); return i.kind === undefined ? undefined : !!i.kind; }
  function gearIdleInfo() {
    try {
      if (!TG.gearData || !TG.GEAR) return { kind: undefined, talentLeft: 0 };
      const g = TG.gearData((U.S.mods || {}).gear), eq = g.eq || {};
      const slotIdle = (TG.GEAR_SLOTS || []).some(sl => !eq[sl.id] && Object.keys(g.owned || {}).some(id => g.owned[id] && TG.GEAR[id] && TG.GEAR[id].slot === sl.id));
      const tl = TG.talentAvail && U.cleared() >= 3 ? Math.max(0, TG.talentAvail(g.talents || {}, TG.starPool ? TG.starPool(U.S, 0) : U.totalStars()) | 0) : 0;
      return { kind: slotIdle ? "slot" : tl > 0 ? "talent" : null, talentLeft: tl };
    } catch (e) { return { kind: undefined, talentLeft: 0 }; }
  }

  // ───── 測試機器人：說明卡出現就按「知道了」
  window.TGBOT = (window.TGBOT || []).concat((T, G, c) => {
    if (card) { const b = ov.querySelector("[data-co]"); if (b) b.click(); else closeCard(); c.coach = (c.coach || 0) + 1; return true; }
    return false;
  });
  window.TGCOACH = { get tut() { return tut; }, get card() { return card; }, get queue() { return queue; }, closeCard, data: D, show: k => { if (INFO[k]) showCard({ k }); return !!card; } };   // show：除錯／截圖用
})();
