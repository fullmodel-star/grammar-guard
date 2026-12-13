// 外掛：srs（純邏輯，node 可測）— 錯題隔天再驗（2026-12-07 C 組，三家評測「錯題答對一次就畢業」）
// 規則：
//   ・錯題本（S.wrongQ）裡的題第一次就答對（戰鬥、營地、錯題本練習、過關前複習都算）→ 移到「驗收中」：
//     S.mods.srs.items[題號] = { step: 1, due: 明天 }，同時從錯題本拿掉。過關前複習答對的題一律進驗收中（不論原本在不在錯題本）。
//   ・到期（本機日期 ≥ due）的題出現在錯題本頁頂端「今日驗收 N 題」（可以不做，不擋關、不打斷戰鬥）。
//   ・驗收第一次就答對：step 1 → step 2、due ＝ 今天＋3 天；step 2 再答對＝畢業（passed + 1）。
//   ・驗收答錯（含第二次才答對）→ 回錯題本（S.wrongQ），驗收中拿掉。戰鬥裡答錯驗收中的題也一樣回錯題本。
//   ・每次驗收記一筆 hist[今天] = { n: 驗收題數, ok: 第一次就答對的題數 }（A 組學習報告讀這個格式，不要改）。
//   ・12-07b：最後一次驗收（第 2 階）優先換一句同小規則、同難度、沒答錯過的新句（altFor）；答對算原題畢業，答錯原題回錯題本。
//     找不到新句才考原題。題庫下架／改題號的題用 prune 清掉（錯題本才不會一直顯示「還有 N 題在驗收中」）。
// 存檔：S.mods.srs = { items: { 題號: { step, due:'YYYY-MM-DD' } }, hist: { 'YYYY-MM-DD': { n, ok } }, passed: 數字, passedNew: 數字（12-09，最後一次換新句考過的；可省略）, miss: { 題號: 1 }（12-07b，可省略） }
//   舊存檔沒有這欄＝空的；欄位壞掉會補回。拼字題（題號 w: 開頭）不收。
(function (root) {
  "use strict";
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const pad = n => (n < 10 ? "0" : "") + n;
  const isYmd = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const GAP = { 1: 1, 2: 3 };   // 進入第 N 階後幾天再考：答對錯題 → 明天（第 1 次驗收）；第 1 次驗收對 → 3 天後（第 2 次驗收）

  // 本機日期 'YYYY-MM-DD'（孩子的「今天」，不用世界時間）
  function today(d) { d = d instanceof Date ? d : new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addDays(ymd, n) {
    if (!isYmd(ymd)) ymd = today();
    const p = ymd.split("-").map(Number);
    return today(new Date(p[0], p[1] - 1, p[2] + (n | 0)));
  }
  function store(S) {
    if (!isObj(S.mods)) S.mods = {};
    let m = S.mods.srs; if (!isObj(m)) m = S.mods.srs = {};
    if (!isObj(m.items)) m.items = {};
    if (!isObj(m.hist)) m.hist = {};
    if (!(+m.passed >= 0)) m.passed = 0;
    for (const id of Object.keys(m.items)) {   // 壞掉的單筆：補成第 1 階、今天到期（不丟題）
      const it = m.items[id];
      if (!isObj(it)) { m.items[id] = { step: 1, due: today() }; continue; }
      if (it.step !== 1 && it.step !== 2) it.step = 1;
      if (!isYmd(it.due)) it.due = today();
    }
    return m;
  }
  const okId = id => typeof id === "string" && !!id && id.indexOf("w:") !== 0;
  // 12-07b：記下答錯過的題號（S.mods.srs.miss = { 題號: 1 }，舊存檔沒有＝空的），最後一次驗收挑新句時避開
  function noteMiss(S, id) {
    if (!S || !okId(id)) return;
    const m = store(S); if (!isObj(m.miss)) m.miss = {};
    m.miss[id] = 1;
  }

  // 錯題第一次就答對 → 進驗收中（已經在驗收中就不重設）；回傳 true＝有放進去
  function enter(S, id, now) {
    if (!S || !okId(id)) return false;
    const m = store(S);
    if (isObj(S.wrongQ)) delete S.wrongQ[id];
    if (!m.items[id]) m.items[id] = { step: 1, due: addDays(now || today(), GAP[1]) };
    return true;
  }
  // 戰鬥／營地／練習作答（不是驗收畫面）：答對錯題本裡的題＝進驗收中；答錯＝驗收中拿掉（呼叫端會把它放回錯題本）
  function onAnswer(S, id, ok, now) {
    if (!S || !okId(id)) return "";
    if (ok) return isObj(S.wrongQ) && S.wrongQ[id] ? (enter(S, id, now) ? "enter" : "") : "";
    noteMiss(S, id);
    const m = store(S);
    if (m.items[id]) { delete m.items[id]; return "drop"; }
    return "";
  }
  // 今天到期的題號（題庫裡找不到的下架題不算；給 qdb 才過濾）
  function dueIds(S, now, qdb) {
    if (!S) return [];
    const m = store(S), t = now || today();
    let ids = Object.keys(m.items).filter(id => m.items[id].due <= t);
    if (qdb) { const have = new Set(); for (const q of qdb) if (q && q.id) have.add(q.id); ids = ids.filter(id => have.has(id)); }
    ids.sort((a, b) => (m.items[a].due < m.items[b].due ? -1 : m.items[a].due > m.items[b].due ? 1 : 0));
    return ids;
  }
  function dueCount(S, now, qdb) { return dueIds(S, now, qdb).length; }
  function waiting(S) { return S ? Object.keys(store(S).items).length : 0; }
  // 驗收一題：ok＝第一次就答對。回傳 "step2"（3 天後再考）／"passed"（畢業）／"back"（回錯題本）／null（不在驗收中）
  function check(S, id, ok, now, alt) {   // alt＝這次考的是換過的新句（12-09：另記 passedNew）
    if (!S || !okId(id)) return null;
    const m = store(S), it = m.items[id]; if (!it) return null;
    const t = now || today(), h = isObj(m.hist[t]) ? m.hist[t] : (m.hist[t] = { n: 0, ok: 0 });
    h.n = (h.n | 0) + 1; h.ok = h.ok | 0;
    if (!ok) {
      noteMiss(S, id);
      delete m.items[id];
      if (!isObj(S.wrongQ)) S.wrongQ = {};
      S.wrongQ[id] = 1;
      return "back";
    }
    h.ok++;
    if (it.step >= 2) { if(S.mods?.spaced?.[id]) S.mods.spaced[id]={step:2,due:Date.now()+4*86400000,seen:[id]}; delete m.items[id]; m.passed++; if (alt) m.passedNew = (+m.passedNew >= 0 ? +m.passedNew : 0) + 1; return "passed"; }
    it.step = 2; it.due = addDays(t, GAP[2]);
    return "step2";
  }


  // ═════ 12-07b：最後一次驗收（第 2 階，3 天後那次）換一句「同小規則、同難度、沒答錯過」的新句
  //   同小規則＝題目的子規則 sk 一樣（例如 G08.two-vs-many）；題目沒有 sk＝同文法點 gp（而且對方也沒有 sk）。
  //   另外要同題型（挖空／改錯／排句）、不是同一句改出來的（fam 不同）、不在錯題本／驗收中／過關前待複習、沒答錯過（miss）。
  //   回傳候選題（依題號排序後，從「題號＋到期日」算出的位置開始轉一圈：同一天打開幾次都是同一題）。找不到＝空陣列（考原題）。
  const ruleKey = q => (typeof q.sk === "string" && q.sk ? "sk:" + q.sk : "gp:" + q.gp);
  const kindKey = q => q.k || "fill";
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function altList(S, id, qdb) {
    if (!S || !okId(id) || !Array.isArray(qdb)) return [];
    const m = store(S), it = m.items[id]; if (!it || it.step < 2) return [];
    let q0 = null; for (const q of qdb) if (q && q.id === id) { q0 = q; break; }
    if (!q0) return [];
    const rk = ruleKey(q0), kk = kindKey(q0), fam0 = q0.fam || q0.id;
    const wq = isObj(S.wrongQ) ? S.wrongQ : {}, miss = isObj(m.miss) ? m.miss : {};
    const rd = isObj(S.mods.review) && isObj(S.mods.review.due) ? S.mods.review.due : {};
    const out = qdb.filter(q => q && typeof q.id === "string" && q.id !== id && okId(q.id) && q.lv === q0.lv &&
      ruleKey(q) === rk && kindKey(q) === kk && (q.fam || q.id) !== fam0 &&
      !wq[q.id] && !m.items[q.id] && !miss[q.id] && !(q.id in rd));
    if (out.length < 2) return out;
    out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const k = hash(id + "|" + it.due) % out.length;
    return out.slice(k).concat(out.slice(0, k));
  }
  // 第一個畫得出來的候選（canShow 由畫面端給；沒給＝都可以）；沒有＝null（考原題）
  function altFor(S, id, qdb, canShow) {
    for (const q of altList(S, id, qdb)) if (!canShow || canShow(q)) return q;
    return null;
  }

  // ═════ 12-07b：題庫下架／改題號的題（engine.js TG.wrongQFix 只修 S.wrongQ）
  //   驗收中 items、答錯紀錄 miss：舊題號 oNNN 在題庫找得到 coNNN＝改名（跟 wrongQFix 同規則）；其他找不到的＝拿掉。
  //   題庫是空的（載入失敗）就不動。回傳改了幾筆（>0 時呼叫端要存檔）。
  function prune(S, qdb) {
    if (!S || !qdb) return 0;
    const ids = qdb instanceof Set ? qdb : new Set((Array.isArray(qdb) ? qdb : []).map(q => q && q.id).filter(x => typeof x === "string"));
    if (!ids.size) return 0;
    const m = store(S); let n = 0;
    for (const k of Object.keys(m.items)) {
      if (ids.has(k)) continue;
      const nk = /^o\d+$/.test(k) && ids.has("c" + k) ? "c" + k : null;
      if (nk && !m.items[nk]) m.items[nk] = m.items[k];
      delete m.items[k]; n++;
    }
    if (isObj(m.miss)) for (const k of Object.keys(m.miss)) {
      if (ids.has(k)) continue;
      if (/^o\d+$/.test(k) && ids.has("c" + k)) m.miss["c" + k] = 1;
      delete m.miss[k]; n++;
    }
    return n;
  }

  const LOGIC = { GAP, today, addDays, store, enter, onAnswer, dueIds, dueCount, waiting, check, noteMiss, altList, altFor, prune, ruleKey };
  root.TGSRS = LOGIC;
  if (root.TG) root.TG.srs = LOGIC;
  if (typeof module === "object" && module.exports) module.exports = LOGIC;
})(typeof window !== "undefined" ? window : globalThis);
