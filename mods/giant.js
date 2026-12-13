// 外掛：giant（引擎端，node 可載入）— 第三大陸「五大巨獸」答題決勝戰（2026-12-08，設計見 DESIGN_三大陸_2026-12-08.md 第 3、9 節，第 9 節優先）
// 規則（12-09 第二版「魔王對決」，老闆試玩：「巨獸能力很低、我方血扣很多、一直答題、小兵又一直出」→ 整套改成一題一回合的對決）：
//   ・一題＝一回合。答對＝主角砍巨獸一刀（TG.GIANT.HIT 格）；答錯＝巨獸攻擊城門（TG.GIANT.ATK[k] 條命）。掉命一定是答錯造成的（或沒擋下的大招召出的護衛漏進城）。
//   ・巨獸血量 TG.GIANT.HP[k] 格（畫面一格＝TG.GIANT.SHOW 點，例：20 格＝1000 點）。一刀砍掉一截（5%），打光＝打倒（不再另外卡答對率）。
//   ・大招：每 TG.GIANT.SKILL_EVERY 回合（第一次在第 SKILL_FIRST 回合；剩半血以下暴怒 → 每 SKILL_RAGE 回合）巨獸發動招式（TG.GIANTS[k].skills 輪流），
//     前幾回合就預告（畫面寫「再 N 題發動○○」、地圖上巨獸蓄力）。大招回合答對＝擋下並反擊（TG.GIANT.COUNTER 格）；答錯＝吃招：
//       smash：城門 −dmg 命；summon：召出 n 隻護衛（從半路出現，塔和英雄要擋；場上最多 GUARD_MAX 隻）。
//   ・回合有上限 TG.GIANT.ROUNDS[k]（巨獸的「終極倒數」）：回合用完還沒打倒＝輸；剩下的回合就算全對也打不倒時立刻結算（不讓孩子白答）。
//     12-09 第二版微調（問過 GPT＋Gemini）：進入「接下來每題都答對才打得倒」時先推一次 giantClutch（畫面：決勝階段預警），結算才不會突然；
//     輸了畫面先停在最後一題的解說、按「看結算」才進結算（giant.ui.js）。不加「最後一搏」（會改勝率）。
//     ROUNDS 照 TG.GIANT.ACC（目標答對率）定：大約要答對 ACC 這麼多才打得倒；星星也看 ACC（門檻＋10% 兩顆、最高 90%；95% 三顆）。
//   ・護衛小怪不再一波接一波：只有大招「召喚」沒擋下才會出現（有明確原因、有上限）。
//   ・回合制：遊戲時間只在答完一題後前進 TG.GIANT.STEP 秒（固定 0.05 秒小步），其餘時間整個戰場凍結 → 想多久都一樣，不比手速。
//     做法：包住 TG.update；巨獸戰時把呼叫端給的 dt 當「現實時間」，只用答題換來的預算（s.giant.budget）以固定小步推進。
//   ・每隻巨獸負責一組文法（TG.GIANTS[k].gps）；第五隻＝35 個文法全混。出題優先：錯題本 → 沒做過的題 → 最近答對率最低的文法。
//   ・半血、剩三成時推 giantPhase 事件（台詞 phaseLines；半血同時暴怒）；畫面一直顯示血量、剩幾回合、下一招（TG.giantStatus）。
//   ・輸了：TG.giantReport 列出這場錯在哪些文法；TG.giantDrillOpts 產生「只練這幾個」的開局參數（短版練習戰，接練習模式）。
//   ・五隻全倒＝「文法大師」（存檔 S.mods.giant.beaten；證書畫面在 giant.ui.js）。
//   ・獎勵：每場依答對數給經驗（TG.GIANT_REWARD）；12-09 起不給巨獸金幣，輸了照答對數給暮影碎片（TG.GIANT_LOSE_DUSK，結算在 mods/gear.js TG.duskStage）。
// 開局：TG.newGame(stage, { giant: 0～4 }) 或關卡資料 stage.giant＝0～4；練習戰 opts.giantDrill＝{ k, gps:[...] }。
// 事件（giant＝巨獸序號 0～4）：giantIntro { giant, line, drill }、giantHit { giant, dmg, counter, left, more }（答對砍一刀；counter＝擋下大招反擊）、
//       giantGate { giant, lives, dmg }（答錯：巨獸普攻城門）、giantSkill { giant, id, kind, name, ok, dmg, n }（大招回合結果：ok＝擋下）、
//       giantWarn { giant, id, name, kind, in }（下一招預告，換招時推一次）、giantPhase { giant, i, line }、
//       giantClutch { giant, left }（第一次進入決勝階段：剩 left 題、每題都要對）、giantWin { giant, line, stars, drill }（另推 win）、giantLose { giant, why:"lives"|"maxq"|"pool" }（另推 over）。勝負在答完那一步（STEP 秒）走完後才在 TG.update 裡結算。
//   ・再挑戰加成：同一隻連輸一次，下一場多 RETRY_Q 回合（最多 RETRY_MAX 次；打倒歸零）。開局 opts.giantBonus 或畫面 start 時 TG.giantAddBonus。
// 存檔（畫面端放 S.mods.giant）：{ beaten:{k:{acc,n,date}}, best:{k:{acc,c,n}}, fails:{k:連輸次數}, seen:{題號:1}, bank:{gold（12-09 起恆為 0）}, goldMigrated:{gold,dusk}（舊金幣折算過）, cert:日期 }
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);

  TG.GIANT_VER = 2;
  TG.GIANT = {
    HP: [20, 22, 22, 24, 26],            // 巨獸血量（格）：答對一題砍 HIT 格、擋下大招反擊 COUNTER 格
    ROUNDS: [20, 21, 21, 23, 24],        // 回合上限（最多作答幾題）；照 ACC 定，見 test/giant_balance.js（12-09 三家共識：第一隻 19→20，八成孩子第 45 關勝率拉到約 65～75%）
    ACC: [0.75, 0.75, 0.78, 0.78, 0.82], // 目標答對率：決定 ROUNDS 的鬆緊與星數門檻（12-09 第二版起不再是另一個過關條件）
    RETRY_Q: 1, RETRY_MAX: 3,            // 「戰術支援」（再挑戰加成）：同一隻巨獸每連輸一次，下一場多 1 回合（最多 +3；打倒就歸零）——不讓孩子卡死在同一隻
                                         //   畫面只說「戰術支援 +N：這場有 X 回合」，不寫「因為你輸了」；放棄這關不記錄（index.html 放棄不跑 end）＝不累積
    SHOW: 50,                            // 畫面上一格＝幾點血（20 格＝1000 點）
    HIT: 1, COUNTER: 2,                  // 答對砍幾格；大招回合答對（擋下＋反擊）砍幾格
    ATK: [2, 2, 2, 2, 2],                // 答錯：巨獸普攻城門扣幾條命（12-09 由 3 改 2：模擬裡命從來不是輸的原因（都先「回合不夠」），−3 只讓孩子覺得一直挨打；大招 −6～−8 不變，張力留給大招）
    SKILL_FIRST: 3, SKILL_EVERY: 4, SKILL_RAGE: 3,   // 第一次大招在第 3 回合；之後每 4 回合；剩半血以下暴怒：每 3 回合
    GUARD_MAX: 6,                        // 召喚護衛：場上最多幾隻（超過就少召）
    SUMMON_D: 0.5,                       // 召出的護衛從路線的哪裡出現（0＝起點、1＝城門）：半路，大約 7 題後走到城門
    STEP: 1.6,                           // 每答一題，戰場前進幾秒遊戲時間（護衛小怪走一步）
    SUB: 0.05,                           // 固定小步（秒）；STEP 要是 SUB 的整數倍
    PHASE: [0.5, 0.3],                   // 剩餘血量比例 ≤ 這些值時說 phaseLines[0]、[1]（[0] 同時暴怒）
    GUARD_HP: [1, 1.1, 1.2, 1.3, 1.45],  // 護衛血量倍率（乘在關卡 hpMul 上）
    GUARDS: [
      ["slime", "goblin", "elite", "golem"],
      ["frog", "slime", "splitter", "bat"],
      ["bat", "goblin", "elite", "splitter"],
      ["golem", "priest", "elite", "splitter"],
      ["elite", "golem", "bat", "priest", "goblin"]
    ],
    STARS: { two: 0.1, twoCap: 0.9, three: 0.95 },   // 1 星＝打倒；2 星＝答對率 ≥ min(ACC＋0.1, 0.9)；3 星＝答對率 ≥ 0.95（12-09 三家評測：第 49 關二星原本 92%，和三星 95% 太近 → 封頂 90%）
    DRILL: { need: 10, rounds: 20, atk: 1, maxGps: 3, rewardMul: 0.5 },   // 「只練這幾個」練習戰：答對 10 題就結束、沒有大招、答錯只扣 1 命、獎勵減半
    LV_MAX: [null, null, null, null, null]   // 各巨獸出題等級上限（null＝不限）
  };
  TG.GIANT.NEED = TG.GIANT.HP;   // 舊名（第一版「要答對幾題」）：同一個陣列
  // 獎勵（整合時調）：答對數 × 每題 ＋ 打倒加碼（第一次打倒再加）；練習戰 × DRILL.rewardMul
  //   12-09 三家共識 E：「巨獸金幣」沒有任何用途（只存進 bank.gold、畫面只顯示餘額）→ 三個金幣欄位歸 0、結算不再顯示。
  //   改由暮影碎片承接：贏了照舊（mods/gear.js TG.duskStage 第一次打倒／重打），輸了每答對 LOSE_DUSK.per 題 1 枚、最多 LOSE_DUSK.max 枚（TG.duskStage 的 giantRight）。
  //   舊存檔的 bank.gold 一次折算成暮影碎片（TG.giantGoldToDusk：每 GOLD_TO_DUSK.rate 換 1 枚、最多 max 枚，折完歸 0，只做一次）
  TG.GIANT_REWARD = { xpPerRight: 15, goldPerRight: 0, winXp: 300, winGold: 0, firstWinXp: 500, firstWinGold: 0 };
  TG.GIANT_LOSE_DUSK = { per: 5, max: 2 };
  TG.GIANT_GOLD_TO_DUSK = { rate: 200, max: 5 };

  // 文法分組：前四隻把 35 個文法分成 9／9／9／8（照巨獸主題），第五隻全混。改分組只要改這裡（測試會檢查四組剛好涵蓋 G01–G35、不重複）。
  const ALL_GPS = Array.from({ length: 35 }, (_, i) => "G" + (i < 9 ? "0" : "") + (i + 1));
  TG.GIANT_ALL_GPS = ALL_GPS;
  TG.GIANTS = [
    { id: "turtle", name: "山岳巨龜", em: "🐢", img: "assets/giants/giant1.webp", theme: "時態類",
      gps: ["G01", "G02", "G03", "G04", "G05", "G11", "G21", "G25", "G26"],
      intro: "時間之山，豈容急躁？", defeat: "過去與未來，你都掌握了。",
      phaseLines: ["山岳微震，別搞混時態了！", "最後時刻，穩住答對率！"],
      skills: [{ id: "quake", kind: "smash", name: "山崩重擊", dmg: 6, line: "背上的山峰轟然砸下！" }, { id: "rockguard", kind: "summon", name: "召喚岩甲護衛", n: 3, line: "岩甲護衛，出來吧！" }],
      lore: "背負古老時光山峰的守護龜，見證過去、現在與未來交會，只願向分清時間線的勇者低頭。" },
    { id: "whale", name: "深海巨鯨", em: "🐋", img: "assets/giants/giant2.webp", theme: "名詞、冠詞、代名詞與句子類型",
      gps: ["G15", "G16", "G17", "G18", "G19", "G20", "G24", "G33", "G35"],
      intro: "深海萬物，你叫得出名嗎？", defeat: "浪潮平息，萬名歸你掌管。",
      phaseLines: ["巨浪翻湧，冠詞別漏掉！", "深淵將開，每字都要準確！"],
      skills: [{ id: "wave", kind: "smash", name: "巨浪衝擊", dmg: 6, line: "整片海浪撲向城門！" }, { id: "tide", kind: "summon", name: "潮汐召喚", n: 3, line: "潮水帶來我的護衛！" }],
      lore: "巡航於星夜深海的萬名巨鯨，將世界萬物的名號收進潮聲裡，考驗勇者能否精準稱呼萬物。" },
    { id: "eagle", name: "雷霆巨鷹", em: "🦅", img: "assets/giants/giant3.webp", theme: "比較、介系詞、片語類",
      gps: ["G06", "G07", "G08", "G10", "G14", "G22", "G23", "G29", "G34"],
      intro: "更高、更快，追得上嗎？", defeat: "雷雲散開，你的視野更高！",
      phaseLines: ["雷鳴四起，細節決定高低！", "千鈞一髮，片語絕不能錯！"],
      skills: [{ id: "dive", kind: "smash", name: "雷霆俯衝", dmg: 6, line: "帶著閃電直衝城門！" }, { id: "flock", kind: "summon", name: "雷鳥群", n: 3, line: "雷雲裡的部下，上！" }],
      lore: "翱翔雷雲之巔的疾速霸主，擅長用分毫不差的距離與高低決勝，最看重精準的片語搭配。" },
    { id: "golem", name: "熔岩巨人", em: "🌋", img: "assets/giants/giant4.webp", theme: "句型、子句、被動類", firstCounterBonus: 1,
      gps: ["G09", "G12", "G13", "G27", "G28", "G30", "G31", "G32"],
      intro: "結構不穩，一錘就碎！", defeat: "好堅固的句型，我服了！",
      phaseLines: ["爐火升溫，長句別亂了陣腳！", "岩漿沸騰，守住最後防線！"],
      skills: [{ id: "erupt", kind: "smash", name: "熔岩爆發", dmg: 7, line: "滾燙的岩漿淹過城牆！" }, { id: "forge", kind: "summon", name: "熔爐召喚", n: 3, line: "從熔爐裡爬出來吧！" }],
      lore: "以火山熔岩鍛造文法骨架的匠神巨獸，把零散單字熔成堅固長句，專挑結構鬆散的對手。" },
    { id: "chaos", name: "混沌巨獸王", em: "🐉", img: "assets/giants/giant5.webp", theme: "35 個文法全部混合",
      gps: ALL_GPS.slice(),
      intro: "所有文法合體，接下終極試煉！", defeat: "星夜歸序，你就是文法大師！",
      phaseLines: ["混沌翻湧，全題型總攻開始！", "最後三成，證明你的真正實力！"],
      skills: [{ id: "breath", kind: "smash", name: "混沌吐息", dmg: 7, line: "五色吐息燒向城門！" }, { id: "horde", kind: "summon", name: "萬獸召喚", n: 4, line: "四大巨獸的部下，集合！" },
        { id: "meteor", kind: "smash", name: "星隕", dmg: 8, line: "把整片星空砸下來！" }],
      lore: "匯聚四大巨獸之力的終極試煉者，掌控全部三十五道文法法則，唯有真正的文法大師能勝。" }
  ];
  // 另一種分法（照編號平均切 7 個一組）：要改用時 TG.GIANTS[k].gps = TG.giantGroupsByNumber()[k]
  TG.giantGroupsByNumber = () => [0, 1, 2, 3].map(k => ALL_GPS.slice(k * 7, k * 7 + 7)).concat([ALL_GPS.slice()]);

  // ───── 文法名稱（敗戰報告用）：瀏覽器的 const QDB_GP 不在 window 上，要直接用名字取
  const globalGP = () => { try { if (typeof QDB_GP !== "undefined" && QDB_GP) return QDB_GP; } catch (e) {} return root.QDB_GP || null; };
  const globalQDB = () => { try { if (typeof QDB !== "undefined" && Array.isArray(QDB)) return QDB; } catch (e) {} return Array.isArray(root.QDB) ? root.QDB : null; };
  TG.giantGpName = (gp, map) => { const m = map || globalGP(); return (m && m[gp] && m[gp].name) || gp; };

  // ───── 狀態
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  TG.giantInit = function (s, k, drill, bonus) {
    const G = TG.GIANT, d = TG.GIANTS[k];
    if (!d) return null;
    const dr = isObj(drill) ? drill : null;
    const gps = dr && Array.isArray(dr.gps) && dr.gps.length ? dr.gps.filter(g => typeof g === "string").slice(0, G.DRILL.maxGps) : d.gps.slice();
    s.giant = {
      k, id: d.id, drill: !!dr, gps,
      need: dr ? G.DRILL.need : G.HP[k], req: dr ? 0 : G.ACC[k],
      maxQ: dr ? G.DRILL.rounds : G.ROUNDS[k],
      atk: dr ? G.DRILL.atk : (G.ATK[k] || 1),
      dealt: 0, sk: 0, skAt: dr ? 0 : G.SKILL_FIRST, rage: false, summoned: 0, gateDmg: 0, skillDmg: 0, blocked: 0, clutch: false,
      breakGuard: false, coreBroken: false, // 第二型態首次擋招取得一次普攻保護，離場清除
      n: 0, c: 0, budget: 0, clock: 0, phase: 0, q: null, asked: {}, fam: {}, wrongGp: {}, rightGp: {}, wrongIds: [], log: [], done: false, result: null, due: false, exhausted: false
    };
    s.maxWave = Infinity;   // 護衛不是一波接一波（只有大招召喚才出）；勝負由巨獸決定，不是波數
    s.prepFirst = false;    // 不走「先備戰再守城」
    s.events.push({ k: "giantIntro", giant: k, line: d.intro, drill: !!dr });
    if (!dr) { warn(s); TG.giantAddBonus(s, bonus); }
    return s.giant;
  };
  // 再挑戰加成：多 b 回合（每場只加一次；練習戰不加）
  TG.giantAddBonus = function (s, b) {
    const g = s && s.giant; b = Math.max(0, Math.min(TG.GIANT.RETRY_MAX * TG.GIANT.RETRY_Q, b | 0));
    if (!g || g.drill || g.bonusQ || !b || g.n) return 0;
    g.bonusQ = b; g.maxQ += b; return b;
  };
  // 存檔裡這隻巨獸連輸幾次 → 下一場多幾回合
  TG.giantRetryBonus = (d, k) => { const f = d && isObj(d.fails) ? d.fails[k] | 0 : 0; return Math.min(TG.GIANT.RETRY_MAX, Math.max(0, f)) * TG.GIANT.RETRY_Q; };
  // 目前（下一個）大招：{ id, kind, name, dmg|n, line }；練習戰沒有大招
  const skillOf = g => { if (g.drill || !(g.skAt > 0)) return null; const L = TG.GIANTS[g.k].skills || []; return L.length ? L[g.sk % L.length] : null; };
  TG.giantSkill = s => (s && s.giant ? skillOf(s.giant) : null);
  function warn(s) {
    const g = s.giant, sk = skillOf(g); if (!sk) return;
    s.events.push({ k: "giantWarn", giant: g.k, id: sk.id, name: sk.name, kind: sk.kind, in: g.skAt - g.n });
  }
  // 至少再答對幾題，答對率才會 ≥ T（n＝已答、c＝答對）——星數說明用
  TG.giantMoreForAcc = function (c, n, T) {
    if (!(T > 0) || n === 0 || c / n >= T - 1e-9) return 0;
    if (T >= 1) return Infinity;
    return Math.max(0, Math.ceil((T * n - c) / (1 - T) - 1e-9));
  };
  // 之後每一題都答對的話，最少還要答幾題才打倒（照大招排程：大招回合答對＝反擊 COUNTER 格；暴怒後大招變密）
  const counterHit = (g, blocked) => TG.GIANT.COUNTER + (blocked ? 0 : (TG.GIANTS[g.k]?.firstCounterBonus || 0));
  TG.giantMinLeft = function (g) {
    const G = TG.GIANT; let left = Math.max(0, g.need - g.dealt); if (!left) return 0;
    let n = g.n, at = g.skAt, rage = g.rage, m = 0, blocked = g.blocked || 0;
    while (left > 0 && m < 999) {
      n++; m++;
      const isSk = !g.drill && at > 0 && n === at;
      left -= isSk ? counterHit(g, blocked++) : G.HIT;
      if (isSk) { if (!rage && (left / g.need) <= G.PHASE[0] + 1e-9) rage = true; at = n + (rage ? G.SKILL_RAGE : G.SKILL_EVERY); }
      else if (!rage && (left / g.need) <= G.PHASE[0] + 1e-9) rage = true;
    }
    return m;
  };
  // 畫面顯示用：巨獸血量、剩幾回合、下一招、目前答對率
  TG.giantStatus = function (s) {
    const g = s && s.giant; if (!g) return null;
    const left = Math.max(0, g.need - g.dealt), rate = g.n ? g.c / g.n : null, sk = skillOf(g);
    const qLeft = Math.max(0, g.maxQ - g.n), more = TG.giantMinLeft(g);
    return {
      k: g.k, n: g.n, c: g.c, need: g.need, req: g.req, rate, left, dealt: g.dealt,
      more,                              // 之後全對的話，最少還要答對幾題
      hp: g.need ? left / g.need : 0,    // 剩餘血量比例（0～1）
      show: TG.GIANT.SHOW, hpShow: left * TG.GIANT.SHOW, hpMax: g.need * TG.GIANT.SHOW,
      qLeft,                             // 這場還能作答幾題（巨獸的終極倒數）
      reach: more <= qLeft,              // 還打得倒嗎（剩下全對來得及）
      slack: qLeft - more,               // 還有幾題的餘裕（0＝決勝階段：接下來全對就剛好打倒；負的＝打不倒了）
      clutch: !g.drill && left > 0 && more > 0 && more === qLeft,   // 決勝階段
      atk: g.atk, rage: g.rage, bonusQ: g.bonusQ || 0,
      counterHit: sk ? counterHit(g, g.blocked) : 0,
      breakGuard: !!g.breakGuard, canBreak: !!sk && g.rage && !g.coreBroken && left > 0 && !g.done,
      skill: sk ? { id: sk.id, kind: sk.kind, name: sk.name, dmg: sk.dmg || 0, n: sk.n || 0, line: sk.line || "", in: g.skAt - g.n, now: g.skAt === g.n + 1 } : null,
      accOk: true, accMore: 0,           // 第一版的「答對率門檻」欄位（第二版不再卡答對率）
      ready: TG.giantReady(s), done: g.done
    };
  };
  // 能作答＝上一步走完、而且沒有待結算的勝負（g.due：答完一題或題目出完，等這一步走完才結算）
  TG.giantReady = s => !!(s && s.giant && !s.over && !s.giant.done && !s.giant.due && !(s.giant.budget > 1e-9));

  // ───── 出題：錯題本 → 沒做過 → 最近答對率最低的文法
  // ctx：{ wrong: S.wrongQ, seen: 函式(qid)→bool 或 {qid:1}, acc: S.mods.modes（有 acc 欄位）, rng, kinds:["fill"]（畫面畫得出的題型） }
  TG.giantPool = function (QDB, gps, o) {
    o = o || {};
    const set = new Set(gps), lvMax = o.lvMax;
    return (QDB || []).filter(q => q && set.has(q.gp) && Array.isArray(q.o) && q.o.length >= 2 && typeof q.q === "string" &&
      (TG.kindOk ? TG.kindOk(q, "choice") : true) && (!o.kinds || o.kinds.includes(TG.kindOf ? TG.kindOf(q) : "fill")) &&
      (lvMax == null || !(q.lv > lvMax)));
  };
  const seenFn = seen => typeof seen === "function" ? seen : isObj(seen) ? (id => !!seen[id]) : typeof TG.qSeenHas === "function" ? (id => !!TG.qSeenHas(id)) : (() => false);
  TG.giantPick = function (s, QDB, ctx) {
    const g = s && s.giant; if (!g || g.done) return null;
    ctx = ctx || {};
    const rng = ctx.rng || s.rng || Math.random, wrong = ctx.wrong || {}, seen = seenFn(ctx.seen);
    const all = TG.giantPool(QDB || globalQDB() || [], g.gps, { kinds: ctx.kinds, lvMax: TG.GIANT.LV_MAX[g.k] });
    if (!all.length) return null;
    const fam = q => (TG.qFam ? TG.qFam(q) : q.id);
    const fresh = all.filter(q => !g.asked[q.id] && !g.fam[fam(q)]);
    // 題池不夠（這場的題號或 fam 都出過了）：不清掉去重紀錄、不重複出題 → 標記 exhausted，這一場結算成 giantLose why:"pool"（等目前這一步走完）
    if (!fresh.length) { g.exhausted = true; g.due = true; g.q = null; return null; }
    const one = a => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];
    let pick = null, why = null;
    const w = fresh.filter(q => wrong[q.id]);
    if (w.length) { pick = one(w); why = "wrong"; }
    if (!pick) { const u = fresh.filter(q => !seen(q.id)); if (u.length) { pick = one(u); why = "new"; } }
    if (!pick) {
      // 最近答對率最低的文法（沒有紀錄＝0.5）；這場答錯的文法也算進來（每錯一題 −0.05）
      const accD = ctx.acc, rate = gp => {
        let r = accD && typeof TG.accRate === "function" ? TG.accRate(accD, gp) : null;
        if (r === null || r === undefined) r = 0.5;
        return r - 0.05 * (g.wrongGp[gp] || 0);
      };
      const gps = Array.from(new Set(fresh.map(q => q.gp)));
      let lo = Infinity, cand = [];
      for (const gp of gps) { const r = rate(gp); if (r < lo - 1e-9) { lo = r; cand = [gp]; } else if (Math.abs(r - lo) <= 1e-9) cand.push(gp); }
      const gp = one(cand);
      pick = one(fresh.filter(q => q.gp === gp)); why = "weak";
    }
    g.asked[pick.id] = 1; g.fam[fam(pick)] = 1; g.q = pick; g.why = why;
    return pick;
  };
  // 畫面畫不出這題（題卡 ok:false）：換下一題，不算作答
  TG.giantSkip = s => { if (s && s.giant) s.giant.q = null; };

  // ───── 作答（只在 TG.giantReady 時收；作答秒數完全不影響結果）
  // info：TG.ansInfo(q, {...})；省略時用 s.giant.q。回傳 { ok, status, win, lose, pending } 或 null（不收）
  // 城門受傷（城堡護盾卡擋一下）
  function hurt(s, dmg) {
    if (!(dmg > 0)) return 0;
    if (s.gGuard) {   // 守護結界天賦（gear.js；跟城門魔王那段同一套：先用結界，有 gGuardN 層數就一層一層扣）
      s.gGuardN = (s.gGuardN || 1) - 1; if (!(s.gGuardN > 0)) s.gGuard = false;
      s.events.push({ k: "gearGuard" }); return 0;
    }
    if (s.castleShield > 0) { s.castleShield--; s.events.push({ k: "cardShield", left: s.castleShield }); return 0; }
    const d = Math.min(s.lives, dmg); s.lives = Math.max(0, s.lives - dmg); s.gateHits = (s.gateHits || 0) + d; return d;
  }
  // 召喚護衛：從路線半路出現（場上最多 GUARD_MAX 隻）；HUD 的「波數」＝第幾次召喚
  function summon(s, n) {
    const G = TG.GIANT, g = s.giant, room = Math.max(0, G.GUARD_MAX - s.enemies.length), m = Math.min(n, room);
    if (m <= 0) return 0;
    s.wave = (s.wave || 0) + 1;
    const list = guardList(s, s.wave);
    for (let i = 0; i < m; i++) {
      const r = s.rr++ % s.map.routes.length, len = s.map.routes[r].len;
      TG._spawn(s, list[i % list.length], { r, d: Math.max(0, len * G.SUMMON_D - 16 * Math.floor(i / s.map.routes.length)) });
    }
    g.summoned += m;
    return m;
  }
  TG.giantAnswer = function (s, ok, info) {
    const g = s && s.giant;
    if (!g || s.over || g.done || !TG.giantReady(s)) return null;
    ok = !!ok;
    const G = TG.GIANT, q = g.q, gp = (info && info.gp) || (q && q.gp) || null, qid = (info && info.qid) || (q && q.id) || null;
    const sk = skillOf(g), isSk = !!sk && g.skAt === g.n + 1;
    g.n++; if (ok) g.c++;
    if (gp) { const b = ok ? g.rightGp : g.wrongGp; b[gp] = (b[gp] || 0) + 1; }
    if (!ok && qid && !g.wrongIds.includes(qid)) g.wrongIds.push(qid);
    g.log.push(ok ? 1 : 0);
    g.q = null;
    // 統一作答出口（能量、三星答對率分母、外掛 onAnswer）；巨獸戰沒有第二次機會
    TG.answerResult(s, ok, Object.assign({ kind: "mcq", src: "giant" }, info || {}, { gp, qid, retry: false, try: 1, giant: true }));
    const d = TG.GIANTS[g.k];
    if (ok) {
      const dmg = Math.min(isSk ? counterHit(g, g.blocked) : G.HIT, Math.max(0, g.need - g.dealt));
      g.dealt += dmg; if (isSk) g.blocked++;
      // 只計入變身後發出的擋招題，普通題與變身當題均不會觸發。
      const broken = isSk && g.rage && !g.coreBroken;
      if (broken) g.coreBroken = g.breakGuard = true;
      if (isSk) s.events.push({ k: "giantSkill", giant: g.k, id: sk.id, kind: sk.kind, name: sk.name, ok: true, dmg: 0, n: 0, broken });
      const st = TG.giantStatus(s);
      s.events.push({ k: "giantHit", giant: g.k, dmg, counter: isSk, left: st.left, more: st.more });
    } else if (isSk) {
      let lost = 0, n = 0;
      if (sk.kind === "summon") n = summon(s, sk.n || 3);
      else { lost = hurt(s, sk.dmg || 5); g.skillDmg += lost; }
      s.events.push({ k: "giantSkill", giant: g.k, id: sk.id, kind: sk.kind, name: sk.name, ok: false, dmg: lost, n, line: sk.line || "" });
      if (sk.kind === "summon") s.events.push({ k: "giantGate", giant: g.k, lives: s.lives, dmg: 0, skill: sk.id });
      else s.events.push({ k: "giantGate", giant: g.k, lives: s.lives, dmg: lost, skill: sk.id });
    } else {
      const guarded = g.breakGuard;
      g.breakGuard = false;
      const lost = guarded ? 0 : hurt(s, g.atk); g.gateDmg += lost;
      s.events.push({ k: "giantGate", giant: g.k, lives: s.lives, dmg: lost, guarded });
    }
    const st = TG.giantStatus(s);
    // 台詞（半血＝暴怒、剩三成；各說一次）
    if (!g.drill) while (g.phase < G.PHASE.length && st.left > 0 && st.hp <= G.PHASE[g.phase] + 1e-9) {
      if (g.phase === 0) g.rage = true;
      s.events.push({ k: "giantPhase", giant: g.k, i: g.phase, line: d.phaseLines[g.phase] || "", rage: g.phase === 0 }); g.phase++;
    }
    // 下一招排程（大招回合過了才排；暴怒後間隔變短）
    if (isSk) { g.sk++; g.skAt = g.n + (g.rage ? G.SKILL_RAGE : G.SKILL_EVERY); if (st.left > 0) warn(s); }
    // 勝負：先讓戰場走完這一步（STEP 秒），走完才結算（TG.update 包裝裡的 settle）；這一步中命被扣光＝輸（比打倒優先）
    g.budget += G.STEP; g.due = true;
    const st2 = TG.giantStatus(s);
    // 12-09 決勝階段預警：第一次進入「接下來每題都答對才打得倒」→ 推一次 giantClutch（跟提早結算用同一個 giantMinLeft 判定，不會預警完答對還被判輸）
    if (st2.clutch && !g.clutch && s.lives > 0) { g.clutch = true; s.events.push({ k: "giantClutch", giant: g.k, left: st2.qLeft }); }
    const win = st2.left === 0 && s.lives > 0;   // 預計（這一步走完才定案）
    const lose = s.lives <= 0 ? "lives" : (!win && (g.n >= g.maxQ || !st2.reach)) ? "maxq" : false;
    return { ok, status: st2, win, lose, pending: true };
  };
  // 結算（只在 TG.update 包裝裡呼叫：這樣 giantWin／giantLose 事件跟著那一幀的 drainEvents 送出）
  function settle(s) {
    const g = s.giant; if (!g || g.done) return;
    g.due = false;
    if (s.over) {   // 護衛漏進城把命扣光（引擎判輸）
      g.done = true; g.result = s.won ? "win" : "lose";
      if (!s.won) s.events.push({ k: "giantLose", giant: g.k, why: "lives" });
      return;
    }
    const d = TG.GIANTS[g.k], st = TG.giantStatus(s);
    let win = false, lose = false;
    if (s.lives <= 0) lose = "lives";
    else if (st.left === 0) win = true;
    else if (g.n >= g.maxQ || !st.reach) lose = "maxq";   // 回合用完，或剩下的回合全對也打不倒
    else if (g.exhausted) lose = "pool";
    if (win) {
      g.done = true; g.result = "win"; s.won = true; s.over = true;
      const stars = TG.giantStars(s);
      s.events.push({ k: "giantWin", giant: g.k, line: g.drill ? "練習完成！" : d.defeat, stars, drill: g.drill });
      s.events.push({ k: "win", stars });
    } else if (lose) {
      g.done = true; g.result = "lose"; s.over = true; s.won = false; if (lose === "lives") s.lives = 0;
      s.events.push({ k: "giantLose", giant: g.k, why: lose });
      s.events.push({ k: "over" });
    }
  }

  TG.giantStars = function (s) {
    const g = s && s.giant; if (!g || g.result !== "win") return 0;
    if (g.drill) return 1;
    const r = g.n ? g.c / g.n : 1, S = TG.GIANT.STARS;
    return r >= S.three - 1e-9 ? 3 : r >= TG.giantTwoStar(g.req) - 1e-9 ? 2 : 1;
  };
  // 二星門檻（出征說明、結算「再多幾 % 就多 1 顆星」與判星同一個值）：目標答對率＋10%，最高 90%
  TG.giantTwoStar = req => Math.min(TG.GIANT.STARS.twoCap || 1, (+req || 0) + TG.GIANT.STARS.two);

  // 敗戰（或勝利）報告：這場錯在哪些文法（錯最多的在前）
  TG.giantReport = function (s, gpMap) {
    const g = s && s.giant; if (!g) return null;
    const gps = Object.keys(g.wrongGp).map(gp => ({ gp, name: TG.giantGpName(gp, gpMap), wrong: g.wrongGp[gp], right: g.rightGp[gp] || 0 }))
      .sort((a, b) => b.wrong - a.wrong || (a.right / (a.right + a.wrong)) - (b.right / (b.right + b.wrong)) || (a.gp < b.gp ? -1 : 1));
    return { k: g.k, won: g.result === "win", drill: g.drill, n: g.n, c: g.c, rate: g.n ? g.c / g.n : null, req: g.req, need: g.need, gps, wrongIds: g.wrongIds.slice() };
  };
  // 「只練這幾個」：從報告挑錯最多的幾個文法 → 開局參數（startStage 的 extra）
  TG.giantDrillOpts = function (rep, max) {
    if (!rep || !rep.gps || !rep.gps.length) return null;
    const gps = rep.gps.slice(0, max || TG.GIANT.DRILL.maxGps).map(x => x.gp);
    return { giantDrill: { k: rep.k, gps }, practice: true, heroic: false, allowTypes: null };
  };

  // 打倒的經驗加碼：有騎士資料的 xpC3（第一次打倒 500～1200、重打 100，DESIGN 第 9 節的成長曲線）就照它；沒有才用 GIANT_REWARD 的 winXp＋firstWinXp
  //   12-09：原本 xpC3 寫了卻沒被用到（巨獸戰結算不給一般過關經驗），改由這裡接上
  TG.giantWinXp = function (k, firstWin) {
    const X = TG.DATA_KNIGHT && TG.DATA_KNIGHT.xpC3, R = TG.GIANT_REWARD;
    if (X && Array.isArray(X.giantFirstClear)) return firstWin ? (X.giantFirstClear[Math.min(X.giantFirstClear.length - 1, Math.max(0, k | 0))] || 0) : (X.giantReplay || 0);
    return R.winXp + (firstWin ? R.firstWinXp : 0);
  };
  // 獎勵（複習就該給獎勵：輸了也照答對數給）
  TG.giantReward = function (s, firstWin) {
    const g = s && s.giant; if (!g) return { xp: 0, gold: 0 };
    const R = TG.GIANT_REWARD, won = g.result === "win";
    let xp = g.c * R.xpPerRight, gold = g.c * R.goldPerRight;
    if (won && !g.drill) { xp += TG.giantWinXp(g.k, firstWin); gold += R.winGold + (firstWin ? R.firstWinGold : 0); }
    if (g.drill) { xp *= TG.GIANT.DRILL.rewardMul; gold *= TG.GIANT.DRILL.rewardMul; }
    return { xp: Math.round(xp), gold: Math.round(gold) };
  };

  // ───── 存檔（S.mods.giant）
  TG.giantData = function (d) {
    d = isObj(d) ? d : {};
    if (!isObj(d.beaten)) d.beaten = {};
    if (!isObj(d.best)) d.best = {};
    if (!isObj(d.seen)) d.seen = {};
    if (!isObj(d.bank)) d.bank = {};
    if (!isObj(d.fails)) d.fails = {};
    d.bank.gold = Math.max(0, +d.bank.gold || 0);
    return d;
  };
  // 舊存檔的巨獸金幣 → 暮影碎片（一次性）：gd＝S.mods.giant、gearD＝S.mods.gear（TG.gearData 過的）。回傳這次換到幾枚（沒換＝0）
  TG.giantGoldToDusk = function (gd, gearD) {
    if (!isObj(gd) || !isObj(gearD) || gd.goldMigrated) return 0;
    if (!isObj(gd.bank)) gd.bank = {};
    const gold = Math.max(0, +gd.bank.gold || 0), C = TG.GIANT_GOLD_TO_DUSK;
    const n = Math.min(C.max, Math.floor(gold / C.rate));
    const got = n > 0 && TG.duskAdd ? TG.duskAdd(gearD, n) : 0;
    gd.bank.gold = 0; gd.goldMigrated = { gold, dusk: got };
    return got;
  };
  TG.giantAllBeaten = d => !!d && isObj(d.beaten) && TG.GIANTS.every((_, k) => !!d.beaten[k]);
  // 結算時呼叫：記錄最佳、打倒；回傳 { first（第一次打倒這隻）, master（剛好五隻全倒）, reward }
  TG.giantRecord = function (d, s, dateKey) {
    d = TG.giantData(d);
    const g = s && s.giant; if (!g) return null;
    const won = g.result === "win", rate = g.n ? g.c / g.n : 0;
    let first = false, master = false;
    if (!g.drill) {
      const b = d.best[g.k];
      if (!b || g.c > b.c || (g.c === b.c && rate > b.acc)) d.best[g.k] = { acc: Math.round(rate * 1000) / 1000, c: g.c, n: g.n };
      d.fails[g.k] = won ? 0 : Math.min(9, (d.fails[g.k] | 0) + 1);   // 連輸次數（再挑戰加成用）
      if (won && !d.beaten[g.k]) {
        const before = TG.giantAllBeaten(d);
        d.beaten[g.k] = { acc: Math.round(rate * 1000) / 1000, n: g.n, date: dateKey || null };
        first = true;
        if (!before && TG.giantAllBeaten(d)) { master = true; if (!d.cert) d.cert = dateKey || true; }
      }
    }
    const reward = TG.giantReward(s, first);
    d.bank.gold += reward.gold;
    return { first, master, reward };
  };
  TG.giantSeenMark = (d, qid) => { if (d && isObj(d.seen) && typeof qid === "string") d.seen[qid] = 1; };

  // ───── 回合制：包住 TG.update（巨獸戰時 dt＝現實時間，只花答題換來的預算，用固定小步推進）
  {
    const _update = TG.update;
    TG.update = function (s, dt) {
      const g = s && s.giant;
      if (!g || s.over) { const r = _update.apply(this, arguments); if (g && s.over && !g.done) settle(s); return r; }
      const SUB = TG.GIANT.SUB;
      if (!(g.budget > 1e-9)) { g.budget = 0; g.clock = 0; if (g.due) settle(s); return; }   // 凍結中：什麼都不動（不累積時間）；有待結算（題目出完）就結算
      g.clock += Math.max(0, +dt || 0);
      while (g.clock >= SUB - 1e-9 && g.budget > 1e-9 && !s.over) {
        g.clock -= SUB;
        _update.call(this, s, SUB);                  // 先走這一小步，走完才扣預算（最後一小步 enemyMove 才看得到預算，地面護衛不會少走）
        g.budget = Math.max(0, g.budget - SUB);
      }
      if (!(g.budget > 1e-9)) { g.budget = 0; g.clock = 0; }
      if (s.over || (g.due && !(g.budget > 1e-9))) settle(s);   // 這一步走完（或中途被引擎判輸）才結算勝負
    };
    // 測試／機器人用：把目前的預算一次跑完（跟畫面一幀一幀跑的結果相同）
    TG.giantFlush = function (s) { const g = s && s.giant; if (!g) return; let n = 0; while ((g.budget > 1e-9 || g.due) && !s.over && n++ < 1e5) TG.update(s, TG.GIANT.SUB); };
  }
  // 12-09 第二版：巨獸戰沒有「波」——護衛只在大招「召喚」沒擋下時出現（summon），開始鈕、機器人、自動倒數都開不了波
  { const f = TG.startWave; TG.startWave = function (s) { return s && s.giant ? false : f.apply(this, arguments); }; }
  // 巨獸戰不出營地／備戰、不出詞彈（都是另外的答題入口，會變成比手速或分散）
  for (const fn of ["campDue", "prepDue"]) {
    const f = TG[fn]; if (typeof f !== "function") continue;
    TG[fn] = function (s) { return s && s.giant ? false : f.apply(this, arguments); };
  }
  // 12-08 第 4 批整合：巨獸戰只從巨獸作答區答題 → 側邊面板、營地題、營地換卡題都不出（召喚排句、絕招詠唱照舊，它們花能量）
  if (typeof TG.qCanAsk === "function") { const f = TG.qCanAsk; TG.qCanAsk = function (s, k, src) { return s && s.giant && (src === "panel" || src === "prep" || src === "campReroll") ? false : f.apply(this, arguments); }; }
  // 每日一關、學習報告的「去哪一關練」不挑巨獸關（巨獸戰有自己的規則與獎勵）
  if (typeof TG.unlockedStages === "function") { const f = TG.unlockedStages; TG.unlockedStages = function () { const r = f.apply(this, arguments); return Array.isArray(r) ? r.filter(i => { const st = TG.STAGES[typeof i === "number" ? i : i && i.i]; return !(st && Number.isInteger(st.giant)); }) : r; }; }
  if (typeof TG.wbQuota === "function") { const f = TG.wbQuota; TG.wbQuota = function (s) { return s && s.giant ? 0 : f.apply(this, arguments); }; }

  // 第 w 次召喚的護衛種類（照 GUARDS[k] 輪流，每次換個開頭）
  function guardList(s, w) {
    const G = TG.GIANT, g = s.giant, types = (G.GUARDS[g.k] || G.GUARDS[0]).filter(t => TG.ENEMIES[t] && !TG.ENEMIES[t].boss);
    const T = types.length ? types : ["slime"];
    const out = []; for (let i = 0; i < G.GUARD_MAX; i++) out.push(T[(i + Math.max(1, w) - 1) % T.length]);
    return out;
  }
  TG.giantGuardList = guardList;

  TG.registerMod({
    name: "giant",
    onNewGame(s, opts) {
      opts = opts || {};
      const dr = isObj(opts.giantDrill) ? opts.giantDrill : null;
      let k = dr && Number.isInteger(dr.k) ? dr.k : Number.isInteger(opts.giant) ? opts.giant : (s.stage && Number.isInteger(s.stage.giant) ? s.stage.giant : null);
      if (k === null || !TG.GIANTS[k]) return;
      TG.giantInit(s, k, dr, opts.giantBonus);
    },
    stageWave(list, s, w) { return s && s.giant ? guardList(s, w) : list; },
    enemyHpMul(mul, type, s) { return s && s.giant ? mul * (TG.GIANT.GUARD_HP[s.giant.k] || 1) : mul; },
    enemyMove(s) { if (s && s.giant && !(s.giant.budget > 1e-9)) return false; },   // 保險：凍結中就算被推進也不走
    stars(stars, s) { return s && s.giant && s.giant.result === "win" ? TG.giantStars(s) : undefined; },
    // 模擬測試：輪到作答就答一題（yes()＝這次答對）；沒有題庫時用空題（只看對錯）
    botAct(s, yes) {
      if (!s.giant || !TG.giantReady(s)) return;
      if (!s.giant.q) TG.giantPick(s, globalQDB(), {});
      if (s.giant.exhausted) return;   // 題目出完：等 TG.update 結算
      TG.giantAnswer(s, yes());
    }
  });
  if (typeof module !== "undefined") module.exports = TG;
})(typeof window !== "undefined" ? window : globalThis);
