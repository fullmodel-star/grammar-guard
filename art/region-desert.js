// 區域套件：沙漠遺跡（第二大陸第 2 區，key＝desert）— 2026-12-08 第二大陸地景。介面同 art/CONTRACT.md「第二刀」與 art/art-map.js 的 ART.REGION_KITS。
// 先掛在 ART.REGION_KITS_BY_THEME.desert（整合時再接到區域編號），主題色盤在 ART.REGION_THEME_EXTRA.desert（整合時併進 REGION_THEME）。
// preRoad 會把色盤套到 H.T、整片地面重畫，所以畫面不依賴 art-map.js 先改好。
// 地貌故事：月夜沙丘；路是神殿石板道（接縫、半埋的沙）→ 沙地上有流沙坑（漩渦）、斷柱、倒柱、神殿石塊、太陽紋石碑、陶甕、乾草、紫灰岩；
// 出怪口＝半埋的神殿殘門（左右邊）／北方神殿門（頂端）；城堡＝中央砂岩神殿（階梯金字塔＋城門樓，城門朝下）。
// 全部自繪向量；裝飾避開路（≥18）、塔位、流沙、出怪口與城堡；夜晚星空色調跟第一大陸一致（描邊 T.ol、暗角）。
(function () {
  "use strict";
  const ART = window.ART = window.ART || {};
  ART.REGION_KITS_BY_THEME = ART.REGION_KITS_BY_THEME || {};
  ART.REGION_THEME_EXTRA = ART.REGION_THEME_EXTRA || {};
  const PI2 = Math.PI * 2, HY = Math.hypot;

  // ── 主題色盤（欄位同 art-map.js REGION_THEME；整合時直接併進去）
  const THEME = {
    grass: ["#c0925a", "#604450"], patchL: "rgba(255,220,160,.16)", patchD: "rgba(40,16,30,.26)", tuft: "#a48c58", tuft2: "#86704a",
    verge: "#a8905a", verge2: "#8e784a", roadFill: "#e2cc9c", roadEdge: "#3e2a1c", roadCenter: "rgba(255,244,214,.3)",
    pebble: "#c8ac78", pebble2: "#eedcb0", pebbleOl: "rgba(70,44,20,.5)",
    water: "#b8905a", waterDeep: "#6a4a30", waterLight: "rgba(255,230,180,.5)", lily: "#8a7a4a", lotus: "#e8c890", reed: "#8a7a4a", reedTop: "#a07a4a",
    wood: "#8a6a48", woodLight: "#ad8a5e", woodDark: "#4a3624", rope: "#cdb080",
    trunk: "#5a4030", leaf: [["#8a9a5a", "#4e5a34"]], pine: [["#7a8a52", "#3e4a2c"]], pineRatio: 0, fruit: null, berry: null, snowTip: null,
    rock: ["#a49ab4", "#6e6484", "#3e3654"], moss: "#8a9a5a",
    flowers: ["#ffd08a", "#e8a4c8"], flowerGlow: "rgba(255,210,140,A)", mushCap: "#c88a5a", mushGlow: "rgba(255,180,110,A)",
    cliff: ["#8a6c50", "#4a3428"], cliffRim: "#d8b888", caveMouth: ["#000000", "#1c1018"], mist: "rgba(255,210,150,.16)", mistDeep: "rgba(80,40,20,.5)",
    thorn: "#6a4a3a", darkTrunk: "#3a2a24", darkLeaf: ["#3a3424", "#2a2418"],
    wall: ["#ecd6a6", "#c8a672", "#8a6a44"], wallTopC: "#f4e4bc", stone: ["#ecd6a6", "#c8a672", "#8a6a44"], stoneTop: "#f6e8c4",
    roofC: ["#d8a85a", "#a87a3a", "#6a4a24"], castleBanner: "#8a2a3a", crest: "#2c4f86",
    wildTint: "rgba(40,16,60,.5)", homeTint: "rgba(255,210,140,.14)", nightLight: "rgba(200,190,255,.16)", vignette: "rgba(14,8,24,.55)",
    enemyGlow: "rgba(255,150,80,A)", particle: "desert", decor: "desert", cave: [], pond: "pond"
  };
  // 12-08 第 2 批整合：色盤整體壓暗，對齊第一大陸的夜色（地面、路、岩石、建物；花、旗幟、金色這類點綴色不壓）
  const DIM_SKIP = { flowers: 1, lotus: 1, berry: 1, castleBanner: 1, crest: 1, gold: 1, goldL: 1, coral: 1, star: 1 };
  const dimHex = (h, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
  const dimVal = (v, f) => typeof v === "string" ? (/^#[0-9a-fA-F]{6}$/.test(v) ? dimHex(v, f) : v) : Array.isArray(v) ? v.map(x => dimVal(x, f)) : v;
  const dimPal = (o, f) => { for (const k in o) if (!DIM_SKIP[k]) o[k] = dimVal(o[k], f); return o; };
  dimPal(THEME, 0.8);
  ART.REGION_THEME_EXTRA.desert = THEME;

  const K = {
    sand: ["#c0925a", "#94684a", "#604450"], sandHi: "rgba(255,226,170,.16)", sandLo: "rgba(40,16,36,.24)",
    duneLit: "rgba(255,222,160,.2)", duneShade: "rgba(50,24,44,.28)", ripple: "rgba(60,32,30,.24)", rippleHi: "rgba(255,232,180,.2)",
    pit: ["#6e4c34", "#8a6440", "#a8804e"], pitLine: "rgba(50,28,16,.55)", pitHi: "rgba(255,220,160,.35)", pitRim: "#c8a26a",
    sst: ["#ecd6a6", "#c8a672", "#8e6c44"], sstTop: "#f6e8c4", sstLine: "rgba(70,40,20,.45)", sstDark: "#5e4428",
    rockD: ["#a094b0", "#6c6282", "#3e3652"], shrub: ["#a49a5a", "#7c7444"], urn: ["#c8784a", "#8e4e30"], gold: "#E1B86A", goldL: "#F3D494",
    slabLine: "rgba(80,52,26,.42)", drift: "rgba(196,156,104,.72)", driftHi: "rgba(240,210,160,.5)",
    doorDark: ["#04030a", "#1e1220"], glowWarm: "rgba(255,190,110,A)"
  };
  dimPal(K, 0.8);


  const glowCache = {};
  function glowSprite(col) {
    if (glowCache[col]) return glowCache[col];
    if (typeof document === "undefined") return null;
    const k = document.createElement("canvas"); k.width = k.height = 48; const g = k.getContext("2d");
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, col.replace("A", 1)); gr.addColorStop(0.35, col.replace("A", 0.45)); gr.addColorStop(1, col.replace("A", 0));
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return (glowCache[col] = k);
  }

  let S = null;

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
  function entryInfo(P) {
    return P.entries.map(e => {
      const p0 = P.routes[e.r].path[0], p1 = P.routes[e.r].path[1];
      if (p0[1] < 0 && p0[0] >= 0 && p0[0] <= 300) { const x = p0[0] + (p1[0] - p0[0]) * (-p0[1]) / ((p1[1] - p0[1]) || 1); return { r: e.r, top: true, side: "T", x, y: 0, zone: { x0: x - 34, y0: -10, x1: x + 34, y1: 40 } }; }
      return { r: e.r, top: false, side: e.side, x: e.x, y: e.y, zone: e.side === "L" ? { x0: -10, y0: e.y - 44, x1: 50, y1: e.y + 26 } : { x0: 250, y0: e.y - 44, x1: 310, y1: e.y + 26 } };
    }).filter((e, i, a) => a.findIndex(o => Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 4) === i);
  }

  // ── 規劃：流沙坑
  function planDesert(H) {
    const P = H.P, R = H.R;
    const ents = entryInfo(P);
    const inEnt = (x, y, pad) => ents.some(e => x > e.zone.x0 - pad && x < e.zone.x1 + pad && y > e.zone.y0 - pad && y < e.zone.y1 + pad);
    const pits = [];
    const fits = (x, y, rx, ry) => {
      if (x - rx < 8 || x + rx > 292 || y - ry < 22 || y + ry > 392) return false;
      for (let i = 0; i < 14; i++) { const a = i * PI2 / 14, px = x + Math.cos(a) * (rx + 3), py = y + Math.sin(a) * (ry + 3); if (P.distRoad(px, py) < 22 || P.slotNear(px, py, 19) || inEnt(px, py, 4) || P.inZone(px, py, 4)) return false; }
      return !pits.some(o => HY(o.x - x, (o.y - y) * 1.5) < o.rx + rx + 24);
    };
    for (const o of P.ponds) if (fits(o.x, o.y, o.rx, o.ry)) pits.push({ x: o.x, y: o.y, rx: o.rx, ry: o.ry });
    for (const [rx, ry] of [[20, 10], [17, 8.5], [14, 7], [11, 5.5]]) {
      if (pits.length >= 3) break;
      const cand = [];
      for (let x = 20; x <= 280; x += 6) for (let y = 30; y <= 380; y += 6) if (fits(x, y, rx, ry)) cand.push({ x, y, s: P.distRoad(x, y) + R() * 10 });
      cand.sort((a, b) => b.s - a.s);
      for (const cd of cand) { if (pits.length >= 3) break; if (fits(cd.x, cd.y, rx, ry)) pits.push({ x: cd.x, y: cd.y, rx, ry }); }
    }
    pits.forEach(o => { o.pts = blob(o.x, o.y, o.rx, o.ry, R, 0.08, 18); });
    const distPit = (x, y) => { let d = 1e9; for (const o of pits) { const pe = HY((x - o.x) / o.rx, (y - o.y) / o.ry); d = Math.min(d, pe < 1 ? 0 : (pe - 1) * o.ry); } return d; };
    S = { ents, inEnt, pits, distPit, glints: [] };
    return S;
  }

  // ── 單件裝飾
  const sg = (f, x, r, a, b, d) => f.lg(x - r, 0, x + r, 0, [d, b, a]);   // 光從右上（同第一大陸）
  function column(H, x, y, s, h, broken) {   // 立柱（有凹槽，可斷頭）
    const c = H.c, f = H.f, T = H.T, r = 4.2 * s, ht = h * s;
    f.shadow(x + 3, y + 0.6, 8 * s, 2.6 * s);
    f.rr(x - r - 1.6 * s, y - 2.6 * s, (r + 1.6 * s) * 2, 3 * s, 0.6); f.paint(K.sst[1], T.ol, 0.7);   // 柱礎
    c.beginPath(); c.moveTo(x - r, y - 2.4 * s); c.lineTo(x - r, y - ht);
    if (broken) { c.lineTo(x - r * 0.4, y - ht - 2.2 * s); c.lineTo(x + r * 0.2, y - ht + 0.6 * s); c.lineTo(x + r * 0.7, y - ht - 1.4 * s); c.lineTo(x + r, y - ht + 1 * s); }
    else c.lineTo(x + r, y - ht);
    c.lineTo(x + r, y - 2.4 * s); c.closePath(); f.paint(sg(f, x, r, K.sst[0], K.sst[1], K.sst[2]), T.ol, T.olw * 0.9);
    c.strokeStyle = K.sstLine; c.lineWidth = 0.5; for (const k of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(x + r * k, y - 3 * s); c.lineTo(x + r * k, y - ht + (broken ? 2.4 * s : 1)); c.stroke(); }
    if (!broken) { f.rr(x - r - 1.4 * s, y - ht - 2.6 * s, (r + 1.4 * s) * 2, 2.8 * s, 0.6); f.paint(K.sstTop, T.ol, 0.7); }
    else { f.ell(x, y - ht - 0.2 * s, r * 0.85, 1.1 * s); f.paint(K.sstTop, null); }
  }
  function fallenColumn(H, x, y, s, flip) {
    const c = H.c, f = H.f, T = H.T;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    f.shadow(1, 1.4, 13 * s, 2.4 * s);
    f.rr(-12 * s, -6.4 * s, 20 * s, 7 * s, 1); f.paint(f.lg(0, -6.4 * s, 0, 0.6 * s, [K.sst[0], K.sst[1], K.sst[2]]), T.ol, T.olw * 0.9);
    c.strokeStyle = K.sstLine; c.lineWidth = 0.5; for (const k of [-4.4, -2.9, -1.4]) { c.beginPath(); c.moveTo(-11 * s, k * s); c.lineTo(7 * s, k * s); c.stroke(); }
    f.ell(8 * s, -2.9 * s, 2.2 * s, 3.5 * s); f.paint(K.sstTop, T.ol, 0.7); f.ell(8 * s, -2.9 * s, 1, 1.4 * s); f.paint("rgba(120,80,40,.3)", null);
    c.beginPath(); c.moveTo(-12 * s, -6.4 * s); c.lineTo(-13.4 * s, -4 * s); c.lineTo(-11.6 * s, -2.6 * s); c.lineTo(-13 * s, 0.6 * s); c.lineTo(-12 * s, 0.6 * s); c.closePath(); f.paint(K.sst[2], null);
    c.restore();
  }
  function block(H, x, y, s, rot) {   // 神殿石塊（立方）
    const c = H.c, f = H.f, T = H.T, w = 6 * s, h = 4.4 * s, d = 2.6 * s;
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    f.shadow(1.6, 0.6, w + 1, 2 * s);
    f.poly([[-w, 0], [-w, -h], [-w + d, -h - d], [w + d, -h - d], [w + d, -d], [w, 0]]); f.paint(K.sst[1]);
    f.poly([[-w, -h], [-w + d, -h - d], [w + d, -h - d], [w, -h]]); f.paint(K.sstTop, null);
    f.poly([[w, 0], [w, -h], [w + d, -h - d], [w + d, -d]]); f.paint(K.sst[2], null);
    f.poly([[-w, 0], [-w, -h], [-w + d, -h - d], [w + d, -h - d], [w + d, -d], [w, 0]]); f.paint(null, T.ol, 0.8);
    c.beginPath(); c.moveTo(-w + 1.5, -h * 0.5); c.lineTo(w - 2, -h * 0.55); c.strokeStyle = K.sstLine; c.lineWidth = 0.45; c.stroke();
    c.restore();
  }
  function sunStone(H, x, y, s) {    // 太陽紋石碑（斜靠）
    const c = H.c, f = H.f, T = H.T;
    f.shadow(x + 3, y + 0.5, 10 * s, 2.6 * s);
    f.poly([[x - 9 * s, y], [x - 7 * s, y - 13 * s], [x + 2 * s, y - 16 * s], [x + 9 * s, y - 9 * s], [x + 9.5 * s, y]]); f.paint(f.lg(x - 9 * s, 0, x + 9 * s, 0, [K.sst[0], K.sst[1]]), T.ol, T.olw * 0.9);
    const cx = x + 0.6 * s, cy = y - 7.8 * s;
    f.glow(cx, cy, 8 * s, K.glowWarm, 0.25);
    f.circ(cx, cy, 2.4 * s); f.paint(null, K.sst[2], 0.7);
    c.strokeStyle = K.sst[2]; c.lineWidth = 0.7; c.lineCap = "round";
    for (let i = 0; i < 8; i++) { const a = i * PI2 / 8; c.beginPath(); c.moveTo(cx + Math.cos(a) * 3.4 * s, cy + Math.sin(a) * 3.4 * s); c.lineTo(cx + Math.cos(a) * 5 * s, cy + Math.sin(a) * 5 * s); c.stroke(); }
    S.glints.push([cx, cy]);
  }
  function urn(H, x, y, s, broken) {
    const c = H.c, f = H.f, T = H.T;
    f.shadow(x + 1, y + 0.4, 4 * s, 1.4 * s);
    c.beginPath(); c.moveTo(x - 1.6 * s, y); c.bezierCurveTo(x - 4.6 * s, y - 2 * s, x - 4 * s, y - 6.4 * s, x - 1.6 * s, y - 7.2 * s); c.lineTo(x - 1.4 * s, y - 8.6 * s);
    if (broken) { c.lineTo(x - 0.2 * s, y - 7.6 * s); c.lineTo(x + 0.6 * s, y - 8.8 * s); } c.lineTo(x + 1.4 * s, y - 8.6 * s); c.lineTo(x + 1.6 * s, y - 7.2 * s);
    c.bezierCurveTo(x + 4 * s, y - 6.4 * s, x + 4.6 * s, y - 2 * s, x + 1.6 * s, y); c.closePath(); f.paint(sg(f, x, 4 * s, K.urn[0], K.urn[0], K.urn[1]), T.ol, 0.7);
    c.beginPath(); c.moveTo(x - 3.6 * s, y - 4.2 * s); c.lineTo(x + 3.6 * s, y - 4.2 * s); c.strokeStyle = "rgba(255,220,170,.6)"; c.lineWidth = 0.5; c.stroke();
  }
  function shrub(H, x, y, s) {   // 乾草叢
    const c = H.c; c.lineCap = "round";
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.34, h = (5 + (i % 3) * 2) * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * h * 0.5, y + Math.sin(a) * h * 0.55, x + Math.cos(a) * h, y + Math.sin(a) * h); c.strokeStyle = H.T.ol; c.lineWidth = 1.6; c.stroke(); c.strokeStyle = K.shrub[i % 2]; c.lineWidth = 0.8; c.stroke(); }
  }
  function rockD(H, x, y, s) {   // 紫灰岩（多面，風蝕）
    const f = H.f;
    f.shadow(x + 2, y + 0.8, 10 * s, 3 * s);
    const pts = [[x - 10 * s, y], [x - 8 * s, y - 7 * s], [x - 2 * s, y - 11 * s], [x + 5 * s, y - 9 * s], [x + 10 * s, y - 3 * s], [x + 9 * s, y + 1 * s]];
    f.poly(pts); f.paint(K.rockD[1]);
    f.poly([[x - 8 * s, y - 7 * s], [x - 2 * s, y - 11 * s], [x + 5 * s, y - 9 * s], [x + 0.5 * s, y - 5 * s]]); f.paint(K.rockD[0], null);
    f.poly([[x + 5 * s, y - 9 * s], [x + 10 * s, y - 3 * s], [x + 9 * s, y + 1 * s], [x + 1 * s, y - 2 * s], [x + 0.5 * s, y - 5 * s]]); f.paint(K.rockD[2], null);
    f.poly(pts); f.paint(null);
    f.ell(x - 4 * s, y + 0.2, 5 * s, 1.2 * s); f.paint("rgba(196,156,104,.8)", null);   // 腳邊積沙
  }

  // ── 流沙坑（地面層）
  function quicksand(H, o) {
    const c = H.c, f = H.f, T = H.T;
    smooth(c, o.pts.map(([x, y]) => [o.x + (x - o.x) * 1.28, o.y + (y - o.y) * 1.36])); c.fillStyle = "rgba(240,210,160,.22)"; c.fill();   // 外唇亮沙
    smooth(c, o.pts); f.paint(f.rg(o.x, o.y + o.ry * 0.15, 0, o.rx * 1.05, [K.pit[0], K.pit[1], K.pit[2]]), "rgba(60,34,20,.75)", 0.9);
    c.save(); smooth(c, o.pts); c.clip();
    c.lineCap = "round";
    for (let k = 0; k < 2; k++) {   // 漩渦（兩道，往中心收）
      c.beginPath();
      for (let i = 0; i <= 40; i++) { const t = i / 40, a = k * Math.PI + t * Math.PI * 1.5, r = (1 - t) * 0.8 + 0.12; const x = o.x + Math.cos(a) * o.rx * r, y = o.y + Math.sin(a) * o.ry * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = K.pitLine; c.lineWidth = 0.7; c.stroke();
      c.save(); c.translate(-0.5, -0.5); c.strokeStyle = K.pitHi; c.lineWidth = 0.45; c.stroke(); c.restore();
    }
    f.ell(o.x, o.y, o.rx * 0.18, o.ry * 0.18); f.paint("rgba(40,20,10,.6)", null);
    c.restore();
    c.beginPath(); c.ellipse(o.x, o.y - 0.4, o.rx * 0.98, o.ry * 0.95, 0, Math.PI * 1.05, Math.PI * 1.95); c.strokeStyle = K.pitRim; c.lineWidth = 1; c.stroke();
    S.glints.push([o.x, o.y]);
  }

  // ── 出怪口：半埋神殿殘門（左右）／北方神殿門（頂端）
  function ruinGate(H, e) {
    const c = H.c, f = H.f, T = H.T;
    c.save();
    if (e.top) {
      c.translate(e.x, 0);
      f.rr(-15, -4, 30, 16, 0); f.paint(f.rg(0, 8, 2, 20, K.doorDark), null);   // 門內黑暗
      f.glow(0, 8, 18, T.enemyGlow, 0.35);
      for (const [x, y] of [[-4, 6], [4, 9]]) { f.glow(x, y, 4, T.eyeGlow, 0.7); f.circ(x - 1.1, y, 0.75); f.paint(T.enemyEye, null); f.circ(x + 1.1, y, 0.75); f.paint(T.enemyEye, null); }
      for (const sd of [-1, 1]) { column(H, sd * 19, 26, 1.05, 26, false); }
      f.rr(-27, -6, 54, 9, 1); f.paint(f.lg(0, -6, 0, 3, [K.sstTop, K.sst[1]]), T.ol, T.olw);   // 門楣
      f.circ(0, -1.4, 3); f.paint(K.gold, T.ol, 0.6); c.strokeStyle = K.gold; c.lineWidth = 0.8; for (let i = 0; i < 6; i++) { const a = Math.PI + i * Math.PI / 5; c.beginPath(); c.moveTo(Math.cos(a) * 4, -1.4 + Math.sin(a) * 4 * 0.7); c.lineTo(Math.cos(a) * 6.4, -1.4 + Math.sin(a) * 6.4 * 0.7); c.stroke(); }
      for (const [x, y] of [[-30, 22], [31, 18]]) { f.ell(x, y, 7, 2.6); f.paint(K.drift, null); }
      block(H, -36, 30, 0.7, 0.2);
      c.restore(); return;
    }
    if (e.side === "R") { c.translate(300, 0); c.scale(-1, 1); }
    c.translate(0, e.y);
    // 門洞（往右開），上下兩段砂岩牆＋斷柱
    f.rr(-6, -16, 22, 32, 0); f.paint(f.rg(2, 0, 2, 22, K.doorDark), null);
    f.glow(6, 0, 18, T.enemyGlow, 0.38);
    for (const [x, y] of [[4, -6], [9, 5]]) { f.glow(x, y, 4, T.eyeGlow, 0.7); f.circ(x - 1.1, y, 0.75); f.paint(T.enemyEye, null); f.circ(x + 1.1, y, 0.75); f.paint(T.enemyEye, null); }
    const wall = (y0, y1) => {
      f.rr(-6, y0, 26, y1 - y0, 0); f.paint(f.lg(0, y0, 0, y1, [K.sst[0], K.sst[1], K.sst[2]]), T.ol, T.olw);
      c.strokeStyle = K.sstLine; c.lineWidth = 0.5; for (let y = y0 + 6, r = 0; y < y1 - 1; y += 6, r++) { c.beginPath(); c.moveTo(-6, y); c.lineTo(20, y); c.stroke(); for (let x = (r % 2 ? 2 : 7); x < 20; x += 9) { c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y); c.stroke(); } }
    };
    wall(-44, -16); wall(16, 34);
    column(H, 21, -16, 0.95, 24, true);   // 門柱（斷）
    column(H, 21, 36, 0.95, 18, true);
    f.rr(-6, -20, 30, 5, 0.8); f.paint(K.sstTop, T.ol, 0.8);   // 門楣
    f.circ(10, -17.6, 2.2); f.paint(K.gold, T.ol, 0.5);
    for (const [x, y, rx] of [[26, -10, 6], [22, 14, 7], [8, 38, 10]]) { f.ell(x, y, rx, 2.2); f.paint(K.drift, null); }
    block(H, 32, -30, 0.7, -0.15);
    c.restore();
  }

  // ── 路之後：石板接縫、裂紋、邊緣積沙
  function slabs(H) {
    const c = H.c, f = H.f, R = H.R, P = H.P, seen = new Set();
    c.lineCap = "butt";
    for (const rt of P.routes) for (const g of rt.seg) {
      const key = [g.x1, g.y1, g.x2, g.y2].map(Math.round).join(","); if (seen.has(key)) continue; seen.add(key);
      const ux = (g.x2 - g.x1) / (g.L || 1), uy = (g.y2 - g.y1) / (g.L || 1), nx = -uy, ny = ux;
      for (let d = 4, i = 0; d < g.L - 3; d += 8.5, i++) {   // 橫向接縫（交錯半塊）
        const x = g.x1 + ux * d, y = g.y1 + uy * d; if (x < -4 || x > 304 || y > 404) continue;
        const half = i % 2 ? [-11, 0] : [0, 11];
        c.beginPath(); c.moveTo(x - nx * 11, y - ny * 11); c.lineTo(x + nx * 11, y + ny * 11); c.strokeStyle = K.slabLine; c.lineWidth = 0.55; c.stroke();
        const xm = x + ux * 4.2, ym = y + uy * 4.2; c.beginPath(); c.moveTo(xm + nx * half[0], ym + ny * half[0]); c.lineTo(xm + nx * half[1], ym + ny * half[1]); c.strokeStyle = "rgba(80,52,26,.25)"; c.lineWidth = 0.45; c.stroke();
        if (R() < 0.07) { const ox = (R() - 0.5) * 14; c.beginPath(); c.moveTo(x + ux * 1 + nx * ox, y + uy * 1 + ny * ox); c.lineTo(x + ux * 4 + nx * (ox + 2), y + uy * 4 + ny * (ox + 2)); c.lineTo(x + ux * 7 + nx * (ox + 1), y + uy * 7 + ny * (ox + 1)); c.strokeStyle = "rgba(60,36,18,.55)"; c.lineWidth = 0.5; c.stroke(); }
      }
      c.beginPath(); c.moveTo(g.x1, g.y1); c.lineTo(g.x2, g.y2); c.strokeStyle = "rgba(80,52,26,.18)"; c.lineWidth = 0.5; c.stroke();   // 縱向中縫
      for (let d = R() * 20; d < g.L; d += 24 + R() * 26) {   // 路緣積沙（半埋）
        const x = g.x1 + ux * d, y = g.y1 + uy * d, sd = R() < 0.5 ? -1 : 1; if (x < 0 || x > 300 || y > 398) continue;
        const px = x + nx * 9.5 * sd, py = y + ny * 9.5 * sd, a = Math.atan2(uy, ux);
        f.ell(px, py, 5 + R() * 5, 2 + R() * 1.2, a); c.fillStyle = K.drift; c.fill();
        f.ell(px - nx * sd * 0.6, py - ny * sd * 0.6 - 0.4, 3 + R() * 2, 0.8, a); c.fillStyle = K.driftHi; c.fill();
      }
    }
  }

  // ── 城堡：中央砂岩神殿（keep 版面：城門朝下，旗子在頂端）
  function temple(H, L) {
    if (!L || L.type !== "keep") return false;
    const c = H.c, f = H.f, T = H.T, { poly, rr, ell, paint, lg, glow } = f;
    const gx = L.gx, fr = L.front, gt = L.gateTop, tip = L.flags && L.flags[0] ? L.flags[0].y : fr - 70, ol = T.ol, olw = T.olw;
    const lines = (x0, x1, y0, y1, step) => { c.strokeStyle = K.sstLine; c.lineWidth = 0.5; for (let r = 0, y = y0 + (step || 5.5); y < y1 - 0.5; r++, y += step || 5.5) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); for (let x = x0 + (r % 2 ? 3.5 : 7.5); x < x1 - 1; x += 8) { c.beginPath(); c.moveTo(x, y - (step || 5.5)); c.lineTo(x, y); c.stroke(); } } };
    f.shadow(gx + 4, fr + 2, 31, 6, 0.4);
    // 1) 階梯金字塔（三層）＋頂端小祠
    L.wingW = 12;   // 神殿總寬收在 gx±28，讓兩側路邊塔位（x＝gx±39）不被蓋到
    const tiers = [[26, fr - 30, 12], [20, fr - 42, 11], [14, fr - 53, 10]];
    glow(gx, tip + 18, 24, K.glowWarm, 0.25);
    for (const [hw, yb, h] of tiers) {
      rr(gx - hw, yb - h, hw * 2, h, 0); paint(lg(gx - hw, 0, gx + hw, 0, [K.sst[2], K.sst[1], K.sst[0]]), ol, olw);
      rr(gx - hw - 1, yb - h - 1.6, hw * 2 + 2, 2.4, 0); paint(K.sstTop, ol, 0.6);
      lines(gx - hw, gx + hw, yb - h, yb, 5.5);
    }
    const sy = fr - 53 - 10;   // 小祠底
    rr(gx - 7, sy - 9, 14, 9, 0); paint(lg(gx - 7, 0, gx + 7, 0, [K.sst[2], K.sst[0]]), ol, olw);
    c.beginPath(); c.moveTo(gx - 8.5, sy - 9); c.lineTo(gx, sy - 17); c.lineTo(gx + 8.5, sy - 9); c.closePath(); paint(lg(gx - 8, 0, gx + 8, 0, [T.roofC[2], T.roofC[1], T.roofC[0]]), ol, olw);
    rr(gx - 1.8, sy - 7.5, 3.6, 6, 1.6); paint("#2a1808", null); glow(gx, sy - 4.5, 7, K.glowWarm, 0.7);
    // 2) 左右方尖碑
    for (const sd of [-1, 1]) {
      const x = gx + sd * 23, yb = fr - 6, h = 34;
      poly([[x - 3.6, yb], [x - 2.6, yb - h], [x, yb - h - 5], [x + 2.6, yb - h], [x + 3.6, yb]]); paint(lg(x - 4, 0, x + 4, 0, [K.sst[2], K.sst[1], K.sst[0]]), ol, olw);
      poly([[x - 2.6, yb - h], [x, yb - h - 5], [x + 2.6, yb - h]]); paint(K.gold, ol, 0.6);
      for (let k = 0; k < 3; k++) { rr(x - 1, yb - h + 6 + k * 8, 2, 3, 0.5); paint("rgba(80,48,20,.55)", null); }
    }
    // 3) 兩翼矮牆（柱廊浮雕）
    for (const sd of [-1, 1]) {
      const x0 = sd < 0 ? gx - 14 - L.wingW : gx + 14, x1 = x0 + L.wingW;
      rr(x0, L.wingTop, L.wingW, fr - L.wingTop, 0); paint(lg(0, L.wingTop, 0, fr, [K.sst[0], K.sst[1]]), ol, olw);
      rr(x0 - 1, L.wingTop - 3, L.wingW + 2, 4, 0); paint(K.sstTop, ol, 0.6);
      for (let x = x0 + 3; x < x1 - 1; x += 4.5) { rr(x - 0.9, L.wingTop + 3, 1.8, fr - L.wingTop - 5, 0.6); paint("rgba(110,74,40,.35)", null); }
    }
    // 4) 城門樓＋拱門＋書徽
    rr(gx - 14, gt, 28, fr - gt, 0); paint(lg(0, gt, 0, fr, [K.sst[0], K.sst[1]]), ol, olw);
    rr(gx - 16, gt - 4, 32, 5, 0); paint(K.sstTop, ol, 0.7);
    for (let x = gx - 15; x < gx + 14; x += 6.5) { poly([[x, gt - 4], [x + 2.5, gt - 8], [x + 5, gt - 4]]); paint(K.sst[1], ol, 0.5); }
    lines(gx - 14, gx + 14, gt + 1, fr, 6);
    f.gateArch(gx - 8.5, gx + 8.5, gt + 14, fr);
    f.crestBook(gx, gt + 7.5, 4.2);
    // 5) 台階（城門前，讓路）
    for (let i = 0; i < 2; i++) { rr(gx - 28 + i * 3, fr - 1 + i * 2.6, 16 - i * 3, 3, 0); paint(i ? K.sst[1] : K.sstTop, ol, 0.5); rr(gx + 12, fr - 1 + i * 2.6, 16 - i * 3, 3, 0); paint(i ? K.sst[1] : K.sstTop, ol, 0.5); }
    // 6) 裂痕重排到兩翼與城門樓
    const R = f.mulberry(919), cr = [];
    for (let i = 0; i < 7; i++) {
      const k = i % 3; let x, y;
      if (k === 2) { x = gx + (R() < 0.5 ? -1 : 1) * (10 + R() * 2); y = gt + 2 + R() * 4; } else { x = gx + (k ? 1 : -1) * (16 + R() * 8); y = L.wingTop + 3 + R() * 6; }
      const pts = [[x, y]]; let px = x, py = y; for (let s = 0; s < 3; s++) { px += (R() - 0.5) * 4; py += 2.4 + R() * 1.6; pts.push([px, py]); }
      cr.push(pts);
    }
    L.cracks = cr;
    S.glints.push([gx, sy - 4.5], [gx - 23, fr - 42], [gx + 23, fr - 42]);
    return true;
  }

  ART.REGION_KITS_BY_THEME.desert = {
    replaceDecor: true,
    theme: THEME,

    preRoad(H) {
      Object.assign(H.T, THEME);
      const c = H.c, f = H.f, R = H.R, P = H.P;
      planDesert(H);
      c.fillStyle = f.lg(0, 0, 0, 400, K.sand); c.fillRect(0, 0, 300, 400);
      for (let i = 0; i < 26; i++) { const x = R() * 300, y = R() * 400, r = 18 + R() * 34; f.circ(x, y, r); c.fillStyle = f.rg(x, y, 0, r, [i % 2 ? K.sandHi : K.sandLo, "rgba(0,0,0,0)"]); c.fill(); }
      // 沙丘：亮面＋背光彎月陰影（光從右上）
      for (let i = 0; i < 11; i++) {
        const x = R() * 320 - 10, y = R() * 420 - 10, rx = 34 + R() * 40, ry = rx * (0.32 + R() * 0.12);
        f.ell(x, y, rx, ry, -0.15); c.fillStyle = f.rg(x + rx * 0.25, y - ry * 0.3, 0, rx, [K.duneLit, "rgba(255,222,160,0)"]); c.fill();
        c.beginPath(); c.ellipse(x, y, rx, ry, -0.15, Math.PI * 0.05, Math.PI * 0.95); c.ellipse(x - rx * 0.06, y - ry * 0.25, rx * 0.92, ry * 0.85, -0.15, Math.PI * 0.95, Math.PI * 0.05, true); c.closePath(); c.fillStyle = K.duneShade; c.fill();
      }
      for (const e of S.ents) { f.circ(e.x, e.y, 110); c.fillStyle = f.rg(e.x, e.y, 0, 110, [H.T.wildTint, "rgba(40,16,60,0)"]); c.fill(); }
      { const [ex, ey] = P.end; f.circ(ex, ey, 120); c.fillStyle = f.rg(ex, ey, 0, 120, [H.T.homeTint, "rgba(255,210,140,0)"]); c.fill(); }
      // 風紋（一簇一簇的平行波線）
      c.lineCap = "round";
      for (let k = 0; k < 34; k++) {
        const x0 = R() * 300, y0 = R() * 400; if (P.distRoad(x0, y0) < 22) continue;
        for (let j = 0; j < 3; j++) {
          const y = y0 + j * 3.2, w = 9 + R() * 6; if (P.distRoad(x0, y) < 17) continue;
          c.beginPath(); c.moveTo(x0 - w, y); c.bezierCurveTo(x0 - w * 0.4, y - 2, x0 + w * 0.2, y + 1.2, x0 + w, y - 0.6); c.strokeStyle = K.ripple; c.lineWidth = 0.7; c.stroke();
          c.save(); c.translate(0, -0.8); c.strokeStyle = K.rippleHi; c.lineWidth = 0.45; c.stroke(); c.restore();
        }
      }
      for (let i = 0; i < 80; i++) { const x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 16) continue; f.circ(x, y, 0.5 + R() * 0.6); c.fillStyle = R() < 0.5 ? "rgba(255,236,200,.35)" : "rgba(50,24,30,.35)"; c.fill(); }
      for (const o of S.pits) quicksand(H, o);
      c.fillStyle = "rgba(50,40,110,.1)"; c.fillRect(0, 0, 300, 400);   // 月光冷色（夜晚色調，跟第一大陸一致）
    },

    postRoad(H) { slabs(H); },

    entrance(H, e) {
      const info = S && S.ents.find(o => o.r === e.r || (Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 4));
      if (!info || info.drawn) return true;
      info.drawn = true; ruinGate(H, info); return true;
    },

    decor(H) {
      const f = H.f, P = H.P, R2 = f.mulberry(4242 + 6 * 31), items = [], placed = [];
      let steles = 0, fallen = 0;
      const free = (x, y, pad) => P.distRoad(x, y) >= 18 + (pad || 0) && !P.slotNear(x, y, 19 + (pad || 0)) && !P.inZone(x, y, 3) && !S.inEnt(x, y, 2) && S.distPit(x, y) > 6;
      for (let gx = 4; gx < 300; gx += 10.5) for (let gy = 6; gy < 400; gy += 10.5) {
        const x = gx + (R2() - 0.5) * 7, y = gy + (R2() - 0.5) * 7, k = R2(), pick = R2();
        if (!free(x, y)) continue;
        const d = P.distRoad(x, y), wild = Math.max(0, 1 - Math.min(...S.ents.map(e => HY(x - e.x, y - e.y))) / 120);
        let tall = k < 0.13 && d > 25 && placed.every(p => HY(p[0] - x, p[1] - y) > 18) && free(x, y - 20, -2) && y > 30;
        if (tall) placed.push([x, y]);
        if (tall) items.push({ y, f: () => pick < 0.3 ? rockD(H, x, y, 0.8 + pick) : pick < 0.62 ? column(H, x, y, 1, 18 + pick * 14, pick > 0.42) : (steles < 2 && pick < 0.8) ? (steles++, sunStone(H, x, y, 1)) : column(H, x, y, 1, 10, true) });
        else if (k < 0.2 && fallen < 3 && d > 26 && free(x - 13, y, -4) && free(x + 9, y, -4)) { fallen++; items.push({ y, f: () => fallenColumn(H, x, y, 0.85, pick < 0.5) }); }
        else if (wild > 0.3 && k < 0.33) items.push({ y, f: () => pick < 0.6 ? rockD(H, x, y, 0.45 + pick * 0.4) : block(H, x, y, 0.75, pick - 0.5) });
        else if (k < 0.24) items.push({ y, f: () => shrub(H, x, y, 0.8 + pick * 0.4) });
        else if (k < 0.262) items.push({ y, f: () => block(H, x, y, 0.6 + pick * 0.3, (pick - 0.5) * 0.6) });
        else if (k < 0.275) items.push({ y, f: () => urn(H, x, y, 0.9, pick < 0.4) });
        else if (k < 0.3) items.push({ y, f: () => rockD(H, x, y, 0.4 + pick * 0.25) });
      }
      items.sort((a, b) => a.y - b.y).forEach(it => it.f());
      const names = { T: "北方神殿門", L: "沙丘殘門", R: "風蝕峽" }, k2 = ART.textK || 1;
      S.ents.forEach((e, i) => {
        const nm = names[e.side];
        const cand = e.top ? [[e.x + 50, 26], [e.x - 50, 26]] : [[e.side === "L" ? 46 : 254, e.y + 46], [e.side === "L" ? 46 : 254, e.y - 54]];
        for (const [x, y] of cand) if (y > 8 && y < 390 && x > 24 && x < 276 && P.distRoad(x, y) >= 14 && !P.slotNear(x, y, 18)) { f.label(x, y, nm, 6.4 * k2); break; }
      });
    },

    castle(H, L) { return temple(H, L); },

    // ── 每幀：飄沙（右往左的細沙粒）、石碑與流沙的微光（≤ 32 點）
    ambient(ctx, t, H) {
      if (!S) return;
      ctx.fillStyle = "rgba(255,226,170,.55)";
      for (let i = 0; i < 22; i++) { const sp = 18 + (i % 5) * 6, x = 310 - ((t * sp + i * 53) % 330), y = (i * 37 + Math.sin(t * 0.8 + i) * 6) % 390 + 5; ctx.globalAlpha = 0.25 + (i % 3) * 0.15; ctx.fillRect(x, y, 2.2, 0.6); }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "lighter";
      const g = glowSprite(K.glowWarm), n = Math.min(10, S.glints.length);
      for (let i = 0; i < n; i++) { const [x, y] = S.glints[i], a = 0.18 + 0.16 * Math.sin(t * 1.3 + i * 1.9); if (g) { ctx.globalAlpha = Math.max(0.04, a); ctx.drawImage(g, x - 7, y - 7, 14, 14); } }
      ctx.globalAlpha = 1;
    }
  };
})();
