// 只讀取練習紀錄。週目標採滾動七天，永久徽章只看累計值。
(function (root) {
  "use strict";
  const goal = 3;
  const badges = [
    ["days", 1, "踏出第一步", "完成五題練習", "天", "M5 19h14M7 15l4-4 2 2 5-7m-5 0h5v5"],
    ["clean", 1, "守城滿分", "五題首答全對", "天", "M12 3l8 3v5q0 6-8 10-8-4-8-10V6zM8 11l3 3 5-5"],
    ["transfer", 10, "獨立拼寫", "輸入題首答正確", "題", "M5 15L16 4l4 4L9 19l-5 1zM14 6l4 4M13 19h7"],
    ["review", 5, "記憶守衛", "到期驗收通過", "次", "M4 11a8 8 0 1 1 2 7M4 5v6h6M12 8v5l3 2"],
    ["topics", 5, "融會貫通", "輸入首答正確的文法點", "項", "M12 7Q7 4 3 6v12q4-2 9 1 5-3 9-1V6q-4-2-9 1v12"],
    ["days", 14, "長程冒險家", "累計完成練習", "天", "M2 19l8-14 5 9 3-5 4 10zM7 11l3 1 2-3"]
  ];
  const css = `<style>
.tgms5{--ms-gold:#ffdf95;--ms-soft:#c1d1e7;display:block;width:100%;min-width:0;border:1px solid #3d5576;border-radius:16px;background:linear-gradient(145deg,#1b3251,#101d34 72%);color:#f1f6ff;font:500 14px/1.5 system-ui,sans-serif;text-align:left;letter-spacing:normal}
.tgms5,.tgms5 *{box-sizing:border-box}
.tgms5 .ms-body{padding:12px}
.tgms5 .ms-row,.tgms5 .ms-summary{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:space-between}
.tgms5 .ms-large{font-size:16px;font-weight:800}
.tgms5 .ms-gold{color:var(--ms-gold);font-weight:750}
.tgms5 .ms-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin:10px 0}
.tgms5 .ms-cell{display:grid;justify-items:center;gap:3px;border-radius:9px;padding:4px 0;background:#0d1c32;color:var(--ms-soft);font-size:12px;font-variant-numeric:tabular-nums}
.tgms5 .ms-cell:last-child{box-shadow:inset 0 0 0 1px var(--ms-gold);color:var(--ms-gold)}
.tgms5 .ms-tick{display:grid;place-items:center;color:#c1d1e7;min-height:22px;font-size:13px}
.tgms5 .ms-complete{background:#164345;color:#adffe1}
.tgms5 .ms-complete .ms-tick{color:#81f3cd;font-size:17px;line-height:1;font-weight:900}
.tgms5 .ms-note{color:var(--ms-soft);font-size:13px}
.tgms5 details{margin:0;width:100%;max-width:none;background:none;border:0;border-top:1px solid #40536e;padding:0;border-radius:0;text-align:left}
.tgms5 .ms-summary{cursor:pointer;min-height:46px;padding:9px 12px;font-size:14px;font-weight:750;color:var(--ms-gold);list-style:none}
.tgms5 .ms-summary::before,.tgms5 .ms-summary::-webkit-details-marker{display:none}
.tgms5 .ms-summary::after{content:"＋";font-size:18px}
.tgms5 details[open] .ms-summary::after{content:"−"}
.tgms5 .ms-summary:focus-visible{outline:2px solid var(--ms-gold);outline-offset:-3px;border-radius:9px}
.tgms5 .ms-summary span{flex:1}
.tgms5 .ms-badge{display:grid;grid-template-columns:36px minmax(0,1fr);gap:9px;align-items:center;border-top:1px solid #354b67;padding:10px 0;margin:0 12px;color:var(--ms-soft);font-size:13px}
.tgms5 .ms-icon{display:block;width:36px;height:36px;color:#a6bbd4;background:#13243b;border:1px solid #587191;border-radius:50%;padding:5px}
.tgms5 .ms-lit .ms-icon{background:linear-gradient(#ffeca9,#db9a49);border-color:#ffde92;color:#472a13;box-shadow:0 0 12px #ffc96a26}
.tgms5 .ms-badge-title{font-size:14px;font-weight:700;color:#edf4ff}
.tgms5 .ms-track{margin-top:5px;height:4px;background:#344862;border-radius:3px;overflow:hidden}
.tgms5 .ms-track span{display:block;height:100%;background:#87c8ec}
.tgms5 .ms-lit .ms-track span{background:#f4c66c}
</style>`;

  const count = n => Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  function render(data, today) {
    // 以 today 作為當地日曆的日期標籤，純日期加減不受夏令時間影響。
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return "";
    const end = Date.parse(today + "T00:00:00Z");
    if (!Number.isFinite(end) || new Date(end).toISOString().slice(0, 10) !== today) return "";
    const days = data?.days || {}, totals = data?.totals || {};
    let complete = 0, earned = 0, n = 0, right = 0;
    const cells = Array.from({length:7}, (_, i) => {
      const date = new Date(end - (6-i)*86400000);
      const key = date.toISOString().slice(0, 10), d = days[key] || {};
      const done = !!d.done, answered = count(d.n), correct = Math.min(answered, count(d.right));
      const label = (date.getUTCMonth()+1) + " 月 " + date.getUTCDate() + " 日";
      const info = label + (done ? "，已完成" : "") + (answered ? "，首答對 " + correct + " 題，共 " + answered + " 題" : "，尚無作答");
      if (done) complete++;
      n += answered;
      right += correct;
      return `<div role="img" class="ms-cell${done?" ms-complete":""}" aria-label="${info}" title="${info}"${i===6?' aria-current="date"':""}>
        <span>${i===6?"今":"日一二三四五六"[date.getUTCDay()]}</span><span>${date.getUTCDate()}</span>
        <span class="ms-tick">${done?"✓":answered?answered+"/5":"·"}</span></div>`;
    }).join("");
    const medals = badges.map(([key, target, name, task, unit, path]) => {
      const value = Math.min(target, count(totals[key])), lit = value >= target;
      if (lit) earned++;
      return `<div class="ms-badge${lit?" ms-lit":""}">
        <svg class="ms-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg>
        <div><div class="ms-row"><span class="ms-badge-title">${name}</span><span class="ms-gold">${lit?"已獲得":value+" / "+target+" "+unit}</span></div>
        <div>${task} ${target} ${unit}</div><div class="ms-track" aria-hidden="true"><span style="width:${100*value/target}%"></span></div></div>
      </div>`;
    }).join("");
    const now = days[today] || {}, left = Math.max(0, 5-count(now.n));
    const next = complete >= goal
      ? "已達週目標！挑一句練過的英文，換個主詞再說一次。"
      : now.done ? "今天完成了！明天再練五題，試著不看提示。"
      : left ? "今天" + (left===5?"練五題":"再練 "+left+" 題") + "就能完成一天，不必連續。"
      : "看完今天的解析，完成這回練習。";
    return css + `<section class="tgms5" aria-label="練習進度與成就">
      <div class="ms-body"><div class="ms-row"><span class="ms-large">近七天</span><span class="ms-gold">完成 ${complete} 天 · 目標 ${goal} 天</span></div>
      <div class="ms-week">${cells}</div>
      ${n ? '<div class="ms-note">共練 '+n+' 題，首答正確 '+right+' 題</div>' : ""}
      <div>${next}</div></div>
      <details><summary class="ms-summary"><span>永久徽章　${earned} / ${badges.length}</span></summary>${medals}</details>
    </section>`;
  }
  root.TGMilestones5 = {render};
})(window);
