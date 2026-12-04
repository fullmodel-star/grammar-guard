/* 929 文法片語守衛戰：疾風弓手（程式代號 elf）5 階進化外觀（DESIGN_主角選擇_2026-11-23 1.5、DESIGN_主角四人_2026-11-29）
   全部 canvas 自繪向量（不用 emoji／圖檔／字型），沿用 art-sprites.js 的星夜奇幻主題（ART.theme：描邊色 T.ol、線寬 T.olw、右側受光）。
   角色為本遊戲原創。畫法與效能做法照 art/knight-art.js。

   ── 五個階段（ART.ELF_STAGES）
     0 見習獵手  Lv 1–4   綠布尖兜帽、短木弓、皮護腕、短斗篷
     1 林地遊俠  Lv 5–9   寬簷獵帽橘羽、長弓、葉片肩甲、背箭袋
     2 銀葉射手  Lv 10–14 銀葉額冠、銀葉輕甲、月牙弓、腳下葉旋
     3 金穗神射  Lv 15–19 金翎額冠、金雕長弓（鷹翼弓梢）、羽飾披風、金色光點
     4 星光傳說  Lv 20    星紋兜帽、星光弓（發光弓弦）、星塵箭、夜空披風、環繞星塵

   ── 介面（座標＝遊戲邏輯座標 300×400，呼叫前 ctx 已設好縮放；錨點與 ART.hero／ART.drawKnight 相同：腳底畫在 y+5）
     ART.elfStage(lv)             → 0~4（1–4／5–9／10–14／15–19／20 級；與騎士相同）
     ART.ELF_STAGES[i]            → { id, name, minLv, desc }
     ART.drawElf(ctx, x, y, o)    o＝{
         stage（0~4，或給 lv 自動換算；都沒給＝1）, t（秒，動畫用）,
         anim："idle"｜"attack"｜"cast"（可省略：attack>0 就是放箭、cast 為真值就是施放絕招）,
         attack（1＝剛出手→0，跟 ART.hero 的 st.attack 一樣；anim:"attack" 沒給時預設 0.8）,
         cast（true 或 0~1＝施放絕招中：舉弓朝天）,
         flash（0~1 受傷閃白）, facing 或 dir（±1，-1＝朝左；1＝朝右放箭）, alpha, noFx（不畫放箭閃光與粒子）, sel（被選中：腳下光圈加亮）}
     ART.elfTop(stage)            → 頭頂相對 y 的位移（畫血條用，負值）
     ART.elfIcon(canvas, stage[, pose]) → 畫到小 canvas（選角／技能樹／外觀預覽用），pose＝"idle"｜"attack"｜"cast"
     ART.ELF_FX[stage]            → { arrow（箭光 rgb）, trail（粒子 rgb）, fletch（箭羽色）, string（弓弦色） }，給投射物／絕招演出取色
     ART.elfCacheInfo()、ART.clearElfCache()、ART.ELF_ART_VERSION

   ── 整合方式（給整合負責人；本檔「不會」自己覆蓋 ART.hero）
     1. index.html 在 art/art-sprites.js 之後載入 art/archer-art.js；build.mjs 白名單加 art/archer-art.js（hero-art-sheet.html 與 _preview/ 不上線）。
     2. draw() 英雄段：主角是 elf 時改呼叫
          ART.drawElf(ctx, o.x, o.y, Object.assign(hst, { t, stage }))   // hst 現有欄位 dir／flash／attack／sel 直接可用；施放絕招時補 cast:true
        血條高度用 ART.elfTop(stage)；蓋塔面板／選角圖示用 ART.elfIcon(canvas, stage)。
     3. 夥伴版弓手要不要沿用 ART.hero(ctx,"elf",…) 舊圖由整合者決定；舊圖弓在左側，本檔 dir=1 是弓在右側（朝右）。

   ── 效能
     本體依「階段｜呼吸幀(4)｜姿勢(閒置／放箭3段／施放)｜選取｜解析度」畫到離屏 canvas，同一階同一幀只畫一次；
     閃白用不含光暈的剪影上色版本（也快取）；葉旋、光點、星塵用快取小貼圖即時貼（每幀 ≤ 10 個）。快取上限 5e6 像素、最近最少使用淘汰。
*/
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  const PI = Math.PI, PI2 = PI * 2;
  const FALLBACK_T = { ol: "#0c1122", olw: 1.14, lightLeft: false, skin: "#f0c8a0", pupil: "#120a1e", shadowRGB: "0,0,10", shadowA: .42, allyRing: "#6ac8ff", allyRingFill: "rgba(106,200,255,.18)" };
  let T = ART.theme || FALLBACK_T;
  let c = null, NOFX = false;

  // ═════ 小工具（同 art-sprites.js／knight-art.js 的畫法）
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
  const rg = (x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  function shadow(x, y, rx, ry, a) { if (NOFX) return; ell(x, y, rx, ry); c.fillStyle = `rgba(${T.shadowRGB},${a == null ? T.shadowA : a})`; c.fill(); }
  function glow(x, y, r, col, a) { if (NOFX) return; c.save(); c.globalCompositeOperation = "lighter"; circ(x, y, r); c.fillStyle = rg(x, y, 0, r, [col.replace("A", a), col.replace("A", 0)]); c.fill(); c.restore(); }
  const sg3 = (x, r, p) => lg(x - r, 0, x + r, 0, T.lightLeft ? [p[0], p[1], p[2]] : [p[2], p[1], p[0]]);
  function star4(x, y, r, k) { k = k || 0.28; c.beginPath(); for (let i = 0; i < 8; i++) { const a = -PI / 2 + i * PI / 4, d = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); }
  // 葉片路徑：從葉柄 (x,y) 沿角度 ang 長 len、半寬 wd
  function leafPath(x, y, len, wd, ang) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, tx = x + ux * len, ty = y + uy * len, mx = x + ux * len * 0.45, my = y + uy * len * 0.45;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx * wd * 1.7, my + ny * wd * 1.7, tx, ty); c.quadraticCurveTo(mx - nx * wd * 1.7, my - ny * wd * 1.7, x, y); c.closePath();
  }
  function leaf(x, y, len, wd, ang, fill, vein, lw) {
    leafPath(x, y, len, wd, ang); paint(fill, T.ol, lw || 0.55);
    if (vein) line([[x + Math.cos(ang) * len * 0.15, y + Math.sin(ang) * len * 0.15], [x + Math.cos(ang) * len * 0.78, y + Math.sin(ang) * len * 0.78]], vein, 0.35);
  }

  // ═════ 階段資料
  const STAGES = [
    { id: "hunter", name: "見習獵手", minLv: 1, desc: "綠布斗篷、短木弓、皮護腕" },
    { id: "ranger", name: "林地遊俠", minLv: 5, desc: "長弓、葉片肩甲、箭袋" },
    { id: "silverleaf", name: "銀葉射手", minLv: 10, desc: "銀葉輕甲、月牙弓、腳下葉旋" },
    { id: "goldear", name: "金穗神射", minLv: 15, desc: "金雕長弓、羽飾披風、金色光點" },
    { id: "star", name: "星光傳說", minLv: 20, desc: "星光弓弦、星塵箭、夜空披風" }
  ];
  ART.ELF_STAGES = STAGES;
  const stageFromLv = lv => { lv = +lv || 1; return lv >= 20 ? 4 : lv >= 15 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0; };
  ART.elfStage = stageFromLv;
  const clampS = s => Math.max(0, Math.min(4, s | 0));

  // 配色：tunic＝[亮, 中, 暗]（右側受光）
  const PAL = [
    { scale: 0.97, tunic: ["#b4c86a", "#7f9a44", "#4e6428"], cloak: ["#7c9a46", "#425a24"], pants: "#6a5034", boot: "#4e3320", belt: "#5a3c22", buckle: "#c8a060", hair: ["#f0bc58", "#b87a2c"], H: 6.4 },
    { scale: 1.02, tunic: ["#58c878", "#2e9054", "#175c38"], cloak: ["#2f8e52", "#135030"], pants: "#4a5a34", boot: "#6a4224", belt: "#7a5028", buckle: "#E1B86A", hair: ["#f8d068", "#c08a30"], H: 10.2 },
    { scale: 1.07, tunic: ["#ffffff", "#c4e8e0", "#6aa6a6"], cloak: ["#5ee0c0", "#1c7c80"], pants: "#2e6a66", boot: "#8aa8b4", belt: "#2c7c74", buckle: "#eaffff", hair: ["#fff4cc", "#d8b874"], H: 10.4 },
    { scale: 1.12, tunic: ["#7ad884", "#2f9a58", "#14603a"], cloak: ["#fff0b8", "#d89a30"], pants: "#6a4a1e", boot: "#a8701e", belt: "#c8902c", buckle: "#fff6cc", hair: ["#ffe27a", "#d8921c"], H: 11.4 },
    { scale: 1.16, tunic: ["#7af0e0", "#2a8c9c", "#143c64"], cloak: ["#34488e", "#0e1238"], pants: "#1c2860", boot: "#283a7c", belt: "#F3D494", buckle: "#9affff", hair: ["#e8fbff", "#7ab8e8"], H: 11.8 }
  ];
  const FX = [
    { arrow: "220,240,170", trail: "200,230,130", fletch: "#d8e890", string: "#eee8d8" },
    { arrow: "150,255,170", trail: "130,240,150", fletch: "#f08a3a", string: "#f4f0e0" },
    { arrow: "160,255,236", trail: "150,250,225", fletch: "#6af0d0", string: "#d8fff6" },
    { arrow: "255,218,110", trail: "255,205,100", fletch: "#ffc848", string: "#fff2c0" },
    { arrow: "150,240,255", trail: "200,245,255", fletch: "#9affff", string: "#b8ffff" }
  ];
  ART.ELF_FX = FX;
  const BREATH = [0, -0.35, -0.7, -0.35], SWAY = [0, 0.7, 1.4, 0.6];

  // ═════ 部件（本地座標：腳底 y＝0，朝右）
  function allyRing(s, sel) {
    if (NOFX) return;
    ell(0, 1, 11.2 + s * 0.4, 4.3 + s * 0.15); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  function groundAura(s) {
    if (NOFX || s < 2) return;
    const col = s === 2 ? "110,255,205" : s === 3 ? "255,205,100" : "110,200,255", R = [0, 0, 14.5, 16, 18][s];
    c.save(); c.globalCompositeOperation = "lighter";
    ell(0, 1, R, R * 0.39); c.fillStyle = rg(0, 1, 2, R, ["rgba(" + col + ",.5)", "rgba(" + col + ",0)"]); c.fill();
    c.restore();
    if (s >= 3) {
      ell(0, 1, R - 2.2, (R - 2.2) * 0.39); c.strokeStyle = s === 4 ? "rgba(170,245,255,.9)" : "rgba(255,214,120,.85)"; c.lineWidth = 0.8; c.setLineDash([2.2, 1.8]); c.stroke(); c.setLineDash([]);
    }
    if (s === 4) for (const [px, py] of [[-14, 1], [-7, 6], [8, 6], [14.5, 0.5]]) { star4(px, py, 1.9, 0.26); c.fillStyle = "#eaffff"; c.fill(); }
  }

  function cloak(s, b, sw) {
    const P = PAL[s], top = -13 + b;
    if (s === 0) {
      c.beginPath(); c.moveTo(-3, top); c.quadraticCurveTo(-7.6 - sw * 0.6, -10, -9 - sw, -4.6 + sw * 0.2);
      c.lineTo(-6.8 - sw * 0.7, -5.6); c.lineTo(-5.8 - sw * 0.6, -3.4); c.lineTo(-3.8 - sw * 0.4, -5); c.lineTo(-1.6, -3.8);
      c.quadraticCurveTo(1, -7, 3, top); c.closePath(); paint(lg(0, top, -4, -3, P.cloak));
    } else if (s === 1) {
      c.beginPath(); c.moveTo(-3.2, top); c.quadraticCurveTo(-8.6 - sw * 0.5, -9, -11.4 - sw * 1.1, -1.8 + sw * 0.4);
      c.quadraticCurveTo(-8 - sw * 0.7, -3.4, -6.4 - sw * 0.5, -0.4); c.quadraticCurveTo(-3.6, -2.8, -1, -0.8);
      c.quadraticCurveTo(2, -6, 3.2, top); c.closePath(); paint(lg(0, top, -5, 0, P.cloak));
      c.beginPath(); c.moveTo(-3.6, top + 2); c.quadraticCurveTo(-7 - sw * 0.5, -7, -8.4 - sw * 0.8, -3.4); c.strokeStyle = "rgba(220,255,180,.35)"; c.lineWidth = 0.7; c.stroke();
    } else if (s === 2) {
      // 青綠長斗篷：下襬分成三片葉形尖端、銀邊
      const path = () => {
        c.beginPath(); c.moveTo(-3.2, top); c.quadraticCurveTo(-9 - sw * 0.5, -11, -13.8 - sw * 1.1, -4.6 + sw * 0.5);
        c.quadraticCurveTo(-10 - sw * 0.8, -5, -8.8 - sw * 0.6, -3.4); c.quadraticCurveTo(-10.4 - sw * 0.7, -0.8, -11 - sw * 0.9, 1.4);
        c.quadraticCurveTo(-7 - sw * 0.5, -0.2, -5.4, -1.8); c.quadraticCurveTo(-4.8, 0.2, -3.2, 1.4); c.quadraticCurveTo(-0.6, -1.4, 0.2, -2.8);
        c.quadraticCurveTo(2.6, -8, 3.2, top); c.closePath();
      };
      path(); paint(lg(0, top, -7, 0, P.cloak), null); path(); paint(null, "#e8fbff", 1.7); path(); paint(null, T.ol, 0.6);
      line([[-3, top + 2], [-9.6 - sw * 0.8, -5]], "rgba(235,255,255,.6)", 0.55); line([[-3, top + 3], [-8.6 - sw * 0.7, -0.4]], "rgba(235,255,255,.5)", 0.5);
    } else if (s === 3) {
      // 羽飾披風：三層由長到短的羽毛向後展開
      const rows = [
        { col: ["#d8902a", "#a8601a"], L: [15.5, 15.8, 15, 13], A: [2.78, 2.46, 2.16, 1.86], w: 2.1 },
        { col: ["#ffdc78", "#e8a838"], L: [11.4, 11.8, 11.2, 9.8], A: [2.9, 2.55, 2.22, 1.9], w: 1.9 },
        { col: ["#fffbe8", "#ffe49a"], L: [7.2, 7.6, 7.2], A: [2.75, 2.35, 1.98], w: 1.75 }
      ];
      rows.forEach((r, ri) => {
        r.A.forEach((a, i) => {
          const ang = a + Math.sin(i * 1.7 + ri) * 0.02 + (sw - 0.7) * 0.05;
          const ex = -1.6 + Math.cos(ang) * r.L[i], ey = top + 0.6 + Math.sin(ang) * r.L[i] * 0.96;
          const dx = ex + 1.6, dy = ey - top - 0.6;
          leaf(-1.6, top + 0.6, Math.hypot(dx, dy), r.w, Math.atan2(dy, dx), lg(-1.6, top, ex, ey, [r.col[0], r.col[0], r.col[1]]), ri ? "rgba(150,90,20,.55)" : "rgba(255,230,160,.6)", 0.6);
        });
      });
    } else {
      // 夜空披風：大幅後揚、星點、銀河、金邊
      const path = () => {
        c.beginPath(); c.moveTo(-3.4, top - 0.4); c.quadraticCurveTo(-10 - sw * 0.5, -14, -16.4 - sw * 1.2, -8 + sw * 0.8);
        c.quadraticCurveTo(-12.6 - sw, -8, -11.6 - sw * 0.8, -5.6); c.quadraticCurveTo(-14 - sw, -1.6, -14.8 - sw * 1.1, 2 - sw * 0.2);
        c.quadraticCurveTo(-8 - sw * 0.5, -0.8, -5, 1.4); c.quadraticCurveTo(-2, -0.6, 1.4, 0.4);
        c.quadraticCurveTo(3.4, -6, 3.4, top - 0.4); c.closePath();
      };
      path(); paint(lg(1, top, -12, 1, ["#3c58b0", "#1c1c66", "#43207a"]), null);
      if (!NOFX) {
        c.save(); path(); c.clip();
        c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-8, -3, -2, -12); c.strokeStyle = "rgba(150,230,255,.32)"; c.lineWidth = 2.6; c.stroke();
        for (const [px, py, r] of [[-12.6, -7.4, 1.5], [-9, -3.4, 1.1], [-11.6, -0.4, 1.3], [-6.4, -8.4, 1.0], [-7.2, -1, 0.9], [-4.6, -4.6, 1.4], [-9.6, -9.4, 0.8], [-2.8, -1.6, 0.8]]) { star4(px - sw * 0.5, py, r, 0.3); c.fillStyle = "#f2faff"; c.fill(); }
        c.restore();
      }
      path(); paint(null, "#F3D494", 1.8); path(); paint(null, T.ol, 0.55);
    }
  }

  // 箭袋（1 階起）：斜背在後肩
  function quiver(s, b) {
    if (s === 0) return;
    c.save(); c.translate(-4.6, -11.6 + b); c.rotate(-0.55);
    const F = FX[s];
    for (const [ax, h] of [[-1.3, 9.2], [0.1, 10.4], [1.4, 8.8]]) {
      line([[ax * 0.6, -4], [ax, -h + 1]], T.ol, 1.4); line([[ax * 0.6, -4], [ax, -h + 1]], "#e8d8b0", 0.5);
      if (s === 4) { glow(ax, -h, 3, "rgba(150,240,255,A)", 0.8); star4(ax, -h, 2.1, 0.32); paint(F.fletch, T.ol, 0.45); }
      else { poly([[ax, -h - 1.8], [ax + 1.25, -h + 0.2], [ax + 0.5, -h + 1.8], [ax, -h + 0.6], [ax - 0.5, -h + 1.8], [ax - 1.25, -h + 0.2]]); paint(F.fletch, T.ol, 0.45); }
    }
    const body = [["#a87848", "#7a5030", "#4e321c"], ["#a87848", "#7a5030", "#4e321c"], ["#eef8fa", "#a8c8d0", "#5e8490"], ["#fff0b0", "#e0aa40", "#8a5c18"], ["#6a80d0", "#34428e", "#161c50"]][s];
    rr(-2.1, -5, 4.2, 10.4, 1.5); paint(sg3(0, 2.1, body));
    rr(-2.4, -5.2, 4.8, 1.7, 0.6); paint(s === 4 ? "#F3D494" : s === 3 ? "#fff6cc" : s === 2 ? "#4ac8b0" : "#5a3a20", T.ol, 0.5);
    c.restore();
  }

  // 飄在腦後的長馬尾（疾風感）
  function ponytail(s, b, sw) {
    const P = PAL[s], hy = -17.4 + b, len = [6.8, 8.2, 9.4, 10.2, 10.6][s];
    c.beginPath(); c.moveTo(-1.6, hy - 2.8); c.quadraticCurveTo(-6.4 - sw * 0.3, hy - 4.4, -len - 0.6 - sw, hy + 0.2 + sw * 0.5);
    c.quadraticCurveTo(-len + 0.8 - sw * 0.7, hy + 0.4, -len + 0.4 - sw * 0.9, hy + 3.4 + sw * 0.3);
    c.quadraticCurveTo(-6, hy + 0.6, -2.8, hy + 1.6); c.closePath(); paint(lg(-1, hy - 3, -len, hy + 2, P.hair), T.ol, 0.85);
    c.beginPath(); c.moveTo(-3.8, hy - 2.2); c.quadraticCurveTo(-6.6, hy - 2.2, -len + 0.6 - sw * 0.8, hy + 1.2); c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 0.55; c.stroke();
  }

  function legs(s, pose) {
    const P = PAL[s], wide = pose ? 0.7 : 0;
    for (const k of [-1, 1]) {
      const lx = k * (2.1 + wide);
      limb([[k * 1.7, -6], [lx, -2.2]], P.pants, 2.1);
      c.beginPath(); c.moveTo(lx - 1.5, -3.6); c.lineTo(lx + 1.4, -3.6); c.lineTo(lx + 1.5, -1.2); c.quadraticCurveTo(lx + 3, -0.8, lx + 2.8, 0.7); c.lineTo(lx - 1.5, 0.7); c.closePath(); paint(P.boot);
      if (s >= 1) line([[lx - 1.4, -3], [lx + 1.3, -3]], s === 1 ? "#a87848" : s === 3 ? "#fff0b0" : s === 4 ? "#9affff" : "#e8fbff", 0.8);
    }
  }

  function torso(s, b) {
    const P = PAL[s];
    const path = () => { c.beginPath(); c.moveTo(-3.3, -13.2 + b); c.quadraticCurveTo(0, -14.2 + b, 3.3, -13.2 + b); c.lineTo(3.4, -8.6 + b); c.lineTo(4.6, -4.8 + b * 0.5); c.lineTo(2, -4 + b * 0.5); c.lineTo(0.3, -5.2 + b * 0.5); c.lineTo(-2, -4 + b * 0.5); c.lineTo(-4.5, -4.8 + b * 0.5); c.lineTo(-3.4, -8.6 + b); c.closePath(); };
    path(); paint(sg3(0, 4.4, P.tunic));
    if (s === 0) {
      line([[-1.2, -12.6 + b], [1, -10.4 + b], [-0.9, -10.4 + b], [1.1, -12.6 + b]], "#5a3a20", 0.55);
      rr(1.2, -7.6 + b, 2.6, 2.8, 0.8); paint("#8a5c34", T.ol, 0.5);
    } else if (s === 1) {
      line([[-3, -12.6 + b], [2.8, -8 + b]], "#8a5a2c", 1.5); line([[-3, -12.6 + b], [2.8, -8 + b]], "#c8945a", 0.45);
    } else if (s === 2) {
      // 銀葉胸甲：三片葉鱗
      leaf(0, -13.4 + b, 5.6, 1.55, PI / 2, "#ffffff", "#4ac0a8", 0.5);
      leaf(-0.3, -12.8 + b, 4.4, 1.2, 2.35, "#dff4f4", "#4ac0a8", 0.45); leaf(0.3, -12.8 + b, 4.4, 1.2, 0.8, "#ffffff", "#4ac0a8", 0.45);
      circ(0, -11.4 + b, 0.95); paint("#3ae0c0", T.ol, 0.45);
    } else if (s === 3) {
      // 金色胸甲與麥穗紋
      c.beginPath(); c.moveTo(-3.1, -13 + b); c.quadraticCurveTo(0, -13.8 + b, 3.1, -13 + b); c.lineTo(2.4, -9.8 + b); c.lineTo(0, -8.4 + b); c.lineTo(-2.4, -9.8 + b); c.closePath(); paint(sg3(0, 3.1, ["#fff4c0", "#eab84a", "#a86c1c"]), T.ol, 0.55);
      line([[0, -12.8 + b], [0, -9.4 + b]], "#8a5a14", 0.45);
      for (const k of [0, 1, 2]) { line([[0, -11.8 + b + k * 1.1], [-1.3, -12.8 + b + k * 1.1]], "#8a5a14", 0.45); line([[0, -11.8 + b + k * 1.1], [1.3, -12.8 + b + k * 1.1]], "#8a5a14", 0.45); }
      line([[-4.2, -5.2 + b * 0.5], [-2, -4.4 + b * 0.5], [0.3, -5.6 + b * 0.5], [2, -4.4 + b * 0.5], [4.3, -5.2 + b * 0.5]], "#ffd866", 0.8);
    } else {
      glow(0, -10.6 + b, 3.8, "rgba(140,240,255,A)", 0.5);
      line([[-2.4, -12.4 + b], [0, -10.6 + b], [2.6, -12 + b]], "#c8ffff", 0.5); line([[0, -10.6 + b], [1.4, -8.4 + b]], "#c8ffff", 0.5);
      star4(0, -10.6 + b, 2.1, 0.32); paint("#ffffff", T.ol, 0.4);
      line([[-4.2, -5.2 + b * 0.5], [-2, -4.4 + b * 0.5], [0.3, -5.6 + b * 0.5], [2, -4.4 + b * 0.5], [4.3, -5.2 + b * 0.5]], "#F3D494", 0.85);
    }
    rr(-3.8, -8.4 + b, 7.6, 1.6, 0.6); paint(P.belt, T.ol, 0.5);
    rr(-0.8, -8.6 + b, 1.6, 2, 0.4); paint(P.buckle, T.ol, 0.4);
  }

  function shoulders(s, b) {
    if (s === 0) return;
    const y = -12.2 + b;
    if (s === 1) {
      leaf(-1.6, y - 0.8, 5.6, 1.8, 2.8, "#8ee05a", "#2f7a30");
      leaf(-1.8, y - 0.2, 4.6, 1.5, 2.2, "#5ab83e", "#d8ffb0");
      leaf(2.2, y - 0.8, 3.8, 1.35, 0.35, "#a8f070", "#2f7a30");
    } else if (s === 2) {
      leaf(-1.6, y - 1, 6.4, 1.8, 3.35, "#ffffff", "#3ac0a8");
      leaf(-1.8, y - 0.4, 5.6, 1.6, 2.65, "#c8eef0", "#3ac0a8");
      leaf(2.2, y - 0.8, 4.2, 1.45, 0.15, "#ffffff", "#3ac0a8");
    } else if (s === 3) {
      leaf(-1.4, y - 0.6, 5.8, 1.8, 3.5, "#fff2b8", "#a8701c");
      leaf(-1.8, y, 4.8, 1.5, 2.85, "#ffcc50", "#8a5a14");
      leaf(2.2, y - 0.6, 4.2, 1.4, -0.05, "#ffe488", "#a8701c");
    } else {
      for (const [x0, ang, L, col] of [[-2, 3.45, 6.4, "#9affff"], [-2.2, 2.9, 5, "#6aa8f0"], [2.4, -0.2, 4.4, "#c8ffff"]]) leaf(x0, y - 0.4, L, 1.2, ang, col, "#ffffff");
      circ(-2.6, y - 0.2, 1.1); paint("#F3D494", T.ol, 0.45);
    }
  }

  function face(s, b) {
    const hy = -17.2 + b, skin = T.skin || "#f0c8a0";
    // 尖耳（後側長、前側短）
    poly([[-2.8, hy - 0.8], [-7, hy - 2.9], [-3.2, hy + 1.6]]); paint(skin, T.ol, 0.8);
    circ(0.2, hy + 0.1, 4.1); paint(skin);
    for (const x of [-0.5, 2.5]) { ell(x, hy + 0.5, 0.58, 0.85); paint(T.pupil, null); circ(x + 0.2, hy + 0.15, 0.22); paint("#ffffff", null); }
    line([[-1.5, hy - 0.8], [0.3, hy - 0.45]], "#7a4a30", 0.42); line([[1.9, hy - 0.45], [3.5, hy - 0.85]], "#7a4a30", 0.42);
    c.beginPath(); c.moveTo(0.5, hy + 2.3); c.quadraticCurveTo(1.2, hy + 2.75, 2, hy + 2.2); c.strokeStyle = "#9a4a3a"; c.lineWidth = 0.45; c.stroke();
  }
  function bangs(s, b) {
    const P = PAL[s], hy = -17.2 + b;
    c.beginPath(); c.moveTo(-4.3, hy + 0.8); c.quadraticCurveTo(-5, hy - 4.9, 0.2, hy - 4.9); c.quadraticCurveTo(4.8, hy - 4.8, 4.6, hy - 0.8);
    c.quadraticCurveTo(3, hy - 1.4, 2.2, hy - 2.6); c.quadraticCurveTo(0.6, hy - 0.9, -1.8, hy - 1.4); c.quadraticCurveTo(-3.2, hy - 0.4, -3.2, hy + 2.6); c.closePath();
    paint(lg(0, hy - 5, 0, hy + 1, P.hair), T.ol, 0.75);
  }

  function headgear(s, b, sw) {
    const hy = -17.2 + b;
    if (s === 0) {
      // 綠布尖兜帽（帽尖往後垂）
      c.beginPath(); c.moveTo(-4.5, hy + 1.8); c.quadraticCurveTo(-5.6, hy - 5.6, 0.4, hy - 5.8); c.quadraticCurveTo(5.4, hy - 5.4, 5, hy - 0.8);
      c.quadraticCurveTo(2.2, hy - 3.4, -1.4, hy - 2.2); c.quadraticCurveTo(-3.4, hy - 1, -3, hy + 2.6); c.closePath(); paint(sg3(0, 5, ["#a8c862", "#789640", "#4a6026"]));
      c.beginPath(); c.moveTo(-2, hy - 5.2); c.quadraticCurveTo(-7 - sw * 0.3, hy - 6.6, -8.8 - sw * 0.7, hy - 2 + sw * 0.5); c.quadraticCurveTo(-6.4, hy - 3.4, -4.6, hy - 2.2); c.closePath(); paint("#5f7a32", T.ol, 0.8);
      c.beginPath(); c.moveTo(-3, hy + 2); c.quadraticCurveTo(-3.2, hy - 1.4, -1.2, hy - 2.3); c.quadraticCurveTo(2.2, hy - 3.5, 4.8, hy - 1); c.strokeStyle = "#d0e890"; c.lineWidth = 0.55; c.stroke();
    } else if (s === 1) {
      bangs(s, b);
      // 寬簷獵帽＋大橘羽
      c.beginPath(); c.moveTo(-1, hy - 5.8); c.quadraticCurveTo(-6.5, hy - 11.6 - sw * 0.4, -10.4 - sw, hy - 7.4 + sw * 0.6); c.quadraticCurveTo(-6.4, hy - 8.4, -2, hy - 4.2); c.closePath(); paint(lg(0, hy - 10, -10, hy - 7, ["#ffb44a", "#e05a24"]), T.ol, 0.7);
      line([[-2.2, hy - 5.6], [-8.4 - sw * 0.8, hy - 8.6]], "rgba(255,240,200,.7)", 0.4);
      c.beginPath(); c.moveTo(-4, hy - 3); c.quadraticCurveTo(-3.4, hy - 7.8, 1, hy - 7.6); c.quadraticCurveTo(4.4, hy - 7, 4.4, hy - 3.4); c.closePath(); paint(sg3(0.2, 4.4, ["#58c878", "#2c8a50", "#165432"]));
      c.beginPath(); c.moveTo(-6.2, hy - 2); c.quadraticCurveTo(-1, hy - 5.4, 7.6, hy - 2.6); c.quadraticCurveTo(3, hy - 1.8, 0, hy - 2.4); c.quadraticCurveTo(-3, hy - 2.2, -6.2, hy - 2); c.closePath(); paint("#237444", T.ol, 0.75);
      line([[-3.8, hy - 3.8], [4.2, hy - 4]], "#a87038", 0.8);
    } else if (s === 2) {
      bangs(s, b);
      // 銀葉額冠
      leaf(-0.2, hy - 3.2, 5.4, 1.35, -2.75, "#dff4f6", "#3ac0a8"); leaf(-0.1, hy - 3.4, 5.8, 1.4, -2.2, "#ffffff", "#3ac0a8");
      leaf(0.8, hy - 3.6, 5.2, 1.35, -1.45, "#ffffff", "#3ac0a8"); leaf(2, hy - 3.3, 3.8, 1.1, -0.75, "#e8fbff", "#3ac0a8");
      c.beginPath(); c.moveTo(-3.8, hy - 2.4); c.quadraticCurveTo(0.6, hy - 4.4, 4.5, hy - 2.2); c.strokeStyle = T.ol; c.lineWidth = 1.8; c.stroke(); c.strokeStyle = "#eef8fa"; c.lineWidth = 0.9; c.stroke();
      circ(1, hy - 3.5, 1.05); paint("#3ae0c0", T.ol, 0.45); glow(1, hy - 3.5, 3, "rgba(120,255,220,A)", 0.7);
    } else if (s === 3) {
      bangs(s, b);
      // 兩支高翎＋麥穗金冠
      for (const [ang, L, w, c0, c1] of [[-2.55, 9.4, 1.55, "#ffd860", "#c07a14"], [-1.98, 10.4, 1.65, "#fff6d0", "#eab040"]]) {
        const a = ang - sw * 0.04; leaf(-1, hy - 3.2, L, w, a, lg(-1, hy - 3, -1 + Math.cos(a) * L, hy - 3 + Math.sin(a) * L, [c1, c0]), "rgba(140,80,10,.65)", 0.65);
      }
      c.beginPath(); c.moveTo(-4, hy - 2.4); c.lineTo(-2.6, hy - 5); c.lineTo(-1, hy - 3.8); c.lineTo(1.2, hy - 6.4); c.lineTo(2.8, hy - 3.7); c.lineTo(4.2, hy - 4.7); c.lineTo(4.5, hy - 2.1); c.quadraticCurveTo(0.4, hy - 4, -4, hy - 2.4); c.closePath(); paint(lg(0, hy - 6, 0, hy - 2, ["#fff6c0", "#e8ac38"]), T.ol, 0.6);
      circ(1.2, hy - 3.9, 0.85); paint("#3ac86a", T.ol, 0.4);
    } else {
      // 星紋夜空兜帽
      c.beginPath(); c.moveTo(-4.4, hy + 2.4); c.quadraticCurveTo(-6.8, hy - 3, -3.4, hy - 6); c.quadraticCurveTo(-0.6, hy - 8.8, 2.2, hy - 7.2); c.quadraticCurveTo(5.8, hy - 5, 5.1, hy - 0.2);
      c.quadraticCurveTo(2.6, hy - 3.6, -0.8, hy - 2.8); c.quadraticCurveTo(-3.6, hy - 1.6, -2.6, hy + 3.2); c.closePath(); paint(sg3(0, 5.6, ["#6c88e0", "#2c3a8a", "#151848"]));
      c.beginPath(); c.moveTo(-2.6, hy + 2.8); c.quadraticCurveTo(-3.6, hy - 1.7, -0.8, hy - 2.9); c.quadraticCurveTo(2.6, hy - 3.7, 5, hy - 0.5); c.strokeStyle = "#F3D494"; c.lineWidth = 0.85; c.stroke();
      c.beginPath(); c.moveTo(-3.2, hy - 5.4); c.quadraticCurveTo(-8 - sw * 0.4, hy - 7.4, -9.6 - sw * 0.8, hy - 3.2 + sw * 0.5); c.quadraticCurveTo(-7, hy - 4.4, -5, hy - 2.4); c.closePath(); paint("#232c72", T.ol, 0.75);
      // 額前流星飾＋上方弦月星
      star4(1.4, hy - 4.7, 1.9, 0.3); paint("#eaffff", T.ol, 0.4);
      glow(0.4, hy - 11.4, 5.4, "rgba(170,240,255,A)", 0.75);
      c.beginPath(); c.arc(0.4, hy - 11, 3, 0.15 * PI, 0.85 * PI); c.quadraticCurveTo(0.4, hy - 9.4, 0.4 + Math.cos(0.15 * PI) * 3, hy - 11 + Math.sin(0.15 * PI) * 3); c.closePath(); paint("#ffe9a8", T.ol, 0.55);
      star4(0.4, hy - 12.2, 2.4, 0.3); paint("#ffffff", T.ol, 0.45);
    }
  }

  // 弓：握把在 (0,0)、朝右；pull＝弓弦被拉到的 x（null＝直弦）
  function bow(s, gx, gy, ang, pull, buzz) {
    const H = PAL[s].H, D = [3, 3.8, 4.2, 4.2, 4.4][s], F = FX[s];
    c.save(); c.translate(gx, gy); c.rotate(ang);
    const curve = () => { c.beginPath(); c.moveTo(-D, -H); c.quadraticCurveTo(-D * 0.25, -H * 0.82, 0.2, -H * 0.38); c.quadraticCurveTo(1, 0, 0.2, H * 0.38); c.quadraticCurveTo(-D * 0.25, H * 0.82, -D, H); };
    // 弓弦
    const sx = pull == null ? -D : pull;
    if (s === 4 && !NOFX) { c.save(); c.globalCompositeOperation = "lighter"; line([[-D, -H], [sx, 0], [-D, H]], "rgba(110,240,255,.5)", 2.4); c.restore(); }
    line([[-D, -H], [sx, 0], [-D, H]], T.ol, 1.15); line([[-D, -H], [sx, 0], [-D, H]], F.string, s === 4 ? 0.75 : 0.5);
    if (buzz && !NOFX) { line([[-D, -H], [-D - 1.5, 0], [-D, H]], "rgba(255,255,255,.45)", 0.35); line([[-D, -H], [-D + 1.5, 0], [-D, H]], "rgba(255,255,255,.45)", 0.35); }
    if (s === 0) {
      curve(); c.strokeStyle = T.ol; c.lineWidth = 3; c.stroke(); c.strokeStyle = "#a8804e"; c.lineWidth = 1.4; c.stroke();
    } else if (s === 1) {
      curve(); c.strokeStyle = T.ol; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = "#c08a50"; c.lineWidth = 1.7; c.stroke();
      for (const k of [-1, 1]) leaf(-D, k * H, 3.4, 1.05, k * 0.55 + (k < 0 ? -0.35 : 0.35), "#8ee05a", "#2f7a30", 0.5);
    } else if (s === 2) {
      // 月牙弓：寬弧面
      glow(-0.6, 0, H * 0.8, "rgba(150,255,235,A)", 0.3);
      c.beginPath(); c.moveTo(-D - 0.6, -H - 1); c.bezierCurveTo(1.4, -H * 0.9, 3.6, -H * 0.35, 3.4, 0); c.bezierCurveTo(3.6, H * 0.35, 1.4, H * 0.9, -D - 0.6, H + 1);
      c.bezierCurveTo(-0.8, H * 0.66, 0.2, H * 0.3, 0.1, 0); c.bezierCurveTo(0.2, -H * 0.3, -0.8, -H * 0.66, -D - 0.6, -H - 1); c.closePath(); paint(lg(-D, 0, 3.4, 0, ["#7ac8c8", "#e8ffff", "#ffffff"]), T.ol, 0.75);
      c.beginPath(); c.moveTo(-1.6, -H * 0.72); c.quadraticCurveTo(1.9, -H * 0.2, 1.8, 0); c.quadraticCurveTo(1.9, H * 0.2, -1.6, H * 0.72); c.strokeStyle = "#3ac8ae"; c.lineWidth = 0.55; c.stroke();
    } else if (s === 3) {
      // 金雕長弓：弓梢是展開的鷹翼
      for (const k of [-1, 1]) for (const [da, L] of [[0.1, 5.6], [0.55, 4.6], [1.0, 3.4]]) leaf(-D + 0.4, k * (H - 0.8), L, 0.95, k * (0.15 + da), "#ffe27a", "#a86a10", 0.45);
      curve(); c.strokeStyle = T.ol; c.lineWidth = 4; c.stroke(); c.strokeStyle = "#e8a830"; c.lineWidth = 2.3; c.stroke(); curve(); c.strokeStyle = "#fff4b8"; c.lineWidth = 0.7; c.stroke();
      // 鷹首握把
      circ(0.9, -2.6, 1.4); paint("#ffe488", T.ol, 0.5); poly([[1.8, -3.4], [4, -2.2], [1.9, -1.7]]); paint("#e87c24", T.ol, 0.45); circ(1.1, -2.9, 0.35); paint(T.pupil, null);
    } else {
      glow(-0.6, 0, H * 0.9, "rgba(130,230,255,A)", 0.32);
      curve(); c.strokeStyle = T.ol; c.lineWidth = 4.2; c.stroke(); c.strokeStyle = "#4c6ad8"; c.lineWidth = 2.5; c.stroke(); curve(); c.strokeStyle = "#d8ffff"; c.lineWidth = 0.75; c.stroke();
      for (const k of [-1, 1]) {
        leaf(-D, k * H, 4.2, 0.9, k < 0 ? -0.5 : 0.5, "#9affff", null, 0.45);
        glow(-D, k * H, 3.6, "rgba(255,230,150,A)", 0.7); star4(-D, k * H, 2.3, 0.3); paint("#ffe9a8", T.ol, 0.45);
      }
    }
    // 握把
    rr(-0.5, -1.7, 1.7, 3.4, 0.6); paint(s === 4 ? "#F3D494" : s === 3 ? "#8a5a14" : s === 2 ? "#2c7c74" : "#6a4424", T.ol, 0.45);
    // 搭在弦上的箭
    if (pull != null) {
      const tip = pull + [10, 12.4, 12.6, 13, 13][s];
      line([[pull, 0], [tip, 0]], T.ol, 1.9); line([[pull, 0], [tip, 0]], s === 4 ? "#d8ffff" : s === 3 ? "#ffe488" : "#e8d8b0", 0.8);
      if (s === 4) { glow(tip + 1, 0, 4.6, "rgba(150,245,255,A)", 0.95); star4(tip + 0.8, 0, 3, 0.3); paint("#ffffff", T.ol, 0.4); }
      else { poly([[tip + 2.6, 0], [tip - 0.6, -1.6], [tip, 0], [tip - 0.6, 1.6]]); paint(s === 3 ? "#fff6cc" : s === 2 ? "#c8fff2" : "#e8eef2", T.ol, 0.45); if (s >= 2) glow(tip + 1, 0, 3.4, "rgba(" + F.arrow + ",A)", 0.85); }
      poly([[pull + 0.4, 0], [pull - 1.2, -1.6], [pull + 2, -0.4], [pull + 2, 0.4], [pull - 1.2, 1.6]]); paint(F.fletch, T.ol, 0.4);
    }
    c.restore();
  }

  function arm(s, sx, sy, ex, ey, hx, hy, bracer) {
    const P = PAL[s];
    limb([[sx, sy], [ex, ey], [hx, hy]], P.tunic[1], 1.8);
    if (bracer) {
      const ax = ex + (hx - ex) * 0.18, ay = ey + (hy - ey) * 0.18, bx = ex + (hx - ex) * 0.76, by = ey + (hy - ey) * 0.76;
      limb([[ax, ay], [bx, by]], ["#a86c38", "#8a5a30", "#e8f8fa", "#ffd860", "#8ae8ff"][s], 2.3);
      line([[ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5 - 1.1], [ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5 + 1.1]], s === 4 ? "#F3D494" : "rgba(60,30,10,.65)", 0.45);
    }
    circ(hx, hy, 1.35); paint(T.skin || "#f0c8a0", T.ol, 0.65);
  }

  // 本體（離屏快取的內容）。pose：0 閒置、1 剛放箭、2 取箭、3 再拉弓、4 施放絕招（朝天拉滿）
  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    const P = PAL[s];
    c.save(); c.scale(P.scale, P.scale);
    groundAura(s);
    allyRing(s, sel); shadow(0, 1, 6.6 + s * 0.5, 2.5);
    const b = BREATH[fr], sw = SWAY[fr] + (pose === 1 ? 1.4 : pose === 2 ? 0.8 : pose === 4 ? 0.9 : 0);
    cloak(s, b, sw);
    quiver(s, b);
    ponytail(s, b, sw);
    // 弓與兩手的位置
    let gx = s === 4 ? 8.8 : 7.9, gy = -9.2 + b * 0.8, ang = 0.1, pull = null, rear = [-4.6, -9, -4.2, -6];
    if (pose === 1) { gx = 8.8; gy = -11.8 + b; ang = 0; rear = [-5.4, -10, -4.6, -13]; }
    else if (pose === 2) { gx = 8.4; gy = -11.4 + b; ang = 0.04; rear = [-6.4, -12.4, -5.2, -17.4]; }
    else if (pose === 3) { gx = 8.8; gy = -11.8 + b; ang = 0; pull = -8.2; rear = [-5.6, -9.6, 0.6, -11.8 + b]; }
    else if (pose === 4) { gx = 10.2; gy = -18.4 + b; ang = -0.9; pull = -9.2; rear = [-4.6, -9.8, 3.4, -10.4 + b]; }
    // 後手：閒置／放箭時在身體後面；拉弓時蓋在身體前面
    const rearFront = pose === 3 || pose === 4;
    if (!rearFront) arm(s, -2.4, -11.6 + b, rear[0], rear[1] + b * 0.5, rear[2], rear[3] + b * 0.5, false);
    legs(s, pose);
    torso(s, b);
    if (pose === 4) bow(s, gx, gy, ang, pull, false);   // 朝天拉弓：弓在頭的後面，臉不被擋住
    face(s, b);
    headgear(s, b, sw);
    shoulders(s, b);
    if (pose !== 4) bow(s, gx, gy, ang, pull, pose === 1);
    // 前手握弓（皮護腕在這隻手上）
    arm(s, 2.4, -11.6 + b, pose === 0 ? 4.4 : 5, pose === 0 ? -8.4 + b : pose === 4 ? -13.4 + b : -10.8 + b, gx + 0.2, gy + 0.2, true);
    if (rearFront) arm(s, -2.4, -11.4 + b, rear[0], rear[1] + b * 0.5, rear[2], rear[3], false);
    c.restore();
  }

  // ═════ 離屏快取
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 5e6;
  const BOX = { w: 60, h: 56, ox: 29, oy: 45 };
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
  ART.elfCacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearElfCache = () => { cache.clear(); cachePx = 0; PS.clear(); };

  // ═════ 即時粒子（小貼圖快取）
  const PS = new Map(), PR = 5;
  function pSprite(type, rgb, q) {
    const k = type + "|" + rgb + "@" + q; let e = PS.get(k);
    if (e) return e;
    const W = Math.ceil(PR * 2 * q), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), pc = c; g.setTransform(q, 0, 0, q, PR * q, PR * q); g.lineJoin = "round"; g.lineCap = "round"; c = g;
    try {
      if (type === "leaf") { leaf(-3, 0, 6, 1.7, 0, "rgb(" + rgb + ")", "rgba(255,255,255,.85)", 0.6); }
      else {
        circ(0, 0, PR); c.fillStyle = rg(0, 0, 0, PR, ["rgba(" + rgb + ",.7)", "rgba(" + rgb + ",0)"]); c.fill();
        star4(0, 0, 3, 0.28); c.fillStyle = "rgba(255,255,255,.95)"; c.fill();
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
  // front＝false 畫在身體後面、true 畫在前面
  function particles(ctx, s, x, y, t, alpha, front, q) {
    if (s < 2) return;
    const k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    if (s === 2) {
      // 腳下葉旋
      const a1 = pSprite("leaf", "130,245,190", q), a2 = pSprite("leaf", "235,255,250", q);
      for (let i = 0; i < 6; i++) {
        const ang = t * 2.4 + i * PI2 / 6, sn = Math.sin(ang); if ((sn > 0) !== front) continue;
        const lift = (1 - Math.cos(ang * 0.5 + i)) * 1.2;
        pDraw(ctx, i % 2 ? a2 : a1, x + Math.cos(ang) * 12.6 * k, y + 1 + sn * 4.6 * k - lift, 0.72, A * (front ? 1 : 0.75), ang + PI / 2);
      }
    } else if (s === 3) {
      if (!front) return;
      const sp = pSprite("spark", FX[3].trail, q);
      for (let i = 0; i < 6; i++) { const ph = (t * (0.42 + 0.05 * i) + i * 0.31) % 1; pDraw(ctx, sp, x + Math.sin(i * 2.4 + t * 1.2) * (9 + i % 3 * 3) * k, y + 1 - ph * 28 * k, 0.55 + (i % 3) * 0.12, A * Math.sin(ph * PI), 0); }
    } else {
      const sp = pSprite("spark", FX[4].trail, q), gd = pSprite("spark", "255,215,120", q);
      for (let i = 0; i < 5; i++) {
        const ang = t * 1.5 + i * PI2 / 5, sn = Math.sin(ang); if ((sn > 0) !== front) continue;
        pDraw(ctx, i % 2 ? gd : sp, x + Math.cos(ang) * 14.5 * k, y - 11 * k + sn * 5 * k, 0.72, A * (0.65 + 0.35 * sn), 0);
        pDraw(ctx, sp, x + Math.cos(ang - 0.34) * 14.5 * k, y - 11 * k + Math.sin(ang - 0.34) * 5 * k, 0.38, A * 0.6, 0);
      }
      if (front) for (let i = 0; i < 3; i++) { const ph = (t * 0.55 + i * 0.33) % 1; pDraw(ctx, sp, x + (-12 + i * 9 + Math.sin(i * 5) * 3) * k, y - 30 * k + ph * 30 * k, 0.42, A * Math.sin(ph * PI), 0); }
    }
  }
  function attackFx(ctx, s, x, y, mir, a) {
    if (a <= 0.45) return;   // 只有剛放箭的瞬間
    const F = FX[s], k = PAL[s].scale, al = Math.min(1, (a - 0.45) * 2.2), p = 1 - a;
    ctx.save(); ctx.translate(x, y); if (mir) ctx.scale(-1, 1); ctx.scale(k, k);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const px = 12, py = -12;
    const R = 5 + s * 0.8 + p * 6, gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, "rgba(255,255,255," + (0.85 * al) + ")"); gr.addColorStop(0.35, "rgba(" + F.arrow + "," + (0.6 * al) + ")"); gr.addColorStop(1, "rgba(" + F.arrow + ",0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.fill();
    // 箭出手的光痕＋風線
    for (const [dy, len, w, o] of [[0, 15 + s * 1.6, 1.5, 0], [-3.4, 8 + s, 0.8, 2], [3.2, 7 + s, 0.8, 3.5]]) {
      const x0 = px + o + p * 14, g2 = ctx.createLinearGradient(x0, 0, x0 + len, 0);
      g2.addColorStop(0, "rgba(" + F.arrow + ",0)"); g2.addColorStop(1, "rgba(255,255,255," + al + ")");
      ctx.strokeStyle = g2; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, py + dy); ctx.lineTo(x0 + len, py + dy); ctx.stroke();
    }
    ctx.restore();
  }
  function castFx(ctx, s, x, y, mir, t, alpha, q) {
    const F = FX[s], k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.4 + i * 0.5) % 1, R = 7 + ph * 13;
      ctx.beginPath(); ctx.ellipse(x, y + 1, R * k, R * 0.38 * k, 0, 0, PI2); ctx.strokeStyle = "rgba(" + F.arrow + "," + (0.9 * (1 - ph) * A) + ")"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
    const sp = pSprite("spark", F.trail, q), tx = x + (mir ? -1 : 1) * 15 * k, ty = y - 29 * k;
    pDraw(ctx, sp, tx, ty, 1.1 + 0.25 * Math.sin(t * 14), A, t * 2);
    for (let i = 0; i < 4; i++) { const ph = (t * 1.1 + i * 0.25) % 1; pDraw(ctx, sp, x + (i - 1.5) * 6 * k, y - ph * 30 * k, 0.5, A * Math.sin(ph * PI), 0); }
  }

  function stageOf(o) {
    if (o.stage != null) return clampS(o.stage);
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
    const s = stageOf(o), t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "ar|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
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
  ART.elfTop = stage => [-21, -25, -26, -31, -34][clampS(stage)];

  ART.elfIcon = function (canvas, stage, pose) {
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, s = clampS(stage);
    const bx = -23, by = -41, bw = 46, bh = 51, sc = Math.min(W / bw, H / bh), p = pose === "attack" ? 3 : pose === "cast" ? 4 : 0;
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
  ART.ELF_ART_VERSION = "929-archer-1";
})(typeof window !== "undefined" ? window : globalThis);
