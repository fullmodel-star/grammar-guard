// 外掛：wordbullet（畫面端，只在瀏覽器載入）— 詞彈（2026-11-21 答題雙軌改版）
// ・怪頭上只標目標，題幹和選項一起放在地圖邊的詞彈卡。
// ・點對：字從城堡飛向那隻怪＝暴擊擊倒；點錯：那顆字塊淡掉，不懲罰
// ・學習紀錄：recordAnswer(q, 第一次就點對, "word", true, info)；點錯過才點對記成錯（收錯題本、下次備戰當復仇題）
// ・v3：第一次點對給能量（引擎 ENERGY_GAIN.byKind.word），info 帶 src "word"
(function () {
  if (!window.TGUI || !window.TG || !TG.wbMake) return;
  const U = window.TGUI, esc = U.esc, app = document.getElementById("app"), cv = document.getElementById("cv");

  const css = document.createElement("style");
  css.textContent = `
.wb-bar{position:absolute;z-index:8;display:flex;flex-direction:column;gap:4px;justify-content:center;padding:4px 6px;pointer-events:none;
  background:linear-gradient(#302635,#1b2030);border:1px solid #E1B86A;border-radius:10px;box-shadow:0 2px 8px #0008}
.wb-row{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;gap:5px}
.wb-head{display:flex;align-items:center;gap:6px;min-width:0}
.wb-q{min-width:0;color:#fff6dc;font:800 14px/1.2 system-ui,"Microsoft JhengHei",sans-serif;overflow-wrap:anywhere}
.wb-q i{font-style:normal;display:inline-block;min-width:2.6em;border-bottom:2px solid #F3D494;color:#F3D494}
.wb-tag{flex:none;font-size:13px;font-weight:900;color:#2a1d08;background:#F3D494;border-radius:5px;padding:2px 5px}
.wb-t{pointer-events:auto;min-width:0;min-height:44px;padding:3px 4px;border-radius:8px;border:1px solid #E1B86A;
  background:linear-gradient(#514153,#302737);color:#fff6dc;font:800 15px/1.1 system-ui,"Microsoft JhengHei",sans-serif;overflow-wrap:anywhere;
  box-shadow:0 3px 0 #0c1122,0 0 12px rgba(225,184,106,.35);touch-action:manipulation;transition:opacity .25s,transform .12s}
.wb-t:active{transform:translateY(2px);box-shadow:0 1px 0 #0c1122}
.wb-t.dim{opacity:.22;pointer-events:none;filter:grayscale(1)}
.wb-t.go{background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;transform:translateY(-10px) scale(1.08)}
@media (min-width:900px) and (min-height:560px){.wb-bar{flex-direction:row;align-items:center;gap:8px}.wb-head{flex:1}.wb-row{flex:0 0 48%}}
.wb-bar.side{transform:translateY(-50%);padding:3px 5px;gap:3px}
.wb-bar.side .wb-head{flex-direction:column;align-items:flex-start;gap:3px;min-height:0;overflow:auto;overscroll-behavior:contain;pointer-events:auto}
.wb-bar.side .wb-q{font-size:13px;line-height:1.15}
.wb-bar.side .wb-row{grid-auto-flow:row;flex:none;gap:3px}
.wb-bar.side .wb-t{font-size:14px}
@media (prefers-reduced-motion:reduce){.wb-t{transition:none}}`;
  document.head.appendChild(css);

  const bar = document.createElement("div"); bar.className = "wb-bar hide"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "詞彈"); app.appendChild(bar);
  let curId = null, busy = false, shownAt = 0;
  const recent = [];

  // 出題：關卡題池（依關卡文法點）裡挑短句；無盡模式依波數等級
  function assign(e, G) {
    if (TG.pfOn && TG.pfOn(G)) { e.wbWord = "詞彈"; return; }   // 先備戰再守城：不出句子，引擎自動發射（備戰答對換來的）
    const lv = Math.min(5, 1 + Math.floor(G.wave / 3));
    let src = U.pool || U.qPool(lv);
    let q = TG.wbPick(src, U.rng, U.S.wrongQ, recent);
    if (!q && U.pool) q = TG.wbPick(U.qPool(lv), U.rng, U.S.wrongQ, recent);
    if (!q) { e.wb = null; return; }   // 找不到短句就不掛
    recent.push(q.id); if (recent.length > 30) recent.shift();
    const n = G.stage ? (G.stage.i < 4 ? 2 : 3) : (G.wave < 6 ? 2 : 3);   // 前幾關 2 選 1，之後 3 選 1
    e.wbq = TG.wbMake(q, U.rng, n);
    e.wbWord = e.wbq.right;
  }

  U.add("event", (ev, G) => {
    const e = ev.e;
    if (ev.k === "spawn" && e && e.wb && !e.wbq) { if (beOn()) e._wbDefer = 1; else assign(e, G); }   // Be 小怪題期間不出新句，結束後補
    else if (ev.k === "wbFire") U.beep(660, .08, "triangle", .04);
    else if (ev.k === "wbHit") { U.fx("暴擊！" + (ev.word || ""), ev.x, ev.y - 10, "#ffd75e"); U.beep(1180, .14, "square", .035); }
  });
  U.add("start", () => { curId = null; busy = false; hide(); });
  U.add("end", () => { hide(); });
  U.add("leave", () => hide());   // 放棄這關（G 變 null）時收掉；12-08 程式整理：改聽 leave 通知，不再每 0.3 秒輪詢

  // 11-22（小美 P1）：Be 巨人／魔龍叫出 be 小怪、要玩家點對的那隻時，詞彈整個暫停（字塊列收起、泡泡不畫、不出新句），一次只做一件事
  function beOn() { return !!(U.run && U.run.be); }
  function hide() { if (!bar.classList.contains("hide")) bar.classList.add("hide"); curId = null; }
  function place() {
    const ar = app.getBoundingClientRect(), cr = cv.getBoundingClientRect();
    const wrap = document.getElementById("wrap"), wr = wrap.getBoundingClientRect(), side = Number(wrap.dataset.wbSide) || 0;
    const width = side ? side - 4 : Math.min(wr.width - 12, Math.max(400, cr.width));
    bar.classList.toggle("side", !!side);
    bar.style.width = width + "px";
    bar.style.maxHeight = side ? Math.max(0, wr.height - 8) + "px" : "";
    bar.style.left = (side ? wr.right - ar.left - width - 4 : wr.left - ar.left + (wr.width - width) / 2) + "px";
    bar.style.top = (side ? wr.top - ar.top + wr.height / 2 : cr.bottom - ar.top + 2) + "px";
  }
  function canShow(G) {
    const m = U.sheetMode;
    return G && !G.over && !U.held && !beOn() && (!m || m === "build" || m === "tower") && !document.hidden;
  }
  function render(e) {
    curId = e.id; busy = false; shownAt = performance.now();
    const parts = String(e.wbq.text).split("___");
    const sent = parts.length === 2 ? esc(parts[0]) + "<i>&nbsp;</i>" + esc(parts[1]) : esc(e.wbq.text);
    bar.innerHTML = '<div class="wb-head"><span class="wb-tag">詞彈</span><div class="wb-q">' + sent + '</div></div><div class="wb-row">' + e.wbq.opts.map((o, k) => '<button class="wb-t" data-wb="' + k + '">' + esc(o.t) + '</button>').join("") + '</div>';
    bar.querySelectorAll("[data-wb]").forEach(b => b.addEventListener("pointerdown", ev => { ev.preventDefault(); tapTile(+b.dataset.wb, b); }));
    bar.classList.remove("hide"); place();
  }
  function tapTile(k, btn) {
    const G = U.G; if (!G || busy || !canShow(G)) return;
    const e = G.enemies.find(x => x.id === curId); if (!e || !e.wb || e.wb.fired || !e.wbq) return;
    const o = e.wbq.opts[k]; if (!o) return;
    if (!o.ok) {   // 點錯：只讓這顆淡掉，不懲罰
      TG.wordBullet(G, e.id, false); btn.classList.add("dim"); U.beep(240, .08, "triangle", .025); return;
    }
    const first = e.wb.miss === 0;
    // v3 統一作答紀錄（合約 §3）：學習紀錄與引擎帶同一個 info（kind word、src word、題目欄位、作答秒數）
    const info = TG.wbInfo(e, { sec: Math.round((performance.now() - (shownAt || performance.now())) / 100) / 10 });
    if (!first) info.try = 2;
    if (TG.wordBullet(G, e.id, true, info) !== "fire") return;
    U.recordAnswer(e.wbq.q, first, "word", true, info);
    btn.classList.add("go"); busy = true;
    setTimeout(() => { if (curId === e.id) { curId = null; busy = false; } }, 220);
  }

  // ───── 畫圖：泡泡＋飛字（每一幀都會呼叫，暫停時也會；順便同步字塊列）
  // (x, y)＝泡泡下緣中央；tx＝尾巴指向的 x（預設 x）；flip＝泡泡在怪下面、尾巴朝上
  function bubble(ctx, x, y, w, h, gold, tx, flip) {
    const r = 5; tx = tx == null ? x : Math.max(x - w / 2 + 8, Math.min(x + w / 2 - 8, tx));
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + r, y - h);
    if (flip) { ctx.lineTo(tx - 4, y - h); ctx.lineTo(tx, y - h - 5); ctx.lineTo(tx + 4, y - h); }
    ctx.lineTo(x + w / 2 - r, y - h); ctx.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y - h + r);
    ctx.lineTo(x + w / 2, y - r); ctx.quadraticCurveTo(x + w / 2, y, x + w / 2 - r, y);
    if (!flip) { ctx.lineTo(tx + 4, y); ctx.lineTo(tx, y + 5); ctx.lineTo(tx - 4, y); }
    ctx.lineTo(x - w / 2 + r, y); ctx.quadraticCurveTo(x - w / 2, y, x - w / 2, y - r);
    ctx.lineTo(x - w / 2, y - h + r); ctx.quadraticCurveTo(x - w / 2, y - h, x - w / 2 + r, y - h); ctx.closePath();
    ctx.fillStyle = gold ? "rgba(17,26,42,.94)" : "rgba(17,26,42,.8)"; ctx.fill();
    ctx.lineWidth = gold ? 1.6 : 1; ctx.strokeStyle = gold ? "#E1B86A" : "#6c8296"; ctx.stroke();
  }
  // 泡泡不能進到地圖上緣的保留區（魔王血條、Be 題目、地形標籤、開波細條），手感外掛有提供就照它算
  function topZone(G, run) {
    const J = U.juice;
    if (J && J.waveStripY) return J.waveStripY(G, run) + (J.banner ? 26 : 0);
    return run && run.be ? 42 : 22;
  }
  U.add("drawTop", (ctx, G, run) => {
    const be = beOn();
    if (!be) for (const e of G.enemies) if (e._wbDefer) { e._wbDefer = 0; if (e.wb && !e.wbq && !e.wb.fired) assign(e, G); }
    // 字塊列同步
    const front = TG.wbFront(G);
    if (canShow(G) && front && front.wbq && G.waveActive) { if (front.id !== curId && !busy) render(front); else if (!bar.classList.contains("hide")) place(); }
    else if (!busy) hide();
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const t = performance.now() / 1000;
    const zone = topZone(G, run);
    for (const e of G.enemies) {
      if (be || !e.wb || e.wb.fired || !e.wbq) continue;
      const fly = TG.ENEMIES[e.type].fly, by = e.y - (fly ? 30 : 22);
      if (e === front) {
        const w = 36, h = 18;
        const flip = by - h - 2 < zone;
        const x = Math.max(w / 2 + 3, Math.min(300 - w / 2 - 3, e.x)), y = flip ? e.y + (fly ? 10 : 16) + h : by;
        // 目標光圈
        ctx.strokeStyle = "rgba(243,212,148," + (0.55 + 0.35 * Math.sin(t * 6)) + ")"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(e.x, e.y - (fly ? 8 : 0), 11 + Math.sin(t * 6), 0, 7); ctx.stroke();
        bubble(ctx, x, y, w, h, true, e.x, flip);
        ctx.font = "bold 11px system-ui,sans-serif"; ctx.fillStyle = "#F3D494";
        ctx.fillText("詞彈", x, y - h / 2);
      } else {
        bubble(ctx, e.x, by + 4, 16, 10, false);
        ctx.fillStyle = "#cfdcf0"; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(e.x + k * 4, by - 1, 1.1, 0, 7); ctx.fill(); }
      }
    }
    // 飛字：城堡 → 怪
    const shots = (G.wb && G.wb.shots) || [];
    for (const sh of shots) {
      const tr = sh._tr || (sh._tr = []); tr.push([sh.x, sh.y]); if (tr.length > 7) tr.shift();
      for (let k = 0; k < tr.length; k++) { ctx.fillStyle = "rgba(243,212,148," + (0.08 + 0.1 * k) + ")"; ctx.beginPath(); ctx.arc(tr[k][0], tr[k][1], 2 + k * 0.9, 0, 7); ctx.fill(); }
      ctx.shadowColor = "#ffd75e"; ctx.shadowBlur = 8;
      ctx.font = "bold 12px system-ui,sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = "#2a1d08"; ctx.strokeText(sh.word, sh.x, sh.y);
      ctx.fillStyle = "#ffe9a8"; ctx.fillText(sh.word, sh.x, sh.y); ctx.shadowBlur = 0;
    }
    ctx.restore();
  });
  window.addEventListener("resize", () => { if (!bar.classList.contains("hide")) place(); });

  // ───── 瀏覽器機器人：輪到的怪走到 1/5 路線後依答對率點（點錯就點下一顆）
  window.TGBOT = (window.TGBOT || []).concat((T, G, c, yes) => {
    if (!G || G.over || T.sheetMode || bar.classList.contains("hide")) return false;
    const e = G.enemies.find(x => x.id === curId); if (!e || !e.wbq || e.wb.fired || e.d < G.map.routes[e.r].len * 0.2) return false;
    const btns = [...bar.querySelectorAll("[data-wb]")].filter(b => !b.classList.contains("dim"));
    const right = btns.find(b => e.wbq.opts[+b.dataset.wb].ok), wrong = btns.find(b => !e.wbq.opts[+b.dataset.wb].ok);
    const b = yes() || !wrong ? right : wrong; if (!b) return false;
    b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
    c.wb = (c.wb || 0) + 1; if (b === right) c.wbFire = (c.wbFire || 0) + 1;
    return true;
  });
})();
