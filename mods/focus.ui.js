// 外掛：focus（畫面端，只在瀏覽器載入）— 本週加強文法的選擇畫面、學習報告那一行與成果、出征前說明頁的小標（12-08 第四輪 F 組）
// 存檔：TGUI.S.mods.focus = { gps:[最多 2 個文法點], since:"YYYY-MM-DD" }；清除＝刪掉這欄（舊存檔沒有＝沒指定）。
// 學習報告（mods/modes.ui.js renderReport）呼叫 TGFOCUS.reportHtml()；按「更改／選擇」開選擇畫面，確定或返回都回學習報告。
// 出征前說明頁：briefBind 掛勾在「波數／金幣／題庫」那排加一個小標「加強中：…」（只列這一關抽得到的文法；都抽不到就不顯示）。
// 載入順序：mods/focus.js（引擎端）要在 mods/qkinds.js 之後；本檔在 mods/modes.ui.js、mods/parent.ui.js 之後。
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.TGUI || !window.TG || !TG.focusClean) return;
  const W = window, U = W.TGUI, esc = U.esc, $ = id => document.getElementById(id);
  const GPS = typeof QDB_GP !== "undefined" ? QDB_GP : (W.QDB_GP || {});
  const ALL = () => (typeof QDB !== "undefined" ? QDB : (W.QDB || []));
  const nameOf = g => (GPS[g] ? GPS[g].name : g);
  const ic = k => (U.uic ? U.uic(k, false) : "");
  const today = () => TG.focusDayKey(new Date());
  const md = k => { const p = k.split("-"); return +p[1] + "/" + +p[2]; };
  const pct = (ok, n) => (n ? Math.round(ok * 100 / n) : 0);

  // ───── 存檔
  const get = () => TG.focusClean(U.S && U.S.mods ? U.S.mods.focus : null, GPS);
  function set(gps) {
    const S = U.S; if (!S.mods || typeof S.mods !== "object") S.mods = {};
    const c = TG.focusMake(S.mods.focus, gps, today());
    if (c) S.mods.focus = c; else delete S.mods.focus;
    U.save();
    return c;
  }
  TG.focusSource = () => get();

  // ───── 樣式（只作用在 fc- 開頭的 class）
  const css = document.createElement("style"); css.id = "focusCss";
  css.textContent = `
.fc-line{display:flex;align-items:center;gap:8px;background:linear-gradient(#22344a,#152336);border:1px solid #4b6478;border-radius:12px;padding:6px 6px 6px 12px;font-size:14px;line-height:1.45;color:#eef2fa;text-align:left}
.fc-line.on{border-color:#E1B86A}
.fc-line .fc-t{flex:1;min-width:0;overflow-wrap:anywhere}
.fc-line .fc-t b{color:#F3D494}
.fc-line .fc-t small{color:var(--sub);font-size:12px;white-space:nowrap}
.fc-btn{flex:0 0 auto;min-height:44px;min-width:64px;border-radius:10px;border:1px solid #E1B86A;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;font-size:15px;font-weight:900;cursor:pointer;padding:0 12px}
.fc-stale{font-size:13px;color:#ffd2b0;margin-top:-6px;padding:0 4px;text-align:left}
.fc-res{background:linear-gradient(#1a2840,#131f34);border:1px solid #2e4560;border-radius:12px;padding:8px 12px;font-size:13px;line-height:1.6;color:#dfe7f4;text-align:left}
.fc-res .fc-h{font-weight:900;color:#F3D494;font-size:14px}
.fc-res .fc-r b{color:#fff3d6;font-variant-numeric:tabular-nums}
.fc-res .fc-r small{color:var(--sub)}
.fc-res .up{color:var(--ok);font-weight:800}.fc-res .dn{color:#ffb39a;font-weight:800}
#ovFocus{justify-content:flex-start}
.fc-wrap{width:100%;max-width:640px;display:flex;flex-direction:column;gap:10px;text-align:left;padding-bottom:96px}
.fc-wrap h2{font-size:22px;display:flex;align-items:center;justify-content:center;gap:8px}
.fc-wrap h2 svg{width:26px;height:26px}
.fc-help{font-size:13px;color:var(--sub);line-height:1.6;background:linear-gradient(#1a2840,#131f34);border:1px solid #2e4560;border-radius:12px;padding:8px 12px}
.fc-help b{color:#F3D494}
.fc-grp{font-weight:900;color:#F3D494;font-family:var(--serif);font-size:15px;margin-top:4px}
.fc-list{display:grid;grid-template-columns:minmax(0,1fr);gap:6px}
@media (min-width:700px){.fc-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
.fc-gp{display:flex;align-items:center;gap:10px;min-height:52px;width:100%;border:1px solid #3a5068;border-radius:12px;background:linear-gradient(#1c2b42,#142035);color:#eef2fa;padding:6px 12px;text-align:left;font-size:15px;font-weight:800;cursor:pointer;line-height:1.3}
.fc-gp .fc-n{flex:1;min-width:0;overflow-wrap:anywhere}
.fc-gp .fc-n small{display:block;font-size:12px;font-weight:600;color:var(--sub);margin-top:2px}
.fc-gp .fc-ck{flex:0 0 26px;height:26px;border-radius:50%;border:2px solid #4b6478;display:flex;align-items:center;justify-content:center;font-size:15px;color:transparent}
.fc-gp.on{border-color:#E1B86A;background:linear-gradient(#3a3320,#2a2414)}
.fc-gp.on .fc-ck{background:#E1B86A;border-color:#E1B86A;color:#2a1d08}
.fc-bar{position:fixed;left:0;right:0;bottom:0;z-index:31;display:flex;justify-content:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(#0c1426ee,#090e1cf8);border-top:1px solid #2e4560}
.fc-bar .in{width:100%;max-width:640px;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.fc-bar .fc-sel{flex:1 1 100%;font-size:13px;color:#dfe7f4;min-width:0;overflow-wrap:anywhere}
.fc-bar .fc-sel b{color:#F3D494}
.fc-bar button{min-height:48px;border-radius:12px;font-size:15px;font-weight:900;cursor:pointer;padding:0 14px;flex:1 1 0}
.fc-bar .fc-ok{border:1px solid #E1B86A;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;flex:2 1 0}
.fc-bar .fc-ok:disabled{opacity:.5;cursor:default}
.fc-bar .fc-gh{border:1px solid #4b6478;background:#152336;color:#eef2fa}
@media (min-width:700px){.fc-bar .fc-sel{flex:1 1 auto}.fc-bar button{flex:0 0 auto}}
.pill.fc-pill{border-color:#E1B86A;color:#F3D494;white-space:normal}
.fc-tag{display:inline-block;margin-left:8px;padding:1px 8px;border:1px solid #E1B86A;border-radius:999px;background:#3a3320;color:#F3D494;font-size:12px;font-weight:800;line-height:1.6;white-space:nowrap;vertical-align:middle}
.cp-note .fc-tag{margin:0 6px 0 0}
.cp-pf:has(.fc-tag){flex-wrap:wrap;row-gap:4px}.cp-pf .cp-dots{flex:0 0 auto}.cp-pf .fc-tag{margin-left:0}`;
  document.head.appendChild(css);

  // ───── 學習報告：那一行＋成果
  function reportHtml() {
    const f = get(), t = today();
    if (!f) return '<div class="fc-line"><span class="fc-t">本週加強：沒有指定<br><small>指定學校這週教的文法，遊戲會多出這種題</small></span><button class="fc-btn" data-fc="open">選擇</button></div>';
    let h = '<div class="fc-line on"><span class="fc-t">本週加強：<b>' + f.gps.map(g => esc(nameOf(g))).join("、") + '</b>' + (f.since ? ' <small>（' + md(f.since) + ' 起）</small>' : '') + '</span><button class="fc-btn" data-fc="open">更改</button></div>';
    const P = U.S.mods && U.S.mods.parent, st = TG.focusStats(P && P.days, f, t);
    if (TG.focusStale(f, t)) h += '<div class="fc-stale">已經加強 ' + (st ? st.days : TG.FOCUS.REMIND_DAYS) + ' 天了，要換新的文法嗎？</div>';
    if (st) {
      h += '<div class="fc-res"><div class="fc-h">本週加強成果</div>';
      if (!st.after.n) h += '<div>設定之後還沒答到這' + (f.gps.length > 1 ? '些' : '種') + '文法的題目，去打一關吧！</div>';
      else {
        h += '<div class="fc-r">' + md(f.since) + ' 起答了 <b>' + st.after.n + '</b> 題，第一次就答對 <b>' + pct(st.after.ok, st.after.n) + '%</b>' + cmp(st.after, st.before) + '</div>';
        if (f.gps.length > 1) for (const g of f.gps) { const a = st.after.by[g], b = st.before.by[g];
          h += '<div class="fc-r"><small>' + esc(nameOf(g)) + '：</small>' + (a.n ? a.n + ' 題・答對 ' + pct(a.ok, a.n) + '%' + cmp(a, b) : '還沒答到') + '</div>'; }
      }
      h += '</div>';
    }
    return h;
  }
  // 跟設定前 7 天比（有資料才比）
  function cmp(a, b) {
    if (!b || !b.n || !a.n) return "";
    const d = pct(a.ok, a.n) - pct(b.ok, b.n);
    return ' <small>（設定前 7 天 ' + b.n + ' 題・' + pct(b.ok, b.n) + '%' + (d > 0 ? '，<span class="up">進步 ' + d + '%</span>' : d < 0 ? '，<span class="dn">少了 ' + (-d) + '%</span>' : '，一樣') + '）</small>';
  }

  // ───── 選擇畫面
  const ov = document.createElement("div"); ov.className = "ov hide"; ov.id = "ovFocus"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "選擇本週加強的文法");
  document.getElementById("app").appendChild(ov);
  let sel = [];
  // 依區域分組：每個文法點歸到「第一次出現的關卡」所在的區域；同區照關卡順序
  function groups() {
    const first = {};
    TG.STAGES.forEach((st, i) => { for (const g of st.gps || []) if (first[g] === undefined) first[g] = i; });
    const out = TG.REGIONS.map((R, r) => ({ name: "第 " + (r + 1) + " 區・" + R.name, items: [] })), other = { name: "其他", items: [] };
    for (const g of Object.keys(GPS).sort()) {
      const i = first[g];
      if (i === undefined) other.items.push({ g, i: 99 }); else out[TG.STAGES[i].r].items.push({ g, i });
    }
    for (const o of out) o.items.sort((a, b) => a.i - b.i || (a.g < b.g ? -1 : 1));
    return out.concat(other).filter(o => o.items.length);
  }
  function accOf(g) {
    const m = U.S.mods && U.S.mods.modes, a = m && m.acc && m.acc[g], h = a && Array.isArray(a.h) ? a.h : [];
    return h.length ? { r: h.reduce((x, y) => x + (y ? 1 : 0), 0) / h.length, n: h.length } : null;
  }
  function renderPicker() {
    const gs = groups();
    ov.innerHTML = '<div class="fc-wrap"><h2>' + ic("book") + '本週加強文法</h2>' +
      '<div class="fc-help">選學校這週在教的文法（<b>最多 2 個</b>）。之後打關卡時，大約每 10 題有 4 題會出這種文法；剛學的文法在前面的關卡也抽得到（最多比關卡難一級）。英雄挑戰、鐵人、每日一關、試煉之火不加強。</div>' +
      gs.map(o => '<div class="fc-grp">' + esc(o.name) + '</div><div class="fc-list">' + o.items.map(({ g, i }) => {
        const a = accOf(g), on = sel.includes(g);
        const sub = (i < 99 ? '第 ' + (i + 1) + ' 關開始教' : '') + '・' + (a ? '最近答對 ' + Math.round(a.r * 100) + '%（' + a.n + ' 題）' : '還沒練過');
        return '<button type="button" class="fc-gp' + (on ? ' on' : '') + '" data-fg="' + g + '" aria-pressed="' + on + '"><span class="fc-n">' + esc(nameOf(g)) + '<small>' + sub + '</small></span><span class="fc-ck" aria-hidden="true">✓</span></button>';
      }).join("") + '</div>').join("") +
      '</div><div class="fc-bar"><div class="in"><div class="fc-sel">' + selText() + '</div>' +
      '<button type="button" class="fc-gh" data-fc="back">返回</button><button type="button" class="fc-gh" data-fc="clear">清除</button><button type="button" class="fc-ok" data-fc="ok">確定</button></div></div>';
  }
  function selText() { return sel.length ? '已選 ' + sel.length + '／' + TG.FOCUS.MAX + '：<b>' + sel.map(g => esc(nameOf(g))).join("、") + '</b>' : '還沒選（按「確定」＝不指定）'; }
  function openPicker() {
    const f = get(); sel = f ? f.gps.slice() : [];
    const m = $("ovModesMod"); if (m) m.classList.add("hide");
    U.show(null); ov.classList.remove("hide"); renderPicker(); ov.scrollTop = 0;
  }
  function closePicker() { ov.classList.add("hide"); ov.innerHTML = ""; if (U.openReport) U.openReport(); else { U.show("ovMenu"); U.menuInfo && U.menuInfo(); } }
  ov.addEventListener("click", e => {
    const b = e.target.closest("[data-fg],[data-fc]"); if (!b) return;
    if (b.dataset.fg) {
      const r = TG.focusToggle(sel, b.dataset.fg);
      if (r.full) { U.toast && U.toast("最多選 " + TG.FOCUS.MAX + " 個，先取消一個再選"); return; }
      sel = r.gps;
      const on = sel.includes(b.dataset.fg); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
      const s = ov.querySelector(".fc-sel"); if (s) s.innerHTML = selText();
      return;
    }
    const a = b.dataset.fc;
    if (a === "clear") { sel = []; renderPicker(); return; }
    if (a === "back") return closePicker();
    if (a === "ok") { const c = set(sel); U.toast && U.toast(c ? "本週加強：" + c.gps.map(nameOf).join("、") : "已取消本週加強"); closePicker(); }
  });
  // 學習報告上的「選擇／更改」（報告畫面在 modes.ui.js，按鈕只帶 data-fc）
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('#ovModesMod [data-fc="open"]'); if (!b) return;
    openPicker();
  });

  // ───── 出征前說明頁：小標
  U.add("briefBind", (st, el) => {
    try {
      const f = get(); if (!f || !el) return;
      const meta = el.querySelector(".bf-meta"); if (!meta || meta.querySelector(".fc-pill")) return;
      const gs = TG.focusDrawable(TG.stagePool(ALL(), st), ALL(), f.gps, "choice", st.c || 0);
      if (!gs.length) return;
      const s = document.createElement("span"); s.className = "pill fc-pill";
      s.textContent = "加強中：" + gs.map(nameOf).join("、");
      meta.appendChild(s);
    } catch (e) { console.error("[focus brief]", e); }
  });

  // ───── 營地題目上方的小標（12-08）：這題的文法是本週加強的＝「本週加強・文法名」；沒設定、不是加強文法、挑戰模式＝空字串
  U.focusTag = function (q, G) {
    try {
      const f = get();
      if (!f || !q || !q.gp || !f.gps.includes(q.gp) || !TG.focusAllowed({ game: G })) return "";
      return '<span class="fc-tag">本週加強・' + esc(nameOf(q.gp)) + '</span>';
    } catch (e) { return ""; }
  };

  W.TGFOCUS = { reportHtml, openPicker, get, set, groups };
})();
