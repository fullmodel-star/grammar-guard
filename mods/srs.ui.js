// 外掛：srs（畫面端）— 錯題隔天再驗＋改錯／排句的作答小元件（2026-12-07 C 組）
// 1. 作答掛勾（answer）：戰鬥、營地、側邊面板答對錯題本裡的題 → 移到「驗收中」（mods/srs.js）；答錯驗收中的題 → 回錯題本。
//    掛勾在 recordAnswer 改 S.wrongQ 之前跑（recordAnswer 接著照舊刪／加 S.wrongQ，結果一致），所以 index.html 不用改。
// 2. 主選單錯題本按鈕：有「今日驗收」時加一個「驗收 N」小牌；錯題本空了但有到期驗收時，補一顆「錯題本・今日驗收 N 題」。
//    （主選單按鈕是 index.html menuInfo 畫的；本檔在它畫完後補上，不改 index.html。）
// 3. TGUI.qplay：改錯（fix）、排句（order）題的作答小元件，營地（mods/camp.ui.js）與錯題本（mods/flow.ui.js）共用。
//    外觀沿用題卡（qcard）的 qc- 樣式；只畫題目、收點擊，不記作答（作答紀錄由呼叫端走合約 §3）。
//    qplay.ok(q) → 畫得出來嗎；qplay.make(q, { rng, noRetry }) → P
//    P.html()、P.bind(容器, 答完(r), { lock })、P.end()（時間到）、P.solve(對不對)（機器人）
//    r = { ok, tried（第一次就錯過／排錯過一次）, wrongT（改錯第二步選錯的那個）, sec }
//    改錯：先點錯的字 → 再選正確寫法（兩步都對才算對）；第一次點錯拿掉那個字、給提示（第二次機會）。
//    排句：一個一個點字卡；排錯不會卡住、可以繼續排；全對＝第一次就答對、排錯 1 次＝第二次才答對、排錯 2 次以上＝答錯（和召喚排句一樣）。
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.TGUI || !window.TG) return;
  const W = window, U = W.TGUI, TG = W.TG;
  const SRS = () => W.TGSRS || null;
  const QD = () => (typeof W.QDB !== "undefined" && Array.isArray(W.QDB) ? W.QDB : (typeof QDB !== "undefined" ? QDB : []));   // eslint-disable-line no-undef
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uic = n => (U.uic ? U.uic(n, false) : "");

  // ═════ 1. 作答掛勾
  U.add("answer", (q, ok) => {
    try { const R = SRS(); if (R && q && typeof q.id === "string") R.onAnswer(U.S, q.id, !!ok); } catch (e) { console.error("[srs answer]", e); }
  });

  // ═════ 2. 主選單錯題本按鈕
  const css = document.createElement("style"); css.id = "srsUI";
  css.textContent = `
.mn-wrong .srs-due{font-style:normal;font-size:12.5px;font-weight:900;color:#1a1306;background:linear-gradient(#ffe9a8,#E1B86A);border-radius:999px;padding:1px 8px;margin-left:2px;white-space:nowrap;opacity:1}
.qp .qc-toks{display:flex;flex-wrap:wrap;gap:8px 6px;justify-content:center;margin:4px 0 10px}
.qp .qc-tg{display:inline-flex;align-items:center;gap:1px}
.qp .qc-punct{font-size:19px;font-weight:700;color:#cfdcf0}
.qp .qc-tok.right{border-color:#5fd39a;background:#173a33;opacity:1}
.qp .qc-tok.wrong{border-color:#ff7070;background:#3e1e2a;opacity:1}
.qp .qc-ansline .qc-w:first-child{margin-left:0}
.qp .qp-done{font-size:13px;color:#a9b9d0;text-align:center;margin:-4px 0 6px}`;
  document.head.appendChild(css);
  function menuPatch() {
    const R = SRS(), mm = document.getElementById("modMenu"); if (!R || !mm) return;
    const ov = document.getElementById("ovMenu"); if (ov && ov.classList.contains("hide")) return;
    let n = 0; try { if (R.prune && R.prune(U.S, QD())) U.save(); n = R.dueCount(U.S, null, QD()); } catch (e) { return; }   // 12-07b：先清掉題庫下架的題
    let b = document.getElementById("bWrongBook");
    if (b && b.dataset.srsN === String(n)) return;
    if (!n) {
      if (b && b.dataset.srsOnly) { b.remove(); if (!mm.children.length) mm.classList.add("hide"); }
      else if (b) { const p = b.querySelector(".srs-due"); if (p) p.remove(); b.dataset.srsN = "0"; }
      return;
    }
    if (!b) {
      mm.insertAdjacentHTML("afterbegin", '<button type="button" class="mn-wrong" id="bWrongBook" data-srs-only="1">' + uic("book") + '<span>錯題本・今日驗收 ' + n + ' 題</span><i>›</i></button>');
      b = document.getElementById("bWrongBook"); mm.classList.remove("hide");
      b.setAttribute("aria-label", "打開錯題本：今日驗收 " + n + " 題");
    } else if (b.dataset.srsOnly) {
      b.querySelector("span").textContent = "錯題本・今日驗收 " + n + " 題";
      b.setAttribute("aria-label", "打開錯題本：今日驗收 " + n + " 題");
    } else {
      let p = b.querySelector(".srs-due");
      if (!p) { p = document.createElement("em"); p.className = "srs-due"; const sp = b.querySelector("span"); if (sp) sp.after(p); else b.appendChild(p); }
      p.textContent = "驗收 " + n;
      const lab = (b.getAttribute("aria-label") || "").replace(/，今日驗收.*$/, "");
      b.setAttribute("aria-label", lab + "，今日驗收 " + n + " 題");
    }
    b.dataset.srsN = String(n);
  }
  let mpT = 0;
  const later = () => { if (mpT) return; mpT = requestAnimationFrame(() => { mpT = 0; try { menuPatch(); } catch (e) { console.error("[srs menu]", e); } }); };
  const mmEl = document.getElementById("modMenu");
  if (mmEl && W.MutationObserver) new MutationObserver(later).observe(mmEl, { childList: true });
  const ovMenu = document.getElementById("ovMenu");
  if (ovMenu && W.MutationObserver) new MutationObserver(later).observe(ovMenu, { attributes: true, attributeFilter: ["class"] });
  later();

  // ═════ 3. 改錯／排句作答小元件
  const isWord = t => /^[A-Za-z0-9']+$/.test(t);
  const lw = x => String(x).toLowerCase().replace(/[.,?!]/g, "");
  function okQ(q) {
    if (!q || typeof q.q !== "string" || !TG.kindOf) return false;
    const k = TG.kindOf(q);
    try {
      if (k === "fix") { if (!q.bad || !Array.isArray(q.o) || !q.o.length) return false; const f = TG.makeFix(q, Math.random); return !f.none && Array.isArray(f.bad) && f.bad.length > 0; }
      if (k === "order") { const o = TG.makeOrder(q, Math.random); return Array.isArray(o.words) && o.words.length >= 2; }
    } catch (e) { return false; }
    return false;
  }
  function make(q, opt) {
    opt = opt || {};
    const rng = opt.rng || U.rng || Math.random, kind = TG.kindOf(q);
    const P = { q, kind, tried: false, mistakes: 0, done: false, ok: null, hint: "", msg: "", step: 1, noRetry: !!opt.noRetry,
      t0: performance.now(), el: null, cb: null, h: null, lock: false, flash: -1, pickBad: -1, gone: [], gone2: [], pick2: -1, wrongT: null };
    if (kind === "fix") {
      P.f = TG.makeFix(q, rng);
      P.f2 = Array.isArray(P.f.opts) && P.f.opts.length >= 2 ? TG.shuffleOptions({ o: P.f.opts }, rng) : null;
    } else { P.o = TG.makeOrder(q, rng); P.picked = []; P.used = {}; }

    const zh = () => q.zh ? '<div class="qc-zh' + (kind === "order" ? ' qc-zh-big' : '') + '">中文：' + esc(q.zh) + '</div>' : "";
    const head = how => '<div class="qc-head"><span class="qc-how">' + esc(how) + '</span><span class="qc-chip">' + (kind === "fix" ? "改錯" : "排句子") + '</span></div>';
    function fixHtml() {
      const f = P.f, step2 = P.step === 2;
      let h = head(step2 ? "要改成哪一個？" : "點出寫錯的那個字") + zh();
      if (!step2) {
        let open = false, body = "";
        f.tokens.forEach((t, i) => {
          if (isWord(t)) {
            if (open) body += "</span>";
            let c = "";
            if (P.done && f.bad.includes(i)) c = " right";
            else if (P.done && i === P.pickBad) c = " wrong";
            else if (P.gone.includes(i)) c = " gone";
            const dis = P.done || P.lock || P.gone.includes(i);
            body += '<span class="qc-tg"><button type="button" class="qc-tok' + c + '" data-qp="t' + i + '"' + (dis ? " disabled" : "") + ">" + esc(t) + "</button>"; open = true;
          } else body += (open ? "" : '<span class="qc-tg">') + '<span class="qc-punct">' + esc(t) + "</span>", open = true;
        });
        h += '<div class="qc-toks" role="group" aria-label="句子裡的字">' + body + (open ? "</span>" : "") + "</div>";
      } else {
        const bi = TG.fixAt ? TG.fixAt(q) : q.q.indexOf(q.bad);   // 12-08：照字的邊界找
        h += '<div class="qc-stem qc-stem-s">' + (bi >= 0 ? esc(q.q.slice(0, bi)) + '<s class="qc-bad">' + esc(q.bad) + "</s>" + esc(q.q.slice(bi + q.bad.length)) : esc(q.q)) + "</div>";
        h += '<div class="qc-opts qc-nokey" role="group" aria-label="選項">' + P.f2.map((x, j) => {
          let c = "";
          if (P.done && x.ok) c = " right"; else if (P.done && j === P.pick2) c = " wrong"; else if (P.gone2.includes(j)) c = " gone";
          const dis = P.done || P.lock || P.gone2.includes(j);
          return '<button type="button" class="qc-opt' + c + '" data-qp="o' + j + '"' + (dis ? " disabled" : "") + '><span class="qc-t">' + esc(x.t) + "</span></button>";
        }).join("") + "</div>";
      }
      return h;
    }
    function orderHtml() {
      const o = P.o, full = P.picked.length === o.words.length;
      const shown = P.picked.map((w, i) => '<span class="qc-w">' + esc(i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w) + "</span>").join("");
      let h = head("點字卡，把句子排好") + zh();
      h += '<div class="qc-ansline"><span class="qc-ws">' + (shown || '<span class="qc-ph">點下面的字卡</span>') + "</span>" + (o.tail && (o.fixedTail || full) ? '<span class="qc-endp">' + esc(o.tail) + "</span>" : "") + "</div>";
      if (!P.done) h += '<div class="qc-toks qc-chips">' + o.shuffled.map((w, k) => {
        const used = !!P.used[k], c = used ? " used" : k === P.flash ? " wrong" : "";
        return '<button type="button" class="qc-tok qc-chip-w' + c + '" data-qp="c' + k + '"' + (used || P.lock ? " disabled" : "") + ">" + esc(w) + "</button>";
      }).join("") + "</div>";
      else h += '<div class="qp-done">' + (P.mistakes ? "排錯 " + P.mistakes + " 次" : "一次就排對") + "</div>";
      return h;
    }
    P.html = function () {
      return '<div class="qc qc-full qp qc-k-' + kind + '" data-qk="' + kind + '">' + (kind === "fix" ? fixHtml() : orderHtml()) +
        '<div class="qc-res" aria-live="polite">' + (P.done ? P.msg : P.hint) + "</div></div>";
    };
    P.redraw = function () { if (P.el && P.el.isConnected) { P.el.innerHTML = P.html(); if (U.paintIcons) U.paintIcons(P.el); } };
    P.bind = function (el, cb, o) {
      if (P.el && P.h) P.el.removeEventListener("click", P.h);
      P.el = el; P.cb = cb || null; P.lock = !!(o && o.lock);
      P.h = ev => { const b = ev.target && ev.target.closest ? ev.target.closest("[data-qp]") : null; if (!b || b.disabled || !el.contains(b)) return; tap(b.dataset.qp); };
      if (el) { el.addEventListener("click", P.h); P.redraw(); }
      return P;
    };
    P.setLock = v => { P.lock = !!v; P.redraw(); };
    function finish(ok) {
      if (P.done) return;
      P.done = true; P.ok = !!ok;
      const sec = Math.round((performance.now() - P.t0) / 100) / 10;
      P.redraw();
      if (P.cb) try { P.cb({ ok: P.ok, tried: P.tried, wrongT: P.wrongT, sec }); } catch (e) { console.error("[qplay]", e); }
    }
    P.end = () => { if (!P.done) { P.done = true; P.ok = false; P.redraw(); } };   // 時間到：呼叫端自己記作答
    const beep = (f, d) => { try { U.beep && U.beep(f, d, "triangle", .04); } catch (e) {} };
    const retryBox = t => '<div class="qc-exp qc-retry"><span>' + t + '</span>' + (U.qcard && U.qcard.ruleHint ? '<div class="qc-hint"><span class="qc-tag">提示</span>' + esc(U.qcard.ruleHint(q)) + "</div>" : "") + "</div>";
    function tap(a) {
      if (P.done || P.lock) return;
      const n = +a.slice(1);
      if (kind === "fix" && a[0] === "t") {
        if ((P.f.hit || P.f.bad).includes(n)) {   // 12-07：只有真的寫錯的字才算找到
          if (P.f2) { P.step = 2; P.hint = '<div class="qc-exp"><span class="ok" style="color:#7fe3b0;font-weight:900">找到了！</span>「' + esc(P.f.wrong) + '」要改成哪一個？</div>'; beep(700, .1); P.redraw(); return; }
          finish(true); return;
        }
        if (!P.tried && !P.noRetry) {
          P.tried = true; P.gone.push(n);
          const why = q.wt && q.wt[P.f.tokens[n]];
          P.hint = retryBox("「" + esc(P.f.tokens[n]) + "」" + (why ? "沒有錯：" + esc(why) : "沒有錯，<b>再找一次！</b>"));
          beep(260, .15); P.redraw(); return;
        }
        P.pickBad = n; finish(false); return;
      }
      if (kind === "fix" && a[0] === "o") {
        const x = P.f2[n]; if (!x) return;
        if (x.ok) { finish(true); return; }
        const alive = P.f2.length - P.gone2.length;
        if (!P.tried && !P.noRetry && alive >= 3) {
          P.tried = true; P.gone2.push(n);
          P.hint = U.qcard && U.qcard.retry ? U.qcard.retry(q, x.t) : retryBox("不是這個，<b>再想一次！</b>");
          beep(260, .15); P.redraw(); return;
        }
        P.pick2 = n; P.wrongT = x.t; finish(false); return;
      }
      if (kind === "order" && a[0] === "c") {
        const o = P.o, w = o.shuffled[n]; if (w == null || P.used[n]) return;
        // 12-08 第三輪評測（Gemini）：原句連標點一起比（you／you? 不能互換），可接受語序才去標點比——和召喚排句、魔王排句一致
        const lp = x => String(x).toLowerCase(), np = P.picked.concat(w);
        const okP = np.every((x, i) => o.words[i] !== undefined && lp(o.words[i]) === lp(x)) ||
          (o.alts || []).some(sq => np.every((x, i) => sq[i] !== undefined && lw(sq[i]) === lw(x)));
        if (!okP) {
          P.mistakes++; P.tried = true; P.flash = n;
          P.hint = retryBox(P.mistakes === 1 ? "順序不對，<b>再想一次！</b>先看中文意思，從句子開頭排起。" : "還是不對喔，看中文，一個字一個字排。");
          beep(160, .12); P.redraw();
          setTimeout(() => { if (P.flash === n && !P.done) { P.flash = -1; P.redraw(); } }, 300);
          return;
        }
        P.flash = -1; P.picked.push(w); P.used[n] = true; beep(500 + P.picked.length * 40, .06);
        if (P.picked.length === o.words.length) { finish(P.noRetry ? P.mistakes === 0 : P.mistakes < 2); return; }
        P.redraw();
      }
    }
    // 機器人：yes＝照正解點；否則一直點錯的（點到結束）
    P.solve = function (yes) {
      for (let guard = 0; guard < 60 && !P.done; guard++) {
        if (kind === "fix" && P.step === 1) {
          const H = P.f.hit || P.f.bad, bad = H[0], wrong = P.f.tokens.findIndex((t, i) => isWord(t) && !H.includes(i) && !P.gone.includes(i));
          tap("t" + (yes || wrong < 0 ? bad : wrong));
        } else if (kind === "fix") {
          const r = P.f2.findIndex(x => x.ok), w = P.f2.findIndex((x, j) => !x.ok && !P.gone2.includes(j));
          tap("o" + (yes || w < 0 ? r : w));
        } else {
          const o = P.o, need = lw(o.words[P.picked.length]);
          const r = o.shuffled.findIndex((w, k) => !P.used[k] && lw(w) === need), w = o.shuffled.findIndex((x, k) => !P.used[k] && lw(x) !== need);
          if (!yes && w >= 0 && P.mistakes < 2) tap("c" + w); else tap("c" + r);
        }
      }
      return P;
    };
    return P;
  }
  U.qplay = { ok: okQ, make };
})();
