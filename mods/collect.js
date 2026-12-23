// 外掛：collect（純邏輯，node 可測）— 題庫收集（2026-12-22 老闆：盡量讓孩子把兩千多題都複習一遍；重複也是加強印象）
// 「做過」＝答過（TG.noteSeen 寫進 S.seen，對錯都算；答錯另外進錯題本）。這裡只讀 S.seen，進度都是算出來的，不另存一份。
// 獎勵只給收藏品與文法寶石，不給戰力（同 mods/loot.js 的原則），所以不動關卡平衡。
// 存檔：只有寶箱「已領」記在 S.mods.loot.got：col:half:<關>、col:full:<關>、col:day:<日期>
(function (root) {
  "use strict";
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  const C = TG.COLLECT = {};
  C.PRACTICE_N = 10;
  // 文法寶石：這個文法點做過的比例到門檻就升一級
  C.GEMS = [
    { at: 0, name: "未點亮", c: "#5d6f8c" },
    { at: 0.25, name: "銅光", c: "#d99a62" },
    { at: 0.6, name: "銀光", c: "#cfe0f2" },
    { at: 1, name: "滿光", c: "#ffd86b" }
  ];
  C.STAGE_CHEST = { half: { at: 0.5, chest: "wood", text: "題庫收集一半" }, full: { at: 1, chest: "gold", text: "題庫全部收集" } };
  C.DAY_CHEST = { chest: "wood", text: "今天的補完練習" };

  const db = () => { try { if (typeof QDB !== "undefined" && Array.isArray(QDB)) return QDB; } catch (e) {} return Array.isArray(root.QDB) ? root.QDB : []; };
  // 題池快取：題庫長度變了（增補題庫晚載入）就重算
  let memo = null;
  function cache() {
    const all = db();
    if (!memo || memo.db !== all || memo.n !== all.length) memo = { db: all, n: all.length, stage: {}, gp: null };
    return memo;
  }
  C.total = () => cache().n;
  C.stagePool = st => { const m = cache(); return m.stage[st.i] || (m.stage[st.i] = TG.stagePool(m.db, st)); };
  function byGp() {
    const m = cache();
    if (!m.gp) { m.gp = {}; for (const q of m.db) if (q.gp) (m.gp[q.gp] = m.gp[q.gp] || []).push(q); }
    return m.gp;
  }
  const tally = (seen, list) => { let n = 0; for (const q of list) if (seen.has(q.id)) n++; return { n, total: list.length, left: list.length - n, rate: list.length ? n / list.length : 0 }; };
  const cleared = (S, st) => !!(S && S.prog && S.prog[st.i] && S.prog[st.i].stars > 0);
  C.all = S => tally(TG.seenSet(S), cache().db);
  C.stage = (S, st) => tally(TG.seenSet(S), C.stagePool(st));
  C.gemTier = r => { let t = 0; for (let i = 1; i < C.GEMS.length; i++) if (r >= C.GEMS[i].at) t = i; return t; };
  C.gems = S => {
    const seen = TG.seenSet(S), g = byGp();
    return Object.keys(g).sort().map(gp => { const t = tally(seen, g[gp]); return Object.assign(t, { gp, tier: C.gemTier(t.rate) }); });
  };
  // 學過的題＝已過關的關卡題池聯集
  C.learned = S => {
    const out = new Map();
    for (const st of TG.STAGES) if (cleared(S, st)) for (const q of C.stagePool(st)) out.set(q.id, q);
    return Array.from(out.values());
  };
  C.fresh = S => { const seen = TG.seenSet(S); return C.learned(S).filter(q => !seen.has(q.id)); };
  // 抽一輪補完練習：文法點輪流、題型輪流，同源題盡量不同輪出現
  C.pick = function (S, n, rng, ok) {
    rng = rng || Math.random; n = n || C.PRACTICE_N;
    let pool = C.fresh(S); if (ok) pool = pool.filter(ok);
    const out = [], fam = new Set(), gps = {}, kinds = {}, kind = q => TG.kindOf(q);
    while (out.length < n && pool.length) {
      const diff = pool.filter(q => !fam.has(TG.qFam ? TG.qFam(q) : q.id)), src = diff.length ? diff : pool;
      let best = Infinity, list = [];
      for (const q of src) {
        const s = (gps[q.gp || "o"] || 0) * 2 + (kinds[kind(q)] || 0);
        if (s < best) { best = s; list = [q]; } else if (s === best) list.push(q);
      }
      const q = list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
      out.push(q); fam.add(TG.qFam ? TG.qFam(q) : q.id);
      gps[q.gp || "o"] = (gps[q.gp || "o"] || 0) + 1; kinds[kind(q)] = (kinds[kind(q)] || 0) + 1;
      pool = pool.filter(x => x.id !== q.id);
    }
    return out;
  };
  // 已過關、還有新題的關卡：寶箱快到手的排前面，其次新題多的
  C.suggest = function (S, n) {
    const loot = S && S.mods && S.mods.loot && S.mods.loot.got || {};
    return TG.STAGES.filter(st => cleared(S, st)).map(st => {
      const p = C.stage(S, st), next = !loot["col:half:" + st.i] ? "half" : !loot["col:full:" + st.i] ? "full" : null;
      const need = next ? Math.max(0, Math.ceil(C.STAGE_CHEST[next].at * p.total) - p.n) : 0;
      return Object.assign(p, { st, next, need });
    }).filter(x => x.left > 0).sort((a, b) => (a.next ? a.need : 1e6) - (b.next ? b.need : 1e6) || b.left - a.left).slice(0, n || 3);
  };
  // 這一關達標的寶箱（loot＝TG.LOOT.data 的存檔）。回傳發出的寶箱；沒過關不發
  C.claimStage = function (S, loot, st) {
    const L = TG.LOOT, out = []; if (!L || !loot || !st || !cleared(S, st)) return out;
    const r = C.stage(S, st).rate;
    for (const k of ["half", "full"]) {
      const c = C.STAGE_CHEST[k]; if (r < c.at) continue;
      const got = L.grant(loot, c.chest, c.text + "・第 " + (st.i + 1) + " 關", "col:" + k + ":" + st.i); if (got) out.push(got);
    }
    return out;
  };
  C.claimDay = (loot, day) => TG.LOOT && loot ? TG.LOOT.grant(loot, C.DAY_CHEST.chest, C.DAY_CHEST.text, "col:day:" + day) : null;
  // 前後兩次 gems() 比較：這段時間升級的寶石
  C.gemUps = (a, b) => { const was = {}; for (const g of a || []) was[g.gp] = g.tier; return b.filter(g => g.tier > (was[g.gp] || 0)); };
})(typeof window !== "undefined" ? window : globalThis);
if (typeof module === "object" && module.exports) module.exports = (typeof window !== "undefined" ? window : globalThis).TG || require("../engine.js");
