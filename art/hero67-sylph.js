/* 929 文法片語守衛戰：森林精靈第 6、7 階外觀（成長延伸規格 §3；美術需求清單 §4）
   全部 canvas 自繪向量；身體部件座標照抄 art/sylph-art.js（圓胖 Q 版、地面 y＝0、右側受光、飄浮），只換配色與加飾品。

   ── 兩個新階段（接在 ART.SYLPH_STAGES 後面，索引 5、6）
     5 暮影古靈        Lv 30   深綠帶紫的藤蔓頭髮（垂藤）、透明暮光翅（橘紋）、暮木鹿角＋額前新月、新月藤杖、腳邊發光蘑菇
     6 晨暮世界樹之靈  Lv 40   身後一棵半透明世界樹（樹冠左半開金花、右半掛紫色星果）、金白→薰衣草髮、金紫雙色枝冠、世界樹嫩枝杖、樹根光環

   ── 介面：本檔「包住」sylph-art.js 的函式（要在 sylph-art.js 之後載入）
     ART.drawSylph(ctx,x,y,o)：o.stage ≤ 4 → 原函式；5、6 → 本檔。其他欄位（t attack cast anim flash dir/facing alpha noFx sel）一樣。
     ART.sylphStage(lv)：門檻讀 TG.KNIGHT_EVO_LV（有載入引擎時），沒有就用 [5,10,15,20,30,40]。
     ART.sylphTop(stage)、ART.sylphIcon(canvas,stage,pose)：5、6 走本檔。
     ART.SYLPH_FX[5]、[6]：光彈／光點／花瓣色。
     樹靈 ART.drawTreeSpirit、鹿 ART.drawDeer 不用改：原檔用 clampS 把 stage 夾在 0～4，傳 5、6 會畫成星光傳說配色（不會當掉）。
*/
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  if (!ART.drawSylph) return;   // 必須先載入 art/sylph-art.js
  const PI = Math.PI, PI2 = PI * 2;
  const FALLBACK_T = { ol: "#0c1122", olw: 1.14, lightLeft: false, skin: "#f0c8a0", pupil: "#120a1e", shadowRGB: "0,0,10", shadowA: .42, allyRing: "#6ac8ff", allyRingFill: "rgba(106,200,255,.18)" };
  let T = ART.theme || FALLBACK_T;
  let c = null, NOFX = false;

  // ═════ 小工具（同 sylph-art.js）
  const ell = (x, y, rx, ry, rot) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, PI2); };
  const circ = (x, y, r) => ell(x, y, r, r);
  const poly = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close !== false) c.closePath(); };
  function rr(x, y, w, h, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2)); c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r); c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r); c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
  }
  function paint(fill, stroke, lw) { if (fill) { c.fillStyle = fill; c.fill(); } if (stroke !== null) { c.strokeStyle = stroke || T.ol; c.lineWidth = lw || T.olw; c.stroke(); } }
  const line = (pts, col, lw) => { poly(pts, false); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  function limb(pts, col, w) { line(pts, T.ol, w + T.olw * 1.7); line(pts, col, w); }
  const lg = (x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const lgs = (x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach(([o, s]) => g.addColorStop(o, s)); return g; };
  const rg = (x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  function shadow(x, y, rx, ry, a) { if (NOFX) return; ell(x, y, rx, ry); c.fillStyle = `rgba(${T.shadowRGB},${a == null ? T.shadowA : a})`; c.fill(); }
  function glow(x, y, r, col, a) { if (NOFX) return; c.save(); c.globalCompositeOperation = "lighter"; circ(x, y, r); c.fillStyle = rg(x, y, 0, r, [col.replace("A", a), col.replace("A", 0)]); c.fill(); c.restore(); }
  const sg3 = (x, r, p) => lg(x - r, 0, x + r, 0, T.lightLeft ? [p[0], p[1], p[2]] : [p[2], p[1], p[0]]);
  function star4(x, y, r, k) { k = k || 0.28; c.beginPath(); for (let i = 0; i < 8; i++) { const a = -PI / 2 + i * PI / 4, d = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); }
  function leafPath(x, y, len, wd, ang) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, tx = x + ux * len, ty = y + uy * len, mx = x + ux * len * 0.45, my = y + uy * len * 0.45;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx * wd * 1.7, my + ny * wd * 1.7, tx, ty); c.quadraticCurveTo(mx - nx * wd * 1.7, my - ny * wd * 1.7, x, y); c.closePath();
  }
  function leaf(x, y, len, wd, ang, fill, vein, lw) {
    leafPath(x, y, len, wd, ang); paint(fill, T.ol, lw || 0.55);
    if (vein) line([[x + Math.cos(ang) * len * 0.15, y + Math.sin(ang) * len * 0.15], [x + Math.cos(ang) * len * 0.76, y + Math.sin(ang) * len * 0.76]], vein, 0.35);
  }
  function union(pts, fill, lw) { c.strokeStyle = T.ol; c.lineWidth = lw || T.olw * 1.7; for (const p of pts) { circ(p[0], p[1], p[2]); c.stroke(); } c.fillStyle = fill; for (const p of pts) { circ(p[0], p[1], p[2]); c.fill(); } }
  function flower(x, y, r, petal, center, rot, lw) {
    const pts = []; for (let i = 0; i < 5; i++) { const a = (rot || 0) - PI / 2 + i * PI2 / 5; pts.push([x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5]); }
    union(pts, petal, lw || 1.2); circ(x, y, r * 0.4); paint(center || "#ffe060", T.ol, 0.35);
  }
  // 新月：外圓半徑 r，開口朝 rot 方向（同 hero67-knight.js）
  function crescent(x, y, r, rot, th) {
    const d = r * (th || 0.55), r2 = r * 0.86, ux = Math.cos(rot), uy = Math.sin(rot);
    const a = (d * d + r * r - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
    const px = x + ux * a, py = y + uy * a, p1 = [px - uy * h, py + ux * h], p2 = [px + uy * h, py - ux * h], cx2 = x + ux * d, cy2 = y + uy * d;
    c.beginPath(); c.arc(x, y, r, Math.atan2(p1[1] - y, p1[0] - x), Math.atan2(p2[1] - y, p2[0] - x), false);
    c.arc(cx2, cy2, r2, Math.atan2(p2[1] - cy2, p2[0] - cx2), Math.atan2(p1[1] - cy2, p1[0] - cx2), true); c.closePath();
  }
  // 紫色星果：小圓果＋四芒星亮點
  function starFruit(x, y, r) {
    glow(x, y, r * 2.2, "rgba(190,130,255,A)", 0.6);
    circ(x, y, r); paint(rg(x - r * 0.3, y - r * 0.3, 0, r, ["#e8d8ff", "#9a6ae8", "#4a2a9a"]), T.ol, 0.45);
    star4(x - r * 0.15, y - r * 0.1, r * 0.75, 0.3); c.fillStyle = "#ffffff"; c.fill();
  }
  // 發光蘑菇
  function mushroom(x, y, h, cap, spot, gcol) {
    glow(x, y - h, h * 1.9, gcol, 0.7);
    rr(x - h * 0.22, y - h, h * 0.44, h, h * 0.2); paint("#f4ecdc", T.ol, 0.45);
    c.beginPath(); c.moveTo(x - h * 0.75, y - h * 0.82); c.quadraticCurveTo(x - h * 0.7, y - h * 1.75, x, y - h * 1.78); c.quadraticCurveTo(x + h * 0.7, y - h * 1.75, x + h * 0.75, y - h * 0.82); c.quadraticCurveTo(x, y - h * 1.02, x - h * 0.75, y - h * 0.82); c.closePath();
    paint(lg(x, y - h * 1.8, x, y - h * 0.8, cap), T.ol, 0.5);
    for (const [dx, dy, r] of [[-0.3, -1.38, 0.13], [0.28, -1.5, 0.1], [0.05, -1.2, 0.08]]) { circ(x + dx * h, y + dy * h, r * h); paint(spot, null); }
  }
  // 把 fn 畫到同尺寸暫存層，再以 alpha 疊回（半透明但內部不疊色）
  function layer(alpha, fn) {
    const cv = c.canvas; if (!cv || NOFX) { if (!NOFX) fn(); return; }
    let tmp = null;
    if (typeof document !== "undefined" && document.createElement) { tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = cv.height; }
    else if (typeof OffscreenCanvas !== "undefined") tmp = new OffscreenCanvas(cv.width, cv.height);
    if (!tmp) { fn(); return; }
    const g = tmp.getContext("2d"), m = c.getTransform(), pc = c;
    g.setTransform(m); g.lineJoin = "round"; g.lineCap = "round"; c = g;
    try { fn(); } finally { c = pc; }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= alpha; c.drawImage(tmp, 0, 0); c.restore();
  }

  // ═════ 階段資料與色票
  const PAL = {
    5: { scale: 1.2, skirt: ["#c4a8f8", "#2f6a4a"], bodice: ["#a88ce8", "#5e40a8", "#2c1a5e"], hair: ["#5aa868", "#3e8a58", "#4a2a86"], flower: "#ff9a48", vein: "#ffb070", eye: "#8a3ac8", shoe: "#ff9a48" },
    6: { scale: 1.25, skirt: ["#fff2c0", "#6a4ac0"], bodice: ["#fff4c6", "#ecbe5e", "#9a6824"], hair: ["#fffaf0", "#ffe6a8", "#a888f0"], flower: "#ffe27a", vein: "#ffffff", eye: "#c88a1c", shoe: "#ecbe5e" }
  };
  const FX5 = { bolt: "255,160,90", trail: "200,140,255", petal: "#ff9a48" };
  const FX6 = { bolt: "255,225,140", trail: "210,170,255", petal: "#ffe27a" };
  if (ART.SYLPH_FX) { ART.SYLPH_FX[5] = FX5; ART.SYLPH_FX[6] = FX6; }
  const FXS = { 5: FX5, 6: FX6 };
  const FLOAT = [-1.1, -1.8, -2.5, -1.8], SWAY = [0, 0.7, 1.4, 0.6];
  const ORG = "#ff9a48", ORGL = "#ffc684";

  // ═════ 部件（本地座標：地面 y＝0，朝右）
  function allyRing(w, sel) {
    if (NOFX) return;
    ell(0, 1, w, w * 0.39); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  // 地面：6 階＝紫橘光＋後排發光蘑菇；7 階＝金紫光＋樹根＋金花／紫星果花環
  function groundAura(s, fr) {
    if (NOFX) return;
    const R = s === 5 ? 20 : 21;
    c.save(); c.globalCompositeOperation = "lighter";
    ell(0, 1, R, R * 0.4); c.fillStyle = rg(0, 1, 2, R, s === 5 ? ["rgba(255,150,80,.5)", "rgba(170,100,240,.3)", "rgba(170,100,240,0)"] : ["rgba(255,225,140,.55)", "rgba(190,140,255,.32)", "rgba(190,140,255,0)"]); c.fill();
    c.restore();
    const rx = R - 1.6, ry = rx * 0.4;
    if (s === 5) {
      ell(0, 1, rx, ry); c.strokeStyle = "rgba(255,170,100,.9)"; c.lineWidth = 0.8; c.setLineDash([2.4, 1.7]); c.stroke(); c.setLineDash([]);
      // 後排蘑菇（在身體後面）
      mushroom(-12.5, -0.6, 3.2, ["#c8a0ff", "#7a48d0"], "#fff0d8", "rgba(190,120,255,A)");
      mushroom(-8.4, -1.8, 2.4, ["#ffc080", "#e8682a"], "#fff6e0", "rgba(255,150,80,A)");
      mushroom(11.6, -1, 2.6, ["#ffc080", "#e8682a"], "#fff6e0", "rgba(255,150,80,A)");
      for (const [px, py] of [[-17, 2.4], [16.8, 2.6]]) { crescent(px, py, 1.5, -PI / 2, 0.6); paint(ORGL, null); }
    } else {
      // 樹根：從腳下往外蔓延（金、紫交錯）
      for (const [ex, ey, cx, cy, col] of [[-18, 3, -8, -1.5, "#ecbe5e"], [17.5, 3.4, 8, -1.2, "#a888f0"], [-12, 6, -5, 3.5, "#a888f0"], [12.6, 6, 5, 4, "#ecbe5e"], [-19, -1.2, -10, 0.5, "#a888f0"], [19, -0.8, 10, 0.4, "#ecbe5e"]]) {
        c.beginPath(); c.moveTo(0, 0.6); c.quadraticCurveTo(cx, cy, ex, ey); c.strokeStyle = T.ol; c.lineWidth = 2.1; c.stroke(); c.strokeStyle = col; c.lineWidth = 0.95; c.stroke();
      }
      ell(0, 1, rx, ry); c.strokeStyle = "rgba(255,226,150,.95)"; c.lineWidth = 0.85; c.stroke();
      ell(0, 1, rx - 3, (rx - 3) * 0.4); c.strokeStyle = "rgba(200,160,255,.9)"; c.lineWidth = 0.7; c.setLineDash([2.2, 1.6]); c.stroke(); c.setLineDash([]);
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = i * PI2 / n + fr * PI2 / n / 4, px = Math.cos(a) * rx, py = 1 + Math.sin(a) * ry;
        if (py > 1) continue;   // 前半圈在身體後面畫完後再補（frontDecor）
        if (i % 2) flower(px, py, 2, "#ffe27a", "#fff6d0", a, 0.8); else starFruit(px, py, 1.3);
      }
    }
  }
  function frontDecor(s, fr) {
    if (NOFX) return;
    if (s === 5) {
      mushroom(-6.2, 3.4, 3, ["#c8a0ff", "#7a48d0"], "#fff0d8", "rgba(190,120,255,A)");
      mushroom(7.6, 3.6, 3.6, ["#ffc080", "#e8682a"], "#fff6e0", "rgba(255,150,80,A)");
      mushroom(10.4, 4.6, 2, ["#c8a0ff", "#7a48d0"], "#fff0d8", "rgba(190,120,255,A)");
    } else {
      const rx = 21 - 1.6, ry = rx * 0.4, n = 10;
      for (let i = 0; i < n; i++) {
        const a = i * PI2 / n + fr * PI2 / n / 4, px = Math.cos(a) * rx, py = 1 + Math.sin(a) * ry;
        if (py <= 1) continue;
        if (i % 2) flower(px, py, 2, "#ffe27a", "#fff6d0", a, 0.8); else starFruit(px, py, 1.3);
      }
    }
  }

  // 半透明世界樹（7 階，身後）：樹幹從地面長到頭後，樹冠左半開金花、右半掛紫色星果
  function worldTree(hv, sw, fr) {
    const top = -31 + hv * 0.3, s_ = sw * 0.25;
    if (!NOFX) { glow(0, top + 2, 22, "rgba(255,230,160,A)", 0.3); glow(8, top + 2, 12, "rgba(190,140,255,A)", 0.25); }
    layer(0.36, () => {
      // 樹幹與主枝
      c.beginPath(); c.moveTo(-3.2, 0.5); c.quadraticCurveTo(-1.6, -12, -2.2, -22); c.lineTo(2.2, -22); c.quadraticCurveTo(1.6, -12, 3.2, 0.5); c.closePath();
      paint(lgs(-3, 0, 3, 0, [[0, "#6a4aa8"], [0.5, "#8a6ac8"], [0.5, "#d8a850"], [1, "#a8782c"]]), T.ol, 0.9);
      for (const [pts, col] of [[[[-1.4, -20], [-7, -25], [-12 - s_, -27]], "#8a6ac8"], [[[1.4, -20], [7, -25], [12 - s_, -27]], "#d8a850"], [[[0, -21], [-0.4, -28], [0 - s_, top]], "#c8a060"], [[[-1.6, -14], [-7.5, -17], [-11 - s_, -21]], "#8a6ac8"], [[[1.6, -14], [7.5, -17], [11 - s_, -21]], "#d8a850"]]) limb(pts, col, 1.5);
      // 樹冠：左金、右紫（硬分界）
      const clumps = [[-13 - s_, -25, 4.6], [-8.6 - s_, top + 2.2, 5.4], [-3 - s_, top - 0.4, 5.2], [3 - s_, top - 0.4, 5.2], [8.6 - s_, top + 2.2, 5.4], [13 - s_, -25, 4.6], [-12.4 - s_, -19.6, 3.4], [12.4 - s_, -19.6, 3.4]];
      union(clumps.map(([x, y, r]) => [x, y, r * 0.9]), lgs(-18, 0, 18, 0, [[0, "#f6dc74"], [0.5, "#e8c050"], [0.5, "#9a72e8"], [1, "#7a52d0"]]), 1.2);
      for (const [px, py, r] of clumps) { circ(px + r * 0.2, py - r * 0.26, r * 0.62); paint(px < 0 ? "#fff2b0" : "#c4a8ff", null); }
    });
    // 金花與紫星果（不透明，亮點）
    for (const [px, py, r, rot] of [[-13.4, -26.2, 1.9, 0.2], [-9.4, top + 0.6, 2.1, -0.3], [-4.2, top - 2.6, 1.8, 0.5], [-11.6, -19.4, 1.6, 0], [-6.4, top + 4.2, 1.5, 0.8]]) flower(px - s_, py, r * 0.8, "#ffe27a", "#fff8e0", rot + fr * 0.05, 0.6);
    for (const [px, py, r] of [[13.2, -24.6, 1.4], [9.2, top + 1.4, 1.5], [4.4, top - 2.4, 1.3], [12, -18.6, 1.2], [6.6, top + 4.6, 1.15]]) starFruit(px - s_, py + (fr % 2) * 0.3, r * 0.85);
  }

  // 透明暮光翅（6 階）：左右各兩片，翅面淡紫透明、暮光橘紋
  function duskWing(x, y, len, wd, ang) {
    const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len;
    leafPath(x, y, len, wd, ang); paint(lg(x, y, tx, ty, ["rgba(170,130,240,.55)", "rgba(200,150,255,.35)", "rgba(255,160,90,.5)"]), null);
    leafPath(x, y, len, wd, ang); paint(null, "#ffb070", 1.4); leafPath(x, y, len, wd, ang); paint(null, T.ol, 0.5);
    line([[x, y], [x + Math.cos(ang) * len * 0.85, y + Math.sin(ang) * len * 0.85]], "rgba(255,180,110,.95)", 0.55);
    for (const k of [0.3, 0.52, 0.72]) { const bx = x + Math.cos(ang) * len * k, by = y + Math.sin(ang) * len * k; for (const d of [-0.6, 0.6]) line([[bx, by], [bx + Math.cos(ang + d) * wd * 1.15, by + Math.sin(ang + d) * wd * 1.15]], "rgba(255,170,100,.8)", 0.4); }
    if (!NOFX) { crescent(x + Math.cos(ang) * len * 0.66, y + Math.sin(ang) * len * 0.66, 1.3, -PI / 4, 0.55); c.fillStyle = "#ffe0b0"; c.fill(); }
  }
  function back(s, hv, sw, fr) {
    const sy = -11.4 + hv;
    if (s === 5) {
      const f = [0, 0.09, 0.17, 0.08][fr];
      glow(0, sy - 3, 19, "rgba(255,150,90,A)", 0.26); glow(0, sy - 6, 15, "rgba(180,110,255,A)", 0.3);
      duskWing(-2, sy + 0.4, 16, 3.7, 2.62 + f * 0.8);
      duskWing(2, sy + 0.4, 14.4, 3.4, 0.52 - f * 0.8);
      duskWing(-1.8, sy - 1, 20.5, 4.7, -2.58 + f);
      duskWing(1.8, sy - 1, 18.6, 4.3, -0.56 - f);
    } else {
      // 小葉翼（世界樹的新葉：左金右紫），比 5 階小，主角是身後的樹
      const f = [0, 0.06, 0.12, 0.06][fr];
      for (const [x0, L, w, a, col] of [[-1.8, 10.5, 2.6, -2.5 + f, ["#fff2c0", "#ecbe5e"]], [-2, 9, 2.3, 2.7 + f * 0.7, ["#fff2c0", "#e0b050"]], [1.8, 10, 2.5, -0.62 - f, ["#d8c4ff", "#8a62e0"]], [2, 8.6, 2.2, 0.45 - f * 0.7, ["#d8c4ff", "#7a52d0"]]]) {
        leaf(x0, sy - 0.6, L, w, a, lg(x0, sy, x0 + Math.cos(a) * L, sy + Math.sin(a) * L, col), "rgba(255,255,255,.85)", 0.7);
      }
    }
  }

  function legs(s, hv) {
    const skin = T.skin || "#f0c8a0", col = PAL[s].shoe;
    for (const k of [-1, 1]) {
      const x = k * 1.7 + 0.2, y = -1.6 + hv + (k > 0 ? -0.5 : 0.3);
      limb([[k * 1.4, -5.2 + hv], [x - 0.3, y]], skin, 1.35);
      leaf(x - 1.2, y + 0.1, 3.5, 1.05, 0.28, s === 6 && k > 0 ? "#b89cf0" : col, null, 0.6);
    }
  }
  function dress(s, hv, sw) {
    const P = PAL[s], wy = -8 + hv, k = (sw - 0.7) * 0.05;
    const back4 = s === 5 ? [P.skirt[1], "#4a2a86", P.skirt[1], "#4a2a86"] : ["#6a4ac0", "#c8902c", "#6a4ac0", "#c8902c"];
    [[-2.8, 2.28, 6.4], [-1, 1.86, 6.6], [1, 1.3, 6.6], [2.8, 0.88, 6.2]].forEach(([x, a, L], i) => leaf(x, wy - 0.4, L, 1.75, a + k, back4[i], null, 0.7));
    const front = s === 5 ? [["#c4a8f8", "#6a48c0"], ["#9ad89a", "#2f6a4a"], ["#c4a8f8", "#6a48c0"]] : [["#fff4c6", "#ecbe5e"], ["#e8dcff", "#9a72e8"], ["#fff4c6", "#ecbe5e"]];
    [[-2.2, 2.06, 5.6], [0.1, PI / 2, 6.2], [2.3, 1.08, 5.4]].forEach(([x, a, L], i) => leaf(x, wy - 0.6, L, 1.65, a + k, lg(0, wy, 0, wy + 6, [front[i][0], front[i][0], front[i][1]]), P.vein, 0.65));
    // 上身
    c.beginPath(); c.moveTo(-2.8, -12.4 + hv); c.quadraticCurveTo(0.2, -13.4 + hv, 3, -12.4 + hv); c.lineTo(3.3, wy + 0.3); c.quadraticCurveTo(0.2, wy + 1.4, -3.1, wy + 0.3); c.closePath();
    paint(s === 5 ? sg3(0, 3.3, P.bodice) : lgs(-3.1, 0, 3.3, 0, [[0, "#4a2a9a"], [0.47, "#8a62e0"], [0.5, "#d8a850"], [1, "#fff2c0"]]));
    line([[-3, wy - 0.1], [0.2, wy + 0.7], [3.2, wy - 0.1]], s === 5 ? ORG : "#fff2c0", 0.9);
    if (s === 5) { glow(0.4, wy - 2, 3.6, "rgba(255,160,90,A)", 0.7); crescent(0.4, wy - 2.1, 2, -PI / 4, 0.55); paint(ORGL, T.ol, 0.4); }
    else { glow(0.4, wy - 2, 3.8, "rgba(255,235,170,A)", 0.7); star4(-0.6, wy - 2, 1.7, 0.34); paint("#ffe9a0", T.ol, 0.35); star4(1.5, wy - 2, 1.7, 0.34); paint("#c8a8ff", T.ol, 0.35); }
    // 葉領
    leaf(0.2, -12.7 + hv, 3.9, 1.1, 2.75, s === 5 ? "#9ad89a" : "#fff4c6", null, 0.55); leaf(0.2, -12.7 + hv, 3.9, 1.1, 0.39, s === 5 ? "#c4a8f8" : "#d8c4ff", null, 0.55);
  }

  function hairBack(s, hv, sw) {
    const P = PAL[s], hy = -16.6 + hv;
    c.beginPath(); c.moveTo(-3.6, hy - 3);
    c.bezierCurveTo(-8, hy - 2, -5.4, hy + 2.4, -7.6 - sw * 0.5, hy + 4.4); c.quadraticCurveTo(-4.6 - sw * 0.3, hy + 5.6, -2.6, hy + 3);
    c.lineTo(3, hy + 3); c.quadraticCurveTo(4.6, hy + 5, 6.8 + sw * 0.2, hy + 3.6); c.bezierCurveTo(5.2, hy + 1.8, 7.4, hy - 1.8, 4, hy - 3); c.closePath();
    paint(lg(0, hy - 4, 0, hy + 5, P.hair), T.ol, 0.9);
    if (s === 5) {
      // 垂藤：三條藤蔓從髮後垂下，掛小葉與紫芽
      for (const [x0, len, ph, side] of [[-5.6, 9.5, 0, -1], [-3.4, 12, 1.4, -1], [5, 7.5, 2.2, 1]]) {
        c.beginPath(); c.moveTo(x0, hy + 2);
        for (let i = 1; i <= 10; i++) { const k = i / 10; c.lineTo(x0 + side * k * 2.2 + Math.sin(k * PI * 2.4 + ph) * 1.1 - sw * k * 0.6, hy + 2 + k * len); }
        c.strokeStyle = T.ol; c.lineWidth = 2; c.stroke(); c.strokeStyle = "#3e8a58"; c.lineWidth = 0.9; c.stroke();
        const ex = x0 + side * 2.2 + Math.sin(PI * 2.4 + ph) * 1.1 - sw * 0.6, ey = hy + 2 + len;
        leaf(x0 + side * 1.1 + Math.sin(PI * 1.2 + ph) * 1.1, hy + 2 + len * 0.5, 2.6, 0.85, side < 0 ? 2.6 : 0.5, "#6ac07a", null, 0.45);
        circ(ex, ey + 0.4, 0.9); paint("#b48cff", T.ol, 0.4);
      }
    }
  }
  function face(s, hv) {
    const hy = -16.6 + hv, skin = "#ffe0c2", eye = PAL[s].eye;
    circ(0.3, hy + 0.1, 4.5); paint(skin);
    for (const x of [-1.15, 2.35]) { ell(x, hy + 0.55, 0.92, 1.25); paint(eye, null); ell(x + 0.05, hy + 0.7, 0.55, 0.8); paint("#120a1e", null); circ(x + 0.3, hy + 0.05, 0.38); paint("#ffffff", null); line([[x - 1, hy - 0.55], [x + 0.95, hy - 0.75]], "#4a2030", 0.4); }
    for (const x of [-2.9, 4]) { ell(x, hy + 2.1, 0.95, 0.55); c.fillStyle = "rgba(255,100,140,.55)"; c.fill(); }
    c.beginPath(); c.moveTo(-0.1, hy + 2.5); c.quadraticCurveTo(0.65, hy + 3.4, 1.4, hy + 2.5); c.strokeStyle = "#a84050"; c.lineWidth = 0.5; c.stroke();
  }
  function bangs(s, hv) {
    const P = PAL[s], hy = -16.6 + hv;
    c.beginPath(); c.moveTo(-4.8, hy + 1.4); c.quadraticCurveTo(-5.4, hy - 5.2, 0.3, hy - 5.1); c.quadraticCurveTo(5.8, hy - 5, 5.1, hy + 1);
    c.quadraticCurveTo(4.2, hy - 0.4, 3.4, hy - 2.2); c.quadraticCurveTo(2, hy - 0.8, 0.6, hy - 1.2); c.quadraticCurveTo(1.2, hy - 1.8, 1.3, hy - 2.6); c.quadraticCurveTo(-1.6, hy - 0.4, -3.2, hy - 1); c.quadraticCurveTo(-3.8, hy - 0.2, -4.8, hy + 1.4); c.closePath();
    paint(lg(0, hy - 5, 0, hy + 1, [P.hair[0], P.hair[1]]), T.ol, 0.7);
    if (s === 5) { c.beginPath(); c.moveTo(-4.4, hy - 1); c.quadraticCurveTo(-2, hy - 4.6, 2.4, hy - 4.4); c.strokeStyle = "rgba(200,160,255,.7)"; c.lineWidth = 0.6; c.stroke(); }
  }
  // 鹿角枝（一支）：col＝枝色；tip＝"moon"｜"flower"｜"fruit"
  function antler(x, y, k, col, tip) {
    const pts = [[[0, 0], [k * 2.4, -3], [k * 2.7, -6.2], [k * 4.6, -8.4]], [[k * 2.35, -3], [k * 5.4, -4.6]], [[k * 2.7, -6.2], [k * 1.2, -8.8]]].map(l => l.map(([px, py]) => [x + px, y + py]));
    for (const l of pts) line(l, T.ol, 2.5);
    for (const l of pts) line(l, col, 1.15);
    if (tip === "moon") { glow(x + k * 4.6, y - 8.4, 3.6, "rgba(255,160,90,A)", 0.85); crescent(x + k * 4.8, y - 8.8, 1.9, -PI / 4, 0.55); paint(ORGL, T.ol, 0.4); leaf(x + k * 5.4, y - 4.6, 2.5, 0.8, k > 0 ? -0.5 : -2.64, "#6ac07a", null, 0.45); circ(x + k * 1.2, y - 8.8, 0.85); paint("#b48cff", T.ol, 0.35); }
    else if (tip === "flower") { flower(x + k * 4.6, y - 8.6, 2.1, "#ffe27a", "#fff8e0", 0, 0.8); flower(x + k * 5.5, y - 4.7, 1.5, "#fff2c0", "#ffd848", 0.3, 0.7); }
    else { starFruit(x + k * 4.6, y - 8.6, 1.5); starFruit(x + k * 5.5, y - 4.7, 1.1); }
  }
  function headgear(s, hv, sw) {
    const hy = -16.6 + hv;
    bangs(s, hv);
    if (s === 5) {
      glow(0.4, hy - 8, 9, "rgba(255,150,90,A)", 0.35);
      antler(-2.8, hy - 3.6, -1, "#7a58b8", "moon"); antler(3.4, hy - 3.6, 1, "#7a58b8", "moon");
      // 藤冠＋額前新月
      c.beginPath(); c.moveTo(-4.4, hy - 2.2); c.quadraticCurveTo(0.4, hy - 5.4, 4.9, hy - 2.2); c.strokeStyle = T.ol; c.lineWidth = 2.1; c.stroke(); c.strokeStyle = "#3e8a58"; c.lineWidth = 1.15; c.stroke();
      leaf(-2.4, hy - 3.4, 2.6, 0.85, -2.6, "#6ac07a", null, 0.45); leaf(3.2, hy - 3.4, 2.6, 0.85, -0.5, "#6ac07a", null, 0.45);
      glow(0.4, hy - 4.6, 4.2, "rgba(255,170,100,A)", 0.8); crescent(0.4, hy - 5, 2.8, -PI / 4, 0.55); paint(lg(-2, hy - 8, 2, hy - 2, ["#fff0b8", "#ffb24a"]), T.ol, 0.5);
    } else {
      glow(0.4, hy - 8, 9, "rgba(255,235,170,A)", 0.4);
      antler(-2.8, hy - 3.6, -1, "#ecbe5e", "flower"); antler(3.4, hy - 3.6, 1, "#a888f0", "fruit");
      c.beginPath(); c.moveTo(-4.4, hy - 2.2); c.quadraticCurveTo(0.4, hy - 5.4, 4.9, hy - 2.2); c.strokeStyle = T.ol; c.lineWidth = 2.1; c.stroke();
      c.strokeStyle = lgs(-4.4, 0, 4.9, 0, [[0, "#fff0b0"], [0.5, "#fff0b0"], [0.5, "#c8b0ff"], [1, "#c8b0ff"]]); c.lineWidth = 1.15; c.stroke();
      // 額前：金星＋紫新月並排
      glow(0.4, hy - 4.6, 4.4, "rgba(255,240,180,A)", 0.75);
      star4(-0.8, hy - 4.9, 2.6, 0.34); paint("#ffe9a0", T.ol, 0.45);
      crescent(2, hy - 4.8, 1.9, -PI / 4, 0.55); paint("#d8c0ff", T.ol, 0.4);
    }
  }

  // 法杖：握點在 (0,0)，杖頭朝上
  function staff(s, hx, hy, ang) {
    c.save(); c.translate(hx, hy); c.rotate(ang);
    const wavy = (col, w, topY) => { const path = () => { c.beginPath(); c.moveTo(-0.2, 7); c.quadraticCurveTo(1.2, 3, -0.1, -1); c.quadraticCurveTo(-1.2, -5, 0, topY); }; path(); c.strokeStyle = T.ol; c.lineWidth = w + T.olw * 1.7; c.stroke(); path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    const vine = (col, topY) => { c.beginPath(); for (let i = 0; i <= 24; i++) { const k = i / 24, y = 6 + (topY - 6) * k, x = Math.sin(k * PI * 5) * 1.45; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = T.ol; c.lineWidth = 1.7; c.stroke(); c.strokeStyle = col; c.lineWidth = 0.75; c.stroke(); };
    const curl = (col, w) => { const path = () => { c.beginPath(); c.moveTo(0, -10); c.bezierCurveTo(-1.4, -17.4, 6.4, -17.8, 5.4, -12.4); c.bezierCurveTo(4.8, -9.8, 1.6, -10.4, 2.4, -12.6); }; path(); c.strokeStyle = T.ol; c.lineWidth = w + T.olw * 1.6; c.stroke(); path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    if (s === 5) {
      // 新月藤杖：暮木杖身、綠紫藤、杖頭一彎大新月
      glow(1.6, -14.4, 9, "rgba(255,150,90,A)", 0.6);
      wavy("#5a3a8a", 1.7, -10); vine("#6ac07a", -9);
      leaf(-0.2, -9.6, 4.6, 1.3, -2.6, "#9ad89a", null, 0.5); leaf(0.8, -6, 3.4, 1, -0.3, "#c4a8f8", null, 0.5);
      crescent(1.4, -15, 5, -PI / 4, 0.52); paint(lg(-3, -20, 5, -10, ["#fff0b8", "#ffb24a", "#e0602a"]), T.ol, 0.65);
      glow(3.2, -16.4, 3.6, "rgba(200,140,255,A)", 0.9); star4(3.2, -16.4, 2.4, 0.3); paint("#f0e0ff", T.ol, 0.4);
      for (const [px, py] of [[-1.8, -3.4], [1.9, 1.2], [7.2, -19]]) { star4(px, py, 1.4, 0.28); paint("#ffd0a0", T.ol, 0.3); }
    } else {
      // 世界樹嫩枝杖：活樹枝杖身、根鬚纏繞，杖頂長出一棵發光的小世界樹（左金右紫）
      glow(0, -16, 10, "rgba(255,230,160,A)", 0.6);
      wavy("#c89a4a", 1.8, -11); vine("#b89cf0", -9);
      for (const k of [-1, 1]) limb([[0, -9.5], [k * 2.6, -12.4], [k * 3.6, -14.6]], k < 0 ? "#ecbe5e" : "#a888f0", 0.85);
      union([[-3.4, -16, 3], [0, -18.6, 3.4], [3.4, -16, 3]], lgs(-6.4, 0, 6.4, 0, [[0, "#f6dc74"], [0.5, "#e8c050"], [0.5, "#9a72e8"], [1, "#7a52d0"]]), 1.6);
      for (const [px, py, r] of [[-3.4, -16, 3], [0, -18.6, 3.4], [3.4, -16, 3]]) { circ(px + r * 0.2, py - r * 0.26, r * 0.6); paint(px < 0 ? "#fff2b0" : px > 0 ? "#c4a8ff" : "#f0e0d0", null); }
      flower(-3.6, -16.4, 1.5, "#ffe27a", "#fff8e0", 0, 0.6); starFruit(3.6, -16, 1.1);
      glow(0, -19.4, 4, "rgba(255,255,220,A)", 0.9); star4(0, -19.4, 2.2, 0.32); paint("#ffffff", T.ol, 0.35);
      for (const [px, py] of [[-1.8, -3.4], [1.9, 1.2], [-1.6, 5]]) { star4(px, py, 1.4, 0.28); paint(py > 0 ? "#d8c0ff" : "#fff2c0", T.ol, 0.3); }
    }
    c.restore();
  }
  function arm(s, sx, sy, hx, hy) {
    const skin = "#ffe0c2";
    limb([[sx, sy], [hx, hy]], skin, 1.45);
    leaf(sx, sy, 3.6, 1.35, Math.atan2(hy - sy, hx - sx), s === 5 ? "#c4a8f8" : (hx < sx ? "#fff4c6" : "#d8c4ff"), null, 0.55);
    circ(hx, hy, 1.15); paint(skin, T.ol, 0.6);
  }

  // 本體（離屏快取）。pose：0 閒置、1~3 揮杖、4 施放絕招
  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    const P = PAL[s];
    c.save(); c.scale(P.scale, P.scale);
    groundAura(s, fr);
    const hv = FLOAT[fr] - (pose === 4 ? 1 : 0), sw = SWAY[fr] + (pose ? 0.7 : 0);
    allyRing(13, sel); shadow(0, 1, 7.6 + hv * 0.25, 2.3);
    if (s === 6) worldTree(hv, sw, fr);
    back(s, hv, sw, fr);
    let hx = 7.6, hy = -9 + hv, ang = 0.1, rx = -5.4, ry = -7.4;
    if (pose === 1) { hx = 8.2; hy = -10.4 + hv; ang = 0.66; rx = -6.6; ry = -10.4; }
    else if (pose === 2) { hx = 8.8; hy = -9.2 + hv; ang = 1.02; rx = -6.8; ry = -9.2; }
    else if (pose === 3) { hx = 8; hy = -9 + hv; ang = 0.4; rx = -5.8; ry = -8; }
    else if (pose === 4) { hx = 8.8; hy = -14 + hv; ang = 0.22; rx = -9.4; ry = -15; }
    hairBack(s, hv, sw);
    legs(s, hv);
    arm(s, -2.4, -11.2 + hv, rx, ry + (pose ? hv * 0.4 : hv));
    dress(s, hv, sw);
    face(s, hv);
    headgear(s, hv, sw);
    staff(s, hx, hy, ang);
    arm(s, 2.6, -11 + hv, hx, hy);
    if (pose === 4) {
      glow(rx, ry + hv * 0.4 - 3, 5.8, "rgba(" + FXS[s].bolt + ",A)", 0.9);
      if (s === 5) { crescent(rx - 0.4, ry + hv * 0.4 - 3.2, 2.6, -PI / 4, 0.55); paint(ORGL, T.ol, 0.45); }
      else flower(rx - 0.4, ry + hv * 0.4 - 3.2, 2.6, "#ffe27a", "#c8a8ff", fr * 0.3);
    }
    frontDecor(s, fr);
    c.restore();
  }

  // ═════ 離屏快取（同 sylph-art.js）
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 6e6;
  const BOX = { w: 76, h: 72, ox: 38, oy: 58 };
  function mkCanvas(w, h) {
    if (typeof document !== "undefined" && document.createElement) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; }
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    return null;
  }
  function qOf(ctx) { const m = ctx.getTransform ? ctx.getTransform() : null; const s = m ? Math.hypot(m.a, m.b) : 1; return Math.min(4, Math.max(1, Math.ceil(s * 2) / 2)); }
  function sprite(key, q, fn) {
    const k = key + "@" + q;
    let e = cache.get(k);
    if (e) { cache.delete(k); cache.set(k, e); return e; }
    const W = Math.ceil(BOX.w * q), H = Math.ceil(BOX.h * q), cv = mkCanvas(W, H);
    if (!cv) return null;
    const g = cv.getContext("2d"), pc = c, pn = NOFX;
    g.setTransform(q, 0, 0, q, BOX.ox * q, BOX.oy * q); g.lineJoin = "round"; g.lineCap = "round";
    c = g;
    try { fn(g, cv); } finally { c = pc; NOFX = pn; }
    e = { cv }; cache.set(k, e); cachePx += W * H;
    while (cachePx > CACHE_MAX && cache.size > 1) { const it = cache.entries().next().value; if (it[0] === k) break; cache.delete(it[0]); cachePx -= it[1].cv.width * it[1].cv.height; }
    return e;
  }
  function tinted(key, q, fn, col) {
    return sprite(key + "|tint" + col, q, (g, cv) => {
      const base = sprite(key + "|nofx", q, () => { NOFX = true; fn(); });
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base.cv, 0, 0);
      g.globalCompositeOperation = "source-atop"; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height);
    });
  }
  function blit(ctx, e, x, y, mirror, alpha) {
    if (!e) return;
    const pa = ctx.globalAlpha;
    if (alpha != null && alpha < 1) { if (alpha <= 0) return; ctx.globalAlpha = pa * alpha; }
    if (mirror) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(e.cv, -BOX.ox, -BOX.oy, BOX.w, BOX.h); ctx.restore(); }
    else ctx.drawImage(e.cv, x - BOX.ox, y - BOX.oy, BOX.w, BOX.h);
    ctx.globalAlpha = pa;
  }
  ART.sylph67CacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearSylph67Cache = () => { cache.clear(); cachePx = 0; PS.clear(); };

  // ═════ 即時粒子
  const PS = new Map(), PR = 5;
  function pSprite(type, col, q) {
    const k = type + "|" + col + "@" + q; let e = PS.get(k);
    if (e) return e;
    const W = Math.ceil(PR * 2 * q), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), pc = c; g.setTransform(q, 0, 0, q, PR * q, PR * q); g.lineJoin = "round"; g.lineCap = "round"; c = g;
    try {
      if (type === "leaf") leaf(-3.2, 0, 6.4, 1.9, 0, col, "rgba(255,255,255,.85)", 0.75);
      else if (type === "petal") leaf(-2.6, 0, 5.2, 2, 0, col, null, 0.6);
      else if (type === "moon") { circ(0, 0, PR); c.fillStyle = rg(0, 0, 0, PR, ["rgba(255,170,100,.6)", "rgba(255,170,100,0)"]); c.fill(); crescent(0, 0, 3, -PI / 4, 0.55); paint(col, T.ol, 0.5); }
      else {
        circ(0, 0, PR); c.fillStyle = rg(0, 0, 0, PR, ["rgba(" + col + ",.85)", "rgba(" + col + ",0)"]); c.fill();
        if (type === "star") { star4(0, 0, 3.4, 0.28); c.fillStyle = "rgba(255,255,255,.96)"; c.fill(); } else { circ(0, 0, 1.4); c.fillStyle = "#ffffff"; c.fill(); }
      }
    } finally { c = pc; }
    e = { cv }; PS.set(k, e); return e;
  }
  function pDraw(ctx, sp, x, y, k, a, rot) {
    if (!sp || a <= 0.02) return;
    const pa = ctx.globalAlpha; ctx.globalAlpha = pa * Math.min(1, a);
    if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(sp.cv, -PR * k, -PR * k, PR * 2 * k, PR * 2 * k); ctx.restore(); }
    else ctx.drawImage(sp.cv, x - PR * k, y - PR * k, PR * 2 * k, PR * 2 * k);
    ctx.globalAlpha = pa;
  }
  const ORBIT = {
    5: [["moon", ORGL, 0.78], ["leaf", "#8a6ad8", 0.74], ["mote", "255,160,90", 0.7], ["petal", "#ff9a48", 0.64], ["mote", "190,120,255", 0.62], ["leaf", "#5aa868", 0.66], ["moon", "#e0c8ff", 0.6]],
    6: [["star", "255,220,130", 0.86], ["star", "200,150,255", 0.8], ["petal", "#ffe27a", 0.7], ["leaf", "#b89cf0", 0.7], ["star", "255,240,190", 0.6], ["petal", "#d8c0ff", 0.66], ["star", "255,220,130", 0.55], ["leaf", "#ecd070", 0.62]]
  };
  function particles(ctx, s, x, y, t, alpha, front, q) {
    const list = ORBIT[s], n = list.length, k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1, R = s === 5 ? 20 : 21.5;
    for (let i = 0; i < n; i++) {
      const [type, col, sz] = list[i], ang = t * (0.85 + s * 0.08) + i * PI2 / n + 0.7, sn = Math.sin(ang);
      if ((sn > 0) !== front) continue;
      const hgt = [10, 4.5, 15, 7.5, 20, 11, 2.5, 17][i % 8] * k + Math.sin(t * 2.1 + i * 1.9) * 1.8;
      pDraw(ctx, pSprite(type, col, q), x + Math.cos(ang) * R * k, y - hgt + sn * 3.6 * k, sz, A * (0.8 + 0.2 * sn), type === "leaf" || type === "petal" ? ang * 1.6 + i : 0);
    }
  }
  function attackFx(ctx, s, x, y, mir, a, q) {
    const F = FXS[s], k = PAL[s].scale, al = Math.min(1, a * 1.6), p = 1 - a, d = mir ? -1 : 1;
    const ang = a > 0.62 ? 0.66 : a > 0.36 ? 1.02 : 0.4, px = x + d * (8.4 + Math.sin(ang) * 13) * k, py = y - (11.4 + Math.cos(ang) * 13) * k;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const R = 3.5 + p * (7 + s);
    const gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, "rgba(255,255,255," + (0.75 * al) + ")"); gr.addColorStop(0.4, "rgba(" + F.bolt + "," + (0.55 * al) + ")"); gr.addColorStop(1, "rgba(" + F.bolt + ",0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.fill();
    ctx.restore();
    const lf = pSprite("leaf", s === 5 ? "#c4a8f8" : F.petal, q), pt = pSprite(s === 6 ? "star" : "mote", s === 6 ? (a > 0.5 ? F.bolt : F.trail) : F.bolt, q);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const g = -1.0 + i * 2.0 / (n - 1), r = 3 + p * (13 + (i % 2) * 5);
      pDraw(ctx, i % 2 ? pt : lf, px + d * Math.cos(g) * r, py + Math.sin(g) * r + p * p * 5, 0.62 + (i % 3) * 0.1, al, d * (g + p * 6));
    }
  }
  function castFx(ctx, s, x, y, mir, t, alpha, q) {
    const F = FXS[s], k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.2 + i * 0.5) % 1, R = 7 + ph * 16;
      ctx.beginPath(); ctx.ellipse(x, y + 1, R * k, R * 0.38 * k, 0, 0, PI2); ctx.strokeStyle = "rgba(" + (i ? F.trail : F.bolt) + "," + (0.9 * (1 - ph) * A) + ")"; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.restore();
    const bl = pSprite("petal", F.petal, q), mt = pSprite("mote", F.trail, q);
    for (let i = 0; i < 4; i++) {
      const bx = x + [-17, -9, 10, 17][i] * k, by = y + [0, 5, 5, 0][i], gr = Math.min(1, ((t * 1.3 + i * 0.22) % 1) * 2);
      for (let j = 0; j < 5; j++) { const g = j * PI2 / 5 - PI / 2; pDraw(ctx, bl, bx + Math.cos(g) * 2.2 * gr, by + Math.sin(g) * 1.4 * gr, 0.5 * gr, A, g); }
      pDraw(ctx, mt, bx, by, 0.42 * gr, A, 0);
    }
    for (let i = 0; i < 6; i++) { const ph = (t * (0.65 + (i % 3) * 0.1) + i * 0.17) % 1; pDraw(ctx, i % 2 ? mt : bl, x + ([-18, -13, -9.5, 10.5, 14.5, 19][i] + Math.sin(t * 3 + i) * 1.4) * k, y - ph * 31 * k, 0.48 + (i % 3) * 0.1, A * Math.sin(ph * PI), i % 2 ? 0 : t * 3 + i); }
    pDraw(ctx, pSprite("star", F.bolt, q), x + (mir ? -1 : 1) * 13 * k, y - 33 * k, 1.1 + 0.25 * Math.sin(t * 14), A, t * 2);
  }

  // ═════ 階段門檻（跟 TG.KNIGHT_EVO_LV 同步）
  const DEF_LV = [5, 10, 15, 20, 30, 40];
  const evoLv = () => { const tg = root.TG; return tg && Array.isArray(tg.KNIGHT_EVO_LV) ? tg.KNIGHT_EVO_LV : DEF_LV; };
  const stageFromLv = lv => { lv = +lv || 1; const L = evoLv(); let n = 0; for (const v of L) if (lv >= v) n++; return Math.min(6, n); };
  const clamp6 = s => Math.max(0, Math.min(6, s | 0));

  // ═════ 包住原函式
  const STAGES = ART.SYLPH_STAGES;
  if (STAGES && STAGES.length === 5) STAGES.push(
    { id: "dusk", name: "暮影古靈", minLv: 30, desc: "藤蔓髮、透明暮光翅、新月藤杖、發光蘑菇" },
    { id: "worldtree", name: "晨暮世界樹之靈", minLv: 40, desc: "身後半透明世界樹：左半金花、右半紫色星果" }
  );
  const oDraw = ART.drawSylph, oTop = ART.sylphTop, oIcon = ART.sylphIcon;
  ART.sylphStage = stageFromLv;
  function stageOf(o) {
    if (o.stage != null) return clamp6(o.stage);
    if (o.lv != null) return stageFromLv(o.lv);
    return 1;
  }
  function poseOf(o) {
    let a = Math.max(0, Math.min(1, +o.attack || 0));
    if (o.anim === "cast" || (o.anim == null && o.cast)) return { pose: 4, a: 0 };
    if (o.anim === "idle") return { pose: 0, a: 0 };
    if (o.anim === "attack" && !(a > 0)) a = 0.8;
    if (a > 0.1) return { pose: a > 0.62 ? 1 : a > 0.36 ? 2 : 3, a };
    return { pose: 0, a: 0 };
  }
  ART.drawSylph = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o);
    if (s <= 4) return oDraw.call(this, ctx, x, y, o.stage === s ? o : Object.assign({}, o, { stage: s }));
    const t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "sy67|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
    const yy = y + 5, mir = (o.facing || o.dir || 1) < 0, fx = !o.noFx && !(o.alpha <= 0);
    if (fx) particles(ctx, s, x, yy, t, o.alpha, false, q);
    blit(ctx, sprite(key, q, draw), x, yy, mir, o.alpha);
    if (o.flash > 0) blit(ctx, tinted(key, q, draw, "#ffffff"), x, yy, mir, Math.min(1, o.flash) * 0.8 * (o.alpha == null ? 1 : o.alpha));
    if (fx) {
      particles(ctx, s, x, yy, t, o.alpha, true, q);
      if (pose === 4) castFx(ctx, s, x, yy, mir, t, o.alpha, q);
      if (a > 0.05) attackFx(ctx, s, x, yy, mir, a, q);
    }
  };
  ART.sylphTop = stage => { const s = clamp6(stage); return s <= 4 ? oTop(s) : (s === 5 ? -39 : -42); };
  ART.sylphIcon = function (canvas, stage, pose) {
    const s = clamp6(stage);
    if (s <= 4) return oIcon.call(this, canvas, s, pose);
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    const bx = -27, by = s === 5 ? -47 : -52, bw = 54, bh = s === 5 ? 56 : 61, sc = Math.min(W / bw, H / bh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(sc, 0, 0, sc, W / 2 - (bx + bw / 2) * sc, H / 2 - (by + bh / 2) * sc);
    g.lineJoin = "round"; g.lineCap = "round";
    const q = Math.min(4, Math.max(1, Math.ceil(sc * 2) / 2)), p = pose === "attack" ? 1 : pose === "cast" ? 4 : 0;
    particles(g, s, 0, 0, 0.2, 1, false, q);
    const pc = c; c = g;
    try { body(s, 0, p, false); } finally { c = pc; }
    particles(g, s, 0, 0, 0.2, 1, true, q);
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  ART.SYLPH67_ART_VERSION = "929-sylph67-1";
})(typeof window !== "undefined" ? window : globalThis);
