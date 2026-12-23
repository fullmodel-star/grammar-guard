// 外掛：collect（畫面端）— 題庫收集頁、補完練習、世界地圖「還有新題」標示、結算收集成果。規則在 mods/collect.js。
(function (W, U, R) {
  "use strict";
  if (!U || !W.TG || !TG.COLLECT || !U.qcard) return;
  const C = TG.COLLECT, esc = U.esc, fmt = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
  const gemSvg = (tier, cls) => { const c = C.GEMS[tier].c;
    return '<svg class="cl-gem' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10l5 6-10 12L2 9z" fill="' + c + '"/><path d="M7 3l5 6 5-6M2 9h20M12 9v12" fill="none" stroke="#0c1526" stroke-width="1.1" opacity=".55"/></svg>'; };
  const css = document.createElement("style"); css.id = "collectCss";
  css.textContent = `
#collect{box-sizing:border-box;margin:auto;padding:0;width:min(100%,560px);max-width:100%;max-height:96dvh;border:1px solid #527288;border-radius:20px;overflow-y:auto;overscroll-behavior:contain;background:radial-gradient(ellipse at top,#1d4a52,transparent 48%),#0d1830;color:#f7f4ea;font:500 16px/1.5 system-ui,sans-serif;text-align:left;overflow-wrap:anywhere}
#collect::backdrop{background:#030a19da}
#collect header{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#0e1c33;padding:6px 12px;border-bottom:1px solid #52647c}
#collect header strong{font-size:17px}
#collect header button{min-height:44px;min-width:64px;border:0;background:none;color:#fff;font:700 15px system-ui,sans-serif;padding:6px;cursor:pointer}
#collect main{padding:12px clamp(10px,4vw,20px) max(18px,env(safe-area-inset-bottom))}
#collect h2{font-size:18px;line-height:1.35;margin:18px 0 8px;color:#fff6dc}
#collect p{margin:6px 0 10px;line-height:1.6}
#collect .cl-sub{font-size:14px;color:#b6d3e2}
#collect .cl-big{font-size:34px;font-weight:900;color:#ffdc89;line-height:1.2}
#collect .cl-big small{font-size:16px;font-weight:700;color:#d7e4ee}
#collect .cl-bar{height:10px;border-radius:5px;background:#ffffff1f;overflow:hidden;margin:8px 0}
#collect .cl-bar i{display:block;height:100%;background:linear-gradient(90deg,#e1b86a,#ffe9a8)}
#collect .cl-go{display:block;width:100%;min-height:52px;margin:12px 0 4px;border:1px solid #ffdf89;border-radius:12px;background:linear-gradient(#ffe5a0,#e9b651);color:#2b2035;font:800 17px/1.3 system-ui,sans-serif;cursor:pointer}
#collect .cl-go:disabled{opacity:.55;cursor:default}
#collect .cl-line{display:block;width:100%;min-height:46px;margin-top:8px;border:1px solid #7096af;border-radius:12px;background:#263f58;color:#fff;font:700 16px/1.3 system-ui,sans-serif;cursor:pointer}
#collect button:focus-visible{outline:3px solid #b6ffff;outline-offset:2px}
#collect .cl-st{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:52px;margin-top:8px;padding:8px 12px;border:1px solid #557591;border-radius:12px;background:#1b2f48;color:#fff;font:600 15px/1.4 system-ui,sans-serif;text-align:left;cursor:pointer}
#collect .cl-st small{display:block;font-size:13px;color:#b6d3e2}
#collect .cl-st b{flex:none;color:#8ff0cf}
#collect .cl-gems{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0;padding:0;list-style:none}
#collect .cl-gems li{display:flex;align-items:center;gap:8px;padding:8px;border-radius:12px;background:#15263e;font-size:14px;line-height:1.3}
#collect .cl-gems small{display:block;font-size:13px;color:#b6d3e2}
.cl-gem{width:26px;height:26px;flex:none}
.cl-gem.lit{filter:drop-shadow(0 0 5px #ffd86b99)}
#collect .cl-msg{min-height:24px;margin-top:10px;font-size:15px;line-height:1.6}
#collect .cl-msg .ok{color:#7bd88f;font-weight:800}#collect .cl-msg .bad{color:#ff9a8a;font-weight:800}
#collect .cl-new{display:flex;align-items:center;gap:8px;margin:6px 0}
.wn-new{display:inline-flex;align-items:center;margin-left:3px;padding:1px 6px;border-radius:9px;background:#0b1a2ce8;border:1px solid #5fcfae;font-size:12px;line-height:1.35;font-weight:900;color:#a5f7db;white-space:nowrap}
.wn-new svg{width:12px;height:12px}
@media(max-width:560px){#collect{max-height:100dvh;height:100dvh;border-radius:0;border:0}#collect header{padding-top:max(6px,env(safe-area-inset-top))}#collect .cl-gems{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
  document.head.appendChild(css);
  const panel = document.createElement("dialog"); panel.id = "collect"; panel.setAttribute("aria-labelledby", "clHead");
  document.body.append(panel);
  let P = null, timer = 0, after = null;
  const stop = () => { if (timer) { clearTimeout(timer); timer = 0; } if (P && P.card) { P.card.unbind(); P.card = null; } };
  panel.addEventListener("keydown", e => { if (!(P && !P.done && /^[1-9]$/.test(e.key))) e.stopPropagation(); });   // 作答時數字鍵要傳到 qcard 的選項快速鍵
  panel.addEventListener("close", () => {
    stop(); P = null; panel.classList.remove("cl-playing");
    const f = after; after = null;
    if (f) return f();
    U.show("ovMenu"); U.menuInfo();
  });
  const loot = () => U.loot ? U.loot.data() : null;
  const chestName = c => TG.LOOT.CHESTS[c.k].name;
  const bar = (n, t, label) => '<div class="cl-bar" role="progressbar" aria-label="' + label + '" aria-valuemin="0" aria-valuemax="' + t + '" aria-valuenow="' + n + '"><i style="width:' + (t ? n / t * 100 : 0).toFixed(1) + '%"></i></div>';
  function draw(title, body, back) {
    panel.innerHTML = "<header>" + (back ? '<button type="button" data-cl="home">‹ 收集</button>' : "<span></span>") + '<strong id="clHead">' + title + '</strong><button type="button" data-cl="close">關閉</button></header><main>' + body + "</main>";
    panel.scrollTop = 0;
  }
  panel.addEventListener("click", e => {
    const b = e.target.closest("[data-cl],[data-clst]"); if (!b || b.disabled) return;
    if (b.dataset.clst) { const st = TG.STAGES[+b.dataset.clst]; after = () => U.openBrief(st); return panel.close(); }
    const a = b.dataset.cl;
    if (a === "close") panel.close(); else if (a === "home") home(); else if (a === "go") start(); else if (a === "next") next();
  });
  function home() {
    stop(); P = null; panel.classList.remove("cl-playing");
    if (!panel.open) { U.show(null); panel.showModal(); }
    const S = U.S, a = C.all(S), fresh = C.fresh(S).length, gems = C.gems(S), lit = gems.filter(g => g.tier > 0).length;
    const sug = C.suggest(S, 3);
    const more = !loot() || TG.LOOT.missing(loot()).length > 0;   // 收藏品收齊後不再發寶箱 → 不能再說「得到寶箱」
    const go = fresh ? '<button type="button" class="cl-go" data-cl="go">補完練習：' + Math.min(C.PRACTICE_N, fresh) + ' 題新題</button><p class="cl-sub">只出學過、還沒做過的題，現在有 ' + fmt(fresh) + ' 題。' + (more ? '每天第一次做完一輪送木寶箱。' : '') + '</p>'
      : '<button type="button" class="cl-go" disabled>補完練習</button><p class="cl-sub">' + (U.cleared() ? (a.left ? "學過的題都做過了，往下一關就有新題。" : "整個題庫都做過了！") : "過第 1 關後開放。") + "</p>";
    const prize = x => x.next && more ? (x.need ? "再做 " + x.need + " 題新題，得到" : "再打一次就能領") + TG.LOOT.CHESTS[C.STAGE_CHEST[x.next].chest].name : "還有新題可以挑戰";
    draw("題庫收集", '<div class="cl-big">' + fmt(a.n) + " <small>／ " + fmt(a.total) + " 題做過</small></div>" + bar(a.n, a.total, "題庫收集進度") + go +
      (sug.length ? "<h2>回去打這幾關，" + (more ? "新題和寶箱最近" : "新題最多") + "</h2>" + sug.map(x => '<button type="button" class="cl-st" data-clst="' + x.st.i + '"><span>第 ' + (x.st.i + 1) + " 關・" + esc(x.st.name) + "<small>" + prize(x) + "</small></span><b>新題 " + x.left + "</b></button>").join("") : "") +
      "<h2>文法寶石　點亮 " + lit + " ／ " + gems.length + '</h2><p class="cl-sub">做過 25% 亮銅光、60% 亮銀光、全部做過亮滿光。</p><ul class="cl-gems">' +
      gems.map(g => "<li>" + gemSvg(g.tier, g.tier ? "lit" : "") + "<span>" + esc((QDB_GP[g.gp] || {}).name || g.gp) + "<small>" + C.GEMS[g.tier].name + "　" + g.n + "／" + g.total + "</small></span></li>").join("") + "</ul>");
  }
  function start() {
    if (panel.open && W.TGPARENT && W.TGPARENT.tryRemind && W.TGPARENT.tryRemind("between")) return panel.close();   // 家長設定的休息提醒：兩輪之間才跳，不打斷作答
    const list = C.pick(U.S, C.PRACTICE_N, Math.random); if (!list.length) return home();
    P = { list, i: -1, right: 0, n: 0, gems: C.gems(U.S), card: null }; panel.classList.add("cl-playing"); next();
  }
  function next() {
    if (!P) return home();
    stop();
    while (++P.i < P.list.length) {
      const q = P.list[P.i], card = TG.reviewCard(U, q);
      if (!card || !card.ok) continue;   // 畫不出來的題跳過，不記成做過
      P.q = q; P.card = card; P.tried = false; P.done = false;
      draw("補完練習", '<p class="cl-sub">第 ' + (P.i + 1) + " ／ " + P.list.length + " 題　" + esc((QDB_GP[q.gp] || {}).name || "綜合") + "</p>" + bar(P.i, P.list.length, "這一輪進度") + '<div class="cl-q">' + card.html + '</div><div class="cl-msg" aria-live="polite"></div><div class="cl-ft"></div>', true);
      card.bind(panel.querySelector(".cl-q"), pick);
      return;
    }
    finish();
  }
  function pick(i) {
    if (!P || P.done || !P.card) return;
    const o = P.card.opts[i]; if (!o) return;
    const msg = panel.querySelector(".cl-msg"), ft = panel.querySelector(".cl-ft");
    if (!o.ok && !P.tried && U.qcard.canRetry(P.card)) {
      P.tried = true; P.card.mark(i, "gone"); msg.innerHTML = U.qcard.retry(P.q, o.t); P.card.say(""); U.beep(260, .15, "triangle", .04); return;
    }
    P.done = true; P.n++;
    const S = U.S, q = P.q, first = !!o.ok && !P.tried;
    // 作答紀錄和其他練習一致：做過、錯題本、隔天驗收、間隔複習、文法精通、家長報告、答對累積寶箱
    TG.noteSeen(S, q.id); R.onAnswer(S, q.id, first);
    if (!first) { if (!S.wrongQ) S.wrongQ = {}; S.wrongQ[q.id] = 1; } else P.right++;
    TG.spacedAnswer(S, q, first);
    if (q.gp && TG.Master7) TG.Master7.record(S, q.gp, first);
    if (W.TGPARENT && W.TGPARENT.logAnswer) W.TGPARENT.logAnswer(q, first);
    if (first) { if (loot()) TG.LOOT.tick(loot(), "answers"); try { W.Ninja && W.Ninja.gain && W.Ninja.gain(10, "towerguard", { correct: 1 }); } catch (e) {} }
    U.save(); P.card.reveal(i); U.beep(o.ok ? 880 : 200, .12, "triangle", .04);
    msg.innerHTML = '<span class="' + (o.ok ? "ok" : "bad") + '">' + (first ? "答對了！" : o.ok ? "第二次答對了，先收進錯題本。" : "不對喔，收進錯題本再練。") + "</span>" + TG.reviewExplain(U, q, o.ok ? null : o.t, { answer: !o.ok });
    try { U.qcard.speakQ && U.qcard.speakQ(q); } catch (e) {}
    const last = P.i >= P.list.length - 1;
    ft.innerHTML = '<button type="button" class="cl-go" data-cl="next"' + (first ? "" : " disabled") + ">" + (last ? "看成果" : "下一題") + "</button>";
    const b = ft.firstChild; if (first) b.focus({ preventScroll: true }); else timer = setTimeout(() => { timer = 0; b.disabled = false; }, 2000);   // 沒有一次答對：先看兩秒解析
    b.scrollIntoView({ block: "nearest" });
  }
  function finish() {
    const S = U.S, d = loot(), got = [], ups = C.gemUps(P.gems, C.gems(S)), a = C.all(S);
    if (P.n && d) {
      const day = P.n >= Math.min(C.PRACTICE_N, P.list.length) ? C.claimDay(d, R.today()) : null; if (day) got.push(day);
      const t = TG.LOOT.checkTitles(S, d); P.titles = t;
    }
    U.save(); panel.classList.remove("cl-playing");
    const left = C.fresh(S).length;
    draw("這一輪成果", '<div class="cl-big">新收集 ' + P.n + " <small>題，首答答對 " + P.right + " 題</small></div>" + bar(a.n, a.total, "題庫收集進度") + '<p class="cl-sub">題庫已做過 ' + fmt(a.n) + " ／ " + fmt(a.total) + " 題</p>" +
      ups.map(g => '<div class="cl-new">' + gemSvg(g.tier, "lit") + "<span>「" + esc((QDB_GP[g.gp] || {}).name || g.gp) + "」寶石亮起" + C.GEMS[g.tier].name + "</span></div>").join("") +
      got.map(c => '<div class="cl-new"><span>得到' + chestName(c) + "，已放進寶物庫</span></div>").join("") + (P.titles || []).map(t => '<div class="cl-new"><span>新稱號「' + esc(t.name) + "」</span></div>").join("") +
      (left ? '<button type="button" class="cl-go" data-cl="go">再來 ' + Math.min(C.PRACTICE_N, left) + " 題</button>" : "") + '<button type="button" class="cl-line" data-cl="home">看收集進度</button>', true);
    P = null;
  }

  // ───── 入口、地圖標示、結算
  U.add("menu", { label: () => { const a = C.all(U.S); return "題庫收集（" + fmt(a.n) + "／" + fmt(a.total) + "）"; }, icon: "book", unlockAt: 1, onClick: home });
  U.add("worldNode", st => {
    if (!((U.S.prog[st.i] || {}).stars > 0)) return "";
    const p = C.stage(U.S, st); if (!p.total) return "";
    return p.left ? '<span class="wn-new" title="這一關還有 ' + p.left + ' 題沒做過">新' + p.left + "</span>" : '<span class="wn-new" title="這一關的題都做過了">' + gemSvg(3) + "</span>";
  });
  let snap = null;
  U.add("start", G => { snap = G && G.stage ? { st: G.stage, n: C.stage(U.S, G.stage).n, gems: C.gems(U.S) } : null; });
  U.add("end", (G, run, won) => {
    const s = snap; snap = null; if (!s || !G.stage || G.stage.i !== s.st.i) return [];
    const S = U.S, p = C.stage(S, s.st), add = p.n - s.n, out = [], d = loot();
    if (add > 0) out.push("新題收集 +" + add + "（這一關 " + p.n + "／" + p.total + "）");
    for (const g of C.gemUps(s.gems, C.gems(S))) out.push("「" + ((QDB_GP[g.gp] || {}).name || g.gp) + "」寶石亮起" + C.GEMS[g.tier].name);
    if (d) for (const c of C.claimStage(S, d, s.st)) out.push("得到" + chestName(c) + "（" + c.why + "）");
    if (out.length) U.save();
    const left = won ? Math.min(C.PRACTICE_N, C.fresh(S).length) : 0;
    return { lines: out, actions: left ? [{ label: "補完練習 " + left + " 題新題", onClick: () => { after = () => U.openWorld(); U.show(null); panel.showModal(); start(); } }] : [] };
  });
  U.collect = { open: home, start, state: () => P };
})(window, window.TGUI, window.TGSRS);
