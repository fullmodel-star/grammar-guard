/* 929 文法片語守衛戰：冰雪法師第 6、7 階外觀（成長延伸規格 §3；美術需求清單 §4）
   全部 canvas 自繪向量；身體部件座標照抄 art/mage-art.js（圓胖 Q 版、腳底 y＝0、右側受光），只換配色、加飾品。

   ── 兩個新階段（接在 ART.MAGE_STAGES 後面，索引 5、6）
     5 暮影冰皇     Lv 30   深藍紫長袍＋暮光橘描邊、袍角結霜、冰晶小王冠（橘寶石）、背後新月冰輪＋夕陽披風、新月冰杖、身邊一圈新月冰片
     6 晨暮星霜賢者 Lv 40   長袍左半暮影紫、右半白金；王冠同時有太陽與新月；胸口雙星；背後日月雙輪；星空披風；日月杖；一金一紫兩顆星環繞

   ── 介面：本檔「包住」mage-art.js 的函式（要在 mage-art.js 之後載入）
     ART.drawMage(ctx,x,y,o)：o.stage ≤ 4 → 原函式；5、6 → 本檔。o 欄位同原檔（t attack cast anim flash dir/facing alpha noFx sel）。
     ART.mageStage(lv)：門檻讀 TG.KNIGHT_EVO_LV（有載入引擎時），沒有就用 [5,10,15,20,30,40]。
     ART.mageTop(stage)、ART.mageIcon(canvas,stage,pose)：5、6 走本檔。
     ART.MAGE_FX[5]、[6]：投射物／絕招取色。ART.MAGE67_ART_VERSION。
*/
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  if (!ART.drawMage) return;   // 必須先載入 art/mage-art.js
  const PI = Math.PI, PI2 = PI * 2;
  const FALLBACK_T = { ol: "#0c1122", olw: 1.14, lightLeft: false, skin: "#f0c8a0", pupil: "#120a1e", shadowRGB: "0,0,10", shadowA: .42, allyRing: "#6ac8ff", allyRingFill: "rgba(106,200,255,.18)" };
  let T = ART.theme || FALLBACK_T;
  let c = null, NOFX = false;

  // ═════ 小工具（同 mage-art.js）
  const ell = (x, y, rx, ry, rot) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, PI2); };
  const circ = (x, y, r) => ell(x, y, r, r);
  const poly = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close !== false) c.closePath(); };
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
  function star5(x, y, r, fill, lw) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, k = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); paint(fill, T.ol, lw || 0.45); }
  function flake(x, y, r, col, lw, rot, outline) {
    const seg = () => {
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (rot || 0) - PI / 2 + i * PI / 3, ux = Math.cos(a), uy = Math.sin(a);
        c.moveTo(x, y); c.lineTo(x + ux * r, y + uy * r);
        for (const k of [-1, 1]) { const bx = x + ux * r * 0.55, by = y + uy * r * 0.55, ba = a + k * 0.8; c.moveTo(bx, by); c.lineTo(bx + Math.cos(ba) * r * 0.36, by + Math.sin(ba) * r * 0.36); }
      }
    };
    if (outline !== false) { seg(); c.strokeStyle = T.ol; c.lineWidth = lw + 1.1; c.stroke(); }
    seg(); c.strokeStyle = col; c.lineWidth = lw; c.stroke();
    circ(x, y, Math.max(0.5, r * 0.17)); c.fillStyle = "#ffffff"; c.fill();
  }
  function shard(x, y, w, h, ang, cols) {
    c.save(); c.translate(x, y); c.rotate(ang || 0);
    const pts = [[0, -h / 2], [w / 2, -h * 0.2], [w / 2, h * 0.22], [0, h / 2], [-w / 2, h * 0.22], [-w / 2, -h * 0.2]];
    poly(pts); paint(cols[1], null);
    poly([[0, -h / 2], [w / 2, -h * 0.2], [w / 2, h * 0.22], [0, h / 2]]); paint(cols[0], null);
    line([[-w * 0.22, -h * 0.18], [-w * 0.22, h * 0.14]], "rgba(255,255,255,.9)", 0.5);
    poly(pts); paint(null, T.ol, 0.75);
    c.restore();
  }
  // 新月：外圓半徑 r，開口朝 rot 方向
  function crescent(x, y, r, rot, th) {
    const d = r * (th || 0.55), r2 = r * 0.86, ux = Math.cos(rot), uy = Math.sin(rot);
    const a = (d * d + r * r - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
    const px = x + ux * a, py = y + uy * a, p1 = [px - uy * h, py + ux * h], p2 = [px + uy * h, py - ux * h], cx2 = x + ux * d, cy2 = y + uy * d;
    c.beginPath(); c.arc(x, y, r, Math.atan2(p1[1] - y, p1[0] - x), Math.atan2(p2[1] - y, p2[0] - x), false);
    c.arc(cx2, cy2, r2, Math.atan2(p2[1] - cy2, p2[0] - cx2), Math.atan2(p1[1] - cy2, p1[0] - cx2), true); c.closePath();
  }
  // 太陽：圓＋光芒
  function sun(x, y, r, n, fill) {
    for (let i = 0; i < n; i++) { const a = i * PI2 / n; poly([[x + Math.cos(a - 0.2) * r * 0.9, y + Math.sin(a - 0.2) * r * 0.9], [x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75], [x + Math.cos(a + 0.2) * r * 0.9, y + Math.sin(a + 0.2) * r * 0.9]]); paint(fill, T.ol, 0.4); }
    circ(x, y, r); paint(fill, T.ol, 0.5);
  }

  // ═════ 色票
  const ORG = "#ff9a48", ORGL = "#ffc684", GLD = ["#fff4c6", "#ecbe5e", "#9a6824"];
  const PAL = {
    5: { scale: 1.22, robe: ["#8e80f4", "#3e2ca0", "#1a0e50"], W: 8.6, hair: ["#eef4ff", "#9aa8e8"], boot: "#24165a" },
    6: { scale: 1.27, robe: null, W: 8.9, hair: ["#fffaf0", "#e0c48a"], boot: "#2c1a5e" }
  };
  const ICE5 = ["#f4f0ff", "#8a9cf4"], ICE = ["#effdff", "#6cc4ee"];
  // 長袍：左半紫、右半白金
  const splitRobe = W => lgs(-W, 0, W, 0, [[0, "#1e1258"], [0.3, "#3e2a9a"], [0.48, "#6a54d0"], [0.5, "#e8d6a0"], [0.62, "#fff6dc"], [1, "#ffffff"]]);
  const FX5 = { bolt: "255,170,110", trail: "190,170,255", core: "#fff0dc" };
  const FX6 = { bolt: "255,226,150", trail: "215,195,255", core: "#fffaf0" };
  if (ART.MAGE_FX) { ART.MAGE_FX[5] = FX5; ART.MAGE_FX[6] = FX6; }
  const FXS = { 5: FX5, 6: FX6 };
  const BREATH = [0, -0.35, -0.7, -0.35], SWAY = [0, 0.7, 1.4, 0.6];

  // ═════ 部件
  function allyRing(sel) {
    if (NOFX) return;
    ell(0, 1, 14, 5.3); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  function groundAura(s, fr) {
    if (NOFX) return;
    const R = 20;
    c.save(); c.globalCompositeOperation = "lighter";
    ell(0, 1, R, R * 0.39); c.fillStyle = rg(0, 1, 2, R, s === 5 ? ["rgba(255,150,90,.45)", "rgba(150,110,255,.3)", "rgba(150,110,255,0)"] : ["rgba(255,225,150,.5)", "rgba(190,150,255,.32)", "rgba(190,150,255,0)"]); c.fill();
    c.restore();
    // 法陣：兩圈＋雪花＋新月（7 階加太陽）刻紋，每幀轉 15 度
    const rot = fr * PI / 12, ink = s === 5 ? "rgba(255,190,130,.95)" : "rgba(255,230,160,.95)", ink2 = s === 5 ? "rgba(190,160,255,.95)" : "rgba(210,180,255,.95)";
    c.save(); c.translate(0, 1); c.scale(1, 0.4);
    circ(0, 0, R - 0.6); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
    circ(0, 0, R - 3.4); c.strokeStyle = ink2; c.lineWidth = 0.9; c.stroke();
    flake(0, 0, R - 3.6, ink2, 0.9, rot, false);
    for (let i = 0; i < 6; i++) {
      const a = rot + PI / 6 + i * PI / 3, px = Math.cos(a) * (R - 2), py = Math.sin(a) * (R - 2);
      crescent(px, py, 2.1, a + PI, 0.6); c.fillStyle = (s === 6 && i % 2) ? "#ffe9a0" : ink; c.fill();
    }
    c.restore();
  }

  // 背後：新月冰輪（6）／日月雙輪（7）＋大披風
  function back(s, b, sw) {
    const top = -13 + b, hy = -19.4 + b;
    if (s === 5) {
      glow(0.2, hy, 14, "rgba(255,160,100,A)", 0.35);
      // 新月冰輪：一彎大新月（冰藍描暮光橘邊）
      crescent(0.2, hy, 12.2, -PI / 4, 0.42); paint(lg(-10, hy - 10, 10, hy + 10, ["#fff0dc", "#c8c0ff", "#7a6ae8"]), T.ol, 0.9);
      crescent(0.2, hy, 12.2, -PI / 4, 0.42); c.strokeStyle = ORG; c.lineWidth = 0.6; c.stroke();
      for (const [a, r] of [[2.3, 1.8], [3.1, 1.4], [3.9, 1.6]]) flake(0.2 + Math.cos(a) * 10.4, hy + Math.sin(a) * 10.4, r, "#ffffff", 0.45, 0, false);
    } else {
      glow(0.2, hy, 15, "rgba(255,225,150,A)", 0.4);
      // 日月雙輪：左半紫色新月、右半金色太陽光芒
      for (let i = 0; i < 9; i++) { const a = -PI / 2 + i * PI / 8; poly([[0.2 + Math.cos(a - 0.12) * 9, hy + Math.sin(a - 0.12) * 9], [0.2 + Math.cos(a) * 13.6, hy + Math.sin(a) * 13.6], [0.2 + Math.cos(a + 0.12) * 9, hy + Math.sin(a + 0.12) * 9]]); paint(i % 2 ? "#ffe9a0" : GLD[1], T.ol, 0.5); }
      c.beginPath(); c.arc(0.2, hy, 10, -PI / 2, PI / 2); c.lineTo(0.2, hy - 10); c.closePath(); c.save(); c.clip();
      circ(0.2, hy, 10); paint(rg(0.2, hy, 2, 10, ["#fffaf0", "#ffe08a", "#e0a040"]), null); c.restore();
      crescent(-0.6, hy, 10.6, 0, 0.5); paint(lg(-10, hy, 0, hy, ["#3a2a8e", "#8a6ae8"]), T.ol, 0.8);
      circ(0.2, hy, 10); c.strokeStyle = T.ol; c.lineWidth = 0.7; c.stroke();
      for (const [px, py] of [[-7, hy - 2], [-6.4, hy + 3.4]]) { star4(px, py, 1, 0.3); c.fillStyle = "#ffffff"; c.fill(); }
    }
    // 大披風（波浪長帶）
    const path = () => {
      c.beginPath(); c.moveTo(-3.2, top - 0.4); c.bezierCurveTo(-10 - sw * 0.3, -17, -12 - sw * 0.6, -7, -17.4 - sw * 1.1, -8.6 + sw);
      c.bezierCurveTo(-14.6 - sw, -4.4, -17 - sw * 1.1, -1, -15.6 - sw, 2 - sw * 0.2);
      c.bezierCurveTo(-11 - sw * 0.6, -2.4, -8 - sw * 0.4, 2.8, -3.4, 0.6); c.quadraticCurveTo(2, -0.6, 6.4, 0.6);
      c.bezierCurveTo(9, -0.6, 10.6 - sw * 0.3, 0.8, 12.2 - sw * 0.4, -1.4); c.bezierCurveTo(8, -5, 7, -10, 3.4, top - 0.4); c.closePath();
    };
    if (s === 5) path(); paint(s === 5 ? lg(-2, top, -12, 2, ["#2c1a6e", "#6a2c8e", "#d8584e", "#ffa04a"]) : (path(), lg(-16, 1, 6, -12, ["#3a1e7a", "#1a1458", "#2a2a86", "#5a3aa0"])), null);
    if (!NOFX) {
      c.save(); path(); c.clip(); c.globalCompositeOperation = "lighter";
      if (s === 5) {
        for (const [dx, col, w] of [[0, "rgba(255,200,140,.35)", 1.4], [3.4, "rgba(200,150,255,.35)", 1.1]]) { c.beginPath(); c.moveTo(-17 + dx, -4 + sw); c.bezierCurveTo(-11 + dx, -11, -9 + dx, 1 - sw, -3 + dx, -7); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
      } else {
        c.beginPath(); c.moveTo(-16, -2 + sw); c.bezierCurveTo(-11, -10, -8, 0 - sw, -2, -8); c.strokeStyle = "rgba(255,220,150,.4)"; c.lineWidth = 1.8; c.stroke();
        for (const [px, py, r, k] of [[-13.4, -2.4, 1.3, 0], [-10.6, -7.8, 1, 1], [-8, -2.8, 1.2, 0], [-14.6, -6.6, 0.9, 1], [9.4, -1.8, 1, 0], [-5.6, -6, 0.8, 1], [-11.6, 0.6, 0.8, 1]]) { star4(px - sw * 0.4, py, r, 0.3); c.fillStyle = k ? "#e0d0ff" : "#fff2c0"; c.fill(); }
      }
      c.restore();
    }
    path(); paint(null, T.ol, 0.8);
    // 下襬描邊
    c.beginPath(); c.moveTo(-15.6 - sw, 2 - sw * 0.2); c.bezierCurveTo(-11 - sw * 0.6, -2.4, -8 - sw * 0.4, 2.8, -3.4, 0.6);
    c.strokeStyle = s === 5 ? ORG : GLD[0]; c.lineWidth = 1; c.stroke();
  }

  function boots(s) { for (const k of [-1, 1]) { ell(k * 2.7 + 0.5, 0.2, 1.9, 1.25); paint(s === 6 && k > 0 ? "#c89038" : PAL[s].boot); } }

  function robe(s, b) {
    const P = PAL[s], W = P.W, top = -13.4 + b;
    const path = () => { c.beginPath(); c.moveTo(-3.5, top); c.quadraticCurveTo(0, top - 1.2, 3.5, top); c.quadraticCurveTo(W - 1.2, -7.5, W, -0.6); c.quadraticCurveTo(0, 1.8, -W, -0.6); c.quadraticCurveTo(-W + 1.2, -7.5, -3.5, top); c.closePath(); };
    path(); paint(s === 5 ? sg3(0, W, P.robe) : splitRobe(W));
    const hem = (col, lw, dy) => { c.beginPath(); c.moveTo(-W + 0.35, -1.2 + dy); c.quadraticCurveTo(0, 1.2 + dy, W - 0.35, -1.2 + dy); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
    if (s === 5) {
      if (!NOFX) {
        c.save(); path(); c.clip();
        c.beginPath(); c.moveTo(-8, -1); c.quadraticCurveTo(0, -3, 6, -12); c.strokeStyle = "rgba(255,160,110,.3)"; c.lineWidth = 2.2; c.stroke();
        for (const [px, py, r] of [[-5, -4.4, 1.1], [3.8, -5, 1], [-3, -10, 0.8], [3, -10.6, 0.7]]) { star4(px, py, r, 0.3); c.fillStyle = "#f0ecff"; c.fill(); }
        c.restore();
      }
      // 袍角結霜：下襬一圈白色冰柱鋸齒
      c.beginPath(); c.moveTo(-W + 0.4, -1.6);
      for (let i = 1; i <= 10; i++) { const x = -W + 0.4 + i * (2 * W - 0.8) / 10, yb = -1.2 + 1.6 * Math.sin(PI * i / 10); c.lineTo(x - (2 * W - 0.8) / 20, yb - (i % 2 ? 2.6 : 1.6)); c.lineTo(x, yb); }
      c.lineTo(W - 0.4, -1.6); c.quadraticCurveTo(0, 2, -W + 0.4, -1.6); c.closePath(); paint("#eef4ff", T.ol, 0.5);
      hem(ORG, 1.4, -0.3);
      // 前襟暮光橘描邊＋胸口新月
      line([[-3.2, top + 0.6], [0.2, -7.6 + b * 0.6], [3.4, top + 0.6]], ORG, 0.95); line([[0.2, -7.6 + b * 0.6], [0.2, -3.6]], ORG, 0.75);
      glow(0.2, -7.2 + b * 0.6, 4, "rgba(255,170,100,A)", 0.55);
      crescent(0.2, -7.2 + b * 0.6, 2.5, -PI / 4, 0.55); paint(ORGL, T.ol, 0.45);
    } else {
      // 中線金色、下襬雙色
      line([[0, top + 0.6], [0, 0.6]], T.ol, 1.6); line([[0, top + 0.6], [0, 0.6]], GLD[1], 0.8);
      c.save(); path(); c.clip();
      c.beginPath(); c.moveTo(-W, -1.6); c.quadraticCurveTo(-W / 2, 0.6, 0, 0.9); c.strokeStyle = "#b89cf0"; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(0, 0.9); c.quadraticCurveTo(W / 2, 0.6, W, -1.6); c.strokeStyle = GLD[1]; c.lineWidth = 2; c.stroke();
      if (!NOFX) for (const [px, py, r, k] of [[-5, -4, 1.2, 1], [-3, -10, 0.9, 1], [4.6, -3.4, 0.9, 0], [3, -9.6, 0.7, 0]]) { star4(px, py, r, 0.3); c.fillStyle = k ? "#eadcff" : "#e0b050"; c.fill(); }
      c.restore();
      hem(T.ol, 0.6, 0.6);
      // 胸口雙星（金星在紫半、紫星在金半）
      glow(-1.7, -7.4 + b * 0.6, 3.4, "rgba(255,220,130,A)", 0.6); glow(2, -7.4 + b * 0.6, 3.4, "rgba(190,140,255,A)", 0.6);
      star5(-1.8, -7.4 + b * 0.6, 1.9, "#ffe9a0"); star5(2.1, -7.4 + b * 0.6, 1.9, "#b48cff");
    }
  }

  function collar(s, b) {
    const y = -12.6 + b;
    c.beginPath(); c.moveTo(-5.4, y - 0.4); c.quadraticCurveTo(0.2, y - 2.4, 5.6, y - 0.4); c.quadraticCurveTo(3, y + 2.3, 0.2, y + 1.7); c.quadraticCurveTo(-2.8, y + 2.3, -5.4, y - 0.4); c.closePath();
    paint(s === 5 ? sg3(0, 5.5, ["#ffd8a8", ORG, "#a84a2a"]) : lgs(-5.4, 0, 5.6, 0, [[0, "#3e2a9a"], [0.5, "#8a70e0"], [0.5, "#fff2c0"], [1, GLD[1]]]), T.ol, 0.65);
    circ(0.2, y + 0.6, 1.15); paint(s === 5 ? "#bfe4ff" : "#ffffff", T.ol, 0.45);
  }

  function hairBack(s, b, sw) {
    const P = PAL[s], hy = -17.2 + b, L = 7;
    c.beginPath(); c.moveTo(-4.4, hy - 2); c.quadraticCurveTo(-6.4 - sw * 0.2, hy + 1, -5.2 - sw * 0.4, hy + L); c.quadraticCurveTo(-3.8, hy + L - 0.8, -2.8, hy + L - 0.2); c.lineTo(3, hy + L - 1.4); c.quadraticCurveTo(4.2, hy + L - 1.2, 5.3, hy + L - 2); c.quadraticCurveTo(5.8, hy, 4.4, hy - 2); c.closePath(); paint(lg(0, hy - 3, 0, hy + L, P.hair), T.ol, 0.85);
  }
  function face(s, b) {
    const hy = -17.2 + b, skin = T.skin || "#f0c8a0";
    circ(0.3, hy + 0.2, 4); paint(skin);
    for (const x of [-0.7, 2.3]) { ell(x, hy + 0.6, 0.62, 0.9); paint(T.pupil, null); circ(x + 0.2, hy + 0.25, 0.22); paint("#ffffff", null); }
    for (const x of [-2.1, 3.5]) { ell(x, hy + 2, 0.85, 0.5); c.fillStyle = "rgba(240,110,130,.5)"; c.fill(); }
    c.beginPath(); c.moveTo(0.2, hy + 2.5); c.quadraticCurveTo(0.9, hy + 3, 1.6, hy + 2.5); c.strokeStyle = "#9a4a3a"; c.lineWidth = 0.45; c.stroke();
  }
  function bangs(s, b) {
    const P = PAL[s], hy = -17.2 + b;
    c.beginPath(); c.moveTo(-4.2, hy + 1.4); c.quadraticCurveTo(-4.8, hy - 4.6, 0.3, hy - 4.6); c.quadraticCurveTo(5, hy - 4.6, 4.6, hy + 0.6);
    c.quadraticCurveTo(3.8, hy - 0.8, 2.8, hy - 2); c.lineTo(1.8, hy - 0.8); c.lineTo(0.4, hy - 2.2); c.lineTo(-1.2, hy - 0.8); c.quadraticCurveTo(-2.8, hy - 1, -4.2, hy + 1.4); c.closePath();
    paint(lg(0, hy - 5, 0, hy + 1, P.hair), T.ol, 0.7);
  }

  function headgear(s, b) {
    const hy = -17.2 + b;
    bangs(s, b);
    if (s === 5) {
      // 冰晶小王冠：五根冰晶＋暮光橘冠帶＋橘寶石
      glow(0.4, hy - 7, 6.5, "rgba(255,170,110,A)", 0.5);
      shard(-3.9, hy - 5, 2, 5, -0.5, ICE5); shard(4.7, hy - 5, 2, 5, 0.5, ICE5);
      shard(-1.8, hy - 6.4, 2.2, 6, -0.22, ICE); shard(2.6, hy - 6.4, 2.2, 6, 0.22, ICE);
      shard(0.4, hy - 8, 3.2, 9, 0, ["#ffffff", "#9a8cf4"]);
      c.beginPath(); c.moveTo(-4.4, hy - 2); c.quadraticCurveTo(0.4, hy - 5, 5, hy - 2); c.strokeStyle = T.ol; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = ORG; c.lineWidth = 1.4; c.stroke();
      crescent(0.4, hy - 3.5, 1.8, -PI / 4, 0.55); paint(ORGL, T.ol, 0.4);
    } else {
      // 日月王冠：冠帶左紫右金，左尖頂新月、右尖頂太陽，中間雙星
      glow(0.4, hy - 8, 7.5, "rgba(255,230,160,A)", 0.55);
      c.beginPath(); c.moveTo(-4.4, hy - 2); c.lineTo(-4.6, hy - 6); c.lineTo(-2.4, hy - 4.4); c.lineTo(0.4, hy - 7.6); c.lineTo(3.2, hy - 4.4); c.lineTo(5.4, hy - 6); c.lineTo(5, hy - 2); c.quadraticCurveTo(0.4, hy - 4.2, -4.4, hy - 2); c.closePath();
      paint(lgs(-4.6, 0, 5.4, 0, [[0, "#5a3aa8"], [0.5, "#b49cf4"], [0.5, "#fff2c0"], [1, GLD[1]]]), T.ol, 0.6);
      crescent(-3.4, hy - 9, 2.5, -PI / 4, 0.55); paint("#d8c0ff", T.ol, 0.5);
      sun(4.4, hy - 9, 1.5, 8, "#ffe27a");
      star4(0.4, hy - 9.6, 2.3, 0.3); paint("#ffffff", T.ol, 0.45);
      circ(0.4, hy - 3.6, 0.8); paint("#ffffff", T.ol, 0.35);
    }
  }

  // 法杖：握點在 (0,0)，杖頭朝上
  function staff(s, hx, hy, ang) {
    c.save(); c.translate(hx, hy); c.rotate(ang);
    if (s === 5) {
      limb([[0, 9.6], [0, -10]], "#4a3aa0", 1.8);
      line([[0, 8], [0, -9]], "rgba(255,170,110,.6)", 0.5);
      glow(0, -15.8, 10, "rgba(255,170,110,A)", 0.55);
      // 永夜霜杖：冰晶包住一彎新月
      shard(0, -16, 6.4, 12.4, 0, ["#ffffff", "#9aa8f4"]);
      crescent(0.2, -16, 2.9, -PI / 4, 0.55); paint(lg(-2, -18, 2, -14, ["#fff0b8", ORG]), T.ol, 0.5);
      shard(-3.6, -12.6, 1.8, 3.8, -0.7, ICE); shard(3.6, -12.6, 1.8, 3.8, 0.7, ICE);
      rr0(-1.9, -10.8, 3.8, 1.7); paint(ORG, T.ol, 0.5);
      shard(0, 9.6, 1.8, 3.2, 0, ICE);
    } else {
      limb([[0, 9.6], [0, -10]], "#fff2c0", 1.8);
      glow(0, -16, 11, "rgba(255,230,160,A)", 0.6);
      // 日月杖：外圈一環（左紫右金）＋中心日月球
      c.beginPath(); c.ellipse(0, -16, 7.2, 2.5, -0.45, 0, PI2); c.strokeStyle = T.ol; c.lineWidth = 2; c.stroke(); c.strokeStyle = "#d8c0ff"; c.lineWidth = 0.95; c.stroke();
      for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; poly([[Math.cos(a - 0.22) * 3.6, -16 + Math.sin(a - 0.22) * 3.6], [Math.cos(a) * 6.4, -16 + Math.sin(a) * 6.4], [Math.cos(a + 0.22) * 3.6, -16 + Math.sin(a + 0.22) * 3.6]]); paint(i % 2 ? "#ffe9a0" : "#c8b0ff", T.ol, 0.4); }
      circ(0, -16, 4); paint(lgs(-4, 0, 4, 0, [[0, "#3a2a8e"], [0.5, "#6a50d0"], [0.5, "#fff2c0"], [1, "#ecbe5e"]]), T.ol, 0.6);
      crescent(-1.2, -16, 2.2, 0, 0.5); paint("#e8dcff", null);
      circ(1.6, -16, 1.2); paint("#ffffff", null);
      star4(0, -21.8, 2, 0.3); paint("#ffffff", T.ol, 0.4);
      rr0(-1.9, -10.8, 3.8, 1.7); paint(GLD[1], T.ol, 0.5);
      shard(0, 9.6, 1.8, 3.2, 0, ["#fff6dc", "#e0b050"]);
    }
    c.restore();
  }
  function rr0(x, y, w, h) { const r = Math.min(0.6, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  function sleeve(s, sx, sy, hx, hy, front) {
    const mx = sx + (hx - sx) * 0.66, my = sy + (hy - sy) * 0.66;
    const col = s === 5 ? PAL[5].robe[1] : (front ? "#fff2d0" : "#4a34a8");
    limb([[sx, sy], [mx, my]], col, 2.6);
    limb([[sx + (hx - sx) * 0.5, sy + (hy - sy) * 0.5], [mx, my]], col, 3.4);
    const cuff = s === 5 ? ORG : (front ? "#b89cf0" : GLD[1]);
    const ux = hx - sx, uy = hy - sy, L = Math.hypot(ux, uy) || 1, nx = -uy / L, ny = ux / L; line([[mx + nx * 1.7, my + ny * 1.7], [mx - nx * 1.7, my - ny * 1.7]], T.ol, 2.2); line([[mx + nx * 1.6, my + ny * 1.6], [mx - nx * 1.6, my - ny * 1.6]], cuff, 1.2);
    circ(hx, hy, 1.35); paint(T.skin || "#f0c8a0", T.ol, 0.65);
  }

  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    c.save(); c.scale(PAL[s].scale, PAL[s].scale);
    groundAura(s, fr);
    allyRing(sel); shadow(0, 1, 10, 2.8);
    const b = BREATH[fr], sw = SWAY[fr] + (pose ? 0.8 : 0);
    back(s, b, sw);
    let hx = 11.2, hy = -9.4 + b * 0.8, ang = 0.12, rx = -6, ry = -7.6;
    if (pose === 1) { hx = 8.6; hy = -10.6 + b; ang = 0.6; rx = -7.6; ry = -10; }
    else if (pose === 2) { hx = 9; hy = -9.6 + b; ang = 0.92; rx = -7.8; ry = -9; }
    else if (pose === 3) { hx = 8.6; hy = -9.6 + b; ang = 0.38; rx = -6.8; ry = -8.2; }
    else if (pose === 4) { hx = 9.6; hy = -15 + b; ang = 0.18; rx = -10.4; ry = -16.6; }
    hairBack(s, b, sw);
    boots(s);
    robe(s, b);
    collar(s, b);
    sleeve(s, -3, -11.6 + b, rx, ry + b * 0.5, false);
    face(s, b);
    headgear(s, b);
    staff(s, hx, hy, ang);
    sleeve(s, 3.2, -11.4 + b, hx, hy, true);
    if (pose === 4) { glow(rx, ry - 3.4, 6, s === 5 ? "rgba(255,180,120,A)" : "rgba(255,230,160,A)", 0.9); flake(rx, ry - 3.6 + b * 0.5, 3, FXS[s].core, 0.8, fr * 0.26); }
    else if (pose === 1 || pose === 2) glow(rx - 0.6, ry, 3.4, "rgba(220,200,255,A)", 0.6);
    c.restore();
  }

  // ═════ 離屏快取（同 mage-art.js）
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 5e6;
  const BOX = { w: 80, h: 70, ox: 37, oy: 57 };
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
  ART.mage67CacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearMage67Cache = () => { cache.clear(); cachePx = 0; PS.clear(); };

  // ═════ 即時粒子
  const PS = new Map(), PR = 5;
  function pSprite(type, rgb, q) {
    const k = type + "|" + rgb + "@" + q; let e = PS.get(k);
    if (e) return e;
    const W = Math.ceil(PR * 2 * q), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), pc = c; g.setTransform(q, 0, 0, q, PR * q, PR * q); g.lineJoin = "round"; g.lineCap = "round"; c = g;
    try {
      circ(0, 0, PR); c.fillStyle = rg(0, 0, 0, PR, ["rgba(" + rgb + ",.6)", "rgba(" + rgb + ",0)"]); c.fill();
      if (type === "moon") { crescent(0, 0, 3.4, -PI / 4, 0.5); c.fillStyle = "#f4f2ff"; c.fill(); c.strokeStyle = T.ol; c.lineWidth = 0.6; c.stroke(); }
      else if (type === "flake") flake(0, 0, 3.7, "#f4fdff", 0.75, 0);
      else { star4(0, 0, 3.2, 0.28); c.fillStyle = "rgba(255,255,255,.95)"; c.fill(); }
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
  // 6 階：一圈 6 片新月冰片環繞；7 階：雪花星座（金紫）＋一金一紫兩顆大星
  function particles(ctx, s, x, y, t, alpha, front, q) {
    const k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    if (s === 5) {
      const mn = pSprite("moon", "255,170,110", q);
      for (let i = 0; i < 6; i++) {
        const ang = t * 0.9 + i * PI2 / 6, sn = Math.sin(ang), cs = Math.cos(ang);
        if ((sn > 0) !== front) continue;
        pDraw(ctx, mn, x + cs * 18 * k, y - 12 * k + sn * 5 * k + cs * 3 * k, i % 2 ? 0.62 : 0.8, A * (0.75 + 0.25 * sn), ang + PI / 2);
      }
      if (front) { const sp = pSprite("star", "255,170,110", q); for (let i = 0; i < 3; i++) { const ph = (t * 0.45 + i * 0.33) % 1; pDraw(ctx, sp, x + (-10 + i * 10) * k, y + 1 - ph * 30 * k, 0.4, A * Math.sin(ph * PI), 0); } }
      return;
    }
    const fl = pSprite("flake", "255,220,150", q), fl2 = pSprite("flake", "200,170,255", q), pts = [];
    for (let i = 0; i < 5; i++) { const ang = t * 0.95 + i * PI2 / 5, sn = Math.sin(ang), cs = Math.cos(ang); pts.push({ x: x + cs * 18 * k, y: y - 13 * k + sn * 5 * k + cs * 3.4 * k, sn }); }
    ctx.save(); ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(255,235,190," + ((front ? 0.38 : 0.6) * A) + ")";
    for (let i = 0; i < 5; i++) { const a = pts[i], b = pts[(i + 1) % 5]; if (((a.sn + b.sn) > 0) !== front) continue; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
    for (let i = 0; i < 5; i++) { const p = pts[i]; if ((p.sn > 0) !== front) continue; pDraw(ctx, i % 2 ? fl2 : fl, p.x, p.y, 0.62, A * (0.78 + 0.22 * p.sn), t * 0.8 + i); }
    const gs = pSprite("star", "255,215,120", q), ps = pSprite("star", "200,150,255", q);
    for (let i = 0; i < 2; i++) { const ang = t * 1.4 + i * PI + 0.6, sn = Math.sin(ang); if ((sn > 0) !== front) continue; pDraw(ctx, i ? ps : gs, x + Math.cos(ang) * 12 * k, y - 26 * k + sn * 3 * k, 1.05, A * (0.7 + 0.3 * sn), 0); }
  }
  function attackFx(ctx, s, x, y, mir, a) {
    const F = FXS[s], k = PAL[s].scale, al = Math.min(1, a * 1.5), p = 1 - a;
    const ang = a > 0.62 ? 0.6 : a > 0.36 ? 0.92 : 0.38, px = 8.8 + Math.sin(ang) * 16, py = -10 - Math.cos(ang) * 16;
    ctx.save(); ctx.translate(x, y); if (mir) ctx.scale(-1, 1); ctx.scale(k, k);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const R = 3.5 + p * 13;
    const gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, "rgba(255,255,255," + (0.85 * al) + ")"); gr.addColorStop(0.4, "rgba(" + F.bolt + "," + (0.55 * al) + ")"); gr.addColorStop(1, "rgba(" + F.bolt + ",0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.fill();
    ctx.strokeStyle = "rgba(" + F.bolt + "," + al + ")"; ctx.lineWidth = 1.2 * al + 0.25; ctx.beginPath(); ctx.arc(px, py, R * 0.85, 0, PI2); ctx.stroke();
    ctx.strokeStyle = "rgba(" + F.trail + "," + (0.8 * al) + ")"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(px, py, R * 1.1, 0, PI2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const g = i * PI2 / 8 + p * 0.9, d = R * 0.9, ex = px + Math.cos(g) * (d + 2.6), ey = py + Math.sin(g) * (d + 2.6), nx = -Math.sin(g) * 0.9, ny = Math.cos(g) * 0.9, mx = px + Math.cos(g) * (d + 0.4), my = py + Math.sin(g) * (d + 0.4);
      ctx.beginPath(); ctx.moveTo(px + Math.cos(g) * (d - 2), py + Math.sin(g) * (d - 2)); ctx.lineTo(mx + nx, my + ny); ctx.lineTo(ex, ey); ctx.lineTo(mx - nx, my - ny); ctx.closePath(); ctx.fillStyle = (i % 2 ? "rgba(" + F.trail + "," : "rgba(255,250,235,") + (0.9 * al) + ")"; ctx.fill();
    }
    ctx.restore();
  }
  function castFx(ctx, s, x, y, mir, t, alpha, q) {
    const F = FXS[s], k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.2 + i * 0.5) % 1, R = 7 + ph * 16;
      ctx.beginPath(); ctx.ellipse(x, y + 1, R * k, R * 0.38 * k, 0, 0, PI2); ctx.strokeStyle = "rgba(" + (i ? F.trail : F.bolt) + "," + (0.9 * (1 - ph) * A) + ")"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
    const fl = pSprite(s === 5 ? "moon" : "flake", F.bolt, q);
    for (let i = 0; i < 6; i++) { const ph = (t * (0.7 + (i % 3) * 0.12) + i * 0.17) % 1; pDraw(ctx, fl, x + ([-21, -17, -14, 13.5, 17, 21][i] + Math.sin(t * 3 + i) * 1.4) * k, y - (36 - ph * 34) * k, 0.45 + (i % 3) * 0.12, A * Math.sin(ph * PI), t * 2 + i); }
    pDraw(ctx, pSprite("star", F.bolt, q), x + (mir ? -1 : 1) * 12 * k, y - 33 * k, 1.2 + 0.25 * Math.sin(t * 14), A, t * 2);
  }

  // ═════ 階段門檻（跟 TG.KNIGHT_EVO_LV 同步）
  const DEF_LV = [5, 10, 15, 20, 30, 40];
  const evoLv = () => { const tg = root.TG; return tg && Array.isArray(tg.KNIGHT_EVO_LV) ? tg.KNIGHT_EVO_LV : DEF_LV; };
  const stageFromLv = lv => { lv = +lv || 1; let n = 0; for (const v of evoLv()) if (lv >= v) n++; return Math.min(6, n); };
  const clamp6 = s => Math.max(0, Math.min(6, s | 0));

  // ═════ 包住原函式
  const STAGES = ART.MAGE_STAGES;
  if (STAGES && STAGES.length === 5) STAGES.push(
    { id: "duskice", name: "暮影冰皇", minLv: 30, desc: "深藍紫長袍、暮光橘描邊、冰晶小王冠、新月冰片環繞" },
    { id: "dawndusk", name: "晨暮星霜賢者", minLv: 40, desc: "紫金雙色長袍、日月王冠、胸口雙星、日月杖" }
  );
  const oDraw = ART.drawMage, oTop = ART.mageTop, oIcon = ART.mageIcon;
  ART.mageStage = stageFromLv;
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
  ART.drawMage = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o);
    if (s <= 4) return oDraw.call(this, ctx, x, y, o.stage === s ? o : Object.assign({}, o, { stage: s }));
    const t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "mg67|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
    const yy = y + 5, mir = (o.facing || o.dir || 1) < 0, fx = !o.noFx && !(o.alpha <= 0);
    if (fx) particles(ctx, s, x, yy, t, o.alpha, false, q);
    blit(ctx, sprite(key, q, draw), x, yy, mir, o.alpha);
    if (o.flash > 0) blit(ctx, tinted(key, q, draw, "#ffffff"), x, yy, mir, Math.min(1, o.flash) * 0.8 * (o.alpha == null ? 1 : o.alpha));
    if (fx) {
      particles(ctx, s, x, yy, t, o.alpha, true, q);
      if (pose === 4) castFx(ctx, s, x, yy, mir, t, o.alpha, q);
      if (a > 0.05) attackFx(ctx, s, x, yy, mir, a);
    }
  };
  ART.mageTop = stage => { const s = clamp6(stage); return s <= 4 ? oTop(s) : (s === 5 ? -38 : -40); };
  ART.mageIcon = function (canvas, stage, pose) {
    const s = clamp6(stage);
    if (s <= 4) return oIcon.call(this, canvas, s, pose);
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    const bx = -27, by = -50, bw = 54, bh = 61, sc = Math.min(W / bw, H / bh), p = pose === "attack" ? 1 : pose === "cast" ? 4 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(sc, 0, 0, sc, W / 2 - (bx + bw / 2) * sc, H / 2 - (by + bh / 2) * sc);
    g.lineJoin = "round"; g.lineCap = "round";
    const q = Math.min(4, Math.max(1, Math.ceil(sc * 2) / 2));
    particles(g, s, 0, 0, 0.2, 1, false, q);
    const pc = c; c = g;
    try { body(s, 0, p, false); } finally { c = pc; }
    particles(g, s, 0, 0, 0.2, 1, true, q);
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  ART.MAGE67_ART_VERSION = "929-mage67-1";
})(typeof window !== "undefined" ? window : globalThis);
