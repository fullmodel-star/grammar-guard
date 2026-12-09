// 外掛：gatequiz（畫面端）— 複習挑戰：第三大陸門檻補分（2026-12-09 第 6 批）
// 為什麼：外部評審（GPT、Gemini 模擬）發現答對 65% 的孩子全破第二大陸後，重打、升級、裝備都補不到 75% 門檻，也看不到路。
// 規則（數字在 engine.js TG.GATE_QUIZ；邏輯 TG.gateQuizState／gateQuizPick／gateQuizResult，node 可測）：
//   ・第二大陸全破、但平均答對率不到 75% 時，地圖上方的門檻卡和全破紀念畫面會出現「複習挑戰」按鈕。
//   ・一次 10 題第二大陸的選擇題（3 題出自答對率最低的關）；第一次就答對 ≥7 題＝通過 → 門檻補 1 個百分點，最多補 8，每天最多通過 3 次。
//     沒通過不扣今天的次數；答錯的題照樣進錯題本（第二次機會答對也算錯，跟過關前複習一樣）。
//   ・答對給忍者經驗（和戰鬥答對一樣），作答記進家長報告每日題數（TGPARENT.logAnswer）、做過題（TG.noteSeen）。
//   ・開放後（或一開始就夠）按鈕不出現；補分不影響關卡紀錄、星星、經驗。
// 畫面入口：index.html 的 contGateHtml／finNextHtml 畫 data-gq＝大陸序號 的按鈕，這裡用 document 層的點擊接手。
// 存檔：S.gateQ（engine.js TG.gateQData）。今天＝本機日期（mods/srs.js 的 today）。
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined" || !window.TGUI || !window.TG) return;
  const W = window, U = W.TGUI, TG = W.TG, esc = U.esc, app = document.getElementById("app");
  if (!TG.gateQuizPick) return;
  const uic = n => (U.uic ? U.uic(n, false) : "");
  const QD = () => (typeof QDB !== "undefined" ? QDB : []);   // eslint-disable-line no-undef
  const pad = n => (n < 10 ? "0" : "") + n;
  const today = () => (W.TGSRS && W.TGSRS.today) ? W.TGSRS.today() : (d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()))(new Date());
  const pct = x => x === null || x === undefined ? "—" : Math.floor(x * 100 + 1e-9) + "%";
  const WAIT = 3;   // 答錯後幾秒才能按下一題（先看解析）

  const css = document.createElement("style"); css.id = "gateQuizCss";
  css.textContent = `
#ovGQ .gt{width:100%;max-width:640px;display:flex;flex-direction:column;gap:12px;text-align:left}
#ovGQ h2{text-align:center;display:flex;align-items:center;justify-content:center;gap:8px;margin:0}
#ovGQ h2 svg{width:28px;height:28px}
#ovGQ .gt-help{color:var(--sub);font-size:15px;line-height:1.6;text-align:center}
#ovGQ .gt-help b{color:#F3D494}
#ovGQ .gq-dots{display:flex;gap:5px;justify-content:center;flex-wrap:wrap}
#ovGQ .gq-dots i{width:22px;height:10px;border-radius:5px;background:#ffffff1c}
#ovGQ .gq-dots i.ok{background:linear-gradient(90deg,#7bd88f,#b9f0c4)}
#ovGQ .gq-dots i.bad{background:#ff9a8a88}
#ovGQ .gq-dots i.cur{outline:2px solid #E1B86A}
#ovGQ .gq-goal{text-align:center;color:#F3D494;font-size:14px;font-weight:800}
#ovGQ .gt-card{background:linear-gradient(#1a2840,#131f34);border:1px solid rgba(225,184,106,.5);border-radius:16px;padding:14px}
#ovGQ .gt-msg{font-size:15px;line-height:1.6}
#ovGQ .gt-msg:empty{display:none}
#ovGQ .gt-return{margin:6px 0 0;color:#ffe9a8;font-weight:800}
#ovGQ .gt-msg .ok{color:var(--ok,#7bd88f);font-weight:800}
#ovGQ .gt-msg .bad{color:#ff9a8a;font-weight:800}
#ovGQ .gq-res{background:linear-gradient(#1a2840,#131f34);border:1px solid rgba(225,184,106,.5);border-radius:16px;padding:16px;text-align:center;display:flex;flex-direction:column;gap:8px;font-size:15px;line-height:1.6}
#ovGQ .gq-res b.gq-big{font-size:22px;color:#F3D494;font-family:var(--serif)}
.wm-gate button[data-gquiz]{display:inline-flex;align-items:center;gap:6px}.wm-gate button[data-gquiz] svg{width:18px;height:18px;flex:none}
.fin-next button[data-gquiz] svg{width:22px;height:22px}
#ovGQ .gq-meter{height:14px;border-radius:7px;background:#ffffff1c;overflow:hidden;position:relative}
#ovGQ .gq-meter i{position:absolute;top:0;bottom:0;left:0;border-radius:7px}
#ovGQ .gq-meter i.a{background:#8fa6e8}
#ovGQ .gq-meter i.b{background:linear-gradient(90deg,#E1B86A,#ffe9a8)}
#ovGQ .gq-meter s{position:absolute;top:-3px;bottom:-3px;width:3px;background:#fff;border-radius:2px}
#ovGQ .gt-ft{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#ovGQ .gt-ft button{min-height:52px;flex:0 1 260px}
#ovGQ .gt-ft button:disabled{opacity:.45}`;
  document.head.appendChild(css);
  const el = document.createElement("div"); el.className = "ov hide"; el.id = "ovGQ"; app.appendChild(el);

  let g = null, timer = 0, lastIds = new Set();
  const Q = () => TG.GATE_QUIZ;
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function close() { stopTimer(); g = null; el.classList.add("hide"); el.innerHTML = ""; }

  // 門檻的一行說明（地圖門檻卡、全破畫面、結果頁共用）：關卡平均＋複習補分＝合計／要多少
  function sumLine(u) {
    return "關卡平均 " + pct(u.acc) + (u.bonus > 0 ? "＋複習補分 " + Math.round(u.bonus * 100) + "%＝" + pct((u.acc || 0) + u.bonus) : "") + "／要 " + Math.round(u.need * 100) + "%";
  }
  function meter(u) {
    const a = Math.max(0, Math.min(1, u.acc || 0)), b = Math.max(0, Math.min(1 - a, u.bonus || 0)), lo = 0.5, sc = x => Math.max(0, Math.min(100, (x - lo) / (1 - lo) * 100));   // 只畫 50%～100%，差距才看得出來
    return '<div class="gq-meter" aria-hidden="true"><i class="b" style="width:' + sc(a + b) + '%"></i><i class="a" style="width:' + sc(a) + '%"></i><s style="left:calc(' + sc(u.need) + '% - 1px)"></s></div>';
  }

  function open(c) {
    c = c | 0;
    const st = TG.gateQuizState(U.S, c, today());
    if (st.why === "open") { U.toast && U.toast("已經開放了！"); return false; }
    if (!st.can) { g = { c, qs: [], k: 0, res: [], phase: "info", st }; show(); render(); return true; }
    const qs = TG.gateQuizPick(U.S, c, QD(), U.rng || Math.random, lastIds);
    if (qs.length < Q().n) { U.toast && U.toast("題目不夠，晚點再試"); return false; }
    lastIds = new Set(qs.map(q => q.id));
    g = { c, qs, k: -1, res: [], phase: "q", pace: U.qcard && U.qcard.createPace ? U.qcard.createPace() : null };
    show(); nextQ();
    return true;
  }
  function show() {
    for (const id of ["ovMenu", "ovWorld", "ovBrief", "ovEnd", "ovFinale"]) { const e = document.getElementById(id); if (e) e.classList.add("hide"); }
    el.classList.remove("hide");
  }
  function nextQ() {
    if (!g) return;
    stopTimer();
    g.k++; g.card = null; g.tried = false; g.done = false; g.msg = ""; g.wait = 0;
    while (g.k < g.qs.length) {
      const card = U.qcard.render(g.qs[g.k], {});
      if (card && card.ok) { g.card = card; g.q = g.qs[g.k]; g.t0 = performance.now(); g.paceT0 = undefined; break; }
      g.qs.splice(g.k, 1);   // 畫不出來的題換掉（不算錯）
      const more = TG.gateQuizPick(U.S, g.c, QD(), U.rng || Math.random, new Set(g.qs.map(q => q.id))).find(q => !g.qs.some(x => x.id === q.id));
      if (more) g.qs.push(more);
    }
    if (!g.card) { finish(); return; }
    render();
  }
  function dots() {
    return '<div class="gq-dots" aria-hidden="true">' + g.qs.map((q, i) => '<i class="' + (i < g.res.length ? (g.res[i] ? "ok" : "bad") : i === g.k ? "cur" : "") + '"></i>').join("") + '</div>';
  }
  function render() {
    if (!g) return;
    const C = TG.CONTINENTS[g.c] || {}, P = Q();
    const head = '<h2>' + uic("book") + '複習挑戰</h2>';
    const back = '<button type="button" class="big ghost" data-gqb="back">' + uic("back") + '回地圖</button>';
    let h;
    if (g.phase === "info") {
      const st = g.st, u = TG.contUnlock(U.S, g.c);
      const why = st.why === "cap" ? "複習補分已經補滿 " + P.cap + "% 了。接下來重打答對率最低的關，把關卡平均拉高吧！" :
        st.why === "day" ? "今天已經通過 " + P.perDay + " 次了，明天再來！（也可以先重打答對率最低的關）" :
        st.why === "locked" ? "先把" + esc((TG.CONTINENTS[g.c - 1] || {}).name || "前一塊大陸") + "的每一關都過關，才能做複習挑戰。" : "現在不能挑戰。";
      h = head + '<div class="gq-res"><span>' + esc(sumLine(u)) + '</span>' + meter(u) + '<span>' + why + '</span></div><div class="gt-ft">' + back + '</div>';
    } else if (g.phase === "end") {
      const r = g.result, u = TG.contUnlock(U.S, g.c), right = g.res.filter(Boolean).length;
      const head2 = r.passed ? (r.gained ? '<b class="gq-big">通過！門檻 +' + r.gained + '%</b><span>答對 ' + right + '／' + g.res.length + ' 題</span>' : '<b class="gq-big">通過！</b><span>' + (r.pts >= P.cap ? "複習補分已經補滿了。" : "今天的補分次數用完了，明天再來。") + '</span>')
        : '<b class="gq-big">答對 ' + right + '／' + g.res.length + '</b><span>要答對 ' + P.pass + ' 題才算通過。答錯的題已經放進錯題本，再試一次吧！</span>';
      const go = r.open ? '<span>' + esc(C.em + " " + C.name) + ' 開放了！</span>' : '<span>還差 <b>' + u.short + '</b> 個百分點' + (r.pts < P.cap ? "（今天還能通過 " + r.left + " 次）" : "") + '</span>';
      const again = !r.open && TG.gateQuizState(U.S, g.c, today()).can ? '<button type="button" class="big" data-gqb="again">' + uic("next") + '再挑戰一次</button>' : "";
      const goBtn = r.open ? '<button type="button" class="big" data-gqb="go">' + uic("next") + '前往' + esc(C.name) + '</button>' : "";
      h = head + dots() + '<div class="gq-res" role="status">' + head2 + '<span>' + esc(sumLine(u)) + '</span>' + meter(u) + go + '</div><div class="gt-ft">' + goBtn + again + back + '</div>';
    } else {
      const cool = !!(g.pace && g.pace.active);
      h = head + '<div class="gt-help">' + P.n + ' 題裡<b>第一次就答對 ' + P.pass + ' 題</b>，' + esc(C.name || "") + '門檻就 +' + P.pts + '%</div>' + dots() +
        '<div class="gq-goal">第 ' + (g.k + 1) + '／' + g.qs.length + ' 題・已答對 ' + g.res.filter(Boolean).length + ' 題</div>' +
        '<div class="gt-card"><div class="gt-q">' + g.card.html + '</div></div><div class="gt-msg" aria-live="polite">' + g.msg + '</div>' +
        '<div class="gt-ft">' + (g.done ? '<button type="button" class="big" data-gqb="next"' + (g.wait > 0 || cool ? ' disabled' : '') + '>' + nextLabel() + '</button>' : '') + back + '</div>';
    }
    el.innerHTML = '<div class="gt">' + h + '</div>';
    if (U.paintIcons) U.paintIcons(el);
    if (g.phase === "q" && g.card) {
      g.card.bind(el.querySelector(".gt-q"), i => pick(i));
      if (g.done) g.card.reveal(g.pick);
      else for (const i of (g.card.gone || [])) g.card.mark(i, "gone");
      if (g.pace && g.pace.active) g.pace.apply(g.card);
    }
  }
  const nextLabel = () => g.wait > 0 ? "先看解析（" + g.wait + "）" : (g.k + 1 < g.qs.length ? "下一題" : "看結果");
  function pick(i) {
    if (!g || !g.card || g.done || (g.pace && g.pace.active)) return;
    const o = g.card.opts[i]; if (!o) return;
    const paused = g.pace ? g.pace.attempt(g, !!o.ok) : false;
    if (!o.ok && !g.tried && U.qcard.canRetry && U.qcard.canRetry(g.card)) {
      g.tried = true; g.card.mark(i, "gone"); g.msg = '<p class="gt-return">第二次答對不算通過的題數，但可以學起來</p>' + U.qcard.retry(g.q, o.t); g.card.say("");
      const m = el.querySelector(".gt-msg"); if (m) m.innerHTML = g.msg;
      U.beep && U.beep(260, .15, "triangle", .04);
      if (paused) pauseReading();
      return;
    }
    g.done = true; g.pick = i;
    const first = !!o.ok && !g.tried, S = U.S, id = g.q.id;
    g.res.push(first);
    try { W.TGPARENT && W.TGPARENT.logAnswer && W.TGPARENT.logAnswer(g.q, first); } catch (e) {}
    try { TG.noteSeen && TG.noteSeen(S, id); } catch (e) {}
    try { W.TGSRS && W.TGSRS.onAnswer && W.TGSRS.onAnswer(S, id, first); } catch (e) {}
    if (first) {
      if (S.wrongQ) delete S.wrongQ[id];
      try { W.Ninja && W.Ninja.gain && W.Ninja.gain(10, "towerguard", { correct: 1 }); } catch (e) {}
      g.msg = '<span class="ok">答對了！</span>';
      U.beep && U.beep(880, .12, "triangle", .04);
    } else {
      if (!S.wrongQ || typeof S.wrongQ !== "object") S.wrongQ = {};
      S.wrongQ[id] = 1;
      g.msg = o.ok ? '<span class="ok">第二次答對了！</span>（這題放進錯題本）' : '<span class="bad">不對喔。</span>（這題放進錯題本）';
    }
    g.msg += U.qcard.explain(g.q, o.ok ? null : o.t, { answer: !o.ok });
    try { U.qcard.speakQ && U.qcard.speakQ(g.q); } catch (e) {}
    U.save();
    g.wait = first ? 0 : WAIT;
    if (paused) { pauseReading(); return; }
    render(); startFeedback();
  }
  function pauseReading() {
    stopTimer(); render();
    timer = setInterval(() => {
      if (!g || g.pace.tick(el, g.card ? g : null)) return;
      stopTimer(); render(); startFeedback();
    }, 100);
  }
  function startFeedback() {
    if (g.wait > 0) timer = setInterval(() => {
      if (!g) return stopTimer();
      g.wait--; const b = el.querySelector('[data-gqb="next"]');
      if (b) { b.textContent = nextLabel(); b.disabled = g.wait > 0; }
      if (g.wait <= 0) stopTimer();
    }, 1000);
    const b = el.querySelector('[data-gqb="next"]'); if (b) try { b.scrollIntoView({ block: "nearest" }); if (!b.disabled) b.focus({ preventScroll: true }); } catch (e) {}
  }
  function finish() {
    const right = g.res.filter(Boolean).length;
    g.result = TG.gateQuizResult(U.S, g.c, right, g.res.length, today());
    g.phase = "end"; U.save();
    if (g.result.gained) U.beep && U.beep(1046, .2, "triangle", .05);
    render();
  }
  el.addEventListener("click", ev => {
    if (!g) return;
    const b = ev.target.closest("[data-gqb]"); if (!b || b.disabled) return;
    const k = b.dataset.gqb, c = g.c;
    if (k === "back") { close(); U.openWorld(); }
    else if (k === "next") { if (g.k + 1 < g.qs.length) nextQ(); else finish(); }
    else if (k === "again") { close(); open(c); }
    else if (k === "go") { close(); U.openWorld(); const t = document.querySelector('#wmGate [data-cont="' + c + '"]') || document.querySelector('#wmCont [data-cont="' + c + '"]'); if (t) t.click(); }   // 跟地圖門檻卡的「前往」一樣（第一次進去會先看旁白）
  });
  // 入口：地圖門檻卡、全破紀念畫面的 data-gq 按鈕
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("[data-gquiz]"); if (!b || b.disabled) return;
    ev.preventDefault(); open(+b.dataset.gquiz);
  });

  U.gateQuiz = { open, close, sumLine, get cur() { return g; } };
})();
