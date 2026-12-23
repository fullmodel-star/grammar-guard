// 外掛：loot（引擎端純邏輯，node 可載入）— 寶箱與收藏品（2026-12-02 老闆：夥伴、武器、龍騎士更帥，道具更豐富、有驚喜）
// 畫面在 mods/loot.ui.js；美術在 art/cosm-art.js（寵物、光環、攻擊光效）、art/gear-art.js（寶箱、寶箱怪、稀有度外框）；測試 test/loot.test.js。
//
// 原則（老闆裁示「答得好不懲罰」＋「複習就該給獎勵」）：
//   ① 收藏品只有外觀，不給戰力 → 不動任何關卡平衡（regression 不受影響）。
//   ② 寶箱一律從「學習」來：答對題目累積、過關、三星、徽章、抓到寶箱怪（點一下就抓到）。不賣、不抽卡、不花錢。
//   ③ 開箱一定開到「還沒有的」東西（不重複）；全部收齊後只記「多開的寶箱」數（12-02 GPT 審查：改給碎片會讓刷寶箱怪變成刷戰力，違反①）。
// 存檔：S.mods.loot = { chests:[{k,why,at}], own:{類別:id → 1}, eq:{pet,aura,trail,title}, qn, rn, review, opened, extra, imps, impDay, impN, seen:{}, titles:{id:日期}, got:{來源key:1} }
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  const L = TG.LOOT = {};
  L.RARITY = [
    { name: "普通", c: "#c8d2e0" },
    { name: "稀有", c: "#5ab4ff" },
    { name: "史詩", c: "#d9a6ff" },   // 12-06 UIUX：原 #c07aff 在深藍底上太暗，調亮
    { name: "傳說", c: "#ffd25a" }
  ];
  // 收藏品 42 件（第一批 26＋12-02 第二批 16）：cat＝pet（寵物跟班）／aura（腳下光環）／trail（攻擊光效）。id 要和 art/cosm-art.js 的 ART.PETS／AURAS／TRAILS 一致
  L.ITEMS = [
    { id: "bookbat",    cat: "pet", r: 0, name: "書本蝙蝠",   desc: "一本會飛的書，翅膀就是書頁。" },
    { id: "pencilhog",  cat: "pet", r: 0, name: "鉛筆刺蝟",   desc: "背上的刺是彩色鉛筆。" },
    { id: "abcchick",   cat: "pet", r: 0, name: "字母小雞",   desc: "胸口有個 A，最愛 ABC。" },
    { id: "cloudsheep", cat: "pet", r: 1, name: "雲朵綿羊",   desc: "用雲做的綿羊，軟綿綿飄著走。" },
    { id: "starjelly",  cat: "pet", r: 1, name: "星星水母",   desc: "會發光的小水母，晚上最漂亮。" },
    { id: "lanternfox", cat: "pet", r: 1, name: "燈籠狐",     desc: "尾巴上掛著一盞小燈籠。" },
    { id: "icepenguin", cat: "pet", r: 2, name: "冰晶企鵝",   desc: "戴著冰晶小皇冠的企鵝。" },
    { id: "thunderowl", cat: "pet", r: 2, name: "雷光貓頭鷹", desc: "羽毛有閃電紋，偶爾冒電花。" },
    { id: "babydragon", cat: "pet", r: 3, name: "幼龍寶寶",   desc: "小小火龍，偶爾吐一口小火。" },
    { id: "skywhale",   cat: "pet", r: 3, name: "星空小鯨",   desc: "夜空色的小鯨魚，會噴星星。" },
    // 12-02 第二批（GPT 繪製 art/cosm-art2.js）
    { id: "inkslime",     cat: "pet", r: 0, name: "墨水史萊姆", desc: "一滴藍墨水變的，走過會留下小墨點。" },
    { id: "notesnail",    cat: "pet", r: 0, name: "便利貼蝸牛", desc: "殼是一疊黃色便利貼。" },
    { id: "erasermouse",  cat: "pet", r: 1, name: "橡皮擦小鼠", desc: "身體像一塊粉紅橡皮擦。" },
    { id: "clockcat",     cat: "pet", r: 1, name: "時鐘貓",     desc: "圓臉是小時鐘，尾巴像指針。" },
    { id: "bubblefish",   cat: "pet", r: 1, name: "泡泡魚",     desc: "在空中游泳，會吐泡泡。" },
    { id: "rocketpup",    cat: "pet", r: 2, name: "火箭小狗",   desc: "背著火箭背包，偶爾噴火飛一下。" },
    { id: "crystaldeer",  cat: "pet", r: 2, name: "水晶小鹿",   desc: "鹿角是會發光的水晶。" },
    { id: "phoenixchick", cat: "pet", r: 3, name: "鳳凰雛鳥",   desc: "火焰羽毛的小雛鳥，會飄出火羽。" },
    { id: "leaf",    cat: "aura", r: 0, name: "落葉環", desc: "腳下飄著綠葉。" },
    { id: "frost",   cat: "aura", r: 1, name: "霜雪環", desc: "腳下結出一圈雪花。" },
    { id: "ember",   cat: "aura", r: 1, name: "火花環", desc: "腳下冒出小火星。" },
    { id: "sakura",  cat: "aura", r: 1, name: "櫻花環", desc: "腳下飄著櫻花瓣。" },
    { id: "thunder", cat: "aura", r: 2, name: "雷電環", desc: "腳下劈啪作響的電光。" },
    { id: "rainbow", cat: "aura", r: 2, name: "彩虹環", desc: "腳下一圈彩虹在轉。" },
    { id: "goldsun", cat: "aura", r: 3, name: "金陽環", desc: "腳下像太陽一樣閃耀。" },
    { id: "galaxy",  cat: "aura", r: 3, name: "銀河環", desc: "腳下轉著一整條銀河。" },
    { id: "music",   cat: "aura", r: 1, name: "音符環", desc: "腳下跳著小音符。" },
    { id: "clover",  cat: "aura", r: 1, name: "幸運草環", desc: "腳下長出幸運草。" },
    { id: "magma",   cat: "aura", r: 2, name: "熔岩環", desc: "腳下冒著熱熱的岩漿泡泡。" },
    { id: "aurora",  cat: "aura", r: 3, name: "極光環", desc: "腳下飄著彩色極光。" },
    { id: "flame",    cat: "trail", r: 1, name: "烈焰光效", desc: "攻擊時噴出火焰。" },
    { id: "frost",    cat: "trail", r: 1, name: "寒冰光效", desc: "攻擊時飛出冰晶。" },
    { id: "petal",    cat: "trail", r: 1, name: "花瓣光效", desc: "攻擊時灑出花瓣。" },
    { id: "spark",    cat: "trail", r: 2, name: "雷電光效", desc: "攻擊時打出閃電。" },
    { id: "shadow",   cat: "trail", r: 2, name: "暗影光效", desc: "攻擊時留下紫色殘影。" },
    { id: "rainbow",  cat: "trail", r: 2, name: "彩虹光效", desc: "攻擊時畫出一道彩虹。" },
    { id: "gold",     cat: "trail", r: 3, name: "金光光效", desc: "攻擊時金光四射。" },
    { id: "stardust", cat: "trail", r: 3, name: "星塵光效", desc: "攻擊時灑落滿天星塵。" },
    { id: "bubble",     cat: "trail", r: 1, name: "泡泡光效", desc: "攻擊時噴出一串泡泡。" },
    { id: "note",       cat: "trail", r: 1, name: "音符光效", desc: "攻擊時飛出音符。" },
    { id: "comet",      cat: "trail", r: 2, name: "彗星光效", desc: "攻擊時劃過一顆彗星。" },
    { id: "dragonfire", cat: "trail", r: 3, name: "龍焰光效", desc: "攻擊時噴出龍的火焰。" }
  ];
  L.CATS = [
    { id: "pet", name: "寵物跟班", hint: "跟在主角身邊" },
    { id: "aura", name: "腳下光環", hint: "主角腳下的光" },
    { id: "trail", name: "攻擊光效", hint: "主角出手時的特效" },
    { id: "title", name: "稱號", hint: "完成成就就拿到" }
  ];
  // 收藏品的唯一鍵（光環和光效有同名 id，例如 frost／rainbow）
  L.key = it => it.cat + ":" + it.id;
  L.byKey = {}; for (const it of L.ITEMS) L.byKey[L.key(it)] = it;

  // 寶箱：w＝開到 普通／稀有／史詩／傳說 的權重；那一級全收齊了就往旁邊找（先往上、再往下）
  L.CHESTS = {
    wood:   { name: "木寶箱",   w: [70, 26, 4, 0] },
    silver: { name: "銀寶箱",   w: [10, 55, 30, 5] },
    gold:   { name: "金寶箱",   w: [0, 15, 55, 30] },
    star:   { name: "星光寶箱", w: [0, 0, 30, 70] }
  };
  L.CHEST_ORDER = ["star", "gold", "silver", "wood"];
  // 寶箱從哪裡來（畫面端 loot.ui.js 依這張表發）
  L.SRC = {
    answers: { n: 30, chest: "wood",   text: "答對 30 題" },          // 第一次就答對（第二次機會不算）累積
    review:  { n: 10, chest: "wood",   text: "錯題本練對 10 題" },     // 複習就該給獎勵：錯題本一題一題練，答對累積
    clear:   { chest: "wood",   text: "第一次過關" },
    three:   { chest: "silver", text: "第一次三星" },
    boss:    { chest: "gold",   text: "第一次打倒區域魔王" },
    heroic:  { chest: "star",   text: "英雄挑戰三星" },
    badge2:  { chest: "silver", text: "拿到銀牌徽章" },
    badge3:  { chest: "gold",   text: "拿到金牌徽章" },
    imp:     { chest: "silver", text: "抓到金色寶箱怪" }
  };
  L.CHEST_MAX = 99;   // 背包上限（存檔壞掉時夾住）
  L.IMP = { chance: 0.35, minWave: 2, life: 9, perStage: 1 };   // 寶箱怪：每關最多 1 隻、約三分之一的關卡會出現、在地圖上跑 9 秒左右

  // 稱號（成就）：need(st)，st＝L.stats(...) 算出來的摘要
  L.TITLES = [
    { id: "rookie",   name: "新手守衛",   desc: "第一次過關",             need: st => st.cleared >= 1 },
    { id: "starhunt", name: "星星獵人",   desc: "累積 30 顆星",           need: st => st.stars >= 30 },
    { id: "three10",  name: "三星大師",   desc: "10 關拿到三星",          need: st => st.three >= 10 },
    { id: "badge10",  name: "徽章收藏家", desc: "拿到 10 種文法徽章",     need: st => st.badges >= 10 },
    { id: "gold5",    name: "金牌學霸",   desc: "5 種文法升到金牌",       need: st => st.goldBadges >= 5, gold: true },   // 金牌徽章開放才顯示
    { id: "review50", name: "錯題剋星",   desc: "錯題本累積練對 50 題",   need: st => st.review >= 50 },
    { id: "pets5",    name: "寵物好朋友", desc: "收集 5 隻寵物",          need: st => st.pets >= 5 },
    { id: "chest20",  name: "寶箱達人",   desc: "開過 20 個寶箱",         need: st => st.opened >= 20 },
    { id: "imp5",     name: "寶箱怪剋星", desc: "抓到 5 隻金色寶箱怪",     need: st => st.imps >= 5 },
    { id: "dragon",   name: "龍之友",     desc: "龍騎士加入隊伍",         need: st => st.cleared >= ((TG.COMP && TG.COMP.unlock && TG.COMP.unlock.dragon) || 12) },
    { id: "legend",   name: "傳說收藏家", desc: "寵物、光環、光效全部收齊", need: st => st.own >= L.ITEMS.length },
    { id: "col500",   name: "題庫探險家", desc: "做過 500 題不同的題目",   need: st => st.seen >= 500 },
    { id: "col1500",  name: "題庫大師",   desc: "做過 1,500 題不同的題目", need: st => st.seen >= 1500 },
    { id: "colall",   name: "全題制霸",   desc: "整個題庫都做過一遍",     need: st => st.qTotal > 0 && st.seen >= st.qTotal },
    { id: "allclear", name: "文法守護神", desc: "22 關全部過關",          need: st => st.cleared >= ((TG.contStages && TG.contStages(0).length) || (TG.STAGES && TG.STAGES.length) || 22) }   // 三大陸：第一大陸 22 關
  ];

  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const own = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
  L.isChest = k => own(L.CHESTS, k);
  L.has = (d, k) => own(L.byKey, k) && d.own[k] === 1;   // 收藏品「擁有」只認值為 1（壞存檔的 false／字串不算）
  // 存檔預設值與防呆
  L.data = function (d) {
    d = isObj(d) ? d : {};
    if (!Array.isArray(d.chests)) d.chests = [];
    d.chests = d.chests.filter(c => c && L.isChest(c.k)).slice(0, L.CHEST_MAX);
    for (const k of ["own", "eq", "seen", "titles", "got"]) if (!isObj(d[k])) d[k] = {};
    for (const k of Object.keys(d.own)) if (!own(L.byKey, k) || d.own[k] !== 1) delete d.own[k];
    for (const k of Object.keys(d.titles)) if (!L.TITLES.some(t => t.id === k)) delete d.titles[k];
    for (const c of ["pet", "aura", "trail"]) { const v = d.eq[c]; if (v != null && !L.has(d, c + ":" + v)) d.eq[c] = null; }
    if (d.eq.title != null && !d.titles[d.eq.title]) d.eq.title = null;
    for (const k of ["qn", "rn", "opened", "imps", "review", "extra", "impN"]) { const v = Math.floor(+d[k]); d[k] = v >= 0 && v < 1e7 ? v : 0; }
    return d;
  };
  // 發寶箱；key 給了就只發一次（例如 "clear:5"＝第 6 關第一次過關）。回傳新寶箱或 null
  L.grant = function (d, k, why, key, now) {
    if (!L.isChest(k)) return null;
    if (key && d.got[key]) return null;
    if (d.chests.length >= L.CHEST_MAX) return null;   // 背包滿：不記「已領」，之後騰出空間再達成同條件還拿得到
    if (!L.missing(d).length) return null;   // 12-08 第四輪評測（樂趣）：收藏全部收齊後不再發空寶箱（原本照發、打開是空的）；不記「已領」，之後加新收藏還拿得到
    if (key) d.got[key] = 1;
    const c = { k, why: why || "", at: now === undefined ? Date.now() : now };
    d.chests.push(c); return c;
  };
  // 答對累積：每 n 題給 1 個寶箱；回傳這次發了幾個
  L.tick = function (d, src, n) {
    const S = L.SRC[src]; if (!S || !S.n) return 0;
    const f = src === "review" ? "rn" : "qn";
    d[f] += n == null ? 1 : n; if (src === "review") d.review += n == null ? 1 : n;
    let got = 0; while (d[f] >= S.n && L.grant(d, S.chest, S.text)) { d[f] -= S.n; got++; }   // 背包滿時進度留著不扣
    if (d[f] > S.n * 3) d[f] = S.n * 3;
    return got;
  };
  L.missing = (d, r) => L.ITEMS.filter(it => !L.has(d, L.key(it)) && (r == null || it.r === r));
  // 開箱：rng() 回 0~1。回傳 { chest, item } 或 { chest, shards }（全部收齊）
  L.open = function (d, idx, rng) {
    rng = rng || Math.random;
    const i = idx == null ? 0 : idx | 0, c = d.chests[i]; if (!c || !L.isChest(c.k)) return null;
    const C = L.CHESTS[c.k];
    d.chests.splice(i, 1); d.opened++;
    if (!L.missing(d).length) { d.extra++; return { chest: c, extra: d.extra }; }
    const tot = C.w.reduce((a, b) => a + b, 0);
    let x = rng() * tot, r = 0; for (; r < 3; r++) { x -= C.w[r]; if (x < 0) break; }
    // 那一級收齊了 → 先往上找、再往下找（保證開到沒有的）
    const order = [r]; for (let k = 1; k < 4; k++) { if (r + k <= 3) order.push(r + k); if (r - k >= 0) order.push(r - k); }
    let pool = []; for (const rr of order) { pool = L.missing(d, rr); if (pool.length) break; }
    const it = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    d.own[L.key(it)] = 1;
    if (d.eq[it.cat] == null) d.eq[it.cat] = it.id;   // 那一類還沒裝 → 直接裝上（立刻看得到）
    return { chest: c, item: it };
  };
  L.equip = function (d, cat, id) {
    if (cat === "title") { if (id != null && !d.titles[id]) return false; d.eq.title = id; return true; }
    if (id != null && !L.has(d, cat + ":" + id)) return false;
    d.eq[cat] = id; return true;
  };
  // 成就摘要：S＝整個存檔（index.html 的 S）
  L.stats = function (S, d) {
    const prog = (S && S.prog && typeof S.prog === "object") ? S.prog : {}, g = (S && S.mods && S.mods.gear) || {}, bt = g.btier || {};
    let cleared = 0, stars = 0, three = 0;
    for (const p of Object.values(prog)) { const v = p && Math.floor(+p.stars); if (v >= 1 && v <= 3) { cleared++; stars += v; if (v >= 3) three++; } }
    const tiers = Object.values(bt).map(v => Math.floor(+v) || 0);
    const col = TG.COLLECT && S ? TG.COLLECT.all(S) : { n: 0, total: 0 };   // 12-22 題庫收集（mods/collect.js）
    return { cleared, stars, three, seen: col.n, qTotal: col.total, badges: tiers.filter(v => v >= 1).length, goldBadges: tiers.filter(v => v >= 3).length,
      review: d.review, pets: L.ITEMS.filter(it => it.cat === "pet" && L.has(d, L.key(it))).length,
      opened: d.opened, imps: d.imps, own: L.ITEMS.filter(it => L.has(d, L.key(it))).length };
  };
  // 檢查新稱號；回傳這次新拿到的稱號陣列
  L.checkTitles = function (S, d, now) {
    const st = L.stats(S, d), out = [];
    for (const t of L.TITLES) if (!d.titles[t.id] && t.need(st)) { d.titles[t.id] = TG.gearDay ? TG.gearDay(now) : 1; out.push(t); }
    if (out.length && d.eq.title == null) d.eq.title = out[out.length - 1].id;
    return out;
  };
  // 12-08 第三輪評測（Gemini）：金牌徽章沒開放時，「金牌學霸」拿不到 → 不列出、不算進總數（已拿到的照樣顯示）
  L.goldOn = () => !!(TG.KNIGHT && TG.KNIGHT.GOLD_ON);
  L.shownTitles = d => L.TITLES.filter(t => !t.gold || L.goldOn() || (d && d.titles && d.titles[t.id]));
  L.titleName = id => { const t = L.TITLES.find(x => x.id === id); return t ? t.name : ""; };
  // 寶箱怪：這一關會不會出現（用關卡＋第幾次挑戰當種子，同一次挑戰固定）、第幾波出現
  L.impPlan = function (rng, maxWave) {
    if (!(rng() < L.IMP.chance)) return null;
    const lo = Math.min(L.IMP.minWave, Math.max(1, maxWave || 1)), hi = Math.max(lo, (maxWave || lo) - 1);
    return { wave: lo + Math.floor(rng() * (hi - lo + 1)), at: 3 + rng() * 6 };   // 那一波開打後 3～9 秒
  };
})(typeof window !== "undefined" ? window : globalThis);
