/* 929 文法片語守衛戰：召喚獸第二次進化（Lv15）外觀（成長延伸規格 §7；美術需求清單 §5）
   全部 canvas 自繪向量，比例、描邊、受光跟 art-sprites.js 的召喚獸同一套（側面朝右、腳底 y＝0）。
   體型只比第一次進化大一點（約 1.05～1.1 倍），靠配色、光效、細節分出進階；不畫成魔王尺寸。

     fox     暮焰天狐  九條尾巴、尾尖紫色火焰、身上暮光橘紋、額頭新月
     wolf    星雷神狼  深藍狼、閃電鬃毛、額頭一顆星、身邊星點
     turtle  深淵玄武  圓圓小龜、深海岩石殼長滿發光珊瑚（青、粉）、尾巴是一條小蛇、大眼睛
                       （刻意不畫山峰：和第一次進化「玄武」、第三大陸巨獸「山岳巨龜」分開）
     phoenix 永夜冰凰  冰藍鳳凰、翅膀末端漸層到深紫夜空、尾羽掛小冰晶
     unicorn 日冕天馬  白金天馬、頭後一圈日冕光環、翅膀羽毛金邊

   ── 介面（要在 art/art-sprites.js 之後載入）
     ART.summon(ctx, id, evolved, x, y, t, st)：evolved === 2（或 st.evo === 2）→ 本檔；其他（false／true／1）照原函式。
         st.spawnT（登場光 0→1）、st.dir、st.alpha 跟原版一樣；第二次進化的登場光是紫金色。
     ART.icon(canvas, "summon", id, lv)：lv ≥ 15 或 lv === "evo2" → 本檔畫；其他交原函式。
     ART.SUMMON_EVO2[id] → { name }；ART.summonEvo2(id) → 同左（沒有就 null）；ART.SUMMON_EVO2_LV = 15
*/
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  if (!ART.summon) return;   // 必須先載入 art/art-sprites.js
  const PI = Math.PI, PI2 = PI * 2;
  const FALLBACK_T = { ol: "#0c1122", olw: 1.14, lightLeft: false, gold: "#E1B86A", goldL: "#F3D494", pupil: "#120a1e", shadowRGB: "0,0,10", shadowA: .42, horn: "#f3d494",
    fox: ["#ffb878", "#f0722a", "#a83e14"], boltY: "#fff07a" };
  let T = ART.theme || FALLBACK_T;
  let c = null, NOFX = false;

  // ═════ 小工具（同 art-sprites.js）
  const ell = (x, y, rx, ry, rot) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, PI2); };
  const circ = (x, y, r) => ell(x, y, r, r);
  const poly = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close !== false) c.closePath(); };
  function paint(fill, stroke, lw) { if (fill) { c.fillStyle = fill; c.fill(); } if (stroke !== null) { c.strokeStyle = stroke || T.ol; c.lineWidth = lw || T.olw; c.stroke(); } }
  const line = (pts, col, lw) => { poly(pts, false); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  function limb(pts, col, w) { line(pts, T.ol, w + T.olw * 2); line(pts, col, w); }
  const lg = (x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const rg = (x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  function shadow(x, y, rx, ry, a) { if (NOFX) return; ell(x, y, rx, ry); c.fillStyle = `rgba(${T.shadowRGB},${a == null ? T.shadowA : a})`; c.fill(); }
  function glow(x, y, r, col, a) { if (NOFX) return; c.save(); c.globalCompositeOperation = "lighter"; circ(x, y, r); c.fillStyle = rg(x, y, 0, r, [col.replace("A", a), col.replace("A", 0)]); c.fill(); c.restore(); }
  function union(shapes, fill, lw) { c.strokeStyle = T.ol; c.lineWidth = (lw || T.olw) * 2; for (const s of shapes) { s(); c.stroke(); } c.fillStyle = fill; for (const s of shapes) { s(); c.fill(); } }
  const sg3 = (x, r, p) => lg(x - r, 0, x + r, 0, T.lightLeft ? [p[0], p[1], p[2]] : [p[2], p[1], p[0]]);
  function star(x, y, r, fill, lw) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, k = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); paint(fill, T.ol, lw || T.olw * 0.6); }
  function star4(g, x, y, r, k) { k = k || 0.28; g.beginPath(); for (let i = 0; i < 8; i++) { const a = -PI / 2 + i * PI / 4, d = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }
  function zig(x1, y1, x2, y2, seed, n, amp) {
    let s = seed * 9301 + 49297; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const pts = [[x1, y1]], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let i = 1; i < n; i++) { const k = i / n, o = (R() - 0.5) * 2 * amp; pts.push([x1 + dx * k + nx * o, y1 + dy * k + ny * o]); }
    pts.push([x2, y2]); return pts;
  }
  function crescent(x, y, r, rot, th) {
    const d = r * (th || 0.55), r2 = r * 0.86, ux = Math.cos(rot), uy = Math.sin(rot);
    const a = (d * d + r * r - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
    const px = x + ux * a, py = y + uy * a, p1 = [px - uy * h, py + ux * h], p2 = [px + uy * h, py - ux * h], cx2 = x + ux * d, cy2 = y + uy * d;
    c.beginPath(); c.arc(x, y, r, Math.atan2(p1[1] - y, p1[0] - x), Math.atan2(p2[1] - y, p2[0] - x), false);
    c.arc(cx2, cy2, r2, Math.atan2(p2[1] - cy2, p2[0] - cx2), Math.atan2(p1[1] - cy2, p1[0] - cx2), true); c.closePath();
  }
  // 小冰晶（菱形）
  function gem(x, y, r, fill) { poly([[x, y - r * 1.4], [x + r, y], [x, y + r * 1.4], [x - r, y]]); paint(fill, T.ol, 0.4); }

  // 側面四足走跑腿位（4 幀，同 art-sprites.js）
  const LEGS = [[2, -2, -1.5, 1.5], [0.5, -0.5, 1.5, -1.5], [-2, 2, 1.5, -1.5], [-0.5, 0.5, -1.5, 1.5]];
  function legs4(x, y, fr, xs, len, w, col) { const L = LEGS[fr]; xs.forEach((lx, i) => { const o = L[i]; limb([[x + lx, y - len], [x + lx + o, y - 0.6]], col, w); }); }
  // 第二次進化共同標記：腳下紫金虛線環（快取在本體裡）
  function evoRing(rx, ry, a, b) {
    if (NOFX) return;
    c.save(); c.globalCompositeOperation = "lighter";
    ell(0, 0.6, rx, ry); c.fillStyle = rg(0, 0.6, 1, rx, ["rgba(" + a + ",.32)", "rgba(" + b + ",.16)", "rgba(" + b + ",0)"]); c.fill();
    c.restore();
    ell(0, 0.6, rx * 0.86, ry * 0.86); c.strokeStyle = "rgba(" + a + ",.85)"; c.lineWidth = 0.7; c.setLineDash([2, 1.6]); c.stroke(); c.setLineDash([]);
  }

  // ═════ 暮焰天狐
  function duskTail(x, y, ang, len, w, fr, i) {
    c.save(); c.translate(x, y); c.rotate(ang + Math.sin(fr * PI / 2 + i) * 0.1);
    c.beginPath(); c.moveTo(0, -w * 0.5); c.bezierCurveTo(len * 0.4, -w * 1.25, len * 0.8, -w * 0.65, len, 0); c.bezierCurveTo(len * 0.75, w * 0.3, len * 0.4, w * 1.1, 0, w * 0.5); c.closePath();
    paint(lg(0, 0, len, 0, ["#f0722a", "#ff9a48", "#c45af0", "#f0d0ff"]));
    c.beginPath(); c.moveTo(len * 0.35, -w * 0.2); c.quadraticCurveTo(len * 0.7, -w * 0.3, len * 0.9, 0); c.strokeStyle = "rgba(255,240,255,.8)"; c.lineWidth = 0.6; c.stroke();
    c.restore();
  }
  function fox2(fr) {
    const s = 1.4;
    shadow(0, 0.6, 10 * s, 2.6 * s);
    c.save(); c.scale(s, s);
    evoRing(13, 4.2, "255,160,90", "180,100,255");
    glow(-4, -11, 17, "rgba(190,110,255,A)", 0.45); glow(2, -9, 12, "rgba(255,140,60,A)", 0.4);
    // 九條尾巴：扇形展開（後排深、前排亮）
    for (let i = 0; i < 9; i++) duskTail(-6, -9, PI - 0.55 + i * 0.2, 11 + (i % 2) * 1.6, 3, fr, i);
    legs4(0, 0, fr, [-5, -3, 3.5, 5.5], 6, 1.5, "#8a3412");
    ell(0, -8, 8, 4.4); paint(sg3(0, 8, ["#ffc690", "#f07a2a", "#a83e14"]));
    ell(2, -6.4, 4.4, 2.2); paint("#fff4e6", null);
    // 暮光紋（橘轉紫的三道弧紋）
    for (const [x0, col] of [[-4.5, "#7a2ab0"], [-1.6, "#b0401a"], [1.4, "#7a2ab0"]]) { c.beginPath(); c.moveTo(x0, -12); c.quadraticCurveTo(x0 + 1.4, -9.6, x0 + 0.4, -7.8); c.strokeStyle = col; c.lineWidth = 0.9; c.stroke(); }
    // 頭
    for (const e of [-1, 1]) { poly([[7 + e * 1.6, -15], [8 + e * 2.2, -20.5], [10 + e * 1.4, -15.5]]); paint("#f07a2a"); poly([[7.8 + e * 1.6, -15.6], [8.2 + e * 1.9, -18.8], [9.4 + e * 1.4, -15.8]]); paint("#5a1a7a", null); }
    for (const e of [-1, 1]) { glow(8 + e * 2.2, -20.8, 2.4, "rgba(200,120,255,A)", 0.9); poly([[8 + e * 2.2, -23], [8.9 + e * 2.2, -20.6], [7.3 + e * 2.2, -20.6]]); paint("#d890ff", null); }
    union([() => ell(8.5, -13, 4.2, 3.6), () => poly([[10, -14.6], [15, -12.2], [10, -10.5]])], "#ffc690");
    poly([[10, -12], [15, -12.2], [11, -10.4]]); paint("#fff4e6", null);
    circ(15, -12.3, 0.8); paint(T.ol, null);
    ell(9.8, -13.8, 1.05, 1.2); paint(T.pupil, null); circ(10.1, -14.2, 0.35); paint("#ffffff", null);
    // 額頭新月
    glow(8.4, -16.8, 3.2, "rgba(255,210,120,A)", 0.9);
    crescent(8.4, -16.8, 1.7, -PI / 4, 0.55); paint("#ffe9a0", T.ol, 0.4);
    // 紫火星點
    if (!NOFX) for (let i = 0; i < 4; i++) { const px = -10 + i * 5, py = -19 - ((i * 5 + fr * 3) % 7); glow(px, py, 3, "rgba(190,110,255,A)", 0.9); circ(px, py, 0.7); paint("#f4e0ff", null); }
    c.restore();
  }

  // ═════ 星雷神狼
  function wolf2(fr) {
    const s = 1.38, P = ["#8ea8ff", "#3a4cb0", "#18205a"];
    shadow(0, 0.6, 11 * s, 2.8 * s);
    c.save(); c.scale(s, s);
    evoRing(13, 4.2, "255,230,120", "120,150,255");
    glow(0, -11, 19, "rgba(110,140,255,A)", 0.55);
    // 尾（尾尖一道閃電）
    c.beginPath(); c.moveTo(-7, -10); c.quadraticCurveTo(-13, -12 + (fr % 2), -15, -17); c.quadraticCurveTo(-12, -9, -7, -7.5); c.closePath(); paint(P[1]);
    line(zig(-14.6, -16.6, -18, -21.6, 3 + fr, 3, 1), T.ol, 2.2); line(zig(-14.6, -16.6, -18, -21.6, 3 + fr, 3, 1), T.boltY, 1);
    legs4(0, 0, fr, [-5.5, -3.5, 4, 6], 6.5, 1.7, P[2]);
    ell(0, -9, 8.5, 4.6); paint(sg3(0, 8.5, P));
    // 星點花紋
    for (const [px, py, r] of [[-4, -10, 0.9], [-1, -7.4, 0.6], [2.4, -10.6, 0.7]]) { star4(c, px, py, r * 1.8, 0.3); paint("#e6f0ff", null); }
    // 閃電鬃毛：七道高低錯落
    for (let i = 0; i < 7; i++) {
      const bx = -5.4 + i * 2.1, h = 5.6 + (i % 2) * 2.2 + (i === 3 ? 1.4 : 0);
      poly([[bx - 1.2, -12.4], [bx + 0.5, -12.4 - h], [bx + 0.1, -12.4 - h * 0.5], [bx + 1.7, -12.6]]); paint(i % 2 ? "#fff6a8" : "#9ae8ff", T.ol, 0.5);
    }
    // 頭
    poly([[6, -12], [9, -19.5], [10.5, -13]]); paint(P[1]);
    union([() => ell(9, -13.5, 4.2, 3.6), () => poly([[11, -15], [16.5, -12.6], [11, -10.6]])], "#a8bcff");
    poly([[11, -12.4], [16.5, -12.6], [11.6, -10.8]]); paint("#e6eeff", null);
    circ(16.4, -12.7, 0.8); paint(T.ol, null);
    poly([[9.2, -14.8], [11.6, -14.6], [10.8, -13.6]]); paint("#9affff", null); glow(10.4, -14.3, 3, "rgba(150,240,255,A)", 0.9);
    // 額頭一顆星
    glow(8.4, -17.4, 3.6, "rgba(255,235,140,A)", 0.95); star(8.4, -17.4, 2, "#fff2a0", 0.45);
    // 環繞的星點與電弧
    if (!NOFX) {
      for (let i = 0; i < 3; i++) { const a = fr * 0.8 + i * 2.1; line(zig(Math.cos(a) * 12, -10 + Math.sin(a) * 6, Math.cos(a) * 17, -12 + Math.sin(a) * 8, i + fr, 3, 1.4), "rgba(255,250,190,.95)", 0.8); }
      for (let i = 0; i < 4; i++) { const a = fr * PI / 8 + i * PI / 2; star4(c, Math.cos(a) * 14, -12 + Math.sin(a) * 7, 1.6, 0.3); paint("#ffffff", null); }
    }
    c.restore();
  }

  // ═════ 深淵玄武（小、圓、可愛）
  function coral(x, y, h, col, gl) {
    glow(x, y - h * 0.6, h * 0.9, gl, 0.7);
    limb([[x, y], [x, y - h]], col, 1.1);
    limb([[x, y - h * 0.45], [x - h * 0.45, y - h * 0.85]], col, 0.9);
    limb([[x, y - h * 0.6], [x + h * 0.4, y - h * 0.95]], col, 0.9);
    for (const [px, py] of [[x, y - h], [x - h * 0.45, y - h * 0.85], [x + h * 0.4, y - h * 0.95]]) { circ(px, py, 0.75); paint("#ffffff", null); }
  }
  function turtle2(fr) {
    const s = 1.22, hb = fr % 2 ? -0.6 : 0;
    shadow(0, 0.8, 12 * s, 3.4 * s);
    c.save(); c.scale(s, s);
    evoRing(14, 4.6, "110,240,230", "255,130,200");
    glow(0, -9, 17, "rgba(90,220,230,A)", 0.4);
    // 尾巴＝小蛇（從殼後方繞出來，抬頭朝外看）
    c.beginPath(); c.moveTo(-10, -3); c.bezierCurveTo(-15, -2, -17, -7, -14.5, -10.5); c.bezierCurveTo(-12.6, -13, -15.4, -15.6, -17.4, -15);
    c.strokeStyle = T.ol; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = "#3aa08a"; c.lineWidth = 2; c.stroke();
    c.strokeStyle = "rgba(200,255,230,.6)"; c.lineWidth = 0.5; c.setLineDash([0.8, 1]); c.stroke(); c.setLineDash([]);
    ell(-18, -15.4, 2.2, 1.8, -0.3); paint("#4ab89c"); circ(-18.8, -16, 0.55); paint(T.pupil, null); circ(-18.9, -16.2, 0.2); paint("#ffffff", null);
    line([[-20, -15], [-21.2, -14.6]], "#ff6a8a", 0.45);
    // 腳
    for (const [dx, dy] of [[-8.6, -1.2], [8.6, -1.2], [-5.6, 0.6], [5.6, 0.6]]) { ell(dx, dy, 2.8, 2.2); paint("#4aa08c"); }
    // 殼：圓圓的半球，深海岩石色＋發光斑點
    const shell = () => { c.beginPath(); c.moveTo(-11.2, -3); c.bezierCurveTo(-12, -15.5, -5, -17.5, 0, -17.5); c.bezierCurveTo(5, -17.5, 12, -15.5, 11.2, -3); c.quadraticCurveTo(0, 0.2, -11.2, -3); c.closePath(); };
    shell(); paint(sg3(0, 12, ["#6a8cae", "#34567a", "#18283e"]));
    c.save(); shell(); c.clip();
    for (const [px, py, w] of [[-5.5, -9, 3], [0, -12.5, 3.4], [5.5, -9, 3], [-2.8, -4.8, 2.6], [2.8, -4.8, 2.6]]) { poly([[px - w, py], [px - w * 0.5, py - w * 0.8], [px + w * 0.5, py - w * 0.8], [px + w, py], [px + w * 0.5, py + w * 0.8], [px - w * 0.5, py + w * 0.8]]); paint("rgba(140,180,210,.35)", "rgba(10,20,40,.55)", 0.55); }
    for (const [px, py] of [[-7, -6], [6.4, -12], [-2, -14.6], [8, -5.6]]) { circ(px, py, 0.6); paint("rgba(160,255,240,.9)", null); }
    c.restore();
    shell(); paint(null, T.ol, T.olw);
    c.beginPath(); c.moveTo(-11.2, -3); c.quadraticCurveTo(0, 0.2, 11.2, -3); c.strokeStyle = "#5af0e0"; c.lineWidth = 1.5; c.stroke();
    // 殼上的發光珊瑚（青、粉）
    coral(-4.6, -15, 4.4, "#ff8ac8", "rgba(255,120,200,A)");
    coral(2.2, -16.6, 5.2, "#5af0e0", "rgba(90,240,230,A)");
    coral(7.2, -13.4, 3.6, "#ffa8d8", "rgba(255,140,210,A)");
    ell(-8.4, -11.6, 1.6, 1.1); paint("#ff8ac8", T.ol, 0.4);
    // 頭（從殼前緣探出，大眼睛）
    ell(0, -1 + hb, 4.6, 3.8); paint(sg3(0, 4.6, ["#9ae8d0", "#4aa08c", "#256458"]));
    for (const e of [-1, 1]) {
      circ(e * 1.85, -1.8 + hb, 1.45); paint("#ffffff", T.ol, 0.45);
      circ(e * 1.85 + 0.15, -1.6 + hb, 0.95); paint(T.pupil, null);
      circ(e * 1.85 - 0.25, -2.2 + hb, 0.38); paint("#ffffff", null); circ(e * 1.85 + 0.45, -1.1 + hb, 0.18); paint("#ffffff", null);
    }
    for (const e of [-1, 1]) { ell(e * 3.2, 0.2 + hb, 0.8, 0.5); paint("rgba(255,140,180,.55)", null); }
    c.beginPath(); c.moveTo(-0.9, 0.9 + hb); c.quadraticCurveTo(0, 1.7 + hb, 0.9, 0.9 + hb); c.strokeStyle = T.ol; c.lineWidth = 0.55; c.stroke();
    // 泡泡
    if (!NOFX) for (let i = 0; i < 3; i++) { const px = -6 + i * 6, py = -20 - ((i * 4 + fr * 2) % 6); circ(px, py, 0.9 + (i % 2) * 0.3); c.strokeStyle = "rgba(190,255,250,.85)"; c.lineWidth = 0.45; c.stroke(); }
    c.restore();
  }

  // ═════ 永夜冰凰（飛行）
  function phoenix2(fr) {
    const s = 1.38, by = -15 + [0, -1, -1.6, -0.6][fr], wk = [1, 0.55, -0.2, 0.55][fr];
    const P = ["#f2fdff", "#8ad8ff", "#3a6ad0"], NIGHT = ["#4a3aa8", "#2a1a66"];
    shadow(0, 0.6, 8 * s, 2.2 * s, T.shadowA * 0.6);
    c.save(); c.scale(s, s);
    evoRing(10, 3.4, "150,220,255", "170,120,255");
    glow(0, by, 20, "rgba(140,200,255,A)", 0.5); glow(0, by + 4, 14, "rgba(150,110,255,A)", 0.35);
    // 尾羽（5 根，末端深紫，掛冰晶）
    const nT = 5;
    for (let i = 0; i < nT; i++) {
      const a = (i - (nT - 1) / 2) * 0.34, ex = Math.sin(a) * 11 + Math.sin(fr + i) * 1.2, ey = by + 18 - Math.abs(a) * 4;
      c.beginPath(); c.moveTo(-1.4, by + 3); c.quadraticCurveTo(ex - 3.6, (by + ey) / 2 + 2, ex - 1.4, ey); c.quadraticCurveTo(ex, ey + 2.4, ex + 1.4, ey); c.quadraticCurveTo(ex + 3.6, (by + ey) / 2 + 2, 1.4, by + 3); c.closePath();
      paint(lg(0, by, 0, ey + 2, [P[1], "#6a7ae0", NIGHT[1]]));
      gem(ex, ey + 3.4, 0.9, "#e6fbff");
    }
    // 翅膀：冰藍→深紫夜空，末端星點
    for (const e of [-1, 1]) {
      c.save(); c.translate(e * 2, by - 1); c.scale(1, wk);
      const wing = () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(e * 7, -10, e * 17, -9); c.lineTo(e * 15, -6); c.lineTo(e * 17.5, -4); c.lineTo(e * 14, -1.8); c.lineTo(e * 15.5, 0.4); c.lineTo(e * 10.5, 1); c.quadraticCurveTo(e * 5, 3, 0, 2.5); c.closePath(); };
      wing(); paint(lg(0, 0, e * 17, 0, [P[0], P[1], "#5a5ad0", NIGHT[1]]));
      if (!NOFX) { c.save(); wing(); c.clip(); for (const [px, py] of [[13, -6.5], [15.4, -2.4], [11.6, -1], [10.4, -5]]) { star4(c, e * px, py, 0.9, 0.3); c.fillStyle = "#ffffff"; c.fill(); } c.restore(); }
      c.beginPath(); c.moveTo(e * 3, -1); c.lineTo(e * 12, -4.5); c.moveTo(e * 3, 0.5); c.lineTo(e * 11, -0.5); c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 0.5; c.stroke();
      c.restore();
    }
    ell(0, by, 3.6, 5); paint(lg(0, by - 5, 0, by + 5, [P[0], P[1]]));
    circ(0, by - 6, 3); paint(P[0]);
    poly([[0, by - 5.6], [2.8, by - 4.8], [0, by - 4.2]]); paint(T.goldL, T.ol, 0.5);
    circ(0.8, by - 6.6, 0.65); paint(T.pupil, null);
    // 冠羽三根＋額頭小新月
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-0.6 + i * 0.6, by - 8.6); c.quadraticCurveTo(-2 + i * 2, by - 12, -3 + i * 3, by - 13.4 - (i === 1 ? 1.6 : 0)); c.strokeStyle = T.ol; c.lineWidth = 1.8; c.stroke(); c.strokeStyle = i === 1 ? "#b090ff" : P[1]; c.lineWidth = 0.8; c.stroke(); gem(-3 + i * 3, by - 13.6 - (i === 1 ? 1.6 : 0), 0.7, "#e6fbff"); }
    crescent(-0.4, by - 7.6, 1.2, -PI / 4, 0.55); paint("#d8c8ff", null);
    if (!NOFX) for (let i = 0; i < 4; i++) { const px = -9 + i * 6, py = by + 6 + ((i * 3 + fr * 2) % 6); gem(px, py, 0.6, "#ffffff"); }
    c.restore();
  }

  // ═════ 日冕天馬
  function unicorn2(fr) {
    const s = 1.32, U = ["#ffffff", "#fff4d8", "#d8b878"];
    shadow(0, 0.6, 11 * s, 2.8 * s);
    c.save(); c.scale(s, s);
    evoRing(13, 4.2, "255,220,120", "255,170,90");
    glow(0, -12, 22, T.bossAura || "rgba(255,190,90,A)", 0.5);
    const M = ["#fff6c8", "#ffd27a", "#ffb060", "#ffe8a8"];
    // 日冕光環（頭後）
    const hx = 10, hy = -19;
    glow(hx - 1, hy, 9, "rgba(255,220,130,A)", 0.9);
    c.beginPath(); for (let i = 0; i < 24; i++) { const a = i * PI / 12, r = i % 2 ? 5.4 : 7.6; c.lineTo(hx - 1 + Math.cos(a) * r, hy + Math.sin(a) * r); } c.closePath(); paint(lg(hx, hy - 8, hx, hy + 8, ["#fff2b0", "#ffb24a"]), T.ol, 0.6);
    circ(hx - 1, hy, 5.2); paint("#fff8e0", null);
    // 尾
    c.beginPath(); c.moveTo(-8, -11); c.quadraticCurveTo(-14, -10 + (fr % 2), -13, -3); c.quadraticCurveTo(-11, -8, -7.5, -8.5); c.closePath(); paint(lg(-13, -11, -8, -3, [M[0], M[1], M[2]]));
    // 翅膀（白羽金邊，後翅略暗）
    for (const e of [1, -1]) {
      c.save(); c.translate(-1, -13); c.scale(1, [1, 0.7, 0.4, 0.7][fr]);
      const w = () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-4, -11, -13 + e, -14); c.lineTo(-10.5, -10); c.lineTo(-13, -8); c.lineTo(-9, -5.6); c.lineTo(-10.4, -2.6); c.quadraticCurveTo(-4, -1, 0, 1); c.closePath(); };
      w(); paint(e > 0 ? "#ffffff" : "#efe6d0");
      c.beginPath(); c.moveTo(-13 + e, -14); c.lineTo(-10.5, -10); c.lineTo(-13, -8); c.lineTo(-9, -5.6); c.lineTo(-10.4, -2.6); c.strokeStyle = "#E1B86A"; c.lineWidth = 1.1; c.stroke();
      line([[-2, -2], [-9, -9]], "rgba(200,160,80,.5)", 0.45);
      c.restore();
    }
    legs4(0, 0, fr, [-5.5, -3.5, 4, 6], 7.5, 1.6, U[2]);
    for (let i = 0; i < 4; i++) { const lx = [-5.5, -3.5, 4, 6][i]; c.beginPath(); c.rect(lx - 1.1 + LEGS[fr][i], -1.6, 2.2, 1.6); paint("#ecbe5e", null); }
    ell(0, -10.5, 8.5, 4.6); paint(sg3(0, 8.5, U));
    // 金色胸飾
    c.beginPath(); c.moveTo(4.6, -12.6); c.quadraticCurveTo(7, -9.4, 8.2, -12.8); c.strokeStyle = "#E1B86A"; c.lineWidth = 1; c.stroke(); circ(6.6, -10.4, 0.8); paint("#ffb24a", T.ol, 0.35);
    // 脖子＋頭
    poly([[4.5, -13], [7, -19], [10.5, -18], [9, -10.5]]); paint(U[1]);
    union([() => ell(10, -19, 3.4, 2.8), () => { c.beginPath(); c.rect(10, -20.2, 5.4, 3.6); }], U[0]);
    circ(10.7, -19.6, 0.75); paint(T.pupil, null); circ(14.6, -18, 0.5); paint("#c8a878", null);
    poly([[8.2, -21], [9, -23.4], [9.8, -21.2]]); paint(U[1]);
    // 角（金）
    poly([[10.6, -21.6], [14.5, -29.5], [12.2, -21]]); paint(lg(10, -21, 14, -29, ["#fff6d8", "#ecbe5e"]));
    for (let i = 1; i < 4; i++) line([[10.9 + i * 0.85, -21.8 - i * 1.6], [11.8 + i * 0.85, -21.4 - i * 1.6]], "rgba(140,90,30,.6)", 0.5);
    glow(14.5, -29.5, 5, "rgba(255,220,130,A)", 0.95);
    // 鬃毛（金白）
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(9 - i * 1.6, -21 + i * 2.4); c.quadraticCurveTo(5 - i * 2, -21 + i * 2.6 + (fr % 2), 4.5 - i * 1.4, -16 + i * 2.2); c.quadraticCurveTo(6 - i * 1.4, -18 + i * 2.4, 8.4 - i * 1.4, -18.6 + i * 2.4); c.closePath(); paint(M[i % M.length]); }
    if (!NOFX) for (let i = 0; i < 4; i++) { const px = -8 + i * 5, py = -24 - ((i * 4 + fr * 2) % 6); star(px, py, 1.4, "#fff6c8", 0.5); }
    c.restore();
  }

  const SUM2 = { fox: fox2, wolf: wolf2, turtle: turtle2, phoenix: phoenix2, unicorn: unicorn2 };
  const NAMES = { fox: "暮焰天狐", wolf: "星雷神狼", turtle: "深淵玄武", phoenix: "永夜冰凰", unicorn: "日冕天馬" };
  ART.SUMMON_EVO2 = {}; for (const k in NAMES) ART.SUMMON_EVO2[k] = { name: NAMES[k] };
  ART.summonEvo2 = id => ART.SUMMON_EVO2[id] || null;
  ART.SUMMON_EVO2_LV = 15;

  // ═════ 離屏快取
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 4e6;
  const BOX = { w: 76, h: 70, ox: 38, oy: 54 };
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
    c = g; T = ART.theme || FALLBACK_T;
    try { fn(g, cv); } finally { c = pc; NOFX = pn; }
    e = { cv }; cache.set(k, e); cachePx += W * H;
    while (cachePx > CACHE_MAX && cache.size > 1) { const it = cache.entries().next().value; if (it[0] === k) break; cache.delete(it[0]); cachePx -= it[1].cv.width * it[1].cv.height; }
    return e;
  }
  function blit(ctx, e, x, y, mirror, alpha) {
    if (!e) return;
    const pa = ctx.globalAlpha;
    if (alpha != null && alpha < 1) { if (alpha <= 0) return; ctx.globalAlpha = pa * alpha; }
    if (mirror) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(e.cv, -BOX.ox, -BOX.oy, BOX.w, BOX.h); ctx.restore(); }
    else ctx.drawImage(e.cv, x - BOX.ox, y - BOX.oy, BOX.w, BOX.h);
    ctx.globalAlpha = pa;
  }
  ART.summonEvo2CacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearSummonEvo2Cache = () => { cache.clear(); cachePx = 0; };

  // 登場光（照原版 summonSpawnFx，顏色改紫金）
  function spawnFx(ctx, x, y, k, front) {
    const f = 1 - k, col = "255,214,120", col2 = "190,140,255";
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    if (!front) {
      const w = 6 + 12 * f, top = y - 50 - 10 * f;
      const g = ctx.createLinearGradient(0, top, 0, y); g.addColorStop(0, "rgba(" + col2 + ",0)"); g.addColorStop(0.55, "rgba(" + col2 + "," + (0.5 * f) + ")"); g.addColorStop(1, "rgba(255,240,210," + (0.85 * f) + ")");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w * 0.55, top); ctx.lineTo(x + w * 0.55, top); ctx.lineTo(x + w, y); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill();
      const R = 20 * (0.6 + f * 0.6), gg = ctx.createRadialGradient(x, y - 4, 0, x, y - 4, R);
      gg.addColorStop(0, "rgba(" + col + "," + f + ")"); gg.addColorStop(0.5, "rgba(" + col2 + "," + (0.35 * f) + ")"); gg.addColorStop(1, "rgba(" + col2 + ",0)");
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y - 4, R, 0, PI2); ctx.fill();
    } else {
      const rx = 6 + 19 * Math.sqrt(k);
      ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.38, 0, 0, PI2); ctx.strokeStyle = "rgba(" + col + "," + (0.95 * f) + ")"; ctx.lineWidth = 1.6 * f + 0.4; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, rx * 0.62, rx * 0.24, 0, 0, PI2); ctx.strokeStyle = "rgba(" + col2 + "," + (0.85 * f) + ")"; ctx.lineWidth = 0.9; ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = i * PI2 / 6 + 0.4, r = 6 + 10 * k, px = x + Math.cos(a) * r, py = y - 4 - k * (14 + (i % 3) * 6) + Math.sin(a) * r * 0.35, s = 1.6 * f + 0.3; ctx.fillStyle = (i % 2 ? "rgba(225,200,255," : "rgba(255,245,210,") + f + ")"; ctx.fillRect(px - s * 0.25, py - s, s * 0.5, s * 2); ctx.fillRect(px - s, py - s * 0.25, s * 2, s * 0.5); }
    }
    ctx.restore();
  }

  // ═════ 包住原函式
  const oSummon = ART.summon, oIcon = ART.icon;
  ART.summon = function (ctx, id, evolved, x, y, t, st) {
    st = st || {};
    if (!(evolved === 2 || st.evo === 2) || !SUM2[id]) return oSummon.apply(this, arguments);
    const fn = SUM2[id], q = qOf(ctx);
    const fr = Math.floor((t || 0) * (id === "turtle" ? 3 : 9)) & 3, key = "s2|" + id + "|" + fr;
    const sp = st.spawnT != null && st.spawnT >= 0 && st.spawnT < 1 ? +st.spawnT : -1;
    let al = st.alpha, dy = 0;
    if (sp >= 0) { spawnFx(ctx, x, y + 5, sp, false); al = (al == null ? 1 : al) * Math.min(1, sp * 3); dy = -7 * (1 - Math.min(1, sp * 2.2)) * (1 - Math.min(1, sp * 2.2)); }
    blit(ctx, sprite(key, q, () => fn(fr)), x, y + 5 + dy, (st.dir || 1) < 0, al);
    if (sp >= 0) spawnFx(ctx, x, y + 5, sp, true);
  };
  // 圖示取景（只看本體，邏輯座標；照原版 34×sc 的框，依每隻外型微調）
  const FRAME = { fox: [-21, -36, 46, 40], wolf: [-24, -37, 50, 42], turtle: [-27, -30, 46, 36], phoenix: [-27, -44, 54, 46], unicorn: [-20, -42, 46, 46] };
  ART.icon = function (canvas, kind, id, lv, branch) {
    const want = kind === "summon" && SUM2[id] && (lv === "evo2" || (+lv) >= 15);
    if (!want) return oIcon && oIcon.apply(this, arguments);
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, [bx, by, bw, bh] = FRAME[id], s = Math.min(W / bw, H / bh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(s, 0, 0, s, W / 2 - (bx + bw / 2) * s, H / 2 - (by + bh / 2) * s);
    g.lineJoin = "round"; g.lineCap = "round";
    const pc = c; c = g; T = ART.theme || FALLBACK_T;
    try { SUM2[id](0); } finally { c = pc; g.setTransform(1, 0, 0, 1, 0, 0); }
  };
  ART.SUMMON_EVO2_ART_VERSION = "929-summon-evo2-1";
})(typeof window !== "undefined" ? window : globalThis);
