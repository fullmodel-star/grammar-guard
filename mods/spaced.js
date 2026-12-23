// 首答失誤後在第 1、3、7、14 天用同規則換句驗證。離線久了不補考多輪。
(function (root) {
  "use strict";
  const TG = root.TG || (typeof require !== "undefined" && require("../engine.js"));
  if (!TG) return;
  const DAY = 86400000, gaps = [1, 2, 4, 7];
  const obj = x => !!x && typeof x === "object" && !Array.isArray(x);
  const valid = x => obj(x) && Number.isFinite(x.due) && Number.isInteger(x.step) && x.step >= 0 && x.step < gaps.length;
  // 舊錯題沒有時間戳。從升級時起算，避免把第一次補練算成跨日記憶。
  TG.SAVE_MIGRATIONS.push(S => {
    if (obj(S.mods.spaced)) return;
    const items = S.mods.spaced = {}, due = Date.now() + DAY;
    for (const id of Object.keys(S.wrongQ || {})) {
      if (S.wrongQ[id] && !id.startsWith("w:")) items[id] = { step: 0, due, seen: [id] };
    }
  });

  // 戰鬥會把一般填空動態改成找錯字或組句。保留出題形式，不複製整道題到存檔。
  TG.reviewSource = (S, q) => {
    const kind = S?.mods?.review?.forms?.[q?.id];
    if (!kind || !q || TG.kindOf(q) !== "fill") return q;
    if (kind === "order") return { ...q, k: kind, q: TG.qFull(q), o: [] };
    if (kind === "fix") {
      const at = q.q.indexOf("___");
      for (const bad of q.o.slice(1)) {
        const form = { ...q, k: kind, bad, q: q.q.replace("___", bad) };
        if (TG.fixIndex(form) === at) return form;
      }
    }
    return q;
  };
  TG.spacedAnswer = (S, q, firstOk, id, now = Date.now()) => {
    if (!S || !q || typeof q.id !== "string" || q.id.startsWith("w:")) return false;
    if (!obj(S.mods)) S.mods = {};
    if (!obj(S.mods.spaced)) S.mods.spaced = {};
    const items = S.mods.spaced;
    if (!id || !valid(items[id])) id = q.id;
    const prev = items[id], delayed = valid(prev) && prev.due <= now;
    if (!firstOk || delayed) {
      const step = firstOk ? prev.step + 1 : 0;
      if (step >= gaps.length) delete items[id];
      else {
        const seen = Array.isArray(prev?.seen) ? prev.seen : [];
        items[id] = { step, due: now + gaps[step] * DAY, seen: [...seen, q.id].slice(-4) };
      }
    }
    TG.onSpacedResult?.(S, q, !!firstOk, delayed);
    return delayed;
  };

  TG.spacedDue = (S, db, now = Date.now(), use = "camp") => {
    const items = S?.mods?.spaced;
    if (!obj(items) || !Array.isArray(db)) return [];
    const ids = Object.keys(items).filter(id => valid(items[id]) && !S.mods?.srs?.items?.[id] && items[id].due <= now)
      .sort((a,b) => items[a].due - items[b].due);
    if (!ids.length) return [];
    const byId = new Map(), byGp = new Map(), used = new Set(), result = [];
    for (const q of db) {
      byId.set(q.id, q);
      if (!q.gp || (use !== "review" && !TG.kindOk(q, use))) continue;
      if (!byGp.has(q.gp)) byGp.set(q.gp, []);
      byGp.get(q.gp).push(q);
    }
    for (const id of ids) {
      const orig = byId.get(id); if (!orig) continue;
      const { step, due, seen } = items[id];
      // 同子規則優先，缺少細項標籤時以同文法點、同難度優先。不要借用另一道待複習題。
      const pool = (byGp.get(orig.gp) || []).filter(x => !used.has(x.id) && !valid(items[x.id]) &&
        TG.qFam(x) !== TG.qFam(orig) && (!orig.sk || x.sk === orig.sk));
      const score = x => (!Array.isArray(seen) || !seen.includes(x.id) ? 8 : 0)
        + (x.lv === orig.lv ? 4 : 0) + (TG.kindOf(x) !== TG.kindOf(orig) ? 2 : 0);
      const q = pool.reduce((best,x) => !best || score(x) > score(best) ? x : best, null)
        || (use === "review" ? TG.reviewSource(S, orig) : TG.kindOk(orig,use) ? orig : null);
      if (q) { used.add(q.id); result.push({ q, id, due, step }); }
    }
    return result;
  };

  // 錯題本與過關複習共用的題卡。改錯需選出修正寫法，排句可復原並接受多種合法語序。
  TG.reviewCard = (U, q) => {
    const isOrder = q.k === "order";
    const card = U.qcard.render(q, { draft: true, step: 2 });
    if (!isOrder || !card.ok) return card;
    const order = TG.makeOrder(q, U.rng || Math.random), picked = [];
    const chips = card.opts, originalBind = card.bind.bind(card);
    card.html += '<div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="big ghost" data-undo>退一字</button><button type="button" class="big" data-submit>確認語序</button></div>';
    // 對外仍使用選擇題卡介面，只有提交整句後才計入一次作答。
    card.opts = [{ t: "", ok: false }, { t: order.full, ok: true }];
    card.alive = () => 2;
    card.bind = (el, done) => {
      const line = el.querySelector("[data-qc-line]"), undo = el.querySelector("[data-undo]"), submit = el.querySelector("[data-submit]");
      const words = () => picked.map(i => chips[i].t);
      const draw = () => {
        line.textContent = (picked.length ? words().join(" ") : "依序點選字卡") + (q.tail || "");
        undo.disabled = !picked.length || card.locked;
        submit.disabled = picked.length !== chips.length || card.locked;
        chips.forEach((_,i) => {
          const b = card.btn(i);
          b.disabled = picked.includes(i) || card.locked;
          b.classList.toggle("used",picked.includes(i));
        });
      };
      originalBind(el, i => { if (!picked.includes(i)) { picked.push(i); draw(); } });
      undo.onclick = () => { picked.pop(); draw(); };
      submit.onclick = () => {
        if (card.locked || picked.length !== chips.length) return;
        card.lock(); draw();
        card.opts[0].t = words().join(" ");
        done(TG.orderAccepts(order, words()) ? 1 : 0);
      };
      draw();
      return card;
    };
    card.reveal = i => { card.lock(); card.root.querySelector("[data-qc-line]").style.color = i ? "#7bd88f" : "#ff9a8a"; };
    return card;
  };
  TG.reviewExplain = (U, q, picked, opt) => U.qcard.explain(q.k === "order" && q.tail ? { ...q, q: q.q + q.tail } : q, picked, opt);
})(typeof window !== "undefined" ? window : globalThis);
