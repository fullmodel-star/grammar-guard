// 區域套件：天空浮島（第二大陸，主題鍵 sky）— 2026-12-08。介面同 art/CONTRACT.md「第二刀」的 ART.REGION_KITS，
// 但先掛在 ART.REGION_KITS_BY_THEME.sky（整合時再接到區域編號，見 _research/c2_maps 回報的整合清單）。
// 地貌故事：夜晚雲海上的一串浮空小島，路沿著島走、島和島之間用藤蔓吊橋相連；島緣有瀑布落進雲裡；
// 怪物從邊緣的「雲渦石門」飛進來（每個入口一座）；越靠近城堡越有燈火。全部自繪向量，不用外部圖檔。
// 色調跟第一大陸一樣是星夜奇幻（墨藍描邊、暗角、暖色燈火），不是概念圖的白天藍天。
// 配色：ART.REGION_THEME_EXTRA.sky（整合時併進 art-map.js 的 REGION_THEME；沒併時本套件在 preRoad 自己蓋上去）。
(function () {
  "use strict";
  const ART = window.ART = window.ART || {};
  ART.REGION_KITS_BY_THEME = ART.REGION_KITS_BY_THEME || {};
  ART.REGION_THEME_EXTRA = ART.REGION_THEME_EXTRA || {};
  const PI2 = Math.PI * 2, HY = Math.hypot;

  // ── 主題色盤（覆蓋 art-map.js 的 BASE；欄位意義同 REGION_THEME）
  const EXTRA = ART.REGION_THEME_EXTRA.sky = {
    grass: ["#3d6a5e", "#244339"], patchL: "rgba(150,210,170,.20)", patchD: "rgba(6,16,30,.30)", tuft: "#6aa08a", tuft2: "#4c7e6c",
    verge: "#5a9478", verge2: "#447a62", roadFill: "#cbbf9e", roadEdge: "#2c2620", roadCenter: "rgba(244,236,208,.32)",
    pebble: "#a99c7c", pebble2: "#d8ccaa", pebbleOl: "rgba(46,36,22,.55)",
    water: "#86cdf0", waterDeep: "#2c5e92", waterLight: "rgba(232,248,255,.85)",
    trunk: "#4c3830", leaf: [["#6cae8c", "#36685a"], ["#e6a8c8", "#90567c"], ["#e8c870", "#98763a"]], pine: [["#5ea894", "#285a50"], ["#6cb49e", "#306456"]], pineRatio: .2,
    fruit: null, berry: "#bfe0ff",
    rock: ["#b6b8d2", "#767c9a", "#444a66"], moss: "#6a9c7e",
    flowers: ["#bfe6ff", "#ffd2ea", "#fff0b0", "#d6c4ff"], flowerGlow: "rgba(190,225,255,A)",
    cliff: ["#6c6a90", "#2c2a48"], cliffRim: "#aeaad2", caveMouth: ["#05040e", "#1e1a3a"],
    mist: "rgba(190,200,255,.22)", thorn: "#4a3a6a", darkTrunk: "#2a2436", darkLeaf: ["#22304a", "#18223a"],
    wildTint: "rgba(50,24,96,.30)", homeTint: "rgba(255,210,140,.14)", nightLight: "rgba(205,215,255,.16)", vignette: "rgba(6,8,28,.52)",
    enemyGlow: "rgba(180,120,255,A)",
    particle: "sky", decor: "sky", cave: [], pond: "pond"
  };
  // 本套件自己的顏色
  const K = {
    sky: ["#070b1e", "#111a3c", "#1c2654", "#26305e"],
    cloud: ["#2c3566", "#3c4a82", "#5a6aa6", "#8e9ad0"], cloudRim: "rgba(200,212,255,.55)",
    cliffFace: ["#5e5c84", "#3a3860", "#24223e"], cliffLine: "rgba(10,10,30,.45)", spike: ["#4c4a72", "#2e2c4c", "#1c1a32"],
    vine: "#3f7a5a", vineL: "#6cae7e", leaf: "#58a070", plank: ["#a8845c", "#8a6a48", "#6c5038"], plankTop: "rgba(255,236,200,.28)", rope: "#c8b080", post: "#5a4230",
    rune: "#9ad8ff", runeGlow: "rgba(140,200,255,A)", portal: ["rgba(190,140,255,A)", "rgba(110,80,220,A)"], stone: ["#9ea2c2", "#6a6e90", "#3e4262"],
    lampCore: "#fff2c0", lampGlow: "rgba(255,210,130,A)", moon: "#f4efd8", moonGlow: "rgba(230,230,255,A)", star: "rgba(235,240,255,A)",
    fall: ["rgba(200,236,255,.95)", "rgba(130,196,240,.85)", "rgba(90,150,220,.0)"], mist: "rgba(220,236,255,A)"
  };
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ── 發光小圖（ambient 每幀用）
  const glowCache = {};
  function glowSprite(col) {
    if (glowCache[col]) return glowCache[col];
    if (typeof document === "undefined") return null;
    const k = document.createElement("canvas"); k.width = k.height = 48; const g = k.getContext("2d");
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, col.replace("A", 1)); gr.addColorStop(0.35, col.replace("A", 0.45)); gr.addColorStop(1, col.replace("A", 0));
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return (glowCache[col] = k);
  }
  const mk = (w, h) => { const k = document.createElement("canvas"); k.width = w; k.height = h; return k; };
  const segD = (g, x, y) => { const dx = g.x2 - g.x1, dy = g.y2 - g.y1, t = g.L ? Math.max(0, Math.min(1, ((x - g.x1) * dx + (y - g.y1) * dy) / (g.L * g.L))) : 0; return HY(x - g.x1 - dx * t, y - g.y1 - dy * t); };

  let S = null;   // 這次建圖的資料（ambient 用）

  // ═════ 規劃：島的形狀（遮罩）＋吊橋缺口
  function planSky(H) {
    const P = H.P, R = mul(4801 + (H.m.id || "").length * 7), L = P.castle;
    const segs = []; P.routes.forEach((rt, r) => rt.seg.forEach(g => segs.push(Object.assign({ r }, g))));
    const corners = []; P.routes.forEach(rt => rt.path.forEach(p => corners.push(p)));
    // 吊橋缺口：直路中段、兩側沒有塔位、離轉角夠遠
    const cand = [];
    segs.forEach(g => {
      if (g.L < 64) return;
      const ux = (g.x2 - g.x1) / g.L, uy = (g.y2 - g.y1) / g.L;
      for (const f of g.L > 150 ? [0.32, 0.5, 0.68] : [0.5]) {
        const x = g.x1 + (g.x2 - g.x1) * f, y = g.y1 + (g.y2 - g.y1) * f;
        if (x < 22 || x > 278 || y < 26 || y > Math.min(326, L.bbox.y0 - 18)) continue;
        if (P.slots.some(([sx, sy]) => HY(sx - x, sy - y) < 33)) continue;
        if (corners.some(([cx, cy]) => HY(cx - x, cy - y) < 30)) continue;
        // 兩側多遠以內只有這條路（缺口切到別條路就縮短）
        const reach = sgn => { for (let t = 14; t <= 50; t += 3) { const px = x - uy * t * sgn, py = y + ux * t * sgn; if (segs.some(h => h !== g && !(h.x1 === g.x1 && h.y1 === g.y1 && h.x2 === g.x2 && h.y2 === g.y2) && segD(h, px, py) < 30)) return t - 3; } return 50; };
        const a = reach(1), b = reach(-1);
        if (a < 26 || b < 26) continue;
        cand.push({ x, y, ux, uy, a, b, vert: Math.abs(uy) > 0.7, s: Math.min(a, b) + R() * 6 });
      }
    });
    cand.sort((p, q) => q.s - p.s);
    const gaps = [];
    for (const cd of cand) { if (gaps.length >= 4) break; if (gaps.every(o => HY(o.x - cd.x, o.y - cd.y) > 95)) gaps.push(cd); }
    return { R, segs, gaps };
  }

  function buildMask(H, W, Hh) {
    const P = H.P, L = P.castle, R = S.R, k = W / 300;
    const mask = mk(W, Hh), g = mask.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = "#fff";
    const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.5, r), 0, PI2); g.fill(); };
    // 路兩側的地
    for (const rt of P.routes) for (let d = 0; d <= rt.len; d += 5) {
      const p = posDir(rt, d); dot(p.x, p.y, 27 + Math.sin(d * 0.07 + rt.len) * 2.5 + R() * 1.5);
      if (R() < 0.06) { const s = R() < 0.5 ? 1 : -1, o = 26 + R() * 12; dot(p.x - p.dy * o * s, p.y + p.dx * o * s, 10 + R() * 9); }
    }
    // 塔位的地（塔位一定在島上）
    for (const [x, y] of P.slots) dot(x, y + 1, 21);
    // 入口的島（貼畫面邊）
    for (const e of P.entries) dot(e.x, e.y, 34);
    // 城堡腳下整片陸地
    g.beginPath(); g.moveTo(-10, 400); for (let x = -10; x <= 310; x += 10) g.lineTo(x, L.bbox.y0 + 18 + Math.sin(x * 0.09) * 5 + R() * 4); g.lineTo(310, 410); g.lineTo(-10, 410); g.closePath(); g.fill();
    // 吊橋缺口（切開）→ 再補回塔位
    g.globalCompositeOperation = "destination-out";
    for (const q of S.gaps) {
      const half = q.vert ? 16 : 11, pts = [];
      for (let t = -q.b - 6; t <= q.a + 6; t += 4) pts.push([q.x - q.uy * t + q.ux * (half + (R() - 0.5) * 4), q.y + q.ux * t + q.uy * (half + (R() - 0.5) * 4)]);
      for (let t = q.a + 6; t >= -q.b - 6; t -= 4) pts.push([q.x - q.uy * t - q.ux * (half + (R() - 0.5) * 4), q.y + q.ux * t - q.uy * (half + (R() - 0.5) * 4)]);
      g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
      q.half = half;
    }
    g.globalCompositeOperation = "source-over";
    for (const [x, y] of P.slots) dot(x, y + 1, 22);
    const id = g.getImageData(0, 0, W, Hh).data;
    const land = (x, y) => { const px = Math.round(x * k), py = Math.round(y * k); if (px < 0 || py < 0 || px >= W || py >= Hh) return false; return id[(py * W + px) * 4 + 3] > 120; };
    return { mask, land };
  }
  function posDir(rt, d) {
    d = Math.max(0, Math.min(d, rt.len));
    for (const g of rt.seg) if (d <= g.s + g.L) { const t = (d - g.s) / g.L; return { x: g.x1 + (g.x2 - g.x1) * t, y: g.y1 + (g.y2 - g.y1) * t, dx: (g.x2 - g.x1) / g.L, dy: (g.y2 - g.y1) / g.L }; }
    return { x: rt.end[0], y: rt.end[1], dx: 0, dy: 1 };
  }
  function tint(mask, fillFn) {   // 遮罩上色（fillFn(g) 回傳填色；g 已是邏輯座標）
    const W = mask.width, Hh = mask.height, k = W / 300, o = mk(W, Hh), g = o.getContext("2d");
    g.drawImage(mask, 0, 0); g.globalCompositeOperation = "source-in"; g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = typeof fillFn === "function" ? fillFn(g) : fillFn; g.fillRect(-10, -10, 320, 420); return o;
  }

  // ═════ 夜空與雲海
  function drawSky(H) {
    const c = H.c, f = H.f, R = S.R;
    c.fillStyle = f.lg(0, 0, 0, 400, K.sky); c.fillRect(0, 0, 300, 400);
    // 星星
    for (let i = 0; i < 140; i++) { const x = R() * 300, y = R() * 400, r = R() < 0.9 ? 0.35 + R() * 0.4 : 0.9; c.fillStyle = `rgba(235,240,255,${(0.35 + R() * 0.55).toFixed(2)})`; c.fillRect(x - r / 2, y - r / 2, r, r); }
    // 月亮（找右上角一塊不是島的地方）
    let best = null;
    for (let x = 200; x <= 285; x += 5) for (let y = 14; y <= 120; y += 5) { let ok = true; for (let a = 0; a < 8 && ok; a++) if (S.land(x + Math.cos(a * PI2 / 8) * 16, y + Math.sin(a * PI2 / 8) * 16)) ok = false; if (ok && !S.land(x, y)) { const s = -y * 0.3 + x * 0.1; if (!best || s > best.s) best = { x, y, s }; } }
    if (best) {
      f.glow(best.x, best.y, 34, K.moonGlow, 0.35);
      f.circ(best.x, best.y, 9); f.paint(K.moon, null);
      f.circ(best.x + 4, best.y - 2.5, 8); c.fillStyle = K.sky[1]; c.fill();
      S.moon = best;
    }
    // 雲海：三層蓬鬆雲團（下面多、上面少），月光從右上打亮雲頂
    for (let layer = 0; layer < 3; layer++) {
      const n = 26 + layer * 6;
      for (let i = 0; i < n; i++) {
        const y = 30 + Math.pow(R(), 0.7 - layer * 0.15) * 380, x = R() * 320 - 10, w = 16 + R() * 26 + layer * 6, puffs = 3 + Math.floor(R() * 3);
        const col = K.cloud[Math.min(3, layer + (y > 250 ? 1 : 0))], dark = K.cloud[Math.max(0, layer - 1)];
        for (let p = 0; p < puffs; p++) {
          const px = x + (p - puffs / 2) * w * 0.42, py = y - Math.sin(p / (puffs - 1 || 1) * Math.PI) * w * 0.28, r = w * (0.32 + R() * 0.12);
          f.circ(px, py + r * 0.25, r); c.fillStyle = dark; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1;
          f.circ(px, py, r); c.fillStyle = f.rg(px + r * 0.35, py - r * 0.45, r * 0.1, r * 1.1, [K.cloud[3], col, dark]); c.globalAlpha = 0.55 + layer * 0.12; c.fill(); c.globalAlpha = 1;
        }
      }
    }
    // 遠方小浮島（只在空處）
    let n = 0;
    for (let k = 0; k < 220 && n < 5; k++) {
      const x = 16 + R() * 268, y = 30 + R() * 280;
      let ok = true; for (let a = 0; a < 10 && ok; a++) if (S.land(x + Math.cos(a * PI2 / 10) * 22, y + Math.sin(a * PI2 / 10) * 18)) ok = false;
      if (!ok || S.land(x, y + 20) || (S.moon && HY(x - S.moon.x, y - S.moon.y) < 26)) continue;
      if ((S.islets || []).some(o => HY(o.x - x, o.y - y) < 50)) continue;
      (S.islets = S.islets || []).push({ x, y }); n++;
      islet(H, x, y, 0.55 + R() * 0.35);
    }
  }
  function islet(H, x, y, s) {
    const c = H.c, f = H.f, T = H.T;
    c.globalAlpha = 0.85;
    f.poly([[x - 11 * s, y], [x - 6 * s, y + 9 * s], [x - 1 * s, y + 18 * s], [x + 4 * s, y + 10 * s], [x + 11 * s, y]]); f.paint(f.lg(0, y, 0, y + 18 * s, [K.cliffFace[0], K.cliffFace[2]]), T.ol, T.olw * 0.7);
    f.ell(x, y, 12 * s, 4.2 * s); f.paint(f.lg(0, y - 4 * s, 0, y + 4 * s, [T.grass[0], T.grass[1]]), T.ol, T.olw * 0.7);
    if (s > 0.7) { f.ell(x + 2 * s, y - 4 * s, 3.4 * s, 3 * s); f.paint(T.leaf[0][1], T.ol, 0.5); f.ell(x + 1.4 * s, y - 4.8 * s, 2 * s, 1.8 * s); f.paint(T.leaf[0][0], null); }
    c.globalAlpha = 1;
  }

  // ═════ 島（懸崖、垂岩、草面）
  function drawIslands(H, W, Hh) {
    const c = H.c, f = H.f, T = H.T, R = S.R, P = H.P;
    const mask = S.mask;
    // 底面垂岩：找島的下緣，往下長石筍
    const spikes = [];
    for (let x = 2; x < 300; x += 4) for (let y = 2; y < 396; y += 3) {
      if (S.land(x, y) && !S.land(x, y + 3) && !S.land(x, y + 10)) { if (R() < 0.45) spikes.push([x + (R() - 0.5) * 2, y]); }
    }
    for (const [x, y] of spikes) {
      const len = 8 + R() * 18, w = 4 + R() * 5;
      f.poly([[x - w, y + 8], [x - w * 0.3, y + 8 + len * 0.6], [x + R() * 2 - 1, y + 10 + len], [x + w * 0.5, y + 8 + len * 0.45], [x + w, y + 8]]);
      f.paint(f.lg(0, y + 8, 0, y + 10 + len, [K.spike[0], K.spike[2]]), T.ol, T.olw * 0.75);
    }
    // 懸崖（遮罩往下疊出厚度）＋外框
    const olT = tint(mask, T.ol), face = tint(mask, g => { const q = g.createLinearGradient(0, 0, 0, 400); K.cliffFace.forEach((col, i) => q.addColorStop(i / 2, col)); return q; }), faceHi = tint(mask, K.cliffFace[0]);
    for (const [dx, dy] of [[0, 15.6], [-1.3, 14], [1.3, 14], [-1.3, 0], [1.3, 0], [0, -1.3]]) c.drawImage(olT, dx, dy, 300, 400);
    for (let dy = 14; dy >= 3; dy -= 1.5) c.drawImage(face, 0, dy, 300, 400);
    // 崖面橫紋
    c.save(); c.globalAlpha = 0.5; for (let dy = 6; dy <= 12; dy += 3) c.drawImage(tint(mask, K.cliffLine), 0, dy + 0.6, 300, 400); c.restore();
    for (let dy = 6; dy <= 12; dy += 3) c.drawImage(face, 0, dy, 300, 400);
    c.drawImage(faceHi, 0, 2.6, 300, 400);
    // 草面（漸層＋斑塊＋草叢；再用遮罩剪齊）
    const top = mk(W, Hh), g = top.getContext("2d"), k = W / 300; g.setTransform(k, 0, 0, k, 0, 0);
    let gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, T.grass[0]); gr.addColorStop(1, T.grass[1]); g.fillStyle = gr; g.fillRect(0, 0, 300, 400);
    for (let i = 0; i < 30; i++) { const x = R() * 300, y = R() * 400, r = 16 + R() * 30, rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, i % 2 ? T.patchL : T.patchD); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, PI2); g.fill(); }
    g.lineCap = "round";
    for (let i = 0; i < 520; i++) { const x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 16) continue; const s = 1.6 + R() * 1.6; g.strokeStyle = R() < 0.5 ? T.tuft : T.tuft2; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - s * 0.6, y - s); g.lineTo(x, y); g.lineTo(x + s * 0.6, y - s); g.moveTo(x, y); g.lineTo(x + 0.1, y - s * 1.2); g.stroke(); }
    // 島緣亮邊（月光從右上）
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(mask, 0, 0);
    c.drawImage(top, 0, 0, 300, 400);
    // 草緣：遮罩往上 1.2 錯位的亮線（草皮厚度感）
    const rim = tint(mask, "rgba(170,230,190,.35)");
    const edge = mk(W, Hh), eg = edge.getContext("2d"); eg.drawImage(rim, 0, 0); eg.globalCompositeOperation = "destination-out"; eg.drawImage(mask, 0, 1.6 * k);
    c.drawImage(edge, 0, 0, 300, 400);
    // 入口一帶偏紫（荒野感）、城堡一帶偏暖
    for (const e of P.entries) { f.circ(e.x, e.y, 105); c.fillStyle = f.rg(e.x, e.y, 0, 105, [T.wildTint, T.wildTint.replace(/[\d.]+\)$/, "0)")]); c.fill(); }
    { const [ex, ey] = P.end; f.circ(ex, ey, 130); c.fillStyle = f.rg(ex, ey, 0, 130, [T.homeTint, T.homeTint.replace(/[\d.]+\)$/, "0)")]); c.fill(); }
  }

  // ═════ 瀑布：島緣往下落進雲裡（上面一小池泉水）
  function planFalls(H) {
    const P = H.P, R = S.R, out = [];
    for (let k = 0; k < 500 && out.length < 3; k++) {
      const x = 14 + R() * 272, y = 40 + R() * 280;
      if (!S.land(x, y) || S.land(x, y + 4)) continue;   // 要在島的下緣
      if (P.distRoad(x, y - 6) < 24 || P.slots.some(([sx, sy]) => HY(sx - x, sy - y) < 26) || P.inZone(x, y, 4)) continue;
      let free = 0; for (let d = 6; d < 70; d += 3) { if (S.land(x, y + d) || S.land(x - 4, y + d) || S.land(x + 4, y + d)) break; free = d; }
      if (free < 30) continue;
      if (out.some(o => HY(o.x - x, o.y - y) < 70)) continue;
      out.push({ x, y, len: Math.min(free + 6, 62) });
    }
    return out;
  }
  function drawFall(H, o) {
    const c = H.c, f = H.f, T = H.T, { x, y, len } = o;
    // 泉池
    f.ell(x, y - 6, 7, 3.2); f.paint(T.ol, null); f.ell(x, y - 6, 5.8, 2.4); f.paint(f.lg(0, y - 9, 0, y - 3, [T.water, T.waterDeep]), null);
    f.ell(x - 1.6, y - 6.6, 2, 0.6); f.paint(T.waterLight, null);
    // 水柱
    c.lineCap = "butt";
    f.rr(x - 3.6, y - 4, 7.2, len, 2); f.paint(f.lg(0, y, 0, y + len, K.fall), T.ol, T.olw * 0.7);
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 0.6;
    for (const dx of [-1.8, 0.2, 2]) { c.beginPath(); c.moveTo(x + dx, y); c.lineTo(x + dx, y + len * (0.5 + Math.abs(dx) * 0.1)); c.stroke(); }
    // 落點水霧
    for (let i = 0; i < 4; i++) { const r = 4 + i * 1.6; f.circ(x + (i - 1.5) * 3, y + len - 2 + (i % 2), r); c.fillStyle = `rgba(220,236,255,${0.22 - i * 0.03})`; c.fill(); }
  }

  // ═════ 吊橋（路面之後）
  function bridge(H, q) {
    const c = H.c, f = H.f, T = H.T;
    const ang = Math.atan2(q.uy, q.ux), half = q.half + 7, w = 14.5;
    c.save(); c.translate(q.x, q.y); c.rotate(ang);
    // 橋下的深影（缺口看下去）
    f.rr(-half, -w - 2, half * 2, (w + 2) * 2, 2); c.fillStyle = "rgba(0,0,12,.25)"; c.fill();
    // 主樑＋木板
    f.rr(-half, -w + 1, half * 2, (w - 1) * 2, 1.5); f.paint(K.plank[2], T.ol, T.olw * 0.9);
    for (let s = -half + 1; s < half - 1; s += 4) { const col = K.plank[(Math.round(s * 7) % 2 + 2) % 2]; f.rr(s, -w + 1.6 + Math.sin(s) * 0.4, 3.4, (w - 1.6) * 2, 0.7); f.paint(col, T.ol, 0.45); c.fillStyle = K.plankTop; c.fillRect(s + 0.4, -w + 2, 1, (w - 2) * 2); }
    // 兩側繩索＋藤蔓（往下垂一點）
    for (const sg of [-1, 1]) {
      const yy = sg * (w + 0.6);
      c.beginPath(); c.moveTo(-half - 1, yy); c.quadraticCurveTo(0, yy + sg * 2.2, half + 1, yy); c.strokeStyle = T.ol; c.lineWidth = 2.4; c.stroke(); c.strokeStyle = K.rope; c.lineWidth = 1.1; c.stroke();
      for (let s = -half + 3; s < half - 2; s += 4.5) { const t = s / half, yv = yy + sg * 2.2 * (1 - t * t); f.ell(s, yv + sg * 0.6, 1.6, 0.9, 0.5 * sg); f.paint(s % 9 < 4.5 ? K.leaf : K.vineL, T.ol, 0.35); }
      for (const ex of [-half - 1, half + 1]) { f.circ(ex, yy, 2.1); f.paint(K.post, T.ol, 0.7); f.circ(ex - 0.4, yy - 0.5, 0.8); f.paint("#8a6a48", null); }
    }
    c.restore();
  }

  // ═════ 出怪口：雲渦石門（邊緣浮岩＋紫色漩渦；上方入口是石拱門）
  function portal(H, e) {
    const c = H.c, f = H.f, T = H.T;
    if (e.y <= 1) {   // 上方入口：石拱門
      const x = e.x, y = 10;
      f.glow(x, y + 4, 26, K.portal[0], 0.55);
      for (const sg of [-1, 1]) { f.rr(x + sg * 17 - 4, y - 8, 8, 24, 1.5); f.paint(f.lg(x + sg * 17 - 4, 0, x + sg * 17 + 4, 0, [K.stone[0], K.stone[1], K.stone[2]]), T.ol, T.olw); f.rr(x + sg * 17 - 1, y - 2, 2, 8, 1); f.paint(K.rune, null); f.glow(x + sg * 17, y + 2, 6, K.runeGlow, 0.6); }
      c.beginPath(); c.moveTo(x - 22, y - 6); c.quadraticCurveTo(x, y - 20, x + 22, y - 6); c.lineTo(x + 22, y - 1); c.quadraticCurveTo(x, y - 14, x - 22, y - 1); c.closePath(); f.paint(K.stone[1], T.ol, T.olw);
      for (let i = 0; i < 3; i++) { f.ell(x, y + 2, 11 - i * 3.2, 5 - i * 1.3); c.strokeStyle = i % 2 ? "rgba(220,190,255,.8)" : "rgba(150,110,240,.8)"; c.lineWidth = 1; c.stroke(); }
      eyes(H, x - 5, y + 3); eyes(H, x + 6, y + 1);
      return;
    }
    c.save();
    if (e.side === "R") { c.translate(300, 0); c.scale(-1, 1); }
    const y = e.y;
    // 浮岩
    f.poly([[-6, y - 34], [22, y - 36], [30, y - 24], [24, y - 16], [-6, y - 14]]); f.paint(f.lg(0, y - 36, 0, y - 14, [K.stone[0], K.stone[2]]), T.ol, T.olw);
    f.poly([[-6, y + 14], [24, y + 16], [30, y + 24], [18, y + 34], [-6, y + 36]]); f.paint(f.lg(0, y + 14, 0, y + 36, [K.stone[1], K.stone[2]]), T.ol, T.olw);
    f.rr(17, y - 22, 6, 9, 1); f.paint(K.stone[1], T.ol, 0.6); f.rr(19, y - 20, 2, 5, 1); f.paint(K.rune, null); f.glow(20, y - 17, 6, K.runeGlow, 0.6);
    f.rr(17, y + 13, 6, 9, 1); f.paint(K.stone[1], T.ol, 0.6); f.rr(19, y + 15, 2, 5, 1); f.paint(K.rune, null); f.glow(20, y + 18, 6, K.runeGlow, 0.6);
    // 漩渦
    f.glow(8, y, 26, K.portal[1], 0.6);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(6, y, 13 - i * 3, 15 - i * 3.4, 0, -1.2 + i * 0.5, 2.4 + i * 0.5); c.strokeStyle = i % 2 ? "rgba(225,200,255,.85)" : "rgba(160,120,250,.85)"; c.lineWidth = 1.2; c.stroke(); }
    eyes(H, 6, y - 4); eyes(H, 10, y + 6);
    c.restore();
  }
  function eyes(H, x, y) { const f = H.f, T = H.T; f.glow(x, y, 4, T.eyeGlow, 0.7); f.circ(x - 1.1, y, 0.75); f.paint(T.enemyEye, null); f.circ(x + 1.1, y, 0.75); f.paint(T.enemyEye, null); }

  // ═════ 裝飾
  function lamp(H, x, y) {   // 石燈籠（越靠近城堡越多）
    const f = H.f, T = H.T;
    f.shadow(x + 1, y + 0.5, 4, 1.6);
    f.rr(x - 1, y - 9, 2, 9, 0.6); f.paint(K.stone[1], T.ol, 0.55);
    f.rr(x - 3, y - 13, 6, 5, 1); f.paint(K.stone[2], T.ol, 0.6);
    f.poly([[x - 4, y - 13], [x, y - 16.5], [x + 4, y - 13]]); f.paint(K.stone[0], T.ol, 0.6);
    f.glow(x, y - 10.5, 9, K.lampGlow, 0.55); f.rr(x - 1.4, y - 12, 2.8, 3, 0.6); f.paint(K.lampCore, null);
    S.lamps.push([x, y - 10.5]);
  }
  function runeStone(H, x, y, s) {
    const f = H.f, T = H.T;
    f.shadow(x + 1.5, y + 0.5, 5 * s, 2 * s);
    f.poly([[x - 3.6 * s, y], [x - 3 * s, y - 10 * s], [x, y - 12.5 * s], [x + 3.2 * s, y - 10 * s], [x + 3.8 * s, y]]); f.paint(f.lg(x - 4 * s, 0, x + 4 * s, 0, [K.stone[0], K.stone[1], K.stone[2]]), T.ol, T.olw * 0.8);
    H.c.strokeStyle = K.rune; H.c.lineWidth = 0.7; H.c.beginPath(); H.c.moveTo(x - 1, y - 8 * s); H.c.lineTo(x + 0.8, y - 6 * s); H.c.lineTo(x - 0.8, y - 4 * s); H.c.lineTo(x + 1, y - 2.5 * s); H.c.stroke();
    f.glow(x, y - 5 * s, 6 * s, K.runeGlow, 0.45);
    S.spark.push([x, y - 6 * s]);
  }
  function hangVines(H) {   // 島下緣垂藤
    const c = H.c, R = S.R, P = H.P; let n = 0;
    for (let k = 0; k < 600 && n < 26; k++) {
      const x = 6 + R() * 288, y = 20 + R() * 320;
      if (!S.land(x, y) || S.land(x, y + 4) || P.distRoad(x, y) < 22) continue;
      if (S.falls.some(o => HY(o.x - x, o.y - y) < 12)) continue;
      n++;
      const len = 8 + R() * 14, sw = (R() - 0.5) * 4;
      c.beginPath(); c.moveTo(x, y + 2); c.quadraticCurveTo(x + sw, y + len * 0.6, x + sw * 0.4, y + len);
      c.strokeStyle = H.T.ol; c.lineWidth = 1.8; c.stroke(); c.strokeStyle = K.vine; c.lineWidth = 0.9; c.stroke();
      for (let t = 0.3; t < 1; t += 0.3) { const lx = x + sw * t * 0.7, ly = y + 2 + len * t; H.f.ell(lx + 1, ly, 1.5, 0.8, 0.6); H.f.paint(K.vineL, null); }
    }
  }
  function decorSky(H) {
    const P = H.P, f = H.f, T = H.T, R = mul(2611), items = [];
    const D = (x, y) => P.distRoad(x, y);
    const nearFall = (x, y) => S.falls.some(o => HY(o.x - x, (o.y - 6) - y) < 14);
    const okAt = (x, y, pad) => S.land(x, y) && S.land(x, y + 6) && S.land(x - 6, y) && S.land(x + 6, y) && !P.slotNear(x, y, 19) && !P.inZone(x, y, 2) && !nearFall(x, y) && !S.gaps.some(q => HY(q.x - x, q.y - y) < 30) && y < (P.castle.type === "bottom" ? P.castle.bbox.y0 - 4 : 400) && !(S.entryPts.some(([ex, ey]) => HY(ex - x, ey - y) < 40));
    const placed = [];
    for (let gx = 5; gx < 300; gx += 10.5) for (let gy = 5; gy < 400; gy += 10.5) {
      const x = gx + (R() - 0.5) * 7, y = gy + (R() - 0.5) * 7, d = D(x, y), k = R();
      if (d < 18 || !okAt(x, y)) continue;
      const home = HY(x - P.end[0], y - P.end[1]) < 150;
      let tall = k < 0.2 && d > 25 && placed.every(p => HY(p[0] - x, p[1] - y) > 15) && D(x, y - 20) >= 17 && !P.slotNear(x, y - 14, 18) && okAt(x, y - 14);
      if (tall) { placed.push([x, y]); items.push({ y, fn: () => f.treeRound(x, y, 0.85 + R() * 0.3, R) }); }
      else if (k < 0.28) items.push({ y, fn: () => f.bush(x, y, 0.8 + R() * 0.3, R) });
      else if (k < 0.33) items.push({ y, fn: () => f.rock(x, y, 0.5 + R() * 0.4, R) });
      else if (k < 0.45) items.push({ y, fn: () => f.flowers(x, y, R) });
      else if (k < 0.47) items.push({ y, fn: () => runeStone(H, x, y, 0.8 + R() * 0.3) });
      else if (k < (home ? 0.5 : 0.48) && d < 30 && placed.every(p => HY(p[0] - x, p[1] - y) > 10)) { placed.push([x, y]); items.push({ y, fn: () => lamp(H, x, y) }); }
    }
    items.sort((a, b) => a.y - b.y).forEach(it => it.fn());
  }

  ART.REGION_KITS_BY_THEME.sky = {
    replaceDecor: true,
    preRoad(H) {
      const T = H.T; Object.assign(T, EXTRA);   // 整合前的保險：色盤蓋到目前主題（已併進 REGION_THEME 時不變）
      const c = H.c, W = c.canvas.width, Hh = c.canvas.height;
      S = planSky(H); S.lamps = []; S.spark = []; S.drawn = new Set();
      S.entryPts = H.P.entries.map(e => [e.x, Math.max(0, e.y)]);
      const M = buildMask(H, W, Hh); S.mask = M.mask; S.land = M.land;
      drawSky(H);
      drawIslands(H, W, Hh);
      S.falls = planFalls(H);
      hangVines(H);
      for (const o of S.falls) drawFall(H, o);
      // 月光
      c.fillStyle = H.f.rg(250, 30, 10, 330, [T.nightLight, T.nightLight.replace(/[\d.]+\)$/, "0)")]); c.fillRect(0, 0, 300, 400);
      // ambient：只在夜空（不是島）的地方閃星
      const RA = mul(77); S.tw = [];
      for (let i = 0; i < 400 && S.tw.length < 18; i++) { const x = RA() * 300, y = RA() * 330; if (!S.land(x, y) && !S.land(x, y - 16)) S.tw.push([x, y, RA() * PI2]); }
      S.clouds = []; for (let i = 0; i < 5; i++) S.clouds.push({ y: 50 + i * 62 + RA() * 20, sp: 3 + RA() * 4, ph: RA() * 380, w: 40 + RA() * 30 });
    },
    postRoad(H) { for (const q of S.gaps) bridge(H, q); },
    entrance(H, e) {
      const key = Math.round(e.x) + "," + Math.round(e.y);
      if (!S.drawn.has(key)) { S.drawn.add(key); portal(H, e); }
      return true;
    },
    decor(H) {
      decorSky(H);
      // 入口地名（同一個入口只標一次）
      const names = ["風蝕浮島", "雲渦石門", "落星島"], seen = new Set(); let i = 0;
      for (const e of H.P.entries) {
        const key = Math.round(e.x) + "," + Math.round(e.y); if (seen.has(key)) continue; seen.add(key);
        const t = names[i++ % names.length];
        let x = e.y <= 1 ? e.x + (e.x < 150 ? 46 : -46) : e.side === "L" ? 40 : 260, y = e.y <= 1 ? 14 : e.y + 44;
        const clear = (x, y) => y >= 8 && y <= 392 && x >= 18 && x <= 282 && [-16, 0, 16].every(dx => H.P.distRoad(x + dx, y) >= 13 && !H.P.slotNear(x + dx, y, 16));   // 字寬約 32，左右都要避開路與塔位
        if (!clear(x, y)) { y = e.y <= 1 ? 30 : e.y - 42; if (!clear(x, y)) continue; }
        H.f.label(x, y, t, 6.4 * (ART.textK || 1));
      }
    },
    ambient(ctx, t, H) {
      if (!S) return;
      // 慢慢飄的雲絲（在最上層、很淡，不遮怪）
      const cs = glowSprite("rgba(190,200,255,A)");
      if (cs) for (const o of S.clouds) { const x = ((o.ph + t * o.sp) % 380) - 40; ctx.globalAlpha = 0.08; ctx.drawImage(cs, x - o.w, o.y - o.w * 0.22, o.w * 2, o.w * 0.44); }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "lighter";
      // 星星閃爍（只在雲海上）
      for (const [x, y, p] of S.tw) { const a = Math.sin(t * 1.7 + p); if (a < 0.55) continue; const r = 0.8 + (a - 0.55) * 4; ctx.globalAlpha = 0.4 + (a - 0.55) * 1.2; ctx.fillStyle = "#eef2ff"; ctx.fillRect(x - r, y - 0.3, r * 2, 0.6); ctx.fillRect(x - 0.3, y - r, 0.6, r * 2); }
      // 燈籠與符文
      const lg = glowSprite(K.lampGlow), rg = glowSprite(K.runeGlow);
      S.lamps.slice(0, 10).forEach(([x, y], i) => { if (!lg) return; ctx.globalAlpha = 0.25 + 0.12 * Math.sin(t * 5 + i * 1.7); ctx.drawImage(lg, x - 8, y - 8, 16, 16); });
      S.spark.slice(0, 8).forEach(([x, y], i) => { if (!rg) return; ctx.globalAlpha = 0.15 + 0.2 * Math.max(0, Math.sin(t * 1.3 + i * 2.1)); ctx.drawImage(rg, x - 7, y - 7, 14, 14); });
      // 瀑布流光
      ctx.globalAlpha = 0.7; ctx.fillStyle = "#ffffff";
      for (const o of S.falls) for (let k = 0; k < 2; k++) { const yy = o.y + ((t * 26 + k * o.len / 2) % o.len); ctx.fillRect(o.x - 1.5 + k * 2, yy, 0.8, 3.2); }
      ctx.globalAlpha = 1;
    }
  };
})();
