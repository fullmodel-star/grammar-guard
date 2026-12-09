// 區域套件：珊瑚海岸（第二大陸第 1 區，key＝coral）— 2026-12-08 第二大陸地景。介面同 art/CONTRACT.md「第二刀」與 art/art-map.js 的 ART.REGION_KITS。
// 先掛在 ART.REGION_KITS_BY_THEME.coral（整合時再接到區域編號：ART.REGION_KITS[區域序號] = ART.REGION_KITS_BY_THEME.coral），
// 主題色盤在 ART.REGION_THEME_EXTRA.coral（整合時併進 art-map.js 的 REGION_THEME）。在整合之前就算借用別區的序號，
// preRoad 也會把色盤套到 H.T、整片地面重畫，所以畫面不依賴 art-map.js 先改好。
// 地貌故事：夜色紫藍的沙灘；右側是海（海岸線自動讓開路與塔位）→ 沙地上散著潮池、珊瑚、貝殼、海星、紫色礁石；
// 靠水的路段改走木棧道；出怪口＝礁岩海蝕洞（頂端入口＝礁石拱門）；城堡＝珊瑚石城牆＋紫頂圓塔，塔位旁自動讓開。
// 全部自繪向量；裝飾避開路（≥18）、塔位、水、出怪口與城堡；夜晚星空色調跟第一大陸一致（描邊 T.ol、暗角、星光）。
(function () {
  "use strict";
  const ART = window.ART = window.ART || {};
  ART.REGION_KITS_BY_THEME = ART.REGION_KITS_BY_THEME || {};
  ART.REGION_THEME_EXTRA = ART.REGION_THEME_EXTRA || {};
  const PI2 = Math.PI * 2, HY = Math.hypot;

  // ── 主題色盤（欄位同 art-map.js REGION_THEME；整合時直接併進去）
  const THEME = {
    grass: ["#8a7782", "#5c4c62"], patchL: "rgba(255,226,190,.16)", patchD: "rgba(30,14,50,.26)", tuft: "#9a8c86", tuft2: "#7c6e78",
    verge: "#8a9070", verge2: "#6e7a5e", roadFill: "#dccbae", roadEdge: "#33243a", roadCenter: "rgba(255,246,226,.36)",
    pebble: "#c4ae90", pebble2: "#eadcc0", pebbleOl: "rgba(60,36,50,.5)",
    water: "#3fb3c4", waterDeep: "#1b4a7a", waterLight: "rgba(220,250,255,.75)", lily: "#4a8a7a", lotus: "#ffb0c8", reed: "#5a7a62", reedTop: "#a07a5a",
    wood: "#8a6a50", woodLight: "#b08a64", woodDark: "#4a3428", rope: "#d8bc8a",
    trunk: "#5a4034", leaf: [["#5fa08a", "#2e5e56"], ["#6aae94", "#346a5e"]], pine: [["#5a9a88", "#28504a"]], pineRatio: 0, fruit: null, berry: "#ff8aa8", snowTip: null,
    rock: ["#8f86b4", "#5c5488", "#33305a"], moss: "#6a9a6a",
    flowers: ["#ff9ab8", "#ffd0a0", "#b8a4ff"], flowerGlow: "rgba(255,170,210,A)", mushCap: "#ff7a8a", mushGlow: "rgba(255,140,180,A)",
    cliff: ["#5c5488", "#2c2850"], cliffRim: "#a89cd8", caveMouth: ["#000000", "#141030"], mist: "rgba(150,200,255,.2)", mistDeep: "rgba(30,40,110,.55)",
    thorn: "#5a3a6a", darkTrunk: "#2c2030", darkLeaf: ["#22304a", "#18223a"],
    wall: ["#d0c6cc", "#9a8ea4", "#625878"], wallTopC: "#e6dee4", stone: ["#d0c8d4", "#9a90aa", "#5e5676"], stoneTop: "#ece4ee",
    roofC: ["#9a7ad8", "#6a4aaa", "#3e2a70"], castleBanner: "#3a5a9a", crest: "#2c4f86",
    wildTint: "rgba(30,20,80,.5)", homeTint: "rgba(255,200,150,.12)", nightLight: "rgba(190,170,255,.18)", vignette: "rgba(10,6,30,.55)",
    enemyGlow: "rgba(120,200,255,A)", particle: "coral", decor: "coral", cave: [], pond: "pond"
  };
  // 12-08 第 2 批整合：色盤整體壓暗，對齊第一大陸的夜色（地面、路、岩石、建物；花、旗幟、金色這類點綴色不壓）
  const DIM_SKIP = { flowers: 1, lotus: 1, berry: 1, castleBanner: 1, crest: 1, gold: 1, goldL: 1, coral: 1, star: 1 };
  const dimHex = (h, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
  const dimVal = (v, f) => typeof v === "string" ? (/^#[0-9a-fA-F]{6}$/.test(v) ? dimHex(v, f) : v) : Array.isArray(v) ? v.map(x => dimVal(x, f)) : v;
  const dimPal = (o, f) => { for (const k in o) if (!DIM_SKIP[k]) o[k] = dimVal(o[k], f); return o; };
  dimPal(THEME, 0.85);
  ART.REGION_THEME_EXTRA.coral = THEME;

  // ── 自己的配色（描邊沿用 T.ol / T.olw）
  const K = {
    sand: ["#ad927e", "#86707a", "#5e4c68"], sandHi: "rgba(255,232,200,.14)", sandLo: "rgba(36,18,56,.22)", ripple: "rgba(40,24,60,.22)", rippleHi: "rgba(255,236,210,.18)",
    wet: "rgba(52,44,90,.42)", foam: "rgba(236,250,255,.85)", foam2: "rgba(200,240,255,.45)",
    sea: ["#2a7a9e", "#1d4c7e", "#16305e"], seaShallow: "rgba(70,200,210,.55)", seaGlint: "rgba(255,240,210,.5)",
    pool: ["#58d0d4", "#2a8aa8", "#1a4a78"], poolRim: "#6c6496",
    coral: [["#ff6f8a", "#c23a62"], ["#ff8f6a", "#c4503a"], ["#c28cff", "#7c4ac4"], ["#ff9ad0", "#c25a94"]],
    coralGlow: ["rgba(255,120,150,A)", "rgba(255,150,110,A)", "rgba(190,140,255,A)", "rgba(255,150,210,A)"],
    shell: ["#f6e6da", "#d8b4a8", "#a07c74"], star: ["#ff8a4a", "#d0502a"], urchin: "#3a2a5a",
    rockA: ["#9a92c4", "#6a62a0", "#3e3870"], mossA: "#7aa874", kelp: ["#4a8a6a", "#2e5e4a"],
    plank: ["#b08a64", "#9a7656", "#7e5e44"], plankLine: "rgba(30,16,10,.55)", post: "#6a4c38", postTop: "#a88462",
    drift: "#a8907a", driftD: "#6a5448"
  };
  dimPal(K, 0.85);


  // ── 發光小圖（ambient 每幀用；預先畫好再 drawImage）
  const glowCache = {};
  function glowSprite(col) {
    if (glowCache[col]) return glowCache[col];
    if (typeof document === "undefined") return null;
    const k = document.createElement("canvas"); k.width = k.height = 48; const g = k.getContext("2d");
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, col.replace("A", 1)); gr.addColorStop(0.35, col.replace("A", 0.45)); gr.addColorStop(1, col.replace("A", 0));
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return (glowCache[col] = k);
  }

  // ── 這次建圖的資料（decor／ambient 用）
  let S = null;

  // ── 形狀小工具
  function blob(cx, cy, rx, ry, R, amp, n) {
    n = n || 20; const p1 = R() * PI2, p2 = R() * PI2, pts = [];
    for (let i = 0; i < n; i++) { const th = i / n * PI2, k = 1 + amp * Math.sin(3 * th + p1) + amp * 0.5 * Math.sin(5 * th + p2); pts.push([cx + Math.cos(th) * rx * k, cy + Math.sin(th) * ry * k]); }
    return pts;
  }
  function smooth(c, pts) {
    const n = pts.length; c.beginPath();
    c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    c.closePath();
  }
  // 入口資訊：頂端入口（路線第一點 y<0）另算位置與禁區
  function entryInfo(P) {
    return P.entries.map(e => {
      const p0 = P.routes[e.r].path[0], p1 = P.routes[e.r].path[1];
      if (p0[1] < 0 && p0[0] >= 0 && p0[0] <= 300) { const x = p0[0] + (p1[0] - p0[0]) * (-p0[1]) / ((p1[1] - p0[1]) || 1); return { r: e.r, top: true, side: "T", x, y: 0, zone: { x0: x - 34, y0: -10, x1: x + 34, y1: 40 } }; }
      return { r: e.r, top: false, side: e.side, x: e.x, y: e.y, zone: e.side === "L" ? { x0: -10, y0: e.y - 44, x1: 50, y1: e.y + 26 } : { x0: 250, y0: e.y - 44, x1: 310, y1: e.y + 26 } };
    }).filter((e, i, a) => a.findIndex(o => Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 4) === i);   // 分岔路共用入口只畫一次
  }

  // ── 規劃：海岸線（右側海）、潮池
  function planCoast(H) {
    const P = H.P, R = H.R, L = P.castle;
    const ents = entryInfo(P);
    const inEnt = (x, y, pad) => ents.some(e => x > e.zone.x0 - pad && x < e.zone.x1 + pad && y > e.zone.y0 - pad && y < e.zone.y1 + pad);
    const castleY = L.type === "bottom" ? L.bbox.y0 + 8 : 999;
    // 海岸線：每 4 單位一列，海從 xs(y) 往右；讓開路（+30）與塔位（+22），城堡區不放海
    const ys = [], xs = [];
    for (let y = -8; y <= 412; y += 4) {
      let x = 262;
      for (let xx = 300; xx >= 150; xx -= 2) { if (P.distRoad(xx, y) < 32 || P.slotNear(xx, y, 24) || inEnt(xx, y, 2)) { x = Math.max(x, xx + 2); break; } }
      if (y > castleY - 30) x = 330;
      ys.push(y); xs.push(x);
    }
    // 平滑（取鄰近最大值再平均，海岸不會鋸齒，也不會吃到路）
    const mx = xs.map((_, i) => Math.max(...xs.slice(Math.max(0, i - 3), i + 4)));
    const sm = mx.map((_, i) => { const a = mx.slice(Math.max(0, i - 2), i + 3); return a.reduce((s, v) => s + v, 0) / a.length; });
    const coast = ys.map((y, i) => [Math.max(sm[i], mx[i]) + Math.sin(y * 0.07) * 3 + Math.sin(y * 0.19 + 1) * 1.5, y]);
    const seaX = y => { const i = Math.max(0, Math.min(coast.length - 1, Math.round((y + 8) / 4))); return coast[i][0]; };
    const inSea = (x, y, pad) => x > seaX(y) - (pad || 0) && seaX(y) < 300;
    // 潮池：先收 art-map 規劃的池塘位置，再找空地補到 3 個
    const pools = [];
    const fits = (x, y, rx, ry) => {
      if (x - rx < 8 || x + rx > 292 || y - ry < 24 || y + ry > castleY - 6) return false;
      for (let i = 0; i < 14; i++) { const a = i * PI2 / 14, px = x + Math.cos(a) * (rx + 3), py = y + Math.sin(a) * (ry + 3); if (P.distRoad(px, py) < 22 || P.slotNear(px, py, 19) || inEnt(px, py, 4) || inSea(px, py, 10) || P.inZone(px, py, 3)) return false; }
      return !pools.some(o => HY(o.x - x, (o.y - y) * 1.5) < o.rx + rx + 22);
    };
    for (const o of P.ponds) if (fits(o.x, o.y, o.rx, o.ry)) pools.push({ x: o.x, y: o.y, rx: o.rx, ry: o.ry });
    for (const [rx, ry] of [[22, 11], [18, 9], [15, 8], [12, 6.5]]) {
      if (pools.length >= 3) break;
      const cand = [];
      for (let x = 20; x <= 280; x += 6) for (let y = 30; y <= 360; y += 6) if (fits(x, y, rx, ry)) cand.push({ x, y, s: P.distRoad(x, y) + R() * 10 });
      cand.sort((a, b) => b.s - a.s);
      for (const cd of cand) { if (pools.length >= 3) break; if (fits(cd.x, cd.y, rx, ry)) pools.push({ x: cd.x, y: cd.y, rx, ry }); }
    }
    pools.forEach(o => { o.pts = blob(o.x, o.y, o.rx, o.ry, R, 0.1, 18); });
    const distPool = (x, y) => { let d = 1e9; for (const o of pools) { const pe = HY((x - o.x) / o.rx, (y - o.y) / o.ry); d = Math.min(d, pe < 1 ? 0 : (pe - 1) * o.ry); } return d; };
    S = { ents, inEnt, coast, seaX, inSea, pools, distPool, sparks: [], bubbles: [], castleY };
    return S;
  }

  // ── 單件裝飾
  function coralBranch(H, x, y, s, k) {   // 分枝珊瑚（夜裡微光）
    const c = H.c, f = H.f, col = K.coral[k % K.coral.length], R = f.mulberry(Math.round(x * 31 + y * 7));
    f.glow(x, y - 7 * s, 11 * s, K.coralGlow[k % K.coralGlow.length], 0.28);
    f.shadow(x + 1.5, y + 0.6, 6 * s, 2 * s);
    const br = [];
    const grow = (x0, y0, a, len, w, dep) => {
      const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; br.push([x0, y0, x1, y1, w]);
      if (dep <= 0) return;
      grow(x1, y1, a - 0.45 - R() * 0.25, len * 0.72, w * 0.72, dep - 1);
      grow(x1, y1, a + 0.4 + R() * 0.25, len * 0.7, w * 0.72, dep - 1);
    };
    grow(x, y, -Math.PI / 2 - 0.1, 5.2 * s, 2.4 * s, 2);
    grow(x - 1.4 * s, y, -Math.PI / 2 - 0.75, 3.8 * s, 1.9 * s, 1);
    grow(x + 1.4 * s, y, -Math.PI / 2 + 0.7, 4 * s, 1.9 * s, 1);
    c.lineCap = "round";
    for (const [a, b, cc, d, w] of br) { c.beginPath(); c.moveTo(a, b); c.lineTo(cc, d); c.strokeStyle = H.T.ol; c.lineWidth = w + 1.6; c.stroke(); }
    for (const [a, b, cc, d, w] of br) { c.beginPath(); c.moveTo(a, b); c.lineTo(cc, d); c.strokeStyle = col[1]; c.lineWidth = w; c.stroke(); }
    for (const [a, b, cc, d, w] of br) { c.beginPath(); c.moveTo(a - w * 0.15, b); c.lineTo(cc - w * 0.15, d); c.strokeStyle = col[0]; c.lineWidth = w * 0.45; c.stroke(); }
    for (const [, , cc, d, w] of br) if (w < 1.3 * s) { f.circ(cc, d, w * 0.6); f.paint(col[0], null); }
  }
  function fanCoral(H, x, y, s, k) {      // 扇形珊瑚
    const f = H.f, col = K.coral[(k + 2) % K.coral.length], c = H.c;
    f.glow(x, y - 6 * s, 10 * s, K.coralGlow[(k + 2) % K.coralGlow.length], 0.22);
    f.shadow(x + 1, y + 0.5, 6 * s, 2 * s);
    c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 9 * s, y - 2 * s, x - 9 * s, y - 12 * s, x - 2 * s, y - 13 * s); c.bezierCurveTo(x + 2 * s, y - 14.5 * s, x + 9 * s, y - 11 * s, x + 7.5 * s, y - 4 * s); c.quadraticCurveTo(x + 5 * s, y - 1 * s, x, y); c.closePath();
    f.paint(col[1], H.T.ol, H.T.olw * 0.8);
    c.strokeStyle = col[0]; c.lineWidth = 0.6; c.lineCap = "round";
    for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.18 + i * 0.13); c.beginPath(); c.moveTo(x, y - 0.5); c.lineTo(x + Math.cos(a) * 10 * s, y + Math.sin(a) * 12 * s); c.stroke(); }
  }
  function shell(H, x, y, s, spiral) {
    const f = H.f, c = H.c;
    f.shadow(x + 0.6, y + 0.6, 3.4 * s, 1.2 * s, 0.3);
    if (spiral) {   // 螺貝
      c.beginPath(); c.moveTo(x - 3.2 * s, y); c.quadraticCurveTo(x - 3 * s, y - 3.6 * s, x + 0.4 * s, y - 3.4 * s); c.quadraticCurveTo(x + 3.8 * s, y - 2.6 * s, x + 3.4 * s, y); c.closePath(); f.paint(K.shell[0], H.T.ol, 0.6);
      c.beginPath(); c.arc(x - 0.6 * s, y - 1.6 * s, 1.3 * s, 0, Math.PI * 1.6); c.strokeStyle = K.shell[2]; c.lineWidth = 0.5; c.stroke();
      return;
    }
    c.beginPath(); c.moveTo(x, y + 0.4 * s); for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8, r = 3.2 * s * (i % 2 ? 0.92 : 1); c.lineTo(x + Math.cos(a) * r, y - 0.4 * s + Math.sin(a) * r * 0.85); } c.closePath();
    f.paint(K.shell[1], H.T.ol, 0.6);
    c.strokeStyle = K.shell[0]; c.lineWidth = 0.45; for (let i = 1; i < 6; i++) { const a = Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 2.8 * s, y + Math.sin(a) * 2.4 * s); c.stroke(); }
  }
  function starfish(H, x, y, s, rot) {
    const f = H.f, c = H.c;
    c.save(); c.translate(x, y); c.rotate(rot); c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.5 * s : 3.8 * s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8); }
    c.closePath(); f.paint(K.star[0], H.T.ol, 0.65);
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * PI2 / 5; f.circ(Math.cos(a) * 1.8 * s, Math.sin(a) * 1.5 * s, 0.35 * s); f.paint("#ffd0a0", null); }
    c.restore();
  }
  function boulder(H, x, y, s, R, mossy) {   // 紫色礁石（多面）
    const f = H.f;
    f.shadow(x + 2, y + 0.8, 10 * s, 3.2 * s);
    const pts = [[x - 10 * s, y], [x - 9 * s, y - 6 * s], [x - 4 * s, y - 10.5 * s], [x + 3 * s, y - 10 * s], [x + 9 * s, y - 5 * s], [x + 10 * s, y], [x + 4 * s, y + 1.6 * s], [x - 5 * s, y + 1.4 * s]];
    f.poly(pts); f.paint(K.rockA[1]);
    f.poly([[x - 9 * s, y - 6 * s], [x - 4 * s, y - 10.5 * s], [x + 3 * s, y - 10 * s], [x - 0.5 * s, y - 5 * s]]); f.paint(K.rockA[0], null);
    f.poly([[x + 3 * s, y - 10 * s], [x + 9 * s, y - 5 * s], [x + 10 * s, y], [x + 4 * s, y + 1.6 * s], [x + 1 * s, y - 4 * s]]); f.paint(K.rockA[2], null);
    f.poly(pts); f.paint(null);
    if (mossy) { f.ell(x - 3 * s, y - 9.4 * s, 4 * s, 1.5 * s); f.paint(K.mossA, null); f.ell(x + 2 * s, y - 9.6 * s, 2.4 * s, 1 * s); f.paint("#9ccc8a", null); }
  }
  function urchin(H, x, y) {
    const c = H.c, f = H.f; c.strokeStyle = "#7a5aa8"; c.lineWidth = 0.5;
    for (let i = 0; i < 12; i++) { const a = i * PI2 / 12; c.beginPath(); c.moveTo(x, y - 1.4); c.lineTo(x + Math.cos(a) * 3.4, y - 1.4 + Math.sin(a) * 2.6); c.stroke(); }
    f.circ(x, y - 1.4, 1.9); f.paint(K.urchin, H.T.ol, 0.5);
  }
  function driftwood(H, x, y, s, rot) {
    const c = H.c, f = H.f;
    c.save(); c.translate(x, y); c.rotate(rot);
    f.shadow(1, 1.2, 9 * s, 1.8 * s, 0.3);
    f.rr(-9 * s, -1.6 * s, 18 * s, 3.2 * s, 1.6 * s); f.paint(K.drift, H.T.ol, 0.7);
    c.beginPath(); c.moveTo(3 * s, -1.4 * s); c.lineTo(6 * s, -4.4 * s); c.strokeStyle = H.T.ol; c.lineWidth = 2 * s; c.lineCap = "round"; c.stroke(); c.strokeStyle = K.drift; c.lineWidth = 0.9 * s; c.stroke();
    c.beginPath(); c.moveTo(-7 * s, -0.2 * s); c.lineTo(5 * s, 0.2 * s); c.strokeStyle = K.driftD; c.lineWidth = 0.4; c.stroke();
    c.restore();
  }
  function dunegrass(H, x, y, s) {   // 海濱沙草
    const c = H.c; c.lineCap = "round";
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.28, h = (6 + (i % 2) * 3) * s; c.beginPath(); c.moveTo(x + (i - 2) * 0.8, y); c.quadraticCurveTo(x + Math.cos(a) * h * 0.4, y + Math.sin(a) * h * 0.6, x + Math.cos(a) * h * 0.8 + (i - 2) * 0.8, y + Math.sin(a) * h); c.strokeStyle = H.T.ol; c.lineWidth = 1.7; c.stroke(); c.strokeStyle = i % 2 ? "#a4a87c" : "#7e8a66"; c.lineWidth = 0.8; c.stroke(); }
  }

  // ── 潮池（地面層）
  function tidePool(H, o) {
    const c = H.c, f = H.f, T = H.T, R = f.mulberry(Math.round(o.x * 13 + o.y));
    smooth(c, o.pts.map(([x, y]) => [o.x + (x - o.x) * 1.22, o.y + (y - o.y) * 1.3])); c.fillStyle = K.wet; c.fill();
    smooth(c, o.pts); f.paint(f.lg(0, o.y - o.ry, 0, o.y + o.ry, K.pool), T.ol, T.olw * 1.1);
    c.save(); smooth(c, o.pts); c.clip();
    f.ell(o.x + o.rx * 0.2, o.y + o.ry * 0.3, o.rx * 0.6, o.ry * 0.5); c.fillStyle = "rgba(10,30,70,.35)"; c.fill();
    for (let i = 0; i < Math.max(2, o.rx / 7); i++) { const x = o.x - o.rx * 0.6 + R() * o.rx * 1.2, y = o.y - o.ry * 0.5 + R() * o.ry; c.beginPath(); c.moveTo(x - 3, y); c.quadraticCurveTo(x, y - 1, x + 3, y); c.strokeStyle = "rgba(230,255,255,.6)"; c.lineWidth = 0.6; c.stroke(); }
    // 池底小珊瑚
    for (let i = 0; i < 2; i++) { const x = o.x - o.rx * 0.45 + i * o.rx * 0.8, y = o.y + o.ry * 0.25; c.globalAlpha = 0.75; coralBranch(H, x, y + 2, 0.55, i + 1); c.globalAlpha = 1; }
    c.restore();
    smooth(c, o.pts); c.strokeStyle = K.foam2; c.lineWidth = 0.8; c.stroke();
    // 池邊礁石
    const n = 3 + Math.round(o.rx / 9);
    for (let i = 0; i < n; i++) { const a = R() * PI2, x = o.x + Math.cos(a) * (o.rx + 1), y = o.y + Math.sin(a) * (o.ry + 1) + 1.5; if (H.P.distRoad(x, y) < 17 || H.P.slotNear(x, y, 16)) continue; boulder(H, x, y, 0.32 + R() * 0.18, R, R() < 0.4); }
    S.sparks.push([o.x - o.rx * 0.3, o.y - o.ry * 0.2], [o.x + o.rx * 0.35, o.y + o.ry * 0.1]);
    S.bubbles.push(o);
  }

  // ── 出怪口：礁岩海蝕洞（左右邊）／礁石拱門（頂端）
  function seaCave(H, e) {
    const c = H.c, f = H.f, T = H.T, R = f.mulberry(171 + Math.round(e.x * 3 + e.y));
    c.save();
    if (e.top) {
      c.translate(e.x, 0);
      // 礁石拱門：兩側岩柱＋頂端岩樑（路從拱下出來）
      for (const sd of [-1, 1]) {
        const pts = [[sd * 13, 26], [sd * 12, 8], [sd * 15, -4], [sd * 30, -4], [sd * 33, 10], [sd * 30, 24], [sd * 22, 30]];
        f.poly(pts); f.paint(f.lg(0, -4, 0, 30, [K.rockA[0], K.rockA[1], K.rockA[2]]));
        f.poly([[sd * 15, -4], [sd * 30, -4], [sd * 22, 8], [sd * 15, 6]]); f.paint("rgba(255,255,255,.18)", null);
        f.poly(pts); f.paint(null, T.ol, T.olw * 1.1);
      }
      c.beginPath(); c.moveTo(-16, 6); c.quadraticCurveTo(0, -6, 16, 6); c.lineTo(16, -4); c.lineTo(-16, -4); c.closePath(); f.paint(K.rockA[1], T.ol, T.olw);
      c.beginPath(); c.moveTo(-12, 7); c.quadraticCurveTo(0, -2, 12, 7); c.lineTo(12, 14); c.lineTo(-12, 14); c.closePath(); c.fillStyle = "rgba(4,4,20,.55)"; c.fill();
      f.glow(0, 6, 16, T.enemyGlow, 0.35);
      for (const [x, y] of [[-4, 6], [4, 9]]) { f.glow(x, y, 4, T.eyeGlow, 0.7); f.circ(x - 1.1, y, 0.75); f.paint(T.enemyEye, null); f.circ(x + 1.1, y, 0.75); f.paint(T.enemyEye, null); }
      coralBranch(H, -24, 6, 0.8, 0); coralBranch(H, 25, 8, 0.7, 2); shell(H, 20, 28, 0.8, true);
      c.restore(); return;
    }
    if (e.side === "R") { c.translate(300, 0); c.scale(-1, 1); }
    c.translate(0, e.y);
    // 礁岩：上下兩團（路從中間的洞口出來）
    const up = [[-6, -46], [30, -46], [40, -36], [38, -26], [30, -19], [22, -17], [12, -18], [-6, -18]];
    const dn = [[-6, 17], [14, 16], [24, 19], [30, 26], [26, 32], [10, 34], [-6, 34]];
    for (const pts of [up, dn]) { f.poly(pts); f.paint(f.lg(0, pts[0][1], 0, pts[pts.length - 1][1], [K.rockA[0], K.rockA[1], K.rockA[2]])); }
    f.poly([[2, -44], [26, -44], [34, -34], [18, -30], [4, -32]]); f.paint("rgba(255,255,255,.16)", null);
    for (const pts of [up, dn]) { f.poly(pts); f.paint(null, T.ol, T.olw * 1.1); }
    // 洞口（陰影＋水光）
    c.beginPath(); c.moveTo(-6, -18); c.lineTo(10, -18); c.quadraticCurveTo(20, -14, 18, 0); c.quadraticCurveTo(20, 13, 12, 16); c.lineTo(-6, 16); c.closePath();
    f.paint(f.rg(2, 0, 2, 22, ["#04041a", "#1a1640"]), T.ol, T.olw * 1.2);
    c.beginPath(); c.moveTo(10, -18); c.quadraticCurveTo(20, -14, 18, 0); c.strokeStyle = "#b8acec"; c.lineWidth = 1.4; c.stroke();
    f.glow(6, 0, 18, T.enemyGlow, 0.4);
    for (const [x, y] of [[4, -6], [9, 5]]) { f.glow(x, y, 4, T.eyeGlow, 0.7); f.circ(x - 1.1, y, 0.75); f.paint(T.enemyEye, null); f.circ(x + 1.1, y, 0.75); f.paint(T.enemyEye, null); }
    // 洞口海水
    f.ell(4, 14, 10, 2.6); f.paint("rgba(80,200,220,.55)", null); f.ell(6, 13.4, 5, 0.9); f.paint("rgba(230,255,255,.6)", null);
    // 岩上珊瑚、海草、貝殼
    coralBranch(H, 14, -44, 0.85, 0); coralBranch(H, 28, -40, 0.6, 2); fanCoral(H, 20, 30, 0.7, 1);
    for (let i = 0; i < 3; i++) { const x = 30 + i * 3, y = -20 + R() * 2; c.strokeStyle = K.kelp[1]; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - 4, x, y - 8); c.stroke(); c.strokeStyle = K.kelp[0]; c.lineWidth = 0.7; c.stroke(); }
    shell(H, 34, 30, 0.7, false);
    c.restore();
  }

  // ── 木棧道（路之後；靠水路段整段改木板）
  function boardwalks(H) {
    const c = H.c, f = H.f, T = H.T, P = H.P, seen = new Set(), segs = [];
    for (const rt of P.routes) for (const g of rt.seg) {
      const key = [g.x1, g.y1, g.x2, g.y2].map(Math.round).join(","); if (seen.has(key) || g.L < 40) continue; seen.add(key);
      if (g.y1 > S.castleY - 20 && g.y2 > S.castleY - 20) continue;
      let near = 1e9; for (let t = 0.2; t <= 0.8; t += 0.1) { const x = g.x1 + (g.x2 - g.x1) * t, y = g.y1 + (g.y2 - g.y1) * t; near = Math.min(near, S.distPool(x, y), S.seaX(y) < 300 ? Math.max(0, S.seaX(y) - x) : 1e9); }
      segs.push({ g, near });
    }
    segs.sort((a, b) => a.near - b.near);
    const touch = (a, b) => [[a.x1, a.y1], [a.x2, a.y2]].some(([x, y]) => [[b.x1, b.y1], [b.x2, b.y2]].some(([u, v]) => HY(x - u, y - v) < 2));
    const pick = []; for (const s of segs) if (s.near < 40 && pick.length < 2 && !pick.some(p => touch(p.g, s.g))) pick.push(s);   // 兩段棧道不相連（轉角不疊兩層木板） if (!pick.length && segs.length) pick.push(segs.slice().sort((a, b) => b.g.L - a.g.L)[0]);
    for (const { g } of pick) {
      const ux = (g.x2 - g.x1) / g.L, uy = (g.y2 - g.y1) / g.L, nx = -uy, ny = ux;
      const d0 = g.L * 0.18, d1 = g.L * 0.82, W = 12;
      const at = d => [g.x1 + ux * d, g.y1 + uy * d];
      const [ax, ay] = at(d0), [bx, by] = at(d1);
      // 底下的水影（棧道下的濕沙）
      f.poly([[ax + nx * (W + 3), ay + ny * (W + 3)], [bx + nx * (W + 3), by + ny * (W + 3)], [bx - nx * (W + 3), by - ny * (W + 3)], [ax - nx * (W + 3), ay - ny * (W + 3)]]); c.fillStyle = "rgba(40,30,80,.35)"; c.fill();
      // 木板（垂直於前進方向）
      let i = 0;
      for (let d = d0; d < d1 - 2.4; d += 3.3, i++) {
        const [x, y] = at(d), w = 2.9, ww = W + (i % 3 === 1 ? 0.6 : 0);
        f.poly([[x + nx * ww, y + ny * ww], [x + nx * ww + ux * w, y + ny * ww + uy * w], [x - nx * ww + ux * w, y - ny * ww + uy * w], [x - nx * ww, y - ny * ww]]);
        f.paint(K.plank[i % 3], K.plankLine, 0.55);
      }
      // 兩側橫樑＋木樁＋繩
      for (const sd of [-1, 1]) {
        c.beginPath(); c.moveTo(ax + nx * W * sd, ay + ny * W * sd); c.lineTo(bx + nx * W * sd, by + ny * W * sd); c.strokeStyle = T.ol; c.lineWidth = 2.4; c.stroke(); c.strokeStyle = K.post; c.lineWidth = 1.1; c.stroke();
        const posts = [];
        for (let d = d0; d <= d1 + 0.1; d += Math.max(18, (d1 - d0) / 4)) { const [x, y] = at(Math.min(d, d1)); posts.push([x + nx * (W + 1.6) * sd, y + ny * (W + 1.6) * sd]); }
        c.beginPath(); posts.forEach(([x, y], k) => { if (!k) c.moveTo(x, y - 3.4); else { const [px, py] = posts[k - 1]; c.quadraticCurveTo((px + x) / 2, (py + y) / 2 - 1.6, x, y - 3.4); } }); c.strokeStyle = K.drift; c.lineWidth = 0.7; c.stroke();
        for (const [x, y] of posts) { f.rr(x - 1.4, y - 4.4, 2.8, 5.2, 0.8); f.paint(K.post, T.ol, 0.6); f.ell(x, y - 4.4, 1.4, 0.6); f.paint(K.postTop, null); }
      }
    }
  }

  // ── 城堡：珊瑚石城牆＋紫頂圓塔（塔的位置讓開牆前塔位）
  function seaCastle(H, L) {
    if (!L || L.type !== "bottom") return false;
    const c = H.c, f = H.f, T = H.T, P = H.P;
    L.wallTop = 379; L.gateTop = 368;
    // 圓塔候選：城門兩側各找一個不擋塔位的 x
    const blocked = x => P.slots.some(([sx, sy]) => sy > 322 && Math.abs(sx - x) < 26);
    const pickX = (from, dir) => { for (let k = 0; k < 9; k++) { const x = from + dir * k * 8; if (x > 14 && x < 286 && !blocked(x)) return x; } return null; };
    const tw = [];
    const xl = pickX(L.gx - 34, -1), xr = pickX(L.gx + 34, 1);
    if (xl != null) tw.push({ x: xl, h: 34, r: 12, roof: 24 }); if (xr != null) tw.push({ x: xr, h: 34, r: 12, roof: 24 });
    L.towers = tw.length ? tw : [{ x: L.gx - 34, h: 12, r: 10, roof: 14 }];
    // 城牆上的空段（扣掉城門樓與圓塔）：血量牌放最右邊夠寬的一段、名牌放最左邊的一段
    const occ = [[L.gx - 22, L.gx + 22], ...L.towers.map(t => [t.x - t.r - 4, t.x + t.r + 4])].sort((a, b) => a[0] - b[0]);
    const free = []; let cur = 4; for (const [a, b] of occ) { if (a > cur) free.push([cur, a]); cur = Math.max(cur, b); } if (cur < 296) free.push([cur, 296]);
    const pq = free.filter(([a, b]) => b - a >= 84).pop();
    L.plaque = pq ? { x: pq[1] - 84 + 1, w: 82 } : { x: 109, w: 82, y: 352 };
    const nm = free.find(([a, b]) => b - a >= 48 && !(pq && a === pq[0] && b - a < 84 + 50));
    L.name = nm ? { x: nm[0] + 2, w: 44 } : null;
    let top = L.gateTop - 10; for (const t of L.towers) top = Math.min(top, 404 - t.h - 8 - t.roof - 14);
    L.bbox = { x0: -6, y0: top, x1: 306, y1: 402 };
    L.flags = L.towers.filter(t => t.h >= 18).map(t => ({ x: t.x, y: 404 - t.h - 8 - t.roof, h: 14 })); if (!L.flags.length) L.flags = [{ x: L.gx, y: L.gateTop - 5, h: 14 }];
    L.torches = [[L.gx - 14, 378], [L.gx + 14, 378]];
    const R = f.mulberry(505), cr = [];
    for (let i = 0; i < 7; i++) { let x; do { x = 6 + R() * 288; } while (Math.abs(x - L.gx) < 24 || L.towers.some(t => Math.abs(x - t.x) < t.r + 3) || (L.plaque && L.plaque.y == null && x > L.plaque.x - 4 && x < L.plaque.x + L.plaque.w + 4) || (L.name && x > L.name.x - 4 && x < L.name.x + L.name.w + 4)); const y = L.wallTop + 8 + R() * 6; const pts = [[x, y]]; let px = x, py = y; for (let k = 0; k < 3; k++) { px += (R() - .5) * 5; py += 2 + R() * 3; pts.push([px, py]); } cr.push(pts); }
    L.cracks = cr;
    f.drawCastle(L);
    // 牆面點綴：珊瑚、藤壺、海草
    const R2 = f.mulberry(77);
    for (let x = 10; x < 290; x += 20 + R2() * 14) {
      if (Math.abs(x - L.gx) < 26 || L.towers.some(t => Math.abs(x - t.x) < t.r + 4) || P.slotNear(x, 380, 16)) continue;
      const k = Math.floor(R2() * 4);
      if (k < 2) coralBranch(H, x, 400, 0.55 + R2() * 0.2, k); else { for (let i = 0; i < 3; i++) { f.circ(x + i * 2.2, 393 + (i % 2) * 2, 1); f.paint("#ece4ee", T.ol, 0.45); } }
    }
    return true;
  }

  ART.REGION_KITS_BY_THEME.coral = {
    replaceDecor: true,
    theme: THEME,

    // ── 地面之後、路之前：沙灘（重畫整片）、海、濕沙、潮池
    preRoad(H) {
      Object.assign(H.T, THEME);
      const c = H.c, f = H.f, R = H.R, P = H.P;
      planCoast(H);
      // 沙地底色＋明暗斑＋風紋
      c.fillStyle = f.lg(0, 0, 0, 400, K.sand); c.fillRect(0, 0, 300, 400);
      for (let i = 0; i < 30; i++) { const x = R() * 300, y = R() * 400, r = 16 + R() * 34; f.circ(x, y, r); c.fillStyle = f.rg(x, y, 0, r, [i % 2 ? K.sandHi : K.sandLo, "rgba(0,0,0,0)"]); c.fill(); }
      for (const e of S.ents) { f.circ(e.x, e.y, 110); c.fillStyle = f.rg(e.x, e.y, 0, 110, [H.T.wildTint, "rgba(30,20,80,0)"]); c.fill(); }
      { const [ex, ey] = P.end; f.circ(ex, ey, 130); c.fillStyle = f.rg(ex, ey, 0, 130, [H.T.homeTint, "rgba(255,200,150,0)"]); c.fill(); }
      c.lineCap = "round";
      for (let i = 0; i < 150; i++) {
        const x = R() * 300, y = R() * 400, w = 4 + R() * 7; if (P.distRoad(x, y) < 17 || S.inSea(x, y, -2)) continue;
        c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 1.6, x + w, y); c.strokeStyle = K.ripple; c.lineWidth = 0.7; c.stroke();
        c.beginPath(); c.moveTo(x - w * 0.8, y - 0.9); c.quadraticCurveTo(x, y - 2.4, x + w * 0.8, y - 0.9); c.strokeStyle = K.rippleHi; c.lineWidth = 0.5; c.stroke();
      }
      for (let i = 0; i < 90; i++) { const x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 16 || S.inSea(x, y, -2)) continue; f.circ(x, y, 0.5 + R() * 0.6); c.fillStyle = R() < 0.5 ? "rgba(255,240,220,.35)" : "rgba(40,20,60,.35)"; c.fill(); }
      // 海（右側）：濕沙帶 → 淺水 → 深海；浪花兩道
      const co = S.coast, seaPoly = (dx) => { c.beginPath(); c.moveTo(320, co[0][1]); for (const [x, y] of co) c.lineTo(Math.min(330, x + dx), y); c.lineTo(320, co[co.length - 1][1]); c.closePath(); };
      if (co.some(([x]) => x < 300)) {
        seaPoly(-7); c.fillStyle = K.wet; c.fill();
        seaPoly(0); c.fillStyle = f.lg(200, 0, 300, 0, [K.sea[0], K.sea[1], K.sea[2]]); c.fill();
        c.save(); seaPoly(0); c.clip();
        seaPoly(9); c.fillStyle = "rgba(10,20,60,.35)"; c.fill();
        c.globalAlpha = 0.7; seaPoly(0); c.strokeStyle = K.seaShallow; c.lineWidth = 18; c.stroke(); c.globalAlpha = 1;
        for (let i = 0; i < 26; i++) { const y = 10 + R() * 340, x = S.seaX(y) + 8 + R() * 30; if (x > 298) continue; c.beginPath(); c.moveTo(x - 4, y); c.quadraticCurveTo(x, y - 1.2, x + 4, y); c.strokeStyle = "rgba(200,240,255,.35)"; c.lineWidth = 0.6; c.stroke(); S.sparks.push([x, y]); }
        // 月光倒影（右上）
        for (let i = 0; i < 6; i++) { const y = 30 + i * 9, x = Math.max(S.seaX(y) + 12, 280) + (R() - 0.5) * 4; if (x > 300) continue; f.rr(x - 4 + i * 0.4, y, 8 - i * 0.8, 1.2, 0.6); c.fillStyle = K.seaGlint; c.fill(); }
        c.restore();
        c.lineJoin = "round";
        c.beginPath(); co.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = H.T.ol; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); co.forEach(([x, y], i) => { const xx = x + 1.6 + Math.sin(y * 0.4) * 0.8; i ? c.lineTo(xx, y) : c.moveTo(xx, y); }); c.strokeStyle = K.foam; c.lineWidth = 1.4; c.stroke();
        c.setLineDash([5, 4]); c.beginPath(); co.forEach(([x, y], i) => { const xx = x + 6 + Math.sin(y * 0.15) * 1.5; i ? c.lineTo(xx, y) : c.moveTo(xx, y); }); c.strokeStyle = K.foam2; c.lineWidth = 0.9; c.stroke(); c.setLineDash([]);
      }
      for (const o of S.pools) tidePool(H, o);
    },

    // ── 路之後：靠水路段改木棧道、路面薄沙
    postRoad(H) {
      const c = H.c, f = H.f, R = H.R, P = H.P;
      for (const rt of P.routes) for (let d = 10; d < rt.len; d += 26 + R() * 20) {
        const g = rt.seg.find(s => d <= s.s + s.L); if (!g) break;
        const t = (d - g.s) / g.L, x = g.x1 + (g.x2 - g.x1) * t, y = g.y1 + (g.y2 - g.y1) * t, nx = -(g.y2 - g.y1) / g.L, ny = (g.x2 - g.x1) / g.L, sd = R() < 0.5 ? -1 : 1;
        if (x < 0 || x > 300 || y > 396) continue;
        f.ell(x + nx * 9 * sd, y + ny * 9 * sd, 4 + R() * 3, 1.6 + R(), Math.atan2(g.y2 - g.y1, g.x2 - g.x1)); c.fillStyle = "rgba(170,150,150,.35)"; c.fill();
      }
      boardwalks(H);
    },

    entrance(H, e) {
      const info = S && S.ents.find(o => o.r === e.r || (Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 4));
      if (!info) return true;   // 分岔路共用的入口已經畫過
      if (info.drawn) return true;
      info.drawn = true; seaCave(H, info); return true;
    },

    // ── 裝飾（取代通用版）
    decor(H) {
      const f = H.f, P = H.P, R2 = f.mulberry(4242 + 5 * 31), items = [], placed = [];
      const free = (x, y, pad) => P.distRoad(x, y) >= 18 + (pad || 0) && !P.slotNear(x, y, 19 + (pad || 0)) && !P.inZone(x, y, 2) && !S.inEnt(x, y, 2) && S.distPool(x, y) > 5 && !S.inSea(x, y, 4);
      for (let gx = 4; gx < 300; gx += 10.5) for (let gy = 6; gy < 400; gy += 10.5) {
        const x = gx + (R2() - 0.5) * 7, y = gy + (R2() - 0.5) * 7, k = R2(), pick = R2();
        if (!free(x, y)) continue;
        const d = P.distRoad(x, y), wild = Math.max(0, 1 - Math.min(...S.ents.map(e => HY(x - e.x, y - e.y))) / 120), shore = S.seaX(y) < 300 ? S.seaX(y) - x : 999;
        let tall = k < 0.16 && d > 25 && placed.every(p => HY(p[0] - x, p[1] - y) > 15) && free(x, y - 14, -2);
        if (tall) placed.push([x, y]);
        if (tall) items.push({ y, f: () => (pick < 0.45 ? boulder(H, x, y, 0.75 + pick * 0.5, R2, pick < 0.25) : pick < 0.8 ? coralBranch(H, x, y, 1 + pick * 0.3, Math.floor(pick * 10)) : fanCoral(H, x, y, 1, Math.floor(pick * 10))) });
        else if (wild > 0.3 && k < 0.34) items.push({ y, f: () => pick < 0.5 ? boulder(H, x, y, 0.45 + pick * 0.4, R2, false) : urchin(H, x, y) });
        else if (shore < 30 && k < 0.36) items.push({ y, f: () => pick < 0.5 ? shell(H, x, y, 0.8, pick < 0.25) : starfish(H, x, y, 0.8, pick * 6) });
        else if (k < 0.15) items.push({ y, f: () => dunegrass(H, x, y, 0.75 + pick * 0.35) });
        else if (k < 0.29) items.push({ y, f: () => shell(H, x, y, 0.75 + pick * 0.3, pick < 0.4) });
        else if (k < 0.32) items.push({ y, f: () => starfish(H, x, y, 0.75 + pick * 0.3, pick * 6) });
        else if (k < 0.34 && d > 24) items.push({ y, f: () => driftwood(H, x, y, 0.8, pick - 0.5) });
        else if (k < 0.4) items.push({ y, f: () => coralBranch(H, x, y, 0.55 + pick * 0.25, Math.floor(pick * 10)) });
      }
      items.sort((a, b) => a.y - b.y).forEach(it => it.f());
      // 地名（入口旁；頂端入口放下方左右擇一）
      const names = { T: "北礁拱門", L: "礁岩洞", R: "沉船灣" }, k2 = ART.textK || 1;
      S.ents.forEach((e, i) => {
        const nm = names[e.side];
        const cand = e.top ? [[e.x + 46, 22], [e.x - 46, 22]] : [[e.side === "L" ? 44 : 256, e.y + 46], [e.side === "L" ? 44 : 256, e.y - 52]];
        for (const [x, y] of cand) if (y > 8 && y < 390 && x > 22 && x < 278 && P.distRoad(x, y) >= 14 && !P.slotNear(x, y, 18)) { f.label(x, y, nm, 6.4 * k2); break; }
      });
    },

    castle(H, L) { return seaCastle(H, L); },

    // ── 每幀：海面與潮池的星光閃爍、潮池氣泡、浮游微光（≤ 36 點）
    ambient(ctx, t, H) {
      if (!S) return;
      ctx.globalCompositeOperation = "lighter";
      const sp = glowSprite("rgba(160,230,255,A)");
      const n = Math.min(18, S.sparks.length);
      for (let i = 0; i < n; i++) { const s = Math.sin(t * 1.6 + i * 2.17); if (s < 0.55) continue; const [x, y] = S.sparks[i], a = (s - 0.55) / 0.45; if (sp) { ctx.globalAlpha = a * 0.8; ctx.drawImage(sp, x - 4, y - 4, 8, 8); } ctx.globalAlpha = a; ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2); }
      const pl = glowSprite("rgba(120,255,230,A)");
      for (let i = 0; i < 10; i++) { const x = (i * 71 + Math.sin(t * 0.3 + i) * 14 + 300) % 300, y = (i * 43 + 30 + Math.cos(t * 0.25 + i * 1.7) * 10) % 340, a = 0.25 + 0.25 * Math.sin(t * 1.4 + i); if (pl) { ctx.globalAlpha = Math.max(0.05, a); ctx.drawImage(pl, x - 3.5, y - 3.5, 7, 7); } }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      for (const o of S.bubbles.slice(0, 3)) for (let k = 0; k < 2; k++) { const ph = (t * 0.6 + k * 0.5 + o.x * 0.01) % 1, x = o.x - o.rx * 0.3 + k * o.rx * 0.5, y = o.y + o.ry * 0.2 - ph * o.ry * 0.8; ctx.globalAlpha = 0.7 * (1 - ph); ctx.strokeStyle = "#e8ffff"; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(x, y, 0.8 + ph * 0.6, 0, PI2); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  };
})();
