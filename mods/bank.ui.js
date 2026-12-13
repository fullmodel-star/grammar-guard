// 僅有共用題卡支援新題型，傳統技能問答繼續使用單空格。
(function (U, TG) {
  "use strict";
  const card = U.qcard;
  card.kinds.push(...TG.QK_CARD_OK);
  card.draft = card.draft.filter(k => !card.kinds.includes(k));
  const pick = U.pickQ;
  U.pickQ = function (opts) {
    return pick(opts?.use === "choice" ? { ...opts, use: "panel" } : opts);
  };
})(window.TGUI, window.TG);
