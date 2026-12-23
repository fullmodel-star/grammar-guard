// 外掛：loot（畫面端，只在瀏覽器）— 寶物庫：寶箱、寵物跟班、腳下光環、攻擊光效、稱號、金色寶箱怪
// 邏輯在 mods/loot.js（TG.LOOT）；美術在 art/cosm-art.js、art/gear-art.js（沒載入時用簡易圖形，不會壞）。
// 戰場上只畫外觀：寵物跟著主角、光環在主角腳下、主角出手時疊光效；寶箱怪是「畫面上的小驚喜」，不進引擎、塔不會打它、溜走也不扣命。
(function () {
  if (!window.TGUI || !window.TG || !TG.LOOT) return;
  const W = window, U = W.TGUI, L = TG.LOOT, esc = U.esc, app = document.getElementById("app");
  const A = () => W.ART || {};
  const D = () => { const m = U.S.mods || (U.S.mods = {}); return (m.loot = L.data(m.loot)); };
  // 繪圖每幀用：只讀已正規化過的存檔（開局 start 時 D() 過一次），不在熱路徑重建陣列
  let dq = null; const Dq = () => dq || (dq = D());
  const reduced = (() => { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } })();
  const RC = r => (L.RARITY[r] || L.RARITY[0]).c;
  const day = () => TG.gearDay ? TG.gearDay() : new Date().toDateString();

  // ───── 小圖示：ART.icon(canvas, "loot", "類別:id[:…]") 走這裡（主選單入口用 icHtml 也吃得到）
  function fallback(cv, k, id) {
    const g = cv.getContext("2d"), w = cv.width, h = cv.height, it = L.byKey[k + ":" + id];
    g.clearRect(0, 0, w, h); g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) * 0.32, 0, 7);
    g.fillStyle = k === "chest" ? "#c8924a" : it ? RC(it.r) : "#8a9ab0"; g.fill(); g.lineWidth = Math.max(2, w / 20); g.strokeStyle = "#0c1122"; g.stroke();
  }
  // id 後面加「#稀有度」＝先畫 ART.rarityFrame 外框、再把圖示疊上去（例如 "pet:bookbat#0"、"gear:sword:knight:3#3"）
  function lootIcon(cv, id, lv) {
    let s = String(id || ""); const sil = s.endsWith("!"); if (sil) s = s.slice(0, -1);   // 結尾 "!"＝還沒拿到：圖示畫成灰藍剪影
    const h = s.indexOf("#"), X = A();
    if (h >= 0 && X.rarityFrame) {
      const r = Math.max(0, Math.min(3, +s.slice(h + 1) || 0)), tmp = document.createElement("canvas"), pad = Math.round(cv.width * 0.12);
      tmp.width = Math.max(8, cv.width - pad * 2); tmp.height = Math.max(8, cv.height - pad * 2);
      lootIcon(tmp, s.slice(0, h), lv);
      if (sil) { const tg = tmp.getContext("2d"); tg.globalCompositeOperation = "source-in"; tg.fillStyle = "#56688a"; tg.fillRect(0, 0, tmp.width, tmp.height); }
      try { X.rarityFrame(cv, r); } catch (e) { cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); }
      cv.getContext("2d").drawImage(tmp, pad, pad); return;
    }
    if (h >= 0) return lootIcon(cv, s.slice(0, h), lv);
    const p = s.split(":"), k = p[0], a = p[1];
    try {
      if (k === "chest" && X.chestIcon) return X.chestIcon(cv, a, +p[2] || 0, 0);
      if (k === "pet" && X.petIcon) return X.petIcon(cv, a);
      if (k === "aura" && X.auraIcon) return X.auraIcon(cv, a);
      if (k === "trail" && X.trailIcon) return X.trailIcon(cv, a);
      if (k === "gear" && X.gearIcon) return X.gearIcon(cv, a, p[2] || "knight", +p[3] || 1);
      if (k === "imp" && X.treasureImpIcon) return X.treasureImpIcon(cv);
      if (k === "dragon" && X.dragonIcon) return X.dragonIcon(cv, +a || 0);
    } catch (e) { console.error("[loot icon]", e); }
    fallback(cv, k, a);
  }
  function installIcon() {
    const X = W.ART; if (!X || X.__lootIcon) return; X.__lootIcon = true;
    const o = X.icon;
    X.icon = function (canvas, kind, id, lv, br) { if (kind === "loot") return lootIcon(canvas, id, lv); return o && o.apply(this, arguments); };
  }
  installIcon();
  U.lootIcon = lootIcon;
  // 自己畫的 canvas：<canvas data-li="pet:bookbat" data-s="72">，塞進 DOM 後 paint(root)
  const DPR = () => Math.min(3, W.devicePixelRatio || 1);
  const cvHtml = (id, s, cls) => '<canvas class="' + (cls || "lt-cv") + '" data-li="' + esc(id) + '" data-s="' + (s || 64) + '" style="width:' + (s || 64) + 'px;height:' + (s || 64) + 'px"></canvas>';
  function paint(root) {
    (root || document).querySelectorAll("canvas[data-li]").forEach(cv => {
      if (cv.dataset.done) return; cv.dataset.done = "1";
      const s = +cv.dataset.s || 64, k = Math.round(s * DPR()); cv.width = k; cv.height = k;
      lootIcon(cv, cv.dataset.li);
    });
  }
  // 稀有度外框（ART.rarityFrame；沒有就用 CSS 外框）
  // 稀有度小牌：深底＋同色外框＋文字＋◆ 個數（1～4），不只靠顏色分（12-06 UIUX：紫色「史詩」在深藍底上看不清）
  const rrHtml = r => { const R = L.RARITY[r] || L.RARITY[0]; return '<span class="lt-rr rr" style="--rc:' + R.c + '"><i aria-hidden="true">' + "◆".repeat((r | 0) + 1) + '</i>' + esc(R.name) + '</span>'; };
  const frameHtml = (r, inner, cls) => '<span class="lt-fr r' + r + (cls ? " " + cls : "") + '" style="--rc:' + RC(r) + '">' + inner + '</span>';

  // ───── 樣式（前綴 lt-）
  const css = document.createElement("style"); css.id = "lootCss";
  css.textContent = `
#ovLoot{z-index:34}
.lt-wrap{width:100%;max-width:760px;display:flex;flex-direction:column;gap:12px;text-align:left}
.lt-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.lt-head h2{font-size:23px;display:flex;align-items:center;gap:8px;font-family:var(--serif);color:#F3D494}
.lt-head h2 svg{width:28px;height:28px;flex:none}
.lt-title svg{width:16px;height:16px;flex:none}
.lt-title{white-space:nowrap;display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:900;color:#2a1d08;background:linear-gradient(#ffe9a8,#E1B86A);border-radius:12px;padding:3px 10px}
.lt-help{font-size:13px;color:var(--sub);line-height:1.6;background:linear-gradient(#1a2840,#131f34);border:1px solid #2e4560;border-radius:12px;padding:8px 12px}
.lt-help b{color:#F3D494}
.lt-chests{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 8px;scroll-snap-type:x mandatory}
.lt-chest:first-child{margin-left:auto}.lt-chest:last-child{margin-right:auto}
.lt-chest{flex:none;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;gap:2px;width:104px;padding:8px 4px;border-radius:14px;border:2px solid #8a6a3a;background:radial-gradient(circle at 50% 35%,#3a3020,#151a26);color:var(--ink);font:inherit;cursor:pointer;box-shadow:0 0 14px rgba(255,200,90,.25)}
.lt-chest:focus-visible{outline:3px solid #8af0ff}
.lt-chest b{font-size:13px;color:#F3D494}.lt-chest small{font-size:11px;color:var(--sub);line-height:1.3;text-align:center}
.lt-chest .lt-cv{animation:ltWob 2.2s ease-in-out infinite}
@keyframes ltWob{0%,80%,100%{transform:rotate(0)}85%{transform:rotate(-6deg)}90%{transform:rotate(6deg)}95%{transform:rotate(-3deg)}}
.lt-none{font-size:13px;color:var(--sub);padding:10px;border:1px dashed #4b6478;border-radius:12px;text-align:center}
.lt-prog{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.lt-pg{font-size:12px;color:var(--sub);background:#111a2a;border:1px solid #2e4560;border-radius:10px;padding:6px 9px}
.lt-pg b{color:var(--ink)}.lt-pg i{display:block;height:6px;border-radius:3px;background:#ffffff1a;margin-top:4px;overflow:hidden}.lt-pg i u{display:block;height:100%;background:linear-gradient(90deg,#E1B86A,#ffe9a8)}
.lt-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.lt-tabs button{min-height:50px;line-height:1.25;border:1px solid #4b6478;border-radius:11px;background:linear-gradient(#26384f,#172539);color:var(--ink);font:inherit;font-weight:800;font-size:14px}
.lt-tabs button.on{background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;border-color:#8a6a3a}
.lt-tabs button em{display:block;font-style:normal;font-size:12px;opacity:.85}
.lt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}
.lt-it{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 5px 9px;border-radius:13px;border:2px solid #2e4560;background:linear-gradient(#1a2840,#131f34);color:var(--ink);font:inherit;text-align:center;cursor:pointer}
.lt-it:focus-visible{outline:3px solid #8af0ff}
.lt-it.own{border-color:var(--rc)}
.lt-it.on{box-shadow:0 0 0 2px #ffe07a,0 0 16px rgba(255,215,94,.5)}
.lt-it .nm{font-weight:900;font-size:14px;line-height:1.3}
.lt-rr{display:inline-flex;align-items:center;gap:3px;font-size:12px;font-weight:900;line-height:1;padding:3px 8px 3px 6px;border-radius:999px;background:#0a101d;border:1.5px solid var(--rc);color:var(--rc);white-space:nowrap;vertical-align:middle}
.lt-rr i{font-style:normal;font-size:8px;letter-spacing:-1px}
.lt-help .lt-rr{margin:0 1px}
.lt-it.no .lt-cv:not(.sil){filter:brightness(0) invert(.35) opacity(.85)}
.lt-it.no .nm{color:#8a9ab0}
.lt-it .tag{position:absolute;z-index:1;top:-7px;right:-5px;box-shadow:0 1px 4px #0008;font-size:11px;font-weight:900;background:#ffe07a;color:#2a1d08;border-radius:8px;padding:0 6px}
.lt-it .new{position:absolute;z-index:1;top:-7px;left:-5px;box-shadow:0 1px 4px #0008;font-size:11px;font-weight:900;background:#ff5b7a;color:#fff;border-radius:8px;padding:0 6px}
.lt-fr{display:grid;place-items:center;border-radius:12px;padding:3px;background:radial-gradient(circle at 50% 38%,color-mix(in srgb,var(--rc) 35%,transparent),#0e1626 72%);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--rc) 70%,transparent)}
.lt-fr.r3{animation:ltLeg 2.4s linear infinite}
@keyframes ltLeg{50%{box-shadow:inset 0 0 0 2px #fff3c4,0 0 14px rgba(255,210,90,.7)}}
.lt-tl{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.lt-t{display:flex;flex-direction:column;gap:2px;padding:9px 11px;border-radius:12px;border:1px solid #2e4560;background:linear-gradient(#1a2840,#131f34);color:var(--ink);font:inherit;text-align:left;cursor:pointer;min-height:44px}
.lt-t b{font-family:var(--serif);font-size:16px;color:#F3D494}.lt-t small{font-size:12px;color:var(--sub)}
.lt-t.no{opacity:.55}.lt-t.no b{color:#a8b4c6}
.lt-t.on{border-color:#ffe07a;box-shadow:0 0 0 1px #ffe07a,0 0 14px rgba(255,215,94,.35)}
.lt-detail{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:14px;background:linear-gradient(#1c2c46,#131f34);border:1px solid #3a5068}
.lt-detail .tx{flex:1;min-width:0;font-size:13px;color:var(--sub);line-height:1.6}
.lt-detail .tx b{font-family:var(--serif);font-size:17px;color:#F3D494;display:block}
.lt-detail button{min-height:44px;padding:8px 14px;border-radius:11px;border:1px solid #8a6a3a;background:linear-gradient(#ffe9a8,#E1B86A);color:#2a1d08;font:inherit;font-weight:900}
.lt-detail button.ghost{background:linear-gradient(#26384f,#172539);color:var(--ink);border-color:#4b6478}
.lt-foot{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;padding-bottom:10px}
#ltOpen{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(4,7,18,.95);padding:16px;overflow:auto}
#ltOpen.hide{display:none}
#ltOpen .box{margin:auto;flex:none;width:100%;max-width:380px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
#ltOpen canvas.stage{width:min(320px,80vw,47dvh);height:min(320px,80vw,47dvh);background:none;box-shadow:none}
@media(orientation:landscape) and (max-height:500px){
  #ltOpen .box{max-width:700px;display:grid;grid-template-columns:min(36vw,65dvh) minmax(0,1fr);align-items:center}
  #ltOpen canvas.stage{grid-row:1/6;width:100%;height:auto}
  #ltOpen .btns{flex-wrap:wrap}
}
#ltOpen .box .btns button{padding:8px 10px}
#ltOpen .nm{font-family:var(--serif);font-weight:900;font-size:26px;color:#F3D494;min-height:34px}
#ltOpen .rr{font-weight:900;font-size:15px;min-height:20px}
#ltOpen .ds{font-size:14px;color:var(--sub);min-height:22px}
#ltOpen .btns{display:flex;gap:8px;width:100%}#ltOpen .btns button{flex:1;min-height:50px;white-space:nowrap}
@media (max-width:420px){#ltOpen .btns{flex-direction:column}}
#ltOpen .tap{font-size:14px;color:#cfe0f6;animation:ltBl 1.2s ease-in-out infinite}
@keyframes ltBl{50%{opacity:.4}}
@media (prefers-reduced-motion:reduce){.lt-chest .lt-cv,.lt-fr.r3,#ltOpen .tap{animation:none}}
@media (max-width:420px){.lt-detail{flex-wrap:wrap}.lt-detail .lt-cv{width:72px!important;height:72px!important}.lt-detail .tx{flex:1 1 150px}.lt-detail button{flex:1 1 100%}.lt-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}.lt-chest{width:92px}}
@media (max-width:360px){.lt-grid{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}.lt-chest{width:92px}.lt-prog{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  // ───── 寶物庫畫面
  const ov = document.createElement("div"); ov.className = "ov hide"; ov.id = "ovLoot"; app.appendChild(ov);
  let tab = "pet", pick = null, back = null;
  function open(from) { dq = null; back = from || null; U.show(null); ov.classList.remove("hide"); pick = null; render(); ov.scrollTop = 0; }
  function close() { ov.classList.add("hide"); if (typeof back === "function") back(); else { U.show("ovMenu"); U.menuInfo(); } }
  U.loot = { open, close, data: D, grant: (k, why, key) => { const c = L.grant(D(), k, why, key); if (c) U.save(); return c; } };

  function progHtml(d) {
    const a = L.SRC.answers, r = L.SRC.review;
    const bar = (v, n) => '<i><u style="width:' + Math.round(Math.min(1, v / n) * 100) + '%"></u></i>';
    return '<div class="lt-prog"><div class="lt-pg">答對題目 <b>' + d.qn + '／' + a.n + '</b> → 木寶箱' + bar(d.qn, a.n) + '</div>' +
      '<div class="lt-pg">錯題本練對 <b>' + d.rn + '／' + r.n + '</b> → 木寶箱' + bar(d.rn, r.n) + '</div></div>';
  }
  const fkey = b => ["lt", "c", "k", "id", "i"].map(k => b.dataset[k] || "").join("|");
  function render() {
    const d = D(); if (L.checkTitles(U.S, d).length) U.save();
    const fa = document.activeElement, fk = fa && ov.contains(fa) && fa.dataset && fa.dataset.lt ? fkey(fa) : null;
    const cnt = c => L.ITEMS.filter(i => i.cat === c && d.own[L.key(i)]).length, tot = c => L.ITEMS.filter(i => i.cat === c).length;
    const chests = d.chests.length ? '<div class="lt-chests">' + d.chests.map((c, i) => '<button class="lt-chest" data-lt="open" data-i="' + i + '">' + cvHtml("chest:" + c.k, 72) + '<b>' + esc(L.CHESTS[c.k].name) + '</b><small>' + esc(c.why || "") + '</small></button>').join("") + '</div>'
      : '<div class="lt-none">還沒有寶箱。答對題目、過關、拿三星、拿徽章、抓寶箱怪都會得到寶箱！</div>';
    const tabs = L.CATS.map(c => '<button class="' + (tab === c.id ? "on" : "") + '" data-lt="tab" data-c="' + c.id + '">' + esc(c.name) + '<em>' + (c.id === "title" ? Object.keys(d.titles).length + "/" + L.shownTitles(d).length : cnt(c.id) + "/" + tot(c.id)) + '</em></button>').join("");
    let body = "";
    if (tab === "title") {
      body = '<div class="lt-tl">' + L.shownTitles(d).map(t => { const got = !!d.titles[t.id], on = d.eq.title === t.id;
        return '<button class="lt-t' + (got ? "" : " no") + (on ? " on" : "") + '" data-lt="title" data-id="' + t.id + '"' + (got ? "" : ' aria-disabled="true"') + '><b>' + (got ? "" : "🔒 ") + esc(t.name) + (on ? "（戴著）" : "") + '</b><small>' + esc(t.desc) + '</small></button>'; }).join("") + '</div>';
    } else {
      const items = L.ITEMS.filter(i => i.cat === tab);
      const sel = pick && pick.cat === tab ? pick : null;
      body = (sel ? detailHtml(d, sel) : '<div class="lt-help">點一下收藏品，看說明、裝上。</div>') +
        '<div class="lt-grid">' + items.map(it => { const k = L.key(it), own = !!d.own[k], on = d.eq[it.cat] === it.id, nw = own && !d.seen[k];
          return '<button class="lt-it' + (own ? " own" : " no") + (on ? " on" : "") + '" style="--rc:' + RC(it.r) + '" data-lt="pick" data-k="' + esc(k) + '">' +
            (on ? '<span class="tag">裝著</span>' : "") + (nw ? '<span class="new">新</span>' : "") +
            (A().rarityFrame ? cvHtml(k + "#" + it.r + (own ? "" : "!"), 84, own ? "lt-cv" : "lt-cv sil") : frameHtml(it.r, cvHtml(k, 68))) + '<span class="nm">' + (own ? esc(it.name) : "？？？") + '</span>' + rrHtml(it.r) + '</button>'; }).join("") + '</div>';
    }
    const tn = d.eq.title ? L.titleName(d.eq.title) : "";
    ov.innerHTML = '<div class="lt-wrap"><div class="lt-head"><h2>' + U.uic("gem", false) + '寶物庫</h2>' + (tn ? '<span class="lt-title">' + U.uic("crown", false) + esc(tn) + '</span>' : "") + '</div>' +
      '<div class="lt-help">寶箱一定開到<b>還沒有的</b>東西。稀有度由低到高：' + L.RARITY.map((r, i) => rrHtml(i)).join(" ") + '<br>收藏品<b>只有外觀</b>，不會讓遊戲變簡單或變難。</div>' +
      chests + progHtml(d) + '<div class="lt-tabs">' + tabs + '</div>' + body +
      '<div class="lt-foot"><button class="big ghost" data-lt="back">' + U.uic("back", false) + (typeof back === "function" ? "回上一頁" : "回主選單") + '</button></div></div>';
    paint(ov);
    // 重畫後把鍵盤焦點放回原本那顆（12-02 GPT 審查：整頁 innerHTML 重建會弄丟焦點）
    if (fk) { const el = [...ov.querySelectorAll("[data-lt]")].find(b => fkey(b) === fk); if (el) try { el.focus({ preventScroll: true }); } catch (e) {} }
  }
  function detailHtml(d, it) {
    const k = L.key(it), own = !!d.own[k], on = d.eq[it.cat] === it.id;
    if (own && !d.seen[k]) { d.seen[k] = 1; U.save(); }
    const btn = !own ? "" : on ? '<button class="ghost" data-lt="unequip" data-c="' + it.cat + '">卸下</button>' : '<button data-lt="equip" data-k="' + esc(k) + '">裝上</button>';
    return '<div class="lt-detail">' + (A().rarityFrame ? cvHtml(k + "#" + it.r + (own ? "" : "!"), 96, own ? "lt-cv" : "lt-cv sil") : frameHtml(it.r, cvHtml(k, 84))) + '<div class="tx"><b>' + (own ? esc(it.name) : "還沒拿到") + '</b>' +
      rrHtml(it.r) + ' ' + esc(own ? it.desc : "開寶箱有機會拿到。" + (it.r >= 3 ? "金寶箱、星光寶箱比較容易開到傳說。" : "")) + '</div>' + btn + '</div>';
  }
  ov.addEventListener("click", ev => {
    const b = ev.target.closest("[data-lt]"); if (!b) return;
    const a = b.dataset.lt, d = D();
    if (a === "back") { if (!op.classList.contains("hide")) closeOpen(); else close(); }
    else if (a === "tab") { tab = b.dataset.c; pick = null; render(); }
    else if (a === "pick") { pick = L.byKey[b.dataset.k] || null; render(); }
    else if (a === "equip") { const it = L.byKey[b.dataset.k]; if (it && L.equip(d, it.cat, it.id)) { U.save(); U.beep && U.beep(660, .08, "triangle", .04); render(); } }
    else if (a === "unequip") { L.equip(d, b.dataset.c, null); U.save(); render(); }
    else if (a === "title") { if (d.titles[b.dataset.id]) { L.equip(d, "title", d.eq.title === b.dataset.id ? null : b.dataset.id); U.save(); render(); } }
    else if (a === "open") openChest(+b.dataset.i);
  });

  // ───── 開箱演出：點寶箱 → 搖晃 → 掀蓋光柱 → 東西跳出來（可以點一下跳過）
  const op = document.createElement("div"); op.id = "ltOpen"; op.className = "hide"; app.appendChild(op);
  let anim = null, opBack = null, endPanel = null;
  // 僅顯示這一局真正入庫的寶箱，使用原有開箱流程，舊寶箱留在寶物庫。
  U.loot.victory = (head, run) => {
    if (!run.earnedChests?.length) return;
    const btn = document.createElement("button");
    btn.className = "gg-claim"; btn.type = "button";
    btn.innerHTML = '<canvas width="144" height="144" aria-hidden="true"></canvas><span></span>';
    const pending = () => {
      const inventory = D().chests;
      return run.earnedChests.filter(c => inventory.includes(c));
    };
    const refresh = () => {
      const chests = pending(), first = chests[0];
      if (!first) { btn.remove(); return; }
      lootIcon(btn.firstChild, "chest:" + first.k);
      btn.lastChild.textContent = "開寶箱 × " + chests.length;
      btn.setAttribute("aria-label", "打開" + L.CHESTS[first.k].name + "，本局剩 " + chests.length + " 個寶箱");
    };
    btn.onclick = () => {
      const chest = pending()[0], i = D().chests.indexOf(chest);
      if (i >= 0) openChest(i, { btn, refresh });
      else refresh();
    };
    head.append(btn); refresh();
  };
  function closeOpen() {
    cancelAnimationFrame(anim); anim = null; op.classList.add("hide"); op.onclick = null; op.onkeydown = null; op.innerHTML = "";
    if (endPanel) { endPanel.inert = false; endPanel = null; }
    ov.inert = false; if (opBack && opBack.isConnected) try { opBack.focus({ preventScroll: true }); } catch (e) {}
  }
  U.loot.closeOpen = closeOpen;
  function openChest(i, victory) {
    if (!op.classList.contains("hide")) return;   // 開箱演出中不能再開（12-02 GPT 審查：鍵盤連按 Enter 會重複扣箱）
    const d = D(), c = d.chests[i]; if (!c) return;
    const res = L.open(d, i, Math.random); if (!res) { U.save(); render(); return; }
    L.checkTitles(U.S, d); U.save();   // 結果當場定案並存檔，動畫只是顯示（中途重整也不會吃掉）
    opBack = document.activeElement; ov.inert = true;
    if (victory) {
      endPanel = victory.btn.closest("#ovEnd"); endPanel.inert = true;
      victory.refresh();
      opBack = victory.btn.isConnected ? victory.btn : endPanel.querySelector("#bNext,#bToWorld,#bRetry");
    }
    op.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-label="開寶箱" tabindex="-1"><canvas class="stage" aria-hidden="true"></canvas><div class="nm" aria-live="polite"></div><div class="rr"></div><div class="ds"></div><div class="tap">點一下打開！</div><div class="btns hide"></div></div>';
    op.classList.remove("hide"); try { op.querySelector(".box").focus({ preventScroll: true }); } catch (e) {}
    const cv = op.querySelector("canvas.stage"), S0 = Math.round(Math.min(320, W.innerWidth * 0.8) * DPR()); cv.width = S0; cv.height = S0;
    const g = cv.getContext("2d"), t0 = performance.now(), it = res.item, rc = it ? RC(it.r) : "#ffd25a";
    const ic = document.createElement("canvas"); ic.width = ic.height = Math.round(S0 * 0.5); if (it) lootIcon(ic, L.key(it)); else lootIcon(ic, "chest:" + c.k);
    const cc = document.createElement("canvas"); cc.width = cc.height = Math.round(S0 * 0.62);
    let phase = 0, skip = false, doneT = 0;
    const still = W.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? reduced;
    const T1 = still ? 0 : .85, T2 = still ? 0 : 1.7;
    const finish = () => {
      if (phase === 2) return; phase = 2;
      op.querySelector(".tap").classList.add("hide");
      op.querySelector(".nm").textContent = it ? it.name : "收藏全部收齊了！";
      op.querySelector(".rr").innerHTML = it ? '<span style="color:' + rc + '">' + esc(L.RARITY[it.r].name) + "・" + esc((L.CATS.find(x => x.id === it.cat) || {}).name || "") + '</span>' : '<span style="color:#ffd25a">你是傳說收藏家</span>';
      op.querySelector(".ds").textContent = it ? it.desc + (d.eq[it.cat] === it.id ? "（已經幫你裝上）" : "") : "這是你收齊後多開的第 " + res.extra + " 個寶箱。";
      const bt = op.querySelector(".btns"); bt.classList.remove("hide");
      bt.innerHTML = (!victory && d.chests.length ? '<button class="big" data-o="next">再開一個（剩 ' + d.chests.length + '）</button>' : "") + '<button class="big' + (!victory && d.chests.length ? " ghost" : "") + '" data-o="close">' + (victory ? "回到結算" : "好耶！") + "</button>";
      const fb = bt.querySelector("button"); if (fb) try { fb.focus({ preventScroll: true }); } catch (e) {}
      if (it && U.beep) { U.beep(660, .1, "triangle", .05); setTimeout(() => U.beep(990, .16, "triangle", .05), 110); if (it.r >= 2) setTimeout(() => U.beep(1320, .22, "triangle", .05), 240); }
      doneT = (performance.now() - t0) / 1000;
    };
    op.onclick = ev => {
      const b = ev.target.closest("[data-o]");
      if (b) { closeOpen(); if (b.dataset.o === "next") openChest(0); else if (!ov.classList.contains("hide")) { tab = it ? it.cat : tab; pick = it || null; render(); } return; }
      if (phase === 0) { skip = true; }
    };
    op.onkeydown = ev => {
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); if (phase === 2) { closeOpen(); if (!victory) render(); } else skip = true; }
      else if ((ev.key === "Enter" || ev.key === " ") && phase !== 2 && !ev.target.closest("[data-o]")) { ev.preventDefault(); skip = true; }
    };
    const draw = () => {
      const t = (performance.now() - t0) / 1000, tt = skip ? Math.max(t, T2) : t;
      g.clearRect(0, 0, S0, S0);
      const cx = S0 / 2, cy = S0 / 2;
      if (tt < T1 && !skip) {   // 搖晃
        const k = tt / Math.max(0.01, T1), sh = Math.sin(tt * 40) * 0.12 * k;
        g.save(); g.translate(cx, cy + S0 * 0.08); g.rotate(sh); A().chestIcon ? A().chestIcon(cc, c.k, 0, tt) : lootIcon(cc, "chest:" + c.k); g.drawImage(cc, -cc.width / 2, -cc.height / 2); g.restore();
      } else {
        const p = still ? 1 : Math.min(1, (tt - T1) / Math.max(0.01, T2 - T1));
        // 光芒
        g.save(); g.globalCompositeOperation = "lighter"; g.translate(cx, cy);
        if (!still) g.rotate(tt * .32);
        const rays = 14; for (let i = 0; i < rays; i++) { g.rotate(Math.PI * 2 / rays + (reduced ? 0 : 0.003)); g.beginPath(); g.moveTo(0, 0); g.lineTo(-S0 * 0.045, -S0 * 0.47); g.lineTo(S0 * 0.045, -S0 * 0.47); g.closePath(); g.globalAlpha = 0.18 * p; g.fillStyle = rc; g.fill(); }
        g.globalAlpha = 1; const rg = g.createRadialGradient(0, 0, 0, 0, 0, S0 * 0.45); rg.addColorStop(0, "rgba(255,255,255," + (0.55 * p) + ")"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, S0 * 0.45, 0, 7); g.fill();
        g.restore();
        if (A().chestIcon) { A().chestIcon(cc, c.k, Math.min(1, p * 1.6), tt); g.save(); g.globalAlpha = 1 - p * 0.65; g.drawImage(cc, cx - cc.width / 2, cy + S0 * 0.14 - cc.height / 2); g.restore(); }
        // 東西跳出來：從箱口升起、放大、彈一下
        const e = p < 1 ? 1 - Math.pow(1 - p, 3) : 1, bob = phase === 2 && !reduced ? Math.sin((t - doneT) * 3) * S0 * 0.012 : 0;
        const sc = 0.4 + 0.6 * e + (p >= 1 ? 0 : Math.sin(p * Math.PI) * 0.12);
        g.save(); g.translate(cx, cy + S0 * 0.1 - e * S0 * 0.16 + bob); g.scale(sc, sc); g.drawImage(ic, -ic.width / 2, -ic.height / 2); g.restore();
        if (p >= 1) finish();
        // 星點
        g.save(); g.translate(cx, cy - S0 * .06);
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6, k = still ? 1 : 1 - Math.pow(1-p, 3);
          const r = S0 * (.29 + .09 * (i%2)) * k;
          const size = S0 * (.018 + .015 * (i%3===0)) * (still ? 1 : .8+.2*Math.cos(t*5+i));
          g.save(); g.translate(Math.cos(a)*r, Math.sin(a)*r);
          g.fillStyle = i%2 ? "#fff6bb" : rc; g.globalAlpha = p;
          g.beginPath();
          for (let j=0; j<8; j++) {
            const v = j%2 ? size*.28 : size;
            g.lineTo(Math.cos(j*Math.PI/4)*v,Math.sin(j*Math.PI/4)*v*1.36);
          }
          g.closePath(); g.fill(); g.restore();
        }
        g.restore();
        if (!still) for (let i = 0; i < 10; i++) { const a = i * 0.63 + t * 1.3, r = S0 * (0.22 + 0.16 * ((i * 37) % 10) / 10); g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5 + i); g.fillStyle = i % 2 ? "#fff3c4" : rc; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy - S0 * 0.06 + Math.sin(a) * r * 0.8, S0 * 0.012, 0, 7); g.fill(); g.globalAlpha = 1; }
      }
      if (!still) anim = requestAnimationFrame(draw);
    };
    draw();
  }

  // ───── 主選單入口（有寶箱沒開＝紅點）
  U.add("menu", { label: () => { const n = D().chests.length; return "寶物庫" + (n ? "（" + n + " 個寶箱）" : ""); }, icon: { kind: "loot", id: "chest:" + (D().chests.some(c => c.k === "gold" || c.k === "star") ? "gold" : "wood"), lv: 0 },
    badge: () => D().chests.length > 0, onClick: () => open(), unlockAt: 1 });

  // ───── 發寶箱：答對、錯題本、結算
  U.add("answer", (q, ok, kind, G, run, info) => {
    if (!ok || !G || G.over) return;
    if (info && (info.retryOk || info.try >= 2 || info.retry)) return;   // 第二次機會才答對不算
    const d = D(), n = L.tick(d, "answers");
    if (n) { U.toast("答對 " + L.SRC.answers.n + " 題！得到一個木寶箱（結算後去寶物庫開）", { low: true }); }
  });
  // 錯題本練對（flow.ui.js 的練習面板呼叫）：第一次就答對才算
  U.lootReview = ok => { if (!ok) return 0; const d = D(), n = L.tick(d, "review"), nt = L.checkTitles(U.S, d); U.save(); if (nt.length) U.toast("新稱號「" + nt[0].name + "」！"); if (n) U.toast("錯題本練對 " + L.SRC.review.n + " 題！得到一個木寶箱"); return n; };

  let snap = null;   // 開局時的進度快照（結算時比對：第一次過關、第一次三星、徽章升階）
  // 徽章升到銀／金牌發寶箱（每個文法點各一次，key 防重複）
  function badgeChests(give) {
    const S = U.S, bt = ((S && S.mods && S.mods.gear) || {}).btier || {};
    for (const gp of Object.keys(bt)) { const was = (snap && snap.bt[gp]) || 0; if (bt[gp] >= 2 && was < 2) give("badge2", "b2:" + gp); if (bt[gp] >= 3 && was < 3) give("badge3", "b3:" + gp); }
  }
  // 12-08 第四輪評測（樂趣）：中途放棄這關不跑結算，原本這局升到的銀牌寶箱永遠拿不到 → 放棄時也補發（有發就提示一下）
  U.add("leave", () => {
    try {
      const d = D(), got = [];
      badgeChests((src, key, extra) => { const s = L.SRC[src], c = L.grant(d, s.chest, s.text + (extra || ""), key); if (c) got.push(L.CHESTS[c.k].name); });
      snap = null;
      if (got.length) { U.save(); U.toast && U.toast("徽章升階：得到" + got.join("、") + "，去寶物庫打開吧！", { low: true, ms: 2600 }); }
    } catch (e) { console.error("[loot leave]", e); }
  });
  U.add("start", (G, run) => {
    const S = U.S, st = G.stage, gd = (S.mods && S.mods.gear) || {};
    snap = { i: st ? st.i : -1, stars: st ? ((S.prog[st.i] || {}).stars || 0) : 0, hs: st ? ((S.prog[st.i] || {}).hs || 0) : 0, bt: Object.assign({}, gd.btier || {}) };
    // 寶箱怪：這一局會不會出現（每次開打都重抽）
    run._imp = null; run._impPlan = st && !G.modes?.iron ? L.impPlan(Math.random, G.maxWave || 6) : null;
    fol = null; trailMemo = null; dq = D(); snap.held = new Set(dq.chests);
  });
  U.add("end", (G, run, won) => {
    const d = D(), S = U.S, out = [], st = G.stage;
    const give = (src, key, extra) => { const s = L.SRC[src], c = L.grant(d, s.chest, s.text + (extra || ""), key); if (c) out.push("🎁 得到" + L.CHESTS[c.k].name + "（" + c.why + "）"); };
    if (st && won && snap && snap.i === st.i) {
      const p = S.prog[st.i] || {};
      if (!snap.stars && p.stars > 0) give("clear", "clear:" + st.i, "・第 " + (st.i + 1) + " 關");
      if (snap.stars < 3 && p.stars >= 3) give("three", "three:" + st.i, "・第 " + (st.i + 1) + " 關");
      if (!snap.stars && p.stars > 0 && st.boss) give("boss", "boss:" + st.i);
      if (run.heroic && (p.hs || 0) >= 3 && (snap.hs || 0) < 3) give("heroic", "heroic:" + st.i, "・第 " + (st.i + 1) + " 關");
    }
    badgeChests(give);
    if (run._impGot) out.push("🎁 抓到金色寶箱怪：得到" + run._impGot);
    for (const t of L.checkTitles(S, d)) out.push("👑 新稱號「" + t.name + "」（" + t.desc + "）");
    U.save();
    if (!d.chests.length) return out;
    if (won && st && snap?.i === st.i) run.earnedChests = d.chests.filter(c => !snap.held.has(c));
    return { lines: out, actions: [{ label: run.earnedChests?.length ? "寶物庫" : "去寶物庫開寶箱（" + d.chests.length + "）", onClick: () => open() }] };
  });

  // ───── 戰場：光環（地面層）、寵物（跟著主角）、攻擊光效、寶箱怪
  const mainHero = G => { const h = G && G.heroes && G.heroes[0]; return h && !(h.dead > 0) ? h : null; };
  let fol = null, trailMemo = null;
  // 主角這一局裝的武器（引擎開局時記在 G.gearOn／G.gearLv；裝備只給主角）→ { id, star }
  const weaponOf = G => { const on = (G && G.gearOn) || {}; for (const id of Object.keys(on)) if (TG.GEAR[id] && TG.GEAR[id].slot === "weapon") return { id, star: Math.max(1, Math.min(3, ((G.gearLv || {})[id]) | 0 || 1)) }; return null; };
  U.add("drawGround", (ctx, G) => {
    const d = Dq(), h = mainHero(G), X = A(); if (!h) return;
    const t = performance.now() / 1000;
    if (d.eq.aura && X.aura) try { X.aura(ctx, d.eq.aura, h.x, h.y + 5, t); } catch (e) {}
    // 傳說武器（★3）平時在主角身邊有淡淡的武器光（art/weapon-fx.js）
    const wp = X.weaponAura && weaponOf(G); if (wp && wp.star >= 3) try { X.weaponAura(ctx, wp.id, h.id || "knight", wp.star, h.x, h.y + 5, t); } catch (e) {}
  });
  U.add("drawTop", (ctx, G, run) => {
    const d = Dq(), h = mainHero(G), X = A(), t = performance.now() / 1000;
    if (!h) { fol = null; trailMemo = null; }   // 主角倒下：復活後寵物從新位置出現、出手偵測重新起算
    if (h && d.eq.pet && X.pet) {
      // 寵物：跟在主角身後（朝向的反方向）約 14 單位、稍微抬高，平滑追上
      const dir = (fol && fol.dir) || 1;
      if (fol && Math.abs(h.x - fol.hx) > 0.3) fol.dir = h.x > fol.hx ? 1 : -1;
      const tx = h.x - dir * 14, ty = h.y - 6;
      if (!fol) fol = { x: tx, y: ty, hx: h.x, dir: 1 };
      const k = Math.min(1, 0.12); fol.x += (tx - fol.x) * k; fol.y += (ty - fol.y) * k; fol.hx = h.x;
      try { X.pet(ctx, d.eq.pet, fol.x, fol.y, t, { dir: fol.dir }); } catch (e) {}
    }
    if (h && ((d.eq.trail && X.trailFx) || X.weaponFx)) {
      // 主角出手（冷卻跳回去）的那一刻開始 0.3 秒：先畫裝備武器的特效（art/weapon-fx.js），再疊收藏的攻擊光效
      const m = trailMemo || (trailMemo = { cd: h.cd, at: -9 });
      if (h.cd > m.cd + 0.01) m.at = t; m.cd = h.cd;
      const a = 1 - (t - m.at) / 0.3;
      if (a > 0) {
        const tg = h.tgt || null, dir = tg && tg.x < h.x ? -1 : (fol ? fol.dir : 1), wp = X.weaponFx && weaponOf(G);
        if (wp) try { X.weaponFx(ctx, wp.id, h.id || "knight", wp.star, h.x, h.y + 5, a, dir, t); } catch (e) {}
        if (d.eq.trail && X.trailFx) try { X.trailFx(ctx, d.eq.trail, h.x, h.y + 5, a, dir, t); } catch (e) {}
      }
    }
    drawImp(ctx, G, run, t);
  });

  // 寶箱怪：沿著一條路跑，點到就抓到（銀寶箱）。只在畫面端，不影響戰鬥
  U.add("event", (ev, G, run) => {
    if (ev.k !== "waveStart" || !run || !run._impPlan || run._imp || run._impDone) return;
    if (run._impAt == null && ev.wave >= run._impPlan.wave) run._impAt = G.time + run._impPlan.at;   // 已排定就不被下一波往後推
  });
  U.add("frame", (G, run) => {
    if (!run || run._impDone || G.over) return;
    if (!run._imp && run._impAt != null && G.time >= run._impAt) {
      const rts = (G.map && G.map.routes) || []; if (!rts.length) { run._impDone = true; return; }
      const r = Math.floor(Math.random() * rts.length), rt = rts[r];
      run._imp = { r, d: rt.len * 0.12, v: rt.len * 0.88 / L.IMP.life, last: G.time, born: G.time, dir: 1 };
      U.toast("金色寶箱怪出現了！快點牠！", { low: true, ms: 2600 }); U.beep && U.beep(1180, .08, "square", .03);
    }
    const im = run._imp; if (!im) return;
    const dt = Math.max(0, Math.min(0.2, G.time - im.last)); im.last = G.time;
    const rt = G.map.routes[im.r], p0 = TG.posOn(rt, im.d); im.d += im.v * dt; const p1 = TG.posOn(rt, im.d);
    if (Math.abs(p1.x - p0.x) > 0.01) im.dir = p1.x > p0.x ? 1 : -1;
    im.x = p1.x; im.y = p1.y;
    if (im.d >= rt.len - 6) { run._imp = null; run._impDone = true; U.fx && U.fx("溜走了～", p1.x, p1.y - 14, "#ffe9a8"); }
  });
  function drawImp(ctx, G, run, t) {
    const im = run && run._imp; if (!im || im.x == null) return;
    const X = A();
    // 地上一圈金光，讓孩子容易看到
    ctx.save(); ctx.globalCompositeOperation = "lighter"; const rg = ctx.createRadialGradient(im.x, im.y - 6, 0, im.x, im.y - 6, 20);
    rg.addColorStop(0, "rgba(255,220,120,.45)"); rg.addColorStop(1, "rgba(255,220,120,0)"); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(im.x, im.y - 6, 20, 0, 7); ctx.fill(); ctx.restore();
    if (X.drawTreasureImp) { try { X.drawTreasureImp(ctx, im.x, im.y, t, { dir: im.dir }); return; } catch (e) {} }
    ctx.beginPath(); ctx.arc(im.x, im.y - 8, 7, 0, 7); ctx.fillStyle = "#ffd25a"; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = "#0c1122"; ctx.stroke();
  }
  U.add("tap", (x, y, G, run) => {
    const im = run && run._imp; if (!im || im.x == null) return false;
    if (Math.hypot(x - im.x, y - (im.y - 8)) > 22) return false;
    const d = D(); d.imps++;
    // 寶箱怪每天前 3 隻給銀寶箱，之後給木寶箱（重玩同一關刷寶箱也不會太快把收藏拿完）
    if (d.impDay !== day()) { d.impDay = day(); d.impN = 0; }
    d.impN = (d.impN | 0) + 1;
    const k = d.impN <= 3 ? L.SRC.imp.chest : "wood", c = L.grant(d, k, L.SRC.imp.text);
    run._impGot = c ? L.CHESTS[c.k].name : null; run._imp = null; run._impDone = true; U.save();
    U.fx && U.fx("抓到了！🎁", im.x, im.y - 16, "#ffd25a");
    U.toast(c ? "抓到金色寶箱怪！得到" + L.CHESTS[c.k].name : !L.missing(d).length ? "抓到金色寶箱怪！收藏已經全部收齊了" : "抓到金色寶箱怪！可是寶物庫滿了，先去開寶箱再來拿", { low: true, ms: 2600 });   // 12-08 第三輪評測（GPT）：庫滿沒發寶箱就別說「得到寶箱」
    if (U.beep) { U.beep(880, .08, "triangle", .05); setTimeout(() => U.beep(1320, .14, "triangle", .05), 90); }
    return true;
  });

  // ───── 龍騎士 5 階外觀（art/dragon-art.js）：依「龍騎士自己的夥伴等級」換造型（1–4／5–9／10–14／15–19／20，同騎士）
  //   夥伴等級存在 S.mods.companions.lv.dragon（沒有＝剛加入的 startLv）；戰鬥中用這一局龍騎士的實際等級
  const dragonLv = () => { const C = TG.COMP || {}, cd = (U.S.mods && U.S.mods.companions) || {}, G = U.G;
    const h = G && !G.over && G.heroes ? G.heroes.find(x => x && x.id === "dragon") : null;
    return Math.max(1, Math.min(C.MAX || 20, (h && h.lv) || Math.floor(+((cd.lv || {}).dragon)) || (C.startLv || {}).dragon || 1)); };
  const dragonStage = () => (A().dragonStage ? A().dragonStage(dragonLv()) : 0);
  U.dragonStage = dragonStage;
  function installDragon() {
    const X = W.ART; if (!X || !X.drawDragon || X.__dragonArt) return; X.__dragonArt = true;
    const oHero = X.hero, oTop = X.heroTop, oIcon = X.icon;
    X.hero = function (ctx, id, x, y, t, st) {
      if (id !== "dragon") return oHero.apply(this, arguments);
      st = st || {};
      return X.drawDragon(ctx, x, y, Object.assign({}, st, { t, stage: dragonStage(), cast: st.cast }));
    };
    X.heroTop = function (id) { return id === "dragon" && X.dragonTop ? X.dragonTop(dragonStage()) : (oTop ? oTop.apply(this, arguments) : -26); };
    X.icon = function (canvas, kind, id, lv, br) {
      if (kind === "hero" && id === "dragon" && X.dragonIcon) return X.dragonIcon(canvas, dragonStage());
      return oIcon && oIcon.apply(this, arguments);
    };
  }
  installDragon();

  // ───── 美術晚載入時再接一次圖示
  W.addEventListener("DOMContentLoaded", () => { installIcon(); installDragon(); try { U.menuInfo(); } catch (e) {} });
})();
