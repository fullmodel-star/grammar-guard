// 外掛：flow（畫面端）— 上線後 UI/UX 流程修正（2026-11-24 流程組；依據 _research/UIUX檢視_20261124/報告_流程.md P1-1、P1-2、P1-4、P1-5）
//
// 1. 手機返回鍵（P1-1）：接上瀏覽器歷史紀錄。不在主選單（或主選單上開著錯題本）時，歷史紀錄多一筆「守門」；
//    按返回＝吃掉這一筆，改成關掉最上面那一層（試煉之火面板、教學卡、錯題本、子畫面、簡報、地圖、結算），還沒回到主選單就再補一筆。
//    戰鬥中按返回＝打開暫停選單（暫停中再按＝繼續），不會直接丟掉這一局；回到主選單後歷史紀錄的守門會收掉，再按返回才照常離開 App。
// 2. 長頁面頂端固定返回鈕（P1-2）：隊伍、技能樹、裝備／天賦、召喚獸、同伴、每日一關／學習報告、錯題本頂端多一條固定的「‹ 回…」，
//    文字照抄該頁最底下的返回鈕（回隊伍／回主選單／回關卡簡報），按了等於按底下那顆；電腦按 Esc 也一樣。
// 3. 錯題本（P1-4）：主選單「待複習 N 題」與學習報告的入口 → 列出錯題（題目、文法點、看解析），可以一題一題練；
//    第一次就答對＝從錯題本移到「驗收中」（12-07 C 組，mods/srs.js），答錯或第二次才答對就留著。
//    頁頂「今日驗收 N 題」：驗收中到期的題（隔天、3 天後各一次），可以不做；驗收答錯回錯題本。改錯、排句題也能練（TGUI.qplay，mods/srs.ui.js）。
//    12-07b：3 天後那次（最後一次）優先換一句同小規則的新句（TGSRS.altFor），題卡上方寫「這次換一句新的考你」；答對算原題畢業。
//    錯題練習、驗收都記進家長報告的每日題數（TGPARENT.logAnswer）。返回鍵／Esc 也會關休息提醒卡（＝再玩一下）、備份進度視窗。
// 4. 新版更新的時機（P1-5）：index.html 的更新區塊問 TGFLOW.updWhere()／updDecide() 決定「現在套用／顯示提示／等一下」。
//
// 純邏輯在 LOGIC（node 測試 test/flow.test.js）；瀏覽器部分只讀畫面狀態、點既有的按鈕，不改遊戲規則。
(function () {
  "use strict";

  // ════════════════════ 純邏輯 ════════════════════
  // 返回鍵要做什麼。st：{ trial, coach, review, reviewQ, battle, paused, top }（top＝最上面那一層全畫面的 id，主選單＝"ovMenu"）
  //   回傳 { act }：closeTrial／closeCoach／closeReviewQ／closeReview／resume／pause／screen（點該畫面的返回鈕）／none（已在主選單，交給瀏覽器）
  //   12-07b：休息提醒卡（#paRemind）最上層＝closeRemind（等於按「再玩一下」，不會丟掉這一局）；備份進度視窗（#skPanel）＝closeBackup
  function backPlan(st) {
    st = st || {};
    if (st.remind) return { act: "closeRemind" };
    if (st.backup) return { act: "closeBackup" };
    if (st.trial) return { act: "closeTrial" };
    if (st.coach) return { act: "closeCoach" };
    if (st.popup) return { act: "closePopup" };   // 12-08 第四輪評測（介面）：主角進化等慶祝彈窗（不是 .ov）先關
    if (st.reviewQ) return { act: "closeReviewQ" };
    if (st.review) return { act: "closeReview" };
    if (st.battle) return { act: st.paused ? "resume" : "pause" };
    if (st.top && st.top !== "ovMenu") return { act: "screen", id: st.top };
    return { act: "none" };
  }
  // 歷史紀錄要不要有守門那一筆：主選單上什麼都沒開＝不用（按返回照常離開）；其他狀況都要
  function needGuard(st) { return backPlan(st).act !== "none"; }

  // 有新版時現在要做什麼。c：{ where, touched, sinceOpen, idle, visible }
  //   where：menu（主選單、沒有局）／battle（戰鬥進行中）／paused（戰鬥中、暫停選單開著）／end（結算、全破畫面）／other（地圖、簡報、子畫面）
  //   apply＝直接換新版（只在主選單、孩子沒在操作時）；banner＝顯示提示（孩子自己按；主選單、結算、暫停選單才顯示）；
  //   wait＝先不要（戰鬥中不蓋按鈕；地圖、簡報、子畫面頂端有返回鈕，也先不蓋，回主選單再說；背景分頁）
  //   不會永遠卡住：打開（或切回）App 10 秒內停在主選單沒操作、或在主選單閒置 30 秒＝直接換；主選單、結算、暫停時一直有提示可以按。
  const UPD = { OPEN_MS: 10000, IDLE_MS: 30000 };
  function updDecide(c) {
    c = c || {};
    if (c.visible === false) return "wait";
    if (c.where === "battle" || c.where === "other") return "wait";
    if (c.where === "menu" && !c.touched && (+c.sinceOpen || 0) < UPD.OPEN_MS) return "apply";
    if (c.where === "menu" && (+c.idle || 0) >= UPD.IDLE_MS) return "apply";
    return "banner";
  }
  // 提示文字要誠實：暫停中更新＝這一局重來；結算畫面更新＝成績已經存好；其他＝回主選單
  function updText(where) {
    if (where === "paused" || where === "battle") return "這一局會重新開始，存檔都會保留";
    if (where === "end") return "會回到主選單；這一局的成績已經存好";
    return "會回到主選單，存檔都會保留";
  }

  // 錯題本清單：S.wrongQ 的題號（依加入順序）對到題庫；題庫裡找不到的（下架）略過
  function wrongList(wrongQ, qdb) {
    const by = new Map(); for (const q of (qdb || [])) if (q && q.id) by.set(q.id, q);
    const out = [];
    for (const id of Object.keys(wrongQ || {})) { if (!wrongQ[id]) continue; const q = by.get(id); if (q) out.push(q); }
    return out;
  }
  // 錯題本練習的結果：第一次就答對＝拿掉；答錯、第二次才答對＝留著（跟戰鬥一樣：第二次答對會收進錯題本）
  // 12-07 C 組：第一次就答對不是直接畢業，移到「驗收中」（隔天再考，mods/srs.js）
  function srsMod() {
    if (typeof globalThis !== "undefined" && globalThis.TGSRS) return globalThis.TGSRS;
    try { return require("./srs.js"); } catch (e) { return null; }   // node 測試（瀏覽器沒有 require＝丟錯，回 null）
  }
  // 12-08（GPT 審查第 8 條）：練習、驗收答過的題也記成做過（TG.noteSeen）
  const noteSeen = (S, id) => { try { const T = globalThis.TG; if (T && T.noteSeen) T.noteSeen(S, id); } catch (e) {} };
  function practiceResult(S, id, ok, tried) {
    if (!S || !S.wrongQ || !id) return false;
    noteSeen(S, id);
    const R = srsMod();
    if (ok && !tried) {
      const had = !!S.wrongQ[id];
      delete S.mods?.review?.forms?.[id];
      if (R) R.enter(S, id); else delete S.wrongQ[id];
      if (S.mods && S.mods.review && S.mods.review.due) delete S.mods.review.due[id];   // 12-07：錯題本答對也算複習過，進下一關不再重考
      return had;
    }
    if (R) R.onAnswer(S, id, false);
    S.wrongQ[id] = 1; return false;
  }
  // 今日驗收一題：ok＝第一次就答對 → "step2"／"passed"／"back"（回錯題本）／null
  function verifyResult(S, id, ok, tried, now, alt, shown) { if (S) noteSeen(S, shown || id); const R = srsMod(); return R ? R.check(S, id, !!ok && !tried, now, !!alt) : null; }

  const LOGIC = { backPlan, needGuard, updDecide, updText, wrongList, practiceResult, verifyResult, UPD };
  if (typeof module === "object" && module.exports) module.exports = LOGIC;

  // ════════════════════ 以下只在瀏覽器 ════════════════════
  if (typeof window === "undefined" || typeof document === "undefined" || !window.TGUI || !window.TG) return;
  const W = window, U = W.TGUI, TG = W.TG, esc = U.esc, app = document.getElementById("app");
  const $ = id => document.getElementById(id);
  const vis = el => !!el && el.isConnected && !el.classList.contains("hide");
  const uic = n => (U.uic ? U.uic(n, false) : "");

  const css = document.createElement("style");
  css.textContent = `
.fl-top{position:sticky;top:0;z-index:5;align-self:stretch;flex:0 0 auto;display:flex;margin:0 -16px;padding:6px 12px 10px;background:linear-gradient(#0d1528f2 75%,#0d152800);pointer-events:none}
.fl-top button{pointer-events:auto;display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:0 14px 0 8px;border-radius:12px;border:1px solid #4b6478;background:#121c33e6;color:#F3D494;font-weight:800;font-size:15px}
.fl-top button svg{width:20px;height:20px}
#ovKnight>.fl-top{margin:0 -12px}   /* 技能樹頁左右留白 12px，原本 -16px 會多出 4px 可以左右滑 */
#ovKnight .kn-tabs{top:58px}   /* 技能樹的路線分頁本來黏在最上面：讓到頂端返回鈕下面 */
.rv-pr .hd svg{width:24px;height:24px;flex:0 0 auto}
#bWrongBook{font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;min-height:32px}
#bWrongBook i{font-style:normal;margin-left:2px;opacity:.8}
#ovReview .rv-wrap{width:100%;max-width:640px;display:flex;flex-direction:column;gap:12px;text-align:left}
#ovReview h2{text-align:center;display:flex;align-items:center;justify-content:center;gap:8px}
#ovReview h2 svg{width:28px;height:28px}
#ovReview .rv-help{color:var(--sub);font-size:14px;line-height:1.6}
#ovReview .rv-go{display:flex;gap:8px;flex-wrap:wrap}
#ovReview .rv-go .big{flex:1 1 200px}
#ovReview .rv-it{background:linear-gradient(#1a2840,#131f34);border:1px solid #2e4560;border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
#ovReview .rv-it .s{font-size:16px;line-height:1.5;color:var(--ink)}
#ovReview .rv-it .s em{font-style:normal;display:inline-block;min-width:3em;border-bottom:2px solid #E1B86A;text-align:center}
#ovReview .rv-it .g{font-size:12.5px;color:var(--sub)}
#ovReview .rv-it .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#ovReview .rv-it .r button{min-height:44px;border-radius:10px;padding:0 14px;font-weight:800;border:0;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08}
#ovReview .rv-it details{font-size:14px;color:var(--sub)}
#ovReview .rv-it details summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:#cfdcf0}
#ovReview .rv-it details p{margin:4px 0}
#ovReview .rv-empty{text-align:center;padding:20px 8px;color:var(--sub)}
#ovReview .rv-more{color:var(--sub);font-size:13px;text-align:center}
#ovReview .rv-due{background:linear-gradient(#22324e,#172540);border:1.5px solid #E1B86A;border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}
#ovReview .rv-due-hd{display:flex;align-items:center;gap:6px;font-weight:800;font-size:17px;color:#F3D494}
#ovReview .rv-due-hd svg{width:22px;height:22px}
#ovReview .rv-due-hd b{color:#fff;font-size:20px}
#ovReview .rv-wait{font-size:13px;text-align:center}
.rv-pr .rv-new{display:flex;align-items:center;gap:6px;font-size:13.5px;line-height:1.5;color:#ffe9a8;background:#E1B86A1f;border:1px dashed #E1B86A88;border-radius:10px;padding:6px 10px}
.rv-pr .rv-new svg{width:18px;height:18px;flex:0 0 auto}
#ovReview .rv-foot{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:4px}
.rv-pr{position:absolute;inset:0;z-index:40;background:rgba(6,9,20,.72);display:flex;align-items:flex-end;justify-content:center;padding:12px 12px calc(12px + env(safe-area-inset-bottom))}
.rv-pr.hide{display:none}
.rv-pr .box{width:100%;max-width:560px;max-height:100%;overflow:auto;background:var(--panel,#16213a);border:1px solid rgba(225,184,106,.5);border-radius:16px;padding:12px 14px;text-align:left;display:flex;flex-direction:column;gap:10px}
.rv-pr .hd{display:flex;align-items:center;gap:8px;font-weight:800;color:#F3D494}
.rv-pr .hd small{color:var(--sub);font-weight:600;margin-left:auto}
.rv-pr .msg{font-size:14px;line-height:1.6}
.rv-pr .msg .ok{color:var(--ok,#7bd88f);font-weight:800}
.rv-pr .msg .bad{color:#ff9a8a;font-weight:800}
.rv-pr .ft{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;position:sticky;bottom:-12px;background:var(--panel,#16213a);padding:6px 0}
.rv-pr .ft button{min-height:44px;border-radius:11px;padding:0 16px;font-weight:800;border:1px solid #4b6478;background:none;color:#cfdcf0;font-size:15px}
.rv-pr .ft button.main{border:0;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;flex:1 1 auto}
@media (min-width:900px) and (min-height:560px){.rv-pr{align-items:center}}
#ovBrief .bf-more{padding:0;overflow:hidden}
#ovBrief .bf-more>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:48px;padding:6px 14px;cursor:pointer;color:#F3D494}
#ovBrief .bf-more>summary b{flex:0 0 auto;font-size:15px}
#ovBrief .bf-more>summary span{flex:1 1 auto;min-width:0;font-size:13px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ovBrief .bf-more-in{display:flex;flex-direction:column;gap:10px;padding:0 10px 10px}
`;
  document.head.appendChild(css);

  // ───── 畫面狀態
  const inBattle = () => { const G = U.G; return !!(G && !G.over); };
  const trialOpen = () => vis($("trModal"));
  const coachEl = () => document.querySelector(".co-ov:not(.hide)");
  // 慶祝彈窗（主角進化 #knEvo）：關閉鈕 [data-kn=evoOk]；12-09 三家評測：文法大師證書（giant.ui.js 的 .gt-cert-ov，唯一的按鈕＝關閉）也算
  const POPUP_SEL = "#knEvo:not(.hide), .gt-cert-ov", popupEl = () => document.querySelector(POPUP_SEL);
  // 最上面那一層全畫面（#app 底下直接的 .ov，DOM 越後面越上層）
  function topScreen() {
    const list = [...app.querySelectorAll(":scope > .ov")].filter(vis);
    return list.length ? list[list.length - 1] : null;
  }
  function state() {
    let top = topScreen();
    if (top && top.id === "ovHero" && top.dataset.mode === "first") top = { id: "ovMenu" };   // 第一次選主角（沒有返回鈕）：當作主選單，返回鍵照常離開 App
    return { remind: !!(W.TGPARENT && W.TGPARENT.cardOpen), backup: !!$("skPanel"), popup: !!popupEl(), trial: trialOpen(), coach: !!coachEl(), review: vis($("ovReview")), reviewQ: vis(prEl), battle: inBattle(), paused: U.sheetMode === "menu", top: top ? top.id : (inBattle() ? null : "ovMenu") };
  }
  // 給 index.html 的更新區塊：現在在哪裡
  function updWhere() {
    if (inBattle()) return U.sheetMode === "menu" ? "paused" : "battle";
    if (vis($("ovEnd")) || vis($("ovFinale"))) return "end";
    const s = state();
    if (s.trial || s.review || s.reviewQ || s.remind || s.backup) return "other";
    if (s.top === "ovMenu" || (!s.top)) return "menu";
    return "other";
  }

  // ───── 各畫面的返回鈕（點下去＝原本的返回行為）
  const BACK_SEL = '[data-lt="back"],[data-hs="back"],[data-rv="back"],[data-tm="back"],[data-kn="back"],[data-gq="back"],[data-gqb="back"],[data-cr="back"],[data-mm="back"],[data-fc="back"],#cmpBack,#bWorldBack,#bBriefBack,#bToWorld,#bFinBack,#bFinMenu';
  // 12-08 程式整理：外掛畫面可登記自己的返回動作 TGFLOW.onBack("ovXxx", fn)（優先於找返回鈕）；要頂端返回列 TGFLOW.topBar("ovXxx")
  const BACK_FN = {}, BUILTIN = ["ovMenu", "ovWorld", "ovBrief", "ovEnd", "ovFinale"];
  function onBack(id, fn) { if (id && typeof fn === "function") BACK_FN[id] = fn; }
  // 12-09 三家評測：新大陸旁白（index.html contIntro 的 #ovStory，只有「出發！」鈕）：返回／Esc＝收起旁白、留在地圖（原本會被收掉後跳回主選單）
  onBack("ovStory", () => { const b = $("bStoryGo"); if (b) b.click(); else { const o = $("ovStory"); if (o) o.classList.add("hide"); } });
  const backBtnOf = ov => { if (!ov) return null; const all = [...ov.querySelectorAll(BACK_SEL)].filter(b => !b.closest(".fl-top")); return all.length ? all[all.length - 1] : null; };
  function doBack() {
    const p = backPlan(state());
    try {
      if (p.act === "closeRemind") { const b = document.querySelector('#paRemind [data-pa="more"]'); if (b) b.click(); else if (W.TGPARENT) W.TGPARENT.closeCard(); }
      else if (p.act === "closeBackup") { if (W.TGSAVE && W.TGSAVE.closePanel) W.TGSAVE.closePanel(); else { const k = $("skPanel"); if (k) k.remove(); } }
      else if (p.act === "closeTrial") { if (W.TGTRIAL && W.TGTRIAL.closePanel) W.TGTRIAL.closePanel(false); else $("trModal").classList.add("hide"); }
      else if (p.act === "closePopup") { const pe = popupEl(), b = pe && pe.querySelector("[data-kn=evoOk],button"); if (b) b.click(); else if (pe) pe.classList.add("hide"); }
      else if (p.act === "closeCoach") { const c = coachEl(), b = c && c.querySelector("[data-co]"); if (b) b.click(); else if (c) c.classList.add("hide"); }
      else if (p.act === "closeReviewQ") prClose();
      else if (p.act === "closeReview") rvClose();
      else if (p.act === "resume") { const b = document.querySelector("#sheet [data-x]"); if (b) b.click(); }
      else if (p.act === "pause") { const b = $("bPause"); if (b) b.click(); }
      else if (p.act === "screen") {
        const ov = $(p.id), f = BACK_FN[p.id], b = f ? null : backBtnOf(ov);
        if (f) f();
        else if (b) b.click();
        else {   // 12-08 程式整理：沒登記也找不到返回鈕的外掛畫面 → 先收掉它再回主選單（不會壓在主選單上面卡住）
          if (ov && !BUILTIN.includes(p.id)) ov.classList.add("hide");
          U.show("ovMenu"); U.menuInfo();
        }
      }
    } catch (e) { console.error("[flow back]", e); }
    return p.act;
  }

  // ───── 歷史紀錄守門
  const H = W.history;
  let guarded = !!(H && H.state && H.state.tgNav), skipPop = 0, syncT = 0;
  function sync() {
    syncT = 0;
    if (!H || !H.pushState || skipPop > 0) return;
    const need = needGuard(state());
    if (need && !guarded) { try { H.pushState({ tgNav: 1 }, ""); guarded = true; } catch (e) {} }
    else if (!need && guarded && H.state && H.state.tgNav) { guarded = false; skipPop++; try { H.back(); } catch (e) { skipPop--; } }   // 回到主選單：把守門收掉，下一次返回才照常離開
  }
  const later = () => { if (!syncT) syncT = setTimeout(sync, 60); };
  W.addEventListener("popstate", e => {
    if (skipPop > 0) { skipPop--; guarded = !!(e.state && e.state.tgNav); later(); return; }
    guarded = !!(e.state && e.state.tgNav);
    doBack();
    later();
  });

  // ───── 長頁面頂端固定返回鈕
  const TOPBAR = ["ovTeam", "ovKnight", "ovGearMod", "ovCreatures", "ovCmp", "ovModesMod", "ovReview", "ovLoot"];   // 12-06 UIUX：寶物庫也加頂端返回鈕   // 換主角畫面（ovHero）的返回鈕在底部固定列，不用頂端那條
  function topBar(id) { if (id && !TOPBAR.includes(id)) TOPBAR.push(id); }
  function topBars() {
    for (const id of TOPBAR) {
      const ov = $(id); if (!vis(ov)) continue;
      const src = backBtnOf(ov); let bar = ov.querySelector(":scope > .fl-top");
      if (!src) { if (bar) bar.remove(); continue; }
      const label = (src.textContent || "").replace(/\s+/g, "").trim() || "返回";
      if (!bar) { bar = document.createElement("div"); bar.className = "fl-top"; bar.innerHTML = '<button type="button" data-fl="back"></button>'; ov.insertBefore(bar, ov.firstChild); bar.firstChild.onclick = () => { const b = backBtnOf(ov); if (b) b.click(); }; }
      else if (ov.firstChild !== bar) ov.insertBefore(bar, ov.firstChild);
      const b = bar.firstChild; if (b.dataset.t !== label) { b.dataset.t = label; b.innerHTML = uic("back") + esc(label); b.setAttribute("aria-label", label); }
    }
  }
  let obsT = 0;
  const onMut = () => { if (obsT) return; obsT = requestAnimationFrame(() => { obsT = 0; try { topBars(); } catch (e) { console.error("[flow topbar]", e); } later(); }); };
  // 12-08 第四輪評測（介面）：有畫面或彈窗蓋在戰場上時，底下的頂列、地圖、按鈕列設 inert——按 Tab 不會跑到看不見的按鈕，螢幕閱讀器也不會念
  const UNDER = [".hud", "#wrap", ".bar"].map(s => app.querySelector(s)).filter(Boolean);
  const setInert = (el, on) => { if (on) { if (!el.hasAttribute("inert")) { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); el.dataset.flInert = "1"; } } else if (el.dataset.flInert) { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); delete el.dataset.flInert; } };
  function syncInert() {
    const shown = [...app.querySelectorAll(":scope > .ov")].filter(vis), top = shown[shown.length - 1] || null;
    // 12-09 第四輪（Gemini）：試煉選火、錯題練習、教學卡、休息提醒也是蓋住整個畫面的彈層
    const pop = popupEl() || $("skPanel") || [...app.querySelectorAll(":scope > #trModal, :scope > .rv-pr, :scope > .co-ov, :scope > #paRemind")].find(vis) || null;
    const cover = !!top || !!pop;
    for (const el of UNDER) setInert(el, cover);
    // 被蓋住的畫面（例如選主角畫面底下的主選單）也不能被 Tab 到；彈窗開著時最上層畫面也一起擋
    for (const ov of app.querySelectorAll(":scope > .ov")) setInert(ov, vis(ov) && (ov !== top || !!pop));
  }
  U.add("screen", syncInert); U.add("start", syncInert); U.add("leave", syncInert); syncInert();
  // 12-08 程式整理：改聽 index.html 的畫面匯流排（screen）與面板／暫停／放棄通知，不再自己監看整個 #app
  U.add("screen", onMut); U.add("sheet", later); U.add("pause", later); U.add("leave", later); U.add("start", later); U.add("end", later);

  // ───── 鍵盤：Esc 關掉最上面那一層（戰鬥中交給 index.html 原本的 Esc：暫停選單／關面板）
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "")) return;
    const s = state();
    if (s.battle && !s.trial && !s.reviewQ && !s.remind && !s.backup) return;
    const p = backPlan(s); if (p.act === "none" || p.act === "pause" || p.act === "resume" || p.act === "closeCoach") return;
    e.preventDefault(); doBack();
  });

  // ═════ 錯題本
  const rv = document.createElement("div"); rv.className = "ov hide"; rv.id = "ovReview"; app.appendChild(rv);
  const prEl = document.createElement("div"); prEl.className = "rv-pr hide"; prEl.setAttribute("role", "dialog"); prEl.setAttribute("aria-label", "錯題練習"); app.appendChild(prEl);
  let rvFrom = "menu", queue = [], pr = null, limit = 30, mode = "wrong";
  // 12-09 第四輪（Gemini）：錯題練習／今日驗收也套亂猜防護（qcard createPace，和過關前複習一樣：2.5 秒內連錯 2 題暫停 5 秒、選項變灰）
  let prPace = null, prPaceT = 0;
  const prPaceStop = () => { if (prPaceT) { clearInterval(prPaceT); prPaceT = 0; } };
  function prPaceRun() {
    prPaceStop();
    prPaceT = setInterval(() => { const p = pr; if (!p || !prPace) { prPaceStop(); return; } if (!prPace.tick(prEl, p)) { prPaceStop(); prRender(); } }, 250);
  }   // mode：wrong＝錯題練習、verify＝今日驗收
  const QD = () => (typeof W.QDB !== "undefined" && Array.isArray(W.QDB) ? W.QDB : (typeof QDB !== "undefined" ? QDB : []));   // eslint-disable-line no-undef
  const gpName = q => { try { const G = W.QDB_GP || (typeof QDB_GP !== "undefined" ? QDB_GP : null); return (G && q.gp && G[q.gp] && G[q.gp].name) || ""; } catch (e) { return ""; } };   // eslint-disable-line no-undef
  const list = () => wrongList(U.S.wrongQ, QD()).map(q=>TG.reviewSource(U.S,q));
  const dueIds = () => { const R = srsMod(); return R ? R.dueIds(U.S, null, QD()) : []; };
  const stemHtml = q => esc(q.q || "").replace(/_{3}/g, "<em>？</em>");
  const filled = q => TG.kindOf && TG.kindOf(q) === "order" ? "<b>" + esc(TG.qFull ? TG.qFull(q) : q.q) + "</b>" : esc(q.q || "").replace("___", "<b>" + esc((q.o || [])[0] || "") + "</b>");   // 12-08：排句含固定句尾
  // 12-08 判題掃描：錯誤段落照字的邊界找（I saw a elephant 的 a 不是 saw 裡的 a）
  const fixAns = q => { const bi = TG.fixAt ? TG.fixAt(q) : q.q.indexOf(q.bad); return bi < 0 ? esc(q.q) : esc(q.q.slice(0, bi)) + "<s>" + esc(q.bad) + "</s> <b>" + esc((q.o || [])[0] || "") + "</b>" + esc(q.q.slice(bi + q.bad.length)); };
  function rvOpen(from) {
    rvFrom = from || "menu"; limit = 30;
    if (rvFrom === "report") { const m = $("ovModesMod"); if (m) m.classList.add("hide"); }
    U.show(null); rvRender(); rv.classList.remove("hide"); rv.scrollTop = 0;
  }
  function rvClose() {
    prClose(true); rv.classList.add("hide");
    if (rvFrom === "report" && U.openReport) U.openReport(); else { U.show("ovMenu"); U.menuInfo(); }
  }
  // 12-07 C 組：頁頂「今日驗收」（驗收中到期的題，可以不做）
  function dueHtml() {
    const R = srsMod(); if (!R) return "";
    if (R.prune && R.prune(U.S, QD())) U.save();   // 12-07b：題庫下架的題不留在「驗收中」
    const nd = dueIds().length, M = R.store(U.S), wait = Object.keys(M.items).length - nd, passed = M.passed | 0;
    const more = (wait > 0 ? '還有 ' + wait + ' 題在驗收中，到期會出現在這裡。' : '') + (passed > 0 ? '已經學會 <b>' + passed + '</b> 題。' : '');
    if (!nd) return more ? '<div class="rv-help rv-wait">' + more + '</div>' : "";
    return '<div class="rv-due"><div class="rv-due-hd">' + uic("star") + '今日驗收 <b>' + nd + '</b> 題</div>' +
      '<div class="rv-help">前幾天練對的錯題，今天再考一次（可以不做）。<b>第一次就答對</b>才算通過，答錯會回到錯題本。' + (more ? '<br>' + more : '') + '</div>' +
      '<div class="rv-go"><button class="big" data-rv="verify">' + uic("next") + '開始驗收（' + nd + ' 題）</button></div></div>';
  }
  function rvRender() {
    const L = list(), n = L.length, shown = L.slice(0, limit);
    const back = rvFrom === "report" ? "回學習報告" : "回主選單", due = dueHtml(), hasDue = due.indexOf("rv-due") >= 0;
    rv.innerHTML = '<div class="rv-wrap"><h2>' + uic("book") + '錯題本</h2>' + due +
      (n ? '<div class="rv-help">錯題一共 <b>' + n + '</b> 題。<b>第一次就答對</b>，這題移到「驗收中」：隔天、3 天後各再考一次都答對，才算真的學會。答錯會留著，之後打仗時也會優先再考。</div>' +
           '<div class="rv-go"><button class="big' + (hasDue ? ' ghost' : '') + '" data-rv="all">' + uic("next") + '開始複習錯題</button></div>'
         : '<div class="rv-empty">' + (hasDue ? '錯題本裡沒有要練的題目了。' : '錯題本是空的，太厲害了！<br>打仗時答錯的題目會收進這裡。') + '</div>') +
      shown.map(q => '<div class="rv-it" data-id="' + esc(q.id) + '"><div class="s">' + (TG.kindOf && TG.kindOf(q) === "order" ? (q.zh ? '排句子：' + esc(q.zh) : '排句子') : stemHtml(q)) + '</div>' + (q.zh && !(TG.kindOf && TG.kindOf(q) === "order") ? '<div class="g">' + esc(q.zh) + '</div>' : '') +
        '<div class="r"><button type="button" data-rv="one" data-id="' + esc(q.id) + '">練一次</button><span class="g">' + esc(gpName(q)) + '</span></div>' +
        '<details><summary>看答案和解析</summary><p>' + (TG.kindOf && TG.kindOf(q) === "fix" && q.bad ? fixAns(q) : filled(q)) + '</p>' + (q.e ? '<p>' + esc(q.e) + '</p>' : '') + '</details></div>').join("") +
      (n > shown.length ? '<button class="big ghost" data-rv="more">再顯示 ' + Math.min(30, n - shown.length) + ' 題（還有 ' + (n - shown.length) + ' 題）</button>' : '') +
      '<div class="rv-foot"><button class="big ghost" data-rv="back">' + uic("back") + back + '</button></div></div>';
    if (U.paintIcons) U.paintIcons(rv);
  }
  rv.addEventListener("click", ev => {
    const b = ev.target.closest("[data-rv]"); if (!b || b.closest(".fl-top")) return;
    const a = b.dataset.rv;
    if (a === "back") rvClose();
    else if (a === "more") { limit += 30; rvRender(); }
    else if (a === "all") { mode = "wrong"; queue = list().map(q => q.id); prNext(); }
    else if (a === "one") { mode = "wrong"; queue = [b.dataset.id]; prNext(); }
    else if (a === "verify") { mode = "verify"; queue = dueIds(); prNext(); }
  });
  // 這一題還在不在（練習：還在錯題本；驗收：還在驗收中）
  const live = id => mode === "verify" ? !!(srsMod() && srsMod().store(U.S).items[id]) : !!U.S.wrongQ[id];
  // 挖空題用題卡（qcard）；改錯、排句用 TGUI.qplay（mods/srs.ui.js）；兩種都畫不出來就跳過
  function makeQ(q) {
    // 12-08 T 組：錯題練習（不含今日驗收）可以轉成打字題的挖空題，一半機會改用打字方式考同一題（mods/typein.ui.js；作答照原題號記）
    const TI = U.typein;
    if (mode === "wrong" && TI && TI.enabled && TI.ok(q) && Math.random() < (TI.practiceP != null ? TI.practiceP : 0.5)) return { play: TI.make(q) };
    const card = U.qcard && U.qcard.render ? U.qcard.render(q, {}) : null;
    if (card && card.ok) return { card };
    if (U.qplay && U.qplay.ok(q)) return { play: U.qplay.make(q) };
    return null;
  }
  // 練習面板（題卡沿用 qcard：第一次答錯先拿掉一個錯選項、給規則提示；第二次才給完整解析）
  function prNext() {
    const by = new Map(QD().map(q => [q.id, q]));
    let q = null, m = null, orig = null, alt = false;
    while (queue.length && !m) {
      const id = queue.shift(); if (!live(id)) continue;
      q = by.get(id) || null; orig = id; alt = false;
      // 12-07b：最後一次驗收換一句同小規則的新句（mods/srs.js altFor）；畫不出來或找不到才考原題
      if (q && mode === "verify") {
        const R = srsMod(); let am = null;
        const a = R && R.altFor ? R.altFor(U.S, id, QD(), x => !!(am = makeQ(x))) : null;
        if (a && am) { q = a; m = am; alt = true; }
      }
      if (!m) m = q ? makeQ(q) : null;
    }
    if (!m) { prClose(); return; }
    if (!prPace && U.qcard && U.qcard.createPace) prPace = U.qcard.createPace();
    pr = { t0: performance.now(), q, orig, alt, card: m.card || null, play: m.play || null, tried: false, done: false, left: queue.length, mode };
    prRender();
  }
  function prRender() {
    const p = pr; if (!p) return;
    const ver = p.mode === "verify";
    prEl.innerHTML = '<div class="box"><div class="hd">' + uic(ver ? "star" : "book") + (ver ? '今日驗收' : '錯題練習') + '<small>' + (p.left ? '後面還有 ' + p.left + ' 題' : '最後一題') + '</small></div>' +
      (ver && p.alt ? '<div class="rv-new">' + uic("star") + '最後一次驗收：這次換一句新的考你（同一個文法規則）</div>' : '') +
      '<div class="rv-q">' + (p.card ? p.card.html : p.play.html()) + '</div><div class="msg" aria-live="polite"></div>' +
      '<div class="ft"><button type="button" data-pr="close">' + (p.done ? '回錯題本' : (ver ? '先不驗收了' : '先不練了')) + '</button>' + (p.done ? '<button type="button" class="main" data-pr="next"' + (prPace && prPace.active ? ' disabled' : '') + '>' + (p.left ? '下一題' : '完成') + '</button>' : '') + '</div></div>';
    if (U.paintIcons) U.paintIcons(prEl);
    if (p.card) {
      p.card.bind(prEl.querySelector(".rv-q"), i => prPick(i));
      if (p.done) p.card.reveal(p.pick);
      else { for (const i of (p.card.gone || [])) p.card.mark(i, "gone"); if (p.retryMsg) p.card.say(p.retryMsg, true); }
      if (prPace && prPace.active) prPace.apply(p.card);   // 倒數中：題目留著、選項變灰
    }
    else p.play.bind(prEl.querySelector(".rv-q"), r => { p.tried = !!r.tried; prFinish(!!r.ok, r.wrongT || null); });
    if (p.msg) prEl.querySelector(".msg").innerHTML = p.msg;
    prEl.classList.remove("hide");
    const nb = prEl.querySelector('[data-pr="next"]'); if (nb) try { nb.focus({ preventScroll: true }); nb.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }
  function prPick(i) {
    const p = pr; if (!p || p.done || !p.card) return;
    const o = p.card.opts[i]; if (!o) return;
    if (prPace && prPace.active) return;
    const cool = !!(prPace && prPace.attempt(p, !!o.ok));
    if (!o.ok && !p.tried && U.qcard.canRetry && U.qcard.canRetry(p.card)) {
      p.tried = true; p.card.mark(i, "gone"); p.retryMsg = U.qcard.retry(p.q, o.t); p.card.say(p.retryMsg, true); U.beep && U.beep(260, .15, "triangle", .04);
      if (cool) { prRender(); prPaceRun(); }
      return;
    }
    if (cool) prPaceRun();
    p.pick = i;
    prFinish(!!o.ok, o.ok ? null : o.t);
  }
  function prFinish(ok, wrongT) {
    const p = pr; if (!p || p.done) return;
    p.done = true;
    const first = ok && !p.tried;
    if (p.mode === "verify") {
      const r = verifyResult(U.S, p.orig || p.q.id, ok, p.tried, undefined, p.alt, p.q.id);   // 換新句時記的是畫面上那一句
      if (p.alt && !first) { const R = srsMod(); if (R && R.noteMiss) R.noteMiss(U.S, p.q.id); }
      p.msg = r === "passed" ? '<span class="ok">驗收通過，畢業了！</span>' + (p.alt ? '換一句新的也會，這個規則真的學會了。' : '這題真的學會了。')
        : r === "step2" ? '<span class="ok">驗收通過！</span>3 天後再考最後一次。'
        : ok ? '<span class="ok">第二次答對了。</span>' + (p.alt ? '原本那題' : '這題') + '先回到錯題本，再練一次就好。'
        : '<span class="bad">不對喔。</span>' + (p.alt ? '原本那題' : '這題') + '回到錯題本，看完解析再練一次。';
    } else {
      const removed = practiceResult(U.S, p.q.id, ok, p.tried);
      p.msg = ok ? (removed ? '<span class="ok">答對了！</span>這題移到「驗收中」：明天再考一次，確認真的會了。' : '<span class="ok">第二次答對了！</span>這題先留在錯題本，下次第一次就答對就會移到驗收中。')
                 : '<span class="bad">不對喔。</span>這題留在錯題本，看完解析再練一次。';
    }
    try { W.TGPARENT && W.TGPARENT.logAnswer && W.TGPARENT.logAnswer(p.q, first); } catch (e) {}   // 12-07b：錯題本練習、驗收也算進家長報告的每日題數
    U.save();
    if (U.lootReview) try { U.lootReview(first); } catch (e) {}   // 12-02 寶物庫：錯題本第一次就練對（驗收也一樣），累積寶箱（mods/loot.ui.js）
    p.msg += U.qcard.explain ? U.qcard.explain(p.q, ok ? null : wrongT, { answer: !ok }) : "";
    if (ok && U.beep) U.beep(880, .12, "triangle", .04);
    try { U.qcard.speakQ && U.qcard.speakQ(p.q); } catch (e) {}
    prRender();
  }
  function prClose(silent) { prPaceStop(); pr = null; queue = []; prEl.classList.add("hide"); prEl.innerHTML = ""; if (!silent && vis(rv)) { const y = rv.scrollTop; rvRender(); rv.scrollTop = y; } }
  prEl.addEventListener("click", ev => {
    const b = ev.target.closest("[data-pr]"); if (b) { if (b.dataset.pr === "next") prNext(); else prClose(); return; }
    if (ev.target === prEl) prClose();
  });
  document.addEventListener("keydown", e => {
    if (!pr || !pr.done || vis(prEl) === false) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); prNext(); }
  });

  // 主選單「待複習 N 題」（index.html 的 #bWrongBook）
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("#bWrongBook"); if (b) rvOpen("menu"); });

  // ═════ 簡報分層（P1-6，依 05_品牌資源\01_品牌規範\05_App套用範本\App文字分層規則.md）
  // 第一屏只放：關卡頭、試煉之火入口（緊接在關卡頭下面）、會出現的怪、本關文法、星星怎麼拿（這關已三星就收進「詳細」）、巨獸說明（.gt-brief，巨獸關的規則與星星）；
  // 出征陣容、英雄挑戰、主角絕招、裝備、同伴、鐵人、隊伍收進「詳細」。
  // 用 briefBind 掛勾（本檔排在所有簡報外掛之後載入＝其他外掛都綁好了才搬）；只搬 DOM 節點，事件與 id 都不變。
  function briefFold(root, st) {
    if (!root) return;
    const l = root.querySelector(".bf-l"), r = root.querySelector(".bf-r"); if (!l || !r || root.querySelector(".bf-more")) return;
    const three = !!(st && U.S.prog && U.S.prog[st.i] && U.S.prog[st.i].stars >= 3);
    const gram = r.firstElementChild && r.firstElementChild.classList.contains("parch") ? r.firstElementChild : null;   // 本關文法
    const isCore = el => el.classList.contains("bf-hd") || el.classList.contains("gt-brief") || !!el.querySelector(".foes") || (!three && !!el.querySelector(".bf-rule")) || el === gram;
    let trCard = $("trBrief"); while (trCard && trCard.parentElement !== l && trCard.parentElement !== r) trCard = trCard.parentElement;   // 試煉之火入口（trial.ui 的卡）
    const tr = trCard;
    const move = [...l.children, ...r.children].filter(el => !isCore(el) && el !== tr && (el.textContent || "").trim());
    const hd = l.querySelector(":scope > .bf-hd"), wide = !!(W.matchMedia && W.matchMedia("(min-width:900px) and (min-height:560px)").matches);
    if (tr && wide && gram) gram.after(tr);   // 寬螢幕：右欄「本關文法」下面（左欄是關卡頭＋怪）
    else if (tr && hd) hd.after(tr);          // 手機：緊接在關卡頭下面，第一屏看得到
    if (!move.length) return;
    const names = []; for (const el of move) { const h = el.querySelector("h4, .kn-bt b, button span, b"); const t = h ? (h.textContent || "").replace(/[（(].*$/, "").replace(/\s+/g, "").slice(0, 8) : ""; if (t && !names.includes(t)) names.push(t); }
    const d = document.createElement("details"); d.className = "card bf-more";
    d.innerHTML = '<summary><b>詳細</b><span>' + esc(names.slice(0, 4).join("・") + (names.length > 4 ? "…" : "")) + '</span></summary><div class="bf-more-in"></div>';
    const box = d.lastChild; for (const el of move) box.appendChild(el);
    r.appendChild(d);
  }
  U.add("briefBind", (st, root) => { try { briefFold(root, st); } catch (e) { console.error("[flow brief]", e); } });

  W.TGFLOW = { onBack, topBar, backPlan, updDecide, updText, updWhere, doBack, openWrongBook: rvOpen, closeWrongBook: rvClose, state, sync, UPD };
  U.openWrongBook = rvOpen;
  later();
})();
