// 外掛：review（畫面端）— 過關後先把錯題複習完，才能進下一關（2026-11-29 老闆要求）
// 規則：
//   ・戰鬥中答錯（含第二次機會才答對）的文法與片語題，記下「是在第幾關答錯的」。改錯和排句也收，拼單字（字盾）不收。
//   ・要進「還沒過關的第 N 關」時，第 N 關以前答錯、還沒複習掉的題目要全部第一次就答對；答錯的排到後面再考一次。
//   ・重打同一關、重打過過的關：不擋（只擋「往下一關」）。中途離開：答對的算數，下次接著複習。
//   ・複習答對＝同時從錯題本拿掉；給忍者經驗（和戰鬥答對一樣）。
//   ・12-07b：作答也唸出完整句（和其他答題入口一樣，尊重「朗讀」開關 S.mods.ui.speechOff），並記進家長報告的每日題數（TGPARENT.logAnswer）。擋關規則不變。
// 存檔：S.mods.review = { due: { 題號: 關卡序號（0 起算，取最早那一關） } }。舊存檔沒有這欄＝沒有待複習，不會突然被擋。
(function () {
  "use strict";
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  function store(S) {
    if (!isObj(S.mods)) S.mods = {};
    if (!isObj(S.mods.review)) S.mods.review = {};
    if (!isObj(S.mods.review.due)) S.mods.review.due = {};
    if (!isObj(S.mods.review.forms)) S.mods.review.forms = {};
    return S.mods.review;
  }
  const reviewable = q => !!q && typeof q.q === "string" && Array.isArray(q.o) && (
    q.k === "order" ? q.q.trim().split(/\s+/).length >= 2 :
    q.o.length >= 2 && (q.k === "fix" ? !!q.bad && q.q.includes(q.bad) :
      ["trans","trf","sit"].includes(q.k) || q.q.includes("___")));
  function add(S, q, stageI, kind) {
    if (!S || !reviewable(q) || typeof q.id !== "string" || q.id.indexOf("w:") === 0 || !(stageI >= 0)) return false;
    const { due, forms } = store(S);
    if ((kind === "fix" || kind === "order") && (!q.k || q.k === "fill")) forms[q.id] = kind;
    if (!(q.id in due) || due[q.id] > stageI) due[q.id] = stageI;
    return true;
  }
  // 進第 stageI 關之前要複習的題目（那一關已經過了＝不用）
  function pending(S, stageI, qdb) {
    if (!S || !(stageI > 0) || (S.prog && S.prog[stageI] && S.prog[stageI].stars > 0)) return [];
    prune(S, qdb);
    const due = store(S).due, ids = Object.keys(due).filter(id => due[id] < stageI);
    if (!ids.length) return [];
    const by = new Map(); for (const q of (qdb || [])) if (q && q.id) by.set(q.id, q);
    return ids.map(id => by.get(id)).filter(reviewable);
  }
  // 12-07b：題庫下架／改題號的待複習題（engine.js TG.wrongQFix 只修 S.wrongQ）：oNNN 找得到 coNNN＝改名，其他找不到＝拿掉。
  //   題庫是空的（載入失敗）不動。回傳改了幾筆。
  function prune(S, qdb) {
    if (!S || !Array.isArray(qdb) || !qdb.length) return 0;
    const ids = new Set(); for (const q of qdb) if (q && typeof q.id === "string") ids.add(q.id);
    if (!ids.size) return 0;
    const due = store(S).due; let n = 0;
    for (const k of Object.keys(due)) {
      if (ids.has(k)) continue;
      const nk = /^o\d+$/.test(k) && ids.has("c" + k) ? "c" + k : null;
      if (nk && !(nk in due && due[nk] <= due[k])) due[nk] = due[k];
      delete due[k]; n++;
    }
    return n;
  }
  // 複習時這一題的結果：第一次就答對＝清掉（錯題本一起清），回傳 true；其他＝留著、等一下再考
  // 12-07 C 組：答對的題不直接畢業，移到「驗收中」（mods/srs.js：隔天、3 天後各再考一次）
  // 12-08：答錯（含第二次才答對）＝放回錯題本（原本已畢業或在驗收中的題，複習答錯也要回錯題本；驗收中拿掉）
  function result(S, id, ok, tried) {
    try { const T = globalThis.TG; if (S && T && T.noteSeen) T.noteSeen(S, id); } catch (e) {}   // 12-08（GPT 審查第 8 條）：過關前複習也記做過題
    if (!ok || tried) {
      if (S && typeof id === "string" && id.indexOf("w:") !== 0) {
        if (!isObj(S.wrongQ)) S.wrongQ = {};
        S.wrongQ[id] = 1;
        const R = srsMod(); if (R && R.onAnswer) R.onAnswer(S, id, false);
      }
      return false;
    }
    delete store(S).due[id];
    delete store(S).forms[id];
    const R = srsMod();
    if (R) R.enter(S, id); else if (S.wrongQ) delete S.wrongQ[id];
    return true;
  }
  function srsMod() {
    if (typeof globalThis !== "undefined" && globalThis.TGSRS) return globalThis.TGSRS;
    try { return require("./srs.js"); } catch (e) { return null; }   // node 測試（瀏覽器沒有 require＝丟錯，回 null）
  }

  const LOGIC = { reviewable, add, pending, result, store, prune };
  if (typeof module === "object" && module.exports) module.exports = LOGIC;

  // ════════════════════ 以下只在瀏覽器 ════════════════════
  if (typeof window === "undefined" || typeof document === "undefined" || !window.TGUI || !window.TG) return;
  const W = window, U = W.TGUI, TG = W.TG, esc = U.esc, app = document.getElementById("app");
  const uic = n => (U.uic ? U.uic(n, false) : "");
  const QD = () => (typeof QDB !== "undefined" ? QDB : []);   // eslint-disable-line no-undef
  const WAIT = 3;   // 答錯後幾秒才能按下一題（先看解析，不能連點猜過去）

  const css = document.createElement("style"); css.id = "reviewGateCss";
  css.textContent = `
#ovGate .gt{width:100%;max-width:640px;display:flex;flex-direction:column;gap:12px;text-align:left}
#ovGate h2{text-align:center;display:flex;align-items:center;justify-content:center;gap:8px;margin:0}
#ovGate h2 svg{width:28px;height:28px}
#ovGate .gt-help{color:var(--sub);font-size:15px;line-height:1.6;text-align:center}
#ovGate .gt-help b{color:#F3D494}
#ovGate .gt-bar{height:10px;border-radius:5px;background:#ffffff1c;overflow:hidden}
#ovGate .gt-bar i{display:block;height:100%;background:linear-gradient(90deg,#E1B86A,#ffe9a8);border-radius:5px}
#ovGate .gt-progress{display:grid;gap:6px;color:#F3D494;font-size:14px;font-weight:800}
#ovGate .gt-return{margin:6px 0 0;color:#ffe9a8;font-weight:800}
#ovGate .gt-card{background:linear-gradient(#1a2840,#131f34);border:1px solid rgba(225,184,106,.5);border-radius:16px;padding:14px}
#ovGate .gt-msg{font-size:15px;line-height:1.6}
#ovGate .gt-msg:empty{display:none}
#ovGate .gt-msg .ok{color:var(--ok,#7bd88f);font-weight:800}
#ovGate .gt-msg .bad{color:#ff9a8a;font-weight:800}
#ovGate .gt-ft{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#ovGate .gt-ft button{min-height:52px;flex:0 1 260px}
#ovGate .gt-ft button:disabled{opacity:.45}
.wn-due{display:inline-flex;align-items:center;gap:1px;font-size:12px;font-weight:900;color:#ffb36b}
.wn-due svg{width:14px;height:14px}`;
  document.head.appendChild(css);
  const el = document.createElement("div"); el.className = "ov hide"; el.id = "ovGate"; app.appendChild(el);

  let g = null, timer = 0, pace = null;
  const count = st => (st ? pending(U.S, st.i, QD()).length : 0);
  function block(st) {
    const list = st ? pending(U.S, st.i, QD()) : [];
    if (!list.length) return false;
    // 倒數時可以回地圖，馬上回來仍要等同一段倒數跑完。
    if (!pace?.active || !pace.tick(el, null)) pace = U.qcard?.createPace();
    g = { st, queue: list.map(q => q.id), total: list.length, pace };
    U.show(null); el.classList.remove("hide");
    nextQ();   // 倒數中也先把題目排出來（12-06：倒數時題目留著、只鎖選項）
    if (pace?.active) pauseReading();
    return true;
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function close() { stopTimer(); g?.card?.unbind(); g = null; el.classList.add("hide"); el.innerHTML = ""; }
  function nextQ() {
    if (!g || (g.pace?.active && g.card)) return;
    stopTimer();
    const by = new Map(QD().map(q => [q.id, q]));
    g.card?.unbind();
    g.q = null; g.card = null; g.tried = false; g.done = false; g.msg = ""; g.wait = 0;
    while (g.queue.length && !g.card) {
      const id = g.queue.shift(), q = TG.reviewSource(U.S, by.get(id)); if (!q) continue;
      const card = TG.reviewCard(U, q);
      if (card && card.ok) { g.q = q; g.card = card; g.t0 = performance.now(); g.paceT0 = undefined; }
      else { delete store(U.S).due[id]; U.save(); }   // 畫不出來的題不能把孩子卡住
    }
    render();
  }
  function render() {
    if (!g) return;
    const left = g.queue.length + (g.card && !g.done ? 1 : 0), done = Math.max(0, g.total - left);   // 答完這題後：清掉的不算、沒清掉的已經排回 queue
    const head = '<h2>' + uic("book") + '先複習，再出發</h2>';
    const bar = '<div class="gt-progress"><span id="gt-progress-label">完成 ' + done + '／' + g.total + '</span><div class="gt-bar" role="progressbar" aria-labelledby="gt-progress-label" aria-valuemin="0" aria-valuemax="' + g.total + '" aria-valuenow="' + done + '"><i style="width:' + Math.round(done / g.total * 100) + '%"></i></div></div>';
    const back = '<button type="button" class="big ghost" data-rv="back">' + uic("back") + '回地圖</button>';
    let h;
    const cool = !!g.pace?.active;
    if (cool && !g.card) {
      h = head + bar + '<div class="gt-card">' + g.pace.html() + '</div><div class="gt-ft">' + back + '</div>';
    } else if (!g.card) {
      h = head + '<div class="gt-help"><b>全部答對了！</b>剛剛 ' + g.total + ' 題錯題都複習完成。</div>' + bar +
        '<div class="gt-ft"><button type="button" class="big" data-gt="go">' + uic("next") + '前往第 ' + (g.st.i + 1) + ' 關</button>' + back + '</div>';
    } else {
      h = head + '<div class="gt-help">第一次就答對，這題才算完成。<br>回來可以繼續複習。</div>' + bar +
        '<div class="gt-card"><div class="gt-q">' + g.card.html + '</div></div><div class="gt-msg" aria-live="polite">' + g.msg + '</div>' +
        '<div class="gt-ft">' + (g.done ? '<button type="button" class="big" data-gt="next"' + (g.wait > 0 || cool ? ' disabled' : '') + '>' + nextLabel() + '</button>' : '') + back + '</div>';
    }
    el.innerHTML = '<div class="gt">' + h + '</div>';
    if (U.paintIcons) U.paintIcons(el);
    if (g.card) {
      g.card.bind(el.querySelector(".gt-q"), i => pick(i));
      if (g.done) g.card.reveal(g.pick);
      else for (const i of g.card.gone) g.card.mark(i, "gone");
      if (cool) g.pace.apply(g.card);   // 題目、中文、提示留著，只鎖選項＋倒數
    }
  }
  const nextLabel = () => g.wait > 0 ? "先看解析（" + g.wait + "）" : (g.queue.length ? "下一題" : "完成");
  const again = '<p class="gt-return">看完解析，這題會排到最後再考</p>';
  function pick(i) {
    if (!g || !g.card || g.done || g.pace?.active) return;
    const o = g.card.opts[i]; if (!o) return;
    const paused = g.pace?.attempt(g, !!o.ok);
    if (!o.ok && !g.tried && U.qcard.canRetry(g.card)) {
      g.tried = true; g.card.mark(i, "gone"); g.msg = again + U.qcard.retry(g.q, o.t); g.card.say("");
      const m = el.querySelector(".gt-msg"); if (m) m.innerHTML = g.msg;
      U.beep && U.beep(260, .15, "triangle", .04);
      if (paused) pauseReading();
      return;
    }
    g.done = true; g.pick = i; g.ok = !!o.ok;
    try { W.TGPARENT && W.TGPARENT.logAnswer && W.TGPARENT.logAnswer(g.q, !!o.ok && !g.tried); } catch (e) {}   // 12-07b：記進每日題數（第一次就答對才算答對）
    const cleared = result(U.S, g.q.id, !!o.ok, g.tried);
    TG.spacedAnswer(U.S, g.q, cleared);
    if (cleared) {
      g.msg = '<span class="ok">答對了！</span>';
      try { W.Ninja && W.Ninja.gain && W.Ninja.gain(10, "towerguard", { correct: 1 }); } catch (e) {}
      U.beep && U.beep(880, .12, "triangle", .04);
    } else {
      g.queue.push(g.q.id);   // 排到最後再考一次
      g.msg = (o.ok ? '<span class="ok">第二次答對了！</span>' : '<span class="bad">不對喔。</span>') + again;
    }
    g.msg += TG.reviewExplain(U, g.q, o.ok ? null : o.t, { answer: !o.ok });
    try { U.qcard.speakQ && U.qcard.speakQ(g.q); } catch (e) {}   // 12-07b：答完唸出完整句（qcard 內部會看「朗讀」開關）
    U.save();
    g.wait = cleared ? 0 : WAIT;
    if (paused) { pauseReading(); return; }
    render();
    startFeedback();
  }
  function pauseReading() {
    stopTimer();
    render();
    timer = setInterval(() => {
      if (g.pace.tick(el, g.card ? g : null)) return;
      stopTimer();
      if (!g.card) { nextQ(); return; }
      render();
      startFeedback();
    }, 100);
  }
  function startFeedback() {
    if (g.wait > 0) timer = setInterval(() => {
      if (!g) return stopTimer();
      g.wait--; const b = el.querySelector('[data-gt="next"]');
      if (b) { b.textContent = nextLabel(); b.disabled = g.wait > 0; }
      if (g.wait <= 0) stopTimer();
    }, 1000);
    const b = el.querySelector('[data-gt="next"]'); if (b) try { b.scrollIntoView({ block: "nearest" }); if (!b.disabled) b.focus({ preventScroll: true }); } catch (e) {}
  }
  el.addEventListener("click", ev => {
    if (!g) return;
    if (ev.target.closest('[data-rv="back"]')) { close(); U.openWorld(); return; }
    const b = ev.target.closest("[data-gt]"); if (!b || b.disabled) return;
    if (b.dataset.gt === "next") nextQ();
    else if (b.dataset.gt === "go") { const st = g.st; close(); U.openBrief(st); }
  });

  U.add("answer", (q, ok, kind, G, run) => {
    if (!reviewable(q)) return;
    const sprint = G?.sprint || run?.extra?.sprint;
    const origin = sprint && run?.sprintOrigins?.[q.id];
    TG.spacedAnswer(U.S, q, ok, origin);
    if (!ok && q.gp && run && !sprint) {
      const queue = run.transfer ||= [];
      if (!queue.some(x => x.gp === q.gp)) queue.push({gp:q.gp, sk:q.sk, id:q.id, after:run.qTotal+3});
    }
    if (!ok && G?.stage && !sprint) add(U.S, q, G.stage.i, kind);
  });
  // 同局先穿插三題，再以新句驗證。只從本關可用的題型抽，不取代指定的魔王題。
  U.add("qsrc", (src, opts) => {
    const r = U.run, queue = r?.transfer;
    if (!queue?.length || !["camp","panel"].includes(opts?.use) || opts.gpPref) return src;
    const next = queue[0];
    if (r.qTotal < next.after) return src;
    queue.shift();
    const group = src.filter(q=>q.gp===next.gp && q.id!==next.id && !r.recent.includes(q.id) && TG.kindOk(q,opts.use));
    const same = next.sk ? group.filter(q=>q.sk===next.sk) : [];
    return same.length ? same : group.length ? group : src;
  });
  // 世界地圖：下一關旁邊標「要先複習幾題」
  U.add("worldNode", st => {
    const prev = st.i > 0 && U.S.prog[st.i - 1];
    if (!prev || !(prev.stars > 0)) return "";
    const n = count(st);
    return n ? '<span class="wn-due" title="進這一關前要先複習 ' + n + ' 題">' + uic("book") + n + '</span>' : "";
  });

  U.review = { block, count, close };
})();
