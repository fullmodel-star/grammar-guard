/* 929 文法片語守衛戰：冰雪法師（程式代號 mage）5 階進化外觀（DESIGN_主角選擇_2026-11-23 1.5、DESIGN_主角四人_2026-11-29）
   全部 canvas 自繪向量（不用 emoji／圖檔／字型），沿用 art-sprites.js 的星夜奇幻主題（ART.theme：描邊色 T.ol、線寬 T.olw、右側受光）。
   角色為本遊戲原創。畫法與效能做法照 art/knight-art.js。

   ── 五個階段（ART.MAGE_STAGES）
     0 見習學徒  Lv 1–4   淺藍布袍、毛線帽（白毛球）、木杖
     1 霜語法師  Lv 5–9   雪絨斗篷（白絨領）、絨邊兜帽、冰晶杖頭
     2 銀霜術士  Lv 10–14 銀紋法袍、銀額冠、身旁三顆浮冰晶、銀叉冰杖
     3 金雪賢者  Lv 15–19 金邊白袍、雪花冠、立領披風、腳下冰晶法陣
     4 星光傳說  Lv 20    星夜長袍、極光披風、冰冠＋背後大雪花、雪花星座環繞

   ── 介面（座標＝遊戲邏輯座標 300×400，呼叫前 ctx 已設好縮放；錨點與 ART.hero／ART.drawKnight 相同：腳底畫在 y+5）
     ART.mageStage(lv)            → 0~4（1–4／5–9／10–14／15–19／20 級；與騎士相同）
     ART.MAGE_STAGES[i]           → { id, name, minLv, desc }
     ART.drawMage(ctx, x, y, o)   o＝{
         stage（0~4，或給 lv 自動換算；都沒給＝1）, t（秒，動畫用）,
         anim："idle"｜"attack"｜"cast"（可省略：attack>0 就是揮杖、cast 為真值就是施放絕招）,
         attack（1＝剛出手→0，跟 ART.hero 的 st.attack 一樣；anim:"attack" 沒給時預設 0.8）,
         cast（true 或 0~1＝施放絕招中：雙手高舉）,
         flash（0~1 受傷閃白）, facing 或 dir（±1，-1＝朝左；1＝朝右施法）, alpha, noFx（不畫施法特效與環繞雪花；第 2 階三顆浮冰晶是外觀的一部分，仍會畫）, sel（被選中：腳下光圈加亮）}
     ART.mageTop(stage)           → 頭頂相對 y 的位移（畫血條用，負值）
     ART.mageIcon(canvas, stage[, pose]) → 畫到小 canvas（選角／技能樹／外觀預覽用），pose＝"idle"｜"attack"｜"cast"
     ART.MAGE_FX[stage]           → { bolt（冰彈 rgb）, trail（粒子 rgb）, core（亮心色） }，給投射物／絕招演出取色
     ART.mageCacheInfo()、ART.clearMageCache()、ART.MAGE_ART_VERSION

   ── 整合方式（給整合負責人；本檔「不會」自己覆蓋 ART.hero）
     1. index.html 在 art/art-sprites.js 之後載入 art/mage-art.js；build.mjs 白名單加 art/mage-art.js（hero-art-sheet.html 與 _preview/ 不上線）。
     2. draw() 英雄段：主角是 mage 時改呼叫
          ART.drawMage(ctx, o.x, o.y, Object.assign(hst, { t, stage }))   // hst 現有欄位 dir／flash／attack／sel 直接可用；施放絕招時補 cast:true
        血條高度用 ART.mageTop(stage)；蓋塔面板／選角圖示用 ART.mageIcon(canvas, stage)。
     3. 夥伴版法師要不要沿用 ART.hero(ctx,"mage",…) 舊圖（白鬍子老法師）由整合者決定。

   ── 效能
     本體依「階段｜呼吸幀(4)｜姿勢(閒置／揮杖3段／施放)｜選取｜解析度」畫到離屏 canvas，同一階同一幀只畫一次（浮冰晶與冰晶法陣烘在本體裡）；
     閃白用不含光暈的剪影上色版本（也快取）；環繞雪花與落雪用快取小貼圖即時貼（每幀 ≤ 12 個）。快取上限 5e6 像素、最近最少使用淘汰。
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
  // 團狀聯集（白絨毛）：先描粗邊再填色
  function fluff(pts, fill) { c.strokeStyle = T.ol; c.lineWidth = T.olw * 1.7; for (const p of pts) { circ(p[0], p[1], p[2]); c.stroke(); } c.fillStyle = fill; for (const p of pts) { circ(p[0], p[1], p[2]); c.fill(); } }
  // 六角雪花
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
  // 菱柱冰晶（中心 x,y）
  function shard(x, y, w, h, ang, cols) {
    c.save(); c.translate(x, y); c.rotate(ang || 0);
    const pts = [[0, -h / 2], [w / 2, -h * 0.2], [w / 2, h * 0.22], [0, h / 2], [-w / 2, h * 0.22], [-w / 2, -h * 0.2]];
    poly(pts); paint(cols[1], null);
    poly([[0, -h / 2], [w / 2, -h * 0.2], [w / 2, h * 0.22], [0, h / 2]]); paint(cols[0], null);
    line([[-w * 0.22, -h * 0.18], [-w * 0.22, h * 0.14]], "rgba(255,255,255,.9)", 0.5);
    poly(pts); paint(null, T.ol, 0.75);
    c.restore();
  }

  // ═════ 階段資料
  const STAGES = [
    { id: "apprentice", name: "見習學徒", minLv: 1, desc: "淺藍布袍、毛線帽、木杖" },
    { id: "frost", name: "霜語法師", minLv: 5, desc: "雪絨斗篷、冰晶杖頭" },
    { id: "silverfrost", name: "銀霜術士", minLv: 10, desc: "銀紋法袍、三顆浮冰晶" },
    { id: "goldsnow", name: "金雪賢者", minLv: 15, desc: "金邊白袍、雪花冠、冰晶法陣" },
    { id: "star", name: "星光傳說", minLv: 20, desc: "星夜長袍、極光披風、雪花星座" }
  ];
  ART.MAGE_STAGES = STAGES;
  const stageFromLv = lv => { lv = +lv || 1; return lv >= 20 ? 4 : lv >= 15 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0; };
  ART.mageStage = stageFromLv;
  const clampS = s => Math.max(0, Math.min(4, s | 0));

  const PAL = [
    { scale: 0.97, robe: ["#d4f2ff", "#94caee", "#5890c4"], W: 6.4, hair: ["#fff8ee", "#d8c4b0"], boot: "#6a4a30" },
    { scale: 1.02, robe: ["#8ad4ff", "#3a80d0", "#1e468a"], W: 7.0, hair: ["#f4faff", "#b4c8e4"], boot: "#33466e" },
    { scale: 1.07, robe: ["#c4d4ff", "#6c80cc", "#34428a"], W: 7.2, hair: ["#ffffff", "#bcd0ee"], boot: "#8a9ac4" },
    { scale: 1.12, robe: ["#ffffff", "#f0f4fc", "#b4c2e0"], W: 7.8, hair: ["#fff2c8", "#dcb870"], boot: "#b4842c" },
    { scale: 1.16, robe: ["#6c6cea", "#322c92", "#18104c"], W: 8.2, hair: ["#e4fcff", "#8cc8f0"], boot: "#2a2470" }
  ];
  const FX = [
    { bolt: "190,232,255", trail: "200,235,255", core: "#e8f8ff" },
    { bolt: "140,214,255", trail: "175,228,255", core: "#d0f0ff" },
    { bolt: "170,205,255", trail: "205,230,255", core: "#ffffff" },
    { bolt: "255,226,140", trail: "215,242,255", core: "#fff4c8" },
    { bolt: "140,255,230", trail: "190,225,255", core: "#e8ffff" }
  ];
  ART.MAGE_FX = FX;
  const BREATH = [0, -0.35, -0.7, -0.35], SWAY = [0, 0.7, 1.4, 0.6];
  const ICE = ["#effdff", "#6cc4ee"];

  // ═════ 部件（本地座標：腳底 y＝0，朝右）
  function allyRing(s, sel) {
    if (NOFX) return;
    ell(0, 1, 11.6 + s * 0.4, 4.5 + s * 0.15); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  function groundAura(s, fr) {
    if (NOFX || s < 2) return;
    const col = s === 2 ? "150,200,255" : s === 3 ? "170,236,255" : "120,255,225", R = [0, 0, 14.5, 17.5, 19][s];
    c.save(); c.globalCompositeOperation = "lighter";
    ell(0, 1, R, R * 0.39); c.fillStyle = rg(0, 1, 2, R, ["rgba(" + col + ",.46)", "rgba(" + col + ",0)"]); c.fill();
    c.restore();
    if (s < 3) return;
    // 冰晶法陣：兩圈＋六道冰紋（每幀轉 15 度，4 幀剛好接回）
    const rot = fr * PI / 12, ink = s === 3 ? "rgba(224,250,255,.95)" : "rgba(170,255,238,.95)", ink2 = s === 3 ? "rgba(255,218,130,.9)" : "rgba(200,170,255,.9)";
    c.save(); c.translate(0, 1); c.scale(1, 0.4);
    circ(0, 0, R - 0.6); c.strokeStyle = ink; c.lineWidth = 1.1; c.stroke();
    circ(0, 0, R - 3.4); c.strokeStyle = ink2; c.lineWidth = 0.9; c.stroke();
    flake(0, 0, R - 3.6, ink, 0.9, rot, false);
    for (let i = 0; i < 6; i++) { const a = rot + PI / 6 + i * PI / 3, px = Math.cos(a) * (R - 2), py = Math.sin(a) * (R - 2); poly([[px, py - 2.4], [px + 1.5, py], [px, py + 2.4], [px - 1.5, py]]); c.fillStyle = ink2; c.fill(); }
    c.restore();
  }

  // 背後的大件（披風、背後雪花）
  function back(s, b, sw) {
    const top = -13 + b;
    if (s === 1) {
      // 雪絨斗篷：藍色披風＋白絨下襬
      c.beginPath(); c.moveTo(-3.4, top); c.quadraticCurveTo(-9.4 - sw * 0.5, -8, -10.6 - sw * 0.9, -0.6); c.lineTo(0, -1); c.quadraticCurveTo(7, -4, 3.6, top); c.closePath(); paint(lg(0, top, -8, 0, ["#4a8ad8", "#1c3c80"]));
      fluff([[-10.4 - sw * 0.9, -0.6, 1.55], [-8.6 - sw * 0.7, 0.1, 1.5], [-6.6 - sw * 0.5, -0.2, 1.4]], "#f4faff");
    } else if (s === 2) {
      // 銀邊短披肩斗篷（尖角下襬）
      const path = () => { c.beginPath(); c.moveTo(-3.4, top); c.quadraticCurveTo(-9 - sw * 0.5, -11, -12.4 - sw, -4.4 + sw * 0.4); c.lineTo(-8.8 - sw * 0.7, -5.4); c.lineTo(-9.6 - sw * 0.8, -0.2); c.lineTo(-5.2, -3); c.lineTo(0, -2); c.quadraticCurveTo(6, -6, 3.6, top); c.closePath(); };
      path(); paint(lg(0, top, -9, -1, ["#5a6cc0", "#222c6c"]), null); path(); paint(null, "#eef4ff", 1.7); path(); paint(null, T.ol, 0.55);
    } else if (s === 3) {
      // 深藍立領大披風、金邊
      const path = () => {
        c.beginPath(); c.moveTo(-3, top); c.lineTo(-7.6, -21 + b); c.quadraticCurveTo(-7.8, -15, -10.6 - sw * 0.6, -9); c.quadraticCurveTo(-13.4 - sw, -3.6, -13.6 - sw * 1.1, 0.8);
        c.quadraticCurveTo(-7, -1.6, 0, 0); c.quadraticCurveTo(7, -1.4, 11.2 - sw * 0.2, -0.2); c.quadraticCurveTo(10, -9, 7.2, -14); c.lineTo(7.4, -20 + b); c.lineTo(3.2, top); c.closePath();
      };
      path(); paint(lg(0, -21, 0, 1, ["#5e90f0", "#2a50ac", "#142864"]), null); path(); paint(null, "#ffd870", 2); path(); paint(null, T.ol, 0.55);
      flake(-9.4 - sw * 0.5, -5, 1.9, "#eaf8ff", 0.45, 0, false); flake(-6.6, -13.5, 1.4, "#eaf8ff", 0.4, 0, false);
    } else if (s === 4) {
      // 背後大雪花光輪
      glow(0.2, -19 + b, 13.5, "rgba(140,230,255,A)", 0.4);
      flake(0.2, -19.4 + b, 12.4, "#bff6ff", 0.9, PI / 6);
      circ(0.2, -19.4 + b, 7.6); c.strokeStyle = "rgba(255,230,160,.95)"; c.lineWidth = 0.8; c.stroke();
      // 極光披風：波浪狀長帶
      const path = () => {
        c.beginPath(); c.moveTo(-3.2, top - 0.4); c.bezierCurveTo(-10 - sw * 0.3, -17, -12 - sw * 0.6, -7, -17.4 - sw * 1.1, -8.6 + sw);
        c.bezierCurveTo(-14.6 - sw, -4.4, -17 - sw * 1.1, -1, -15.6 - sw, 2 - sw * 0.2);
        c.bezierCurveTo(-11 - sw * 0.6, -2.4, -8 - sw * 0.4, 2.8, -3.4, 0.6); c.quadraticCurveTo(2, -0.6, 6.4, 0.6);
        c.bezierCurveTo(9, -0.6, 10.6 - sw * 0.3, 0.8, 12.2 - sw * 0.4, -1.4); c.bezierCurveTo(8, -5, 7, -10, 3.4, top - 0.4); c.closePath();
      };
      path(); paint(lg(-16, 1, 6, -12, ["#c486ff", "#4aa8f4", "#4af0c0", "#6ad8f8", "#7a6cf0"]), null);
      if (!NOFX) {
        c.save(); path(); c.clip(); c.globalCompositeOperation = "lighter";
        for (const [dx, col, w] of [[0, "rgba(150,255,210,.5)", 1.6], [3.4, "rgba(255,170,255,.35)", 1.2], [-3.4, "rgba(170,230,255,.45)", 1]]) { c.beginPath(); c.moveTo(-17 + dx, -4 + sw); c.bezierCurveTo(-11 + dx, -11, -9 + dx, 1 - sw, -3 + dx, -7); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
        for (const [px, py, r] of [[-13.4, -2.4, 1.2], [-10.6, -7.8, 0.9], [-8, -2.8, 1.1], [-14.6, -6.6, 0.8], [9.4, -1.8, 0.9]]) { star4(px - sw * 0.4, py, r, 0.3); c.fillStyle = "#ffffff"; c.fill(); }
        c.restore();
      }
      path(); paint(null, T.ol, 0.8);
    }
  }

  function boots(s) { for (const k of [-1, 1]) { ell(k * 2.7 + 0.5, 0.2, 1.9, 1.25); paint(PAL[s].boot); } }

  function robe(s, b) {
    const P = PAL[s], W = P.W, top = -13.4 + b;
    const path = () => { c.beginPath(); c.moveTo(-3.5, top); c.quadraticCurveTo(0, top - 1.2, 3.5, top); c.quadraticCurveTo(W - 1.2, -7.5, W, -0.6); c.quadraticCurveTo(0, 1.8, -W, -0.6); c.quadraticCurveTo(-W + 1.2, -7.5, -3.5, top); c.closePath(); };
    path(); paint(sg3(0, W, P.robe));
    const hem = (col, lw, dy) => { c.beginPath(); c.moveTo(-W + 0.35, -1.2 + dy); c.quadraticCurveTo(0, 1.2 + dy, W - 0.35, -1.2 + dy); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
    if (s === 0) {
      line([[0.3, top + 1], [0.5, -0.4]], "rgba(40,90,140,.55)", 0.5);
      hem("#4a80b4", 0.8, -0.5);
      rr(-4.6, -7.6 + b * 0.6, 9.2, 1.5, 0.6); paint("#b08a58", T.ol, 0.5);
      line([[2.2, -6.2 + b * 0.6], [2.8, -3.6], [1.8, -3.4]], "#b08a58", 0.8);
      rr(-4.4, -4.8, 2.6, 2.4, 0.4); paint("#c8e8fa", "#4a80b4", 0.45);
    } else if (s === 1) {
      line([[0.3, top + 1], [0.4, -0.2]], T.ol, 2.9); line([[0.3, top + 1], [0.4, -0.2]], "#f4faff", 1.7);
      rr(-4.7, -7.4 + b * 0.6, 9.4, 1.6, 0.6); paint("#1c3468", T.ol, 0.5); circ(0.4, -6.6 + b * 0.6, 1); paint("#8ae8ff", T.ol, 0.4);
      fluff([[-6.2, -0.7, 1.35], [-4.1, -0.1, 1.4], [-1.9, 0.35, 1.45], [0.4, 0.5, 1.45], [2.7, 0.35, 1.45], [4.8, -0.1, 1.4], [6.5, -0.7, 1.3]], "#f4faff");
    } else if (s === 2) {
      c.beginPath(); c.moveTo(-6.4, -3.4);
      for (let i = 1; i <= 8; i++) c.lineTo(-6.4 + i * 1.6, i % 2 ? -5.4 : -3.2);
      c.strokeStyle = "#f4f8ff"; c.lineWidth = 0.85; c.stroke();
      hem("#eef4ff", 1.2, -0.2);
      line([[-2.8, top + 1.4], [0, -8.6 + b], [2.8, top + 1.4]], "#f4f8ff", 0.75); line([[0, -8.6 + b], [0, -5.4]], "#f4f8ff", 0.65);
      rr(-4.8, -8 + b * 0.6, 9.6, 1.5, 0.6); paint("#dfe8f8", T.ol, 0.5);
      poly([[0, -9.2 + b * 0.6], [1.4, -7.3 + b * 0.6], [0, -5.4 + b * 0.6], [-1.4, -7.3 + b * 0.6]]); paint("#5ac8ff", T.ol, 0.45); glow(0, -7.3 + b * 0.6, 3, "rgba(130,210,255,A)", 0.6);
    } else if (s === 3) {
      c.beginPath(); c.moveTo(-1.5, top + 0.4); c.lineTo(1.9, top + 0.4); c.lineTo(3.2, 0.5); c.quadraticCurveTo(0.2, 1.1, -2.8, 0.5); c.closePath(); paint(lg(0, top, 0, 0, ["#a8e4ff", "#4c9ce0"]), "#d8961c", 0.85);
      hem("#d8961c", 2.1, -0.3); hem("#ffe488", 1, -0.3);
      flake(0.2, -4.2, 1.9, "#ffffff", 0.45, 0, false);
      rr(-4.9, -8.4 + b * 0.6, 9.8, 1.7, 0.6); paint("#f0b838", T.ol, 0.5);
      circ(0.2, -7.55 + b * 0.6, 1.3); paint("#5ad0ff", T.ol, 0.45);
      line([[-3.4, top + 0.5], [-1.5, top + 3.4], [-1.9, -8.4]], "#e8ac2c", 0.8); line([[3.6, top + 0.5], [1.9, top + 3.4], [2.3, -8.4]], "#e8ac2c", 0.8);
    } else {
      if (!NOFX) {
        c.save(); path(); c.clip();
        c.beginPath(); c.moveTo(-8, -1); c.quadraticCurveTo(0, -3, 6, -12); c.strokeStyle = "rgba(190,150,255,.4)"; c.lineWidth = 2.4; c.stroke();
        for (const [px, py, r] of [[-5, -4, 1.3], [-2.4, -2, 0.9], [3.8, -4.8, 1.2], [5.4, -1.8, 0.9], [-3, -10, 0.9], [2.2, -1.2, 0.7], [3, -10.6, 0.7]]) { star4(px, py, r, 0.3); c.fillStyle = "#eef8ff"; c.fill(); }
        c.restore();
      }
      hem("#4af0cc", 1.8, -0.2); hem("#eaffff", 0.6, -0.2);
      glow(0.2, -7 + b * 0.6, 4, "rgba(140,255,230,A)", 0.5);
      line([[-3.2, top + 0.6], [0.2, -7.6 + b * 0.6], [3.4, top + 0.6]], "#F3D494", 0.9); line([[0.2, -7.6 + b * 0.6], [0.2, -2.6]], "#F3D494", 0.7);
      star4(0.2, -7.4 + b * 0.6, 2.7, 0.3); paint("#ffffff", T.ol, 0.45);
    }
  }

  function collar(s, b) {
    const y = -12.6 + b;
    if (s === 0) {
      // 小圍巾
      c.beginPath(); c.moveTo(-3.8, y - 0.8); c.quadraticCurveTo(0.2, y + 1.4, 4.2, y - 0.8); c.lineTo(3.8, y + 0.8); c.quadraticCurveTo(0.2, y + 3, -3.4, y + 0.8); c.closePath(); paint("#ffffff", T.ol, 0.65);
      rr(1.6, y + 0.8, 2, 3.6, 0.6); paint("#ffffff", T.ol, 0.55); line([[1.8, y + 3], [3.4, y + 3]], "#6aa8dc", 0.6);
    } else if (s === 1) {
      fluff([[-4.8, y + 0.2, 1.7], [-2.8, y + 1.1, 1.8], [-0.4, y + 1.6, 1.9], [2.1, y + 1.4, 1.85], [4.4, y + 0.4, 1.7]], "#f8fcff");
      circ(0.4, y + 1.8, 1.05); paint("#6ad8ff", T.ol, 0.45);
    } else if (s === 2) {
      c.beginPath(); c.moveTo(-5.4, y - 0.4); c.quadraticCurveTo(0.2, y - 2, 5.6, y - 0.4); c.lineTo(3.6, y + 1.8); c.lineTo(2.2, y + 0.9); c.lineTo(0.2, y + 3); c.lineTo(-1.8, y + 0.9); c.lineTo(-3.4, y + 1.8); c.closePath(); paint(sg3(0, 5.5, ["#ffffff", "#d4e0f8", "#8c9cc8"]), T.ol, 0.65);
    } else {
      c.beginPath(); c.moveTo(-5.2, y - 0.4); c.quadraticCurveTo(0.2, y - 2.2, 5.4, y - 0.4); c.quadraticCurveTo(3, y + 2.2, 0.2, y + 1.6); c.quadraticCurveTo(-2.8, y + 2.2, -5.2, y - 0.4); c.closePath(); paint(s === 3 ? sg3(0, 5.4, ["#fff6c8", "#f0c048", "#b07c1c"]) : sg3(0, 5.4, ["#b4fff0", "#4ac0d8", "#2a64a0"]), T.ol, 0.65);
      circ(0.2, y + 0.6, 1.15); paint(s === 3 ? "#5ad0ff" : "#fff2b0", T.ol, 0.45);
    }
  }

  function hairBack(s, b, sw) {
    const P = PAL[s], hy = -17.2 + b, L = [2.6, 3, 5.4, 6, 6.4][s];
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

  function headgear(s, b, sw) {
    const hy = -17.2 + b;
    if (s === 0) {
      bangs(s, b);
      // 毛線帽：圓頂＋羅紋帽緣＋大毛球＋雪紋
      const dome = () => { c.beginPath(); c.moveTo(-4.6, hy - 2); c.quadraticCurveTo(-5, hy - 7.4, 0.2, hy - 7.4); c.quadraticCurveTo(5.4, hy - 7.4, 5, hy - 2); c.closePath(); };
      dome(); paint(sg3(0.2, 5, ["#7ab0f4", "#4676c8", "#2c4c8a"]));
      line([[-4, hy - 5], [-2.6, hy - 4], [-1.2, hy - 5], [0.2, hy - 4], [1.6, hy - 5], [3, hy - 4], [4.4, hy - 5]], "#ffffff", 0.6);
      rr(-5.2, hy - 3, 10.8, 2.4, 1.1); paint("#f4f8ff", T.ol, 0.75);
      for (let i = 0; i < 5; i++) line([[-3.6 + i * 1.9, hy - 2.6], [-3.6 + i * 1.9, hy - 1]], "rgba(80,120,170,.55)", 0.4);
      fluff([[-0.8 - sw * 0.25, hy - 8.4, 1.6], [0.5 - sw * 0.25, hy - 9.2, 1.7], [1.5 - sw * 0.2, hy - 8.2, 1.35]], "#ffffff");
    } else if (s === 1) {
      bangs(s, b);
      // 絨邊兜帽（帽尖往後垂、帶一顆絨球）
      c.beginPath(); c.moveTo(-4.8, hy + 1.6); c.quadraticCurveTo(-6.6, hy - 6.4, 0, hy - 7); c.quadraticCurveTo(6, hy - 6.6, 5.3, hy + 0.4); c.quadraticCurveTo(3.4, hy - 3.4, 0.3, hy - 3.6); c.quadraticCurveTo(-3, hy - 3.4, -3.4, hy + 2); c.closePath(); paint(sg3(0, 6, PAL[1].robe));
      c.beginPath(); c.moveTo(-2.4, hy - 6.4); c.quadraticCurveTo(-7.4 - sw * 0.4, hy - 9.4, -9.2 - sw * 0.8, hy - 4 + sw * 0.5); c.quadraticCurveTo(-7, hy - 5.4, -4.8, hy - 3.2); c.closePath(); paint("#2c5ca8", T.ol, 0.8);
      fluff([[-9.3 - sw * 0.8, hy - 3.6 + sw * 0.5, 1.45]], "#ffffff");
      fluff([[-4.1, hy + 1.2, 1.15], [-3.8, hy - 0.8, 1.2], [-2.8, hy - 2.6, 1.25], [-1.1, hy - 3.6, 1.3], [0.9, hy - 3.9, 1.3], [2.8, hy - 3.4, 1.25], [4.3, hy - 2, 1.2], [5, hy - 0.2, 1.1]], "#f8fcff");
    } else if (s === 2) {
      bangs(s, b);
      // 銀額冠＋兩側冰角
      shard(-4.4, hy - 4.4, 2.2, 5.6, -0.62, ICE); shard(4.8, hy - 4.2, 2.1, 5.2, 0.62, ICE); shard(0.4, hy - 6, 2.5, 5.6, 0, ICE);
      c.beginPath(); c.moveTo(-4.2, hy - 1.8); c.quadraticCurveTo(0.4, hy - 4.8, 4.8, hy - 1.8); c.strokeStyle = T.ol; c.lineWidth = 2.3; c.stroke(); c.strokeStyle = "#eef4ff"; c.lineWidth = 1.3; c.stroke();
      circ(0.4, hy - 3.3, 1.15); paint("#4ab8ff", T.ol, 0.45); glow(0.4, hy - 3.3, 3.2, "rgba(130,205,255,A)", 0.7);
    } else if (s === 3) {
      bangs(s, b);
      // 雪花冠：金冠帶＋大雪花
      glow(0.4, hy - 8.2, 6.4, "rgba(255,225,140,A)", 0.55);
      c.beginPath(); c.moveTo(-4.4, hy - 2); c.lineTo(-4.6, hy - 5.6); c.lineTo(-2.6, hy - 4.2); c.lineTo(0.4, hy - 5.4); c.lineTo(3.4, hy - 4.2); c.lineTo(5.4, hy - 5.6); c.lineTo(5, hy - 2); c.quadraticCurveTo(0.4, hy - 4.2, -4.4, hy - 2); c.closePath(); paint(lg(0, hy - 5.6, 0, hy - 2, ["#fff6c4", "#e4a428"]), T.ol, 0.6);
      flake(0.4, hy - 8.6, 4.5, "#ffe278", 1.15, 0);
      circ(0.4, hy - 8.6, 1.2); paint("#bff4ff", T.ol, 0.4);
    } else {
      bangs(s, b);
      // 冰晶王冠
      glow(0.4, hy - 7, 6, "rgba(150,255,235,A)", 0.55);
      shard(-3.9, hy - 5, 2, 5, -0.5, ["#d8fff6", "#5ad8c8"]); shard(4.7, hy - 5, 2, 5, 0.5, ["#d8fff6", "#5ad8c8"]);
      shard(-1.8, hy - 6.4, 2.2, 6, -0.22, ICE); shard(2.6, hy - 6.4, 2.2, 6, 0.22, ICE);
      shard(0.4, hy - 7.8, 3, 8.4, 0, ["#ffffff", "#8ae8ff"]);
      c.beginPath(); c.moveTo(-4.4, hy - 2); c.quadraticCurveTo(0.4, hy - 5, 5, hy - 2); c.strokeStyle = T.ol; c.lineWidth = 2.4; c.stroke(); c.strokeStyle = "#F3D494"; c.lineWidth = 1.35; c.stroke();
      star4(0.4, hy - 3.5, 1.9, 0.32); paint("#ffffff", T.ol, 0.4);
    }
  }

  // 法杖：握點在 (0,0)，杖頭朝上
  function staff(s, hx, hy, ang) {
    c.save(); c.translate(hx, hy); c.rotate(ang);
    const shaft = (col, w, topY) => limb([[0, 9.6], [0, topY]], col, w);
    if (s === 0) {
      c.beginPath(); c.moveTo(0, 9.6); c.quadraticCurveTo(-0.9, 2, 0.1, -3); c.quadraticCurveTo(0.8, -7, 0, -11); c.bezierCurveTo(-1.4, -15.4, 3.8, -16.4, 3.4, -12.6); c.quadraticCurveTo(3, -10.8, 1.6, -11.8);
      c.strokeStyle = T.ol; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = "#a87c4c"; c.lineWidth = 1.6; c.stroke();
      line([[0, -9], [-2.6, -6.4]], T.ol, 1.8); line([[0, -9], [-2.6, -6.4]], "#6ac0f4", 0.9); line([[0, -9], [-1.2, -5.4]], T.ol, 1.7); line([[0, -9], [-1.2, -5.4]], "#a8dcff", 0.8);
    } else if (s === 1) {
      shaft("#b8946c", 1.5, -9.6);
      glow(0, -14, 6.4, "rgba(140,215,255,A)", 0.7);
      shard(-2.2, -11.8, 2.1, 4.6, -0.6, ICE); shard(2.2, -11.8, 2.1, 4.6, 0.6, ICE);
      shard(0, -14.2, 4.6, 9, 0, ICE);
      rr(-1.8, -10.6, 3.6, 1.8, 0.6); paint("#f4faff", T.ol, 0.55);
    } else if (s === 2) {
      shaft("#d8e4f8", 1.5, -10);
      glow(0, -14.6, 6.6, "rgba(160,205,255,A)", 0.75);
      c.beginPath(); c.moveTo(-3.4, -18); c.bezierCurveTo(-5.8, -12, -3, -9.4, 0, -9.4); c.bezierCurveTo(3, -9.4, 5.8, -12, 3.4, -18); c.bezierCurveTo(3.2, -13.4, 1.8, -11.8, 0, -11.8); c.bezierCurveTo(-1.8, -11.8, -3.2, -13.4, -3.4, -18); c.closePath(); paint(sg3(0, 5, ["#ffffff", "#c8d8f4", "#7c90c4"]), T.ol, 0.65);
      shard(0, -16, 3.8, 7.6, 0, ["#ffffff", "#5ab8f8"]);
      circ(0, -8, 1.2); paint("#5ac8ff", T.ol, 0.45);
    } else if (s === 3) {
      shaft("#eab440", 1.7, -10);
      glow(0, -15, 8, "rgba(210,245,255,A)", 0.75);
      circ(0, -15, 5.1); c.strokeStyle = T.ol; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = "#ffd860"; c.lineWidth = 1.35; c.stroke();
      flake(0, -15, 4.6, "#eaffff", 1.05, 0);
      circ(0, -9.4, 1.4); paint("#ffe488", T.ol, 0.5);
      line([[-1.2, 2], [1.2, 3.4]], "#8a5a14", 0.6); line([[-1.2, 4.2], [1.2, 5.6]], "#8a5a14", 0.6);
    } else {
      shaft("#bcd8ff", 1.7, -10);
      glow(0, -15.6, 9.5, "rgba(140,255,235,A)", 0.7);
      c.beginPath(); c.ellipse(0, -15.6, 6.8, 2.4, -0.45, 0, PI2); c.strokeStyle = T.ol; c.lineWidth = 2; c.stroke(); c.strokeStyle = "#ffe08c"; c.lineWidth = 0.95; c.stroke();
      star4(0, -15.6, 6.2, 0.26); paint("#d8fffa", T.ol, 0.55);
      c.save(); c.translate(0, -15.6); c.rotate(PI / 4); star4(0, 0, 3.9, 0.3); paint("#8ae8ff", T.ol, 0.4); c.restore();
      circ(0, -15.6, 1.3); paint("#ffffff", null);
      shard(0, -8.6, 2.4, 3.8, 0, ["#ffffff", "#5ad8c8"]); shard(0, 9.6, 1.8, 3.2, 0, ICE);
    }
    c.restore();
  }

  function sleeve(s, sx, sy, hx, hy) {
    const P = PAL[s], mx = sx + (hx - sx) * 0.66, my = sy + (hy - sy) * 0.66;
    limb([[sx, sy], [mx, my]], P.robe[1], 2.6);
    limb([[sx + (hx - sx) * 0.5, sy + (hy - sy) * 0.5], [mx, my]], P.robe[1], 3.4);
    const cuff = [null, "#f8fcff", "#eef4ff", "#ffd860", "#6af0d0"][s];
    if (cuff) { const ux = hx - sx, uy = hy - sy, L = Math.hypot(ux, uy) || 1, nx = -uy / L, ny = ux / L; line([[mx + nx * 1.7, my + ny * 1.7], [mx - nx * 1.7, my - ny * 1.7]], T.ol, 2.2); line([[mx + nx * 1.6, my + ny * 1.6], [mx - nx * 1.6, my - ny * 1.6]], cuff, 1.2); }
    circ(hx, hy, 1.35); paint(T.skin || "#f0c8a0", T.ol, 0.65);
  }

  // 本體（離屏快取的內容）。pose：0 閒置、1~3 揮杖、4 施放絕招
  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    const P = PAL[s];
    c.save(); c.scale(P.scale, P.scale);
    groundAura(s, fr);
    allyRing(s, sel); shadow(0, 1, 7 + s * 0.5, 2.6);
    const b = BREATH[fr], sw = SWAY[fr] + (pose ? 0.8 : 0);
    back(s, b, sw);
    // 杖與手的位置
    let hx = [8.4, 8.4, 8.8, 10, 11][s], hy = -9.4 + b * 0.8, ang = [0.04, 0.04, 0.05, 0.08, 0.12][s], rx = -6, ry = -7.6;
    if (pose === 1) { hx = 8.6; hy = -10.6 + b; ang = 0.6; rx = -7.6; ry = -10; }
    else if (pose === 2) { hx = 9; hy = -9.6 + b; ang = 0.92; rx = -7.8; ry = -9; }
    else if (pose === 3) { hx = 8.6; hy = -9.6 + b; ang = 0.38; rx = -6.8; ry = -8.2; }
    else if (pose === 4) { hx = 9.6; hy = -15 + b; ang = 0.18; rx = -10.4; ry = -16.6; }
    hairBack(s, b, sw);
    boots(s);
    robe(s, b);
    collar(s, b);
    sleeve(s, -3, -11.6 + b, rx, ry + b * 0.5);
    face(s, b);
    headgear(s, b, sw);
    staff(s, hx, hy, ang);
    sleeve(s, 3.2, -11.4 + b, hx, hy);
    if (pose === 4) { glow(rx, ry - 3.4, 5.6, "rgba(160,235,255,A)", 0.9); flake(rx, ry - 3.6 + b * 0.5, 2.8, FX[s].core, 0.75, fr * 0.26); }
    else if (pose === 1 || pose === 2) glow(rx - 0.6, ry, 3.4, "rgba(160,235,255,A)", 0.6);
    // 銀霜術士：三顆浮冰晶（隨呼吸幀上下浮）
    if (s === 2) {
      [[-12.4, -20.4, 0], [-13, -9, 1], [14.2, -5.4, 2]].forEach(([px, py, i]) => {
        const bob = Math.sin((fr + i * 1.35) * PI / 2) * 1.1;
        glow(px, py + bob, 5.2, "rgba(140,215,255,A)", 0.65); shard(px, py + bob, 3.8, 6.8, (i - 1) * 0.22, ICE);
      });
    }
    c.restore();
  }

  // ═════ 離屏快取
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 5e6;
  const BOX = { w: 72, h: 63, ox: 33, oy: 50 };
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
  ART.mageCacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearMageCache = () => { cache.clear(); cachePx = 0; PS.clear(); };

  // ═════ 即時粒子（小貼圖快取）
  const PS = new Map(), PR = 5;
  function pSprite(type, rgb, q) {
    const k = type + "|" + rgb + "@" + q; let e = PS.get(k);
    if (e) return e;
    const W = Math.ceil(PR * 2 * q), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), pc = c; g.setTransform(q, 0, 0, q, PR * q, PR * q); g.lineJoin = "round"; g.lineCap = "round"; c = g;
    try {
      circ(0, 0, PR); c.fillStyle = rg(0, 0, 0, PR, ["rgba(" + rgb + ",.65)", "rgba(" + rgb + ",0)"]); c.fill();
      if (type === "flake") flake(0, 0, 3.7, "#f4fdff", 0.75, 0);
      else { star4(0, 0, 3, 0.28); c.fillStyle = "rgba(255,255,255,.95)"; c.fill(); }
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
  function particles(ctx, s, x, y, t, alpha, front, q) {
    if (s < 3) return;
    const k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    if (s === 3) {
      if (!front) return;
      const sp = pSprite("star", FX[3].trail, q), gd = pSprite("star", "255,220,130", q);
      for (let i = 0; i < 5; i++) { const ph = (t * (0.36 + 0.05 * i) + i * 0.29) % 1; pDraw(ctx, i % 2 ? gd : sp, x + Math.sin(i * 2.7 + t * 0.9) * (9 + i % 3 * 3.4) * k, y + 1 - ph * 24 * k, 0.45 + (i % 3) * 0.1, A * Math.sin(ph * PI), 0); }
      return;
    }
    // 雪花星座環繞：5 片雪花沿傾斜橢圓公轉，前半圈在身體前面；細線把相鄰雪花連成星座
    const fl = pSprite("flake", FX[4].trail, q), pts = [];
    for (let i = 0; i < 5; i++) {
      const ang = t * 0.95 + i * PI2 / 5, sn = Math.sin(ang), cs = Math.cos(ang);
      pts.push({ x: x + cs * 18 * k, y: y - 13 * k + sn * 5 * k + cs * 3.4 * k, sn, big: i % 2 === 0 });
    }
    ctx.save(); ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(200,240,255," + ((front ? 0.38 : 0.6) * A) + ")";
    for (let i = 0; i < 5; i++) { const a = pts[i], b = pts[(i + 1) % 5]; if (((a.sn + b.sn) > 0) !== front) continue; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
    for (let i = 0; i < 5; i++) { const p = pts[i]; if ((p.sn > 0) !== front) continue; pDraw(ctx, fl, p.x, p.y, p.big ? 0.82 : 0.58, A * (0.78 + 0.22 * p.sn), t * 0.8 + i); }
    if (front) { const sp = pSprite("star", FX[4].trail, q); for (let i = 0; i < 4; i++) { const ph = (t * 0.4 + i * 0.25) % 1; pDraw(ctx, sp, x + (-13 + i * 8.6) * k, y - 32 * k + ph * 30 * k, 0.4, A * Math.sin(ph * PI), 0); } }
  }
  // 揮杖：杖頭爆開一圈冰霜
  function attackFx(ctx, s, x, y, mir, a) {
    const F = FX[s], k = PAL[s].scale, al = Math.min(1, a * 1.5), p = 1 - a;
    const ang = a > 0.62 ? 0.6 : a > 0.36 ? 0.92 : 0.38, px = 8.8 + Math.sin(ang) * 15, py = -10 - Math.cos(ang) * 15;
    ctx.save(); ctx.translate(x, y); if (mir) ctx.scale(-1, 1); ctx.scale(k, k);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const R = 3.5 + p * (8 + s);
    const gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, "rgba(255,255,255," + (0.8 * al) + ")"); gr.addColorStop(0.4, "rgba(" + F.bolt + "," + (0.5 * al) + ")"); gr.addColorStop(1, "rgba(" + F.bolt + ",0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.fill();
    ctx.strokeStyle = "rgba(" + F.bolt + "," + al + ")"; ctx.lineWidth = 1.2 * al + 0.25; ctx.beginPath(); ctx.arc(px, py, R * 0.85, 0, PI2); ctx.stroke();
    const n = s >= 3 ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const g = i * PI2 / n + p * 0.9, d = R * 0.9, ex = px + Math.cos(g) * (d + 2.6), ey = py + Math.sin(g) * (d + 2.6), nx = -Math.sin(g) * 0.9, ny = Math.cos(g) * 0.9, mx = px + Math.cos(g) * (d + 0.4), my = py + Math.sin(g) * (d + 0.4);
      ctx.beginPath(); ctx.moveTo(px + Math.cos(g) * (d - 2), py + Math.sin(g) * (d - 2)); ctx.lineTo(mx + nx, my + ny); ctx.lineTo(ex, ey); ctx.lineTo(mx - nx, my - ny); ctx.closePath(); ctx.fillStyle = "rgba(235,252,255," + (0.9 * al) + ")"; ctx.fill();
    }
    ctx.restore();
  }
  function castFx(ctx, s, x, y, mir, t, alpha, q) {
    const F = FX[s], k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.2 + i * 0.5) % 1, R = 7 + ph * 15;
      ctx.beginPath(); ctx.ellipse(x, y + 1, R * k, R * 0.38 * k, 0, 0, PI2); ctx.strokeStyle = "rgba(" + F.bolt + "," + (0.9 * (1 - ph) * A) + ")"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
    const fl = pSprite("flake", F.bolt, q);
    for (let i = 0; i < 6; i++) { const ph = (t * (0.7 + (i % 3) * 0.12) + i * 0.17) % 1; pDraw(ctx, fl, x + ([-20, -16, -13, 12.5, 16, 20][i] + Math.sin(t * 3 + i) * 1.4) * k,   // 落雪只在兩側，不蓋臉
       y - (34 - ph * 32) * k, 0.45 + (i % 3) * 0.12, A * Math.sin(ph * PI), t * 2 + i); }
    pDraw(ctx, pSprite("star", F.bolt, q), x + (mir ? -1 : 1) * 12 * k, y - 31 * k, 1.15 + 0.25 * Math.sin(t * 14), A, t * 2);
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

  ART.drawMage = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o), t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "mg|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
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
  ART.mageTop = stage => [-25, -26, -29, -33, -35][clampS(stage)];

  ART.mageIcon = function (canvas, stage, pose) {
    if (!canvas || !canvas.getContext) return;
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, s = clampS(stage);
    const bx = -23, by = -41, bw = 46, bh = 52, sc = Math.min(W / bw, H / bh), p = pose === "attack" ? 1 : pose === "cast" ? 4 : 0;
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
  ART.MAGE_ART_VERSION = "929-mage-1";
})(typeof window !== "undefined" ? window : globalThis);
