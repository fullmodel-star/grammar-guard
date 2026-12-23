// 外掛：typein（畫面端）— 打字題的作答小元件（2026-12-08 T 組）
// 題目從挖空選擇題自動轉（判斷、判分在 mods/typein.js）。外觀沿用題卡（qcard）的 qc- 樣式；介面跟 TGUI.qplay（mods/srs.ui.js）一樣，
//   營地（mods/camp.ui.js）與錯題本練習（mods/flow.ui.js）可以直接換用；只畫題目、收輸入，不記作答（作答紀錄由呼叫端走合約 §3，用原題號）。
//   TGUI.typein.ok(q) → 可以出成打字題嗎；TGUI.typein.make(q, { noRetry }) → P
//   opt.lenHint＝先顯示答案有幾個字母（第二大陸裝備「浮島羅盤」，營地傳進來）
//   P.html()、P.bind(容器, 答完(r), { lock })、P.end()（時間到）、P.solve(對不對)（機器人）、P.submit(文字)（測試用）
//   r = { ok, tried（第一次打錯過）, wrongT（打的字剛好是別的選項時＝那個選項，解析會說它為什麼錯）, sec, typed }
//   P.kind ＝ "typein"（引擎 answerResult 沒有這種 kind：能量照第一次答對算、三星要呼叫端帶 info.starAns，和營地選擇題一樣）
// 規則：去頭尾空白、不分大小寫、忽略句尾標點，完全相同才算對；只差一個字母＝「差一點」但不算對。
//   第一次打錯可以再打一次（給開頭字母＋規則提示）；第二次才對＝不算第一次答對。英雄挑戰／鐵人（noRetry）沒有第二次。
// 輸入框：字 18px（iOS 不會自動放大）、不自動大寫／自動修正／拼字檢查；按 Enter 或「送出」。
//   輸入框裡按的鍵不往外傳（營地 1～4、Enter／空白鍵＝主要按鈕、錯題本 Enter＝下一題 都不會被觸發）。
//   手機鍵盤彈出時（visualViewport 變矮）捲動，讓題目和輸入框都看得到。
// 開關：TGUI.typein.enabled ＝ false 就完全不出打字題（設定畫面不另外加開關）。campP／from／practiceP 給營地、錯題本調機率用。
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.TGUI || !window.TG) return;
  const W = window, U = W.TGUI, TG = W.TG;
  const L = () => W.TGTYPEIN || TG.typein || null;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const css = document.createElement("style"); css.id = "typeinUI";
  css.textContent = `
.ti .ti-stem{overflow-wrap:anywhere}
.ti .ti-blank{display:inline-block;min-width:3.2em;border-bottom:3px solid #E1B86A;margin:0 .12em;text-align:center;line-height:1.25;color:#7ee2b0}
.ti.done.bad .ti-blank{color:#F3D494}
.ti .ti-hint{color:#ffe2a0;font-weight:800;white-space:nowrap}
.ti .ti-gap{white-space:nowrap}
.ti-row{display:flex;gap:8px;align-items:stretch;margin:2px 0 4px}
.ti-in{flex:1 1 auto;min-width:0;height:50px;font-size:19px;font-weight:700;font-family:inherit;color:#fff;background:#0c1424;border:2px solid #6c8296;border-radius:11px;padding:0 12px;outline:none;letter-spacing:.5px}
.ti-in:focus{border-color:#F3D494;box-shadow:0 0 0 3px rgba(243,212,148,.25)}
.ti-in::placeholder{color:#7d8ea6;font-weight:400;font-size:16px;letter-spacing:0}
.ti-in:disabled{opacity:.75}
.ti.done.ok .ti-in{border-color:#5fd39a;background:#173a33}
.ti.done.bad .ti-in{border-color:#ff7070;background:#3e1e2a;text-decoration:line-through;text-decoration-color:#ff9a9a}
.ti-go{flex:none;min-width:76px;min-height:50px;border:0;border-radius:11px;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;font-size:17px;font-weight:900;font-family:inherit;padding:0 14px}
.ti-go:disabled{opacity:.45}
.ti-tip{font-size:13px;color:#a9b9d0;margin:0 0 4px}
.ti-len{font-size:14px;color:#ffe2a0;margin:0 0 4px}
.ti-note{font-size:15px;font-weight:800;color:#ffd2b0;margin:6px 0 0}
.ti-note b{color:#F3D494;letter-spacing:.5px}
.ti-shake{animation:tiShake .3s}
@keyframes tiShake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@media (prefers-reduced-motion:reduce){.ti-shake{animation:none}}
@media (max-width:360px){.ti-go{min-width:64px;padding:0 10px;font-size:16px}.ti-in{font-size:18px;padding:0 9px}}`;
  document.head.appendChild(css);

  const T = { ver: 1, enabled: true, campP: 0.4, from: 2, practiceP: 0.5, ok: okQ, make, campPFor };
  U.typein = T;
  // 12-08 三大陸第 2 批：區域帶 typeP（這一輪換成打字題的目標比例，第二大陸 25%→40%）時改用它。營地每輪先抽改錯／排句（camp.ui.js MIX.p），
  //   沒抽到才輪到打字題，所以實際機率＝typeP ÷ (1 − MIX.p)（最多 1）；第一大陸沒有 typeP＝照舊 campP（實際約兩成）
  function campPFor(G) {
    const R = G && G.stage && TG.REGIONS ? TG.REGIONS[G.stage.r] : null;
    if (!R || !(R.typeP > 0)) return T.campP;
    const mix = U.camp && U.camp.mixP ? U.camp.mixP() : U.camp && U.camp.MIX ? U.camp.MIX.p : 0.5;
    return Math.min(1, R.typeP / Math.max(0.05, 1 - mix));
  }
  function okQ(q) {
    if (!T.enabled || !L()) return false;
    try { return !!L().ok(q); } catch (e) { return false; }
  }

  // ── 鍵盤彈出：題目與輸入框都要在看得到的範圍（visualViewport）裡
  let active = null;   // 正在打字的那一題
  function scrollParent(el) {
    for (let p = el && el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return null;
  }
  function fit(P) {
    if (!P || !P.el || !P.el.isConnected) return;
    const inp = P.el.querySelector(".ti-in"), stem = P.el.querySelector(".ti-stem"), root = P.el.querySelector(".ti");
    if (!inp || document.activeElement !== inp) { if (root) root.style.marginBottom = ""; return; }
    const vv = W.visualViewport, top = vv ? vv.offsetTop : 0, bot = vv ? vv.offsetTop + vv.height : W.innerHeight;
    const kb = vv ? Math.max(0, W.innerHeight - vv.height - vv.offsetTop) : 0;
    if (root) root.style.marginBottom = kb > 80 ? kb + "px" : "";   // 鍵盤蓋住的高度補在題目下面，捲動容器才捲得上來
    const ir = inp.getBoundingClientRect(), sr = (stem || inp).getBoundingClientRect();
    let d = 0;
    if (ir.bottom > bot - 10) d = ir.bottom - (bot - 10);
    else if (sr.top < top + 6) d = Math.max(sr.top - (top + 6), ir.bottom - (bot - 10));
    if (Math.abs(d) < 2) return;
    const sp = scrollParent(inp);
    if (sp) { const y0 = sp.scrollTop; sp.scrollTop += d; d -= sp.scrollTop - y0; }
    if (Math.abs(d) >= 2) try { W.scrollBy(0, d); } catch (e) {}
  }
  let fitT = 0;
  const fitSoon = ms => { clearTimeout(fitT); fitT = setTimeout(() => { if (active) fit(active); }, ms == null ? 60 : ms); };
  if (W.visualViewport) { W.visualViewport.addEventListener("resize", () => fitSoon(40)); W.visualViewport.addEventListener("scroll", () => fitSoon(80)); }

  function make(q, opt) {
    opt = opt || {};
    const Lg = L(), c = Lg ? Lg.full(q) : null;
    const P = { q, kind: "typein", c, tried: false, done: false, ok: null, hint: "", msg: "", note: "", val: "", typed: "", last: null,
      noRetry: !!opt.noRetry, lenHint: !!opt.lenHint, t0: performance.now(), el: null, cb: null, h: null, lock: false, gone: [], wrongT: null };
    const parts = String(q.q).split("___");
    function stem() {
      const fill = P.done ? esc(c ? c.ans : (q.o || [])[0]) : "　";
      return '<div class="qc-stem ti-stem">' + esc(parts[0]) + '<span class="ti-gap"><span class="ti-blank">' + fill + '</span>' + (P.done ? "" : ' <span class="ti-hint">(' + esc(c ? c.base : "") + ')</span>') + '</span>' + esc(parts.slice(1).join("___")) + "</div>";
    }
    P.html = function () {
      const dis = P.done || P.lock;
      return '<div class="qc qc-full qp ti qc-k-typein' + (P.done ? " done " + (P.ok ? "ok" : "bad") : "") + '" data-qk="typein">' +
        '<div class="qc-head"><span class="qc-how">把括號裡的字改成正確的樣子，打進空格</span><span class="qc-chip">打字</span></div>' +
        stem() + (q.zh ? '<div class="qc-zh">中文：' + esc(q.zh) + "</div>" : "") +
        '<form class="ti-row" data-ti-form autocomplete="off" novalidate><input class="ti-in" type="text" inputmode="text" enterkeyhint="done" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" maxlength="30"' +
        ' aria-label="答案（把括號裡的字改成正確的樣子）" placeholder="' + (P.done ? "" : "在這裡打英文") + '" value="' + esc(P.done ? P.typed : P.val) + '"' + (dis ? " disabled" : "") + ">" +
        '<button type="submit" class="ti-go"' + (dis ? " disabled" : "") + ">送出</button></form>" +
        (!P.done && P.lenHint && c && c.ans ? '<div class="ti-len">🧭 浮島羅盤：答案有 <b>' + String(c.ans).length + '</b> 個字母</div>' : "") +
        (!P.done && !P.hint ? '<div class="ti-tip">打好按「送出」或 Enter；大小寫都可以</div>' : "") +
        '<div class="qc-res" aria-live="polite">' + (P.done ? P.note + P.msg : P.hint) + "</div></div>";
    };
    function wire() {
      const el = P.el; if (!el) return;
      const f = el.querySelector("[data-ti-form]"), inp = el.querySelector(".ti-in"); if (!f || !inp) return;
      f.addEventListener("submit", ev => { ev.preventDefault(); P.submit(inp.value); });
      inp.addEventListener("input", () => { P.val = inp.value; });
      // 輸入框裡的鍵不往外傳：營地 1～4／Enter／空白鍵、錯題本 Enter 都不會被觸發（Enter 送出由 form 自己處理）
      inp.addEventListener("keydown", ev => { ev.stopPropagation(); });
      inp.addEventListener("keyup", ev => { ev.stopPropagation(); });
      inp.addEventListener("focus", () => { active = P; fitSoon(320); });
      inp.addEventListener("blur", () => { setTimeout(() => { if (active === P && document.activeElement !== inp) { const r = el.querySelector(".ti"); if (r) r.style.marginBottom = ""; } }, 200); });
    }
    P.redraw = function () {
      if (!(P.el && P.el.isConnected)) return;
      const had = document.activeElement && P.el.contains(document.activeElement) && document.activeElement.classList.contains("ti-in");
      P.el.innerHTML = P.html(); if (U.paintIcons) U.paintIcons(P.el);
      wire();
      if (!P.done && !P.lock) { focusIn(had); setTimeout(() => { if (!P.done && !P.lock && P.el && P.el.isConnected && document.activeElement !== P.el.querySelector(".ti-in")) focusIn(had); }, 0); }   // 錯題本的練習面板是 bind 之後才顯示：下一輪再補一次
    };
    function focusIn(force) {
      const inp = P.el && P.el.querySelector(".ti-in"); if (!inp || inp.disabled) return;
      if (!force && document.activeElement && document.activeElement !== document.body && !P.el.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      try { inp.focus({ preventScroll: true }); if (inp.value) inp.select(); } catch (e) {}
      active = P; fitSoon(320);
    }
    P.bind = function (el, cb, o) {
      P.el = el; P.cb = cb || null; P.lock = !!(o && o.lock);
      if (el) P.redraw();
      return P;
    };
    P.setLock = v => { P.lock = !!v; P.redraw(); };
    function finish(ok) {
      if (P.done) return;
      P.done = true; P.ok = !!ok;
      const sec = Math.round((performance.now() - P.t0) / 100) / 10;
      const j = P.last;
      if (!ok && j && c) P.note = j.kind === "near" ? '<div class="ti-note">差一點：拼字是 <b>' + esc(c.ans) + '</b>（你打的是 ' + esc(j.t) + '）</div>'
        : j.t ? '<div class="ti-note">你打的是「' + esc(j.t) + '」，答案是 <b>' + esc(c.ans) + '</b></div>' : "";
      else if (ok && P.tried) P.note = "";
      if (active === P) active = null;
      try { if (document.activeElement && P.el && P.el.contains(document.activeElement)) document.activeElement.blur(); } catch (e) {}
      P.redraw();
      if (P.cb) try { P.cb({ ok: P.ok, tried: P.tried, wrongT: P.wrongT, sec, typed: P.typed }); } catch (e) { console.error("[typein]", e); }
    }
    P.end = () => { if (!P.done) { P.done = true; P.ok = false; if (active === P) active = null; P.redraw(); } };   // 時間到：呼叫端自己記作答
    const beep = (f, d) => { try { U.beep && U.beep(f, d, "triangle", .04); } catch (e) {} };
    const hintLine = () => U.qcard && U.qcard.ruleHint ? '<div class="qc-hint"><span class="qc-tag">提示</span>' + esc(U.qcard.ruleHint(q)) + "</div>" : "";
    const whyOpt = t => { const w = q.w && typeof q.w === "object" ? (q.w[t] || q.w[Object.keys(q.w).find(k => k.toLowerCase() === t) || ""]) : null; return w ? '<div class="qc-why">「<b>' + esc(t) + "</b>」：" + esc(U.qcard && U.qcard.maskAns ? U.qcard.maskAns(q, w) : w) + "</div>" : ""; };
    function retryBox(j) {
      const fl = Lg && Lg.firstLetter ? Lg.firstLetter(c) : "";
      let t;
      if (j.kind === "near") t = "差一點！有一個字母拼錯了，<b>再拼一次。</b>";
      else if (j.kind === "base") t = "「" + esc(j.t) + "」是括號裡原本的樣子，這裡要<b>改成別的樣子</b>。";
      else if (j.kind === "opt" || j.kind === "form") t = "「" + esc(j.t) + "」不是這裡要的樣子，<b>再想一次！</b>";
      else t = "不對喔，<b>再想一次！</b>";
      return '<div class="qc-exp qc-retry"><span>' + t + "</span>" + (fl ? '<div class="ti-fl">開頭是「<b>' + esc(fl) + "</b>」</div>" : "") + whyOpt(j.t) + hintLine() + "</div>";
    }
    P.submit = function (text) {
      if (P.done || P.lock || !c) return null;
      const j = Lg.judge(c, text);
      P.val = String(text == null ? "" : text);
      if (j.kind === "empty") {
        P.hint = '<div class="qc-exp qc-retry"><span>先在框框裡打一個英文字</span></div>';
        P.redraw(); const r = P.el && P.el.querySelector(".ti-row"); if (r) { r.classList.remove("ti-shake"); void r.offsetWidth; r.classList.add("ti-shake"); }
        return j;
      }
      P.typed = P.val.trim(); P.last = j;
      if (j.ok) { finish(true); return j; }
      P.gone.push(j.t);   // 打錯一次＝亂猜防護的一次作答（camp.ui.js paceMix 數 gone）
      P.wrongT = j.kind === "opt" || j.opt ?((q.o || []).find(x => String(x).toLowerCase() === j.t) || j.t) : null;
      if (!P.tried && !P.noRetry) {
        P.tried = true; P.hint = retryBox(j); beep(260, .15); P.redraw(); return j;
      }
      finish(false); return j;
    };
    // 機器人：yes＝打正解；否則打原形（打到結束）
    P.solve = function (yes) {
      for (let g = 0; g < 4 && !P.done; g++) { if (P.lock) break; P.submit(yes ? (c ? c.ans : "") : (c ? c.base : "x")); }
      return P;
    };
    return P;
  }
})();
