// 區域套件：巨獸之境（第三大陸，key＝giant，第 45–49 關五大巨獸戰場）。介面同 art/CONTRACT.md「第二刀」的 REGION_KITS。
// 掛法：ART.REGION_KITS_BY_THEME.giant ＋ ART.REGION_THEME_EXTRA.giant（整合時 art-map.js 依 m.theme 取套件與色盤）。
// 變體：opts.variant 0–4（0 山岳巨龜、1 深海巨鯨、2 雷霆巨鷹、3 熔岩巨人、4 混沌巨獸王）。取值順序：H.opts.variant → m.variant → ART.giantVariant → 0。
// 構圖（12-09 戰場重畫，對齊世界地圖巨獸之境五塊地景）：
//   上方＝巨獸舞台：高天空＋光芒＋左右兩側大型主題剪影（框住巨獸）＋各自主題的石台（巨獸圖由畫面另外疊在 m.bossArea）。
//   中間＝塔位平台（前庭鋪石＋前緣擋土牆），平台以下＝戰場。
//   戰場＝每隻巨獸一種「大地形」，用「離路與塔位多遠」分層畫：路與塔位永遠在乾的地面上，地形只填空地，越遠越深／越亮：
//     山岳巨龜＝古岩隘口（隆起的岩台，路從岩縫穿過）  深海巨鯨＝潮汐海（路是沙洲、塔位是小島，四周淺灘到深海）
//     雷霆巨鷹＝雷雲斷崖（路是山脊、四周是看得到雲海的深谷）  熔岩巨人＝熔岩河（空地是一池池熔岩、池間有熔岩流）
//     混沌巨獸王＝星河之門（一條星河蜿蜒穿過戰場）
//   全部自繪向量、只在開局畫一次（art-map 的離屏地面圖）；每幀只有 ambient 的少量小圖。
(function () {
  "use strict";
  const ART = window.ART = window.ART || {};
  ART.REGION_KITS_BY_THEME = ART.REGION_KITS_BY_THEME || {};
  ART.REGION_THEME_EXTRA = ART.REGION_THEME_EXTRA || {};
  const PI2 = Math.PI * 2, HY = Math.hypot;

  ART.REGION_THEME_EXTRA.giant = {
    particle: "none", decor: "giant", cave: [], pond: "none", end: [150, 392], name: "巨獸之境",
    wildTint: "rgba(20,14,40,.3)", homeTint: "rgba(255,220,150,.12)", vignette: "rgba(4,6,18,.5)"
  };

  // 色盤：ground＝戰場底色；sky＝舞台天空（一律比巨獸亮）；dais＝石台；plaza＝塔位平台鋪石；road＝路面
  const V = [
    { name: "山岳巨龜", side: "古岩隘口",
      ground: ["#dcc08a", "#c9a46c", "#b08a56"], tuft: ["#9a8a4e", "#7a7040"],
      sky: ["#ffe9b0", "#f7b878", "#d4847a"], far: ["#e2a688", "#c88e7e"], mid: ["#a8745a", "#8a5c48"], horizon: "rgba(255,236,180,.8)", ray: "rgba(255,240,190,A)",
      dais: ["#c8bc9e", "#968a72", "#5e5446"], daisTop: "#e0d6b8", rune: "rgba(255,224,140,A)", runeInk: "#8a6a2e",
      plaza: ["#d8c69c", "#b8a47c"],
      road: { shadow: "rgba(70,40,10,.38)", edge: "#4a3420", fill: "#f2e2b4", center: "rgba(255,250,226,.4)", peb: ["#c8b08a", "#e6d4a8"] },
      glow: "rgba(255,214,140,A)", accent: "#e8c66a" },
    { name: "深海巨鯨", side: "潮汐海",
      ground: ["#e8daa8", "#d8c690", "#c6b07a"], tuft: ["#7ab89a", "#5a9a80"],
      sky: ["#effcff", "#b4e6f2", "#6ab8d8"], far: ["#d2eef6", "#a6dcec"], mid: ["#5a8a9a", "#41707e"], horizon: "rgba(255,255,255,.85)", ray: "rgba(255,255,255,A)",
      dais: ["#e2d6ba", "#b0a488", "#766c58"], daisTop: "#f4ead0", rune: "rgba(140,240,255,A)", runeInk: "#2a7a9a",
      plaza: ["#efe2b8", "#d2c296"],
      road: { shadow: "rgba(6,40,60,.35)", edge: "#3a4a40", fill: "#f6ecc6", center: "rgba(255,252,236,.4)", peb: ["#d4c49a", "#fff4d0"] },
      glow: "rgba(150,236,255,A)", accent: "#ff9a8a" },
    { name: "雷霆巨鷹", side: "雷雲斷崖",
      ground: ["#9aa4b6", "#808a9e", "#687286"], tuft: ["#a8b4c4", "#7e8a9e"],
      sky: ["#f2f6ff", "#b8c8e4", "#7a8cb4"], far: ["#c6d2e8", "#a4b2d0"], mid: ["#5a6682", "#454f6a"], horizon: "rgba(240,248,255,.85)", ray: "rgba(230,244,255,A)",
      dais: ["#b0b6c4", "#80889a", "#50586a"], daisTop: "#d0d6e2", rune: "rgba(140,220,255,A)", runeInk: "#3a5a9a",
      plaza: ["#b4bccc", "#949eb2"],
      road: { shadow: "rgba(6,10,24,.45)", edge: "#262c38", fill: "#d8dce6", center: "rgba(248,250,255,.36)", peb: ["#aab2c2", "#e2e6ee"] },
      glow: "rgba(160,224,255,A)", accent: "#7ee0ff" },
    { name: "熔岩巨人", side: "熔岩河",
      ground: ["#6a5450", "#56443f", "#433432"], tuft: ["#7a6258", "#5e4a42"],
      sky: ["#d9b47a", "#cc7d42", "#9c3e1e"], far: ["#c48e66", "#a86848"], mid: ["#5a3a34", "#432a28"], horizon: "rgba(255,226,180,.65)", ray: "rgba(230,180,115,A)",
      dais: ["#8e807c", "#625654", "#3e3434"], daisTop: "#ac9c96", rune: "rgba(255,150,60,A)", runeInk: "#ff7a2a",
      plaza: ["#8a7a74", "#6e605c"],
      road: { shadow: "rgba(16,4,2,.5)", edge: "#22130e", fill: "#c8b29a", center: "rgba(255,232,200,.28)", peb: ["#9a826e", "#dcc4a8"] },
      glow: "rgba(255,150,60,A)", accent: "#ff8a2a" },
    { name: "混沌巨獸王", side: "星河之門",
      ground: ["#56529c", "#423e84", "#302e6a"], tuft: ["#7a76c0", "#5c58a0"],
      sky: ["#c4f8fa", "#7ec0ea", "#4a5cb0"], far: ["#a8d8f4", "#86b4e4"], mid: ["#4a4a9a", "#36367e"], horizon: "rgba(230,252,255,.9)", ray: "rgba(220,255,255,A)",
      dais: ["#9a94c4", "#6a649c", "#403c70"], daisTop: "#c2bce8", rune: "rgba(255,226,140,A)", runeInk: "#e1b86a",
      plaza: ["#8e88c4", "#6e68a8"],
      road: { shadow: "rgba(4,2,20,.5)", edge: "#1a1838", fill: "#d6d0ee", center: "rgba(250,248,255,.36)", peb: ["#aaa2d2", "#ece8fa"] },
      glow: "rgba(150,240,255,A)", accent: "#ffd86a" }
  ];
  const F = H => H.f;
  const variantOf = H => { const o = H.opts && H.opts.variant, m = H.m && H.m.variant, a = ART.giantVariant; const v = o != null ? o : m != null ? m : a != null ? a : 0; return Math.max(0, Math.min(4, v | 0)); };
  const areaOf = H => (H.m && H.m.bossArea) || { x: 45, y: 8, w: 210, h: 112 };

  function mk(w, h) { if (typeof document === "undefined") return null; const k = document.createElement("canvas"); k.width = Math.max(1, w); k.height = Math.max(1, h); return k; }
  function softSprite(col, size) { const k = mk(size, size); if (!k) return null; const g = k.getContext("2d"), r = size / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, col.replace("A", 1)); gr.addColorStop(0.45, col.replace("A", 0.42)); gr.addColorStop(1, col.replace("A", 0)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return k; }
  const segD = (x, y, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L2)); return HY(x - x1 - dx * t, y - y1 - dy * t); };

  // ═════ 戰場空地：clr＝離「路面邊、塔位、城堡、平台」的距離（負＝在裡面）。地形分層都用同一把尺，路與塔位永遠在乾地上
  function setupField(H) {
    const S = H.gi, L = H.P.castle;
    S.top = Math.max(S.forecourt + 30, 176);   // 塔位平台前緣（平台上的塔位 y≈162–174）
    S.keep = L.type === "bottom" ? [{ x0: L.gx - 50, y0: Math.max(L.bbox.y0 + 10, L.gateTop - 44), x1: L.gx + 50, y1: 404 }, { x0: -8, y0: L.wallTop - 6, x1: 308, y1: 404 }] : [L.bbox];
    const t = H.c.getTransform ? H.c.getTransform() : null;
    S.k = t && t.a ? t.a : 2;
    S.L = mk(Math.round(300 * S.k), Math.round(400 * S.k));
  }
  function clr(H, x, y) {
    const S = H.gi, P = H.P;
    let d = Math.min(P.distRoad(x, y) - 12.5, y - S.top);
    for (const [sx, sy] of P.slots) { const e = HY(sx - x, (sy - y) * 1.2) - 15; if (e < d) d = e; }
    for (const z of S.keep) { const dx = Math.max(z.x0 - x, 0, x - z.x1), dy = Math.max(z.y0 - y, 0, y - z.y1), e = dx || dy ? HY(dx, dy) : -1; if (e < d) d = e; }
    return d;
  }
  function carve(H, g, r, dy) {
    const S = H.gi, P = H.P;
    g.save(); g.globalCompositeOperation = "destination-out"; g.translate(0, dy || 0);
    g.fillStyle = g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round"; g.lineWidth = 2 * (12.5 + r);
    for (const rt of P.routes) { g.beginPath(); rt.path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    for (const [sx, sy] of P.slots) { const R = Math.max(1, 15 + r); g.beginPath(); g.ellipse(sx, sy, R, R / 1.2, 0, 0, PI2); g.fill(); }
    for (const z of S.keep) { g.beginPath(); if (g.roundRect) g.roundRect(z.x0 - r, z.y0 - r, z.x1 - z.x0 + 2 * r, z.y1 - z.y0 + 2 * r, Math.max(0, r)); else g.rect(z.x0 - r, z.y0 - r, z.x1 - z.x0 + 2 * r, z.y1 - z.y0 + 2 * r); g.fill(); }
    g.fillRect(-20, -20, 340, S.top + r + 20);
    g.restore();
  }
  // 一層地形：fn 在離屏圖上畫，挖掉離路／塔位 r 以內，再貼回地面（dy＝整層上下位移，岩台側面用）
  function layer(H, fn, r, dy) {
    const S = H.gi, L = S.L; if (!L) return;
    const g = L.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, L.width, L.height); g.setTransform(S.k, 0, 0, S.k, 0, 0);
    g.save(); g.translate(0, dy || 0); fn(g); g.restore();
    carve(H, g, r, dy);
    H.c.drawImage(L, 0, 0, 300, 400);
  }
  // 地形形狀：rect＝整片戰場；circles＝[[x,y,r]]；lines＝[{pts,w}]
  function shapePaint(g, sh, grow, style) {
    g.fillStyle = g.strokeStyle = typeof style === "function" ? style(g) : style;
    if (sh.rect) { g.fillRect(-20, 0, 340, 420); return; }
    for (const [x, y, r] of sh.circles) if (r + grow > 0) { g.beginPath(); g.arc(x, y, r + grow, 0, PI2); g.fill(); }
    g.lineCap = g.lineJoin = "round";
    for (const l of sh.lines) if (l.w + 2 * grow > 0) { g.lineWidth = l.w + 2 * grow; g.beginPath(); l.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  }
  function inShape(sh, x, y, grow) {
    grow = grow || 0;
    if (sh.rect) return true;
    for (const [cx, cy, r] of sh.circles) if (HY(cx - x, cy - y) < r + grow) return true;
    for (const l of sh.lines) for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i]; if (segD(x, y, a[0], a[1], b[0], b[1]) < l.w / 2 + grow) return true; }
    return false;
  }
  // 在空地裡挑 n 個最開闊的點（大地形的中心）
  function openSpots(H, n, rmin, rmax, extra) {
    const S = H.gi, pts = [], out = [];
    for (let y = S.top + 6; y < 378; y += 6) for (let x = -6; x <= 306; x += 6) { const d = clr(H, x, y); if (d >= rmin) pts.push([x, y, d]); }
    for (let i = 0; i < n; i++) {
      let best = null;
      for (const p of pts) { const r = Math.min(p[2] + extra, rmax); if (out.some(o => HY(o[0] - p[0], o[1] - p[1]) < (o[2] + r) * 0.72)) continue; if (!best || p[2] > best[2]) best = p; }
      if (!best) break;
      out.push([best[0], best[1], Math.min(best[2] + extra, rmax)]);
    }
    return out;
  }
  function chain(circles) {   // 依 x 排序串成一條（熔岩流、星河）
    const s = circles.slice().sort((a, b) => a[0] - b[0]);
    return s.map(([x, y]) => [x, y]);
  }

  // ═════ 地面＋大地形（每個變體一套）
  function drawGround(H) {
    const c = H.c, f = F(H), P = H.P, R = H.R, v = H.gv, S = H.gi, vi = S.vi, ol = H.T.ol;
    c.fillStyle = f.lg(0, 120, 0, 400, v.ground); c.fillRect(0, 0, 300, 400);
    // 底紋
    c.lineCap = "round";
    if (vi === 0) for (let i = 0; i < 70; i++) { const x = R() * 300, y = S.top + R() * 220; c.beginPath(); c.moveTo(x - 6, y); c.quadraticCurveTo(x, y - 2.4, x + 6, y); c.strokeStyle = "rgba(120,84,40,.22)"; c.lineWidth = 0.8; c.stroke(); }   // 風沙紋
    if (vi === 1) for (let i = 0; i < 50; i++) { const x = R() * 300, y = S.top + R() * 220; c.beginPath(); c.moveTo(x - 5, y); c.quadraticCurveTo(x, y - 2, x + 5, y); c.strokeStyle = "rgba(255,255,240,.35)"; c.lineWidth = 0.7; c.stroke(); }   // 濕沙紋
    if (vi === 2) for (let i = 0; i < 26; i++) { let x = R() * 300, y = S.top + R() * 220; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (R() - 0.5) * 10; y += 3 + R() * 4; c.lineTo(x, y); } c.strokeStyle = "rgba(30,36,56,.3)"; c.lineWidth = 0.7; c.stroke(); }   // 岩縫
    if (vi === 3) for (let i = 0; i < 40; i++) { const x = R() * 300, y = S.top + R() * 220, r = 4 + R() * 4; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * PI2 / 6 + 0.5; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6); } c.closePath(); c.strokeStyle = "rgba(20,8,8,.25)"; c.lineWidth = 0.7; c.stroke(); }   // 玄武岩六角紋
    if (vi === 4) for (let i = 0; i < 90; i++) { const x = R() * 300, y = S.top + R() * 224; f.circ(x, y, 0.4 + R() * 0.6); c.fillStyle = R() < 0.3 ? "rgba(255,230,150,.7)" : "rgba(200,230,255,.55)"; c.fill(); }   // 星塵
    // 城門前一圈暖光
    { const [ex, ey] = P.end; f.circ(ex, ey, 110); c.fillStyle = f.rg(ex, ey, 0, 110, ["rgba(255,226,160,.14)", "rgba(255,226,160,0)"]); c.fill(); }

    const sh = S.shape = { rect: false, circles: [], lines: [] };
    const st = (g, stops, y0, y1) => { const gr = g.createLinearGradient(0, y0 == null ? S.top : y0, 0, y1 == null ? 400 : y1); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); return gr; };
    if (vi === 0) {   // 古岩隘口：隆起的岩台（陰影→側面→頂面→受光邊）
      sh.circles = openSpots(H, 10, 7, 40, 16); S.r0 = 8;
      const r0 = S.r0;
      layer(H, g => shapePaint(g, sh, 2, "rgba(70,40,16,.32)"), r0, 9);
      layer(H, g => shapePaint(g, sh, 1.3, ol), r0 - 1.3, 6);
      layer(H, g => { shapePaint(g, sh, 0, g2 => st(g2, ["#8a5e3c", "#6e4a30"])); strata(g, sh); }, r0, 6);
      layer(H, g => shapePaint(g, sh, 1.3, ol), r0 - 1.3, 0);
      layer(H, g => shapePaint(g, sh, 0, "#d8b47c"), r0, 0);
      layer(H, g => shapePaint(g, sh, -1.6, "#a8bc6c"), r0 + 1.6, 0.6);
      layer(H, g => shapePaint(g, sh, -3, g2 => st(g2, ["#87a056", "#6c8644"])), r0 + 3, 1.6);
      layer(H, g => mossy(g, sh, R), r0 + 4, 0);
    } else if (vi === 1) {   // 潮汐海：沙洲＋小島，往外淺灘→深海
      sh.rect = true; S.r0 = 6;
      const r0 = S.r0;
      layer(H, g => shapePaint(g, sh, 0, ol), r0 - 1, 0);
      layer(H, g => shapePaint(g, sh, 0, "#f8fdff"), r0, 0);
      layer(H, g => shapePaint(g, sh, 0, "#93dce4"), r0 + 2.4, 0);
      layer(H, g => shapePaint(g, sh, 0, "#58bad2"), r0 + 8, 0);
      layer(H, g => shapePaint(g, sh, 0, "#3b9cc2"), r0 + 17, 0);
      layer(H, g => shapePaint(g, sh, 0, "#2d80ac"), r0 + 29, 0);
      layer(H, g => shapePaint(g, sh, 0, "#246898"), r0 + 44, 0);
      layer(H, g => waves(g, H, R), r0 + 6, 0);
    } else if (vi === 2) {   // 雷雲斷崖：路是山脊，四周深谷見雲海
      sh.rect = true; S.r0 = 7;
      const r0 = S.r0;
      layer(H, g => shapePaint(g, sh, 0, ol), r0 - 1.3, 0);
      layer(H, g => shapePaint(g, sh, 0, "#c4cede"), r0, 0);
      layer(H, g => shapePaint(g, sh, 0, g2 => st(g2, ["#66708c", "#4e5876"])), r0 + 2.2, 0);
      layer(H, g => cliffLines(g, H, R), r0 + 2.4, 0);
      // 谷底往下錯開幾格：上緣露出一段斷崖面，像真的往下掉
      layer(H, g => shapePaint(g, sh, 0, "#323a5a"), r0 + 4, 3.5);
      layer(H, g => shapePaint(g, sh, 0, "#283050"), r0 + 9, 5);
      layer(H, g => shapePaint(g, sh, 0, "#1e2546"), r0 + 16, 6);
      layer(H, g => clouds(g, H, R), r0 + 12, 6);
    } else if (vi === 3) {   // 熔岩河：一池池熔岩，池間有熔岩流
      sh.circles = openSpots(H, 8, 5, 38, 9); S.r0 = 5;
      const ch = chain(sh.circles); if (ch.length > 1) sh.lines.push({ pts: ch, w: 12 });
      const r0 = S.r0;
      layer(H, g => shapePaint(g, sh, 7, "rgba(255,110,40,.16)"), r0 - 6, 0);
      layer(H, g => shapePaint(g, sh, 1.2, ol), r0 - 1.2, 0);
      layer(H, g => shapePaint(g, sh, 0, "#2e1a14"), r0, 0);
      layer(H, g => shapePaint(g, sh, -2.4, "#8a2414"), r0 + 2.4, 0);
      layer(H, g => shapePaint(g, sh, -6, "#a83614"), r0 + 6, 0);
      layer(H, g => shapePaint(g, sh, -12, "#cc5c1c"), r0 + 12, 0);
      layer(H, g => shapePaint(g, sh, -19, "#e08a32"), r0 + 19, 0);
      layer(H, g => shapePaint(g, sh, -27, "#ebb868"), r0 + 27, 0);
      layer(H, g => lavaCrust(g, H, R), r0 + 4, 0);
    } else {   // 星河之門：一條星河蜿蜒穿過戰場
      sh.rect = true; S.r0 = 5;
      const sp = openSpots(H, 8, 8, 40, 10), ch = chain(sp);
      S.streak = ch.length > 1 ? [[-30, ch[0][1]], ...ch, [330, ch[ch.length - 1][1]]] : null;   // 星河主流（只是亮帶，不影響形狀）
      const r0 = S.r0;
      layer(H, g => shapePaint(g, sh, 0, "rgba(150,210,255,.25)"), r0 - 4, 0);
      layer(H, g => shapePaint(g, sh, 0, ol), r0 - 1.2, 0);
      layer(H, g => shapePaint(g, sh, 0, "#b4b0f6"), r0, 0);
      layer(H, g => shapePaint(g, sh, 0, "#16124a"), r0 + 2, 0);
      layer(H, g => shapePaint(g, sh, 0, "#1c1860"), r0 + 8, 0);
      layer(H, g => shapePaint(g, sh, 0, "#221e72"), r0 + 16, 0);
      layer(H, g => starRiver(g, H, R), r0 + 3, 0);
    }
    S.onFeat = (x, y) => inShape(sh, x, y) && clr(H, x, y) > S.r0 + 1;
  }
  // 岩台側面的岩層線
  function strata(g, sh) {
    g.strokeStyle = "rgba(40,22,10,.35)"; g.lineWidth = 0.7;
    for (const [x, y, r] of sh.circles) for (const k of [0.45, 0.8]) { g.beginPath(); g.ellipse(x, y + 2, r, r, 0, Math.PI * 0.12, Math.PI * 0.88); g.save(); g.translate(0, k * 3); g.stroke(); g.restore(); }
  }
  function mossy(g, sh, R) {   // 岩台頂的苔斑與裂紋
    for (const [x, y, r] of sh.circles) {
      for (let i = 0; i < Math.round(r / 6); i++) { const a = R() * PI2, d = R() * r * 0.6, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; g.beginPath(); g.ellipse(px, py, 3 + R() * 4, 1.4 + R() * 1.4, 0, 0, PI2); g.fillStyle = R() < 0.5 ? "rgba(70,100,46,.5)" : "rgba(170,190,110,.5)"; g.fill(); }
      g.strokeStyle = "rgba(50,70,30,.4)"; g.lineWidth = 0.7; g.beginPath(); let px = x - r * 0.3, py = y - r * 0.1; g.moveTo(px, py); for (let k = 0; k < 3; k++) { px += 4 + R() * 5; py += (R() - 0.5) * 6; g.lineTo(px, py); } g.stroke();
    }
  }
  function waves(g, H, R) {   // 海面白浪紋
    g.lineCap = "round";
    for (let i = 0; i < 90; i++) { const x = R() * 300, y = H.gi.top + 8 + R() * 200, w = 4 + R() * 6; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 2, x, y); g.quadraticCurveTo(x + w / 2, y + 2, x + w, y); g.strokeStyle = i % 3 ? "rgba(255,255,255,.32)" : "rgba(200,246,255,.5)"; g.lineWidth = 0.9; g.stroke(); }
  }
  function cliffLines(g, H, R) {   // 斷崖面的直紋
    g.strokeStyle = "rgba(20,24,40,.35)"; g.lineWidth = 0.7;
    for (let i = 0; i < 160; i++) { const x = R() * 300, y = H.gi.top + R() * 220; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 1.5, y + 3 + R() * 4); g.stroke(); }
  }
  function clouds(g, H, R) {   // 谷底雲海（柔邊）
    for (let i = 0; i < 70; i++) { const x = R() * 310 - 5, y = H.gi.top + 10 + R() * 210, r = 9 + R() * 12, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, i % 3 ? "rgba(176,194,236,.8)" : "rgba(226,236,255,.85)"); gr.addColorStop(1, "rgba(170,186,226,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  }
  function lavaCrust(g, H, R) {   // 熔岩面上漂的黑殼
    const sh = H.gi.shape;
    for (let i = 0; i < 140; i++) {
      const x = R() * 300, y = H.gi.top + R() * 210; if (!inShape(sh, x, y, -7)) continue;
      const r = 2.5 + R() * 3.5; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * PI2 / 5 + R(); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.65); } g.closePath();
      g.fillStyle = "rgba(60,24,14,.75)"; g.fill(); g.strokeStyle = "rgba(255,200,90,.8)"; g.lineWidth = 0.6; g.stroke();
    }
  }
  function starRiver(g, H, R) {   // 星河裡的星
    const sh = H.gi.shape;
    for (let i = 0; i < 420; i++) {
      const x = R() * 300, y = H.gi.top + R() * 210; if (!inShape(sh, x, y, -3)) continue;
      const big = R() < 0.08, r = big ? 1.5 : 0.35 + R() * 0.7;
      g.beginPath(); g.arc(x, y, r, 0, PI2); g.fillStyle = big ? "#fff3c4" : (R() < 0.35 ? "rgba(255,226,150,.9)" : "rgba(220,240,255,.85)"); g.fill();
      if (big) { g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x + 3.5, y); g.moveTo(x, y - 3.5); g.lineTo(x, y + 3.5); g.strokeStyle = "rgba(255,246,210,.8)"; g.lineWidth = 0.5; g.stroke(); }
    }
    const sk = H.gi.streak;
    if (sk) {   // 星河主流：一條柔亮的星雲帶＋細亮線
      g.lineCap = g.lineJoin = "round";
      for (const [w, col] of [[34, "rgba(90,110,220,.35)"], [20, "rgba(120,170,255,.3)"], [9, "rgba(170,230,255,.32)"], [2.2, "rgba(220,250,255,.55)"]]) { g.beginPath(); sk.forEach(([x, y], i) => i ? g.lineTo(x, y + Math.sin(x * 0.07) * 3) : g.moveTo(x, y)); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
    }
  }

  // ═════ 塔位平台（舞台前緣的鋪石帶＋前緣擋土牆）
  function plaza(H) {
    const c = H.c, f = F(H), v = H.gv, S = H.gi, d = S.dais, P = H.P, ol = H.T.ol;
    const y0 = d.fy + d.ry + d.face - 4, y1 = S.top;
    c.fillStyle = f.lg(0, y0, 0, y1, [v.plaza[0], v.plaza[1]]); c.fillRect(0, y0, 300, y1 - y0);
    // 鋪石
    for (let row = 0, y = y0 + 2; y < y1 - 3; row++, y += 7) for (let x = -6 + (row & 1) * 7; x < 300; x += 14) { f.rr(x + 0.6, y + 0.6, 12.8, 5.8, 1.4); c.fillStyle = (row + ((x / 14) | 0)) % 3 ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.06)"; c.fill(); c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = 0.5; c.stroke(); }
    // 舞台下緣的陰影
    c.fillStyle = f.lg(0, y0, 0, y0 + 10, ["rgba(0,0,0,.28)", "rgba(0,0,0,0)"]); c.fillRect(0, y0, 300, 10);
    // 前緣擋土牆（塔位附近讓開）
    const wy = y1, gaps = P.slots.filter(([, sy]) => Math.abs(sy - wy) < 18).map(([sx]) => sx);
    for (let x = 0; x < 300; x += 12) {
      if (gaps.some(gx => Math.abs(gx - (x + 6)) < 20)) continue;
      f.rr(x + 0.3, wy - 1, 11.4, 6, 1.2); f.paint(f.lg(0, wy - 1, 0, wy + 5, [v.dais[1], v.dais[2]]), ol, 0.6);
      f.rr(x + 1, wy - 1.6, 10, 1.8, 0.8); c.fillStyle = v.daisTop; c.fill();
    }
  }

  // ═════ 舞台（上方：天空＋光芒＋兩側大剪影＋主題石台）
  function stage(H) {
    const c = H.c, f = F(H), v = H.gv, S = H.gi, B = S.B, ol = H.T.ol, vi = S.vi;
    const cx = B.x + B.w / 2, fy = B.y + B.h - 16, rx = Math.min(B.w / 2 + 22, 140), ry = 15, face = 7;
    S.dais = { cx, fy, rx, ry, face };
    const hz = fy - ry + 2;
    S.hz = hz;
    c.fillStyle = f.lg(0, 0, 0, hz + 14, [v.sky[2], v.sky[1], v.sky[0]]); c.fillRect(0, 0, 300, hz + 14);
    if (vi === 3 || vi === 0) { c.fillStyle = f.lg(0, 0, 0, hz + 14, [v.sky[0], v.sky[1], v.sky[2]]); c.globalAlpha = vi === 3 ? 0.25 : 0.55; c.fillRect(0, 0, 300, hz + 14); c.globalAlpha = 1; }
    rays(H, cx, fy - 46, hz);
    farScene(H, hz, cx, fy);
    c.fillStyle = f.lg(0, hz - 26, 0, hz + 6, ["rgba(255,255,255,0)", v.horizon]); c.fillRect(0, hz - 26, 300, 32);
    sideScene(H, hz, cx, fy);
    // 天地交界：融進平台
    c.fillStyle = f.lg(0, hz - 2, 0, hz + 20, ["rgba(0,0,0,0)", v.plaza[0]]); c.fillRect(0, hz - 2, 300, 22);
    plaza(H);
    for (const s of [-1, 1]) for (const k of [0.94, 0.7]) backProp(H, cx + s * rx * k, fy - ry * 0.55 - (k < 0.8 ? 2 : 0), k < 0.8 ? 0.85 : 1.05, s);
    dais(H);
  }
  function rays(H, x, y, hz) {   // 巨獸背後的放射光芒
    const c = H.c, f = F(H), v = H.gv;
    c.save(); c.beginPath(); c.rect(0, 0, 300, hz + 6); c.clip();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 16; i++) { const a0 = i * PI2 / 16 + 0.1, a1 = a0 + PI2 / 40; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a0) * 260, y + Math.sin(a0) * 260); c.lineTo(x + Math.cos(a1) * 260, y + Math.sin(a1) * 260); c.closePath(); c.fillStyle = f.rg(x, y, 10, 200, [v.ray.replace("A", 0.22), v.ray.replace("A", 0)]); c.fill(); }
    f.circ(x, y, 90); c.fillStyle = f.rg(x, y, 0, 90, [v.ray.replace("A", 0.4), v.ray.replace("A", 0)]); c.fill();
    c.restore();
  }

  // 遠景（地平線上、低對比）
  function farScene(H, hz, cx, fy) {
    const c = H.c, f = F(H), v = H.gv, R = H.R, vi = H.gi.vi, ol = H.T.ol;
    const ridge = (pts, fill, line) => { f.poly([[-6, hz + 6], ...pts, [306, hz + 6]]); f.paint(fill, null); if (line) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = line; c.lineWidth = 0.8; c.stroke(); } };
    if (vi === 0) {   // 夕陽＋遠方平頂山
      f.circ(cx + 70, hz - 40, 18); c.fillStyle = "rgba(255,246,214,.95)"; c.fill(); f.glow(cx + 70, hz - 40, 46, "rgba(255,226,160,A)", 0.55);
      ridge([[-6, hz - 26], [20, hz - 26], [26, hz - 40], [64, hz - 40], [70, hz - 22], [120, hz - 20], [128, hz - 34], [170, hz - 34], [176, hz - 18], [222, hz - 22], [230, hz - 44], [262, hz - 44], [268, hz - 24], [306, hz - 26]], v.far[0], "rgba(255,240,210,.6)");
      ridge([[-6, hz - 8], [50, hz - 14], [110, hz - 6], [180, hz - 12], [250, hz - 6], [306, hz - 12]], v.far[1]);
      for (let i = 0; i < 4; i++) { const x = 40 + i * 70, y = 16 + (i % 2) * 10; c.beginPath(); c.moveTo(x - 4, y); c.quadraticCurveTo(x - 2, y - 2, x, y); c.quadraticCurveTo(x + 2, y - 2, x + 4, y); c.strokeStyle = "rgba(90,50,40,.55)"; c.lineWidth = 0.8; c.stroke(); }
    } else if (vi === 1) {   // 海平線＋遠浪
      f.circ(cx - 84, hz - 44, 14); c.fillStyle = "rgba(255,255,255,.95)"; c.fill(); f.glow(cx - 84, hz - 44, 40, "rgba(255,255,255,A)", 0.55);
      for (let r = 0; r < 3; r++) { const y = hz - 20 + r * 8; c.beginPath(); c.moveTo(-6, hz + 8); for (let x = -6; x <= 306; x += 4) c.lineTo(x, y + Math.sin(x * 0.07 + r * 1.7) * 2.2); c.lineTo(306, hz + 8); c.closePath(); c.fillStyle = ["#9ad8e6", "#74c2da", "#54a8cc"][r]; c.fill(); c.beginPath(); for (let x = -6; x <= 306; x += 4) c.lineTo(x, y + Math.sin(x * 0.07 + r * 1.7) * 2.2); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 0.9; c.stroke(); }
      for (let i = 0; i < 5; i++) { const x = 30 + i * 60 + R() * 10, y = 14 + R() * 26; c.beginPath(); c.moveTo(x - 4, y); c.quadraticCurveTo(x - 2, y - 2.4, x, y); c.quadraticCurveTo(x + 2, y - 2.4, x + 4, y); c.strokeStyle = "rgba(40,70,90,.6)"; c.lineWidth = 0.8; c.stroke(); }
    } else if (vi === 2) {   // 暴風雲（上方暗、巨鷹背後裂開一道亮光）
      for (let i = 0; i < 11; i++) { const x = i * 30 - 6 + R() * 8, y = 6 + R() * 14, r = 18 + R() * 10; if (Math.abs(x - cx) < 60) continue; f.union([() => f.circ(x, y, r), () => f.circ(x + r * 0.9, y + 5, r * 0.75), () => f.circ(x - r * 0.8, y + 6, r * 0.65)], i % 2 ? "#6a7698" : "#5a6588", 0.9); f.circ(x, y + r * 0.5, r * 0.8); c.fillStyle = "rgba(200,214,240,.25)"; c.fill(); }
      ridge([[-6, hz - 14], [60, hz - 22], [110, hz - 10], [190, hz - 12], [250, hz - 24], [306, hz - 16]], v.far[1], "rgba(255,255,255,.6)");
    } else if (vi === 3) {   // 火光天空＋遠方火山
      f.glow(cx, hz - 20, 120, "rgba(255,200,120,A)", 0.35);
      const cone = (x, w, h, col) => { f.poly([[x - w, hz + 4], [x - w * 0.18, hz - h], [x + w * 0.18, hz - h], [x + w, hz + 4]]); f.paint(col, null); f.ell(x, hz - h, w * 0.18, 2.2); f.paint("#ffe08a", null); f.glow(x, hz - h, 20, "rgba(255,140,50,A)", 0.6); };
      cone(cx, 80, 30, "#d88a6c");
      for (let k = 0; k < 4; k++) { f.circ(cx - 6 + k * 8, hz - 40 - k * 10, 7 + k * 3); c.fillStyle = "rgba(120,80,70,.35)"; c.fill(); }
      ridge([[-6, hz - 8], [80, hz - 14], [150, hz - 6], [220, hz - 14], [306, hz - 8]], v.far[1]);
    } else {   // 星空＋星河之門
      for (let i = 0; i < 4; i++) { const x = 30 + i * 80, y = 18 + (i % 2) * 22, r = 44; f.circ(x, y, r); c.fillStyle = f.rg(x, y, 0, r, [i % 2 ? "rgba(255,226,250,.35)" : "rgba(220,255,255,.4)", "rgba(255,255,255,0)"]); c.fill(); }
      for (let i = 0; i < 70; i++) { const x = R() * 300, y = R() * (hz - 4); f.circ(x, y, 0.4 + R() * 0.8); c.fillStyle = "rgba(255,255,255,.9)"; c.fill(); }
      // 星河之門：巨獸背後的大石環
      const gy = fy - 52, grx = Math.min(112, H.gi.B.w / 2 + 8), gry = 58;
      c.save(); c.globalCompositeOperation = "lighter"; f.ell(cx, gy, grx - 6, gry - 6); c.fillStyle = f.rg(cx, gy, 0, grx, ["rgba(190,250,255,.5)", "rgba(120,160,255,.18)", "rgba(120,160,255,0)"]); c.fill(); c.restore();
      f.ell(cx, gy, grx + 1.5, gry + 1.5); c.strokeStyle = ol; c.lineWidth = 11; c.stroke();
      f.ell(cx, gy, grx, gry); c.strokeStyle = "#8c86c8"; c.lineWidth = 8; c.stroke();
      f.ell(cx, gy, grx - 2, gry - 2); c.strokeStyle = "#b2acea"; c.lineWidth = 2; c.stroke();
      for (let i = 0; i < 16; i++) { const a = i * PI2 / 16, x = cx + Math.cos(a) * grx, y = gy + Math.sin(a) * gry; f.circ(x, y, 1.6); f.paint(i % 4 ? "#bff6ff" : "#ffe08a", null); }
      c.save(); c.translate(258, 26); c.rotate(-0.3); f.ell(0, 0, 20, 5.5); f.paint(null, "rgba(255,226,140,.85)", 1.2); f.circ(0, 0, 8); f.paint(f.rg(-3, -3, 1, 9, ["#fff4d0", "#e1b86a"]), ol, 0.8); c.restore();
      f.circ(36, 22, 5); f.paint(f.rg(34, 20, 1, 6, ["#e8d6ff", "#9a7ad8"]), ol, 0.7);
      ridge([[-6, hz - 8], [60, hz - 16], [120, hz - 6], [190, hz - 14], [250, hz - 6], [306, hz - 14]], "#6a74c4", "rgba(230,250,255,.55)");
    }
  }
  // 兩側大剪影（描邊、框住巨獸；只畫在畫面左右，不擋中間）
  function sideScene(H, hz, cx, fy) {
    const c = H.c, f = F(H), v = H.gv, R = H.R, vi = H.gi.vi, ol = H.T.ol, olw = H.T.olw;
    const base = hz + 10;
    if (vi === 0) {   // 平頂岩柱＋岩層
      const butte = (x, w, h, s) => {
        const top = base - h;
        f.poly([[x - w, base], [x - w * 0.86, top + 8], [x - w * 0.7, top], [x + w * 0.7, top], [x + w * 0.86, top + 8], [x + w, base]]); f.paint(f.lg(x - w, 0, x + w, 0, s > 0 ? [v.mid[1], v.mid[0]] : [v.mid[0], v.mid[1]]), ol, olw);
        for (let k = 1; k < 4; k++) { const y = top + k * h / 4.2; c.beginPath(); c.moveTo(x - w * (0.72 + k * 0.05), y); c.lineTo(x + w * (0.72 + k * 0.05), y + (R() - 0.5) * 3); c.strokeStyle = "rgba(50,24,14,.4)"; c.lineWidth = 0.8; c.stroke(); }
        f.poly([[x - w * 0.7, top], [x + w * 0.7, top], [x + w * 0.66, top + 3], [x - w * 0.66, top + 3]]); f.paint("#d4a074", null);
        for (let i = 0; i < 3; i++) { const px = x - w * 0.5 + i * w * 0.45; f.ell(px, top + 0.5, 3.4, 1.6); f.paint("#7a9a52", ol, 0.5); }
      };
      butte(14, 26, 74, -1); butte(286, 26, 80, 1); butte(46, 14, 40, -1); butte(256, 14, 44, 1);
    } else if (vi === 1) {   // 左：捲起的大浪；右：海蝕拱門＋岩柱
      const wx = 8, wy = base;
      c.beginPath(); c.moveTo(-6, wy); c.lineTo(-6, wy - 60); c.quadraticCurveTo(20, wy - 92, 54, wy - 72); c.quadraticCurveTo(66, wy - 62, 58, wy - 50); c.quadraticCurveTo(50, wy - 62, 36, wy - 56); c.quadraticCurveTo(26, wy - 46, 40, wy - 30); c.quadraticCurveTo(52, wy - 14, 72, wy); c.closePath();
      f.paint(f.lg(0, wy - 90, 0, wy, ["#7ad0e2", "#3a9cc4", "#2a7aa6"]), ol, olw * 1.1);
      c.beginPath(); c.moveTo(-6, wy - 62); c.quadraticCurveTo(20, wy - 90, 52, wy - 72); c.strokeStyle = "#ffffff"; c.lineWidth = 3; c.lineCap = "round"; c.stroke();
      for (let i = 0; i < 6; i++) { f.circ(54 - i * 3 + R() * 2, wy - 72 + i * 2 - R() * 4, 2 + R() * 1.6); f.paint("#ffffff", ol, 0.5); }
      for (const [x, y] of [[20, wy - 40], [10, wy - 24], [30, wy - 18]]) { c.beginPath(); c.moveTo(x - 6, y); c.quadraticCurveTo(x, y - 4, x + 6, y); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 1; c.stroke(); }
      // 拱門
      const ax = 268;
      c.beginPath(); c.moveTo(ax - 30, base); c.lineTo(ax - 28, base - 46); c.quadraticCurveTo(ax - 18, base - 66, ax + 2, base - 62); c.quadraticCurveTo(ax + 26, base - 58, ax + 36, base - 40); c.lineTo(ax + 38, base); c.lineTo(ax + 18, base); c.lineTo(ax + 16, base - 30); c.quadraticCurveTo(ax + 4, base - 44, ax - 8, base - 30); c.lineTo(ax - 10, base); c.closePath();
      f.paint(f.lg(ax - 30, 0, ax + 38, 0, [v.mid[0], v.mid[1]]), ol, olw);
      c.beginPath(); c.moveTo(ax - 26, base - 50); c.quadraticCurveTo(ax - 14, base - 62, ax + 4, base - 59); c.strokeStyle = "rgba(220,250,255,.45)"; c.lineWidth = 1.4; c.stroke();
      for (let i = 0; i < 3; i++) { f.ell(ax - 20 + i * 18, base - 2, 8, 2); f.paint("rgba(255,255,255,.85)", null); }
      f.poly([[226, base], [228, base - 26], [234, base - 32], [240, base - 24], [242, base]]); f.paint(f.lg(226, 0, 242, 0, [v.mid[0], v.mid[1]]), ol, olw);
    } else if (vi === 2) {   // 兩側尖峭岩峰＋閃電
      const spire = (x, w, h, lean) => {
        f.poly([[x - w, base], [x - w * 0.5, base - h * 0.55], [x + lean - 2, base - h], [x + lean + 3, base - h + 4], [x + w * 0.6, base - h * 0.45], [x + w, base]]); f.paint(f.lg(x - w, 0, x + w, 0, [v.mid[0], v.mid[1]]), ol, olw);
        c.beginPath(); c.moveTo(x + lean - 2, base - h); c.lineTo(x - w * 0.5, base - h * 0.55); c.strokeStyle = "rgba(220,232,255,.5)"; c.lineWidth = 1.2; c.stroke();
      };
      spire(10, 24, 96, 4); spire(40, 14, 54, -2); spire(292, 24, 100, -4); spire(262, 14, 58, 2);
      const bolt = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = "rgba(150,220,255,.55)"; c.lineWidth = 4; c.lineJoin = "round"; c.stroke(); c.strokeStyle = "#e8f8ff"; c.lineWidth = 1.4; c.stroke(); };
      bolt([[66, 0], [58, 18], [68, 20], [54, 44], [62, 46], [50, 66]]); bolt([[238, 0], [246, 14], [236, 18], [250, 38], [242, 40], [252, 58]]);
      f.glow(54, 60, 18, "rgba(190,236,255,A)", 0.5); f.glow(250, 52, 18, "rgba(190,236,255,A)", 0.5);
    } else if (vi === 3) {   // 兩側噴發火山＋熔岩瀑
      const volcano = (x, w, h, s) => {
        const top = base - h;
        f.poly([[x - w, base], [x - w * 0.22, top], [x + w * 0.22, top], [x + w, base]]); f.paint(f.lg(x - w, 0, x + w, 0, s > 0 ? [v.mid[1], v.mid[0]] : [v.mid[0], v.mid[1]]), ol, olw);
        f.ell(x, top, w * 0.22, 3); f.paint("#ffd46e", ol, 0.8);
        for (const dx of [-0.1, 0.12]) { c.beginPath(); c.moveTo(x + dx * w, top + 1); c.quadraticCurveTo(x + dx * w * 3, top + h * 0.5, x + dx * w * 5, base); c.strokeStyle = ol; c.lineWidth = 4.2; c.lineCap = "round"; c.stroke(); c.strokeStyle = "#ff8a2a"; c.lineWidth = 2.6; c.stroke(); c.strokeStyle = "#ffe08a"; c.lineWidth = 0.9; c.stroke(); }
        f.glow(x, top - 4, 30, "rgba(255,150,60,A)", 0.7);
        for (let k = 0; k < 5; k++) { f.circ(x + (k % 2 ? 6 : -4) + k * s * 3, top - 10 - k * 9, 5 + k * 2.4); c.fillStyle = k < 2 ? "rgba(90,60,56,.85)" : "rgba(120,90,86,.55)"; c.fill(); }
        for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.35; f.circ(x + Math.cos(a) * (12 + k * 3), top + Math.sin(a) * (12 + k * 3), 1.6); f.paint("#ffb040", null); }
      };
      volcano(18, 40, 82, -1); volcano(284, 40, 88, 1);
    } else {   // 兩側浮空晶石島
      const isle = (x, y, w, s) => {
        f.poly([[x - w, y], [x - w * 0.6, y + w * 0.5], [x - w * 0.1, y + w * 1.1], [x + w * 0.4, y + w * 0.6], [x + w, y]]); f.paint(f.lg(0, y, 0, y + w, ["#5a56a8", "#2e2c6a"]), ol, olw);
        f.ell(x, y, w, w * 0.28); f.paint(f.lg(x - w, 0, x + w, 0, ["#9a94dc", "#6e68b4"]), ol, olw);
        for (const [dx, h] of [[-0.4, 18], [0, 28], [0.4, 14]]) { const px = x + dx * w * s; f.poly([[px - 3.5, y], [px - 2.4, y - h * 0.8], [px, y - h], [px + 2.4, y - h * 0.8], [px + 3.5, y]]); f.paint(f.lg(px - 4, 0, px + 4, 0, ["#e0fcff", "#8ad6f4", "#5a8ad8"]), ol, 0.8); }
        f.glow(x, y - 14, 22, "rgba(170,240,255,A)", 0.5);
      };
      isle(18, base - 46, 20, 1); isle(282, base - 56, 22, -1); isle(48, base - 12, 11, 1); isle(254, base - 16, 12, -1);
    }
  }
  // 石台（每個變體加自己的紋樣）
  function dais(H) {
    const c = H.c, f = F(H), v = H.gv, S = H.gi, d = S.dais, ol = H.T.ol, vi = S.vi, R = H.R;
    const { cx, fy, rx, ry, face } = d;
    if (vi === 1) { f.ell(cx, fy + 3, rx + 16, ry + 6); f.paint(f.rg(cx, fy + 3, rx * 0.6, rx + 16, ["#7fd0e0", "#3c9cc4"]), ol, 1); f.ell(cx, fy + 3, rx + 8, ry + 3.4); f.paint(null, "rgba(255,255,255,.85)", 1.6); }
    if (vi === 3) { f.ell(cx, fy + 4, rx + 12, ry + 5); f.paint(f.rg(cx, fy + 4, rx * 0.6, rx + 12, ["#ecb85a", "#d85a1a", "#7a2410"]), ol, 1); }
    if (vi === 4) { c.save(); c.globalCompositeOperation = "lighter"; f.ell(cx, fy + 6, rx + 14, ry + 6); c.fillStyle = f.rg(cx, fy + 6, rx * 0.5, rx + 14, ["rgba(150,230,255,.5)", "rgba(150,230,255,0)"]); c.fill(); c.restore(); }
    f.shadow(cx + 4, fy + ry + face, rx + 6, ry * 0.7, 0.4);
    c.beginPath(); c.ellipse(cx, fy + face, rx, ry, 0, 0, Math.PI); c.lineTo(cx - rx, fy); c.ellipse(cx, fy, rx, ry, 0, Math.PI, 0, true); c.closePath();
    f.paint(f.lg(cx - rx, 0, cx + rx, 0, [v.dais[1], v.dais[2], v.dais[1]]), ol, H.T.olw * 1.1);
    for (let i = 1; i < 14; i++) { const a = Math.PI * i / 14, x = cx - Math.cos(a) * rx; c.beginPath(); c.moveTo(x, fy + Math.sin(a) * ry); c.lineTo(x, fy + face + Math.sin(a) * ry); c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 0.6; c.stroke(); }
    if (vi === 3) for (let i = 0; i < 6; i++) { const a = Math.PI * (0.12 + i * 0.15), x = cx - Math.cos(a) * rx * 0.98, y = fy + Math.sin(a) * ry; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.6, y + face + 1); c.strokeStyle = "#ff8a2a"; c.lineWidth = 1.2; c.stroke(); }   // 熔岩滴
    f.ell(cx, fy, rx, ry); f.paint(f.rg(cx, fy - 2, 4, rx, [v.daisTop, v.dais[0], v.dais[1]]), ol, H.T.olw * 1.1);
    f.ell(cx, fy, rx * 0.86, ry * 0.8); f.paint(null, "rgba(0,0,0,.22)", 0.8);
    for (let i = 0; i < 20; i++) { const a = i * PI2 / 20; c.beginPath(); c.moveTo(cx + Math.cos(a) * rx * 0.86, fy + Math.sin(a) * ry * 0.8); c.lineTo(cx + Math.cos(a) * rx, fy + Math.sin(a) * ry); c.strokeStyle = "rgba(0,0,0,.2)"; c.lineWidth = 0.6; c.stroke(); }
    // 變體紋樣
    if (vi === 0) {   // 龜甲六角紋
      c.save(); f.ell(cx, fy, rx * 0.84, ry * 0.78); c.clip();
      for (let row = -2; row <= 2; row++) for (let k = -7; k <= 7; k++) { const x = cx + k * 16 + (row & 1) * 8, y = fy + row * 5.2; c.beginPath(); for (let j = 0; j < 6; j++) { const a = j * PI2 / 6 + Math.PI / 6; c.lineTo(x + Math.cos(a) * 7.6, y + Math.sin(a) * 2.9); } c.closePath(); c.strokeStyle = "rgba(90,70,40,.45)"; c.lineWidth = 0.7; c.stroke(); }
      c.restore();
      for (let i = 0; i < 6; i++) { const a = Math.PI * (0.12 + i * 0.15), x = cx + Math.cos(a) * rx * 0.93, y = fy + Math.sin(a) * ry * 0.9; f.ell(x, y, 3.4, 1.5); f.paint("#6a9a4e", null); }
    } else if (vi === 1) {   // 台緣珊瑚與浪花
      for (let i = 0; i < 6; i++) { const a = PI2 * i / 6 + 0.3, x = cx + Math.cos(a) * rx * 0.93, y = fy + Math.sin(a) * ry * 0.9; f.ell(x, y, 2.6, 1.2); f.paint("rgba(255,255,255,.8)", null); }
      for (const s of [-1, 1]) { const x = cx + s * rx * 0.9, y = fy + 2; for (const [dx, col] of [[-2, "#ff8a8a"], [2, "#ffb07a"]]) { c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + dx - 2, y - 5, x + dx + s, y - 9); c.strokeStyle = ol; c.lineWidth = 3; c.lineCap = "round"; c.stroke(); c.strokeStyle = col; c.lineWidth = 1.6; c.stroke(); } }
    } else if (vi === 2) {   // 巨巢枝條圈
      for (let i = 0; i < 46; i++) { const a = R() * PI2, r0 = 0.74 + R() * 0.2, x = cx + Math.cos(a) * rx * r0, y = fy + Math.sin(a) * ry * r0, L = 6 + R() * 7, t = a + Math.PI / 2 + (R() - 0.5) * 0.8; c.beginPath(); c.moveTo(x - Math.cos(t) * L / 2, y - Math.sin(t) * L / 4); c.lineTo(x + Math.cos(t) * L / 2, y + Math.sin(t) * L / 4); c.strokeStyle = ol; c.lineWidth = 2.2; c.lineCap = "round"; c.stroke(); c.strokeStyle = i % 3 ? "#9a7a52" : "#c8a676"; c.lineWidth = 1; c.stroke(); }
      for (const [dx, dy] of [[-0.55, 0.3], [0.6, 0.15]]) { c.save(); c.translate(cx + dx * rx, fy + dy * ry); c.rotate(dx); f.ell(0, 0, 5, 1.5); f.paint("#f2ead8", ol, 0.5); c.restore(); }
    } else if (vi === 3) {   // 台面熔岩裂縫
      for (let i = 0; i < 7; i++) { const a = PI2 * i / 7 + 0.3; c.beginPath(); c.moveTo(cx + Math.cos(a) * rx * 0.66, fy + Math.sin(a) * ry * 0.62); c.lineTo(cx + Math.cos(a + 0.12) * rx * 0.8, fy + Math.sin(a + 0.12) * ry * 0.76); c.lineTo(cx + Math.cos(a) * rx * 0.95, fy + Math.sin(a) * ry * 0.92); c.strokeStyle = "rgba(255,120,40,.5)"; c.lineWidth = 2.4; c.stroke(); c.strokeStyle = "#ffd46e"; c.lineWidth = 0.8; c.stroke(); }
    } else {   // 星座連線
      const pts = []; for (let i = 0; i < 9; i++) { const a = PI2 * i / 9 + 0.2, k = i % 2 ? 0.74 : 0.9; pts.push([cx + Math.cos(a) * rx * k, fy + Math.sin(a) * ry * k]); }
      c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.strokeStyle = "rgba(255,226,140,.55)"; c.lineWidth = 0.6; c.stroke();
      for (const [x, y] of pts) f.star(x, y, 1.6, "#ffe08a");
    }
    // 符文圈（巨獸站位）
    f.ell(cx, fy, rx * 0.62, ry * 0.58); f.paint(null, v.runeInk, 1.3);
    f.ell(cx, fy, rx * 0.5, ry * 0.46); f.paint(null, v.runeInk, 0.6);
    for (let i = 0; i < 12; i++) { const a = i * PI2 / 12, x = cx + Math.cos(a) * rx * 0.56, y = fy + Math.sin(a) * ry * 0.52; f.rr(x - 1.4, y - 0.7, 2.8, 1.4, 0.4); c.fillStyle = v.runeInk; c.fill(); }
    c.save(); c.globalCompositeOperation = "lighter"; f.ell(cx, fy, rx * 0.62, ry * 0.58); c.fillStyle = f.rg(cx, fy, 0, rx * 0.62, [v.rune.replace("A", .45), v.rune.replace("A", 0)]); c.fill(); c.restore();
    for (let k = 0; k < 2; k++) { f.rr(cx - 16 + k * 2, fy + ry - 1 + k * 3.4, 32 - k * 4, 3.6, 0.8); f.paint(k ? v.dais[1] : v.dais[0], ol, 0.6); }
    for (const s of [-1, 1]) brazier(H, cx + s * rx * 0.78, fy + ry * 0.62);
    c.save(); c.globalCompositeOperation = "lighter"; f.circ(cx, fy - 10, 70); c.fillStyle = f.rg(cx, fy - 10, 0, 70, [v.glow.replace("A", .22), v.glow.replace("A", 0)]); c.fill(); c.restore();
  }
  function brazier(H, x, y) {
    const c = H.c, f = F(H), v = H.gv, ol = H.T.ol;
    f.glow(x, y - 9, 13, v.glow, 0.45);
    f.rr(x - 2.6, y - 6, 5.2, 6.4, 0.8); f.paint(f.lg(x - 3, 0, x + 3, 0, [v.dais[0], v.dais[2]]), ol, 0.7);
    c.beginPath(); c.moveTo(x - 4, y - 9); c.lineTo(x + 4, y - 9); c.lineTo(x + 2.4, y - 6); c.lineTo(x - 2.4, y - 6); c.closePath(); f.paint("#2a2420", ol, 0.7);
    c.beginPath(); c.moveTo(x - 3, y - 9); c.quadraticCurveTo(x - 2.6, y - 13, x, y - 15.5); c.quadraticCurveTo(x + 2.8, y - 12.5, x + 3, y - 9); c.closePath(); f.paint(v.glow.replace("A", 1), ol, 0.5);
    f.ell(x, y - 10.4, 1, 1.6); f.paint("#ffffff", null);
    H.gi.fires.push([x, y - 11]);
  }
  // 舞台左右的地標
  function backProp(H, x, y, s, side) {
    const c = H.c, f = F(H), v = H.gv, vi = H.gi.vi, ol = H.T.ol;
    f.shadow(x + 2, y + 1, 7 * s, 2.4 * s, 0.35);
    if (vi === 0) {   // 方尖石碑＋沙漏
      f.poly([[x - 5 * s, y], [x - 3.6 * s, y - 30 * s], [x, y - 36 * s], [x + 3.6 * s, y - 30 * s], [x + 5 * s, y]]); f.paint(f.lg(x - 5 * s, 0, x + 5 * s, 0, [v.dais[0], v.dais[2]]), ol, H.T.olw);
      c.beginPath(); c.moveTo(x - 2 * s, y - 22 * s); c.lineTo(x + 2 * s, y - 22 * s); c.lineTo(x - 2 * s, y - 14 * s); c.lineTo(x + 2 * s, y - 14 * s); c.closePath(); f.paint(v.accent, ol, 0.6);
    } else if (vi === 1) {   // 珊瑚柱
      for (const [dx, h, col] of [[-3, 26, "#ff8a8a"], [3, 20, "#ffb07a"]]) { c.beginPath(); c.moveTo(x + dx * s, y); c.quadraticCurveTo(x + dx * s - 3, y - h * s * 0.5, x + dx * s, y - h * s); c.strokeStyle = ol; c.lineWidth = 5 * s; c.lineCap = "round"; c.stroke(); c.strokeStyle = col; c.lineWidth = 3 * s; c.stroke(); for (const k of [0.4, 0.7]) { c.beginPath(); c.moveTo(x + dx * s - 1, y - h * s * k); c.lineTo(x + dx * s - 6 * s * side, y - h * s * k - 6 * s); c.strokeStyle = ol; c.lineWidth = 3.4 * s; c.stroke(); c.strokeStyle = col; c.lineWidth = 1.8 * s; c.stroke(); } }
    } else if (vi === 2) {   // 避雷石尖
      f.poly([[x - 5 * s, y], [x - 2 * s, y - 32 * s], [x + 1 * s, y - 38 * s], [x + 3 * s, y - 30 * s], [x + 5 * s, y]]); f.paint(f.lg(x - 5 * s, 0, x + 5 * s, 0, [v.dais[0], v.dais[2]]), ol, H.T.olw);
      c.beginPath(); c.moveTo(x + 1 * s, y - 38 * s); c.lineTo(x + 1 * s, y - 46 * s); c.strokeStyle = "#e8eef8"; c.lineWidth = 1.2; c.stroke(); f.glow(x + 1 * s, y - 46 * s, 8, v.glow, 0.8);
    } else if (vi === 3) {   // 鍛造煙囪
      f.rr(x - 5 * s, y - 28 * s, 10 * s, 28 * s, 1); f.paint(f.lg(x - 5 * s, 0, x + 5 * s, 0, [v.dais[0], v.dais[2]]), ol, H.T.olw);
      f.rr(x - 6.5 * s, y - 31 * s, 13 * s, 4 * s, 1); f.paint(v.dais[1], ol, 0.8);
      f.rr(x - 2.4 * s, y - 12 * s, 4.8 * s, 6 * s, 1); f.paint("#ff8a2a", ol, 0.6); f.glow(x, y - 9 * s, 10, v.glow, 0.6);
    } else {   // 水晶方尖碑＋星
      f.poly([[x - 4.5 * s, y], [x - 3 * s, y - 28 * s], [x, y - 34 * s], [x + 3 * s, y - 28 * s], [x + 4.5 * s, y]]); f.paint(f.lg(x - 5 * s, 0, x + 5 * s, 0, ["#c8f4ff", "#7aa8e0", "#4a5aa8"]), ol, H.T.olw);
      f.star(x, y - 40 * s, 3.6 * s, v.accent); f.glow(x, y - 40 * s, 10, "rgba(255,226,140,A)", 0.6);
    }
  }

  // ═════ 路面（整條重畫成變體色）
  function posDir(rt, d) {
    for (const g of rt.seg) if (d <= g.s + g.L) { const t = (d - g.s) / g.L; return { x: g.x1 + (g.x2 - g.x1) * t, y: g.y1 + (g.y2 - g.y1) * t, dx: (g.x2 - g.x1) / g.L, dy: (g.y2 - g.y1) / g.L }; }
    const g = rt.seg[rt.seg.length - 1]; return { x: g.x2, y: g.y2, dx: (g.x2 - g.x1) / g.L, dy: (g.y2 - g.y1) / g.L };
  }
  function road(H) {
    const c = H.c, f = F(H), P = H.P, R = H.R, r = H.gv.road;
    const stroke = (w, col, dy) => { for (const rt of P.routes) { c.beginPath(); rt.path.forEach(([x, y], i) => i ? c.lineTo(x, y + (dy || 0)) : c.moveTo(x, y + (dy || 0))); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } };
    c.save(); c.lineJoin = "round"; c.lineCap = "round";
    stroke(33, r.shadow, 3); stroke(29.5, r.edge); stroke(25, r.fill); stroke(13, r.center);
    const done = [];
    for (const rt of P.routes) for (let d = 4; d < rt.len; d += 5.5) {
      const p = posDir(rt, d); if (p.x < -2 || p.x > 302 || p.y > 402) continue;
      if (done.some(q => HY(q[0] - p.x, q[1] - p.y) < 3)) continue; done.push([p.x, p.y]);
      const off = (R() - 0.5) * 16, x = p.x - p.dy * off, y = p.y + p.dx * off, w = 3.4 + R() * 2, h = 2.3 + R() * 1.2;
      f.rr(x - w / 2, y - h / 2, w, h, 1.2); f.paint(R() < 0.5 ? r.peb[0] : r.peb[1], "rgba(20,14,10,.45)", 0.5);
    }
    // 路緣草叢（只長在乾地上）
    const S = H.gi;
    for (const rt of P.routes) for (let d = 2; d < rt.len; d += 6) {
      const p = posDir(rt, d);
      for (const sg of [-1, 1]) { if (R() < 0.62) continue; const x = p.x - p.dy * sg * 13.5, y = p.y + p.dx * sg * 13.5; if (P.distRoad(x, y) < 12.5 || y < S.top) continue; f.tuftBig(x + (R() - .5) * 3, y + 1.5, 0.6 + R() * 0.35, R); }
    }
    c.restore();
  }

  // ═════ 出怪口
  function entrance(H, e) {
    const c = H.c, f = F(H), v = H.gv, ol = H.T.ol, S = H.gi;
    if (S.ents.some(q => HY(q[0] - e.x, q[1] - e.y) < 6)) return true;
    S.ents.push([e.x, e.y]);
    if (e.x > 2 && e.x < 298) {   // 舞台前緣中央的巨獸門：從石台階梯下來
      const d = S.dais, top = d.fy + d.ry + d.face - 2, x = e.x;
      c.fillStyle = f.lg(0, top, 0, e.y, [v.dais[1], H.gv.road.fill]); f.rr(x - 13, top, 26, e.y - top + 2, 2); c.fill();
      for (let y = top + 2; y < e.y - 2; y += 4) { f.rr(x - 12.5, y, 25, 3.4, 0.6); f.paint(((y / 4) | 0) % 2 ? v.dais[0] : v.daisTop, ol, 0.55); }
      for (const s of [-1, 1]) { const px = x + s * 16; f.rr(px - 3, top - 4, 6, e.y - top + 2, 1); f.paint(f.lg(px - 3, 0, px + 3, 0, [v.dais[0], v.dais[2]]), ol, 0.8); f.circ(px, top - 5.5, 2.6); f.paint(v.glow.replace("A", 1), ol, 0.6); f.glow(px, top - 5.5, 9, v.glow, 0.6); }
      return true;
    }
    // 畫面左右邊的裂口
    const L = e.side === "L", x0 = L ? 0 : 300, dir = L ? 1 : -1, y = e.y, vi = S.vi;
    c.fillStyle = f.lg(x0, 0, x0 + dir * 34, 0, [vi === 1 ? "rgba(10,40,60,.85)" : "rgba(10,6,16,.88)", "rgba(10,6,16,0)"]); c.fillRect(L ? 0 : 266, y - 18, 34, 36);
    f.glow(x0 + dir * 6, y, 24, v.glow, 0.45);
    for (const sg of [-1, 1]) {
      const by = y + sg * 21, bx = x0 + dir * 10;
      if (H.P.slotNear(bx, by, 16)) continue;
      f.poly([[bx - 11, by + 5], [bx - 8, by - 6], [bx - 1, by - 10], [bx + 7, by - 6], [bx + 11, by + 5]]); f.paint(f.lg(bx - 11, 0, bx + 11, 0, [v.dais[0], v.dais[2]]), ol, H.T.olw);
      f.poly([[bx - 8, by - 6], [bx - 1, by - 10], [bx + 7, by - 6], [bx, by - 3]]); f.paint(v.daisTop, null);
    }
    if (vi === 3) { c.beginPath(); c.moveTo(x0, y - 4); c.lineTo(x0 + dir * 10, y + 2); c.lineTo(x0 + dir * 4, y + 9); c.strokeStyle = "#ff8a2a"; c.lineWidth = 1.4; c.stroke(); }
    if (vi === 4) for (let i = 0; i < 4; i++) f.star(x0 + dir * (4 + i * 5), y - 8 + (i % 2) * 14, 1.3, "#ffe08a");
    if (vi === 1) for (let i = 0; i < 3; i++) { f.ell(x0 + dir * (6 + i * 6), y + 14 - i * 3, 3, 1.3); f.paint("rgba(255,255,255,.8)", null); }
    S.occ.push([x0 + dir * 10, y - 21, 14], [x0 + dir * 10, y + 21, 14]);
    const lx = L ? 46 : 254, ly = y + 34;
    if (H.P.distRoad(lx, ly) >= 14 && !H.P.slotNear(lx, ly, 20)) { f.label(lx, ly, v.side, 6.2 * (ART.textK || 1)); S.occ.push([lx - 14, ly + 4, 11], [lx + 14, ly + 4, 11], [lx, ly + 4, 11]); }
    return true;
  }

  // ═════ 地標大件（放在最開闊的空地）＋散佈裝飾
  function bigSpot(H, need, wantFeat) {
    const S = H.gi; let best = null;
    for (let y = S.top + 14; y < 366; y += 4) for (let x = 14; x <= 286; x += 4) {
      if (wantFeat != null && S.onFeat(x, y) !== wantFeat) continue;
      let d = clr(H, x, y); for (const q of S.occ) d = Math.min(d, HY(q[0] - x, q[1] - y) - q[2]);
      if (d >= need && (!best || d > best[2])) best = [x, y, d];
    }
    return best;
  }
  function landmark(H, x, y, n) {
    const c = H.c, f = F(H), v = H.gv, vi = H.gi.vi, ol = H.T.ol, olw = H.T.olw, R = H.R;
    if (vi === 0) {   // 龜甲圓頂遺跡（世界地圖同款）
      f.shadow(x + 2, y + 1, 20, 5, 0.4);
      c.beginPath(); c.ellipse(x, y, 18, 15, 0, Math.PI, 0); c.closePath(); f.paint(f.lg(x - 18, 0, x + 18, 0, ["#8aa060", "#5e7a44"]), ol, olw);
      for (const [dx, dy] of [[-9, -5], [0, -10], [9, -5], [-4, -2], [5, -2]]) { c.beginPath(); for (let j = 0; j < 6; j++) { const a = j * PI2 / 6; c.lineTo(x + dx + Math.cos(a) * 4, y + dy + Math.sin(a) * 3); } c.closePath(); f.paint("rgba(180,200,120,.5)", "rgba(40,50,24,.6)", 0.6); }
      f.rr(x - 4.5, y - 9, 9, 9, 3); f.paint("#2a2014", ol, 0.8);
      f.rr(x - 20, y - 1.5, 40, 3, 1); f.paint(v.dais[1], ol, 0.7);
    } else if (vi === 1 && n) {   // 海蝕拱門（世界地圖同款）
      f.ell(x, y + 1, 20, 4); f.paint("rgba(255,255,255,.7)", null);
      c.beginPath(); c.moveTo(x - 18, y + 1); c.lineTo(x - 16, y - 18); c.quadraticCurveTo(x - 8, y - 30, x + 4, y - 27); c.quadraticCurveTo(x + 16, y - 24, x + 18, y - 12); c.lineTo(x + 18, y + 1); c.lineTo(x + 9, y + 1); c.lineTo(x + 8, y - 10); c.quadraticCurveTo(x, y - 18, x - 7, y - 10); c.lineTo(x - 8, y + 1); c.closePath();
      f.paint(f.lg(x - 18, 0, x + 18, 0, [v.mid[0], v.mid[1]]), ol, olw);
      c.beginPath(); c.moveTo(x - 14, y - 20); c.quadraticCurveTo(x - 6, y - 27, x + 3, y - 25); c.strokeStyle = "rgba(220,250,255,.5)"; c.lineWidth = 1.2; c.stroke();
      for (const dx of [-13, 13]) { f.ell(x + dx, y + 1, 6, 1.6); f.paint("rgba(255,255,255,.9)", null); }
    } else if (vi === 1) {   // 巨鯨尾鰭破浪
      f.ell(x, y + 2, 16, 4); f.paint("rgba(255,255,255,.75)", null);
      c.beginPath(); c.moveTo(x - 4, y + 2); c.quadraticCurveTo(x - 3, y - 10, x - 1, y - 16); c.quadraticCurveTo(x - 12, y - 18, x - 18, y - 28); c.quadraticCurveTo(x - 6, y - 26, x, y - 20); c.quadraticCurveTo(x + 6, y - 26, x + 18, y - 28); c.quadraticCurveTo(x + 12, y - 18, x + 1, y - 16); c.quadraticCurveTo(x + 3, y - 10, x + 4, y + 2); c.closePath();
      f.paint(f.lg(x - 18, 0, x + 18, 0, ["#3a5a86", "#243c62"]), ol, olw);
      c.beginPath(); c.moveTo(x - 16, y - 26); c.quadraticCurveTo(x - 8, y - 22, x, y - 19); c.strokeStyle = "rgba(200,230,255,.5)"; c.lineWidth = 1; c.stroke();
      for (let i = 0; i < 6; i++) { f.circ(x - 14 + i * 5.6, y - 30 - (i % 2) * 3, 1 + R()); f.paint("rgba(255,255,255,.9)", null); }
    } else if (vi === 2) {   // 浮空避雷石柱
      f.ell(x, y + 4, 12, 3); c.fillStyle = "rgba(10,14,30,.35)"; c.fill();
      f.poly([[x - 10, y - 8], [x + 10, y - 8], [x + 6, y], [x + 1, y + 6], [x - 5, y]]); f.paint(f.lg(0, y - 8, 0, y + 6, ["#6a7490", "#3a4260"]), ol, olw);
      f.poly([[x - 5, y - 8], [x - 3, y - 34], [x + 1, y - 40], [x + 4, y - 32], [x + 5, y - 8]]); f.paint(f.lg(x - 5, 0, x + 5, 0, ["#b6c0d2", "#6a7490"]), ol, olw);
      f.ell(x, y - 8, 10, 2.6); f.paint("#9aa6bc", ol, 0.8);
      c.beginPath(); c.moveTo(x + 1, y - 40); c.lineTo(x + 1, y - 50); c.strokeStyle = "#eef4ff"; c.lineWidth = 1.2; c.stroke(); f.glow(x + 1, y - 50, 12, "rgba(170,230,255,A)", 0.85);
      c.beginPath(); c.moveTo(x + 1, y - 48); c.lineTo(x - 5, y - 42); c.lineTo(x - 1, y - 41); c.lineTo(x - 6, y - 34); c.strokeStyle = "#dff6ff"; c.lineWidth = 0.9; c.stroke();
    } else if (vi === 3 && n) {   // 玄武岩柱群＋熔岩光
      f.shadow(x + 2, y + 1, 16, 4, 0.45); f.glow(x, y - 4, 18, "rgba(255,120,40,A)", 0.35);
      for (const [dx, h] of [[-9, 14], [-3, 24], [3, 19], [9, 12], [0, 8]]) { const bx = x + dx, by = y + (dx === 0 ? 2 : 0); f.rr(bx - 3, by - h, 6, h, 0.6); f.paint(f.lg(bx - 3, 0, bx + 3, 0, ["#7a6a70", "#3e333c"]), ol, 0.8); c.beginPath(); for (let j = 0; j < 6; j++) { const a = j * PI2 / 6; c.lineTo(bx + Math.cos(a) * 3, by - h + Math.sin(a) * 1.3); } c.closePath(); f.paint("#a0909a", ol, 0.5); }
    } else if (vi === 3) {   // 小火山口（冒煙）
      f.shadow(x + 2, y + 1, 18, 4.5, 0.45);
      f.poly([[x - 18, y], [x - 6, y - 16], [x + 6, y - 16], [x + 18, y]]); f.paint(f.lg(x - 18, 0, x + 18, 0, ["#6a4c44", "#3a2826"]), ol, olw);
      f.ell(x, y - 16, 6, 2); f.paint("#ffd46e", ol, 0.7); f.glow(x, y - 17, 16, "rgba(255,140,50,A)", 0.7);
      for (const dx of [-3, 3]) { c.beginPath(); c.moveTo(x + dx, y - 15); c.quadraticCurveTo(x + dx * 2.2, y - 8, x + dx * 3.6, y); c.strokeStyle = ol; c.lineWidth = 3; c.stroke(); c.strokeStyle = "#ff8a2a"; c.lineWidth = 1.6; c.stroke(); }
      for (let k = 0; k < 3; k++) { f.circ(x + k * 3, y - 24 - k * 7, 4 + k * 1.6); c.fillStyle = "rgba(100,80,76,.55)"; c.fill(); }
    } else {   // 浮空小星門
      f.ell(x, y + 4, 12, 3); c.fillStyle = "rgba(4,2,20,.35)"; c.fill();
      f.poly([[x - 11, y - 4], [x + 11, y - 4], [x + 6, y + 2], [x, y + 7], [x - 6, y + 2]]); f.paint(f.lg(0, y - 4, 0, y + 7, ["#5a56a8", "#2e2c6a"]), ol, olw);
      f.ell(x, y - 4, 11, 3); f.paint("#9a94dc", ol, 0.8);
      c.save(); c.globalCompositeOperation = "lighter"; f.ell(x, y - 18, 9, 12); c.fillStyle = f.rg(x, y - 18, 0, 12, ["rgba(200,250,255,.8)", "rgba(120,160,255,0)"]); c.fill(); c.restore();
      f.ell(x, y - 18, 10, 13); c.strokeStyle = ol; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = "#b2acea"; c.lineWidth = 2.6; c.stroke();
      f.star(x, y - 33, 2.6, "#ffe08a");
    }
  }
  function decorItem(H, x, y, k, R, wet) {
    const c = H.c, f = F(H), v = H.gv, vi = H.gi.vi, ol = H.T.ol;
    if (vi === 0) {
      if (wet) {   // 岩台頂：矮松、苔石
        if (k < 0.5) pine(H, x, y, 0.85 + R() * 0.25, ["#7aa05a", "#46683e"]);
        else { f.shadow(x + 1, y + 0.5, 6, 2); f.poly([[x - 6, y], [x - 4, y - 5], [x, y - 7], [x + 5, y - 4], [x + 6, y]]); f.paint(f.lg(x - 6, 0, x + 6, 0, ["#d8b27c", "#9a7048"]), ol, H.T.olw); f.ell(x - 1, y - 5.8, 3, 1.2); f.paint("#6a9a4e", null); }
      } else {   // 沙地：石塊、枯骨、石碑
        if (k < 0.5) { f.shadow(x + 1, y + 0.5, 5, 1.8); f.poly([[x - 5, y], [x - 3, y - 4], [x + 2, y - 5], [x + 5, y]]); f.paint(f.lg(x - 5, 0, x + 5, 0, ["#c49a6a", "#8a6440"]), ol, 0.8); }
        else if (k < 0.75) { f.shadow(x + 1, y, 4, 1.4); f.rr(x - 2.6, y - 9, 5.2, 9, 1); f.paint(f.lg(x - 3, 0, x + 3, 0, [v.dais[0], v.dais[2]]), ol, 0.7); f.ell(x, y - 6, 1.2, 1.8); f.paint(v.accent, null); }
        else { c.beginPath(); c.moveTo(x - 5, y); c.quadraticCurveTo(x, y - 4, x + 5, y); c.strokeStyle = ol; c.lineWidth = 2.4; c.lineCap = "round"; c.stroke(); c.strokeStyle = "#f2e6c8"; c.lineWidth = 1.2; c.stroke(); }
      }
    } else if (vi === 1) {
      if (wet) {   // 海裡：礁石＋浪花圈、海草、珊瑚
        if (k < 0.45) { f.ell(x, y, 8, 3); f.paint("rgba(255,255,255,.55)", null); f.poly([[x - 6, y], [x - 4, y - 6], [x + 1, y - 8], [x + 6, y - 4], [x + 7, y]]); f.paint(f.lg(x - 6, 0, x + 6, 0, ["#7a9aa4", "#46626e"]), ol, H.T.olw); f.ell(x, y + 0.5, 7.5, 2); f.paint("rgba(255,255,255,.8)", null); }
        else if (k < 0.75) coral(H, x, y, R);
        else for (let i = 0; i < 3; i++) { const qx = x + (i - 1) * 2.4; c.beginPath(); c.moveTo(qx, y); c.quadraticCurveTo(qx + 3, y - 5, qx, y - 10 - i); c.strokeStyle = ol; c.lineWidth = 2.4; c.lineCap = "round"; c.stroke(); c.strokeStyle = "#4aa07a"; c.lineWidth = 1.2; c.stroke(); }
      } else {   // 沙洲：貝殼、海星
        if (k < 0.5) { c.beginPath(); c.moveTo(x - 4, y); c.quadraticCurveTo(x, y - 7, x + 4, y); c.closePath(); f.paint("#ffd8c8", ol, 0.7); for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x, y - 0.5); c.lineTo(x + i * 2.6, y - 5); c.strokeStyle = "#d89a88"; c.lineWidth = 0.5; c.stroke(); } }
        else f.star(x, y - 2, 3.4, "#ff9a6a");
      }
    } else if (vi === 2) {
      if (wet) {   // 深谷：浮石、雲團
        if (k < 0.55) { const yy = y - 4; f.poly([[x - 7, yy], [x + 7, yy], [x + 3, yy + 5], [x - 1, yy + 7], [x - 4, yy + 4]]); f.paint(f.lg(0, yy, 0, yy + 7, ["#6a7490", "#3a4260"]), ol, 0.8); f.ell(x, yy, 7, 2); f.paint("#a8b2c4", ol, 0.6); }
        else if (clr(H, x, y) > H.gi.r0 + 14) f.union([() => f.circ(x, y, 5), () => f.circ(x + 5, y + 1.5, 3.6), () => f.circ(x - 4.5, y + 2, 3.2)], "#dfe8fa", 0.6);
      } else {   // 山脊：枯樹、焦岩、羽毛
        if (k < 0.35) f.deadTree(x, y, 0.85);
        else if (k < 0.75) { f.rock(x, y, 0.7 + R() * 0.3, R); if (R() < 0.4) f.glow(x, y - 3, 7, v.glow, 0.35); }
        else { c.save(); c.translate(x, y - 2); c.rotate(R() * 2); f.ell(0, 0, 4.4, 1.4); f.paint("#e8dcc0", ol, 0.5); c.beginPath(); c.moveTo(-4.4, 0); c.lineTo(4.4, 0); c.strokeStyle = "#8a7a5a"; c.lineWidth = 0.4; c.stroke(); c.restore(); }
      }
    } else if (vi === 3) {
      if (wet) {   // 熔岩裡的岩島
        f.glow(x, y - 1, 9, "rgba(255,180,80,A)", 0.4); f.poly([[x - 6, y], [x - 3, y - 5], [x + 3, y - 5.6], [x + 6, y]]); f.paint(f.lg(0, y - 6, 0, y, ["#5a4440", "#2a1a18"]), ol, 0.8); f.ell(x, y + 0.4, 6.5, 1.6); f.paint("rgba(255,220,120,.85)", null);
      } else {   // 玄武岩柱、焦樹、熔岩孔
        if (k < 0.45) { f.shadow(x + 1, y + 0.5, 6, 2); for (let i = 0; i < 3; i++) { const bx = x + (i - 1) * 3.6, h = 7 + ((i * 7 + 3) % 5) * 1.6; f.rr(bx - 1.8, y - h, 3.6, h, 0.4); f.paint(f.lg(bx - 2, 0, bx + 2, 0, ["#7a6a70", "#3e333c"]), ol, 0.6); f.ell(bx, y - h, 1.8, 0.8); f.paint("#9a8a90", null); } }
        else if (k < 0.75) f.deadTree(x, y, 0.85);
        else { f.glow(x, y - 1, 8, "rgba(255,120,40,A)", 0.5); f.ell(x, y, 4.4, 2); f.paint("#2a1612", ol, 0.7); f.ell(x, y - 0.2, 2.6, 1.1); f.paint("#ff8a2a", null); }
      }
    } else {
      if (wet) {   // 星河裡：浮晶、星
        if (k < 0.5) { f.glow(x, y - 4, 9, "rgba(170,240,255,A)", 0.5); f.poly([[x - 3, y], [x - 2, y - 7], [x, y - 10], [x + 2, y - 7], [x + 3, y]]); f.paint(f.lg(x - 3, 0, x + 3, 0, ["#e0fcff", "#7ab0e8"]), ol, 0.7); }
        else { f.star(x, y - 3, 2.6, "#ffe08a"); f.glow(x, y - 3, 8, "rgba(255,226,140,A)", 0.55); }
      } else {   // 岸上：水晶、浮石
        if (k < 0.5) f.crystals(x, y, R);
        else { const yy = y - 6; f.shadow(x, y + 1, 4, 1.2, 0.3); f.poly([[x - 5, yy], [x + 5, yy], [x + 2, yy + 5], [x - 1, yy + 6]]); f.paint("#6a64a0", ol, 0.7); f.ell(x, yy, 5, 1.6); f.paint("#a8a2d8", ol, 0.6); }
      }
    }
  }
  function pine(H, x, y, s, g) {
    const c = H.c, f = F(H);
    f.shadow(x + 2, y + 0.5, 6 * s, 2.2 * s);
    f.rr(x - 1.2 * s, y - 5 * s, 2.4 * s, 5.4 * s, 0.6); f.paint("#4a3428");
    for (let i = 0; i < 3; i++) { const w = (7 - i * 1.8) * s, yb = y - (3 + i * 5) * s, yt = yb - 8 * s; f.poly([[x - w, yb], [x, yt], [x + w, yb]]); f.paint(g[1]); f.poly([[x, yb], [x, yt], [x + w, yb]]); f.paint(g[0], null); f.poly([[x - w, yb], [x, yt], [x + w, yb]]); f.paint(null); }
  }
  function coral(H, x, y, R) {
    const c = H.c, f = F(H), ol = H.T.ol, col = ["#ff8a8a", "#ffb07a", "#d88ae0"][(R() * 3) | 0];
    f.shadow(x + 1, y + 0.5, 5, 1.8);
    const br = [[0, 0, 0, -9], [0, -4, -4, -8], [0, -6, 4, -10], [-4, -8, -5, -11]];
    for (const [a, b, cc, d] of br) { c.beginPath(); c.moveTo(x + a, y + b); c.lineTo(x + cc, y + d); c.strokeStyle = ol; c.lineWidth = 3.4; c.lineCap = "round"; c.stroke(); c.strokeStyle = col; c.lineWidth = 1.9; c.stroke(); }
  }
  function placeAll(H) {
    const P = H.P, R = H.R, S = H.gi, items = [];
    // 大件地標：最開闊的兩處（第二件要夠遠）
    const want = S.vi === 0 ? [null, null] : S.vi === 3 ? [false, false] : [true, true];
    for (let i = 0; i < 2; i++) { const b = bigSpot(H, i ? 20 : 18, want[i]); if (!b) continue; S.occ.push([b[0], b[1] - 8, 30]); items.push({ y: b[1], f: () => landmark(H, b[0], b[1], i) }); }
    for (let gx = 6; gx < 300; gx += 13) for (let gy = 8; gy < 400; gy += 13) {
      const x = gx + (R() - 0.5) * 8, y = gy + (R() - 0.5) * 8, k = R();
      if (k > 0.36) continue;
      if (y < S.top + 8 || x < -4 || x > 304 || y > 404) continue;
      if (P.distRoad(x, y) < 18 || P.slotNear(x, y, 19) || P.inZone(x, y, 2)) continue;
      if (S.occ.some(q => HY(q[0] - x, q[1] - y) < q[2])) continue;
      if (P.distRoad(x, y - 12) < 15 || P.slotNear(x, y - 10, 18) || S.occ.some(q => HY(q[0] - x, q[1] - y + 12) < q[2] + 4)) continue;   // 高的東西不伸進路、塔位、地名
      const wet = S.onFeat(x, y);
      if (!wet && clr(H, x, y) > -2 && clr(H, x, y) < S.r0 + 3 && S.vi !== 0) continue;   // 岸邊那一圈不放（不壓住岸線）
      items.push({ y, f: () => decorItem(H, x, y, R(), R, wet) });
    }
    items.sort((a, b) => a.y - b.y).forEach(it => it.f());
    // 環境動畫用的點（只在地形深處）
    S.amb = [];
    for (let i = 0; i < 400 && S.amb.length < 18; i++) { const x = R() * 300, y = S.top + R() * 200; if (S.onFeat(x, y) && clr(H, x, y) > S.r0 + 10) S.amb.push([x, y, R() * PI2]); }
  }

  ART.REGION_KITS_BY_THEME.giant = {
    replaceDecor: true,
    preRoad(H) {
      const vi = variantOf(H), B = areaOf(H);
      H.gv = V[vi];
      H.gi = { vi, B, occ: [], fires: [], ents: [], forecourt: B.y + B.h + 26 };
      if (H.P.ponds) H.P.ponds.length = 0;   // 不要通用池塘
      H.P.stream = null;
      setupField(H);
      drawGround(H);
      stage(H);
      H.gi.L = null;   // 離屏暫存圖用完就放掉
    },
    postRoad(H) { if (H.gi) road(H); },
    entrance(H, e) { return H.gi ? entrance(H, e) : false; },
    decor(H) { if (H.gi) placeAll(H); },
    ambient(ctx, t, H) {
      const S = H && H.gi; if (!S) return;
      const v = H.gv, vi = S.vi, d = S.dais, A = S.amb || [];
      if (!S.spr) S.spr = { glow: softSprite(v.glow, 32), dot: softSprite("rgba(255,255,255,A)", 12), lava: softSprite("rgba(255,210,110,A)", 32), cloud: softSprite("rgba(230,238,255,A)", 32) };
      ctx.globalCompositeOperation = "lighter";
      const g = S.spr.glow;
      if (g) {
        for (let i = 0; i < S.fires.length && i < 4; i++) { const [x, y] = S.fires[i], a = 0.45 + 0.2 * Math.sin(t * 7 + i * 2); ctx.globalAlpha = a; ctx.drawImage(g, x - 9, y - 9, 18, 18); }
        if (d) { ctx.globalAlpha = 0.18 + 0.12 * Math.sin(t * 1.6); ctx.drawImage(g, d.cx - d.rx * 0.65, d.fy - d.ry * 0.8, d.rx * 1.3, d.ry * 1.6); }
      }
      const dot = S.spr.dot;
      if (dot) {
        if (vi === 0) for (let i = 0; i < 14; i++) { const x = (i * 71 + t * (4 + i % 3)) % 320 - 10, y = 140 + (i * 53) % 250 + Math.sin(t + i) * 4; ctx.globalAlpha = 0.25; ctx.drawImage(dot, x - 1.5, y - 1.5, 3, 3); }   // 風沙
        if (vi === 1) for (let i = 0; i < A.length && i < 14; i++) { const [x, y, p] = A[i], a = Math.max(0, Math.sin(t * 1.4 + p)); if (a < 0.05) continue; ctx.globalAlpha = 0.5 * a; ctx.drawImage(dot, x - 4 + Math.sin(t * 0.6 + p) * 3, y - 1, 8, 2.4); }   // 海面反光
        if (vi === 3) {
          const lv = S.spr.lava; if (lv) for (let i = 0; i < A.length && i < 8; i++) { const [x, y, p] = A[i]; ctx.globalAlpha = 0.16 + 0.12 * Math.sin(t * 2.2 + p); ctx.drawImage(lv, x - 14, y - 9, 28, 18); }   // 熔岩池脈動
          for (let i = 0; i < 18; i++) { const x = (i * 59 + 7) % 300 + Math.sin(t * 1.5 + i) * 4, y = (420 - (t * (10 + i % 5 * 3) + i * 37) % 420) - 10; ctx.globalAlpha = 0.45; ctx.drawImage(g, x - 2.5, y - 2.5, 5, 5); }   // 火星
        }
        if (vi === 4) {
          for (let i = 0; i < A.length; i++) { const [x, y, p] = A[i], a = Math.max(0, Math.sin(t * 2.4 + p)); if (a < 0.05) continue; ctx.globalAlpha = 0.8 * a; ctx.drawImage(dot, x - 2.4, y - 2.4, 4.8, 4.8); }   // 星河閃光
          for (let i = 0; i < 16; i++) { const x = (i * 83 + 17) % 300, y = (i * 47 + 9) % 400, a = 0.2 + 0.5 * Math.max(0, Math.sin(t * 2 + i * 1.9)); ctx.globalAlpha = a; ctx.drawImage(dot, x - 1.6, y - 1.6, 3.2, 3.2); }
        }
      }
      ctx.globalCompositeOperation = "source-over";
      if (vi === 2) {
        const cl = S.spr.cloud; if (cl) for (let i = 0; i < A.length && i < 6; i++) { const [x, y, p] = A[i]; ctx.globalAlpha = 0.22; ctx.drawImage(cl, x - 18 + Math.sin(t * 0.3 + p) * 8, y - 8, 36, 16); }   // 谷底雲飄
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(210,230,255,.35)"; ctx.lineWidth = 0.6; ctx.beginPath();
        for (let i = 0; i < 30; i++) { const x = ((i * 47 + t * 60) % 330) - 15, y = ((i * 89 + t * 220) % 420) - 10; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 9); }
        ctx.stroke();
        const ph = t % 6; if (ph < 0.18) { ctx.globalAlpha = 0.25 * (1 - ph / 0.18); ctx.fillStyle = "#eaf4ff"; ctx.fillRect(0, 0, 300, d ? d.fy + d.ry : 130); }
      }
      ctx.globalAlpha = 1;
    }
  };
})();
