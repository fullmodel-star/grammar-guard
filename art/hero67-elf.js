/* 929 文法片語守衛戰：疾風弓手（elf）第 6、7 階外觀（成長延伸規格 §3；美術需求清單 §4）
   全部 canvas 自繪向量，身體部件座標照抄 art/archer-art.js（圓胖 Q 版、腳底 y＝0、朝右、右側受光），只換配色與加飾品。

   ── 兩個新階段（接在 ART.ELF_STAGES 後面，索引 5、6）
     5 暮影神射  Lv 30   深紫輕皮甲、暮光橘邊的兜帽＋新月額飾、暮色羽毛箭（紫橘漸層）、暮光弓（紫→橘、新月弓梢）、紫橘地面光＋上升餘燼
     6 晨暮星弓  Lv 40   斗篷一半晨光金一半暮色紫、身後一圈星環、裝甲左紫右金、胸口一金一紫雙星、雙色弓（上金下紫、雙星弓梢）

   ── 介面：本檔「包住」archer-art.js 的函式（要在 archer-art.js 之後載入）
     ART.drawElf(ctx,x,y,o)：stage ≤ 4 → 原函式；5、6 → 本檔（欄位同原版：t anim attack cast flash facing/dir alpha noFx sel）。
     ART.elfStage(lv)：門檻讀 TG.KNIGHT_EVO_LV（有載入引擎時），沒有就用 [5,10,15,20,30,40]。
     ART.elfTop(stage)、ART.elfIcon(canvas,stage,pose)：5、6 走本檔。ART.ELF_FX[5]、[6]：箭光／粒子色。
*/
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  if (!ART.drawElf) return;   // 必須先載入 art/archer-art.js
  const PI = Math.PI, PI2 = PI * 2;
  const FALLBACK_T = { ol: "#0c1122", olw: 1.14, lightLeft: false, skin: "#f0c8a0", pupil: "#120a1e", shadowRGB: "0,0,10", shadowA: .42, allyRing: "#6ac8ff", allyRingFill: "rgba(106,200,255,.18)" };
  let T = ART.theme || FALLBACK_T;
  let c = null, NOFX = false;

  // ═════ 小工具（同 archer-art.js）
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
  function star5(x, y, r, fill, lw) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, k = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); paint(fill, T.ol, lw || T.olw * 0.7); }
  function leafPath(x, y, len, wd, ang) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, tx = x + ux * len, ty = y + uy * len, mx = x + ux * len * 0.45, my = y + uy * len * 0.45;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx * wd * 1.7, my + ny * wd * 1.7, tx, ty); c.quadraticCurveTo(mx - nx * wd * 1.7, my - ny * wd * 1.7, x, y); c.closePath();
  }
  function leaf(x, y, len, wd, ang, fill, vein, lw) {
    leafPath(x, y, len, wd, ang); paint(fill, T.ol, lw || 0.55);
    if (vein) line([[x + Math.cos(ang) * len * 0.15, y + Math.sin(ang) * len * 0.15], [x + Math.cos(ang) * len * 0.78, y + Math.sin(ang) * len * 0.78]], vein, 0.35);
  }
  // 新月：外圓半徑 r，開口朝 rot
  function crescent(x, y, r, rot, th) {
    const d = r * (th || 0.55), r2 = r * 0.86, ux = Math.cos(rot), uy = Math.sin(rot);
    const a = (d * d + r * r - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
    const px = x + ux * a, py = y + uy * a, p1 = [px - uy * h, py + ux * h], p2 = [px + uy * h, py - ux * h], cx2 = x + ux * d, cy2 = y + uy * d;
    c.beginPath(); c.arc(x, y, r, Math.atan2(p1[1] - y, p1[0] - x), Math.atan2(p2[1] - y, p2[0] - x), false);
    c.arc(cx2, cy2, r2, Math.atan2(p2[1] - cy2, p2[0] - cx2), Math.atan2(p1[1] - cy2, p1[0] - cx2), true); c.closePath();
  }

  // ═════ 色票
  const PUR = ["#c4acf2", "#6e4cb4", "#2c1a5e"], GLD = ["#fff4c6", "#ecbe5e", "#9a6824"];
  const ORG = "#ff9a48", ORGL = "#ffc684", VIO = "#c8a8ff";
  const split = (x, r) => lgs(x - r, 0, x + r, 0, [[0, PUR[2]], [0.47, PUR[1]], [0.5, "#c89038"], [0.53, GLD[1]], [1, GLD[0]]]);
  const PAL = {
    5: { scale: 1.2, pants: "#2a1a50", boot: "#3a2470", belt: "#5a2a2a", buckle: ORG, hair: ["#fff0d0", "#e0a060"], H: 12.4 },
    6: { scale: 1.25, pants: "#2a1a50", boot: "#3a2470", belt: "#c8902c", buckle: "#ffffff", hair: ["#fffbe8", "#e8c070"], H: 12.8 }
  };
  const FX5 = { arrow: "255,170,100", trail: "255,160,90", fletch: ORG, string: "#ffd8b0" };
  const FX6 = { arrow: "255,226,150", trail: "255,225,150", fletch: "#ffe9a0", string: "#fff6dc" };
  const FXS = { 5: FX5, 6: FX6 };
  if (ART.ELF_FX) { ART.ELF_FX[5] = FX5; ART.ELF_FX[6] = FX6; }
  const BREATH = [0, -0.35, -0.7, -0.35], SWAY = [0, 0.7, 1.4, 0.6];

  // ═════ 部件
  function allyRing(sel) {
    if (NOFX) return;
    ell(0, 1, 13.6, 5.2); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  function groundAura(s) {
    if (NOFX) return;
    c.save(); c.globalCompositeOperation = "lighter";
    if (s === 5) { ell(0, 1, 19, 7.2); c.fillStyle = rg(0, 1, 2, 19, ["rgba(255,150,80,.5)", "rgba(170,90,230,.3)", "rgba(170,90,230,0)"]); c.fill(); }
    else { ell(0, 1, 20, 7.6); c.fillStyle = rg(0, 1, 2, 20, ["rgba(255,225,140,.55)", "rgba(190,140,255,.3)", "rgba(190,140,255,0)"]); c.fill(); }
    c.restore();
    ell(0, 1, 17, 6.4); c.strokeStyle = s === 5 ? "rgba(255,170,100,.9)" : "rgba(255,226,150,.95)"; c.lineWidth = 0.85; c.setLineDash([2.4, 1.7]); c.stroke(); c.setLineDash([]);
    if (s === 6) { ell(0, 1, 13.5, 5.1); c.strokeStyle = "rgba(200,160,255,.9)"; c.lineWidth = 0.7; c.stroke(); }
    for (const [px, py] of [[-15.5, 2.6], [15.5, 2.6], [0, 7]]) { crescent(px, py, 1.5, -PI / 2, 0.6); paint(s === 5 ? ORGL : GLD[0], null); }
  }
  // 7 階：身後浮一圈星環（直立的橢圓，金紫星交錯）
  function starRing(b) {
    const cx = -1.5, cy = -15 + b, R = 12.5;
    if (!NOFX) { c.save(); c.globalCompositeOperation = "lighter"; ell(cx, cy, R, R * 0.92); c.strokeStyle = "rgba(255,230,160,.35)"; c.lineWidth = 2.6; c.stroke(); c.restore(); }
    ell(cx, cy, R, R * 0.92); c.strokeStyle = T.ol; c.lineWidth = 1.5; c.stroke();
    c.strokeStyle = lgs(cx - R, 0, cx + R, 0, [[0, "#b48cff"], [0.5, "#e0d0ff"], [0.5, "#fff2c0"], [1, "#ecbe5e"]]); c.lineWidth = 0.8; ell(cx, cy, R, R * 0.92); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = -PI / 2 + i * PI2 / 8, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R * 0.92;
      if (i % 2) { star4(px, py, 1.7, 0.32); paint(px < cx ? "#d8c0ff" : "#fff2c0", T.ol, 0.35); }
      else star5(px, py, 1.6, px < cx - 0.1 ? "#ffe9a0" : px > cx + 0.1 ? "#b48cff" : "#ffffff", 0.35);
    }
  }

  function cloak(s, b, sw) {
    const top = -13 + b;
    const path = () => {
      c.beginPath(); c.moveTo(-3.4, top - 0.4); c.quadraticCurveTo(-10 - sw * 0.5, -14, -16.4 - sw * 1.2, -8 + sw * 0.8);
      c.quadraticCurveTo(-12.6 - sw, -8, -11.6 - sw * 0.8, -5.6); c.quadraticCurveTo(-14 - sw, -1.6, -14.8 - sw * 1.1, 2 - sw * 0.2);
      c.quadraticCurveTo(-8 - sw * 0.5, -0.8, -5, 1.4); c.quadraticCurveTo(-2, -0.6, 1.4, 0.4);
      c.quadraticCurveTo(3.4, -6, 3.4, top - 0.4); c.closePath();
    };
    if (s === 5) {
      // 暮影斗篷：深紫往下透出夕陽色、暮光橘鑲邊
      path(); paint(lg(1, top, -10, 2, ["#3a1f70", "#5a2a8a", "#b04a7a", "#ff9a52"]), null);
      if (!NOFX) {
        c.save(); path(); c.clip();
        circ(-8 - sw * 0.5, 2.6, 3.6); c.fillStyle = "rgba(255,226,150,.7)"; c.fill();
        line([[-15, -2], [-4, -3.6]], "rgba(255,210,170,.45)", 0.7); line([[-13, -6], [-3, -7.4]], "rgba(255,200,190,.35)", 0.6);
        for (const [px, py] of [[-11, -9.4], [-6.6, -10.4], [-13.4, -5.4]]) { star4(px - sw * 0.5, py, 0.9, 0.3); c.fillStyle = "#fff0dc"; c.fill(); }
        c.restore();
      }
      path(); paint(null, ORG, 1.8); path(); paint(null, T.ol, 0.55);
    } else {
      // 晨暮斗篷：靠身體的一半晨光金、外側一半暮色紫（硬分界）
      path(); paint(lgs(3, 0, -16, 0, [[0, "#fff2c0"], [0.42, "#ecbe5e"], [0.47, "#d8a040"], [0.47, "#4a2a8a"], [1, "#1e1258"]]), null);
      if (!NOFX) {
        c.save(); path(); c.clip();
        for (let i = 0; i < 5; i++) { const a = -2.4 + i * 0.32; line([[1, -6], [1 + Math.cos(a) * 9, -6 + Math.sin(a) * 9]], "rgba(255,255,230,.35)", 0.6); }   // 晨光光芒
        c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-11, -4, -8, -12); c.strokeStyle = "rgba(200,160,255,.35)"; c.lineWidth = 2.2; c.stroke();
        for (const [px, py, r, k] of [[-12.6, -7.4, 1.5, 0], [-10.4, -3.4, 1.1, 1], [-12.6, -0.4, 1.3, 2], [-9.6, -9.2, 0.9, 1], [-13.8, -4.4, 0.8, 2]]) { star4(px - sw * 0.5, py, r, 0.3); c.fillStyle = ["#fff2c0", "#d8c0ff", "#ffffff"][k]; c.fill(); }
        c.restore();
      }
      path(); paint(null, GLD[0], 1.9); path(); paint(null, T.ol, 0.55);
    }
  }

  // 箭袋：暮色羽毛箭
  function quiver(s, b) {
    c.save(); c.translate(-4.6, -11.6 + b); c.rotate(-0.55);
    for (const [ax, h] of [[-1.3, 9.6], [0.1, 10.8], [1.4, 9.2]]) {
      line([[ax * 0.6, -4], [ax, -h + 1]], T.ol, 1.4); line([[ax * 0.6, -4], [ax, -h + 1]], "#e8d8b0", 0.5);
      if (s === 5) { leaf(ax, -h + 1.4, 3.6, 1.1, -PI / 2, lg(ax, -h + 1, ax, -h - 2.4, ["#7a4ac8", ORG]), "rgba(255,230,200,.7)", 0.45); }
      else { glow(ax, -h, 3, "rgba(255,225,150,A)", 0.7); star4(ax, -h, 2.1, 0.32); paint(ax < 0 ? "#d8c0ff" : "#fff2c0", T.ol, 0.45); }
    }
    rr(-2.1, -5, 4.2, 10.4, 1.5); paint(s === 5 ? sg3(0, 2.1, PUR) : split(0, 2.1));
    rr(-2.4, -5.2, 4.8, 1.7, 0.6); paint(s === 5 ? ORG : GLD[0], T.ol, 0.5);
    if (s === 5) { crescent(0, 0.6, 1.3, -PI / 4, 0.55); paint(ORGL, null); }
    c.restore();
  }

  function ponytail(s, b, sw) {
    const P = PAL[s], hy = -17.4 + b, len = 11;
    c.beginPath(); c.moveTo(-1.6, hy - 2.8); c.quadraticCurveTo(-6.4 - sw * 0.3, hy - 4.4, -len - 0.6 - sw, hy + 0.2 + sw * 0.5);
    c.quadraticCurveTo(-len + 0.8 - sw * 0.7, hy + 0.4, -len + 0.4 - sw * 0.9, hy + 3.4 + sw * 0.3);
    c.quadraticCurveTo(-6, hy + 0.6, -2.8, hy + 1.6); c.closePath(); paint(lg(-1, hy - 3, -len, hy + 2, P.hair), T.ol, 0.85);
    c.beginPath(); c.moveTo(-3.8, hy - 2.2); c.quadraticCurveTo(-6.6, hy - 2.2, -len + 0.6 - sw * 0.8, hy + 1.2); c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 0.55; c.stroke();
    // 髮束環（暮影橘／晨暮金）
    rr(-4.6, hy - 2.6, 1.4, 3.2, 0.5); paint(s === 5 ? ORG : GLD[1], T.ol, 0.4);
  }

  function legs(s, pose) {
    const P = PAL[s], wide = pose ? 0.7 : 0;
    for (const k of [-1, 1]) {
      const lx = k * (2.1 + wide), gold = s === 6 && k > 0;
      limb([[k * 1.7, -6], [lx, -2.2]], gold ? "#8a5a1e" : P.pants, 2.1);
      c.beginPath(); c.moveTo(lx - 1.5, -3.6); c.lineTo(lx + 1.4, -3.6); c.lineTo(lx + 1.5, -1.2); c.quadraticCurveTo(lx + 3, -0.8, lx + 2.8, 0.7); c.lineTo(lx - 1.5, 0.7); c.closePath(); paint(gold ? "#b07a26" : P.boot);
      line([[lx - 1.4, -3], [lx + 1.3, -3]], s === 5 ? ORG : gold ? GLD[0] : VIO, 0.8);
    }
  }

  function torso(s, b) {
    const P = PAL[s];
    const path = () => { c.beginPath(); c.moveTo(-3.3, -13.2 + b); c.quadraticCurveTo(0, -14.2 + b, 3.3, -13.2 + b); c.lineTo(3.4, -8.6 + b); c.lineTo(4.6, -4.8 + b * 0.5); c.lineTo(2, -4 + b * 0.5); c.lineTo(0.3, -5.2 + b * 0.5); c.lineTo(-2, -4 + b * 0.5); c.lineTo(-4.5, -4.8 + b * 0.5); c.lineTo(-3.4, -8.6 + b); c.closePath(); };
    path(); paint(s === 5 ? sg3(0, 4.4, PUR) : split(0, 4.4));
    const hem = [[-4.2, -5.2 + b * 0.5], [-2, -4.4 + b * 0.5], [0.3, -5.6 + b * 0.5], [2, -4.4 + b * 0.5], [4.3, -5.2 + b * 0.5]];
    if (s === 5) {
      // 輕皮甲：交叉皮帶＋胸口新月
      line([[-3, -12.6 + b], [2.8, -8.6 + b]], "#3a1f6a", 1.3); line([[-3, -12.6 + b], [2.8, -8.6 + b]], ORG, 0.45);
      glow(0, -11 + b, 3.4, "rgba(255,160,90,A)", 0.55);
      crescent(0.2, -11 + b, 1.9, -PI / 4, 0.55); paint(ORGL, T.ol, 0.4);
      line(hem, ORG, 0.85);
    } else {
      glow(-1.5, -10.9 + b, 3, "rgba(255,220,130,A)", 0.6); glow(1.5, -10.9 + b, 3, "rgba(190,140,255,A)", 0.6);
      star5(-1.5, -10.9 + b, 1.5, "#ffe9a0", 0.4); star5(1.6, -10.9 + b, 1.5, "#b48cff", 0.4);
      poly(hem, false); c.strokeStyle = lgs(-4.2, 0, 4.3, 0, [[0, GLD[0]], [0.5, GLD[0]], [0.5, VIO], [1, VIO]]); c.lineWidth = 0.85; c.stroke();
    }
    rr(-3.8, -8.4 + b, 7.6, 1.6, 0.6); paint(P.belt, T.ol, 0.5);
    rr(-0.8, -8.6 + b, 1.6, 2, 0.4); paint(P.buckle, T.ol, 0.4);
  }

  function shoulders(s, b) {
    const y = -12.2 + b;
    if (s === 5) {
      leaf(-1.6, y - 0.8, 6.6, 1.8, 3.4, lg(-8, y, -1, y, [ORG, "#7a4ac8"]), "#ffe0c0");
      leaf(-1.8, y - 0.2, 5.2, 1.5, 2.85, "#6e4cb4", ORGL);
      leaf(2.2, y - 0.8, 4.4, 1.4, -0.15, "#a888e8", ORGL);
      crescent(-2.6, y - 0.4, 1.3, -PI / 4, 0.55); paint(ORGL, T.ol, 0.35);
    } else {
      leaf(-2, y - 0.4, 6.8, 1.6, 3.45, "#b48cff", "#ffffff");
      leaf(-2.2, y - 0.2, 5.4, 1.4, 2.9, "#6e4cb4", "#ffffff");
      leaf(2.4, y - 0.4, 4.6, 1.4, -0.2, "#ffe27a", "#ffffff");
      circ(-2.6, y - 0.2, 1.1); paint("#ffe9a0", T.ol, 0.45);
    }
  }

  function face(b) {
    const hy = -17.2 + b, skin = T.skin || "#f0c8a0";
    poly([[-2.8, hy - 0.8], [-7, hy - 2.9], [-3.2, hy + 1.6]]); paint(skin, T.ol, 0.8);
    circ(0.2, hy + 0.1, 4.1); paint(skin);
    for (const x of [-0.5, 2.5]) { ell(x, hy + 0.5, 0.58, 0.85); paint(T.pupil, null); circ(x + 0.2, hy + 0.15, 0.22); paint("#ffffff", null); }
    line([[-1.5, hy - 0.8], [0.3, hy - 0.45]], "#7a4a30", 0.42); line([[1.9, hy - 0.45], [3.5, hy - 0.85]], "#7a4a30", 0.42);
    c.beginPath(); c.moveTo(0.5, hy + 2.3); c.quadraticCurveTo(1.2, hy + 2.75, 2, hy + 2.2); c.strokeStyle = "#9a4a3a"; c.lineWidth = 0.45; c.stroke();
  }

  function headgear(s, b, sw) {
    const hy = -17.2 + b;
    // 兜帽（形狀同第 5 階星紋兜帽）
    const hood = () => {
      c.beginPath(); c.moveTo(-4.4, hy + 2.4); c.quadraticCurveTo(-6.8, hy - 3, -3.4, hy - 6); c.quadraticCurveTo(-0.6, hy - 8.8, 2.2, hy - 7.2); c.quadraticCurveTo(5.8, hy - 5, 5.1, hy - 0.2);
      c.quadraticCurveTo(2.6, hy - 3.6, -0.8, hy - 2.8); c.quadraticCurveTo(-3.6, hy - 1.6, -2.6, hy + 3.2); c.closePath();
    };
    hood(); paint(s === 5 ? sg3(0, 5.6, ["#9a7ae0", "#4a2a8a", "#1e1050"]) : split(0, 5.6));
    // 兜帽內緣：暮影＝夕陽橘；晨暮＝左金右紫
    c.beginPath(); c.moveTo(-2.6, hy + 2.8); c.quadraticCurveTo(-3.6, hy - 1.7, -0.8, hy - 2.9); c.quadraticCurveTo(2.6, hy - 3.7, 5, hy - 0.5);
    c.strokeStyle = s === 5 ? lg(-3, 0, 5, 0, ["#ff7a40", "#ffc684"]) : lgs(-3, 0, 5, 0, [[0, GLD[0]], [0.45, GLD[0]], [0.45, VIO], [1, VIO]]); c.lineWidth = 1.1; c.stroke();
    // 帽尖往後飄
    c.beginPath(); c.moveTo(-3.2, hy - 5.4); c.quadraticCurveTo(-8 - sw * 0.4, hy - 7.4, -9.6 - sw * 0.8, hy - 3.2 + sw * 0.5); c.quadraticCurveTo(-7, hy - 4.4, -5, hy - 2.4); c.closePath();
    paint(s === 5 ? lg(-3, hy - 6, -9.6, hy - 3, ["#3a1f70", "#b04a7a"]) : "#3a2272", T.ol, 0.75);
    if (s === 5) {
      c.beginPath(); c.moveTo(-3.4, hy - 6); c.quadraticCurveTo(-0.6, hy - 8.8, 2.2, hy - 7.2); c.strokeStyle = ORG; c.lineWidth = 0.7; c.stroke();
      // 額前新月＋上方暮光新月
      crescent(1.4, hy - 4.6, 1.8, -PI / 4, 0.55); paint(ORGL, T.ol, 0.4);
      glow(0.6, hy - 11.6, 5.6, "rgba(255,170,100,A)", 0.7);
      crescent(0.6, hy - 11.4, 3.6, -PI / 4, 0.55); paint(lg(-2, hy - 15, 3, hy - 8, ["#fff0b8", "#ffb24a"]), T.ol, 0.6);
    } else {
      // 額前一金一紫兩顆星＋上方新月托星
      star4(0.4, hy - 4.6, 1.6, 0.3); paint("#fff2c0", T.ol, 0.35); star4(2.6, hy - 4.2, 1.4, 0.3); paint("#d8c0ff", T.ol, 0.35);
      glow(0.4, hy - 12, 6.2, "rgba(255,225,150,A)", 0.75);
      crescent(-0.6, hy - 11.4, 3.3, -PI / 4, 0.55); paint("#c8a8ff", T.ol, 0.55);
      star5(1.6, hy - 13.2, 2.4, "#fff2c0", 0.5);
    }
  }

  // 弓：握把在 (0,0)、朝右；pull＝弓弦被拉到的 x（null＝直弦）
  function bow(s, gx, gy, ang, pull, buzz) {
    const H = PAL[s].H, D = 4.6, F = FXS[s];
    c.save(); c.translate(gx, gy); c.rotate(ang);
    const curve = () => { c.beginPath(); c.moveTo(-D, -H); c.quadraticCurveTo(-D * 0.25, -H * 0.82, 0.2, -H * 0.38); c.quadraticCurveTo(1, 0, 0.2, H * 0.38); c.quadraticCurveTo(-D * 0.25, H * 0.82, -D, H); };
    const sx = pull == null ? -D : pull;
    if (!NOFX) { c.save(); c.globalCompositeOperation = "lighter"; line([[-D, -H], [sx, 0], [-D, H]], s === 5 ? "rgba(255,160,90,.5)" : "rgba(255,225,150,.5)", 2.4); c.restore(); }
    line([[-D, -H], [sx, 0], [-D, H]], T.ol, 1.15); line([[-D, -H], [sx, 0], [-D, H]], F.string, 0.75);
    if (buzz && !NOFX) { line([[-D, -H], [-D - 1.5, 0], [-D, H]], "rgba(255,255,255,.45)", 0.35); line([[-D, -H], [-D + 1.5, 0], [-D, H]], "rgba(255,255,255,.45)", 0.35); }
    glow(-0.6, 0, H * 0.9, s === 5 ? "rgba(255,150,90,A)" : "rgba(255,225,150,A)", 0.32);
    const body = s === 5 ? lg(0, -H, 0, H, ["#ffb860", "#c060a0", "#5a3aa8", "#c060a0", "#ffb860"]) : lgs(0, -H, 0, H, [[0, "#fff2c0"], [0.47, "#ecbe5e"], [0.5, "#ffffff"], [0.53, "#9a70f0"], [1, "#5a3aa8"]]);
    curve(); c.strokeStyle = T.ol; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = body; c.lineWidth = 2.6; c.stroke(); curve(); c.strokeStyle = s === 5 ? "#ffe0c0" : "#ffffff"; c.lineWidth = 0.7; c.stroke();
    for (const k of [-1, 1]) {
      if (s === 5) {
        // 新月弓梢
        glow(-D, k * H, 3.6, "rgba(255,170,100,A)", 0.7);
        crescent(-D - 0.4, k * (H + 0.6), 2.4, k < 0 ? -PI / 2 + 0.6 : PI / 2 - 0.6, 0.55); paint(ORGL, T.ol, 0.45);
      } else {
        leaf(-D, k * H, 4.2, 0.9, k < 0 ? -0.5 : 0.5, k < 0 ? "#ffe9a0" : "#c8a8ff", null, 0.45);
        glow(-D, k * H, 3.8, k < 0 ? "rgba(255,230,150,A)" : "rgba(190,140,255,A)", 0.75);
        star5(-D, k * H, 2.3, k < 0 ? "#fff2c0" : "#b48cff", 0.45);
      }
    }
    rr(-0.5, -1.7, 1.7, 3.4, 0.6); paint(s === 5 ? ORG : GLD[1], T.ol, 0.45);
    if (pull != null) {
      const tip = pull + 13.4;
      line([[pull, 0], [tip, 0]], T.ol, 1.9); line([[pull, 0], [tip, 0]], s === 5 ? "#ffe0c0" : "#fff6dc", 0.8);
      glow(tip + 1, 0, 4.6, "rgba(" + F.arrow + ",A)", 0.95);
      if (s === 5) { crescent(tip + 0.6, 0, 2.4, 0, 0.55); paint("#ffd49a", T.ol, 0.4); }
      else { star5(tip + 0.8, 0, 2.6, "#ffffff", 0.4); }
      poly([[pull + 0.4, 0], [pull - 1.2, -1.6], [pull + 2, -0.4], [pull + 2, 0.4], [pull - 1.2, 1.6]]); paint(F.fletch, T.ol, 0.4);
    }
    c.restore();
  }

  function arm(s, sx, sy, ex, ey, hx, hy, bracer) {
    limb([[sx, sy], [ex, ey], [hx, hy]], s === 5 ? PUR[1] : (bracer ? GLD[1] : PUR[1]), 1.8);
    if (bracer) {
      const ax = ex + (hx - ex) * 0.18, ay = ey + (hy - ey) * 0.18, bx = ex + (hx - ex) * 0.76, by = ey + (hy - ey) * 0.76;
      limb([[ax, ay], [bx, by]], s === 5 ? "#3a1f70" : GLD[0], 2.3);
      line([[ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5 - 1.1], [ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5 + 1.1]], s === 5 ? ORG : "#9a70f0", 0.5);
    }
    circ(hx, hy, 1.35); paint(T.skin || "#f0c8a0", T.ol, 0.65);
  }

  // 本體。pose：0 閒置、1 剛放箭、2 取箭、3 再拉弓、4 施放絕招（朝天拉滿）
  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    c.save(); c.scale(PAL[s].scale, PAL[s].scale);
    groundAura(s);
    allyRing(sel); shadow(0, 1, 9.5, 2.8);
    const b = BREATH[fr], sw = SWAY[fr] + (pose === 1 ? 1.4 : pose === 2 ? 0.8 : pose === 4 ? 0.9 : 0);
    if (s === 6) starRing(b);
    cloak(s, b, sw);
    quiver(s, b);
    ponytail(s, b, sw);
    let gx = 8.8, gy = -9.2 + b * 0.8, ang = 0.1, pull = null, rear = [-4.6, -9, -4.2, -6];
    if (pose === 1) { gx = 8.8; gy = -11.8 + b; ang = 0; rear = [-5.4, -10, -4.6, -13]; }
    else if (pose === 2) { gx = 8.4; gy = -11.4 + b; ang = 0.04; rear = [-6.4, -12.4, -5.2, -17.4]; }
    else if (pose === 3) { gx = 8.8; gy = -11.8 + b; ang = 0; pull = -8.2; rear = [-5.6, -9.6, 0.6, -11.8 + b]; }
    else if (pose === 4) { gx = 10.2; gy = -18.4 + b; ang = -0.9; pull = -9.2; rear = [-4.6, -9.8, 3.4, -10.4 + b]; }
    const rearFront = pose === 3 || pose === 4;
    if (!rearFront) arm(s, -2.4, -11.6 + b, rear[0], rear[1] + b * 0.5, rear[2], rear[3] + b * 0.5, false);
    legs(s, pose);
    torso(s, b);
    if (pose === 4) bow(s, gx, gy, ang, pull, false);
    face(b);
    headgear(s, b, sw);
    shoulders(s, b);
    if (pose !== 4) bow(s, gx, gy, ang, pull, pose === 1);
    arm(s, 2.4, -11.6 + b, pose === 0 ? 4.4 : 5, pose === 0 ? -8.4 + b : pose === 4 ? -13.4 + b : -10.8 + b, gx + 0.2, gy + 0.2, true);
    if (rearFront) arm(s, -2.4, -11.4 + b, rear[0], rear[1] + b * 0.5, rear[2], rear[3], false);
    c.restore();
  }

  // ═════ 離屏快取（同 archer-art.js，外框放大）
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 5e6;
  const BOX = { w: 72, h: 66, ox: 34, oy: 54 };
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
  ART.elf67CacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearElf67Cache = () => { cache.clear(); cachePx = 0; PS.clear(); };

  // ═════ 即時粒子
  const PS = new Map(), PR = 5;
  function pSprite(rgb, q) {
    const k = rgb + "@" + q; let e = PS.get(k);
    if (e) return e;
    const W = Math.ceil(PR * 2 * q), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), pc = c; g.setTransform(q, 0, 0, q, PR * q, PR * q); c = g;
    try { circ(0, 0, PR); c.fillStyle = rg(0, 0, 0, PR, ["rgba(" + rgb + ",.7)", "rgba(" + rgb + ",0)"]); c.fill(); star4(0, 0, 3, 0.28); c.fillStyle = "rgba(255,255,255,.95)"; c.fill(); } finally { c = pc; }
    e = { cv }; PS.set(k, e); return e;
  }
  function pDraw(ctx, sp, x, y, k, a) {
    if (!sp || a <= 0.02) return;
    const pa = ctx.globalAlpha; ctx.globalAlpha = pa * Math.min(1, a);
    ctx.drawImage(sp.cv, x - PR * k, y - PR * k, PR * 2 * k, PR * 2 * k);
    ctx.globalAlpha = pa;
  }
  function particles(ctx, s, x, y, t, alpha, front, q) {
    const k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    if (s === 5) {
      if (!front) return;
      const o = pSprite("255,160,90", q), v = pSprite("190,120,255", q);
      for (let i = 0; i < 6; i++) { const ph = (t * (0.42 + 0.06 * i) + i * 0.37) % 1; pDraw(ctx, i % 2 ? v : o, x + Math.sin(i * 2.4 + t * 1.3) * (8 + i % 3 * 2.5) * k, y + 1 - ph * 30 * k, i % 2 ? 0.5 : 0.6, A * Math.sin(ph * PI)); }
    } else {
      const gd = pSprite("255,215,120", q), vi = pSprite("200,150,255", q);
      for (let i = 0; i < 2; i++) {
        const ang = t * 1.5 + i * PI, sn = Math.sin(ang); if ((sn > 0) !== front) continue;
        pDraw(ctx, i ? vi : gd, x + Math.cos(ang) * 14.5 * k, y - 12 * k + sn * 5 * k, 0.85, A * (0.6 + 0.4 * sn));
      }
      if (front) for (let i = 0; i < 4; i++) { const ph = (t * 0.55 + i * 0.25) % 1; pDraw(ctx, i % 2 ? vi : gd, x + (-12 + i * 7 + Math.sin(i * 5) * 3) * k, y - 30 * k + ph * 30 * k, 0.42, A * Math.sin(ph * PI)); }
    }
  }
  function attackFx(ctx, s, x, y, mir, a) {
    if (a <= 0.45) return;
    const F = FXS[s], k = PAL[s].scale, al = Math.min(1, (a - 0.45) * 2.2), p = 1 - a;
    ctx.save(); ctx.translate(x, y); if (mir) ctx.scale(-1, 1); ctx.scale(k, k);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const px = 12, py = -12;
    const R = 9.5 + p * 6, gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, "rgba(255,255,255," + (0.85 * al) + ")"); gr.addColorStop(0.35, "rgba(" + F.arrow + "," + (0.6 * al) + ")"); gr.addColorStop(1, "rgba(" + F.arrow + ",0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.fill();
    const sec = s === 5 ? "190,120,255" : "200,160,255";
    for (const [dy, len, w, o, col] of [[0, 24, 1.6, 0, F.arrow], [-3.4, 14, 0.9, 2, sec], [3.2, 13, 0.9, 3.5, sec]]) {
      const x0 = px + o + p * 14, g2 = ctx.createLinearGradient(x0, 0, x0 + len, 0);
      g2.addColorStop(0, "rgba(" + col + ",0)"); g2.addColorStop(1, "rgba(255,255,255," + al + ")");
      ctx.strokeStyle = g2; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, py + dy); ctx.lineTo(x0 + len, py + dy); ctx.stroke();
    }
    ctx.restore();
  }
  function castFx(ctx, s, x, y, mir, t, alpha, q) {
    const F = FXS[s], k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.4 + i * 0.5) % 1, R = 7 + ph * 14;
      ctx.beginPath(); ctx.ellipse(x, y + 1, R * k, R * 0.38 * k, 0, 0, PI2); ctx.strokeStyle = "rgba(" + (i ? (s === 5 ? "190,120,255" : "200,160,255") : F.arrow) + "," + (0.9 * (1 - ph) * A) + ")"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
    const sp = pSprite(F.trail, q), tx = x + (mir ? -1 : 1) * 15 * k, ty = y - 29 * k;
    pDraw(ctx, sp, tx, ty, 1.2 + 0.25 * Math.sin(t * 14), A);
    for (let i = 0; i < 4; i++) { const ph = (t * 1.1 + i * 0.25) % 1; pDraw(ctx, sp, x + (i - 1.5) * 6 * k, y - ph * 30 * k, 0.5, A * Math.sin(ph * PI)); }
  }

  // ═════ 階段門檻（跟 TG.KNIGHT_EVO_LV 同步）
  const DEF_LV = [5, 10, 15, 20, 30, 40];
  const evoLv = () => { const tg = root.TG; return tg && Array.isArray(tg.KNIGHT_EVO_LV) ? tg.KNIGHT_EVO_LV : DEF_LV; };
  const stageFromLv = lv => { lv = +lv || 1; let n = 0; for (const v of evoLv()) if (lv >= v) n++; return Math.min(6, n); };
  const clamp6 = s => Math.max(0, Math.min(6, s | 0));

  // ═════ 包住原函式
  const STAGES = ART.ELF_STAGES;
  if (STAGES && STAGES.length === 5) STAGES.push(
    { id: "dusk", name: "暮影神射", minLv: 30, desc: "深紫輕皮甲、夕陽橘兜帽邊、暮色羽毛箭、暮光弓" },
    { id: "dawndusk", name: "晨暮星弓", minLv: 40, desc: "半金半紫斗篷、身後星環、雙星胸飾、晨暮雙色弓" }
  );
  const oDraw = ART.drawElf, oTop = ART.elfTop, oIcon = ART.elfIcon;
  ART.elfStage = stageFromLv;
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
  ART.drawElf = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o);
    if (s <= 4) return oDraw.call(this, ctx, x, y, o.stage === s ? o : Object.assign({}, o, { stage: s }));
    const t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "ar67|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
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
  ART.elfTop = stage => { const s = clamp6(stage); return s <= 4 ? oTop(s) : (s === 5 ? -37 : -39); };
  ART.elfIcon = function (canvas, stage, pose) {
    const s = clamp6(stage);
    if (s <= 4) return oIcon.call(this, canvas, s, pose);
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    const bx = -27, by = -50, bw = 54, bh = 61, sc = Math.min(W / bw, H / bh), p = pose === "attack" ? 3 : pose === "cast" ? 4 : 0;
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
  ART.ELF67_ART_VERSION = "929-elf67-1";
})(typeof window !== "undefined" ? window : globalThis);
