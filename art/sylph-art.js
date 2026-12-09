/* 929 文法片語守衛戰：森林精靈（程式代號 sylph）5 階進化外觀＋召喚物「樹靈」＋絕招「萬獸奔騰」的鹿
   （DESIGN_主角四人_2026-11-29 第二節）。召喚與補血型：拿杖不拿弓、嫩綠＋花色、飄浮、身邊有葉片光點。
   全部 canvas 自繪向量（不用 emoji／圖檔／字型），沿用 art-sprites.js 的星夜奇幻主題（ART.theme：描邊色 T.ol、線寬 T.olw、右側受光）。
   角色為本遊戲原創。畫法與效能做法照 art/knight-art.js。

   ── 五個階段（ART.SYLPH_STAGES）
     0 林間幼苗  Lv 1–4   大葉帽（頂上嫩芽）、嫩葉裙、小木杖、2 顆葉光
     1 青葉使者  Lv 5–9   葉披風、花髮飾、藤蔓杖
     2 銀露精靈  Lv 10–14 銀葉冠、銀葉披風、露珠法杖、飄浮露珠
     3 金枝賢靈  Lv 15–19 金枝鹿角冠、金花杖、腳下花環光、花瓣光點
     4 星光傳說  Lv 20    星光葉翼、星屑藤蔓杖、發光鹿角、環繞星葉

   ── 介面（座標＝遊戲邏輯座標 300×400，呼叫前 ctx 已設好縮放；錨點與 ART.hero／ART.drawKnight 相同：腳底／地面在 y+5）
     ART.sylphStage(lv)           → 0~4（1–4／5–9／10–14／15–19／20 級；與騎士相同）
     ART.SYLPH_STAGES[i]          → { id, name, minLv, desc }
     ART.drawSylph(ctx, x, y, o)  o＝{
         stage（0~4，或給 lv 自動換算；都沒給＝1）, t（秒，動畫用）,
         anim："idle"｜"attack"｜"cast"（可省略：attack>0 就是揮杖、cast 為真值就是施放絕招）,
         attack（1＝剛出手→0，跟 ART.hero 的 st.attack 一樣；anim:"attack" 沒給時預設 0.8）,
         cast（true 或 0~1＝施放絕招中：高舉法杖、腳下開花）,
         flash（0~1 受傷閃白）, facing 或 dir（±1，-1＝朝左；1＝朝右施法）, alpha, noFx（不畫施法特效與飄浮葉光）, sel（被選中：腳下光圈加亮）}
     ART.sylphTop(stage)          → 頭頂相對 y 的位移（畫血條用，負值）
     ART.sylphIcon(canvas, stage[, pose]) → 畫到小 canvas（選角／技能樹／外觀預覽用），pose＝"idle"｜"attack"｜"cast"
     ART.SYLPH_FX[stage]          → { bolt（光彈 rgb）, trail（光點 rgb）, petal（花瓣色） }

     召喚物「樹靈」（站在路上擋怪）：
     ART.drawTreeSpirit(ctx, x, y, o) o＝{ stage（跟主角階段換葉色，預設 0）, t, attack（1→0 揮枝）, flash, facing／dir, alpha, noFx,
         spawn（0→1 從地面長出來；省略或 ≥1＝已長好）, king（true＝技能樹終極「古樹之王」：放大＋金枝冠）, sel }
     ART.treeSpiritTop(king)      → 樹靈頭頂相對 y 的位移（畫血條／剩餘時間條用）
     ART.treeSpiritIcon(canvas, stage[, king])
     絕招「萬獸奔騰」的鹿（側面奔跑 4 幀）：
     ART.drawDeer(ctx, x, y, o)   o＝{ kind（0 雄鹿｜1 母鹿｜2 小鹿，預設 0）, stage（≥3 金角、4 星光角，預設 0）, t（跑步相位用；每隻錯開）,
         facing／dir（依水平行進方向給 ±1）, alpha, scale（預設 1）, flash, noFx（不畫身後葉光拖尾）}
     ART.sylphCacheInfo()、ART.clearSylphCache()、ART.SYLPH_ART_VERSION

   ── 整合方式（給整合負責人；本檔「不會」自己覆蓋 ART.hero）
     1. index.html 在 art/art-sprites.js 之後載入 art/sylph-art.js；build.mjs 白名單加 art/sylph-art.js（hero-art-sheet.html 與 _preview/ 不上線）。
     2. draw() 英雄段：主角（或夥伴）是 sylph 時呼叫
          ART.drawSylph(ctx, o.x, o.y, Object.assign(hst, { t, stage }))   // 施放絕招時補 cast:true
        血條高度用 ART.sylphTop(stage)；蓋塔面板／選角圖示用 ART.sylphIcon(canvas, stage)。
        注意：ART.hero(ctx,"sylph",…) 在舊的 art-sprites.js 沒有這個角色（會畫成騎士），一定要接本檔。
     3. 樹靈：引擎召出的單位每幀呼叫 ART.drawTreeSpirit；剛召出的 0.5 秒給 spawn:(經過秒數/0.5)，快消失時用 alpha 淡出。
        （怪物清單裡已有 type="treant" 的敵人，本檔刻意改用 TreeSpirit 這個名字避免混淆。）
     4. 鹿：沿路線取數個點各放一隻，t 傳 (遊戲時間＋i×0.07)，dir 取行進的水平方向；與英雄一起依 y 排序繪製。

   ── 效能
     本體依「階段｜飄浮幀(4)｜姿勢(閒置／揮杖3段／施放)｜選取｜解析度」畫到離屏 canvas，同一階同一幀只畫一次；樹靈與鹿同樣快取；
     閃白用不含光暈的剪影上色版本（也快取）；葉片、露珠、花瓣、星光用快取小貼圖即時貼（每幀 ≤ 12 個）。快取上限 6e6 像素、最近最少使用淘汰。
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
  function leafPath(x, y, len, wd, ang) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, tx = x + ux * len, ty = y + uy * len, mx = x + ux * len * 0.45, my = y + uy * len * 0.45;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx * wd * 1.7, my + ny * wd * 1.7, tx, ty); c.quadraticCurveTo(mx - nx * wd * 1.7, my - ny * wd * 1.7, x, y); c.closePath();
  }
  function leaf(x, y, len, wd, ang, fill, vein, lw) {
    leafPath(x, y, len, wd, ang); paint(fill, T.ol, lw || 0.55);
    if (vein) line([[x + Math.cos(ang) * len * 0.15, y + Math.sin(ang) * len * 0.15], [x + Math.cos(ang) * len * 0.76, y + Math.sin(ang) * len * 0.76]], vein, 0.35);
  }
  // 團狀聯集（花瓣、樹冠）：先描粗邊再填色
  function union(pts, fill, lw) { c.strokeStyle = T.ol; c.lineWidth = lw || T.olw * 1.7; for (const p of pts) { circ(p[0], p[1], p[2]); c.stroke(); } c.fillStyle = fill; for (const p of pts) { circ(p[0], p[1], p[2]); c.fill(); } }
  function flower(x, y, r, petal, center, rot, lw) {
    const pts = []; for (let i = 0; i < 5; i++) { const a = (rot || 0) - PI / 2 + i * PI2 / 5; pts.push([x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5]); }
    union(pts, petal, lw || 1.2); circ(x, y, r * 0.4); paint(center || "#ffe060", T.ol, 0.35);
  }

  // ═════ 階段資料
  const STAGES = [
    { id: "sprout", name: "林間幼苗", minLv: 1, desc: "葉帽、小木杖" },
    { id: "leaf", name: "青葉使者", minLv: 5, desc: "葉披風、藤蔓杖" },
    { id: "dew", name: "銀露精靈", minLv: 10, desc: "銀葉冠、露珠光點" },
    { id: "goldbranch", name: "金枝賢靈", minLv: 15, desc: "金枝鹿角冠、花環光" },
    { id: "star", name: "星光傳說", minLv: 20, desc: "星光葉翼、星屑藤蔓" }
  ];
  ART.SYLPH_STAGES = STAGES;
  const stageFromLv = lv => { lv = +lv || 1; return lv >= 20 ? 4 : lv >= 15 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0; };
  ART.sylphStage = stageFromLv;
  const clampS = s => Math.max(0, Math.min(4, s | 0));

  // skirt＝[亮葉, 暗葉]；flower＝花色
  const PAL = [
    { scale: 0.97, skirt: ["#c4ee6c", "#82bc3a"], bodice: ["#a8dc58", "#7ab038", "#50801e"], hair: ["#ffb4cc", "#e0648e"], flower: "#ffffff", vein: "#5a8a22" },
    { scale: 1.02, skirt: ["#a8f070", "#3cae48"], bodice: ["#7ed860", "#3ea844", "#1e742c"], hair: ["#ffbcd4", "#e86094"], flower: "#ff7ab0", vein: "#1e742c" },
    { scale: 1.07, skirt: ["#f4fff8", "#86d8bc"], bodice: ["#d8fff0", "#80d0b4", "#3c8c7c"], hair: ["#ffd4e4", "#e888b0"], flower: "#a8e8ff", vein: "#2c9c88" },
    { scale: 1.11, skirt: ["#fffadc", "#9cd058"], bodice: ["#fff4b8", "#d8c050", "#8c8420"], hair: ["#ffc0b8", "#e8606c"], flower: "#ff8ac0", vein: "#6a8a1c" },
    { scale: 1.15, skirt: ["#9cfff0", "#3a8ac8"], bodice: ["#8cf0e8", "#3c8cb8", "#24427c"], hair: ["#fff0fa", "#ee90d8"], flower: "#ffc4f4", vein: "#d8ffff" }
  ];
  const FX = [
    { bolt: "190,245,110", trail: "200,240,120", petal: "#c4ee6c" },
    { bolt: "140,255,140", trail: "160,250,130", petal: "#ff8ab8" },
    { bolt: "160,250,235", trail: "180,240,255", petal: "#d8fff0" },
    { bolt: "255,225,130", trail: "255,215,130", petal: "#ff9cc8" },
    { bolt: "255,180,245", trail: "190,255,240", petal: "#ffc4f4" }
  ];
  ART.SYLPH_FX = FX;
  const FLOAT = [-1.1, -1.8, -2.5, -1.8], SWAY = [0, 0.7, 1.4, 0.6];

  // ═════ 精靈部件（本地座標：地面 y＝0，朝右）
  function allyRing(w, sel) {
    if (NOFX) return;
    ell(0, 1, w, w * 0.39); c.fillStyle = T.allyRingFill; c.fill();
    c.strokeStyle = T.allyRing; c.lineWidth = sel ? 1.8 : 1.3; c.stroke();
  }
  function groundAura(s, fr) {
    if (NOFX || s < 2) return;
    const col = s === 2 ? "150,255,225" : s === 3 ? "255,214,120" : "240,160,255", R = [0, 0, 14.5, 17.5, 19][s];
    c.save(); c.globalCompositeOperation = "lighter";
    ell(0, 1, R, R * 0.4); c.fillStyle = rg(0, 1, 2, R, ["rgba(" + col + ",.5)", "rgba(" + col + ",0)"]); c.fill();
    c.restore();
    if (s < 3) return;
    // 花環光：花沿橢圓排一圈，藤圈相連
    const rx = R - 1.4, ry = rx * 0.4;
    ell(0, 1, rx, ry); c.strokeStyle = s === 3 ? "rgba(200,240,110,.95)" : "rgba(150,255,235,.95)"; c.lineWidth = 0.8; c.stroke();
    const n = s === 3 ? 10 : 8;
    for (let i = 0; i < n; i++) {
      const a = i * PI2 / n + fr * PI2 / n / 4, px = Math.cos(a) * rx, py = 1 + Math.sin(a) * ry;
      glow(px, py, 3.2, "rgba(" + col + ",A)", 0.55);
      if (s === 3) flower(px, py, 1.9, ["#ff9cc8", "#ffffff"][i % 2], "#ffd848", a, 0.8);
      else { star4(px, py, 2.3, 0.3); paint(["#ffd0f8", "#d8fff6"][i % 2], T.ol, 0.35); }
    }
  }

  // 一片星光葉翼
  function wing(x, y, len, wd, ang, c0, c1) {
    const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len;
    leafPath(x, y, len, wd, ang); paint(lg(x, y, tx, ty, ["rgba(120,230,220,.96)", c0, c1]), null);
    leafPath(x, y, len, wd, ang); paint(null, "#fff4c8", 1.5); leafPath(x, y, len, wd, ang); paint(null, T.ol, 0.5);
    line([[x, y], [x + Math.cos(ang) * len * 0.82, y + Math.sin(ang) * len * 0.82]], "rgba(255,255,255,.85)", 0.5);
    for (const k of [0.34, 0.58]) { const bx = x + Math.cos(ang) * len * k, by = y + Math.sin(ang) * len * k; for (const d of [-0.62, 0.62]) line([[bx, by], [bx + Math.cos(ang + d) * wd * 1.05, by + Math.sin(ang + d) * wd * 1.05]], "rgba(255,255,255,.6)", 0.35); }
    if (!NOFX) { star4(x + Math.cos(ang) * len * 0.72, y + Math.sin(ang) * len * 0.72, 1.7, 0.28); c.fillStyle = "#ffffff"; c.fill(); }
  }
  function back(s, hv, sw, fr) {
    const sy = -11.4 + hv;
    if (s === 1) {
      // 葉披風：幾片大葉向後下垂
      for (const [a, L, w, col] of [[2.86, 11.6, 2.5, ["#2e8c3c", "#5cc450"]], [2.42, 12.4, 2.7, ["#247432", "#46a844"]], [1.94, 10.8, 2.5, ["#2e8c3c", "#6cd458"]], [3.34, 9, 2.1, ["#46a844", "#9ce868"]], [1.15, 9.4, 2.2, ["#247432", "#46a844"]]]) {
        const ang = a + (a > PI / 2 ? (sw - 0.7) * 0.07 : 0);
        leaf(a > PI / 2 ? -1.6 : 1.8, sy - 0.6, L, w, ang, lg(0, sy, Math.cos(ang) * L, sy + Math.sin(ang) * L, col), "rgba(220,255,180,.75)", 0.7);
      }
    } else if (s === 2) {
      for (const [a, L, w] of [[3.5, 12.6, 2.2], [2.95, 13.4, 2.6], [2.42, 13, 2.6], [1.9, 11, 2.3], [1.15, 9.6, 2.1], [-0.35, 8.4, 1.7]]) {
        const side = Math.cos(a) < 0, ang = a + (side ? (sw - 0.7) * 0.07 : 0), x0 = side ? -1.6 : 1.8;
        leaf(x0, sy - 0.6, L, w, ang, lg(x0, sy, x0 + Math.cos(ang) * L, sy + Math.sin(ang) * L, ["#4cb89c", "#b8f4e0", "#ffffff"]), "#2c9c88", 0.7);
      }
    } else if (s === 3) {
      for (const [a, L, w, col] of [[3.62, 13, 2.2, ["#8ca420", "#ffe27a"]], [3.08, 14.4, 2.8, ["#5c8c24", "#c8e860"]], [2.5, 14, 2.8, ["#a87818", "#ffd860"]], [1.94, 12, 2.5, ["#5c8c24", "#b4dc54"]], [1.1, 10, 2.3, ["#8ca420", "#e8e868"]], [-0.55, 10.4, 2, ["#a87818", "#ffe27a"]]]) {
        const side = Math.cos(a) < 0, ang = a + (side ? (sw - 0.7) * 0.07 : 0), x0 = side ? -1.6 : 1.8;
        leaf(x0, sy - 0.6, L, w, ang, lg(x0, sy, x0 + Math.cos(ang) * L, sy + Math.sin(ang) * L, col), "rgba(255,246,190,.85)", 0.7);
      }
      flower(-10.6 - sw * 0.5, sy + 4.4, 2.3, "#ff9cc8", "#ffd848", 0.3); flower(-9, sy - 3.4, 1.8, "#ffffff", "#ffb830", 0);
    } else if (s === 4) {
      // 星光葉翼：左右各兩片大葉翼，隨飄浮幀拍動
      const f = [0, 0.09, 0.17, 0.08][fr];
      glow(0, sy - 3, 18, "rgba(200,150,255,A)", 0.34);
      wing(-2, sy + 0.4, 15, 3.5, 2.62 + f * 0.8, "#78a8f8", "#c890ff");
      wing(2, sy + 0.4, 13.6, 3.2, 0.52 - f * 0.8, "#78a8f8", "#c890ff");
      wing(-1.8, sy - 1, 19, 4.4, -2.58 + f, "#8cc8ff", "#ffa8ec");
      wing(1.8, sy - 1, 17.4, 4, -0.56 - f, "#8cc8ff", "#ffa8ec");
    }
  }

  function legs(s, hv) {
    const skin = T.skin || "#f0c8a0", col = ["#8a6436", "#3c9c44", "#d8fff0", "#e8b838", "#7ae8ff"][s];
    for (const k of [-1, 1]) {
      const x = k * 1.7 + 0.2, y = -1.6 + hv + (k > 0 ? -0.5 : 0.3);
      limb([[k * 1.4, -5.2 + hv], [x - 0.3, y]], skin, 1.35);
      leaf(x - 1.2, y + 0.1, 3.5, 1.05, 0.28, col, null, 0.6);
    }
  }
  function dress(s, hv, sw) {
    const P = PAL[s], wy = -8 + hv, k = (sw - 0.7) * 0.05;
    // 葉瓣裙：後層深、前層亮
    for (const [x, a, L] of [[-2.8, 2.28, 6.4], [-1, 1.86, 6.6], [1, 1.3, 6.6], [2.8, 0.88, 6.2]]) leaf(x, wy - 0.4, L, 1.75, a + k, P.skirt[1], null, 0.7);
    for (const [x, a, L] of [[-2.2, 2.06, 5.6], [0.1, PI / 2, 6.2], [2.3, 1.08, 5.4]]) leaf(x, wy - 0.6, L, 1.65, a + k, lg(0, wy, 0, wy + 6, [P.skirt[0], P.skirt[0], P.skirt[1]]), P.vein, 0.65);
    // 上身
    c.beginPath(); c.moveTo(-2.8, -12.4 + hv); c.quadraticCurveTo(0.2, -13.4 + hv, 3, -12.4 + hv); c.lineTo(3.3, wy + 0.3); c.quadraticCurveTo(0.2, wy + 1.4, -3.1, wy + 0.3); c.closePath(); paint(sg3(0, 3.3, P.bodice));
    line([[-3, wy - 0.1], [0.2, wy + 0.7], [3.2, wy - 0.1]], s >= 3 ? "#f0c040" : s === 2 ? "#ffffff" : "#8a6030", 0.9);
    if (s === 4) { glow(0.4, wy - 2, 3.4, "rgba(255,190,245,A)", 0.7); star4(0.4, wy - 2, 2.1, 0.32); paint("#ffffff", T.ol, 0.4); }
    else if (s === 2) { c.beginPath(); c.moveTo(0.4, wy - 3.6); c.quadraticCurveTo(2.2, wy - 1.2, 0.4, wy - 0.6); c.quadraticCurveTo(-1.4, wy - 1.2, 0.4, wy - 3.6); c.closePath(); paint("#7ad8ff", T.ol, 0.45); }
    else flower(0.4, wy - 2, s === 3 ? 1.9 : 1.5, P.flower, "#ffd848", 0, 0.8);
    // 葉領
    leaf(0.2, -12.7 + hv, 3.9, 1.1, 2.75, P.skirt[0], null, 0.55); leaf(0.2, -12.7 + hv, 3.9, 1.1, 0.39, P.skirt[0], null, 0.55);
  }

  function hairBack(s, hv, sw) {
    const P = PAL[s], hy = -16.6 + hv;
    c.beginPath(); c.moveTo(-3.6, hy - 3);
    c.bezierCurveTo(-8, hy - 2, -5.4, hy + 2.4, -7.6 - sw * 0.5, hy + 4.4); c.quadraticCurveTo(-4.6 - sw * 0.3, hy + 5.6, -2.6, hy + 3);
    c.lineTo(3, hy + 3); c.quadraticCurveTo(4.6, hy + 5, 6.8 + sw * 0.2, hy + 3.6); c.bezierCurveTo(5.2, hy + 1.8, 7.4, hy - 1.8, 4, hy - 3); c.closePath();
    paint(lg(0, hy - 4, 0, hy + 5, P.hair), T.ol, 0.9);
  }
  function face(s, hv) {
    const hy = -16.6 + hv, skin = "#ffe0c2";
    circ(0.3, hy + 0.1, 4.5); paint(skin);
    const eye = ["#3c7a24", "#1e7a3c", "#14808c", "#8a5a10", "#5a34b0"][s];
    for (const x of [-1.15, 2.35]) { ell(x, hy + 0.55, 0.92, 1.25); paint(eye, null); ell(x + 0.05, hy + 0.7, 0.55, 0.8); paint("#120a1e", null); circ(x + 0.3, hy + 0.05, 0.38); paint("#ffffff", null); line([[x - 1, hy - 0.55], [x + 0.95, hy - 0.75]], "#4a2030", 0.4); }
    for (const x of [-2.9, 4]) { ell(x, hy + 2.1, 0.95, 0.55); c.fillStyle = "rgba(255,100,140,.55)"; c.fill(); }
    c.beginPath(); c.moveTo(-0.1, hy + 2.5); c.quadraticCurveTo(0.65, hy + 3.4, 1.4, hy + 2.5); c.strokeStyle = "#a84050"; c.lineWidth = 0.5; c.stroke();
  }
  function bangs(s, hv) {
    const P = PAL[s], hy = -16.6 + hv;
    c.beginPath(); c.moveTo(-4.8, hy + 1.4); c.quadraticCurveTo(-5.4, hy - 5.2, 0.3, hy - 5.1); c.quadraticCurveTo(5.8, hy - 5, 5.1, hy + 1);
    c.quadraticCurveTo(4.2, hy - 0.4, 3.4, hy - 2.2); c.quadraticCurveTo(2, hy - 0.8, 0.6, hy - 1.2); c.quadraticCurveTo(1.2, hy - 1.8, 1.3, hy - 2.6); c.quadraticCurveTo(-1.6, hy - 0.4, -3.2, hy - 1); c.quadraticCurveTo(-3.8, hy - 0.2, -4.8, hy + 1.4); c.closePath();
    paint(lg(0, hy - 5, 0, hy + 1, [P.hair[0], P.hair[1]]), T.ol, 0.7);
  }
  // 金枝鹿角（一支）
  function antler(x, y, k, s) {
    const pts = [[[0, 0], [k * 2.4, -3], [k * 2.7, -6.2], [k * 4.6, -8.4]], [[k * 2.35, -3], [k * 5.4, -4.6]], [[k * 2.7, -6.2], [k * 1.2, -8.8]]].map(l => l.map(([px, py]) => [x + px, y + py]));
    for (const l of pts) line(l, T.ol, 2.5);
    for (const l of pts) line(l, s === 4 ? "#a8fff4" : "#f0bc3c", 1.15);
    if (s === 4) { glow(x + k * 4.6, y - 8.4, 3.4, "rgba(150,255,240,A)", 0.85); star4(x + k * 4.6, y - 8.4, 2.1, 0.3); paint("#ffffff", T.ol, 0.35); circ(x + k * 5.4, y - 4.6, 0.9); paint("#ffd0f8", T.ol, 0.35); }
    else { flower(x + k * 5.3, y - 4.7, 1.45, "#ff9cc8", "#ffd848", 0, 0.7); leaf(x + k * 4.5, y - 8.3, 2.5, 0.8, k > 0 ? -0.8 : -2.34, "#c4ee6c", null, 0.45); }
  }
  function headgear(s, hv, sw) {
    const hy = -16.6 + hv;
    if (s === 0) {
      bangs(s, hv);
      // 大葉帽：一整片葉子蓋在頭上，頂上冒嫩芽
      c.beginPath(); c.moveTo(7.2, hy - 1.4); c.bezierCurveTo(6, hy - 7.2, -0.4, hy - 8.6, -4.4, hy - 5.8); c.quadraticCurveTo(-7, hy - 4, -9.4 - sw * 0.6, hy - 1 + sw * 0.4);
      c.quadraticCurveTo(-5.6, hy - 1.2, -3.4, hy - 2.6); c.quadraticCurveTo(1.4, hy - 4.8, 7.2, hy - 1.4); c.closePath(); paint(lg(-6, hy - 6, 6, hy - 3, ["#5a9c24", "#92cc3c", "#c8f064"]));
      c.beginPath(); c.moveTo(6.4, hy - 2.2); c.quadraticCurveTo(0.4, hy - 6.6, -8.2 - sw * 0.5, hy - 1.4 + sw * 0.3); c.strokeStyle = "#e4ffa8"; c.lineWidth = 0.55; c.stroke();
      for (const [px, a] of [[-2.6, -1.0], [0.6, -0.9], [3.2, -0.75]]) line([[px, hy - 4.6], [px + Math.cos(a) * 2, hy - 4.6 + Math.sin(a) * 2]], "#e4ffa8", 0.4);
      limb([[0, hy - 6.8], [0.3, hy - 9]], "#6a9c28", 0.8);
      leaf(0.3, hy - 8.8, 3.6, 1.15, -2.65 - sw * 0.05, "#b8f058", "#5a8a22", 0.55); leaf(0.3, hy - 8.8, 3.4, 1.1, -0.55 + sw * 0.05, "#d8ff80", "#5a8a22", 0.55);
    } else if (s === 1) {
      bangs(s, hv);
      c.beginPath(); c.moveTo(-4.4, hy - 2.4); c.quadraticCurveTo(0.4, hy - 5.6, 4.8, hy - 2.4); c.strokeStyle = "#2e7a30"; c.lineWidth = 1; c.stroke();
      leaf(-1, hy - 4.2, 4.6, 1.35, -2.3, "#8ee05a", "#2e7a30", 0.55); leaf(-0.4, hy - 4.4, 4.4, 1.3, -1.55, "#b8f470", "#2e7a30", 0.55); leaf(0.4, hy - 4.3, 3.4, 1.05, -0.8, "#8ee05a", "#2e7a30", 0.55);
      flower(3.9, hy - 3.4, 2.9, "#ff7ab0", "#ffe060", 0.2);
    } else if (s === 2) {
      bangs(s, hv);
      // 銀葉冠
      for (const [px, py, a, L, w] of [[-3.2, -3.2, -2.5, 5, 1.25], [-1.6, -4, -2.02, 6, 1.4], [0.5, -4.3, -PI / 2, 6.8, 1.55], [2.6, -4, -1.12, 6, 1.4], [4.2, -3.1, -0.62, 4.8, 1.2]]) leaf(px, hy + py, L, w, a, lg(px, hy + py, px, hy + py - L, ["#8cd8c4", "#ffffff"]), "#2c9c88", 0.55);
      c.beginPath(); c.moveTo(-4.4, hy - 2.2); c.quadraticCurveTo(0.4, hy - 5.4, 4.9, hy - 2.2); c.strokeStyle = T.ol; c.lineWidth = 2; c.stroke(); c.strokeStyle = "#f4fffc"; c.lineWidth = 1.05; c.stroke();
      glow(0.5, hy - 3.9, 3.4, "rgba(130,220,255,A)", 0.8); circ(0.5, hy - 3.9, 1.2); paint("#6ad0ff", T.ol, 0.45); circ(0.9, hy - 4.3, 0.35); paint("#ffffff", null);
    } else {
      bangs(s, hv);
      if (s === 4) glow(0.4, hy - 8, 8.5, "rgba(255,190,245,A)", 0.45);
      antler(-2.8, hy - 3.6, -1, s); antler(3.4, hy - 3.6, 1, s);
      c.beginPath(); c.moveTo(-4.4, hy - 2.2); c.quadraticCurveTo(0.4, hy - 5.4, 4.9, hy - 2.2); c.strokeStyle = T.ol; c.lineWidth = 2.1; c.stroke(); c.strokeStyle = s === 4 ? "#fff0b0" : "#f0bc3c"; c.lineWidth = 1.15; c.stroke();
      if (s === 3) { flower(0.4, hy - 4.2, 2.4, "#ffffff", "#ffb830", 0); leaf(-1.2, hy - 3.8, 3, 0.9, -2.7, "#c4ee6c", null, 0.45); leaf(2, hy - 3.8, 3, 0.9, -0.44, "#c4ee6c", null, 0.45); }
      else { glow(0.4, hy - 4.4, 4, "rgba(255,240,170,A)", 0.7); star4(0.4, hy - 4.6, 2.9, 0.34); paint("#ffe9a8", T.ol, 0.45); }
    }
  }

  // 法杖：握點在 (0,0)，杖頭朝上
  function staff(s, hx, hy, ang) {
    c.save(); c.translate(hx, hy); c.rotate(ang);
    const wavy = (col, w, topY) => { const path = () => { c.beginPath(); c.moveTo(-0.2, 7); c.quadraticCurveTo(1.2, 3, -0.1, -1); c.quadraticCurveTo(-1.2, -5, 0, topY); }; path(); c.strokeStyle = T.ol; c.lineWidth = w + T.olw * 1.7; c.stroke(); path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    const vine = (col, topY) => { c.beginPath(); for (let i = 0; i <= 24; i++) { const k = i / 24, y = 6 + (topY - 6) * k, x = Math.sin(k * PI * 5) * 1.45; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = T.ol; c.lineWidth = 1.7; c.stroke(); c.strokeStyle = col; c.lineWidth = 0.75; c.stroke(); };
    const curl = (col, w) => { const path = () => { c.beginPath(); c.moveTo(0, -10); c.bezierCurveTo(-1.4, -17.4, 6.4, -17.8, 5.4, -12.4); c.bezierCurveTo(4.8, -9.8, 1.6, -10.4, 2.4, -12.6); }; path(); c.strokeStyle = T.ol; c.lineWidth = w + T.olw * 1.6; c.stroke(); path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    if (s === 0) {
      limb([[-0.2, 6], [0.5, 0], [-0.1, -8.6]], "#a87c48", 1.4);
      leaf(0, -8.4, 4.6, 1.5, -1.2, "#c8f468", "#5a8a22", 0.6); leaf(-0.1, -7.8, 3, 1, -2.7, "#92cc3c", null, 0.55);
    } else if (s === 1) {
      wavy("#9a7040", 1.5, -10); curl("#9a7040", 1.35); vine("#6cd44c", -9);
      leaf(1.2, -3, 3.4, 1.1, -0.3, "#8ee05a", "#2e7a30", 0.5); leaf(-1.2, -7, 3.4, 1.1, -2.8, "#b8f470", "#2e7a30", 0.5); leaf(1.2, -15.6, 3.6, 1.15, -1.25, "#b8f470", "#2e7a30", 0.5);
      flower(3, -12.8, 2.4, "#ff7ab0", "#ffe060", 0.1);
    } else if (s === 2) {
      wavy("#e4f4f0", 1.5, -10); curl("#e4f4f0", 1.35); vine("#4cd0b0", -9);
      leaf(-0.2, -9.6, 4.6, 1.3, -2.55, "#ffffff", "#2c9c88", 0.55); leaf(1.2, -15.8, 4.4, 1.2, -1.05, "#c8fff0", "#2c9c88", 0.55);
      glow(2.4, -13, 6, "rgba(130,225,255,A)", 0.8);
      c.beginPath(); c.moveTo(2.4, -17); c.bezierCurveTo(4, -14.4, 5.6, -13, 5.4, -11.6); c.bezierCurveTo(5.2, -8.6, -0.4, -8.6, -0.6, -11.6); c.bezierCurveTo(-0.8, -13, 0.8, -14.4, 2.4, -17); c.closePath(); paint(rg(3.2, -12.2, 0.4, 4.2, ["#ffffff", "#9ae8ff", "#3c9cdc"]), T.ol, 0.65); circ(3.8, -12.4, 0.7); paint("#ffffff", null);
    } else if (s === 3) {
      wavy("#f0bc3c", 1.7, -11); vine("#8cd048", -9);
      for (const k of [-1, 1]) { limb([[0, -9], [k * 3.4, -12], [k * 3.8, -14.6]], "#f0bc3c", 0.9); leaf(k * 3.8, -14.4, 3.2, 1, k > 0 ? -1.2 : -1.94, "#c4ee6c", "#6a8a1c", 0.5); }
      glow(0, -14.6, 7.6, "rgba(255,220,150,A)", 0.7);
      flower(0, -14.6, 5, "#ff8ac0", "#ffd848", 0, 1.4); flower(0, -14.6, 2.7, "#ffe4f0", "#ffb830", PI / 5, 0.8);
    } else {
      glow(0, -13.6, 9, "rgba(170,255,240,A)", 0.65);
      wavy("#3c8cc8", 1.7, -10); curl("#58c8d8", 1.5); vine("#b4fff0", -9);
      leaf(-0.2, -9.6, 4.8, 1.3, -2.6, "#d8ffff", null, 0.5); leaf(1.6, -16, 4.6, 1.25, -0.95, "#ffc4f4", null, 0.5);
      glow(2.5, -13.2, 6, "rgba(255,200,245,A)", 0.9); star4(2.5, -13.2, 4.8, 0.3); paint("#fff4c8", T.ol, 0.5); circ(2.5, -13.2, 1.1); paint("#ffffff", null);
      for (const [px, py] of [[-1.8, -3.4], [1.9, 1.2], [-1.6, 5], [7.4, -16.4]]) { star4(px, py, 1.5, 0.28); paint("#ffffff", T.ol, 0.3); }
    }
    c.restore();
  }

  function arm(s, sx, sy, hx, hy) {
    const skin = "#ffe0c2";
    limb([[sx, sy], [hx, hy]], skin, 1.45);
    leaf(sx, sy, 3.6, 1.35, Math.atan2(hy - sy, hx - sx), PAL[s].skirt[0], null, 0.55);
    circ(hx, hy, 1.15); paint(skin, T.ol, 0.6);
  }

  // 本體（離屏快取的內容）。pose：0 閒置、1~3 揮杖、4 施放絕招
  function body(s, fr, pose, sel) {
    T = ART.theme || FALLBACK_T;
    const P = PAL[s];
    c.save(); c.scale(P.scale, P.scale);
    groundAura(s, fr);
    const hv = FLOAT[fr] - (pose === 4 ? 1 : 0), sw = SWAY[fr] + (pose ? 0.7 : 0);
    allyRing(10.8 + s * 0.4, sel); shadow(0, 1, 5.6 + s * 0.4 + hv * 0.25, 2.1);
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
    if (pose === 4) { glow(rx, ry + hv * 0.4 - 3, 5.4, "rgba(" + FX[s].bolt + ",A)", 0.9); flower(rx - 0.4, ry + hv * 0.4 - 3.2, 2.6, s === 0 ? "#ffffff" : FX[s].petal, "#ffd848", fr * 0.3); }
    c.restore();
  }

  // ═════ 離屏快取
  const cache = new Map(); let cachePx = 0; const CACHE_MAX = 6e6;
  const BOX = { w: 68, h: 63, ox: 33, oy: 49 };      // 精靈
  const SBOX = { w: 56, h: 52, ox: 28, oy: 43 };     // 樹靈、鹿
  function mkCanvas(w, h) {
    if (typeof document !== "undefined" && document.createElement) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; }
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    return null;
  }
  function qOf(ctx) { const m = ctx.getTransform ? ctx.getTransform() : null; const s = m ? Math.hypot(m.a, m.b) : 1; return Math.min(4, Math.max(1, Math.ceil(s * 2) / 2)); }
  function sprite(key, box, q, fn) {
    const k = key + "@" + q;
    let e = cache.get(k);
    if (e) { cache.delete(k); cache.set(k, e); return e; }
    const W = Math.ceil(box.w * q), H = Math.ceil(box.h * q), cv = mkCanvas(W, H);
    if (!cv) return null;
    const g = cv.getContext("2d"), pc = c, pn = NOFX;
    g.setTransform(q, 0, 0, q, box.ox * q, box.oy * q); g.lineJoin = "round"; g.lineCap = "round";
    c = g;
    try { fn(g, cv); } finally { c = pc; NOFX = pn; }
    e = { cv, box }; cache.set(k, e); cachePx += W * H;
    while (cachePx > CACHE_MAX && cache.size > 1) { const it = cache.entries().next().value; if (it[0] === k) break; cache.delete(it[0]); cachePx -= it[1].cv.width * it[1].cv.height; }
    return e;
  }
  function tinted(key, box, q, fn, col) {
    return sprite(key + "|tint" + col, box, q, (g, cv) => {
      const base = sprite(key + "|nofx", box, q, () => { NOFX = true; fn(); });
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base.cv, 0, 0);
      g.globalCompositeOperation = "source-atop"; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height);
    });
  }
  function blit(ctx, e, x, y, mirror, alpha, kx, ky) {
    if (!e) return;
    const b = e.box, pa = ctx.globalAlpha, sx = (kx || 1) * (mirror ? -1 : 1), sy = ky || 1;
    if (alpha != null && alpha < 1) { if (alpha <= 0) return; ctx.globalAlpha = pa * alpha; }
    if (sx !== 1 || sy !== 1) { ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); ctx.drawImage(e.cv, -b.ox, -b.oy, b.w, b.h); ctx.restore(); }
    else ctx.drawImage(e.cv, x - b.ox, y - b.oy, b.w, b.h);
    ctx.globalAlpha = pa;
  }
  ART.sylphCacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearSylphCache = () => { cache.clear(); cachePx = 0; PS.clear(); };

  // ═════ 即時粒子（小貼圖快取）
  const PS = new Map(), PR = 5;
  function pSprite(type, col, q) {
    const k = type + "|" + col + "@" + q; let e = PS.get(k);
    if (e) return e;
    const W = Math.ceil(PR * 2 * q), cv = mkCanvas(W, W); if (!cv) return null;
    const g = cv.getContext("2d"), pc = c; g.setTransform(q, 0, 0, q, PR * q, PR * q); g.lineJoin = "round"; g.lineCap = "round"; c = g;
    try {
      if (type === "leaf") leaf(-3.2, 0, 6.4, 1.9, 0, col, "rgba(255,255,255,.85)", 0.75);
      else if (type === "petal") leaf(-2.6, 0, 5.2, 2, 0, col, null, 0.6);
      else if (type === "drop") {
        circ(0, 0.4, PR); c.fillStyle = rg(0, 0.4, 0, PR, ["rgba(150,225,255,.6)", "rgba(150,225,255,0)"]); c.fill();
        c.beginPath(); c.moveTo(0, -3.8); c.bezierCurveTo(1.4, -1.4, 2.5, -0.2, 2.3, 1.2); c.bezierCurveTo(2, 3.9, -2, 3.9, -2.3, 1.2); c.bezierCurveTo(-2.5, -0.2, -1.4, -1.4, 0, -3.8); c.closePath(); paint(col, T.ol, 0.7); circ(0.7, 0.9, 0.65); paint("#ffffff", null);
      } else {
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
  // 身邊的葉片光點：每階都有，越高階越多、種類不同
  const ORBIT = [
    [["leaf", "#c8f468", 0.62], ["mote", "220,255,140", 0.62]],
    [["leaf", "#a8f060", 0.74], ["mote", "200,255,150", 0.6], ["petal", "#ff8ab8", 0.62], ["leaf", "#6cd450", 0.66]],
    [["drop", "#8adcff", 0.78], ["mote", "190,255,235", 0.6], ["drop", "#d4f6ff", 0.62], ["leaf", "#e4fff4", 0.64], ["drop", "#8adcff", 0.58]],
    [["petal", "#ff9cc8", 0.78], ["mote", "255,220,130", 0.7], ["leaf", "#d8f060", 0.66], ["petal", "#ffffff", 0.64], ["mote", "255,220,130", 0.55], ["petal", "#ff9cc8", 0.58]],
    [["star", "255,180,245", 0.82], ["leaf", "#9cfff0", 0.76], ["star", "255,235,150", 0.66], ["petal", "#ffc4f4", 0.66], ["star", "160,255,240", 0.62], ["leaf", "#d8c8ff", 0.64], ["star", "255,235,150", 0.5]]
  ];
  function particles(ctx, s, x, y, t, alpha, front, q) {
    const list = ORBIT[s], n = list.length, k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    const R = [11.5, 13, 14, 16, 19][s];
    for (let i = 0; i < n; i++) {
      const [type, col, sz] = list[i], ang = t * (0.85 + s * 0.08) + i * PI2 / n + 0.7, sn = Math.sin(ang);
      if ((sn > 0) !== front) continue;
      const hgt = [10, 4.5, 15, 7.5, 20, 11, 2.5][i % 7] * k + Math.sin(t * 2.1 + i * 1.9) * 1.8;
      pDraw(ctx, pSprite(type, col, q), x + Math.cos(ang) * R * k, y - hgt + sn * 3.6 * k, sz, A * (0.8 + 0.2 * sn), type === "leaf" || type === "petal" ? ang * 1.6 + i : 0);
    }
  }
  // 揮杖：葉片與光點從杖頭往前飛散
  function attackFx(ctx, s, x, y, mir, a, q) {
    const F = FX[s], k = PAL[s].scale, al = Math.min(1, a * 1.6), p = 1 - a, d = mir ? -1 : 1;
    const ang = a > 0.62 ? 0.66 : a > 0.36 ? 1.02 : 0.4, px = x + d * (8.4 + Math.sin(ang) * 13) * k, py = y - (11.4 + Math.cos(ang) * 13) * k;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const R = 3.5 + p * (7 + s);
    const gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, "rgba(255,255,255," + (0.75 * al) + ")"); gr.addColorStop(0.4, "rgba(" + F.bolt + "," + (0.55 * al) + ")"); gr.addColorStop(1, "rgba(" + F.bolt + ",0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, R, 0, PI2); ctx.fill();
    ctx.restore();
    const lf = pSprite("leaf", s >= 3 ? F.petal : s === 2 ? "#d8fff0" : "#b0f060", q), pt = pSprite(s === 4 ? "star" : "mote", F.bolt, q);
    const n = 5 + (s >> 1);
    for (let i = 0; i < n; i++) {
      const g = -1.0 + i * 2.0 / (n - 1), r = 3 + p * (13 + (i % 2) * 5);
      pDraw(ctx, i % 2 ? pt : lf, px + d * Math.cos(g) * r, py + Math.sin(g) * r + p * p * 5, 0.62 + (i % 3) * 0.1, al, d * (g + p * 6));
    }
  }
  // 施放絕招：腳下一圈花朵綻開、花瓣與光點上升
  function castFx(ctx, s, x, y, mir, t, alpha, q) {
    const F = FX[s], k = PAL[s].scale, A = alpha != null && alpha < 1 ? alpha : 1;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.2 + i * 0.5) % 1, R = 7 + ph * 15;
      ctx.beginPath(); ctx.ellipse(x, y + 1, R * k, R * 0.38 * k, 0, 0, PI2); ctx.strokeStyle = "rgba(" + F.bolt + "," + (0.9 * (1 - ph) * A) + ")"; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.restore();
    const bl = pSprite("petal", F.petal, q), mt = pSprite("mote", F.trail, q);
    for (let i = 0; i < 4; i++) {
      const bx = x + [-17, -9, 10, 17][i] * k, by = y + [0, 5, 5, 0][i], gr = Math.min(1, ((t * 1.3 + i * 0.22) % 1) * 2);
      for (let j = 0; j < 5; j++) { const g = j * PI2 / 5 - PI / 2; pDraw(ctx, bl, bx + Math.cos(g) * 2.2 * gr, by + Math.sin(g) * 1.4 * gr, 0.5 * gr, A, g); }
      pDraw(ctx, mt, bx, by, 0.42 * gr, A, 0);
    }
    for (let i = 0; i < 6; i++) { const ph = (t * (0.65 + (i % 3) * 0.1) + i * 0.17) % 1; pDraw(ctx, i % 2 ? mt : bl, x + ([-18, -13, -9.5, 10.5, 14.5, 19][i] + Math.sin(t * 3 + i) * 1.4) * k, y - ph * 31 * k, 0.48 + (i % 3) * 0.1, A * Math.sin(ph * PI), i % 2 ? 0 : t * 3 + i); }
    pDraw(ctx, pSprite("star", F.bolt, q), x + (mir ? -1 : 1) * 13 * k, y - 31 * k, 1.1 + 0.25 * Math.sin(t * 14), A, t * 2);
  }

  function stageOf(o, dflt) {
    if (o.stage != null) return clampS(o.stage);
    if (o.lv != null) return stageFromLv(o.lv);
    return dflt;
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
    const s = stageOf(o, 1), t = +o.t || 0, q = qOf(ctx);
    const fr = Math.floor(t * 2.8) & 3, { pose, a } = poseOf(o), sel = !!o.sel;
    const key = "sy|" + s + "|" + fr + "|" + pose + (sel ? "|s" : ""), draw = () => body(s, fr, pose, sel);
    const yy = y + 5, mir = (o.facing || o.dir || 1) < 0, fx = !o.noFx && !(o.alpha <= 0);
    if (fx) particles(ctx, s, x, yy, t, o.alpha, false, q);
    blit(ctx, sprite(key, BOX, q, draw), x, yy, mir, o.alpha);
    if (o.flash > 0) blit(ctx, tinted(key, BOX, q, draw, "#ffffff"), x, yy, mir, Math.min(1, o.flash) * 0.8 * (o.alpha == null ? 1 : o.alpha));
    if (fx) {
      particles(ctx, s, x, yy, t, o.alpha, true, q);
      if (pose === 4) castFx(ctx, s, x, yy, mir, t, o.alpha, q);
      if (a > 0.05) attackFx(ctx, s, x, yy, mir, a, q);
    }
  };
  ART.sylphTop = stage => [-26, -28, -30, -33, -36][clampS(stage)];

  function iconSetup(canvas, bx, by, bw, bh) {
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, sc = Math.min(W / bw, H / bh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(sc, 0, 0, sc, W / 2 - (bx + bw / 2) * sc, H / 2 - (by + bh / 2) * sc);
    g.lineJoin = "round"; g.lineCap = "round";
    return { g, q: Math.min(4, Math.max(1, Math.ceil(sc * 2) / 2)) };
  }
  ART.sylphIcon = function (canvas, stage, pose) {
    if (!canvas || !canvas.getContext) return;
    const s = clampS(stage), p = pose === "attack" ? 1 : pose === "cast" ? 4 : 0, { g, q } = iconSetup(canvas, -23, -42, 46, 54);
    particles(g, s, 0, 0, 0.2, 1, false, q);
    const pc = c; c = g;
    try { body(s, 0, p, false); } finally { c = pc; }
    particles(g, s, 0, 0, 0.2, 1, true, q);
    g.setTransform(1, 0, 0, 1, 0, 0);
  };

  // ═════════════════════════════ 召喚物：樹靈 ═════════════════════════════
  const TREE = [
    { leaf: ["#b4e85c", "#6cb438"], bud: "#ffffff", bark: ["#c89c64", "#98703c", "#5c4020"], eye: "#b8ff9a" },
    { leaf: ["#84dc58", "#2e9440"], bud: "#ff7ab0", bark: ["#bc8c58", "#885c30", "#4e3018"], eye: "#b8ff9a" },
    { leaf: ["#e4fff2", "#5cc4a4"], bud: "#8adcff", bark: ["#c4bcac", "#8c8070", "#524840"], eye: "#aef4ff" },
    { leaf: ["#f8ec7c", "#78ac30"], bud: "#ff9cc8", bark: ["#d0a058", "#a06c28", "#5c3a10"], eye: "#fff4a0" },
    { leaf: ["#a4fff0", "#3c7cc4"], bud: "#ffc4f4", bark: ["#8c90c8", "#555894", "#2a2a54"], eye: "#e4ffff" }
  ];
  const TREE_K = [0.84, 1.12];   // 一般樹靈／古樹之王
  // pose：0 站立、1 舉枝、2 揮下
  function treeBody(s, fr, pose, king, sel) {
    T = ART.theme || FALLBACK_T;
    const P = TREE[s], b = [0, -0.3, -0.6, -0.3][fr], sw = SWAY[fr] * 0.5;
    c.save(); c.scale(TREE_K[king ? 1 : 0], TREE_K[king ? 1 : 0]);   // 召喚物要比主角、怪物小一號
    if (king && !NOFX) { c.save(); c.globalCompositeOperation = "lighter"; ell(0, 1, 14, 5.4); c.fillStyle = rg(0, 1, 2, 14, ["rgba(255,214,110,.55)", "rgba(255,214,110,0)"]); c.fill(); c.restore(); }
    allyRing(king ? 11.4 : 10.4, sel); shadow(0, 1, 8, 2.8);
    const wood = P.bark[1];
    // 樹枝手臂：左手護在身側、右手（前）可舉起揮下
    const arm_ = (pts, tipAng) => { limb(pts, wood, 2.1); const [ex, ey] = pts[pts.length - 1]; leaf(ex, ey, 4.4, 1.5, tipAng - 0.75, P.leaf[0], null, 0.6); leaf(ex, ey, 4.4, 1.5, tipAng + 0.55, P.leaf[1], null, 0.6); circ(ex, ey, 1.5); paint(P.bark[0], T.ol, 0.65); };
    arm_([[-4, -7.6 + b], [-8, -7 + b], [-9.6, -10 + b - sw * 0.5]], -2.2);
    // 樹根腳
    for (const [pts] of [[[[-3.4, -3], [-5.6, -0.4], [-8, 0.6]]], [[[3.4, -3], [5.6, -0.4], [8, 0.6]]], [[[-1.2, -2], [-2.2, 0.8]]], [[[1.4, -2], [2.6, 0.8]]]]) limb(pts, wood, 2);
    // 樹幹
    const trunk = () => { c.beginPath(); c.moveTo(-4.6, -13 + b); c.quadraticCurveTo(0, -15 + b, 4.6, -13 + b); c.quadraticCurveTo(4.2, -7, 5.8, -1.6); c.quadraticCurveTo(0, 0.6, -5.8, -1.6); c.quadraticCurveTo(-4.2, -7, -4.6, -13 + b); c.closePath(); };
    trunk(); paint(sg3(0, 5.4, P.bark));
    line([[-3.2, -5.4], [-2.6, -3.2], [-3.3, -1.8]], "rgba(40,20,5,.55)", 0.55); line([[3.1, -4.2], [2.4, -2.4]], "rgba(40,20,5,.55)", 0.55);
    // 樹臉（友軍薄荷色發光眼）
    for (const x of [-1.5, 2.2]) { glow(x, -8.8 + b, 2.8, "rgba(170,255,200,A)", 0.55); ell(x, -8.8 + b, 1.3, 1.65); paint("#1c1008", null); ell(x + 0.1, -8.8 + b, 0.8, 1.1); paint(P.eye, null); circ(x + 0.35, -9.3 + b, 0.32); paint("#ffffff", null); }
    line([[-3, -11.3 + b], [-0.7, -10.8 + b]], T.ol, 0.75); line([[1.4, -10.8 + b], [3.7, -11.3 + b]], T.ol, 0.75);
    c.beginPath(); c.moveTo(-0.8, -5.9 + b); c.quadraticCurveTo(0.4, -4.8 + b, 1.7, -5.9 + b); c.strokeStyle = "#2a1408"; c.lineWidth = 0.75; c.stroke();
    // 王冠（古樹之王）：金枝角
    const ty = -17.4 + b;
    if (king) { antler(-4, ty - 2, -1, 3); antler(4, ty - 2, 1, 3); }
    // 樹冠
    const clumps = [[-5.6 - sw * 0.4, ty + 1.8, 3.7], [5.6 - sw * 0.2, ty + 1.8, 3.6], [-2.6 - sw * 0.6, ty - 1.4, 4.3], [2.9 - sw * 0.5, ty - 1.2, 4.1], [0 - sw * 0.3, ty + 2.2, 4]];
    for (const [px, py, a] of [[-8, ty + 1.4, 2.9], [-5, ty - 3.4, -2.35], [0.2, ty - 4.8, -1.45], [5.2, ty - 3, -0.75], [8, ty + 1.4, 0.25]]) leaf(px - sw * 0.5, py, 3.6, 1.35, a, P.leaf[0], null, 0.65);
    union(clumps, P.leaf[1]);
    for (const [px, py, r] of clumps) { circ(px + r * 0.2, py - r * 0.24, r * 0.66); paint(P.leaf[0], null); }
    for (const [px, py] of [[-3.8, ty - 0.2], [1.2, ty - 2.8], [4.4, ty + 1.2], [-0.8, ty + 2.4]]) line([[px, py + 0.9], [px + 1.1, py - 0.5]], "rgba(255,255,255,.5)", 0.5);
    if (s >= 1 || king) { flower(-5.2 - sw * 0.4, ty + 0.4, 2, P.bud, "#ffd848", 0.2, 0.8); flower(3.6 - sw * 0.5, ty - 2.2, 1.7, P.bud, "#ffd848", -0.3, 0.8); }
    else { leaf(0, ty - 5, 3.2, 1.1, -2.4, "#e0ff90", null, 0.5); leaf(0, ty - 5, 3, 1, -0.7, "#e0ff90", null, 0.5); }
    if (s === 4) for (const [px, py] of [[-1.6, ty + 0.6], [6, ty + 2.4], [-6.8, ty + 3]]) { glow(px, py, 2.6, "rgba(220,250,255,A)", 0.7); star4(px, py, 1.7, 0.3); c.fillStyle = "#ffffff"; c.fill(); }
    if (king) { glow(0.2, -13.6 + b, 3.6, "rgba(255,220,120,A)", 0.7); star4(0.2, -13.6 + b, 2.3, 0.34); paint("#ffe488", T.ol, 0.45); }
    // 前手
    if (pose === 1) arm_([[4, -8.4 + b], [8.6, -11.4], [9, -17]], -1.2);
    else if (pose === 2) arm_([[4, -8 + b], [9, -8.4], [12.4, -3.6]], 0.7);
    else arm_([[4, -7.6 + b], [8, -7 + b], [9.6, -10 + b - sw * 0.5]], -0.95);
    c.restore();
  }
  ART.drawTreeSpirit = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o, 0), t = +o.t || 0, q = qOf(ctx), king = !!o.king, sel = !!o.sel;
    const fr = Math.floor(t * 2.6) & 3, a = Math.max(0, Math.min(1, +o.attack || 0)), pose = a > 0.6 ? 1 : a > 0.1 ? 2 : 0;
    const key = "tr|" + s + "|" + fr + "|" + pose + (king ? "|k" : "") + (sel ? "|s" : ""), draw = () => treeBody(s, fr, pose, king, sel);
    const yy = y + 5, mir = (o.facing || o.dir || 1) < 0, fx = !o.noFx && !(o.alpha <= 0);
    const g = o.spawn == null ? 1 : Math.max(0, Math.min(1, +o.spawn));
    // 生長：由矮胖抽高，尾段稍微過頭再回彈
    let kx = 1, ky = 1;
    if (g < 1) { ky = g < 0.75 ? 0.16 + g / 0.75 * 0.98 : 1.14 - (g - 0.75) / 0.25 * 0.14; kx = 0.6 + 0.4 * Math.min(1, g * 1.5); }
    const al = g < 1 ? (o.alpha == null ? 1 : o.alpha) * Math.min(1, 0.35 + g * 2) : o.alpha;
    blit(ctx, sprite(key, SBOX, q, draw), x, yy, mir, al, kx, ky);
    if (o.flash > 0) blit(ctx, tinted(key, SBOX, q, draw, "#ffffff"), x, yy, mir, Math.min(1, o.flash) * 0.8 * (al == null ? 1 : al), kx, ky);
    if (!fx) return;
    const A = al != null && al < 1 ? al : 1;
    if (g < 1) {
      const f = 1 - g;
      ctx.save(); ctx.beginPath(); ctx.ellipse(x, yy + 1, 6 + 13 * g, (6 + 13 * g) * 0.38, 0, 0, PI2); ctx.strokeStyle = "rgba(190,255,130," + (0.95 * f) + ")"; ctx.lineWidth = 1.8 * f + 0.4; ctx.stroke(); ctx.restore();
      const lf = pSprite("leaf", TREE[s].leaf[0], q);
      for (let i = 0; i < 7; i++) { const an = i * PI2 / 7, r = 4 + g * 11; pDraw(ctx, lf, x + Math.cos(an) * r, yy - Math.sin(g * PI) * (6 + (i % 3) * 5) + Math.sin(an) * r * 0.35, 0.68, f * 1.4, an + g * 7); }
    } else {
      const mt = pSprite("mote", s === 4 ? "200,230,255" : "200,255,150", q), k = TREE_K[king ? 1 : 0];
      for (let i = 0; i < (king ? 4 : 2); i++) { const ph = (t * (0.4 + i * 0.07) + i * 0.43) % 1; pDraw(ctx, mt, x + Math.sin(i * 2.6 + t) * 10 * k, yy - ph * 24 * k, 0.42, A * Math.sin(ph * PI), 0); }
    }
  };
  ART.treeSpiritTop = king => king ? -30 : -19;
  ART.treeSpiritIcon = function (canvas, stage, king) {
    if (!canvas || !canvas.getContext) return;
    const k = TREE_K[king ? 1 : 0], { g } = iconSetup(canvas, -16 * k, (king ? -33 : -28) * k, 32 * k, (king ? 39 : 34) * k), pc = c; c = g;
    try { treeBody(clampS(stage), 0, 0, !!king, false); } finally { c = pc; g.setTransform(1, 0, 0, 1, 0, 0); }
  };

  // ═════════════════════════════ 萬獸奔騰：鹿 ═════════════════════════════
  // 步態 4 幀：每組＝[膝 dx, dy, 蹄 dx, dy]（相對髖／肩）
  const GAIT_B = [[-3.4, 2.2, -6.4, 4.2], [-2.8, 3.4, -2.4, 7], [0.6, 3.8, 4.4, 5], [-2.4, 3.8, -0.4, 7.6]];
  const GAIT_F = [[3.6, 2, 6.8, 3.4], [1.8, 3.6, 1.8, 7.6], [2, 3.4, -2.8, 5], [4, 1.8, 4.6, 5.2]];
  const BOB = [-2.4, -0.8, -2.8, -0.4];
  const DEER = [
    { scale: 1.02, coat: ["#f0b878", "#c8844a", "#8a5028"] },
    { scale: 0.9, coat: ["#f8c890", "#d89860", "#9c6434"] },
    { scale: 0.72, coat: ["#ffd0a0", "#e89c5c", "#b06830"] }
  ];
  function deerBody(kind, s, fr) {
    T = ART.theme || FALLBACK_T;
    const D = DEER[kind], b = BOB[fr], tilt = [-0.06, 0.03, 0.09, -0.12][fr];
    c.save(); c.scale(D.scale, D.scale);
    if (!NOFX) { c.save(); c.globalCompositeOperation = "lighter"; ell(0, 1, 13, 4.4); c.fillStyle = rg(0, 1, 1, 13, ["rgba(180,255,140,.45)", "rgba(180,255,140,0)"]); c.fill(); c.restore(); }
    shadow(0, 1, 9.5, 2.4);
    const hipX = -5.6, shX = 4.4, ly = -8.4 + b;
    const leg = (x, y, g, col) => { limb([[x, y], [x + g[0], y + g[1]], [x + g[2], Math.min(0.2, y + g[3])]], col, 1.6); const hx = x + g[2], hy = Math.min(0.2, y + g[3]); ell(hx + 0.2, hy + 0.2, 1.05, 0.8); paint("#3a2414", T.ol, 0.5); };
    // 遠側兩條腿（暗）
    leg(hipX + 1.4, ly, GAIT_B[(fr + 1) & 3], D.coat[2]); leg(shX + 1.4, ly - 0.4, GAIT_F[(fr + 1) & 3], D.coat[2]);
    c.save(); c.translate(0, -10.4 + b); c.rotate(tilt);
    // 尾
    leaf(-7.4, -1.4, 4.6, 1.5, -2.5, "#fff8ec", null, 0.75);
    // 脖子
    c.beginPath(); c.moveTo(2.6, -2.8); c.quadraticCurveTo(6, -5.4, 7.2, -10.4); c.lineTo(10.8, -9); c.quadraticCurveTo(9.8, -2.8, 7.8, 1); c.closePath(); paint(sg3(6.6, 4.4, D.coat));
    ell(0, 0, 8.6, 4.5); paint(lg(0, -4.5, 0, 4.5, D.coat));
    c.beginPath(); c.moveTo(-5.4, 3); c.quadraticCurveTo(0, 5.4, 6.6, 2.4); c.quadraticCurveTo(0.4, 1.6, -5.4, 3); c.closePath(); c.fillStyle = "#fff0d8"; c.fill();
    c.beginPath(); c.moveTo(9.8, -7.6); c.quadraticCurveTo(9.4, -2.6, 7.8, -0.2); c.strokeStyle = "#fff0d8"; c.lineWidth = 1.4; c.stroke();
    ell(-7, 0, 1.7, 2.7); c.fillStyle = "#fff8ec"; c.fill();
    if (kind === 2) for (const [px, py] of [[-4.4, -1.8], [-1.8, -2.6], [0.8, -1.4], [-2.8, 0.2], [3, -2.4]]) { circ(px, py, 0.65); c.fillStyle = "#fff8ec"; c.fill(); }
    // 頭
    const hx = 9.8, hy = -11.4;
    leaf(hx - 1.4, hy - 1.4, 4.8, 1.45, -2.45, D.coat[1], "#ffb8b0", 0.75);
    if (kind === 0) {
      const col = s === 4 ? "#a8fff4" : s >= 3 ? "#ffd04c" : "#f4e0b0";
      for (const [k, dx, lw] of [[-1, -0.9, 1.0], [1, 0.9, 1.25]]) {
        const bx = hx + dx, by = hy - 2.4, ls = [[[0, 0], [k * 1.2 - 1.4, -3.2], [k * 1.2 - 0.6, -6.4], [k * 2.2 + 0.4, -8.6]], [[k * 1.2 - 1.4, -3.2], [k * 2 - 4, -5.4]], [[k * 1.2 - 0.7, -6.2], [k * 1 - 3.2, -8.8]]].map(l => l.map(([px, py]) => [bx + px, by + py * 0.82]));
        for (const l of ls) line(l, T.ol, lw + 1.4); for (const l of ls) line(l, col, lw);
        if (k > 0) { leaf(bx + k * 2.2 + 0.4, by - 7, 2.8, 0.95, -0.7, "#b4ec54", null, 0.45); leaf(bx - 2, by - 4.5, 2.6, 0.9, -2.9, "#8cd848", null, 0.45); if (s >= 3) glow(bx, by - 5, 5, s === 4 ? "rgba(150,255,240,A)" : "rgba(255,215,110,A)", 0.55); }
      }
    }
    c.beginPath(); c.moveTo(hx - 2.8, hy - 0.4); c.quadraticCurveTo(hx - 2, hy - 3.6, hx + 1.2, hy - 2.8); c.quadraticCurveTo(hx + 3.2, hy - 1.4, hx + 5.6, hy - 0.2); c.quadraticCurveTo(hx + 6.4, hy + 1.8, hx + 4.2, hy + 2.4); c.quadraticCurveTo(hx + 0.6, hy + 3.4, hx - 1.8, hy + 2.2); c.closePath(); paint(sg3(hx + 1.4, 4.6, D.coat));
    ell(hx + 3.8, hy + 1.5, 1.9, 0.9, 0.2); c.fillStyle = "#fff0d8"; c.fill();
    circ(hx + 5.7, hy + 0.5, 0.85); paint("#2a1408", null);
    ell(hx + 1, hy - 0.4, 0.9, 1.15); paint("#1c1008", null); circ(hx + 1.3, hy - 0.8, 0.34); paint("#ffffff", null);
    leaf(hx - 2, hy - 1.8, 4.4, 1.35, -2.05, D.coat[0], "#ffb8b0", 0.75);
    if (kind === 1) flower(hx - 0.6, hy - 3.2, 1.8, "#ff9cc8", "#ffd848", 0, 0.8);
    // 肩上的藤環（友軍標記）
    c.beginPath(); c.moveTo(4.2, -3.8); c.quadraticCurveTo(8.2, -1.4, 7.6, 1.6); c.strokeStyle = T.ol; c.lineWidth = 2.2; c.stroke(); c.strokeStyle = "#6cd44c"; c.lineWidth = 1.1; c.stroke();
    flower(7.4, -1.2, 1.5, s === 4 ? "#ffc4f4" : "#ffffff", "#ffd848", 0, 0.7);
    c.restore();
    // 近側兩條腿
    leg(hipX, ly + 0.4, GAIT_B[fr], D.coat[1]); leg(shX, ly, GAIT_F[fr], D.coat[1]);
    c.restore();
  }
  ART.drawDeer = function (ctx, x, y, o) {
    o = o || {};
    const s = stageOf(o, 0), t = +o.t || 0, q = qOf(ctx), kind = Math.max(0, Math.min(2, o.kind | 0)), k = o.scale || 1;
    const fr = Math.floor(t * 10) & 3, key = "dr|" + kind + "|" + (kind === 0 ? s : s === 4 ? 4 : 0) + "|" + fr, draw = () => deerBody(kind, s, fr);
    const yy = y + 5, mir = (o.facing || o.dir || 1) < 0, fx = !o.noFx && !(o.alpha <= 0), A = o.alpha != null && o.alpha < 1 ? o.alpha : 1;
    if (fx) {
      // 身後葉光拖尾
      const d = mir ? 1 : -1, lf = pSprite("leaf", s === 4 ? "#9cfff0" : "#b4ec54", q), mt = pSprite("mote", s === 4 ? "220,190,255" : "200,255,140", q);
      for (let i = 0; i < 5; i++) { const ph = (t * 2.4 + i * 0.2) % 1; pDraw(ctx, i % 2 ? mt : lf, x + d * (8 + ph * 17) * k, yy - (3 + (i * 3.7) % 11) * k + Math.sin(ph * 6 + i) * 1.6, (0.68 - ph * 0.28) * k, A * (1 - ph), i % 2 ? 0 : ph * 7 + i); }
    }
    blit(ctx, sprite(key, SBOX, q, draw), x, yy, mir, o.alpha, k, k);
    if (o.flash > 0) blit(ctx, tinted(key, SBOX, q, draw, "#ffffff"), x, yy, mir, Math.min(1, o.flash) * 0.8, k, k);
  };
  ART.SYLPH_ART_VERSION = "929-sylph-1";
})(typeof window !== "undefined" ? window : globalThis);
