/* 929 文法片語守衛戰：文法騎士第 6、7 階外觀（成長延伸規格 §3；美術需求清單 §4）
   全部 canvas 自繪向量，比例、描邊、受光跟 art/knight-art.js 第 1～5 階同一套（圓胖 Q 版、腳底 y＝0、右側受光）。

   ── 兩個新階段（接在 ART.KNIGHT_STAGES 後面，索引 5、6）
     5 暮影聖騎士   Lv 30   深紫全身甲＋暮光橘描邊、新月頭盔、夕陽漸層披風、暮光劍、新月鳶盾、紫橘地面光＋上升餘燼
     6 晨暮雙星騎士 Lv 40   盔甲左半暮影紫、右半晨星金；胸口一金一紫兩顆星；星空披風；新月＋星冠與雙色光環；雙色光柱＋兩顆環繞星

   ── 介面：本檔「包住」knight-art.js 的函式（要在 knight-art.js 之後載入）
     ART.drawKnight(ctx,x,y,o)：o.stage ≤ 4 → 原函式；5、6 → 本檔。其他欄位（t attack block flash dir/facing alpha noFx sel anim）一樣。
     ART.knightStage(lv)：門檻讀 TG.KNIGHT_EVO_LV（有載入引擎時），沒有就用 [5,10,15,20,30,40]。
     ART.knightTop(stage)、ART.knightIcon(canvas,stage,pose)：5、6 走本檔，其餘原函式。
     ART.installKnightStages(getStage)：重新定義成可到 6 階（原版會把階段夾在 0～4）。
     ART.KNIGHT_FX[5]、[6]：揮砍弧光／粒子色，給絕招演出取色。
*/
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  if (!ART.drawKnight) return;   // 必須先載入 art/knight-art.js
  const PI = Math.PI, PI2 = PI * 2;
  const FALLBACK_T = { ol: "#0c1122", olw: 1.14, lightLeft: false, gold: "#E1B86A", goldL: "#F3D494", pupil: "#120a1e", skin: "#f0c8a0", shadowRGB: "0,0,10", shadowA: .42, allyRing: "#6ac8ff", allyRingFill: "rgba(106,200,255,.18)" };
  let T = ART.theme || FALLBACK_T;
  let c = null, NOFX = false;

  // ═════ 小工具（同 knight-art.js）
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
  const lg = (x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const lgs = (x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach(([o, s]) => g.addColorStop(o, s)); return g; };   // 指定位置（硬分界用）
  const rg = (x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  function shadow(x, y, rx, ry, a) { if (NOFX) return; ell(x, y, rx, ry); c.fillStyle = `rgba(${T.shadowRGB},${a == null ? T.shadowA : a})`; c.fill(); }
  function glow(x, y, r, col, a) { if (NOFX) return; c.save(); c.globalCompositeOperation = "lighter"; circ(x, y, r); c.fillStyle = rg(x, y, 0, r, [col.replace("A", a), col.replace("A", 0)]); c.fill(); c.restore(); }
  const sg3 = (x, r, p) => lg(x - r, 0, x + r, 0, T.lightLeft ? [p[0], p[1], p[2]] : [p[2], p[1], p[0]]);
  function star(x, y, r, fill, lw) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, k = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); paint(fill, T.ol, lw || T.olw * 0.7); }
  function star4(g, x, y, r, k) { k = k || 0.28; g.beginPath(); for (let i = 0; i < 8; i++) { const a = -PI / 2 + i * PI / 4, d = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }
  function scaledPath(x, y, k, fn) { c.save(); c.translate(x, y); c.scale(k, k); fn(); c.restore(); }
  // 新月：外圓半徑 r，開口朝 rot 方向
  function crescent(x, y, r, rot, th) {
    const d = r * (th || 0.55), r2 = r * 0.86, ux = Math.cos(rot), uy = Math.sin(rot);
    const a = (d * d + r * r - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
    const px = x + ux * a, py = y + uy * a, p1 = [px - uy * h, py + ux * h], p2 = [px + uy * h, py - ux * h], cx2 = x + ux * d, cy2 = y + uy * d;
    c.beginPath(); c.arc(x, y, r, Math.atan2(p1[1] - y, p1[0] - x), Math.atan2(p2[1] - y, p2[0] - x), false);
    c.arc(cx2, cy2, r2, Math.atan2(p2[1] - cy2, p2[0] - cx2), Math.atan2(p1[1] - cy2, p1[0] - cx2), true); c.closePath();
  }

  // ═════ 色票（暮影＝深紫＋暮光橘；晨暮＝暮影紫＋晨星金）
  const PUR = ["#c4acf2", "#6e4cb4", "#2c1a5e"], GLD = ["#fff4c6", "#ecbe5e", "#9a6824"];
  const ORG = "#ff9a48", ORGL = "#ffc684";
  // 左半紫、右半金（橫向硬分界）
  const split = (x, r) => lgs(x - r, 0, x + r, 0, [[0, PUR[2]], [0.47, PUR[1]], [0.5, "#c89038"], [0.53, GLD[1]], [1, GLD[0]]]);
  const PAL = { 5: { scale: 1.22 }, 6: { scale: 1.27 } };
  const FX5 = { arc: "255,170,100", tip: "rgba(255,160,90,A)", spark: "255,165,90", r1: 21, r0: 11.5 };
  const FX6 = { arc: "255,226,150", tip: "rgba(210,170,255,A)", spark: "255,225,150", r1: 22, r0: 12 };
  if (ART.KNIGHT_FX) { ART.KNIGHT_FX[5] = FX5; ART.KNIGHT_FX[6] = FX6; }
  const FXS = { 5: FX5, 6: FX6 };

  const BREATH = [0, -0.35, -0.7, -0.35], SWAY = [0, 0.7, 1.3, 0.6];
  const ROT = [0.55, 1.05, 1.9, 1.35];

  // ═════ 部件
  function allyRing(sel) {
    if (NOFX) return;
    ell(0, 1, 14, 5.3); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  function groundAura(s) {
    if (NOFX) return;
    c.save(); c.globalCompositeOperation = "lighter";
    if (s === 5) {
      ell(0, 1, 19, 7.2); c.fillStyle = rg(0, 1, 2, 19, ["rgba(255,150,80,.5)", "rgba(170,90,230,.3)", "rgba(170,90,230,0)"]); c.fill();
      // 暮光（往上淡出的紫橘光幕）
      c.beginPath(); c.moveTo(-11, 1); c.quadraticCurveTo(-8, -18, -4, -30); c.lineTo(4, -30); c.quadraticCurveTo(8, -18, 11, 1); c.closePath();
      c.fillStyle = lg(0, 1, 0, -30, ["rgba(255,150,80,.28)", "rgba(180,100,240,.12)", "rgba(180,100,240,0)"]); c.fill();
    } else {
      ell(0, 1, 20, 7.6); c.fillStyle = rg(0, 1, 2, 20, ["rgba(255,225,140,.55)", "rgba(190,140,255,.3)", "rgba(190,140,255,0)"]); c.fill();
      // 雙色光柱：左紫右金
      c.beginPath(); c.moveTo(-10, 1); c.lineTo(-6, -40); c.lineTo(6, -40); c.lineTo(10, 1); c.closePath();
      c.fillStyle = lgs(-10, 0, 10, 0, [[0, "rgba(170,120,255,.22)"], [0.5, "rgba(255,255,255,.18)"], [1, "rgba(255,210,120,.24)"]]); c.fill();
      c.beginPath(); c.moveTo(-10, 1); c.lineTo(-6, -40); c.lineTo(6, -40); c.lineTo(10, 1); c.closePath();
      c.globalCompositeOperation = "destination-out"; c.fillStyle = lg(0, -40, 0, -8, ["rgba(0,0,0,1)", "rgba(0,0,0,0)"]); c.fill();
    }
    c.restore();
    // 地面環（虛線＋新月刻紋）
    ell(0, 1, 17, 6.4); c.strokeStyle = s === 5 ? "rgba(255,170,100,.9)" : "rgba(255,226,150,.95)"; c.lineWidth = 0.85; c.setLineDash([2.4, 1.7]); c.stroke(); c.setLineDash([]);
    if (s === 6) { ell(0, 1, 13.5, 5.1); c.strokeStyle = "rgba(200,160,255,.9)"; c.lineWidth = 0.7; c.stroke(); }
    for (const [px, py] of [[-15.5, 2.6], [15.5, 2.6], [0, 7]]) { crescent(px, py, 1.5, -PI / 2, 0.6); paint(s === 5 ? ORGL : GLD[0], null); }
  }

  function cape(s, b, sw) {
    const W = s === 5 ? 11.6 : 12.4, Y = s === 5 ? 2.2 : 2.6, tail = (s === 5 ? 3.2 : 3.8) * (1 + sw * 0.5), top = -12.5 + b;
    const path = () => {
      c.beginPath(); c.moveTo(-4.2, top);
      c.quadraticCurveTo(-W - sw * 0.5, -4, -W + 1.5 - sw - tail, Y);
      c.quadraticCurveTo(-3.5 - sw * 0.6, Y - 1.2 + sw * 0.4, -0.5, Y);
      c.quadraticCurveTo(3, Y - 1, 6.5 - sw * 0.3, Y - 0.2);
      c.quadraticCurveTo(W, -4, 4.2, top); c.closePath();
    };
    if (s === 5) {
      // 外紫內夕陽：整片夕陽漸層，前緣翻出一道深紫外層
      path(); paint(lg(0, top, 0, Y, ["#3a1f70", "#8a2f88", "#e2604e", "#ffae52"]));
      if (!NOFX) {
        c.save(); path(); c.clip();
        c.beginPath(); c.moveTo(-4.2, top); c.quadraticCurveTo(-W - sw * 0.5 + 2.6, -4, -W + 3.6 - sw - tail, Y + 1); c.lineTo(-W - 4 - tail, Y + 1); c.lineTo(-W - 4, top); c.closePath();
        c.fillStyle = lg(0, top, 0, Y, ["#2c1a5e", "#4a2a8a"]); c.fill();
        // 夕陽：半個太陽＋兩道雲帶
        circ(-4.5 - sw * 0.4, Y + 1, 3.4); c.fillStyle = "rgba(255,230,150,.75)"; c.fill();
        line([[-9 - sw * 0.6, -2.4], [-1.4, -3.4]], "rgba(255,210,170,.45)", 0.7); line([[-7.5 - sw * 0.5, -5.6], [-2.4, -6.2]], "rgba(255,200,190,.35)", 0.6);
        c.restore();
      }
      path(); paint(null, T.ol, T.olw);
      c.beginPath(); c.moveTo(-W + 1.5 - sw - tail, Y); c.quadraticCurveTo(-3.5 - sw * 0.6, Y - 1.2 + sw * 0.4, -0.5, Y); c.quadraticCurveTo(3, Y - 1, 6.5 - sw * 0.3, Y - 0.2);
      c.strokeStyle = ORG; c.lineWidth = 1.2; c.stroke();
    } else {
      // 星空披風：深夜藍紫、金紫星點、金色銀河帶
      path(); paint(lg(0, top, 0, Y, ["#2a2a86", "#1a1050", "#3e1e7a"]));
      if (!NOFX) {
        c.save(); path(); c.clip();
        c.beginPath(); c.moveTo(-11, 0); c.quadraticCurveTo(-6, -5, -1, -11); c.strokeStyle = "rgba(255,220,150,.35)"; c.lineWidth = 2.2; c.stroke();
        c.beginPath(); c.moveTo(-12, -2); c.quadraticCurveTo(-7, -6, -2, -12); c.strokeStyle = "rgba(200,160,255,.3)"; c.lineWidth = 1.2; c.stroke();
        const pts = [[-6.5, -8, 0.7, 0], [-4, -3, 0.5, 1], [-8.4, -0.6, 0.6, 2], [-2.2, -7, 0.45, 0], [-5.6, -5.4, 0.4, 2], [-1.2, -1.5, 0.55, 1], [-9.6, -4, 0.45, 0], [-3, 0.6, 0.4, 2], [-11, 0.8, 0.5, 1]];
        for (const [px, py, r, k] of pts) { star4(c, px - sw * 0.3, py, r * 2.3, 0.3); c.fillStyle = ["#fff2c0", "#d8c0ff", "#ffffff"][k]; c.fill(); }
        c.restore();
      }
      path(); paint(null, T.ol, T.olw);
      c.beginPath(); c.moveTo(-W + 1.5 - sw - tail, Y); c.quadraticCurveTo(-3.5 - sw * 0.6, Y - 1.2 + sw * 0.4, -0.5, Y); c.quadraticCurveTo(3, Y - 1, 6.5 - sw * 0.3, Y - 0.2);
      c.strokeStyle = GLD[0]; c.lineWidth = 1.3; c.stroke();
    }
    c.beginPath(); c.moveTo(-3, top + 2); c.quadraticCurveTo(-5.5 - sw * 0.4, -5, -5 - sw * 0.8 - tail * 0.5, Y - 1.2); c.strokeStyle = "rgba(255,255,255,.2)"; c.lineWidth = 0.7; c.stroke();
  }

  function legs(s, crouch) {
    for (const k of [-1, 1]) {
      const purple = s === 5 || k < 0;
      rr(k * 2.3 - 1.65, -2.6 + crouch * 0.3, 3.3, 3.1, 0.8); paint(purple ? "#3a2470" : "#a8742a");
      rr(k * 2.3 - 1.65, -2.6 + crouch * 0.3, 3.3, 1, 0.4); paint(s === 5 ? ORG : purple ? "#b89cf0" : GLD[0], null);
    }
  }

  function torso(s, b) {
    rr(-4.5, -13 + b, 9, 11, 2.5); paint(s === 5 ? sg3(0, 4.5, PUR) : split(0, 4.5));
    if (s === 5) {
      // 暮光橘描邊（領口＋前中線）＋胸口新月
      line([[-4.2, -12.4 + b], [4.2, -12.4 + b]], ORG, 0.9);
      line([[0, -12.2 + b], [0, -7.4 + b]], "rgba(255,170,100,.55)", 0.6);
      glow(0, -9.8 + b, 3.8, "rgba(255,160,90,A)", 0.55);
      crescent(0, -9.8 + b, 2.2, -PI / 4, 0.55); paint(ORGL, T.ol, 0.45);
    } else {
      // 一金一紫兩顆星（金星在紫半邊、紫星在金半邊）
      glow(-1.7, -9.8 + b, 3.2, "rgba(255,220,130,A)", 0.6); glow(1.7, -9.8 + b, 3.2, "rgba(190,140,255,A)", 0.6);
      star(-1.8, -9.8 + b, 1.75, "#ffe9a0", 0.45); star(1.8, -9.8 + b, 1.75, "#b48cff", 0.45);
      line([[-4.2, -12.4 + b], [0, -12.4 + b]], GLD[0], 0.85); line([[0, -12.4 + b], [4.2, -12.4 + b]], "#b89cf0", 0.85);
    }
    rr(-4.6, -7 + b, 9.2, 1.8, 0.6); paint(s === 5 ? "#5a2a2a" : lgs(-4.6, 0, 4.6, 0, [[0, "#5a3aa0"], [0.5, "#5a3aa0"], [0.5, "#c8902c"], [1, "#c8902c"]]), T.ol, 0.5);
    rr(-0.9, -7.2 + b, 1.8, 2.2, 0.4); paint(s === 5 ? ORG : "#ffffff", T.ol, 0.4);
    // 裙甲
    [-1, 0, 1].forEach(k => {
      rr(k * 2.9 - 1.35, -5.4 + b, 2.7, 2.8, 0.6);
      paint(s === 5 ? PUR[1] : k < 0 ? PUR[1] : k > 0 ? GLD[1] : split(0, 1.35), T.ol, 0.45);
      if (s === 5) line([[k * 2.9 - 1.1, -2.9 + b], [k * 2.9 + 1.1, -2.9 + b]], ORG, 0.55);
    });
  }

  function pauldrons(s, b) {
    const y = -12.4 + b;
    for (const k of [-1, 1]) {
      const x = k * 4.4, rx = 3.8, ry = 2.6;
      const pal = s === 5 ? PUR : (k < 0 ? PUR : GLD), spike = s === 5 ? ORGL : (k < 0 ? GLD[0] : "#c8b0ff");
      // 尖角（兩根）
      poly([[x + k * 0.6, y - 1.8], [x + k * 1.6, y - 5.4], [x + k * 2.8, y - 1.6]]); paint(spike, T.ol, 0.45);
      poly([[x + k * 2.2, y - 1.2], [x + k * 4.2, y - 3.6], [x + k * 3.8, y - 0.4]]); paint(spike, T.ol, 0.45);
      ell(x, y, rx, ry); paint(sg3(x, rx, pal));
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0.15, PI - 0.15); c.strokeStyle = s === 5 ? ORG : (k < 0 ? GLD[0] : "#b89cf0"); c.lineWidth = 0.9; c.stroke();
      if (s === 6) { star4(c, x, y - 0.3, 1.2, 0.35); paint(k < 0 ? "#ffe9a0" : "#d8c0ff", null); }
      else { circ(x, y - 0.3, 0.65); paint(ORGL, null); }
    }
  }

  function sword(s, px, py, rot) {
    c.save(); c.translate(px, py); c.rotate(rot);
    if (!NOFX) {
      c.save(); c.globalCompositeOperation = "lighter";
      rr(-3.6, -21, 7.2, 21, 3.6); c.fillStyle = lg(0, -21, 0, 0, s === 5 ? ["rgba(255,160,90,0)", "rgba(255,150,80,.5)", "rgba(180,90,240,.3)"] : ["rgba(255,225,140,0)", "rgba(255,225,140,.45)", "rgba(190,140,255,.35)"]); c.fill();
      c.restore();
    }
    const blade = () => poly([[-1.5, -1], [-1.5, -17.2], [0, -20.4], [1.5, -17.2], [1.5, -1]]);
    if (s === 5) {
      // 暮光劍：刀身由柄端深紫漸層到刀尖暮光橘
      blade(); paint(lg(0, 0, 0, -20, ["#5a3aa8", "#a060c8", "#ff9a48", "#ffe0a8"]), T.ol, 0.6);
      rr(-0.4, -17, 0.8, 15.5, 0.4); paint("rgba(255,240,215,.85)", null);
      // 新月護手
      crescent(0, -0.6, 3.2, -PI / 2, 0.5); paint(ORGL, T.ol, 0.45);
      rr(-0.75, 0.4, 1.5, 3, 0.5); paint("#2c1a5e", null); circ(0, 3.8, 1); paint(ORG, T.ol, 0.4);
    } else {
      // 晨暮劍：刀身縱向一半紫一半金
      blade(); paint(lgs(-1.5, 0, 1.5, 0, [[0, "#8a64e0"], [0.5, "#d8c4ff"], [0.5, "#fff2c0"], [1, "#ecbe5e"]]), T.ol, 0.6);
      rr(-0.3, -17, 0.6, 15.5, 0.3); paint("#ffffff", null);
      // 雙翼護手＋兩顆小星
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 1.4, -1.8); c.quadraticCurveTo(k * 3.8, -1.6, k * 4.8, -4.2); c.quadraticCurveTo(k * 4.2, -1, k * 1.4, -0.2); c.closePath(); paint(k < 0 ? "#c8b0ff" : GLD[0], T.ol, 0.45); }
      rr(-2.2, -1.6, 4.4, 1.6, 0.6); paint(split(0, 2.2), T.ol, 0.5);
      rr(-0.75, 0.1, 1.5, 2.9, 0.5); paint("#2c1a5e", null);
      star(0, 3.8, 1.3, "#ffe9a0", 0.4);
    }
    c.restore();
  }

  const shieldPath = () => { c.beginPath(); c.moveTo(-5, -4.6); c.quadraticCurveTo(-2, -5, 0, -6.9); c.quadraticCurveTo(2, -5, 5, -4.6); c.lineTo(4.8, 1.4); c.quadraticCurveTo(3.8, 5.4, 0, 7.7); c.quadraticCurveTo(-3.8, 5.4, -4.8, 1.4); c.closePath(); };
  function shield(s, sx, sy, blk) {
    scaledPath(sx, sy, 1, shieldPath); paint(s === 5 ? lg(sx, sy - 6, sx, sy + 7, ["#ffd08a", ORG, "#c8602a"]) : lgs(sx - 5, 0, sx + 5, 0, [[0, "#b89cf0"], [0.5, "#b89cf0"], [0.5, GLD[0]], [1, GLD[1]]]));
    scaledPath(sx, sy + 0.25, 0.76, shieldPath);
    paint(s === 5 ? lg(sx, sy - 5, sx, sy + 5, ["#5a3aa0", "#2a1658"]) : lgs(sx - 4, 0, sx + 4, 0, [[0, "#2a1a66"], [0.5, "#3e2a8a"], [0.5, "#b07a26"], [1, "#d8a040"]]), null);
    if (s === 5) {
      glow(sx, sy + 0.2, 5, "rgba(255,170,100,A)", 0.6);
      crescent(sx - 0.3, sy + 0.2, 3, -PI / 4, 0.55); paint(ORGL, T.ol, 0.45);
    } else {
      glow(sx, sy + 0.3, 5.5, "rgba(255,230,160,A)", 0.55);
      star(sx - 1.6, sy + 0.4, 1.9, "#ffe9a0", 0.4); star(sx + 1.7, sy + 0.4, 1.9, "#c8a8ff", 0.4);
    }
    scaledPath(sx, sy, 1, shieldPath); paint(null, T.ol, 1.2);
    if (blk && !NOFX) { c.beginPath(); c.moveTo(sx + 1.6, sy - 3.8); c.lineTo(sx + 2.8, sy - 3.4); c.lineTo(sx + 2.6, sy + 0.4); c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 0.6; c.stroke(); }
  }

  function head(s, b, sw) {
    const hy = -16.5 + b, hr = 4.9;
    // 後方飄帶
    const ribs = s === 5
      ? [[0, 12, 1.5, ["#ffb060", "#e0604e", "rgba(130,60,190,.85)"]], [2.2, 9, 1.1, ["#c8a0ff", "#8a50c8", "rgba(255,150,90,.8)"]]]
      : [[0, 13.5, 1.6, ["#fff2c0", "#ecbe5e", "rgba(255,220,140,.8)"]], [2.2, 10.5, 1.2, ["#d8c0ff", "#9a70f0", "rgba(160,110,255,.8)"]]];
    for (const [dy, len, w, cols] of ribs) {
      const x0 = -1.5, y0 = hy - 4.6 + dy, tx = x0 - len - sw * 1.3, ty = y0 + 3.2 + sw * 0.4;
      c.beginPath(); c.moveTo(x0 + 1, y0 - w * 0.6); c.quadraticCurveTo(x0 - len * 0.45, y0 - 2.6 - sw * 0.3, tx, ty); c.quadraticCurveTo(x0 - len * 0.5, y0 - 0.4 + w, x0, y0 + w * 0.9); c.closePath();
      paint(lg(x0, y0, tx, ty, cols), T.ol, 0.8);
    }
    if (s === 5) {
      glow(0, hy - 10, 6.5, "rgba(255,170,100,A)", 0.55);
      // 新月盔飾（立在盔頂，開口朝右上）
      rr(-0.9, hy - hr - 2.2, 1.8, 2.6, 0.5); paint(ORG, T.ol, 0.5);
      crescent(0.2, hy - hr - 5.6, 4, -PI / 4, 0.55); paint(lg(-3, hy - 13, 3, hy - 7, ["#fff0b8", "#ffb24a"]), T.ol, 0.7);
      circ(0, hy, hr); paint(sg3(0, hr, PUR));
      // 盔頂中脊＋眉甲（暮光橘描邊）
      c.beginPath(); c.moveTo(-0.8, hy - hr + 0.2); c.lineTo(0.8, hy - hr + 0.2); c.lineTo(0.5, hy - 1.6); c.lineTo(-0.5, hy - 1.6); c.closePath(); paint(ORG, T.ol, 0.4);
      c.beginPath(); c.moveTo(-4.4, hy - 1.4); c.quadraticCurveTo(0, hy - 3.4, 4.4, hy - 1.4); c.lineTo(4.2, hy - 0.4); c.quadraticCurveTo(0, hy - 2.2, -4.2, hy - 0.4); c.closePath(); paint(ORG, T.ol, 0.45);
      // T 字發光面罩
      glow(0.4, hy + 0.6, 3.4, "rgba(255,170,100,A)", 0.55);
      rr(-3.3, hy - 0.2, 6.6, 1.4, 0.6); paint(NOFX ? T.pupil : "#ffd49a", null); rr(-0.65, hy + 0.4, 1.3, 2.8, 0.5); paint(NOFX ? T.pupil : "#ffd49a", null);
      c.beginPath(); c.ellipse(0, hy, hr, hr, 0, 0.35, PI - 0.35); c.strokeStyle = ORG; c.lineWidth = 0.8; c.stroke();
    } else {
      glow(0, hy - 10.5, 7, "rgba(255,225,150,A)", 0.55);
      // 雙色光環（金外、紫內）
      c.beginPath(); c.ellipse(0, hy - 10.6, 6.2, 1.9, 0, 0, PI2); c.strokeStyle = T.ol; c.lineWidth = 2.2; c.stroke(); c.strokeStyle = "#ffe6a0"; c.lineWidth = 1.1; c.stroke();
      c.beginPath(); c.ellipse(0, hy - 10.6, 4.4, 1.3, 0, 0, PI2); c.strokeStyle = "rgba(200,160,255,.95)"; c.lineWidth = 0.7; c.stroke();
      circ(0, hy, hr); paint(split(0, hr));
      // 王冠：左半紫、右半金；左尖頂新月、右尖頂星
      c.beginPath(); c.moveTo(-4, hy - 2.6); c.lineTo(-4.1, hy - 6.4); c.lineTo(-2.3, hy - 4.5); c.lineTo(0, hy - 7.8); c.lineTo(2.3, hy - 4.5); c.lineTo(4.1, hy - 6.4); c.lineTo(4, hy - 2.6); c.quadraticCurveTo(0, hy - 3.6, -4, hy - 2.6); c.closePath();
      paint(lgs(-4, 0, 4, 0, [[0, "#8a64e0"], [0.5, "#c0a4ff"], [0.5, "#fff2c0"], [1, T.gold || "#E1B86A"]]), T.ol, 0.6);
      crescent(-2.6, hy - 8.6, 1.9, -PI / 4, 0.55); paint("#d8c0ff", T.ol, 0.45);
      star(2.7, hy - 8.8, 1.9, "#fff2c0", 0.45);
      circ(0, hy - 3.7, 0.7); paint("#ffffff", null);
      glow(0.4, hy + 0.2, 3.4, "rgba(255,240,200,A)", 0.55);
      rr(-3.3, hy - 0.5, 6.6, 1.4, 0.6); paint(NOFX ? T.pupil : "#fff6dc", null);
    }
  }

  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    const blk = pose === 4, crouch = blk ? 0.8 : 0;
    c.save(); c.scale(PAL[s].scale, PAL[s].scale);
    groundAura(s);
    allyRing(sel); shadow(0, 1, 10, 2.9);
    const b = BREATH[fr] + crouch, sw = SWAY[fr];
    cape(s, b, sw);
    legs(s, crouch);
    torso(s, b);
    pauldrons(s, b);
    if (!blk) sword(s, 6, -9 + b, ROT[pose] || ROT[0]);
    head(s, b, sw);
    if (blk) sword(s, 4.4, -10.2 + b, 0.42);
    const sb = BREATH[fr] * 0.5 + crouch;
    if (blk) shield(s, 5.6, -8.6 + sb, true); else shield(s, -6, -8 + sb, false);
    c.restore();
  }

  // ═════ 離屏快取（同 knight-art.js）
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 5e6;
  const BOX = { w: 70, h: 66, ox: 33, oy: 54 };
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
  ART.knight67CacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearKnight67Cache = () => { cache.clear(); cachePx = 0; SPARK.clear(); };

  // ═════ 即時特效
  function slashFx(ctx, s, x, y, mir, a, b) {
    const F = FXS[s], k = PAL[s].scale, p = 1 - a, al = Math.min(1, a * 1.5);
    ctx.save(); ctx.translate(x, y); if (mir) ctx.scale(-1, 1); ctx.scale(k, k);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const px = 6, py = -9 + b, r1 = F.r1, r0 = F.r0;
    const a0 = -2.05, a1 = a0 + 2.55 * Math.min(1, p * 1.7 + 0.35), am = Math.max(a0, a1 - 1.7);
    ctx.beginPath(); ctx.arc(px, py, r1, am, a1); ctx.arc(px, py, r0 + (r1 - r0) * 0.55, a1, am, true); ctx.closePath();
    const gr = ctx.createRadialGradient(px, py, r0, px, py, r1);
    gr.addColorStop(0, "rgba(" + F.arc + ",0)"); gr.addColorStop(0.7, "rgba(" + F.arc + "," + (0.6 * al) + ")"); gr.addColorStop(1, "rgba(255,250,225," + (0.95 * al) + ")");
    ctx.fillStyle = gr; ctx.fill();
    ctx.beginPath(); ctx.arc(px, py, r1, am + (a1 - am) * 0.35, a1); ctx.strokeStyle = "rgba(255,255,255," + al + ")"; ctx.lineWidth = 1.5; ctx.stroke();
    // 第二道弧：暮影紫（6 階）／晨暮紫金（7 階）
    ctx.beginPath(); ctx.arc(px, py, r1 + 2.2, am + (a1 - am) * 0.45, a1); ctx.strokeStyle = (s === 5 ? "rgba(190,110,255," : "rgba(200,160,255,") + (0.8 * al) + ")"; ctx.lineWidth = 1; ctx.stroke();
    const tx = px + Math.cos(a1) * r1, ty = py + Math.sin(a1) * r1;
    if (a > 0.5) { const R = 11; ctx.beginPath(); ctx.arc(tx, ty, R, 0, PI2); const g2 = ctx.createRadialGradient(tx, ty, 0, tx, ty, R); g2.addColorStop(0, F.tip.replace("A", al)); g2.addColorStop(1, F.tip.replace("A", 0)); ctx.fillStyle = g2; ctx.fill(); }
    for (let i = 0; i < 5; i++) {
      const ang = am + (a1 - am) * (i / 5), rr_ = r1 - 1 + (i % 2) * 2.5;
      star4(ctx, px + Math.cos(ang) * rr_, py + Math.sin(ang) * rr_, 1.4 + (i % 2), 0.28);
      ctx.fillStyle = (s === 6 && i % 2 ? "rgba(220,190,255," : s === 5 && i % 2 ? "rgba(255,190,120," : "rgba(255,255,255,") + (al * (0.4 + i * 0.12)) + ")"; ctx.fill();
    }
    ctx.restore();
  }
  const SPARK = new Map();
  function sparkSprite(rgb, ctx) {
    const q = qOf(ctx), k = rgb + "@" + q; let e = SPARK.get(k);
    if (e) return e;
    const R = 4, W = Math.ceil(R * 2 * q * 1.4), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), m = W / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m); gr.addColorStop(0, "rgba(" + rgb + ",.6)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr; g.fillRect(0, 0, W, W);
    star4(g, m, m, m * 0.5, 0.3); g.fillStyle = "rgba(255,255,255,.9)"; g.fill();
    e = { cv }; SPARK.set(k, e); return e;
  }
  // 6 階：上升的暮光餘燼（橘、紫交錯）；7 階：一金一紫兩顆大星環繞＋星塵
  function particles(ctx, s, x, y, t, alpha) {
    const k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const put = (rgb, px, py, r, a) => { if (a <= 0.02) return; const sp = sparkSprite(rgb, ctx), R = r * 2.6; if (sp) { ctx.globalAlpha = A * a; ctx.drawImage(sp.cv, px - R, py - R, R * 2, R * 2); } };
    if (s === 5) {
      for (let i = 0; i < 6; i++) { const ph = (t * (0.42 + 0.06 * i) + i * 0.37) % 1; put(i % 2 ? "190,120,255" : "255,160,90", x + Math.sin(i * 2.4 + t * 1.3) * (7 + i % 3 * 2.5) * k, y + 1 - ph * 30 * k, i % 2 ? 1.1 : 1.3, Math.sin(ph * PI)); }
    } else {
      for (let i = 0; i < 2; i++) { const ang = t * 1.5 + i * PI; put(i ? "200,150,255" : "255,215,120", x + Math.cos(ang) * 13.5 * k, y - 13 * k + Math.sin(ang) * 4.5 * k, 2.1, 0.6 + 0.4 * Math.sin(ang)); }
      for (let i = 0; i < 5; i++) { const ph = (t * (0.45 + 0.07 * i) + i * 0.29) % 1; put(i % 2 ? "220,200,255" : "255,240,190", x + Math.sin(i * 2.1 + t) * (8 + i % 3 * 2) * k, y + 1 - ph * 32 * k, 1, Math.sin(ph * PI)); }
    }
    ctx.restore();
  }

  // ═════ 階段門檻（跟 TG.KNIGHT_EVO_LV 同步）
  const DEF_LV = [5, 10, 15, 20, 30, 40];
  const evoLv = () => { const tg = root.TG; return tg && Array.isArray(tg.KNIGHT_EVO_LV) ? tg.KNIGHT_EVO_LV : DEF_LV; };
  const stageFromLv = lv => { lv = +lv || 1; const L = evoLv(); let n = 0; for (const v of L) if (lv >= v) n++; return Math.min(6, n); };
  const clamp6 = s => Math.max(0, Math.min(6, s | 0));
  ART.STAGE67_LV = DEF_LV;

  // ═════ 包住原函式
  const STAGES = ART.KNIGHT_STAGES;
  if (STAGES && STAGES.length === 5) STAGES.push(
    { id: "dusk", name: "暮影聖騎士", minLv: 30, desc: "深紫全身甲、暮光橘描邊、新月頭盔、夕陽披風" },
    { id: "dawndusk", name: "晨暮雙星騎士", minLv: 40, desc: "半紫半金盔甲、胸口雙星、星空披風、新月星冠" }
  );
  // art-sprites.js 對 ART.drawKnight 裝了 setter：每次指定都自動包一層怒氣光環。取出未包的原函式，免得 1～5 階畫兩次光環
  const oDraw = ART.drawKnight.__orig || ART.drawKnight, oTop = ART.knightTop, oIcon = ART.knightIcon;
  ART.knightStage = stageFromLv;
  function stageOf(o) {
    if (o.stage != null) return clamp6(o.stage);
    if (o.lv != null) return stageFromLv(o.lv);
    return 1;
  }
  function poseOf(o) {
    let a = Math.max(0, Math.min(1, +o.attack || 0));
    if (o.anim === "attack" && !(a > 0)) a = 0.8;
    const block = o.anim === "block" || (o.anim !== "attack" && !!o.block);
    if (a > 0.1) return { pose: a > 0.7 ? 1 : a > 0.4 ? 2 : 3, a };
    return { pose: block ? 4 : 0, a: 0 };
  }
  ART.drawKnight = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o);
    if (s <= 4) return oDraw.call(this, ctx, x, y, o.stage === s ? o : Object.assign({}, o, { stage: s }));
    const t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "kn67|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
    const yy = y + 5, mir = (o.facing || o.dir || 1) < 0;
    blit(ctx, sprite(key, q, draw), x, yy, mir, o.alpha);
    if (o.flash > 0) blit(ctx, tinted(key, q, draw, "#ffffff"), x, yy, mir, Math.min(1, o.flash) * 0.8);
    if (!o.noFx && o.alpha !== 0) {
      particles(ctx, s, x, yy, t, o.alpha);
      if (a > 0.05) slashFx(ctx, s, x, yy, mir, a, BREATH[fr] + (pose === 4 ? 0.8 : 0));
    }
  };
  ART.knightTop = stage => { const s = clamp6(stage); return s <= 4 ? oTop(s) : (s === 5 ? -36 : -38); };
  ART.knightIcon = function (canvas, stage, pose) {
    const s = clamp6(stage);
    if (s <= 4) return oIcon.call(this, canvas, s, pose);
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    const bx = -26, by = -49, bw = 52, bh = 60, sc = Math.min(W / bw, H / bh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(sc, 0, 0, sc, W / 2 - (bx + bw / 2) * sc, H / 2 - (by + bh / 2) * sc);
    g.lineJoin = "round"; g.lineCap = "round";
    const pc = c; c = g;
    try { body(s, 0, pose === "attack" ? 2 : pose === "block" ? 4 : 0, false); } finally { c = pc; g.setTransform(1, 0, 0, 1, 0, 0); }
  };
  // 原版 install 會把階段夾在 0～4；這裡重寫成 0～6（呼叫的都是上面包過的函式）
  ART.installKnightStages = function (getStage) {
    if (ART.__knightInstalled) { ART.__knightGetStage = getStage || null; return; }
    ART.__knightInstalled = true; ART.__knightGetStage = getStage || null;
    const pick = (st, h) => {
      const f = ART.__knightGetStage; let v = f ? f(st || {}, h) : null;
      if (v == null && st) v = st.knightStage != null ? st.knightStage : st.knightLv != null ? ART.knightStage(st.knightLv) : null;
      return v == null ? 1 : clamp6(v);
    };
    const oHero = ART.hero, oHTop = ART.heroTop, oIc = ART.icon;
    ART.hero = function (ctx, id, x, y, t, st) {
      if (id && id !== "knight") return oHero.apply(this, arguments);
      st = st || {};
      return ART.drawKnight(ctx, x, y, { stage: pick(st), t, attack: st.attack, block: st.block, flash: st.flash, dir: st.dir, alpha: st.alpha, noFx: st.noFx, sel: st.sel });
    };
    ART.heroTop = id => (id && id !== "knight") ? (oHTop ? oHTop(id) : -26) : ART.knightTop(pick(null));
    ART.icon = function (canvas, kind, id, lv, branch) {
      if (kind === "hero" && (!id || id === "knight")) return ART.knightIcon(canvas, pick(null));
      return oIc && oIc.apply(this, arguments);
    };
  };
  ART.KNIGHT67_ART_VERSION = "929-knight67-1";
})(typeof window !== "undefined" ? window : globalThis);
