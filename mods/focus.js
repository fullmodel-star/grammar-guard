// 外掛：focus（引擎端，node 可載入）— 本週加強文法（12-08 第四輪 F 組）
// 為什麼：孩子這週學校教現在完成式，遊戲不一定出。家長或孩子指定 1～2 個文法點，出題往那裡偏，對到段考進度。
// 存檔（畫面端放 S.mods.focus）：{ gps: ["G11", ...]（最多 2 個）, since: "YYYY-MM-DD" }；沒有這欄＝關閉（舊存檔照舊）。
// 出題（包 TG.pickQuestion，一定要在 mods/qkinds.js 之後載入；qkinds 是整個換掉 pickQuestion，不是包）：
//   ・有設定時，每次抽題有 FOCUS.RATE（40%）改從這幾個文法點抽：從全題庫找該文法點、同用途（題型）的題，
//     等級上限＝傳進來題池的最高等級＋1，但這個「＋1」最多到 lv 4（題池本來就有 lv 5 的後期關卡不受影響）；抽不到就照原本。
//     抽的時候照樣交給原本的 pickQuestion（錯題 ×5、避開最近 40 題、題組輪替都照舊），只是不再「換高一級」（等級上限才守得住）。
//   ・不加偏：英雄挑戰、試煉之火、鐵人、每日一關（挑戰模式要公平）；指定等級的呼叫（lv 不是 null）只在同一級裡偏。
//   ・沒設定：直接呼叫原本的函式、不多用亂數 → 出題分布與原本逐位元相同。
//   ・錯題本練習、隔天驗收、過關前複習、備戰的復仇題本來就指定題目（不走 pickQuestion），不受影響。
// 設定來源：TG.focusSource()（畫面端 mods/focus.ui.js 指到 S.mods.focus）；測試可用 ctx.focus 直接帶。
// 統計（學習報告「本週加強成果」）：讀 mods/parent.ui.js 的每日紀錄 S.mods.parent.days[日期].gps／gpw（第一次就答對才算對）。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);

  TG.FOCUS = { MAX: 2, RATE: 0.4, LV_CAP: 4, REMIND_DAYS: 14, BEFORE_DAYS: 7 };
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const pad = n => (n < 10 ? "0" : "") + n;
  const dayKey = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const shiftKey = (key, n) => { const [y, m, d] = key.split("-").map(Number); return dayKey(new Date(y, m - 1, d + n)); };
  const dayNum = key => { const [y, m, d] = key.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  TG.focusDayKey = dayKey; TG.focusShiftKey = shiftKey;

  // 清理設定：gps 去重、只收 G＋兩位數字（有給 valid 時還要在裡面）、最多 MAX 個；沒有文法點＝null（關閉）
  TG.focusClean = function (f, valid) {
    if (!isObj(f) || !Array.isArray(f.gps)) return null;
    const gps = [];
    for (const g of f.gps) if (typeof g === "string" && /^G\d\d$/.test(g) && !gps.includes(g) && (!valid || valid[g])) gps.push(g);
    if (!gps.length) return null;
    return { gps: gps.slice(0, TG.FOCUS.MAX), since: typeof f.since === "string" && DAY.test(f.since) ? f.since : null };
  };
  // 加入／取消一個文法點（選擇畫面用）：已選＝取消；滿了＝不變（回傳 full:true）
  TG.focusToggle = function (gps, g) {
    gps = Array.isArray(gps) ? gps.slice() : [];
    const i = gps.indexOf(g);
    if (i >= 0) { gps.splice(i, 1); return { gps, full: false }; }
    if (gps.length >= TG.FOCUS.MAX) return { gps, full: true };
    gps.push(g); return { gps, full: false };
  };
  // 存成新設定：文法點換了才重設 since（只是重新按確定＝保留原本的起始日）
  TG.focusMake = function (old, gps, today) {
    const c = TG.focusClean({ gps, since: today });
    if (!c) return null;
    const o = TG.focusClean(old);
    if (o && o.since && o.gps.length === c.gps.length && o.gps.every(g => c.gps.includes(g))) c.since = o.since;
    return c;
  };

  TG.focusSource = TG.focusSource || null;   // 畫面端：() => S.mods.focus
  TG.focusNow = function (ctx) {
    const raw = ctx && ctx.focus !== undefined ? ctx.focus : (typeof TG.focusSource === "function" ? TG.focusSource() : null);
    return TG.focusClean(raw);
  };
  // 這一局（或這次出題）可不可以加偏：英雄挑戰、試煉之火、鐵人、每日一關都不加
  TG.focusAllowed = function (ctx) {
    ctx = ctx || {};
    if (ctx.heroic === true) return false;
    const s = ctx.game || TG.liveGame;
    if (!s) return true;
    if (s.heroic || s.trial) return false;
    if (s.modes && (s.modes.iron || s.modes.daily)) return false;
    return true;
  };
  // 等級上限：題池最高等級＋1，「＋1」最多到 LV_CAP；題池本來就比 LV_CAP 高時就是題池最高等級
  TG.focusLvCap = function (src) {
    let top = 0; for (const q of src || []) if (q && q.lv > top) top = q.lv;
    if (!top) return 0;
    return Math.min(top + 1, Math.max(TG.FOCUS.LV_CAP, top));
  };
  const globalQDB = () => { try { if (typeof QDB !== "undefined" && Array.isArray(QDB)) return QDB; } catch (e) {} return Array.isArray(root.QDB) ? root.QDB : null; };
  // 加強題池：全題庫裡這幾個文法點、同用途、等級在上限內（lv 指定時＝同一級）；詞彈（題池全是短句）時也要是短句
  //   c＝大陸（第一大陸不收第二大陸起才出的新題，TG.qInCont）；省略＝目前這局的大陸（沒有＝第一大陸）
  TG.focusPool = function (src, all, gps, lv, use, c) {
    if (!all || !all.length || !gps || !gps.length) return [];
    if (c === undefined) c = (TG.liveGame && TG.liveGame.stage && TG.liveGame.stage.c) || 0;
    use = use || "choice";
    const cap = lv === null || lv === undefined ? TG.focusLvCap(src) : lv;
    if (!cap) return [];
    const keep = TG.wbShort && src && src.length && src.every(TG.wbShort) ? TG.wbShort : null;
    return all.filter(q => q && q.gp && gps.includes(q.gp) && (!TG.qInCont || TG.qInCont(q, c)) && (lv === null || lv === undefined ? q.lv <= cap : q.lv === lv) &&
      typeof q.q === "string" && Array.isArray(q.o) && q.o.length >= 2 && (!TG.kindOk || TG.kindOk(q, use)) && (!keep || keep(q)));
  };
  // 某一關抽得到哪些加強文法（出征前說明頁的小標用）
  TG.focusDrawable = function (stagePool, all, gps, use, c) {
    const P = TG.focusPool(stagePool, all, gps, null, use || "choice", c || 0);
    return gps.filter(g => P.some(q => q.gp === g));
  };

  // ═════ 包住出題（沒設定＝原樣呼叫，不多用亂數）
  const _pick = TG.pickQuestion;
  TG._pickQuestionNoFocus = _pick;
  TG.pickQuestion = function (QDB, lv, rng, wrong, recent, ctx) {
    const f = TG.focusNow(ctx);
    if (!f || !Array.isArray(QDB) || !QDB.length || !TG.focusAllowed(ctx)) return _pick.apply(this, arguments);
    const R = rng || Math.random;
    if (R() >= TG.FOCUS.RATE) return _pick.call(this, QDB, lv, R, wrong, recent, ctx);
    const use = (ctx && ctx.use) || "choice";
    const F = TG.focusPool(QDB, (ctx && ctx.all) || globalQDB() || QDB, f.gps, lv, use, ctx && ctx.stage ? ctx.stage.c || 0 : undefined);
    if (!F.length) return _pick.call(this, QDB, lv, R, wrong, recent, ctx);
    const q = _pick.call(this, F, lv, R, wrong, recent, Object.assign({}, ctx || {}, { up: false }));
    return q || _pick.call(this, QDB, lv, R, wrong, recent, ctx);
  };

  // ═════ 統計（學習報告「本週加強成果」）
  // days＝S.mods.parent.days；回傳 { after:{n,ok,by:{G:{n,ok}}}, before:{同上}（設定前 7 天）, days: 已設定幾天（設定當天＝0）}
  TG.focusStats = function (days, f, today) {
    f = TG.focusClean(f);
    if (!f || !f.since || typeof today !== "string" || !DAY.test(today)) return null;
    days = isObj(days) ? days : {};
    const blank = () => { const o = { n: 0, ok: 0, by: {} }; for (const g of f.gps) o.by[g] = { n: 0, ok: 0 }; return o; };
    const after = blank(), before = blank();
    const from = shiftKey(f.since, -TG.FOCUS.BEFORE_DAYS);
    const num = v => (typeof v === "number" && isFinite(v) && v > 0 ? v : 0);
    for (const k of Object.keys(days)) {
      if (!DAY.test(k) || k > today) continue;
      const tgt = k >= f.since ? after : k >= from ? before : null;
      const d = days[k]; if (!tgt || !isObj(d) || !isObj(d.gps)) continue;
      for (const g of f.gps) {
        const n = num(d.gps[g]); if (!n) continue;
        const w = Math.min(n, num(isObj(d.gpw) ? d.gpw[g] : 0));
        tgt.n += n; tgt.ok += n - w; tgt.by[g].n += n; tgt.by[g].ok += n - w;
      }
    }
    return { after, before, days: Math.max(0, dayNum(today) - dayNum(f.since)) };
  };
  TG.focusStale = (f, today) => { f = TG.focusClean(f); return !!(f && f.since && typeof today === "string" && DAY.test(today) && dayNum(today) - dayNum(f.since) >= TG.FOCUS.REMIND_DAYS); };
})(typeof window !== "undefined" ? window : globalThis);
