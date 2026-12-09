// 外掛：typein（純邏輯，node 可測）— 打字題（2026-12-08 T 組，三家評分「題目都是認得出來、沒有自己寫出來」）
// 從現有挖空選擇題自動轉，不新寫題：看中文和括號提示，把空格打出正確形式。例：She ___ (go) to school every day. → goes
// 可轉的條件（conv(q) 回 { base, ans, tags, accept } 或 null；why(q) 回不能轉的原因，給測試與統計用）：
//   ・挖空題（一個 ___）、不是片語題（t:"p"、G14 片語動詞）；正解是單一英文字（不含空白、「｜」、縮寫的 '）
//   ・選項裡有一個「原形」：同一字族、沒有變化的那個（go／goes／went 的 go；tall／taller 的 tall；good／better 的 good；it／its 的 it）
//     且正解≠原形。原形放進括號當提示。
//   ・會有兩種正確答案的排除（看句子裡的線索）：
//       第三人稱單數、am／is／are（現在式）→ 句子或中文要有「每天、通常、現在…」這類現在的線索，不然過去式也對
//       過去式 → 要有「yesterday、last、ago、昨天、以前…」過去的線索（或 born）
//       過去分詞 → 前面是 have／has／had（完成式），或 be 動詞＋by／中文「被」（被動）；規則動詞的 -ed 兩邊都不是就要有過去線索
//       比較級要有 than／of the two；最高級要有「the ___」
//       -ing 前面是 like／love／start／begin…（to＋原形也對）→ 排除
//   ・兩種拼法都對的（learned／learnt、traveled／travelled、got／gotten）一起接受（accept）
// 判分 judge(c, typed)：去頭尾空白、不分大小寫、忽略句尾標點；完全相同（或 accept 裡的）才算對。
//   回 { ok, empty, kind }：kind "ok"｜"empty"｜"base"（打了原形）｜"opt"（打了別的選項）｜"near"（只差一個字母＝拼字錯）｜"wrong"
//   near 不算對。
// 存檔：不存任何東西（作答紀錄照原題號走 recordAnswer）。
(function (root) {
  "use strict";
  const BLANK = "___";
  // ───── 不規則字表
  // 動詞：原形: [過去式, 過去分詞]（第三人稱、-ing 照規則另外產生；特別的寫在 V3S／VING）
  const IRR = {
    be: [["was", "were"], ["been"]], have: [["had"], ["had"]], do: [["did"], ["done"]], go: [["went"], ["gone"]],
    make: [["made"], ["made"]], take: [["took"], ["taken"]], get: [["got"], ["got", "gotten"]], come: [["came"], ["come"]], see: [["saw"], ["seen"]],
    eat: [["ate"], ["eaten"]], write: [["wrote"], ["written"]], give: [["gave"], ["given"]], buy: [["bought"], ["bought"]], bring: [["brought"], ["brought"]],
    think: [["thought"], ["thought"]], teach: [["taught"], ["taught"]], catch: [["caught"], ["caught"]], fight: [["fought"], ["fought"]], find: [["found"], ["found"]],
    leave: [["left"], ["left"]], lose: [["lost"], ["lost"]], keep: [["kept"], ["kept"]], sleep: [["slept"], ["slept"]], feel: [["felt"], ["felt"]], meet: [["met"], ["met"]],
    sit: [["sat"], ["sat"]], stand: [["stood"], ["stood"]], understand: [["understood"], ["understood"]], tell: [["told"], ["told"]], say: [["said"], ["said"]],
    pay: [["paid"], ["paid"]], run: [["ran"], ["run"]], swim: [["swam"], ["swum"]], sing: [["sang"], ["sung"]], drink: [["drank"], ["drunk"]], begin: [["began"], ["begun"]],
    ring: [["rang"], ["rung"]], know: [["knew"], ["known"]], grow: [["grew"], ["grown"]], throw: [["threw"], ["thrown"]], fly: [["flew"], ["flown"]], draw: [["drew"], ["drawn"]],
    speak: [["spoke"], ["spoken"]], break: [["broke"], ["broken"]], choose: [["chose"], ["chosen"]], forget: [["forgot"], ["forgotten"]], steal: [["stole"], ["stolen"]],
    wake: [["woke"], ["woken"]], drive: [["drove"], ["driven"]], ride: [["rode"], ["ridden"]], rise: [["rose"], ["risen"]], fall: [["fell"], ["fallen"]], hide: [["hid"], ["hidden"]],
    bite: [["bit"], ["bitten"]], wear: [["wore"], ["worn"]], tear: [["tore"], ["torn"]], become: [["became"], ["become"]], read: [["read"], ["read"]],
    put: [["put"], ["put"]], cut: [["cut"], ["cut"]], hit: [["hit"], ["hit"]], let: [["let"], ["let"]], set: [["set"], ["set"]], shut: [["shut"], ["shut"]], hurt: [["hurt"], ["hurt"]],
    cost: [["cost"], ["cost"]], quit: [["quit"], ["quit"]], send: [["sent"], ["sent"]], spend: [["spent"], ["spent"]], build: [["built"], ["built"]], lend: [["lent"], ["lent"]],
    hear: [["heard"], ["heard"]], hold: [["held"], ["held"]], sell: [["sold"], ["sold"]], win: [["won"], ["won"]], shoot: [["shot"], ["shot"]], feed: [["fed"], ["fed"]],
    lead: [["led"], ["led"]], mean: [["meant"], ["meant"]], show: [["showed"], ["shown", "showed"]], blow: [["blew"], ["blown"]], hang: [["hung"], ["hung"]], dig: [["dug"], ["dug"]],
    stick: [["stuck"], ["stuck"]], sweep: [["swept"], ["swept"]], spread: [["spread"], ["spread"]], beat: [["beat"], ["beaten"]], bend: [["bent"], ["bent"]], deal: [["dealt"], ["dealt"]],
    freeze: [["froze"], ["frozen"]], shake: [["shook"], ["shaken"]], forgive: [["forgave"], ["forgiven"]], lay: [["laid"], ["laid"]], lie: [["lay", "lied"], ["lain", "lied"]],
    learn: [["learned", "learnt"], ["learned", "learnt"]], dream: [["dreamed", "dreamt"], ["dreamed", "dreamt"]], burn: [["burned", "burnt"], ["burned", "burnt"]],
    smell: [["smelled", "smelt"], ["smelled", "smelt"]], spell: [["spelled", "spelt"], ["spelled", "spelt"]], light: [["lit", "lighted"], ["lit", "lighted"]]
  };
  const V3S = { be: ["is", "am", "are"], have: ["has"], do: ["does"], go: ["goes"] };   // be 的 am／are 也放這裡（現在式，要現在的線索）
  // 形容詞／副詞比較：原形: [比較級, 最高級]
  const ADJ = { good: [["better"], ["best"]], well: [["better"], ["best"]], bad: [["worse"], ["worst"]], ill: [["worse"], ["worst"]], many: [["more"], ["most"]], much: [["more"], ["most"]],
    little: [["less"], ["least"]], far: [["farther", "further"], ["farthest", "furthest"]] };
  const NOUN = { child: "children", man: "men", woman: "women", foot: "feet", tooth: "teeth", mouse: "mice", goose: "geese", person: "people", leaf: "leaves", knife: "knives",
    wife: "wives", life: "lives", half: "halves", wolf: "wolves", shelf: "shelves", thief: "thieves", potato: "potatoes", tomato: "tomatoes", hero: "heroes" };
  const PRON = { i: ["me", "my", "mine", "myself"], you: ["your", "yours", "yourself", "yourselves"], he: ["him", "his", "himself"], she: ["her", "hers", "herself"],
    it: ["its", "itself"], we: ["us", "our", "ours", "ourselves"], they: ["them", "their", "theirs", "themselves"] };
  // 兩種拼法都對（美式／英式、兩種過去分詞）：寫在一組裡的任何一個都接受
  const SAME = [["learned", "learnt"], ["dreamed", "dreamt"], ["burned", "burnt"], ["smelled", "smelt"], ["spelled", "spelt"], ["lit", "lighted"],
    ["farther", "further"], ["farthest", "furthest"], ["traveled", "travelled"], ["traveling", "travelling"], ["canceled", "cancelled"], ["canceling", "cancelling"],
    ["traveler", "traveller"], ["modeling", "modelling"], ["labeled", "labelled"], ["fueled", "fuelled"], ["yourself", "yourselves"]];
  const SAME_PP = [["got", "gotten"], ["showed", "shown"]];   // 只有過去分詞（have／be 後面）兩種都對；過去式只能 got／showed

  const V = "aeiou";
  const isV = c => V.includes(c);
  const lc = s => String(s == null ? "" : s).toLowerCase();
  const isWord = s => /^[A-Za-z]+$/.test(String(s || ""));
  // 短 CVC 結尾可以重複字尾子音（stop→stopped、big→bigger）；w／x／y 不重複
  const cvc = b => b.length >= 2 && b.length <= 6 && !isV(b[b.length - 1]) && !"wxy".includes(b[b.length - 1]) && isV(b[b.length - 2]) && (b.length === 2 || !isV(b[b.length - 3]));
  function add(m, f, tag) { if (!f) return; (m[f] || (m[f] = [])).includes(tag) || m[f].push(tag); }
  // 一個原形的所有變化：{ 字: [標籤] }。標籤：3s 第三人稱（現在式）、past、pp、ing、cmp、sup、pl、pron、ly
  function forms(base) {
    const b = lc(base), m = {}, L = b[b.length - 1], y2 = b.length > 1 && L === "y" && !isV(b[b.length - 2]);
    if (!isWord(b)) return m;
    // 動詞
    const irr = IRR[b];
    if (V3S[b]) V3S[b].forEach(f => add(m, f, "3s"));
    else add(m, /(s|sh|ch|x|z|o)$/.test(b) ? b + "es" : y2 ? b.slice(0, -1) + "ies" : b + "s", "3s");
    if (irr) { irr[0].forEach(f => add(m, f, "past")); irr[1].forEach(f => add(m, f, "pp")); }
    else {
      const ed = L === "e" ? b + "d" : y2 ? b.slice(0, -1) + "ied" : b + "ed";
      add(m, ed, "past"); add(m, ed, "pp");
      if (cvc(b)) { add(m, b + L + "ed", "past"); add(m, b + L + "ed", "pp"); }
    }
    const ing = b === "be" ? "being" : /ie$/.test(b) ? b.slice(0, -2) + "ying" : (L === "e" && !/(ee|ye|oe)$/.test(b) ? b.slice(0, -1) + "ing" : b + "ing");
    add(m, ing, "ing"); if (cvc(b)) add(m, b + L + "ing", "ing");
    // 形容詞
    if (ADJ[b]) { ADJ[b][0].forEach(f => add(m, f, "cmp")); ADJ[b][1].forEach(f => add(m, f, "sup")); }
    else {
      const st = L === "e" ? b : y2 ? b.slice(0, -1) + "i" : b;
      add(m, st + (L === "e" ? "r" : "er"), "cmp"); add(m, st + (L === "e" ? "st" : "est"), "sup");
      if (cvc(b)) { add(m, b + L + "er", "cmp"); add(m, b + L + "est", "sup"); }
      add(m, y2 ? b.slice(0, -1) + "ily" : /le$/.test(b) ? b.slice(0, -1) + "y" : b + "ly", "ly");
    }
    // 名詞
    if (NOUN[b]) add(m, NOUN[b], "pl");
    else add(m, /(s|sh|ch|x|z)$/.test(b) ? b + "es" : y2 ? b.slice(0, -1) + "ies" : b + "s", "pl");
    if (PRON[b]) PRON[b].forEach(f => add(m, f, "pron"));
    delete m[b];
    return m;
  }

  // ───── 句子線索
  // 「every／last」要接時間才算（every student、the last one 不是時間線索）；中文「每」也一樣（每個學生不算）
  const WHEN = "(day|morning|afternoon|evening|night|week|weekend|month|year|summer|winter|spring|fall|autumn|time|sunday|monday|tuesday|wednesday|thursday|friday|saturday)";
  const PRES_EN = new RegExp("\\b(every(\\s+other)?\\s+" + WHEN + "s?|usually|always|often|sometimes|never|seldom|rarely|now|these days|at the moment|nowadays|a day|a week)\\b|^(look|listen)\\b", "i");
  const PRES_ZH = /每(天|日|週|周|星期|禮拜|個(週末|星期|月|早上|晚上|禮拜)|年|晚|次|早)|常常|經常|總是|通常|有時|從不|現在|平常|一向|向來|目前/;
  const PAST_EN = new RegExp("\\b(yesterday|(all\\s+)?last\\s+" + WHEN + "|ago|born|just now|the other day|this morning|when (i|he|she|we|they|you) (was|were)|in 1\\d{3}|in 20[01]\\d)\\b", "i");
  const PAST_ZH = /昨|上週|上星期|上個|上次|去年|前天|以前|從前|小時候|剛剛|剛才|那時|當時|年前|天前|週前|\d{4}\s*年|生於|出生/;
  const HAVE = /^(have|has|had|having|'ve|'s|'d)$/i;
  const BE = /^(am|is|are|was|were|be|been|being|'m|'re)$/i;
  const ADV = /^(already|just|never|ever|not|n't|also|recently|always|yet)$/i;
  const LIKE = /^(like|likes|liked|love|loves|loved|start|starts|started|begin|begins|began|hate|hates|hated|prefer|prefers|preferred|continue|continues|continued)$/i;
  // 空格前一個實字（跳過 already／just／never 這類副詞；I've 這種縮寫拆開）
  function prevWord(q) {
    const s = String(q.q), i = s.indexOf(BLANK); if (i < 0) return "";
    const ws = s.slice(0, i).replace(/[’]/g, "'").replace(/([A-Za-z])('ve|'s|'d|'m|'re|n't)\b/g, "$1 $2").trim().split(/\s+/).filter(Boolean);
    for (let k = ws.length - 1; k >= 0; k--) { const w = ws[k].replace(/[^A-Za-z']/g, ""); if (!w) continue; if (ADV.test(w)) continue; return w; }
    return "";
  }
  const has = (re, q) => re.test(String(q.q || "")) || false;
  const zhHas = (re, q) => re.test(String(q.zh || ""));
  const presCue = q => has(PRES_EN, q) || zhHas(PRES_ZH, q);
  const pastCue = q => has(PAST_EN, q) || zhHas(PAST_ZH, q);
  const passCue = q => /\bby\b/i.test(String(q.q)) || /被/.test(String(q.zh || ""));

  // 這個時態／形式在這一句只有一種正確答案嗎（不然算「兩個正解」，排除）
  function ctxOk(q, tags, ans) {
    const pw = prevWord(q);
    if (tags.includes("pron") || tags.includes("pl") || tags.includes("ly")) return "";
    if (tags.includes("cmp")) return /\bthan\b/i.test(q.q) || /\bof the two\b/i.test(q.q) ? "" : "比較級沒有 than";
    if (tags.includes("sup")) return /\bthe ___/i.test(q.q) && !/\bof the two\b/i.test(q.q) ? "" : "最高級前面沒有 the";
    if (tags.includes("ing")) return LIKE.test(pw) ? "like／start 後面 to＋原形也對" : "";
    if (tags.includes("pp") && HAVE.test(pw)) return "";   // 完成式：have／has／had＋過去分詞
    if (tags.includes("pp") && BE.test(pw)) return passCue(q) ? "" : "被動沒有 by／被";
    if (tags.includes("past")) return pastCue(q) && !HAVE.test(pw) && !BE.test(pw) ? "" : "過去式沒有過去的線索";
    if (tags.includes("pp")) return "過去分詞前面不是 have／be";
    if (tags.includes("3s")) { if (lc(ans) === "is" && /^there$/i.test(pw)) return presCue(q) ? "" : "沒有現在的線索"; return presCue(q) && !pastCue(q) ? "" : "沒有現在的線索"; }
    return "不知道是哪一種變化";
  }

  // 找原形：選項裡同一字族、沒變化的那個（正解是它的變化）
  function baseOf(q) {
    if (!q || !Array.isArray(q.o) || !q.o.length) return null;
    const ans = lc(q.o[0]), c = [];
    for (let k = 1; k < q.o.length; k++) {
      const b = q.o[k]; if (!isWord(b) || lc(b) === ans) continue;
      const tags = forms(b)[ans]; if (tags && tags.length) c.push({ base: b, tags });
    }
    if (c.length !== 1) return null;   // 兩個以上候選（看不出哪個是原形）也排除
    const B = c[0], F = forms(B.base), all = {};
    for (const o of q.o) for (const t of (F[lc(o)] || [])) all[t] = 1;
    // 同一個字可能是好幾種變化（needs＝動詞第三人稱，也可能是名詞複數）：看其他選項是哪一類字
    const VT = ["3s", "past", "pp", "ing"], AT = ["cmp", "sup", "ly"];
    let tags = B.tags.slice();
    if (PRON[lc(B.base)]) tags = tags.filter(t => t === "pron");
    else if (all.past || all.pp || all.ing) tags = tags.filter(t => VT.includes(t));
    else if (all.cmp || all.sup) tags = tags.filter(t => AT.includes(t));
    else if (tags.includes("pl") && DET.test(prevWord(q))) tags = ["pl"];
    else if (tags.length > 1) return null;   // 看不出是哪一類字（例：book／books 可能是名詞也可能是動詞）
    return tags.length ? { base: B.base, tags } : null;
  }
  const DET = /^(two|three|four|five|six|seven|eight|nine|ten|many|some|these|those|few|several|both|all|of|any|lots|more|most)$/i;
  // 不能轉的原因（"" ＝可以轉）
  function why(q) {
    if (!q || typeof q.q !== "string" || !Array.isArray(q.o) || q.o.length < 2) return "不是題目";
    if (q.k && q.k !== "fill") return "不是挖空題";
    if (q.q.split(BLANK).length !== 2) return "不是一個空格";
    if (q.t === "p" || q.gp === "G14") return "片語題";
    const a = String(q.o[0]);
    if (a.includes("｜")) return "雙空格";
    if (/['’]/.test(a)) return "縮寫";
    if (!isWord(a)) return "正解不是單一英文字";
    const b = baseOf(q);
    if (!b) return "選項裡沒有原形";
    return ctxOk(q, b.tags, a);
  }
  // 可轉成打字題：{ base（括號提示，照選項原樣）, ans（正解）, tags, accept（小寫，都算對） }；不能轉回 null
  const cache = new WeakMap();
  function conv(q) {
    if (q && typeof q === "object" && cache.has(q)) return cache.get(q);
    let r = null;
    if (!why(q)) {
      const b = baseOf(q), a = String(q.o[0]), al = lc(a), acc = [al];
      const pw = prevWord(q), ppCtx = HAVE.test(pw) || BE.test(pw);
      for (const g of SAME.concat(ppCtx ? SAME_PP : [])) if (g.includes(al)) g.forEach(x => { if (!acc.includes(x)) acc.push(x); });
      // 接受的寫法不可以剛好是別的選項（那個選項本來就被判錯）
      const opts = q.o.slice(1).map(lc);
      r = { base: b.base, ans: a, tags: b.tags.slice(), accept: acc.filter((x, i) => i === 0 || !opts.includes(x)) };
    }
    if (q && typeof q === "object") cache.set(q, r);
    return r;
  }
  const ok = q => !!conv(q);

  // ───── 判分
  function norm(s) {
    return String(s == null ? "" : s).replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim().replace(/^["'(\[]+|[.,!?;:"')\]]+$/g, "").trim().toLowerCase();
  }
  // 只差一個字母（多一個、少一個、換一個、相鄰兩個對調）
  function near1(a, b) {
    a = String(a); b = String(b); if (a === b) return false;
    const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
    if (la === lb) {
      const d = []; for (let i = 0; i < la; i++) if (a[i] !== b[i]) d.push(i);
      if (d.length === 1) return true;
      return d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]];
    }
    const [s, l] = la < lb ? [a, b] : [b, a];
    let i = 0, j = 0, miss = 0;
    while (i < s.length && j < l.length) { if (s[i] === l[j]) { i++; j++; } else { if (++miss > 1) return false; j++; } }
    return true;
  }
  function judge(c, typed) {
    const t = norm(typed);
    if (!c) return { ok: false, kind: "wrong", t };
    if (!t) return { ok: false, empty: true, kind: "empty", t };
    if (c.accept.includes(t)) return { ok: true, kind: "ok", t };
    if (t === lc(c.base)) return { ok: false, kind: "base", t };
    if (near1(t, lc(c.ans)) && !(c.forms && c.forms[t])) return { ok: false, kind: "near", t, opt: !!(c.opts && c.opts.includes(t)) };   // 只差一個字母＝拼字錯（選項裡故意拼錯的 gos 也算這種）
    if (c.opts && c.opts.includes(t)) return { ok: false, kind: "opt", t };
    if (c.forms && c.forms[t]) return { ok: false, kind: "form", t };
    return { ok: false, kind: "wrong", t };
  }
  // 判分要用的完整資料（題目本身的其他選項、原形的所有變化）
  function full(q) {
    const c = conv(q); if (!c) return null;
    // 同一類字的變化才算「另一種形式」（go 當動詞時 gos 不算，是拼錯）
    const GR = [["3s", "past", "pp", "ing"], ["cmp", "sup", "ly"], ["pl"], ["pron"]], g = GR.find(x => c.tags.some(t => x.includes(t))) || [], F = forms(c.base), fm = {};
    for (const k of Object.keys(F)) if (F[k].some(t => g.includes(t))) fm[k] = F[k];
    return Object.assign({}, c, { opts: q.o.slice(1).map(x => norm(x)).filter(x => x && !c.accept.includes(x)), forms: fm });
  }
  // 題幹的空格後面接括號提示（畫面用純文字；畫面端自己跳脫）
  const hintStem = (q, c) => { c = c || conv(q); return c ? String(q.q).replace(BLANK, BLANK + " (" + c.base + ")") : String(q.q || ""); };
  // 第二次機會的提示：開頭字母（正解只有 1～2 個字母時不給，免得等於送答案）
  const firstLetter = c => c && c.ans.length >= 3 ? c.ans.charAt(0).toLowerCase() : "";

  const LOGIC = { ver: 1, forms, baseOf, why, conv, ok, full, judge, norm, near1, hintStem, firstLetter, prevWord, presCue, pastCue };
  root.TGTYPEIN = LOGIC;
  if (root.TG) root.TG.typein = LOGIC;
  if (typeof module === "object" && module.exports) module.exports = LOGIC;
})(typeof window !== "undefined" ? window : globalThis);
