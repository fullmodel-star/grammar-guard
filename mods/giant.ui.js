// 外掛：giant（畫面端）— 第三大陸五大巨獸戰的畫面（2026-12-08；引擎端 mods/giant.js，合約 mods/CONTRACT_giant.md）
// 畫面：地圖下方固定一個「巨獸作答區」（#gtDock）：
//   ・上半＝巨獸大圖（assets/giants/giantN.png，圖檔還沒放時退回大 emoji）、名字、血條（HP 數字，答對一題砍一截）、
//     「下一招」預告（再 N 題發動○○；輪到大招回合變紅：答對擋下＋反擊、答錯吃招）、城門命／剩幾回合／答對率、台詞泡泡。
//   ・地圖上：答錯時巨獸朝城門出招（飛彈＋城門閃紅＋「城門 −2」）；大招前一題巨獸發紅光蓄力、頭上倒數。（12-09 第二版「魔王對決」）
//   ・下半＝題目卡（TGUI.qcard.render，與側邊面板同一張卡；不限時、沒有第二次機會）。答完唸完整句、顯示解析；
//     答對自動接下一題（等護衛走完這一步），答錯要按「下一題」（讓孩子看完解析）。
//   ・決勝階段（12-09）：第一次進入「接下來每題都答對才打得倒」→ 橫幅＋台詞預警一次，狀態列加「決勝：全對就能贏」。
//   ・輸了（12-09）：不直接跳結算——先停在最後一題的解說、說明撤退原因，按「看結算」才進結算（index.html 讀 run.sbHoldUntil）。
//   ・回合制在引擎端（mods/giant.js 包住 TG.update）：畫面不用特別暫停，沒答題時戰場自己就凍結。
// 結算（end 掛勾）：記存檔 S.mods.giant、發經驗（TG.GIANT_REWARD；12-09 起不給巨獸金幣，輸了的暮影碎片由 gear.ui.js 結算列出）；輸了列出這場錯在哪些文法＋「只練這幾個」按鈕（接練習模式）；
//   五隻全倒＝「文法大師」證書（沿用 927 英語之塔「勇者榮譽證書」的做法：純 HTML/CSS、寬 360、可截圖、不寫存檔以外的東西）。
(function () {
  "use strict";
  const U = window.TGUI, TG = window.TG;
  if (!U || !TG || !TG.GIANTS) return;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nowMs = () => (window.performance && performance.now ? performance.now() : Date.now());
  const pad = n => (n < 10 ? "0" : "") + n;
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const pct = r => (r == null ? "—" : Math.round(r * 100) + "%");
  const data = () => {
    const S = U.S; if (!S.mods || typeof S.mods !== "object") S.mods = {};
    const d = (S.mods.giant = TG.giantData(S.mods.giant));
    // 12-09 三家共識 E：舊存檔的巨獸金幣一次折算成暮影碎片（每 200 換 1 枚、最多 5 枚），之後 bank.gold 歸 0
    if (!d.goldMigrated && TG.giantGoldToDusk && TG.gearData) { const n = TG.giantGoldToDusk(d, (S.mods.gear = TG.gearData(S.mods.gear))); if (n > 0) { d.goldNote = n; try { if (U.toast) U.toast("巨獸金幣已取消：舊的巨獸金幣換成暮影碎片 +" + n); } catch (e) {} } if (U.save) U.save(); }
    return d;
  };
  const gpName = gp => TG.giantGpName(gp);

  // ───── 樣式
  const CSS = `
  #gtDock{position:relative;flex:none;z-index:9;height:clamp(250px,55vh,490px);overflow:auto;background:linear-gradient(#1d1530,#120d1e);
    border-top:2px solid #b48cff66;color:#f3ecff;padding:8px 10px;box-shadow:0 -6px 18px #0008;font-size:14px;box-sizing:border-box}
  /* 12-08 第 4 批整合：直拿手機＝#app 的 flex 子項（地圖與按鈕列之間、固定高度，換題時地圖不跳）；寬螢幕＝右欄（按鈕列上方）；橫拿手機＝地圖右邊一欄 */
  @media (min-width:900px) and (min-height:560px){#gtDock{position:absolute;right:0;top:40px;bottom:var(--barh,84px);width:410px;height:auto;border-top:0;border-left:2px solid #b48cff66;box-shadow:none}
    #gtDock .gt-q .qc-stem{font-size:20px} #gtDock .gt-q .qc-opt{font-size:18px;min-height:52px}}
  @media (orientation:landscape) and (max-height:500px){#gtDock{position:absolute;right:0;top:36px;bottom:0;width:min(46vw,400px);height:auto;border-top:0;border-left:2px solid #b48cff66}}
  #gtDock.hide{display:none}
  #gtDock .gt-top{display:flex;gap:10px;align-items:center;max-width:760px;margin:0 auto}
  #gtDock .gt-pic{position:relative;width:84px;height:84px;flex:none;border-radius:14px;background:radial-gradient(circle at 50% 60%,#ffffff22,#0000);display:grid;place-items:center}
  #gtDock .gt-pic img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 3px 4px #000a)}
  #gtDock .gt-pic .gt-em{font-size:58px;line-height:1;display:none}
  #gtDock .gt-pic.noimg img{display:none} #gtDock .gt-pic.noimg .gt-em{display:block}
  #gtDock .gt-pic.hit{animation:gtHit .35s} #gtDock .gt-pic.gate{animation:gtGate .4s}
  @keyframes gtHit{0%{transform:translateX(0)}25%{transform:translateX(-6px) scale(.96);filter:brightness(2)}60%{transform:translateX(5px)}100%{transform:none}}
  @keyframes gtGate{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}
  #gtDock .gt-info{flex:1;min-width:0}
  #gtDock .gt-name{font-weight:700;font-size:15px;display:flex;justify-content:space-between;gap:6px}
  #gtDock .gt-name small{font-weight:400;opacity:.75;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #gtDock .gt-hp{position:relative;height:16px;border-radius:8px;background:#ffffff1f;margin:5px 0;overflow:hidden;box-shadow:inset 0 0 0 1px #ffffff26}
  #gtDock .gt-hp b{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#ff6b7d,#c8243a);transition:width .35s}
  #gtDock .gt-hp b.low{background:linear-gradient(#ffae5c,#e0601c)}
  #gtDock .gt-hp i{position:absolute;top:0;bottom:0;background:#fff;opacity:0;font-style:normal}
  #gtDock .gt-hp i.flash{animation:gtHpFlash .5s}
  @keyframes gtHpFlash{0%{opacity:.9}100%{opacity:0}}
  #gtDock .gt-hp span{position:absolute;inset:0;text-align:center;font-size:11px;line-height:16px;font-weight:700;text-shadow:0 1px 2px #000}
  #gtDock .gt-rage{color:#ff8a3a;font-size:12px;font-weight:700;margin-left:4px}
  #gtDock .gt-skill{font-size:13px;border-radius:8px;padding:3px 8px;margin:4px 0 2px;background:#ffffff14;border:1px solid #ffffff22}
  #gtDock .gt-skill b{color:#ffd75e}
  #gtDock .gt-skill.now{background:#7a1426;border-color:#ff6b7d;animation:gtWarn 1s infinite alternate}
  @keyframes gtWarn{from{box-shadow:0 0 0 #ff4d6a00}to{box-shadow:0 0 10px #ff4d6aaa}}
  #gtDock .gt-stat{font-size:13px;display:flex;flex-wrap:wrap;gap:4px 12px}
  #gtDock .gt-stat b{color:#ffd75e}
  #gtDock .gt-stat .bad{color:#ff8a8a}
  #gtDock .gt-say{max-width:760px;margin:6px auto 0;background:#fff;color:#2a1f3d;border-radius:12px;padding:5px 10px;font-size:13px;position:relative;display:none}
  #gtDock .gt-say.on{display:block}
  #gtDock .gt-say:before{content:"";position:absolute;left:30px;top:-6px;border:6px solid transparent;border-top:0;border-bottom-color:#fff}
  #gtDock .gt-q{max-width:760px;margin:8px auto 0}
  #gtDock .gt-wait{opacity:.8;font-size:13px;text-align:center;padding:6px}
  #gtDock .gt-next{display:block;margin:8px auto 0;padding:8px 22px;border-radius:10px;border:0;background:#ffd75e;color:#2a1f3d;font-weight:700;font-size:15px}
  #gtDock .gt-tip{font-size:12px;opacity:.7;text-align:center;margin-top:4px}
  #gtDock .gt-endbox{background:#2a1f3d;border:1px solid #9fe6ff66;border-radius:10px;padding:6px 8px 8px;margin-bottom:6px}
  #gtDock .gt-endbox .gt-tip{opacity:1;color:#cfefff;font-size:13px;margin:0}
  #gtDock .gt-endbox .gt-next{margin-top:6px}
  .gt-cert-ov{position:fixed;inset:0;z-index:50;background:#120d1ee6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px;overflow:auto}
  .gt-cert{width:360px;max-width:100%;box-sizing:border-box;background:linear-gradient(#fffaf0,#f6ead0);color:#3a2a10;border:6px double #b8892e;border-radius:10px;padding:18px 18px 14px;text-align:center;font-family:serif}
  .gt-cert .sub{font-size:12px;letter-spacing:.2em;color:#8a6a2a;margin:0}
  .gt-cert h1{font-size:26px;margin:6px 0 10px;color:#7a4f0a}
  .gt-cert p{margin:6px 0;line-height:1.6}
  .gt-cert dl{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;text-align:left;font-size:13px;margin:10px 0}
  .gt-cert dt{color:#8a6a2a} .gt-cert dd{margin:0}
  .gt-cert .seal{font-size:34px;margin-top:4px}
  .gt-cert-ov button{padding:8px 22px;border-radius:10px;border:0;background:#ffd75e;color:#2a1f3d;font-weight:700}
  /* 12-09 手機直拿：地圖要大（巨獸看得清楚）→ 作答區變矮：拿掉頭像（巨獸已畫在地圖上）、題目與選項字略小；放在最後才蓋得過上面的規則 */
  @media (max-width:899px) and (orientation:portrait){#gtDock{height:clamp(230px,40vh,370px);padding:6px 10px}
    #gtDock .gt-pic{display:none} #gtDock .gt-hp{margin:3px 0} #gtDock .gt-skill{font-size:12px;padding:2px 7px} #gtDock .gt-say{margin-top:4px} #gtDock .gt-q{margin-top:5px}
    #gtDock .gt-q .qc-stem{font-size:17px;line-height:1.3} #gtDock .gt-q .qc-zh{font-size:13px} #gtDock .gt-q .qc-opt{min-height:42px;font-size:16px}}
  @media (max-width:899px) and (orientation:portrait) and (max-height:700px){#gtDock{height:52vh;font-size:13px} #gtDock .gt-name{font-size:14px} #gtDock .gt-hp{height:14px} #gtDock .gt-hp span{line-height:14px} #gtDock .gt-stat{font-size:12px}
    #gtDock .gt-q .qc-stem{font-size:15px} #gtDock .gt-q .qc-zh{font-size:12px} #gtDock .gt-q .qc-opt{min-height:38px;font-size:15px}}   /* 320×568 等矮手機：四個選項盡量不用捲 */
  `;
  if (!document.getElementById("gtCss")) { const st = document.createElement("style"); st.id = "gtCss"; st.textContent = CSS; document.head.appendChild(st); }

  // ───── 作答區
  let dock = null, cur = null, sayT = 0, lastG = null;
  function ensureDock() {
    if (dock && dock.isConnected) return dock;
    dock = document.createElement("div"); dock.id = "gtDock"; dock.className = "hide";
    dock.innerHTML = '<div class="gt-top"><div class="gt-pic"><img alt=""><span class="gt-em"></span></div><div class="gt-info"><div class="gt-name"></div><div class="gt-hp"><b></b><i></i><span></span></div>' +
      '<div class="gt-skill"></div><div class="gt-stat"></div></div></div><div class="gt-say" aria-live="polite"></div><div class="gt-q"></div>';
    const app = document.getElementById("app") || document.body, bar = Array.prototype.find.call(app.children || [], c => c && c.classList && c.classList.contains("bar"));
    if (bar && bar.parentNode === app && typeof app.insertBefore === "function") app.insertBefore(dock, bar); else app.appendChild(dock);   // 放在地圖與按鈕列之間（直拿手機時佔版面，地圖自動讓位）
    return dock;
  }
  function hideDock() { const was = dock && !dock.classList.contains("hide"); if (dock) dock.classList.add("hide"); if (cur && cur.card) cur.card.unbind(); cur = null; if (was) { try { U.relayout && U.relayout(); } catch (e) {} } }
  function setPic(G) {
    const d = TG.GIANTS[G.giant.k], pic = dock.querySelector(".gt-pic"), img = pic.querySelector("img");
    pic.querySelector(".gt-em").textContent = d.em;
    img.onerror = () => pic.classList.add("noimg");
    img.alt = d.name;
    // 換圖才重設備援狀態；同一張圖（重玩同一隻）沿用上次的結果——缺圖時不會再有 error 事件，清掉 noimg 會讓 emoji 消失
    if (img.getAttribute("src") !== d.img) { pic.classList.remove("noimg"); img.setAttribute("src", d.img); }
    else if (img.complete && img.naturalWidth === 0) pic.classList.add("noimg");
  }
  function render(G) {
    if (!dock || !G || !G.giant) return;
    const g = G.giant, d = TG.GIANTS[g.k], st = TG.giantStatus(G);
    dock.querySelector(".gt-name").innerHTML = esc(d.name) + (st.rage && !g.done ? '<span class="gt-rage">暴怒</span>' : "") + "<small>" + esc(g.drill ? "練習：" + g.gps.map(gpName).join("、") : d.theme) + "</small>";
    // 血條：HP 數字（一格＝TG.GIANT.SHOW 點）
    const hb = dock.querySelector(".gt-hp b");
    hb.style.width = Math.round(st.hp * 1000) / 10 + "%"; hb.classList.toggle("low", st.hp <= 0.3);
    dock.querySelector(".gt-hp span").textContent = "HP " + st.hpShow + "／" + st.hpMax;
    // 下一招預告（輪到大招回合變紅）
    const sk = dock.querySelector(".gt-skill"), K = st.skill;
    if (!K || g.done) { sk.style.display = "none"; sk.classList.remove("now"); }
    else {
      sk.style.display = "";
      const eff = K.kind === "summon" ? "召出 " + K.n + " 隻護衛" : "城門 −" + K.dmg;
      sk.classList.toggle("now", !!K.now);
      sk.innerHTML = K.now ? "⚠ 巨獸要放<b>「" + esc(K.name) + "」</b>！答對＝擋下＋反擊（−" + TG.GIANT.COUNTER * st.show + "）；答錯＝" + eff
        : "⚡ 下一招<b>「" + esc(K.name) + "」</b>：再 " + K.in + " 題（答錯會" + eff + "）";
    }
    const accTxt = "答對率 <b>" + pct(st.rate) + "</b>";
    const qTxt = g.done ? "" : !st.reach ? '<span class="bad">回合不夠了</span>'
      : "剩 <b>" + st.qLeft + "</b> 回合" + (st.bonusQ ? "（支援 +" + st.bonusQ + "）" : "") + (st.clutch ? '・<span class="bad">決勝：全對就能贏</span>' : "");
    dock.querySelector(".gt-stat").innerHTML = "<span>城門 ❤️ <b>" + G.lives + "</b>（答錯 −" + st.atk + "）</span><span>" + qTxt + "</span><span>" + accTxt + "</span>";
  }
  function hpFlash() { const i = dock && dock.querySelector(".gt-hp i"), b = dock && dock.querySelector(".gt-hp b"); if (!i || !b) return; i.style.left = b.style.width; i.style.width = Math.round(TG.GIANT.HIT / Math.max(1, (lastG && lastG.giant && lastG.giant.need) || 20) * 1000) / 10 + 4 + "%"; i.classList.remove("flash"); void i.offsetWidth; i.classList.add("flash"); }
  const bossBox = G => (G && G.map && G.map.bossArea) || { x: 45, y: 8, w: 210, h: 112 };
  const castleXY = G => { const e = G && G.map && G.map.end; return Array.isArray(e) ? e : e && typeof e === "object" ? [e.x, e.y] : [150, 380]; };
  function say(line, ms) {
    if (!dock || !line) return;
    const el = dock.querySelector(".gt-say"); el.textContent = "「" + line + "」"; el.classList.add("on");
    sayT = nowMs() + (ms || 3500);
  }
  function anim(cls) { const p = dock && dock.querySelector(".gt-pic"); if (!p) return; p.classList.remove(cls); void p.offsetWidth; p.classList.add(cls); }

  // 出下一題（錯題本 → 沒做過 → 最近答對率最低的文法；畫不出的題換下一題）
  function nextQuestion(G) {
    const S = U.S, box = dock.querySelector(".gt-q");
    const kinds = U.qcard && U.qcard.kinds ? U.qcard.kinds : ["fill"];
    let q = null, card = null;
    for (let tries = 0; tries < 6; tries++) {
      q = TG.giantPick(G, null, { wrong: S.wrongQ, seen: typeof TG.qSeenHas === "function" ? null : data().seen, acc: S.mods && S.mods.modes, rng: U.rng, kinds });
      if (!q) break;
      // 12-09：dense＝與側邊面板相同，≤16 個字母的選項也排兩欄 → 手機直拿四個選項不用捲
      const K = TG.giantStatus(G).skill, guard = K && K.now ? "⚠ 擋招題・" : "";   // 大招回合：題卡標出「擋招題」
      card = U.qcard ? U.qcard.render(q, { compact: true, dense: true, label: guard + gpName(q.gp) + (G.giant.why === "wrong" ? "・錯題複習" : G.giant.why === "new" ? "・新題" : "") }) : null;
      if (card && card.ok) break;
      TG.giantSkip(G); card = null;
    }
    if (!q || !card) {
      // 題目出完（題池不夠）：引擎標了 exhausted，下一次 update 會結算成 giantLose why:"pool"
      box.innerHTML = '<div class="gt-wait">' + (G.giant.exhausted ? "這組文法的題目都出過了，這場先結算。" : "題目載入失敗，請重新進入這一關。") + "</div>"; cur = null; return;
    }
    box.innerHTML = card.html + (G.giant.n === 0 ? '<div class="gt-tip">不限時，慢慢想。答對＝砍巨獸一刀；答錯＝巨獸攻擊城門。</div>' : "");
    cur = { q, card, done: false, t0: nowMs(), wrong: false, readyAt: 0 };
    card.bind(box, (i, opt) => pick(G, i, opt));
  }
  // 暫停（全畫面暫停選單 U.held、暫停面板 sheetMode "menu"）或已經換局時，滑鼠也不能作答、不能按下一題（鍵盤在 qcard 已擋）
  const blocked = G => !!(U.held || U.sheetMode === "menu" || (U.G && U.G !== G));
  // 換下一題（看完解析之後）：12-09 三家評測——休息提醒只在這個空檔出（作答中、解析還沒看完都不彈）；提醒卡開著＝遊戲 hold 住，關掉後下一幀再換題
  const gapRemind = () => { try { const P = window.TGPARENT; return !!(P && typeof P.tryRemind === "function" && P.tryRemind("between")); } catch (e) { return false; } };
  function advance(G) { if (gapRemind()) return; nextQuestion(G); }
  function pick(G, i, opt) {
    if (!cur || cur.done || cur.card.locked || blocked(G) || !TG.giantReady(G)) return;
    const q = cur.q, ok = !!(opt && opt.ok);
    cur.done = true; cur.wrong = !ok;
    cur.card.reveal(i);
    const info = TG.ansInfo(q, { kind: "mcq", src: "giant", try: 1, sec: Math.round((nowMs() - cur.t0) / 100) / 10 });
    try { U.recordAnswer(q, ok, "choice", ok, info); } catch (e) { console.error("[giant recordAnswer]", e); }   // 錯題本、每文法答對率、家長紀錄、英雄答題經驗都走這條
    if (typeof TG.qSeenHas !== "function") TG.giantSeenMark(data(), q.id);   // 有全域做過題紀錄（recordAnswer → TG.noteSeen）就不另外記
    TG.giantAnswer(G, ok, info);
    let spk = 0; try { spk = U.qcard && U.qcard.speakQ ? U.qcard.speakQ(q) : 0; } catch (e) {}
    try { cur.card.say(U.qcard.explain(q, opt ? opt.t : null)); } catch (e) {}
    cur.readyAt = nowMs() + (ok ? Math.max(1200, Math.min(3500, spk * 1000)) : 0);
    if (!ok && !G.over) {
      const box = dock.querySelector(".gt-q"), b = document.createElement("button");
      b.className = "gt-next"; b.type = "button"; b.textContent = "下一題 ▶"; b.setAttribute("data-gt-next", "");
      b.onclick = () => { if (cur && cur.done && !blocked(G) && TG.giantReady(G)) { cur.go = true; advance(G); } };
      box.appendChild(b);
    }
    render(G);
  }

  U.add("start", (G) => {
    lastG = G;
    { const bw = document.getElementById("bWave"), hs = document.getElementById("hStage"), on = !!(G && G.giant);   // 巨獸戰：護衛第一波由第一次作答開始，不用「開始」鈕；波數只是護衛第幾波
      if (bw) bw.classList.toggle("hide", on);
      if (hs) { if (!hs.dataset.t0) hs.dataset.t0 = hs.title; hs.title = on ? "護衛小怪第幾波（巨獸戰看答題，不看波數）" : hs.dataset.t0; } }
    if (!G || !G.giant) { hideDock(); return; }
    ensureDock(); dock.classList.remove("hide"); dock.scrollTop = 0;
    // 再挑戰加成：連輸這隻幾次就多幾回合（存檔 S.mods.giant.fails；打倒歸零）
    // 12-09：呈現成「戰術支援」——只講這場有幾回合，不提連輸（孩子不會覺得被可憐）
    if (!G.giant.drill && !G.giant.n) { const b = TG.giantAddBonus(G, TG.giantRetryBonus(data(), G.giant.k)); if (b && typeof setTimeout === "function") setTimeout(() => say("戰術支援 +" + b + "：這場有 " + G.giant.maxQ + " 回合可以進攻！", 3500), 4200); }
    setPic(G); render(G); nextQuestion(G);
    try { U.relayout && U.relayout(); } catch (e) {}
  });
  U.add("frame", (G) => {
    if (!G || !G.giant) { if (dock && !dock.classList.contains("hide")) hideDock(); return; }
    if (!dock || dock.classList.contains("hide")) return;
    if (sayT && nowMs() > sayT) { sayT = 0; const el = dock.querySelector(".gt-say"); if (el) el.classList.remove("on"); }
    // 答對：護衛走完這一步、解析看過一下 → 自動下一題；答錯：等「下一題」按鈕
    //   （答錯按過「下一題」但被休息提醒擋下：cur.go 記著，提醒關掉後這裡接著換題）
    if (cur && cur.done && !G.over && TG.giantReady(G) && !blocked(G) && (cur.wrong ? cur.go : nowMs() >= cur.readyAt)) advance(G);
    const b = dock.querySelector("[data-gt-next]"); if (b) b.disabled = blocked(G) || !TG.giantReady(G);
  });
  U.add("event", (ev, G, run) => {
    if (!G || !G.giant || !ev || typeof ev.k !== "string" || ev.k.indexOf("giant") !== 0) return;
    ensureDock();
    if (ev.k === "giantIntro") say(ev.drill ? "只練這幾個文法，答對 " + G.giant.need + " 題就完成！" : ev.line, 4000);
    else if (ev.k === "giantHit") {
      anim("hit"); hpFlash();
      const B = bossBox(G), n = ev.dmg * TG.GIANT.SHOW;
      try { U.fx && U.fx((ev.counter ? "反擊 −" : "−") + n, B.x + B.w / 2, B.y + B.h * 0.45, ev.counter ? "#ffd75e" : "#ff6b7d"); } catch (e) {}
    }
    else if (ev.k === "giantGate") {
      anim("gate");
      const c = castleXY(G);
      if (ev.dmg > 0) { try { U.fx && U.fx("城門 −" + ev.dmg, c[0], c[1] - 26, "#ff9d5c"); } catch (e) {} }
    }
    else if (ev.k === "giantSkill") {
      const sk = ev.name || "";
      if (ev.ok) { say("擋下「" + sk + "」了！反擊！", 2600); try { U.fx && U.fx("擋下了！", 150, 150, "#9fe6ff"); } catch (e) {} }
      else {
        say(ev.line || sk, 3000);
        try { const J = U.juice; if (J && J.centerBanner) J.centerBanner({ label: TG.GIANTS[G.giant.k].name + "的大招", name: sk, sub: ev.kind === "summon" ? "召出 " + ev.n + " 隻護衛，塔和英雄擋住它們！" : "城門 −" + ev.dmg, col: "#ff8a8a", T: 1.8 }); } catch (e) {}
      }
    }
    else if (ev.k === "giantPhase") {
      say(ev.line + (ev.rage ? "（巨獸暴怒：大招變快！）" : ""), 4000);
      try { const J = U.juice; if (J && J.centerBanner) J.centerBanner({ label: TG.GIANTS[G.giant.k].name, name: ev.rage ? "暴怒！" : "最後三成！", sub: ev.line, col: "#ffae5c", T: 2 }); } catch (e) {}
    } else if (ev.k === "giantClutch") {
      say("接下來每題都答對，就能打倒我？來試試看！", 4000);
      try { const J = U.juice; if (J && J.centerBanner) J.centerBanner({ label: TG.GIANTS[G.giant.k].name, name: "決勝階段", sub: "接下來每題都答對，就能擊敗巨獸！", col: "#ffd75e", T: 2.2 }); } catch (e) {}
    } else if (ev.k === "giantLose") {
      // 不直接跳結算：停在最後一題的解說，題目上方說明撤退原因＋「看結算」（按了才走，最多等 60 秒）
      const why = ev.why === "lives" ? "城門被打破了" : ev.why === "pool" ? "這組文法的題目都出過了" : "剩下的回合不夠打倒巨獸了";
      say(ev.why === "maxq" ? "回合不夠打倒我了！整備好再來挑戰吧。" : ev.why === "lives" ? "城門被我打破了！整備好再來挑戰吧。" : "", 60000);
      const box = dock.querySelector(".gt-q");
      if (box && !box.querySelector("[data-gt-end]")) {
        const nb = box.querySelector("[data-gt-next]"); if (nb) nb.remove();
        const w = document.createElement("div"); w.className = "gt-endbox";
        w.innerHTML = '<div class="gt-tip">' + esc(why) + "，先撤退整備；已拿到的經驗與暮影碎片都會保留。看完下面的解說再去結算。</div>";
        const b = document.createElement("button"); b.className = "gt-next"; b.type = "button"; b.textContent = "看結算 ▶"; b.setAttribute("data-gt-end", "");
        b.onclick = () => { if (run) run.sbHoldUntil = 0; b.disabled = true; };
        w.appendChild(b);
        if (box.firstChild && typeof box.insertBefore === "function") box.insertBefore(w, box.firstChild); else box.appendChild(w);
      }
      if (run) run.sbHoldUntil = nowMs() + 60000;
    } else if (ev.k === "giantWin") { say(ev.line, 6000); if (run) run.sbHoldUntil = nowMs() + 2200; }   // 被打倒的台詞播一下才出結算（index.html 讀 run.sbHoldUntil）
    render(G);
  });

  // ───── 戰場上的巨獸（12-08 第 4 批）：畫在地圖的 bossArea（巨獸站位，art/region-giant.js 只畫舞台），呼吸起伏；答對時閃白＋晃、答錯時往前探身
  const pics = {}, fxT = { hit: 0, gate: 0, atk: 0, atkBig: false, atkSum: false };
  const ATK_COL = ["#c99a5b", "#5cc8ff", "#ffe45c", "#ff7a2a", "#c07bff"];   // 巨獸出招的顏色（岩、浪、雷、熔岩、混沌）
  // 12-09 三家評測：減少動態（跟 juice／stageboss 等一樣看系統 prefers-reduced-motion）＝不呼吸、不晃、不往前探身、不閃白、蓄力紅光不脈動（改固定亮度）；出招光球照畫（看得出打到哪）
  const RM = (() => { try { return window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (e) { return null; } })();
  const reduced = () => !!(RM && RM.matches);
  const picOf = d => { let im = pics[d.img]; if (!im) { if (typeof Image !== "function") return { complete: false, naturalWidth: 0 }; im = pics[d.img] = new Image(); im.decoding = "async"; im.src = d.img; } return im; };
  TG.GIANTS.forEach(d => { try { picOf(d); } catch (e) {} });   // 先載（離線預快取也有）
  U.add("event", ev => {
    if (!ev || typeof ev.k !== "string") return;
    if (ev.k === "giantHit") fxT.hit = nowMs();
    else if (ev.k === "giantGate") { fxT.gate = nowMs(); fxT.atk = nowMs(); fxT.atkBig = !!ev.skill; fxT.atkSum = !!ev.skill && !(ev.dmg > 0); }
  });
  U.add("drawGround", (ctx, G) => {
    if (!G || !G.giant || !G.map) return;
    const d = TG.GIANTS[G.giant.k], B = G.map.bossArea || { x: 45, y: 8, w: 210, h: 112 }, im = picOf(d), t = nowMs();
    const won = G.giant.result === "win", hp = TG.giantStatus(G).hp;
    const calm = reduced(), bob = calm ? 0 : Math.sin(t / 700) * 1.6, ht = (t - fxT.hit) / 1000, gt = (t - fxT.gate) / 1000;
    const shake = !calm && ht >= 0 && ht < 0.35 ? Math.sin(ht * 60) * 4 * (1 - ht / 0.35) : 0, lean = !calm && gt >= 0 && gt < 0.45 ? Math.sin(gt / 0.45 * Math.PI) * 6 : 0;
    ctx.save();
    // 腳下影子
    ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(B.x + B.w / 2, B.y + B.h - 4, B.w * 0.36, 7, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    if (im.complete && im.naturalWidth > 0) {
      const k = Math.min(B.w / im.naturalWidth, (B.h + 6) / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
      const x = B.x + (B.w - w) / 2 + shake, y = B.y + B.h - h + bob + lean;
      if (won) ctx.globalAlpha = 0.45;   // 打倒後淡掉
      ctx.drawImage(im, x, y, w, h);
      if (!calm && ht >= 0 && ht < 0.2) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 * (1 - ht / 0.2); ctx.drawImage(im, x, y, w, h); }
    } else {   // 圖還沒載到：大 emoji
      ctx.font = Math.round(B.h * 0.8) + "px serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(d.em, B.x + B.w / 2 + shake, B.y + B.h + bob);
    }
    ctx.restore();
    // 血量細條（跟作答區的血格同步）
    const bw = Math.min(150, B.w * 0.7), bx = B.x + (B.w - bw) / 2, by = B.y + B.h + 4;
    ctx.save(); ctx.fillStyle = "rgba(10,8,20,.75)"; ctx.fillRect(bx - 1, by - 1, bw + 2, 6); ctx.fillStyle = hp > 0.3 ? "#e0475b" : "#ff8a3a"; ctx.fillRect(bx, by, bw * hp, 4); ctx.restore();
    if (G.giant.done) return;
    // 大招預告：倒數徽章（右上角）；輪到大招回合＝巨獸發紅光蓄力＋「!」
    const K = TG.giantStatus(G).skill, cx = B.x + B.w / 2;
    if (K) {
      ctx.save();
      if (K.now) {
        const pu = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t / 160);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.25 + 0.25 * pu; ctx.fillStyle = "#ff3050";
        ctx.beginPath(); ctx.ellipse(cx, B.y + B.h * 0.6, B.w * 0.45, B.h * 0.5, 0, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      const rx = B.x + B.w - 14, ry = B.y + 14, r = K.now ? 13 : 11;
      ctx.fillStyle = K.now ? "#d0203c" : "rgba(30,20,50,.85)"; ctx.strokeStyle = K.now ? "#fff" : "#ffd75e"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rx, ry, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "bold " + (K.now ? 16 : 13) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(K.now ? "!" : String(K.in), rx, ry + 1);
      ctx.restore();
    }
    // 巨獸出招：光球從巨獸飛向城門（0.45 秒），城門閃一圈；召喚＝光球落在半路
    const at = (t - fxT.atk) / 1000;
    if (fxT.atk && at >= 0 && at < 0.85) {
      const c = castleXY(G), col = ATK_COL[G.giant.k] || "#ff9d5c", x0 = cx, y0 = B.y + B.h * 0.7;
      const x1 = fxT.atkSum ? (x0 + c[0]) / 2 : c[0], y1 = fxT.atkSum ? (y0 + c[1]) / 2 : c[1] - 10;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      if (at < 0.45) {
        const k = at / 0.45, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 30, R = fxT.atkBig ? 13 : 8;
        ctx.globalAlpha = 0.9; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(x, y, R * 2, 0, 7); ctx.fill();
      } else {
        const k = (at - 0.45) / 0.4; ctx.globalAlpha = 0.8 * (1 - k); ctx.strokeStyle = col; ctx.lineWidth = fxT.atkBig ? 6 : 4;
        ctx.beginPath(); ctx.arc(x1, y1, 10 + k * (fxT.atkBig ? 46 : 30), 0, 7); ctx.stroke();
      }
      ctx.restore();
    }
  });

  // ───── 出征前說明（簡報）：巨獸、規則、要答對幾題、門檻（巨獸關才有）
  U.add("brief", st => {
    if (!st || !Number.isInteger(st.giant) || !TG.GIANTS[st.giant]) return "";
    const k = st.giant, d = TG.GIANTS[k], dd = data(), b = dd.beaten[k], best = dd.best[k];
    return '<div class="card gt-brief"><h4>巨獸戰・' + esc(d.name) + '</h4><div style="display:flex;gap:10px;align-items:center"><img src="' + esc(d.img) + '" alt="" style="width:92px;height:92px;object-fit:contain;flex:none" onerror="this.remove()">' +
      '<div style="font-size:13px;line-height:1.6">' + esc(d.lore) + '</div></div><ul style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.7">' +
      '<li>巨獸 <b>HP ' + TG.GIANT.HP[k] * TG.GIANT.SHOW + '</b>：答對一題砍 ' + TG.GIANT.HIT * TG.GIANT.SHOW + '；大招那一題答對＝擋下並反擊 ' + TG.GIANT.COUNTER * TG.GIANT.SHOW + '。</li>' +
      '<li>答錯＝巨獸攻擊城門 −' + TG.GIANT.ATK[k] + ' 命；大招會先預告（' + (d.skills || []).map(x => esc(x.name)).join('、') + '）。</li>' +
      '<li>最多 <b>' + TG.GIANT.ROUNDS[k] + ' 題</b>（大約要答對 ' + Math.round(TG.GIANT.ACC[k] * 100) + '%）；不限時。星星看答對率（' + Math.round(TG.giantTwoStar(TG.GIANT.ACC[k]) * 100) + '% 兩顆、' + Math.round(TG.GIANT.STARS.three * 100) + '% 三顆）。</li>' +
      (TG.giantRetryBonus(dd, k) ? '<li>戰術支援 <b>+' + TG.giantRetryBonus(dd, k) + ' 回合</b>：這場共 ' + (TG.GIANT.ROUNDS[k] + TG.giantRetryBonus(dd, k)) + ' 回合（沒打倒就下次再 +1，最多 +' + TG.GIANT.RETRY_MAX * TG.GIANT.RETRY_Q + '；打倒後重置）。</li>' : '') +
      (b ? '<li>已打倒（答對率 ' + pct(b.acc) + '）</li>' : best ? '<li>最佳：答對 ' + best.c + ' 題、答對率 ' + pct(best.acc) + '</li>' : "") + '</ul></div>';
  });

  // ───── 結算
  U.add("end", (G, run, won) => {
    if (!G || !G.giant) return;
    const S = U.S, g = G.giant, d = TG.GIANTS[g.k];
    const rec = TG.giantRecord(data(), G, today());
    hideDock();
    const lines = [], tips = [], actions = [];
    lines.push("巨獸戰答對 " + g.c + "／" + g.n + " 題（答對率 " + pct(g.n ? g.c / g.n : null) + "）");
    // 經驗：照答對數給（輸了也有）；升級交給主角引擎
    // 12-09 不重複給：作答時主角已經照每題拿答題經驗（knight.ui 記在 run._knAx），結算也不再加一般過關經驗（index.html knEndXp 帶 noStage）
    //   → 巨獸獎勵只補到「答題經驗」與「巨獸獎勵」兩者取大：總經驗＝max(答題經驗, 巨獸獎勵)
    const gotXp = Math.max(0, +((run && run._knAx) || 0)), addXp = Math.max(0, rec.reward.xp - gotXp);
    if (addXp > 0) {
      S.hero.xp = (S.hero.xp || 0) + addXp; const lv0 = S.hero.lv;
      if (typeof TG.knightLevelUp === "function") TG.knightLevelUp(S.hero);
      lines.push("巨獸獎勵經驗 +" + addXp + (gotXp ? "（巨獸戰共 " + rec.reward.xp + "，答題已拿 " + gotXp + "）" : "") + (g.drill ? "（練習減半）" : ""));
      if (S.hero.lv > lv0) lines.push("英雄升到 Lv" + S.hero.lv + "！");
    }
    // 12-09 三家共識 E：輸了照答對數給暮影碎片（gear.ui.js 結算列「暮影碎片 +N」）；一枚都沒拿到時這裡說明怎麼算，不讓孩子以為輸了什麼都沒有
    if (!won && !g.drill && TG.GIANT_LOSE_DUSK) { const L = TG.GIANT_LOSE_DUSK; if (Math.min(L.max, Math.floor(g.c / L.per)) <= 0) lines.push("暮影碎片 +0（輸了也有：每答對 " + L.per + " 題 1 枚、最多 " + L.max + " 枚；這場答對 " + g.c + " 題）"); }
    if (data().goldNote > 0) { lines.push("舊的巨獸金幣換成暮影碎片 +" + data().goldNote + "（巨獸金幣已取消）"); delete data().goldNote; }
    if (rec.first) lines.push("第一次打倒「" + d.name + "」！");
    if (rec.master) lines.push("五大巨獸全倒！獲得「文法大師」證書");
    U.save();
    const rep = TG.giantReport(G);
    if (!won && rep && rep.gps.length) {
      tips.push("這場錯在：" + rep.gps.slice(0, 5).map(x => x.name + "（錯 " + x.wrong + "）").join("、"));
      const o = TG.giantDrillOpts(rep);
      if (o) actions.push({ label: "🎯 只練這幾個", main: true, onClick: () => U.startStage(G.stage, o) });
    } else if (!won) tips.push("一題一題慢慢想就好：答對砍巨獸、答錯巨獸才會打城門。");
    if (!won && !g.drill && !g.exhausted) { const st = TG.giantStatus(G); tips.unshift(G.lives <= 0 ? "城門被巨獸打破了（巨獸普攻 " + (g.gateDmg || 0) + " 命、大招 " + (g.skillDmg || 0) + " 命）。" : "本次挑戰未通關：剩餘回合不足以擊敗巨獸（還剩 HP " + st.hpShow + "）。已獲得的經驗與暮影碎片照常保留。"); }
    if (!won && !g.drill && TG.giantRetryBonus(data(), g.k) > (g.bonusQ || 0)) tips.push("下次挑戰有戰術支援：共 " + (TG.GIANT.ROUNDS[g.k] + TG.giantRetryBonus(data(), g.k)) + " 回合可以進攻。");
    if (!won && g.exhausted) tips.push("這組文法的題目都出過了（題庫不夠），這場先結算。");
    if (TG.giantAllBeaten(data())) actions.push({ label: "🏅 文法大師證書", main: !!rec.master, onClick: openCert });
    const title = g.drill ? (won ? "練習完成！" : "練習結束") : won ? "打倒" + d.name + "！" : d.name + "撐過去了…";
    return { title, lines, tips, actions };
  });

  // ───── 文法大師證書（沿用 927「勇者榮譽證書」：純 HTML/CSS、寬 360、方便截圖給家長看）
  function openCert() {
    const dd = data(); if (!TG.giantAllBeaten(dd)) { U.toast("打倒五大巨獸就能拿到證書！"); return; }
    const S = U.S, main = TG.Hero && TG.Hero.cur ? TG.Hero.cur(S) : "knight", hd = TG.HEROES && TG.HEROES[main];
    const rows = TG.GIANTS.map((gd, k) => { const b = dd.beaten[k] || {}; return "<dt>" + esc(gd.name) + "</dt><dd>答對率 " + pct(b.acc) + (b.date ? "・" + esc(b.date) : "") + "</dd>"; }).join("");
    const date = typeof dd.cert === "string" ? dd.cert : today();
    const ov = document.createElement("div"); ov.className = "gt-cert-ov";
    ov.innerHTML = '<article class="gt-cert" aria-label="文法大師證書"><p class="sub">文法片語守衛戰</p><h1>文法大師證書</h1>' +
      "<p>茲證明 <b>" + esc(hd ? hd.name : "勇者") + "</b> 的主人<br>打倒第三大陸五大巨獸，<br>掌握全部 35 個文法。</p>" +
      "<dl>" + rows + "<dt>英雄等級</dt><dd>Lv " + esc(S.hero ? S.hero.lv : 1) + "</dd><dt>日期</dt><dd><time datetime=\"" + esc(date) + "\">" + esc(date) + "</time></dd></dl>" +
      '<div class="seal">🏅</div></article><button type="button">關閉</button>';
    ov.querySelector("button").onclick = () => ov.remove();
    (document.getElementById("app") || document.body).appendChild(ov);
  }
  U.giant = { openCert, render: () => lastG && render(lastG) };
  U.add("menu", { label: () => "文法大師證書" + (TG.giantAllBeaten(data()) ? "" : "（打倒五大巨獸）"), icon: "crown", onClick: openCert,
    disabled: () => !TG.giantAllBeaten(data()), unlockAt: TG.STAGES.length });

  // ───── 瀏覽器機器人：輪到作答就依答對率點；答錯後按「下一題」
  window.TGBOT = (window.TGBOT || []).concat((T, G, c, yes) => {
    { const eb = G && G.giant && dock && dock.querySelector("[data-gt-end]"); if (eb && !eb.disabled && !blocked(G)) { eb.click(); return true; } }   // 輸了：按「看結算」
    if (!G || !G.giant || G.over || !dock || dock.classList.contains("hide") || blocked(G)) return false;
    if (!TG.giantReady(G)) return false;
    const nb = dock.querySelector("[data-gt-next]");
    if (nb && cur && cur.done) { nb.click(); return true; }
    if (!cur || cur.done || !cur.card) return false;
    const opts = cur.card.opts, right = opts.findIndex(o => o.ok), wrong = opts.findIndex(o => !o.ok);
    const i = yes() || wrong < 0 ? right : wrong; if (i < 0) return false;
    cur.card.pick(i);
    c.giant = (c.giant || 0) + 1;
    return true;
  });
})();
