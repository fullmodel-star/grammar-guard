// 外掛：parent（畫面端）— 家長視角：每日遊玩時間提醒、學習報告「最近 7 天」（2026-12-07 提分改善 A 組）
// 規則：
//   ・記這台裝置每天實際在「戰鬥／營地答題／錯題本練習／過關前複習」的秒數（暫停選單、切到背景、提醒卡、教學卡開著都不算），日期用本機日期 YYYY-MM-DD。
//   ・12-07b：每日題數／答對算所有答題入口：戰鬥、營地、邊打邊答、每日一關（answer 掛勾）＋錯題本練習、今日驗收、過關前複習（logAnswer）。
//   ・主選單設定「每日遊玩提醒」：關／20／30／45／60 分鐘（預設關）。今天玩超過設定值時，只在「營地剛打開（還沒答題）」
//     「波與波之間（沒有任何題目面板）」或「回到主選單」跳一張提醒卡；同一天之後每多 15 分鐘最多再提醒一次。
//     絕不在答題中、怪物行進中跳出。提醒卡開著時遊戲暫停（TGUI.hold），營地的作答倒數也會停。
//   ・答題紀錄走 TGUI 的 answer 掛勾（index.html recordAnswer → uiAll("answer")），不改答題主流程。
//   ・已複習掉：錯題本 S.wrongQ 裡的題目消失一題（戰鬥中答對、錯題本練習答對）就算一題。
// 存檔：S.mods.parent = { limit: 0|20|30|45|60, days: { "YYYY-MM-DD": { sec, q, ok, gps:{G01:n}, gpw:{G01:答錯數}, rem:上次提醒時的秒數, fx:當天複習掉幾題 } }, fixed: 累計複習掉 }
//   舊存檔沒有這欄＝當空的；只保留最近 60 天。
// 隔天驗收（C 組 S.mods.srs）只讀不寫：hist 有近 7 天資料才顯示答對率；passed 是數字才顯示「已真正學會」。
// 純邏輯在 LOGIC（node 測試 test/parent.test.js）。
(function () {
  "use strict";
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const LIMITS = [0, 20, 30, 45, 60];
  const REPEAT = 15 * 60;   // 同一天：每多 15 分鐘最多再提醒一次
  const KEEP_DAYS = 60;
  const pad = n => (n < 10 ? "0" : "") + n;
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function shiftKey(key, n) { const [y, m, d] = key.split("-").map(Number); return dayKey(new Date(y, m - 1, d + n)); }
  const num = v => (typeof v === "number" && isFinite(v) && v > 0 ? v : 0);

  function data(S) {
    if (!S) return null;
    if (!isObj(S.mods)) S.mods = {};
    let P = S.mods.parent;
    if (!isObj(P)) P = S.mods.parent = {};
    if (!LIMITS.includes(P.limit)) P.limit = 0;
    if (!isObj(P.days)) P.days = {};
    P.fixed = num(P.fixed);
    return P;
  }
  function day(P, key) {
    let d = P.days[key];
    if (!isObj(d)) d = P.days[key] = {};
    d.sec = num(d.sec); d.q = num(d.q); d.ok = num(d.ok);
    if (!isObj(d.gps)) d.gps = {};
    if (!isObj(d.gpw)) d.gpw = {};
    return d;
  }
  function prune(P, today) {
    const cut = shiftKey(today, -KEEP_DAYS);
    for (const k of Object.keys(P.days)) if (!/^\d{4}-\d\d-\d\d$/.test(k) || k < cut) delete P.days[k];
  }
  function addSec(P, key, sec) { if (!(sec > 0)) return; const d = day(P, key); d.sec = Math.round((d.sec + sec) * 10) / 10; }
  function addAnswer(P, key, gp, ok) {
    const d = day(P, key); d.q++; if (ok) d.ok++;
    if (gp) { d.gps[gp] = (d.gps[gp] || 0) + 1; if (!ok) d.gpw[gp] = (d.gpw[gp] || 0) + 1; }
  }
  function addFixed(P, key, n) { if (!(n > 0)) return; P.fixed += n; const d = day(P, key); d.fx = num(d.fx) + n; }
  // 12-08 第四輪評測（家長視角）：同一題反覆進出錯題本只算一次（P.fxIds 記已算過的題號）；回傳這次新算的題數
  function addFixedIds(P, key, ids) {
    if (!isObj(P.fxIds)) P.fxIds = {};
    let n = 0; for (const id of ids || []) if (!P.fxIds[id]) { P.fxIds[id] = 1; n++; }
    addFixed(P, key, n); return n;
  }

  // 提醒：今天秒數超過設定值、且距離上次提醒已多 15 分鐘
  function remindDue(P, key) {
    if (!P || !(P.limit > 0)) return false;
    const d = P.days[key]; if (!isObj(d)) return false;
    const sec = num(d.sec);
    if (sec < P.limit * 60) return false;
    return !(typeof d.rem === "number" && isFinite(d.rem)) || sec >= d.rem + REPEAT;
  }
  function markRemind(P, key) { const d = day(P, key); d.rem = d.sec; }
  // 哪些時候可以跳提醒：camp＝營地剛打開還沒作答；between＝波與波之間沒有題目面板；menu＝主選單
  //   其他（battle 戰鬥中、answering 答題中、paused 暫停、other 子畫面、end 結算）一律不跳
  const canRemind = where => where === "camp" || where === "between" || where === "menu";

  function last7(P, today) {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const k = shiftKey(today, -i), d = P && isObj(P.days[k]) ? P.days[k] : null;
      out.push({ key: k, sec: d ? num(d.sec) : 0, q: d ? num(d.q) : 0, ok: d ? num(d.ok) : 0, gps: d && isObj(d.gps) ? d.gps : {}, gpw: d && isObj(d.gpw) ? d.gpw : {}, fx: d ? num(d.fx) : 0 });
    }
    return out;
  }
  function sum7(rows) {
    const t = { sec: 0, q: 0, ok: 0, days: 0, gps: {}, gpw: {}, fx: 0 };
    for (const r of rows) {
      t.sec += r.sec; t.q += r.q; t.ok += r.ok; t.fx += r.fx; if (r.sec >= 30 || r.q) t.days++;
      for (const k in r.gps) t.gps[k] = (t.gps[k] || 0) + num(r.gps[k]);
      for (const k in r.gpw) t.gpw[k] = (t.gpw[k] || 0) + num(r.gpw[k]);
    }
    return t;
  }
  const WEAK = 0.7;   // 「要加強」門檻：全遊戲統一（學習報告長條、建議重玩、家長總結）
  // 最需要加強：近 7 天答過 ≥4 題、答對率 <70% 裡最低的；沒有就看難度調整的最近 20 題（≥5 題、<70%）
  //   12-08 第四輪評測（家長視角）：和學習報告長條「▼要加強」、建議重玩一致，都是 70%
  function weakest(t, acc) {
    let best = null;
    for (const k in t.gps) {
      const n = t.gps[k]; if (n < 4) continue;
      const r = 1 - (t.gpw[k] || 0) / n;
      if (r < WEAK && (!best || r < best.r || (r === best.r && n > best.n))) best = { k, r, n };
    }
    if (best) return best;
    if (isObj(acc)) for (const k in acc) {
      const h = acc[k] && Array.isArray(acc[k].h) ? acc[k].h : []; if (h.length < 5) continue;
      const r = h.reduce((x, y) => x + (y ? 1 : 0), 0) / h.length;
      if (r < WEAK && (!best || r < best.r)) best = { k, r, n: h.length };
    }
    return best;
  }
  const mins = sec => Math.round(num(sec) / 60);
  const pct = (ok, n) => (n ? Math.round(ok * 100 / n) : 0);
  // 報告最上面一句話
  function summary(P, today, acc, nameOf) {
    nameOf = nameOf || (k => k);
    const rows = last7(P, today), t = sum7(rows);
    if (!t.q && t.sec < 30) return { empty: true, text: "從今天開始記錄每天玩多久、答幾題。玩過之後，這裡會整理最近 7 天的情形。" };
    const w = weakest(t, acc);
    let s = "這 7 天玩了 " + mins(t.sec) + " 分鐘、答 " + t.q + " 題" + (t.q ? "、答對 " + pct(t.ok, t.q) + "%" : "");
    s += w ? "，最需要加強：" + nameOf(w.k) : t.q >= 10 ? "，目前沒有特別弱的文法" : "";
    return { empty: false, text: s, t, weak: w };
  }
  // 隔天驗收（C 組）：近 7 天 hist 的題數與答對；passed＝已真正學會
  function srsInfo(S, today) {
    const s = S && isObj(S.mods) && isObj(S.mods.srs) ? S.mods.srs : null; if (!s) return null;
    let n = 0, ok = 0;
    if (isObj(s.hist)) for (let i = 0; i < 7; i++) { const h = s.hist[shiftKey(today, -i)]; if (isObj(h)) { n += num(h.n); ok += Math.min(num(h.ok), num(h.n)); } }
    const passed = typeof s.passed === "number" && isFinite(s.passed) && s.passed >= 0 ? Math.floor(s.passed) : null;
    if (!n && !passed) return null;   // 還沒有任何驗收（新存檔 passed 0）＝不顯示
    const passedNew = typeof s.passedNew === "number" && isFinite(s.passedNew) && s.passedNew >= 0 ? Math.floor(s.passedNew) : null;
    return { n, ok, rate: n ? pct(ok, n) : null, passed, passedNew };
  }

  // 12-07b：現在算不算「真的在玩」（計時用）。c：{ hidden 背景分頁, card 提醒卡開著, held 遊戲被教學卡／提醒卡停住, coach 教學卡開著,
  //   battle 有一局在打, menu 暫停選單開著, review 錯題本, practice 錯題練習面板, gate 過關前複習 }
  function countsAsPlay(c) {
    c = c || {};
    if (c.hidden || c.card || c.held || c.coach) return false;
    if (c.battle && !c.menu) return true;
    return !!(c.review || c.practice || c.gate || c.gquiz);   // 12-09 三家評測：複習挑戰（#ovGQ，mods/gatequiz.ui.js）也算練習時間
  }

  const LOGIC = { countsAsPlay, LIMITS, REPEAT, dayKey, shiftKey, data, day, prune, addSec, addAnswer, addFixed, addFixedIds, remindDue, markRemind, canRemind, last7, sum7, weakest, summary, srsInfo };
  if (typeof module === "object" && module.exports) module.exports = LOGIC;

  // ════════════════════ 以下只在瀏覽器 ════════════════════
  if (typeof window === "undefined" || !window.TGUI || !window.TG) return;
  const W = window, U = W.TGUI, esc = U.esc, $ = id => document.getElementById(id);
  const P = () => data(U.S);
  const today = () => dayKey(new Date());
  const GPS = typeof QDB_GP !== "undefined" ? QDB_GP : (W.QDB_GP || {});
  const nameOf = k => (GPS[k] ? GPS[k].name : /^O\d$/.test(k) ? "綜合題・第 " + k.slice(1) + " 級" : String(k));
  const vis = el => !!el && el.isConnected && !el.classList.contains("hide");
  const ic = k => (U.uic ? U.uic(k, false) : "");

  // ───── 樣式（只作用在 pa- 開頭的 class）
  const css = document.createElement("style"); css.id = "parentCss";
  css.textContent = `
.pa-ov{position:fixed;inset:0;z-index:70;background:rgba(6,9,20,.7);display:flex;align-items:center;justify-content:center;padding:16px}
.pa-ov.hide{display:none}
.pa-card{width:100%;max-width:400px;background:radial-gradient(120% 140% at 50% 30%,#f3e6c6,#dcc697 72%,#c8ad78);border:1px solid #8a6a3a;border-radius:16px;color:#3a2a14;padding:18px 18px 16px;box-shadow:0 10px 30px #000a;text-align:center;display:flex;flex-direction:column;gap:10px}
.pa-card .pa-em{font-size:40px;line-height:1}
.pa-card h3{margin:0;font-size:20px;font-family:var(--serif);color:#3a2a14}
.pa-card p{margin:0;font-size:15px;line-height:1.6}
.pa-card small{font-size:12px;color:#6a5330}
.pa-card button{min-height:48px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer}
.pa-card .pa-rest{border:1px solid #8a6a3a;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08}
.pa-card .pa-more{border:1px solid #8a6a3a;background:transparent;color:#4a3518}
.pa-set .seg button{padding:8px 10px;min-width:44px;min-height:44px}
.pa-head{background:linear-gradient(#22344a,#152336);border:1px solid #E1B86A;border-radius:14px;padding:12px 14px;font-size:16px;font-weight:800;line-height:1.6;color:#fff3d6}
.pa-head.empty{border-color:#2e4560;color:#cfdcf0;font-weight:700;font-size:14px}
.pa-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media (min-width:700px){.pa-stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}.pa-stats.n4{grid-template-columns:repeat(4,minmax(0,1fr))}}
.pa-leg{font-size:12px;color:var(--sub)}.pa-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 8px;vertical-align:-1px}
.pa-stat{background:linear-gradient(#1a2840,#131f34);border:1px solid #2e4560;border-radius:12px;padding:8px 10px;font-size:12px;color:var(--sub);line-height:1.4}
.pa-stat b{display:block;font-size:22px;color:#F3D494;font-variant-numeric:tabular-nums}
.pa-days{display:flex;flex-direction:column;gap:6px}
.pa-day{display:grid;grid-template-columns:5.6em 1fr;gap:4px 8px;align-items:center;background:#ffffff08;border-radius:10px;padding:7px 10px;font-size:13px}
.pa-day .d{font-weight:800;color:#eef2fa;line-height:1.25}.pa-day .d small{display:block;font-weight:600;color:var(--sub);font-size:11px}
.pa-day .m{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pa-day .b{flex:1 1 60px;min-width:50px;height:10px;background:#ffffff14;border-radius:5px;overflow:hidden}
.pa-day .b i{display:block;height:100%;background:#8fc8ff;border-radius:5px}
.pa-day .v{font-variant-numeric:tabular-nums;white-space:nowrap}
.pa-day .g{grid-column:2;color:var(--sub);font-size:12px;line-height:1.4}
.pa-day.none{opacity:.55}
.pa-day.over .b i{background:#E1B86A}
@media (min-width:900px){.pa-day{grid-template-columns:7em 1fr}.pa-day{font-size:14px}}`;
  document.head.appendChild(css);

  // ───── 主選單設定：每日遊玩提醒
  function setRow() {
    let row = $("paSet");
    if (!row) {
      const after = document.querySelector("#ovMenu .mn-set"); if (!after) return;
      row = document.createElement("div"); row.className = "mn-set pa-set"; row.id = "paSet";
      row.innerHTML = '<span class="lbl">每日遊玩提醒<small>今天打關卡與答題超過幾分鐘就提醒休息</small></span>' +
        '<div class="seg" id="segPlay" role="group" aria-label="每日遊玩提醒">' + LIMITS.map(v => '<button type="button" data-pl="' + v + '">' + (v ? v + " 分" : "關") + '</button>').join("") + '</div>';
      after.insertAdjacentElement("afterend", row);
      row.addEventListener("click", e => {
        const b = e.target.closest("[data-pl]"); if (!b) return;
        P().limit = +b.dataset.pl; U.save(); paint();
        U.toast && U.toast(P().limit ? "每天玩超過 " + P().limit + " 分鐘會提醒休息（今天已玩 " + mins(day(P(), today()).sec) + " 分鐘）" : "每日遊玩提醒：關");
      });
    }
    paint();
    function paint() { const v = P().limit; for (const b of row.querySelectorAll("[data-pl]")) { const on = +b.dataset.pl === v; if (b.classList.contains("on") !== on) b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); } }
  }
  setRow();

  // ───── 提醒卡
  const ov = document.createElement("div"); ov.className = "pa-ov hide"; ov.id = "paRemind"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "休息提醒");
  document.getElementById("app").appendChild(ov);
  let cardOpen = false, cardWhere = null, heldByMe = false;
  function showCard(where) {
    const key = today(), d = day(P(), key);
    markRemind(P(), key); U.save();
    cardOpen = true; cardWhere = where;
    const inGame = where !== "menu";
    ov.innerHTML = '<div class="pa-card"><div class="pa-em">🌙</div><h3>休息一下吧</h3><p>今天已經玩 <b>' + mins(d.sec) + '</b> 分鐘囉，<br>讓眼睛休息一下。</p>' +
      '<p style="font-size:13px">看看遠方、起來走一走，喝口水。</p>' +
      '<button class="pa-rest" data-pa="rest">' + (inGame ? '休息一下（回主選單）' : '好，休息一下') + '</button>' +
      (inGame ? '<small>回主選單後，這一關要重新開始</small>' : '') +
      '<button class="pa-more" data-pa="more">再玩一下</button></div>';
    ov.classList.remove("hide");
    if (inGame && !U.held) { U.hold(true); heldByMe = true; }
    setTimeout(() => { const b = ov.querySelector("[data-pa=rest]"); if (b && cardOpen) try { b.focus(); } catch (e) {} }, 50);
  }
  function closeCard() {
    ov.classList.add("hide"); ov.innerHTML = ""; cardOpen = false;
    if (heldByMe) { heldByMe = false; U.hold(false); }
  }
  function goMenu() {
    const G = U.G;
    // 12-07b：營地開著時，暫停會把面板換成暫停選單，index.html 的 closeSheet 就不會通知營地收攤 → 這裡自己收（TGUI.camp.closed）
    const inCamp = U.sheetMode === "camp" && !!(U.camp && U.camp.closed);
    if (G && !G.over) {
      // 12-08 程式整理：直接呼叫 index.html 的 quitStage（和暫停選單「確定放棄」同一段），不再模擬連點三個按鈕
      try { if (U.quitStage) U.quitStage(true); } catch (e) { console.error("[parent quit]", e); }
    }
    else if (inCamp) try { U.camp.closed(); } catch (e) { console.error("[parent camp closed]", e); }
    U.show("ovMenu"); U.menuInfo();
  }
  // 提醒卡開著：鍵盤快捷鍵（營地 1～4 選答案、空白鍵開波…）不能穿過卡片；只留 Tab／Enter／空白鍵操作卡片上的按鈕
  document.addEventListener("keydown", e => {
    if (!cardOpen) return;
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest("#paRemind")) return;
    if (e.key === "Tab") return;
    e.stopPropagation(); e.preventDefault();
    if (e.key === "Escape") { const b = ov.querySelector("[data-pa=more]"); if (b) b.click(); }   // 12-07b：Esc＝再玩一下（和返回鍵一樣，不會丟掉這一局）
  }, true);
  ov.addEventListener("click", e => {
    const b = e.target.closest("[data-pa]"); if (!b) return;
    const a = b.dataset.pa, where = cardWhere;
    closeCard();
    if (a === "rest" && where !== "menu") goMenu();
  });

  // 現在在哪裡（給提醒時機用）
  function coachOpen() { const c = document.querySelector(".co-ov"); return vis(c); }
  function otherModal() { return coachOpen() || vis($("trModal")) || vis($("famUpdateBanner")); }
  function menuWhere() {
    if (document.querySelector("#hall7[open],#dungeon8[open],#collect[open]")) return null;
    const G = U.G; if (G && !G.over) return null;
    return vis($("ovMenu")) ? "menu" : null;
  }
  function tryRemind(where) {
    if (cardOpen || !canRemind(where) || otherModal()) return false;
    if (where !== "menu" && U.held) return false;
    if (!remindDue(P(), today())) return false;
    showCard(where); return true;
  }

  // 營地：剛打開、還沒作答時（營地沒有倒數在跑：U.hold 也會停營地倒數）
  if (U.camp && typeof U.camp.open === "function") {
    const open0 = U.camp.open;
    U.camp.open = function (G, run) {
      const r = open0.apply(this, arguments);
      try { if (r && U.camp.isOpen && U.camp.isOpen()) { const st = U.camp.state && U.camp.state(); if (st && st.q && !st.q.done && !st.q.tried) tryRemind("camp"); } } catch (e) { console.error("[parent camp]", e); }
      return r;
    };
  }
  // 波與波之間（沒開營地、沒有任何題目面板、側邊答題面板沒在作答）
  U.add("frame", G => {
    if (cardOpen || !G || G.over || G.waveActive || !(G.wave > 0) || U.sheetMode || U.held) return;
    // 12-09 三家評測：巨獸戰沒有「波間」（召喚護衛時 wave+1 但 waveActive 一直是 false）——改由 giant.ui.js 在看完解析、換下一題前呼叫 tryRemind("between")
    if (G.giant) return;
    if (U.qpanel && typeof U.qpanel.busy === "function" && U.qpanel.busy()) return;
    if (U.qbus && U.qbus.size && U.qbus.size()) return;
    tryRemind("between");
  });

  // ───── 計時：每秒看一次，在戰鬥（沒暫停）／營地／錯題本練習／過關前複習才算
  //   12-07b：教學卡（coach，會 TGUI.hold 停住遊戲）開著也不算
  function active() {
    const G = U.G;
    return countsAsPlay({ hidden: document.hidden, card: cardOpen, held: !!U.held, coach: coachOpen(), battle: !!(G && !G.over), menu: U.sheetMode === "menu",
      review: vis($("ovReview")), practice: vis(document.querySelector(".rv-pr")), gate: vis($("ovGate")), gquiz: vis($("ovGQ")) || vis(document.querySelector("#daily5.d5-practice")) || vis(document.querySelector("#dungeon8[open].d8-playing,#collect[open].cl-playing,#hall7[open] .opts7")) });
  }
  let last = Date.now(), unsaved = 0, snap = null;
  function wrongSnap() { const w = U.S && U.S.wrongQ; return new Set(w ? Object.keys(w).filter(k => w[k]) : []); }
  function tick() {
    const now = Date.now(), dt = Math.min(2, Math.max(0, (now - last) / 1000)); last = now;
    let dirty = false;
    try {
      const S = U.S; if (!S) return;
      const key = today(), p = P();
      if (active()) { addSec(p, key, dt); unsaved += dt; }
      // 錯題本少了幾題＝複習掉幾題（戰鬥中答對、錯題本練習答對都算）
      const cur = wrongSnap();
      if (snap) { const gone = [...snap].filter(id => !cur.has(id)); if (gone.length && addFixedIds(p, key, gone)) dirty = true; }
      snap = cur;
      if (unsaved >= 15 || dirty) { unsaved = 0; prune(p, key); U.save(); }
      const mw = menuWhere(); if (mw) { setRow(); tryRemind(mw); }
    } catch (e) { console.error("[parent tick]", e); }
  }
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => { if (document.hidden && unsaved > 0) { unsaved = 0; try { U.save(); } catch (e) {} } last = Date.now(); });

  // ───── 答題紀錄（answer 掛勾；index.html recordAnswer 之後會存檔）
  // 12-07b：不走 recordAnswer 的入口（錯題本練習、今日驗收、過關前複習）直接呼叫 TGPARENT.logAnswer(q, 第一次就答對)，呼叫端接著存檔
  function logAnswer(q, ok) {
    try { if (!q) return; const k = TG.accKey ? TG.accKey(q) : (q && q.gp) || null; addAnswer(P(), today(), k, !!ok); } catch (e) { console.error("[parent answer]", e); }
  }
  U.add("answer", (q, ok) => logAnswer(q, ok));

  // ───── 學習報告（mods/modes.ui.js renderReport 呼叫）
  const WD = ["日", "一", "二", "三", "四", "五", "六"];
  function dayLabel(k, i) { const [y, m, d] = k.split("-").map(Number), w = WD[new Date(y, m - 1, d).getDay()]; return m + "/" + d + "<small>" + (i === 0 ? "今天" : i === 1 ? "昨天" : "星期" + w) + "</small>"; }
  function reportHtml(acc) {
    const S = U.S, p = P(), key = today(), sm = summary(p, key, acc, nameOf), rows = last7(p, key);
    let h = '<div class="pa-head' + (sm.empty ? ' empty' : '') + '">' + esc(sm.text) + '</div>';
    // 數字格：答對率、錯題本、已複習掉、拼字、隔天驗收
    const tot = S.qTotal || 0, right = S.qRight || 0, wq = Object.keys(S.wrongQ || {}).filter(k => S.wrongQ[k]).length, wm = Object.keys(S.wordMiss || {}).filter(k => S.wordMiss[k]).length;
    const sr = srsInfo(S, key);
    const stat = (v, t) => '<div class="pa-stat"><b>' + v + '</b>' + t + '</div>';
    // 12-08 第四輪評測（家長視角）：每格寫清楚期間（累計／近 7 天），補「驗收中」讓錯題本、驗收中、已學會三個數字接得起來
    const srsW = W.TGSRS && W.TGSRS.waiting ? W.TGSRS.waiting(S) : 0;
    const cells = [stat(tot ? Math.round(right * 100 / tot) + '%' : '—', '累計戰鬥與營地答對率（' + right + '／' + tot + ' 題，複習另計）'),
      stat(wq, '錯題本待複習'), stat(srsW, '答對過、等隔天驗收'), stat(p.fixed, '累計複習答對過的錯題（同一題只算一次）'), stat(wm, '拼錯還沒拼對的單字')];
    if (sr && sr.rate !== null) cells.push(stat(sr.rate + '%', '隔天驗收答對率（近 7 天 ' + sr.n + ' 題）'));
    if (sr && sr.passed !== null) cells.push(stat(sr.passed, '累計通過隔天驗收、真正學會的題目'));
    if (sr && sr.passedNew !== null) cells.push(stat(sr.passedNew, '其中最後一次換新句子考也答對的（12-09 起統計；其餘是考原句）'));
    h += '<div class="pa-stats ' + (cells.length % 3 === 0 ? 'n3' : 'n4') + '">' + cells.join("") + '</div>';
    // 最近 7 天
    const maxSec = Math.max(60, ...rows.map(r => r.sec)), lim = p.limit * 60;
    h += '<div class="mm-sec">' + ic("cal") + '最近 7 天' + (p.limit ? '<span style="font-family:system-ui;font-size:12px;color:var(--sub);font-weight:600">（提醒設定：每天 ' + p.limit + ' 分鐘）</span>' : '') + '</div>';
    if (sm.empty) h += '<div class="mm-help">從今天開始記錄：每天玩幾分鐘、答幾題、答對率、練了哪些文法。</div>';
    if (!sm.empty) h += '<div class="pa-leg">長條＝當天打關卡與答題的時間（逛寶物庫、裝備、選單不算）' + (p.limit ? '<i style="background:#8fc8ff"></i>沒超過 ' + p.limit + ' 分<i style="background:#E1B86A"></i>超過' : '') + '</div>';
    if (!sm.empty) h += '<div class="pa-days">' + rows.map((r, i) => {
      const none = r.sec < 30 && !r.q;
      const gp = Object.keys(r.gps).sort((a, b) => r.gps[b] - r.gps[a]).slice(0, 3);
      return '<div class="pa-day' + (none ? ' none' : '') + (lim && r.sec >= lim ? ' over' : '') + '"><div class="d">' + dayLabel(r.key, i) + '</div>' +
        (none ? '<div class="m">沒有玩</div>' :
          '<div class="m"><div class="b"><i style="width:' + Math.max(3, Math.round(r.sec * 100 / maxSec)) + '%"></i></div><span class="v">' + mins(r.sec) + ' 分・' + r.q + ' 題' + (r.q ? '・答對 ' + pct(r.ok, r.q) + '%' : '') + '</span></div>' +
          (gp.length ? '<div class="g">練了：' + gp.map(k => esc(nameOf(k))).join("、") + (Object.keys(r.gps).length > 3 ? ' 等 ' + Object.keys(r.gps).length + ' 種' : '') + '</div>' : '')) + '</div>';
    }).join("") + '</div>';
    return h;
  }

  // ───── 測試機器人：提醒卡出現就按「再玩一下」
  W.TGBOT = (W.TGBOT || []).concat(() => {
    if (cardOpen) { const b = ov.querySelector("[data-pa=more]"); if (b) b.click(); else closeCard(); return true; }
    return false;
  });

  const api = Object.assign({}, LOGIC, { logAnswer, reportHtml, tick, tryRemind, showCard, closeCard, data: () => P(), today, setRow });
  Object.defineProperty(api, "cardOpen", { get: () => cardOpen, enumerable: true });   // Object.assign 會把 getter 變成固定值，所以另外定義
  Object.defineProperty(api, "where", { get: () => cardWhere, enumerable: true });
  W.TGPARENT = api;
})();
