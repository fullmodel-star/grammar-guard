(function (TG) {
  "use strict";
  const style = document.createElement("style");
  style.textContent = `
    .twsheet .ev-aim{display:flex;align-items:center;gap:5px;margin:9px 0;color:#c6d7e7;font-size:13px}
    .twsheet .ev-aim button{min-height:44px;flex:1;color:#e4efff;border:1px solid #51677b;border-radius:10px;background:#17283d;font:inherit;font-weight:700;padding:4px}
    .twsheet .ev-aim button[aria-pressed=true]{background:#443821;border-color:#f3d494;color:#ffe8ad}
    .twsheet .grid:has(.ebr){grid-template-columns:repeat(2,minmax(0,1fr))}
    .twsheet .ebr small{flex:1;line-height:1.45;font-size:13px;color:#d9e5ee}
    .twsheet .ebr button{width:100%}
  `;
  document.head.appendChild(style);

  function bookPanel(s, tw, sell) {
    const left = Math.max(0, TG.bookCap(s) - (s.bookN || 0));
    const count = s.towers.filter(t => TG.inBookAura(tw, t)).length;
    let html = '<div class="stats">每答對一題多得 1 能量，剩 ' + left + ' 次。賣出後本關無法再蓋。</div>';
    if (tw.branch) {
      html += '<div class="eup-note">' + TG.BRANCHES.book[tw.branch].desc +
        (tw.branch === "B" ? '（範圍內 ' + count + ' 座）' : '') + (tw.sealT > 0 ? '・封印中' : '') + '</div>';
    } else if (!s.branchOk) {
      html += '<div class="eup-note">通過第 4 關後可選擇專精。</div>';
    } else {
      const price = s.freeUpN > 0 ? "免費" : TG.energyCost("up", s, tw) + " 能量";
      html += '<div class="eup-note">選定後本關無法更換</div><div class="grid">' +
        ["A", "B"].map(k => {
          const opt = TG.BRANCHES.book[k];
          return '<div class="tbtn ebr"><b>' + opt.name + '</b><small>' + opt.desc +
            (k === "B" ? '（目前 ' + count + ' 座）' : '') + '</small><button data-eup="' + k +
            '" aria-label="專精為' + opt.name + '，' + price + '">專精 ' + price + '</button></div>';
        }).join("") + '</div><div class="eup-note" id="eupNote"></div>';
    }
    return html + '<div class="row">' + sell + '</div>';
  }

  TG.evolutionPanel = (s, tw, body, sell) => {
    if (tw.type === "book") return bookPanel(s, tw, sell);
    const selected = tw.aim || (tw.type === "arrow" && tw.branch === "A" ? "strong" : "front");
    if (TG.hasBookAura(s, tw)) body += '<div class="eup-note">真理之塔加成・傷害另加 ' + TG.BRANCHES.book.B.boost + '%</div>';
    return body + '<div class="ev-aim" role="group" aria-label="優先攻擊目標">優先攻擊' +
      [["front", "近城門"], ["strong", "血最多"], ["weak", "血最少"]].map(([id, label]) =>
        '<button data-aim="' + id + '" aria-pressed="' + (selected === id) + '">' + label + '</button>').join("") + '</div>';
  };
})(window.TG);
