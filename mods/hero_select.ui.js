// 外掛：hero_select（畫面端）— 開局「選你的主角」四張卡、隊伍頁「換主角」、四位主角外觀接到遊戲（ART.hero／heroTop／icon）。④畫面組；合約 mods/CONTRACT_hero.md §10、§12
//   怒氣鈕、詠唱、絕招卡、技能樹、進化通知在 mods/knight.ui.js（11-29 起四位共用）；隊伍頁在 mods/team.ui.js。
//
// 對外（TGUI.heroSel）：
//   open({ back })  打開選角畫面。還沒選過主角（S.mods.hero.picked === 0）＝第一次選（不能返回）；否則＝換主角（可返回）。戰鬥中回 false
//   close()、isOpen()、cur()（目前主角：戰鬥中看這一局，其他看存檔）、short(id)（騎士／弓手／法師／精靈）、stage(id)（畫面上該畫第幾階外觀）
// 開局選角：新玩家一進遊戲就跳出來（第 1 關之前）；舊玩家 picked＝1 不會跳。招式名稱、一句話介紹、稱號一律讀登錄資料（TG.Hero.info／kit）。
(function () {
  "use strict";
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const SHORT = { knight: "騎士", elf: "弓手", mage: "法師", sylph: "精靈" };   // 句子裡的短稱呼
  const ROLE = { knight: "擋怪", elf: "遠射", mage: "減速", sylph: "召喚＋補血" };

  // ════════════════════ 純邏輯（node 測試 test/team.test.js）
  const shortName = (TG, id) => SHORT[id] || ((TG.Hero && TG.Hero.info(id)) || {}).name || "主角";
  const lvStage = (TG, lv) => TG.heroEvo({ id: "knight", main: true, lv: Math.max(1, Math.floor(+lv) || 1) });
  const curOf = (TG, S) => (TG.Hero ? TG.Hero.cur(S) : "knight");
  // 美術鍵（ART["draw"+鍵]…）：主角一律用新外觀；夥伴只有 kit.spec.compArt 的用（騎士、森林精靈）；其他回 null＝照舊 ART.hero
  function artKey(TG, id, main) {
    const k = TG.Hero && TG.Hero.kit(id || "knight");
    return k && k.art && ((id || "knight") === main || k.spec.compArt) ? k.art : null;
  }
  // 某位角色畫面上該畫第幾階（0～4）：主角看主角等級（到過的最高階不收回）；有分階外觀的夥伴看「自己的夥伴等級」，不跟著主角
  function artStage(TG, S, id, main) {
    id = id || "knight"; main = main || curOf(TG, S);
    const mh = (S && S.mods && S.mods.hero) || {}, seen = Math.max(0, Math.min(4, (mh.look && mh.look[id]) | 0));
    if (id === main) return Math.max(seen, lvStage(TG, (S && S.hero && S.hero.lv) || 1));
    const cd = (S && S.mods && S.mods.companions) || {}, C = TG.COMP;
    const lv = Math.max((C && C.startLv && C.startLv[id]) || 1, Math.floor(+((cd.lv || {})[id])) || 0);
    return Math.max(seen, lvStage(TG, Math.min((C && C.MAX) || 20, lv)));
  }
  // 四張卡的內容（全部讀登錄資料）
  function cards(TG, S) {
    const H = TG.Hero, main = curOf(TG, S), lv = (S && S.hero && S.hero.lv) || 1;
    return H.IDS.filter(id => H.kit(id)).map(id => {
      const info = H.info(id) || {}, kit = H.kit(id), def = TG.mainDef(id) || {};
      const cfg = kit.cfg || {}, u = cfg.ULT_IDS && cfg.ULT_IDS[0], ult = (u && cfg.ULTS[u] && cfg.ULTS[u].name) || def.ult || "";
      const stage = id === main ? artStage(TG, S, id, main) : lvStage(TG, lv);
      return { id, name: info.name || def.name || id, short: shortName(TG, id), line: info.line || "", fit: info.fit || "", ult, color: def.color || "#3a5a9a",
        stage, stageName: (info.stageNames || [])[stage] || "", lastName: (info.stageNames || []).slice(-1)[0] || "", cur: id === main, recommend: id === "knight" };
    });
  }
  const needPick = S => !!(S && S.mods && S.mods.hero && S.mods.hero.picked === 0);

  const LOGIC = { shortName, artKey, artStage, cards, needPick };
  if (typeof module === "object" && module.exports) module.exports = LOGIC;

  // ════════════════════ 以下只在瀏覽器 ════════════════════
  if (typeof window === "undefined" || typeof document === "undefined" || !window.TGUI || !window.TG || !window.TG.Hero) return;
  const W = window, U = W.TGUI, TG = W.TG, esc = U.esc, app = document.getElementById("app");
  const reduced = (() => { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } })();
  const inBattle = () => { const G = U.G; return !!(G && !G.over); };
  // 目前主角：戰鬥中看這一局（隊伍第 1 位），其他看存檔
  const cur = () => { const G = U.G; if (G && !G.over && G.heroes && G.heroes[0] && TG.Hero.kit(G.heroes[0].id || "knight")) return G.heroes[0].id || "knight"; return curOf(TG, U.S); };
  const stage = id => artStage(TG, U.S, id, cur());

  // ───── 美術接線：ART.hero／heroTop／icon 對主角與有新外觀的夥伴改走四支分階美術（要包在 knight-art 的 installKnightStages 外面）
  function installArt() {
    const A = W.ART; if (!A || A.__heroArt) return; A.__heroArt = true;
    const oHero = A.hero, oTop = A.heroTop, oIcon = A.icon;
    const pick = id => { const k = artKey(TG, id || "knight", cur()); return k && typeof A["draw" + k] === "function" ? k : null; };
    A.hero = function (ctx, id, x, y, t, st) {
      const k = pick(id); if (!k) return oHero.apply(this, arguments);
      st = st || {};
      return A["draw" + k](ctx, x, y, Object.assign({}, st, { t, stage: st.stage != null ? st.stage : stage(id || "knight") }));
    };
    A.heroTop = function (id) { const k = pick(id), f = k && A[k.toLowerCase() + "Top"]; return f ? f(stage(id || "knight")) : (oTop ? oTop.apply(this, arguments) : -26); };
    A.icon = function (canvas, kind, id, lv, branch) {
      if (kind === "hero") { const k = pick(id), f = k && A[k.toLowerCase() + "Icon"]; if (f) return f.call(A, canvas, stage(id || "knight")); }
      return oIcon && oIcon.apply(this, arguments);
    };
  }
  installArt();

  // ───── 樣式（前綴 hs-）
  const css = document.createElement("style"); css.id = "heroSelCss";
  css.textContent = `
#ovHero{z-index:36;padding:12px 12px 0;gap:0}
#ovHero .hs-wrap{width:100%;max-width:1040px;flex:1 0 auto;display:flex;flex-direction:column;justify-content:center;gap:10px}
#ovHero .hs-hd{display:flex;flex-direction:column;align-items:center;gap:2px;flex:none}
#ovHero .hs-hd h2{margin:0;font-size:24px;line-height:1.3}
#ovHero .hs-hd p{margin:0;font-size:13.5px;line-height:1.5;max-width:none}
.hs-grid{flex:1 1 auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(212px,1fr);gap:10px;max-height:800px}
.hs-card{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;margin:0;padding:6px 6px 9px;border-radius:16px;border:2px solid #34496a;background:radial-gradient(90% 62% at 50% 30%,var(--hc) 0,transparent 72%),linear-gradient(#1b2a46,#101a2e);color:var(--ink);font:inherit;text-align:center;cursor:pointer;box-shadow:0 4px 12px #0007}
.hs-card:focus-visible{outline:3px solid #8af0ff;outline-offset:2px}
.hs-card.on{border-color:#ffe07a;box-shadow:inset 0 0 0 2px rgba(255,224,122,.55),0 0 20px rgba(255,215,94,.55)}
.hs-tick{position:absolute;top:6px;right:6px;z-index:2;width:24px;height:24px;border-radius:50%;border:2px solid #5a7090;background:#0c1122cc}
.hs-card.on .hs-tick{border-color:#fff3c4;background:linear-gradient(#ffe9a8,#E1B86A)}
.hs-card.on .hs-tick::after{content:"";position:absolute;left:6px;top:2px;width:5px;height:11px;border:solid #2a1d08;border-width:0 3px 3px 0;transform:rotate(45deg)}
.hs-badge{position:absolute;top:7px;left:7px;z-index:2;font-size:12px;font-weight:900;line-height:18px;padding:0 7px;border-radius:9px;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;white-space:nowrap;box-shadow:0 1px 3px #0008}
.hs-badge.now{background:linear-gradient(#bdf0ff,#6ac8ff);color:#06243a}
.hs-pic{position:relative;flex:1 1 0;min-height:74px;width:100%;margin-top:18px}
.hs-pic canvas{position:absolute;left:50%;display:block;transform:translateX(-50%);box-shadow:none;border-radius:0;pointer-events:none}
.hs-card.on .hs-pic canvas.hs-me{animation:hsBob 1.5s ease-in-out infinite}
@keyframes hsBob{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-4px)}}
.hs-next{display:none}
.hs-nm{font-family:var(--serif);font-weight:900;font-size:18px;line-height:1.3;color:#F3D494;white-space:nowrap}
.hs-name{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px 6px}
.hs-role{white-space:nowrap;background:#233b50;border:1px solid #5e8198;border-radius:6px;padding:1px 5px;color:#e1f4ff;font-size:12px;font-weight:800}
.hs-line{font-size:13px;line-height:1.4;font-weight:700;color:#eef2fa}
.hs-line span,.hs-fit span{display:inline-block}
.hs-fit{font-size:12px;line-height:1.4;color:#b9c8de}
.hs-ult{font-size:12px;line-height:1.4;color:#ffd7a0;font-weight:700}
#ovHero .hs-foot{position:sticky;bottom:0;z-index:3;flex:none;display:flex;flex-direction:column;align-items:center;gap:6px;margin:0 -12px;padding:6px 12px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(rgba(9,14,28,0),#090e1c 22%)}
#ovHero .hs-later{margin:0;font-size:13px;line-height:1.5;color:#cfdcf0;max-width:none}
#ovHero .hs-btns{display:flex;gap:8px;width:100%;max-width:460px}
#ovHero .hs-btns .big{flex:1 1 auto;min-height:50px;padding:8px 14px}
#ovHero .hs-btns .big.ghost{flex:0 0 auto}
@media (max-height:700px) and (orientation:portrait){.hs-fit{display:none}.hs-grid{grid-auto-rows:minmax(188px,1fr)}#ovHero .hs-hd h2{font-size:21px}}
@media (max-width:360px){#ovHero{padding:8px 8px 0}#ovHero .hs-wrap{gap:7px}.hs-grid{gap:7px}.hs-nm{font-size:16px}.hs-line{font-size:12.5px}.hs-badge{font-size:11px;left:5px;top:5px;padding:0 5px}.hs-tick{width:20px;height:20px;top:5px;right:5px}.hs-card.on .hs-tick::after{left:5px;top:1px;width:4px;height:9px}#ovHero .hs-foot{margin:0 -8px;padding-left:8px;padding-right:8px}}
@media (min-width:700px) and (min-height:700px){
  #ovHero .hs-hd h2{font-size:34px}#ovHero .hs-hd p{font-size:17px}
  .hs-grid{gap:16px;max-height:920px}
  .hs-card{padding:12px 12px 16px;gap:5px;border-radius:20px}
  .hs-badge{font-size:14px;line-height:24px;padding:0 10px;top:12px;left:12px;border-radius:12px}
  .hs-tick{width:30px;height:30px;top:12px;right:12px}.hs-card.on .hs-tick::after{left:8px;top:3px;width:6px;height:14px}
  .hs-pic{margin-top:26px}
  .hs-nm{font-size:25px}.hs-line{font-size:17px}.hs-fit{font-size:14.5px}.hs-ult{font-size:15px}
  #ovHero .hs-later{font-size:16px}
  .hs-next{display:flex;position:absolute;right:0;bottom:0;z-index:1;flex-direction:column;align-items:center;gap:0;font-size:12px;color:#a9b9d0;opacity:.95}
  .hs-next canvas{position:static;transform:none}
}
@media (min-width:900px){.hs-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(240px,1fr);max-height:540px;gap:12px}}
@media (min-width:900px) and (min-height:700px){.hs-card{padding-left:8px;padding-right:8px}.hs-nm{font-size:23px}.hs-line{font-size:16px}}
@media (orientation:landscape) and (max-height:500px){
  #ovHero{padding:6px 10px 0}
  #ovHero .hs-wrap{gap:6px}
  #ovHero .hs-hd{flex-direction:row;justify-content:center;align-items:baseline;gap:12px;flex-wrap:wrap}
  #ovHero .hs-hd h2{font-size:19px}#ovHero .hs-hd p{font-size:12.5px}
  .hs-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(196px,1fr);max-height:340px;gap:8px}
  .hs-fit{display:none}.hs-nm{font-size:16px}.hs-line{font-size:12.5px}
  #ovHero .hs-foot{flex-direction:row;justify-content:center;margin:0 -10px;gap:12px;padding:4px 10px calc(6px + env(safe-area-inset-bottom))}
  #ovHero .hs-btns{width:auto;flex:0 1 420px}#ovHero .hs-btns .big{min-height:44px;padding:6px 14px;font-size:16px}
  #ovHero .hs-later{font-size:12.5px;max-width:260px;text-align:left}
}`;
  css.textContent += `
#toast:has(.hs9){padding:0;border-radius:12px;overflow:hidden;background:none;box-shadow:0 5px 17px #02061788}
#toast:has(.hs9-welcome){left:50%;right:auto;transform:translateX(-50%);top:clamp(68px,15vh,136px)}
.hs9{display:flex;align-items:center;position:relative;isolation:isolate;overflow:hidden;box-sizing:border-box;
  width:min(318px,86vw);max-width:100%;min-height:62px;border:1px solid var(--rim);border-radius:inherit;text-align:left;
  color:#f8faff;background:linear-gradient(110deg,var(--ink),#0a1328 70%,var(--ink));font:600 13px/1.4 system-ui,sans-serif}
.hs9-face{align-self:stretch;width:86px;flex:none;position:relative;clip-path:polygon(0 0,100% 0,78% 100%,0 100%);background:var(--rim)}
.hs9-face:after{content:"";position:absolute;inset:0 2px 0 0;clip-path:inherit;image-rendering:auto;background:url("assets/guardians.webp") var(--crop) 46%/400% auto no-repeat}
.hs9-words{padding:7px 10px 7px 0;flex:1;min-width:0}
.hs9 b{display:block;color:var(--rim);font:800 16px/1.4 var(--serif,serif);letter-spacing:.03em}
.hs9 svg{width:26px;flex:none;margin-right:10px;color:var(--rim);filter:drop-shadow(0 0 4px var(--rim))}
.hs9-stage{min-height:46px;width:min(358px,92vw);font-size:12px}
.hs9-stage .hs9-face{width:58px}
.hs9-stage b{font-size:13px;line-height:1.25}
.hs9-stage .hs9-words{padding:4px 8px 4px 0}
@media(max-width:359px){
  .hs9-welcome{width:calc(100vw - 26px);font-size:12px}
  .hs9-welcome .hs9-face{width:72px}
  .hs9-welcome b{font-size:14px}
}
@media(prefers-reduced-motion:no-preference){
  .hs9{animation:hs9-in .26s ease-out both}
  .hs9 svg{animation:hs9-sigil .6s .12s ease-out both}
  .hs9:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,transparent 30%,var(--rim) 44%,transparent 58%);opacity:.22;animation:hs9-glint .95s ease-out both}
}
@keyframes hs9-in{from{opacity:0;transform:translateX(-14px)}}
@keyframes hs9-sigil{from{opacity:0;transform:var(--pose)}to{opacity:1;transform:none}}
@keyframes hs9-glint{from{transform:translateX(-75%)}to{transform:translateX(90%)}}
`;
  document.head.appendChild(css);

  // 只裝飾原有的提示。下一則 toast 會直接取代卡片，不佔用戰鬥面板。
  const entries = {
    knight: ["0%", "#ffda8e", "#593924", "聖盾守城", "scale(.5)", "M12 2L21 6V12Q21 17 12 22Q3 17 3 12V6ZM12 5V18M7 10H17"],
    elf: ["33.333%", "#9bf2d5", "#0c4b49", "疾風破空", "translate(-10px,10px)", "M3 21L20 4M13 4H20V11M3 15L9 9M9 21L15 15"],
    mage: ["66.667%", "#abe5ff", "#253b7f", "霜星凝結", "rotate(-75deg)", "M12 2V22M3 7L21 17M3 17L21 7M7 9L12 5L17 9V15L12 19L7 15Z"],
    sylph: ["100%", "#ffc9ef", "#60335b", "森靈綻放", "translateY(8px) scale(.6)", "M12 20Q3 19 2 9Q11 9 12 20Q13 9 22 9Q21 19 12 20ZM8 10Q8 6 12 2Q16 6 16 10"]
  };
  function entry(id, welcome) {
    const el = document.getElementById("toast"), art = document.getElementById("guardArt");
    if (!el || !entries[id] || !art?.naturalWidth || el.classList.contains("hide")) return false;
    const [crop, rim, ink, title, pose, path] = entries[id];
    const word = (TG.Hero.info(id) || {}).name || SHORT[id], msg = el.textContent;
    const card = document.createElement("span");
    card.className = "hs9 " + (welcome ? "hs9-welcome" : "hs9-stage");
    card.style.cssText = "--crop:"+crop+";--rim:"+rim+";--ink:"+ink+";--pose:"+pose;
    card.innerHTML = '<span class="hs9-face" aria-hidden="true"></span><span class="hs9-words"><b>' +
      esc(word + " · " + title) + '</b>' + esc(welcome ? "加入隊伍！按「冒險」出發" : msg) + '</span>' +
      (welcome ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>' : "");
    el.replaceChildren(card);
    W.Score9?.play("entry", id);
    return true;
  }
  function clearEntry() {
    const card = document.querySelector("#toast > .hs9");
    if (card) card.parentElement.classList.add("hide");
  }
  document.addEventListener("pointerdown", clearEntry, true);
  U.add("sheet", mode => { if (mode || U.held) clearEntry(); });

  const ov = document.createElement("div"); ov.className = "ov hide"; ov.id = "ovHero"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "選主角"); app.appendChild(ov);
  let st = null, tick = 0, beat = 0;
  const isOpen = () => !ov.classList.contains("hide");

  // 立繪：用各美術檔的 xxxIcon 直接畫向量（放大也清楚）。四位用同一個比例、腳底對齊
  const BOX = { Knight: [47, -41], Elf: [51, -41], Mage: [52, -41], Sylph: [54, -42] };   // [各 xxxIcon 的取景高, 取景上緣]；畫布寬一律放到 54，長劍、翅膀才不會被切掉
  function paintPic(c, id, stg, pose, boxW, boxH, small) {
    const kit = TG.Hero.kit(id), key = kit && kit.art, A = W.ART; if (!key || !A) return;
    const f = A[key.toLowerCase() + "Icon"]; if (!f) return;
    // 低階造型上方留白多 → 依階段決定要容納的高度，讓角色盡量大
    const tall = small ? 54 : [41, 43, 46, 50, 54][stg] || 54;
    const bw = 54, [bh, by] = BOX[key] || [54, -42], u = Math.max(0.5, Math.min(boxW / (small || stg >= 2 ? 48 : 41), boxH / tall)), d = Math.min(3, W.devicePixelRatio || 1);
    const w = Math.round(bw * u), h = Math.round(bh * u);
    c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + "px"; c.style.height = h + "px";
    if (!small) c.style.bottom = Math.max(0, Math.round((12 - (by + bh)) * u)) + "px";
    try { f.call(A, c, stg, pose || "idle"); } catch (e) { console.error("[hero pic]", e); }
  }
  function paintAll() {
    if (!st || !isOpen()) return;
    ov.querySelectorAll("canvas[data-hsp]").forEach(c => {
      const box = c.closest(".hs-pic"), id = c.dataset.hsp, m = st.cards.find(x => x.id === id); if (!box || !m) return;
      const sel = st.sel === id, knight = id === "knight";
      const pose = sel ? (beat % 4 === 1 ? "attack" : beat % 4 === 3 ? (knight ? "block" : "cast") : "idle") : "idle";
      paintPic(c, id, m.stage, pose, box.clientWidth, box.clientHeight);
    });
    ov.querySelectorAll("canvas[data-hsn]").forEach(c => { const box = c.closest(".hs-pic"); if (box && c.offsetParent) paintPic(c, c.dataset.hsn, 4, "idle", box.clientWidth * 0.26, box.clientHeight * 0.3, true); });
  }
  function paintSel() {
    ov.querySelectorAll(".hs-card").forEach(b => { const on = b.dataset.id === st.sel; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); });
    const m = st.cards.find(x => x.id === st.sel), ok = ov.querySelector('[data-hs="ok"]');
    if (ok && m) ok.textContent = st.first ? "就選" + m.name + "！" : m.cur ? "繼續用" + m.name : "換成" + m.name;
    beat = 0; paintAll();
  }
  // 中文一句話：只在逗號、頓號後面換行（避免「慢下／來」這種斷法）
  const phrases = t => String(t || "").split(/(?<=[，、：])/).map(x => '<span>' + esc(x) + '</span>').join("");
  function render() {
    const first = st.first;
    ov.dataset.mode = first ? "first" : "swap";   // flow.ui：第一次選角時按返回鍵照常離開 App
    ov.innerHTML = '<div class="hs-wrap"><div class="hs-hd"><h2>' + (first ? "選你的主角" : "換主角") + '</h2><p>' + (first ? "四位一樣強，打法不一樣" : "免費換。等級一起用，技能樹各自記") + '</p></div>' +
      '<div class="hs-grid" role="radiogroup" aria-label="四位主角">' + st.cards.map(m =>
        '<button type="button" class="hs-card' + (m.id === st.sel ? " on" : "") + '" data-hs="pick" data-id="' + m.id + '" role="radio" aria-checked="' + (m.id === st.sel) + '" style="--hc:' + esc(m.color) + '55">' +
        (first && m.recommend ? '<span class="hs-badge">新手推薦</span>' : !first && m.cur ? '<span class="hs-badge now">使用中</span>' : "") + '<i class="hs-tick" aria-hidden="true"></i>' +
        '<span class="hs-pic"><canvas class="hs-me" data-hsp="' + m.id + '" aria-hidden="true"></canvas><span class="hs-next" aria-hidden="true"><canvas data-hsn="' + m.id + '"></canvas>20 級</span></span>' +
        '<span class="hs-name"><span class="hs-nm">' + esc(m.name) + '</span><span class="hs-role">' + esc(ROLE[m.id]) + '</span></span><span class="hs-line">' + phrases(m.line) + '</span>' +
        (first && m.recommend ? '<span class="hs-fit">' + phrases("新手推薦：騎士最穩") + '</span>' : m.fit ? '<span class="hs-fit">' + phrases("適合：" + m.fit) + '</span>' : "") +
        '<span class="hs-ult">' + (first ? "絕招：" + esc(m.ult) : esc(m.stageName) + "・" + esc(m.ult)) + '</span></button>').join("") + '</div>' +
      '<div class="hs-foot"><p class="hs-later">' + (first ? "之後隨時可以在「隊伍」頁免費換主角" : "戰鬥中不能換") + '</p><div class="hs-btns">' +
      (first ? "" : '<button type="button" class="big ghost" data-hs="back">' + (U.uic ? U.uic("back", false) : "") + '回隊伍</button>') +
      '<button type="button" class="big" data-hs="ok"></button></div></div></div>';
  }
  function open(o) {
    o = o || {};
    if (inBattle()) { if (U.toast) U.toast("戰鬥中不能換主角"); return false; }
    if (!isObj((U.S.mods || {}).hero)) TG.Hero.migrate(U.S);
    const first = needPick(U.S), list = cards(TG, U.S);
    st = { first, cards: list, sel: o.sel || (first ? "knight" : curOf(TG, U.S)), back: typeof o.back === "function" ? o.back : null };
    app.appendChild(ov);   // 排在最上層（flow.ui 的返回鍵看 DOM 順序）
    render(); ov.classList.remove("hide"); ov.scrollTop = 0; paintSel();
    if (W.requestAnimationFrame) W.requestAnimationFrame(paintAll);
    clearInterval(tick); if (!reduced) tick = setInterval(() => {
      if (!isOpen()) { clearInterval(tick); return; }
      beat++; const c = ov.querySelector('.hs-card.on canvas[data-hsp]'), m = st && st.cards.find(x => x.id === st.sel);
      if (!c || !m) return;
      const box = c.closest(".hs-pic");
      paintPic(c, m.id, m.stage, beat % 4 === 1 ? "attack" : beat % 4 === 3 ? (m.id === "knight" ? "block" : "cast") : "idle", box.clientWidth, box.clientHeight);
    }, 650);
    return true;
  }
  function close() { clearInterval(tick); ov.classList.add("hide"); st = null; }
  function confirm() {
    if (!st) return;
    const { first, sel, back } = st, m = st.cards.find(x => x.id === sel);
    if (!first && sel === curOf(TG, U.S)) { close(); if (back) back(); return; }
    if (inBattle() || !TG.Hero.select(U.S, sel)) return;
    try { U.save(); } catch (e) {}
    close();
    try { U.menuInfo(); } catch (e) {}
    if (back) back();
    if (U.beep && (!first || !W.Score9)) { U.beep(660, .12, "triangle", .04); setTimeout(() => U.beep(990, .18, "triangle", .04), 110); }
    if (U.toast && m) U.toast(first ? m.name + "加入！按「冒險」出發" : "主角換成" + m.name + "了");
    if (first) entry(sel, true);
    // 換到練過等級的新主角：一次補播進化通知（每位分開記）
    if (!first) setTimeout(() => { if (U.knight && U.knight.checkEvo) U.knight.checkEvo(true); }, 450);
  }
  ov.addEventListener("click", ev => {
    const b = ev.target.closest("[data-hs]"); if (!b || !st) return;
    const k = b.dataset.hs;
    if (k === "pick") { st.sel = b.dataset.id; paintSel(); if (U.beep) U.beep(520, .07, "triangle", .03); }
    else if (k === "ok") confirm();
    else if (k === "back") { const back = st.back; close(); if (back) back(); }
  });
  let rz = 0; W.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(paintAll, 120); });
  let waiting = null, lastEntry = null;
  U.add("start", G => {
    if (isOpen()) close();
    waiting = G.stage && !G.giant && !G.sprint ? G : null;
  });
  U.add("leave", () => { waiting = null; clearEntry(); });
  U.add("frame", G => {
    if (!waiting || G !== waiting || U.held || U.sheetMode) return;
    waiting = null;
    const id = cur(), now = Date.now(), el = document.getElementById("toast");
    if (document.hidden || G.over || G.waveActive || G.wave > 0 || !el) return;
    if (lastEntry?.id === id && now - lastEntry.time < 45000) return;
    // 備戰題卡關閉後才有可操作的第一格畫面。保留剛拿到的卡片或充能提示。
    if (el.classList.contains("hide")) U.toast(G.stage.name, { ms: 1450 });
    else if (el.classList.contains("low") || el.textContent.length > 48) return;
    if (entry(id, false)) lastEntry = { id, time: now };
  });

  U.heroSel = { open, close, isOpen, cur, stage, short: id => shortName(TG, id || cur()), installArt };

  // 新玩家：一進遊戲（第 1 關之前）就選主角
  const firstRun = () => { if (needPick(U.S) && !inBattle() && !isOpen()) open(); };
  const boot = () => { installArt(); firstRun(); if (isOpen()) { app.appendChild(ov); paintAll(); } try { U.menuInfo(); } catch (e) {} };
  if (document.readyState === "complete") boot(); else W.addEventListener("DOMContentLoaded", boot);
})();
