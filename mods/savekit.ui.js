// 外掛：savekit（畫面端＋讀檔邏輯）— 存檔保護：讀檔失敗不清零、自動備份、匯出／匯入、多分頁提醒
// 負責：12-07 B 組（程式品質）。
//
// ※ 載入位置特別：本檔要在 index.html 主程式（讀存檔那段 <script>）「之前」載入，因為讀檔時就要用 TGSAVE.load。
//   畫面部分（主選單「備份進度」鈕、提示卡、storage 事件）等 DOMContentLoaded 時 TGUI 已建好再掛。
//
//   ・讀檔：主存檔 towerguard:v3 解析失敗或不是物件（陣列、數字、字串）＝壞檔：
//       原始字串備份到 towerguard:v3:broken:<時間>（最多留 2 份，舊的刪掉）→ 改讀自動備份 towerguard:v3:bak → 再不行才當新檔。
//       主存檔沒有時照舊讀 towerguard:v2。讀檔本身不寫主存檔（下次 save 才寫），壞檔原文已先備份，不會被蓋掉就不見。
//   ・自動備份：每次過關（end 掛勾 won）後的那次 save，或每天第一次 save，把存檔另存 towerguard:v3:bak（只留 1 份，含日期）。
//   ・匯出：{ app:"towerguard", v:3, at, save:S } → 下載 .json（檔名含日期）；不能下載（iPhone 主畫面 App 等）就顯示文字給孩子複製。
//   ・匯入：選檔或貼上 → 驗證（JSON 物件、看得出是本遊戲存檔、TG.migrateSave 跑得過）→ 顯示內容摘要 → 確認後覆蓋主存檔並重新載入。
//       覆蓋前目前的存檔另存 towerguard:v3:preimport（1 份）。匯入後 TGSAVE.locked＝true：重新載入前若有 save()，TGSAVE.after 會把主存檔改回匯入的內容。
//   ・多分頁：別的分頁寫了主存檔（storage 事件）→ 跳提示「遊戲在別的分頁也開著…」，建議關掉其中一頁；不自動覆蓋任何東西。
//   純本機，不連外。
(function () {
  "use strict";
  const KEY = "towerguard:v3", V2 = "towerguard:v2", BAK = KEY + ":bak", BROKEN = KEY + ":broken:", PRE = KEY + ":preimport";
  const MAX_BROKEN = 2;
  const KNOWN = ["level", "muted", "wrongQ", "wordMiss", "mastery", "prog", "hero", "pets", "best", "qRight", "qTotal", "mods"];
  const pad = n => (n < 10 ? "0" : "") + n;
  const dayOf = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const get = (st, k) => { try { return st.getItem(k); } catch (e) { return null; } };
  const set = (st, k, v) => { try { st.setItem(k, v); return true; } catch (e) { return false; } };
  const del = (st, k) => { try { st.removeItem(k); } catch (e) {} };
  function keys(st) { const out = []; try { for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k != null) out.push(k); } } catch (e) {} return out; }

  // 解析一段存檔字串：{ ok, data } ／ { ok:false, empty }（沒有或 null）／ { ok:false, bad }（壞掉、型別不對）
  function parse(raw) {
    if (raw == null || raw === "") return { ok: false, empty: true };
    let v; try { v = JSON.parse(raw); } catch (e) { return { ok: false, bad: true }; }
    if (v === null) return { ok: false, empty: true };
    if (!isObj(v)) return { ok: false, bad: true };
    return { ok: true, data: v };
  }
  // 12-08 程式整理（第三輪評測 GPT）：像不像一份正常存檔——至少有一個遊戲欄位，而且關卡進度、主角、外掛資料不是 null 或單一數字字串（例如 {"prog":null} 有欄位名稱但內容壞了）
  //   刻意只抓明顯壞掉的：誤判會改用備份（最多舊一天），所以舊版存檔各種寫法都要放行
  const CORE_KEYS = ["prog", "hero", "mods"];
  function looksOk(v) {
    if (!isObj(v) || !KNOWN.some(k => k in v)) return false;
    for (const k of CORE_KEYS) if (k in v && (v[k] === null || typeof v[k] !== "object")) return false;
    return true;
  }
  // 自動備份格式 { day, at, save }；舊的（直接存物件）也接受
  function unwrapBak(v) { return isObj(v) && isObj(v.save) ? v.save : v; }

  function brokenKeys(st) { return keys(st).filter(k => k.indexOf(BROKEN) === 0).sort(); }
  function keepBroken(st, raw, now) {
    let k = BROKEN + now; while (get(st, k) != null) k = BROKEN + (++now);
    if (!set(st, k, raw)) {   // 空間不夠：先清舊的再試一次
      const old = brokenKeys(st); for (const o of old) del(st, o);
      if (!set(st, k, raw)) return null;
    }
    const all = brokenKeys(st);
    while (all.length > MAX_BROKEN) del(st, all.shift());
    return k;
  }

  // 讀檔：回傳 { data（物件或 null＝新檔）, from:"main"|"v2"|"bak"|"new", broken:備份鍵（壞檔時）, bakDay }
  function load(st, key, now) {
    key = key || KEY; now = now || Date.now();
    const out = { data: null, from: "new", broken: null, bakDay: null };
    if (!st) return out;
    const raw = get(st, key), p = parse(raw);
    // 12-07 第二輪評測（GPT）：主檔是合法 JSON 但一個遊戲欄位都沒有（例如 {}）＝空殼，有正常備份就當壞檔走備份
    if (p.ok && !looksOk(p.data)) {   // 空殼（{}）或欄位型別壞掉：有像樣的備份就當壞檔走備份（沒有就照舊用主檔，交給 migrateSave 補預設）
      const b = parse(get(st, BAK)), bs = b.ok ? unwrapBak(b.data) : null;
      if (looksOk(bs)) { out.broken = keepBroken(st, raw, now) || "(空間不足，備份失敗)"; out.data = bs; out.from = "bak"; out.bakDay = b.data.day || null; return out; }
    }
    if (p.ok) { out.data = p.data; out.from = "main"; return out; }
    if (p.bad) {
      out.broken = keepBroken(st, raw, now) || "(空間不足，備份失敗)";
      const b = parse(get(st, BAK));
      if (b.ok && isObj(unwrapBak(b.data))) { out.data = unwrapBak(b.data); out.from = "bak"; out.bakDay = b.data.day || null; }
      return out;
    }
    // 主存檔沒有：照舊讀 v2
    const p2 = parse(get(st, V2));
    if (p2.ok) { out.data = p2.data; out.from = "v2"; }
    return out;
  }

  // 每次 save 之後：過關後第一次 save、或今天還沒備份 → 寫自動備份
  const mem = { lastDay: undefined, clear: false };
  function after(st, S, now) {
    try {
      if (!looksOk(S)) return false;   // 12-08：不像樣的進度不寫進備份（免得蓋掉正常的備份）
      if (L.locked && L._importRaw) { set(st, KEY, L._importRaw); return false; }   // 匯入後等重新載入：別的 save() 寫進來就改回匯入的存檔
      now = now || Date.now();
      const today = dayOf(now);
      if (mem.lastDay === undefined) { const b = parse(get(st, BAK)); mem.lastDay = b.ok ? (b.data.day || null) : null; }
      if (!mem.clear && mem.lastDay === today) return false;
      if (!set(st, BAK, JSON.stringify({ day: today, at: now, save: S }))) return false;
      mem.lastDay = today; mem.clear = false;
      return true;
    } catch (e) { return false; }
  }
  function markClear() { mem.clear = true; }

  // 匯出文字
  function exportText(S, now) { return JSON.stringify({ app: "towerguard", v: 3, at: new Date(now || Date.now()).toISOString(), save: S }); }
  function fileName(now) { return "文法片語守衛戰-存檔-" + dayOf(now || Date.now()) + ".json"; }

  // 匯入驗證：回傳 { ok:true, save, info } 或 { ok:false, why }
  function checkImport(text, TG) {
    text = String(text == null ? "" : text).trim();
    if (!text) return { ok: false, why: "沒有內容。請選存檔檔案，或把存檔文字貼進來。" };
    let v; try { v = JSON.parse(text); } catch (e) { return { ok: false, why: "看不懂這段內容（不是完整的存檔文字）。請確認整段都有複製到。" }; }
    if (!isObj(v)) return { ok: false, why: "這不是本遊戲的存檔。" };
    let s = v;
    if ("app" in v || "save" in v) {
      if (v.app !== "towerguard") return { ok: false, why: "這是別的遊戲或 App 的檔案，不是「文法片語守衛戰」的存檔。" };
      if (!isObj(v.save)) return { ok: false, why: "存檔內容是空的或壞掉了。" };
      s = v.save;
    }
    const hit = KNOWN.filter(k => k in s).length;
    if (hit < 3 || !("prog" in s || "hero" in s)) return { ok: false, why: "這不是本遊戲的存檔（找不到關卡進度、主角等資料）。" };
    let S;
    try {
      S = Object.assign(TG && TG.saveDefaults ? TG.saveDefaults() : {}, JSON.parse(JSON.stringify(s)));
      if (TG && TG.migrateSave) TG.migrateSave(S);
    } catch (e) { return { ok: false, why: "存檔格式有問題，讀不進來。" }; }
    return { ok: true, save: S, info: summary(S, TG), at: v.at || null };
  }
  function summary(S, TG) {
    const n = TG && TG.STAGES ? TG.STAGES.length : 22;
    let cleared = 0, stars = 0;
    for (const i in (S.prog || {})) { const p = S.prog[i]; if (p && p.stars > 0) { cleared++; stars += +p.stars || 0; } }
    return { cleared, stars, total: n, lv: (S.hero && S.hero.lv) || 1, qTotal: +S.qTotal || 0, qRight: +S.qRight || 0 };
  }
  // 匯入寫入：先把目前的存檔另存 preimport，再覆蓋主存檔；寫入後鎖住 save()，等重新載入
  function applyImport(st, S) {
    const cur = get(st, KEY);
    if (cur != null) set(st, PRE, cur);
    const txt = JSON.stringify(S);
    if (!set(st, KEY, txt)) return false;
    L.locked = true; L._importRaw = txt;
    return true;
  }

  const L = { KEY, BAK, BROKEN, PRE, MAX_BROKEN, parse, load, after, markClear, exportText, fileName, checkImport, summary, applyImport, brokenKeys, dayOf, locked: false, _mem: mem };

  if (typeof window === "undefined" || typeof document === "undefined") { if (typeof module !== "undefined") module.exports = L; return; }
  window.TGSAVE = L;

  // ═════ 畫面端（DOMContentLoaded：主程式與 TGUI 都已建好）
  function initUI() {
    const U = window.TGUI, TG = window.TG;
    if (!U || L._ui) return; L._ui = true;
    const css = document.createElement("style"); css.id = "savekitUI";
    css.textContent = `
.sk-ov{position:fixed;inset:0;z-index:2147482000;background:rgba(5,9,18,.72);display:flex;align-items:center;justify-content:center;padding:12px}
.sk-card{width:min(460px,100%);max-height:calc(100% - 8px);overflow:auto;background:linear-gradient(#1b2a40,#111a2a);color:#eef2fa;border:1px solid #52748A;border-radius:16px;padding:16px;box-shadow:0 10px 30px #000a;font-size:15px;line-height:1.5}
.sk-card h2{margin:0 0 6px;font-size:19px;color:#F3D494}
.sk-card p{margin:6px 0}
.sk-card .sk-sub{font-size:13px;color:#a9bbd0}
.sk-sec{border-top:1px solid #2e4258;margin-top:12px;padding-top:10px}
.sk-sec h3{margin:0 0 4px;font-size:16px}
.sk-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.sk-b{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #4b6478;background:#22344a;color:#eef2fa;font:700 15px system-ui,sans-serif;flex:1 1 auto}
.sk-b.main{background:#DE9A45;border-color:#DE9A45;color:#141E2B}
.sk-b.warn{background:#a8433a;border-color:#c85a4f;color:#fff}
.sk-ta{width:100%;box-sizing:border-box;min-height:96px;max-height:180px;margin-top:8px;border-radius:10px;border:1px solid #4b6478;background:#0c1322;color:#dfe8f4;font:12px/1.4 ui-monospace,Consolas,monospace;padding:8px;resize:vertical}
.sk-msg{margin-top:8px;padding:8px 10px;border-radius:10px;font-size:14px}
.sk-msg.bad{background:#3b1a1d;border:1px solid #8a3b3b;color:#ffd6d0}
.sk-msg.good{background:#16301f;border:1px solid #3f7a52;color:#d6f5dd}
.sk-note{position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top,0px));z-index:2147482500;max-width:520px;margin:0 auto;background:#3a2a14;color:#fff3dc;border:1px solid #DE9A45;border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;box-shadow:0 6px 20px #000a;font:600 14px/1.45 system-ui,sans-serif}
.sk-note .t{flex:1;min-width:0}
.sk-note button{min-height:44px;min-width:64px;border-radius:10px;border:0;background:#DE9A45;color:#141E2B;font:800 14px system-ui,sans-serif;padding:0 12px}
#bSaveKit svg{width:20px;height:20px}
`;
    document.head.appendChild(css);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

    // 提示卡（不會自己消失，按「知道了」才關；同一種提示只留一張）
    function note(id, html, btn) {
      let n = document.getElementById(id);
      if (!n) { n = document.createElement("div"); n.id = id; n.className = "sk-note"; n.setAttribute("role", "alert"); document.body.appendChild(n); }
      n.innerHTML = '<div class="t">' + html + '</div><button type="button">' + esc(btn || "知道了") + '</button>';
      n.querySelector("button").onclick = () => n.remove();
      return n;
    }
    L.note = note;

    // 1／2. 讀檔結果提示
    const r = L.lastLoad;
    if (r && r.broken) {
      note("skBroken", r.from === "bak"
        ? "⚠️ 存檔讀不到，已改用 " + esc(r.bakDay || "最近") + " 的自動備份。原本的存檔也另外保留了，在主選單「備份進度」最下面「這台裝置保留的舊存檔」可以檢查、救回。"
        : "⚠️ 存檔讀不到，原本的存檔另外保留了，在主選單「備份進度」最下面「這台裝置保留的舊存檔」可以檢查、救回。");
    }

    // 過關後那次 save 寫自動備份
    try { U.add("end", (G, run, won) => { if (won) markClear(); }); } catch (e) {}

    // 4. 多分頁提醒：別的分頁寫了主存檔
    let warnedAt = 0;
    window.addEventListener("storage", e => {
      if (e.key !== KEY || e.newValue == null || L.locked) return;
      if (Date.now() - warnedAt < 60000) return;
      warnedAt = Date.now();
      note("skTabs", "⚠️ 遊戲在別的分頁也開著，這頁的進度可能會蓋掉另一頁。建議關掉其中一頁，只留一頁玩。");
    });

    // 3. 主選單「備份進度」鈕（放在音效鈕旁邊）
    function addBtn() {
      const snd = document.getElementById("bMuteMenu");
      if (!snd || document.getElementById("bSaveKit")) return;
      const b = document.createElement("button");
      b.className = "mn-snd"; b.id = "bSaveKit"; b.type = "button"; b.title = "備份進度（匯出／匯入存檔）"; b.setAttribute("aria-label", "備份進度：匯出或匯入存檔");
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3"/><rect x="8" y="13" width="8" height="6" rx="1"/></svg><small>備份進度</small>';
      b.onclick = openPanel;
      snd.parentNode.appendChild(b);   // 放在這一列最後（音樂鈕之後），窄螢幕換行時自己一行
    }
    addBtn();

    let ov = null;
    function close() { if (ov) { ov.remove(); ov = null; } }
    const canDownload = () => {
      try { if (navigator.standalone) return false; } catch (e) {}   // iPhone 主畫面 App 不能存檔案
      return "download" in document.createElement("a") && typeof Blob !== "undefined" && !!(window.URL && URL.createObjectURL);
    };
    // 12-08 第四輪評測（家長視角）：讀檔壞掉時保留的原檔、匯入前的進度，原本只存在瀏覽器裡、畫面拿不到 → 在這裡列出來，可以載入檢查後匯入
    function keptList() {
      let st; try { st = window.localStorage; } catch (e) { return []; }
      if (!st) return [];
      const out = [];
      if (get(st, PRE) != null) out.push({ key: PRE, name: "上次匯入前的進度" });
      for (const k of brokenKeys(st).reverse()) { const t = +k.slice(BROKEN.length); out.push({ key: k, name: "讀不到時保留的原存檔" + (t ? "（" + dayOf(t) + "）" : "") }); }
      return out;
    }
    function keptHtml() {
      const ks = keptList(); if (!ks.length) return "";
      return '<div class="sk-sec"><h3>這台裝置保留的舊存檔</h3><p class="sk-sub">按下去會先檢查內容、顯示兩邊進度，確定後才會蓋掉目前的進度。</p>' +
        ks.map(x => '<div class="sk-row"><button class="sk-b" data-sk="kept" data-key="' + esc(x.key) + '">' + esc(x.name) + '</button></div>').join("") + '</div>';
    }
    function loadKept(key) {
      let st; try { st = window.localStorage; } catch (e) {}
      const raw = st && key && (key === PRE || key.indexOf(BROKEN) === 0) ? get(st, key) : null;
      if (raw == null) { showRes(false, "這份舊存檔已經不在了。"); return; }
      const ta = ov && ov.querySelector("#skIn"); if (ta) ta.value = raw;
      showCheck(raw);
      const r = ov && ov.querySelector("#skRes"); if (r && r.scrollIntoView) r.scrollIntoView({ block: "nearest" });
    }
    function openPanel() {
      close();
      const S = U.S, sm = summary(S, TG);
      ov = document.createElement("div"); ov.className = "sk-ov"; ov.id = "skPanel";
      ov.innerHTML = '<div class="sk-card" role="dialog" aria-modal="true" aria-labelledby="skTitle">' +
        '<h2 id="skTitle">備份進度</h2>' +
        '<p class="sk-sub">進度只存在這台裝置的瀏覽器裡。換手機、清除瀏覽資料前，先把存檔匯出留一份。</p>' +
        '<p>目前進度：過 <b>' + sm.cleared + '</b>／' + sm.total + ' 關・主角 ' + sm.lv + ' 級・答過 ' + sm.qTotal + ' 題</p>' +
        '<div class="sk-sec"><h3>匯出存檔</h3><p class="sk-sub">存成一個檔案（檔名有日期），之後可以在這裡匯入。</p>' +
        '<div class="sk-row"><button class="sk-b main" data-sk="dl">下載存檔檔案</button><button class="sk-b" data-sk="txt">改用文字複製</button></div><div id="skOut"></div></div>' +
        '<div class="sk-sec"><h3>匯入存檔</h3><p class="sk-sub">選之前匯出的檔案，或把存檔文字貼進下面的框。匯入會<b>蓋掉目前的進度</b>（目前的進度會先另外保留一份）。</p>' +
        '<div class="sk-row"><button class="sk-b" data-sk="pick">選存檔檔案</button><input type="file" id="skFile" accept=".json,application/json,text/plain" hidden></div>' +
        '<textarea class="sk-ta" id="skIn" placeholder="或把存檔文字貼在這裡" aria-label="貼上存檔文字"></textarea>' +
        '<div class="sk-row"><button class="sk-b" data-sk="check">檢查貼上的文字</button></div><div id="skRes"></div></div>' +
        keptHtml() +
        '<div class="sk-row" style="margin-top:14px"><button class="sk-b" data-sk="close">回主選單</button></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click", e => {
        if (e.target === ov) { close(); return; }
        const b = e.target.closest("[data-sk]"); if (!b) return;
        const k = b.dataset.sk;
        if (k === "close") close();
        else if (k === "dl") doExport(true);
        else if (k === "txt") doExport(false);
        else if (k === "pick") ov.querySelector("#skFile").click();
        else if (k === "check") showCheck(ov.querySelector("#skIn").value);
        else if (k === "copy") copyOut();
        else if (k === "apply") doApply();
        else if (k === "kept") loadKept(b.dataset.key);
      });
      ov.querySelector("#skFile").addEventListener("change", e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        if (f.size > 5e6) { showRes(false, "檔案太大，不像是本遊戲的存檔。"); return; }
        const rd = new FileReader();
        rd.onload = () => { ov && (ov.querySelector("#skIn").value = String(rd.result || "")); showCheck(String(rd.result || "")); };
        rd.onerror = () => showRes(false, "這個檔案打不開。");
        rd.readAsText(f);
      });
    }
    function doExport(file) {
      const now = Date.now(), text = exportText(U.S, now), out = ov && ov.querySelector("#skOut"); if (!out) return;
      if (file && canDownload()) {
        try {
          const url = URL.createObjectURL(new Blob([text], { type: "application/json" })), a = document.createElement("a");
          a.href = url; a.download = fileName(now); document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          out.innerHTML = '<div class="sk-msg good">已下載「' + esc(fileName(now)) + '」。如果沒看到檔案，按「改用文字複製」。</div>';
          return;
        } catch (e) {}
      }
      out.innerHTML = '<div class="sk-msg good">' + (file ? '這台裝置不能直接下載檔案，' : '') + '把下面整段文字複製起來，貼到記事本或傳給自己存著：</div>' +
        '<textarea class="sk-ta" id="skTxt" readonly aria-label="存檔文字">' + esc(text) + '</textarea>' +
        '<div class="sk-row"><button class="sk-b main" data-sk="copy">複製文字</button></div>';
    }
    function copyOut() {
      const ta = ov && ov.querySelector("#skTxt"); if (!ta) return;
      const done = ok => { const o = ov && ov.querySelector("#skOut .sk-msg"); if (o) o.textContent = ok ? "已複製！貼到記事本或傳給自己存著。" : "請長按（或按住滑鼠）把整段文字選起來複製。"; };
      ta.focus(); ta.select();
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(ta.value).then(() => done(true), () => done(document.execCommand && document.execCommand("copy"))); return; } } catch (e) {}
      try { done(document.execCommand("copy")); } catch (e) { done(false); }
    }
    let pending = null;
    function showRes(good, html) { const r = ov && ov.querySelector("#skRes"); if (r) r.innerHTML = '<div class="sk-msg ' + (good ? "good" : "bad") + '">' + html + '</div>'; }
    function showCheck(text) {
      pending = null;
      const c = checkImport(text, TG);
      if (!c.ok) { showRes(false, esc(c.why)); return; }
      pending = c.save;
      const i = c.info, cur = summary(U.S, TG);
      showRes(true, '這是本遊戲的存檔' + (c.at ? '（' + esc(dayOf(Date.parse(c.at) || Date.now())) + ' 匯出）' : '') + '：過 <b>' + i.cleared + '</b>／' + i.total + ' 關・主角 ' + i.lv + ' 級・答過 ' + i.qTotal + ' 題。<br>' +
        '目前這台：過 ' + cur.cleared + ' 關・主角 ' + cur.lv + ' 級・答過 ' + cur.qTotal + ' 題。<br>確定要用匯入的存檔蓋掉目前的進度嗎？' +
        '<div class="sk-row"><button class="sk-b warn" data-sk="apply">確定匯入，重新載入</button></div>');
    }
    function doApply() {
      if (!pending) return;
      let st; try { st = window.localStorage; } catch (e) {}
      if (!st || !applyImport(st, pending)) { showRes(false, "寫不進去（瀏覽器空間滿了或被擋），目前的進度沒有變。"); return; }
      showRes(true, "匯入完成，重新載入中…");
      setTimeout(() => location.reload(), 400);
    }
    L.openPanel = openPanel; L.closePanel = close;
  }
  // 讀檔結果由 index.html 讀檔時寫入 L.lastLoad（TGSAVE.load 回傳值）
  const _load = L.load; L.load = function (st, key, now) { const r = _load(st, key, now); L.lastLoad = r; return r; };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initUI); else setTimeout(initUI, 0);
})();
