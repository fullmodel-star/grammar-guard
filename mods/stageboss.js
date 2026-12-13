// 外掛：stageboss（引擎端，node 可載入）— 每關大魔王＋每區超大魔王（2026-11-25 老闆裁示：「每一關要有一個大魔王，每個地圖結束後要有一個超大魔王」）
// ・不是魔王關的 17 關，最後一波多一隻「關卡魔王」（取代原本最後一波的 2 字盾＋1 石像）：拿該區出現過的怪放大改造（畫法 art/art-sprites.js 的
//   ART.defStageBoss，畫面端 mods/stageboss.ui.js 開局登錄），名字跟那關的文法有關，各有一招。招式都不出題，兩種玩法（先答題／邊打邊答）一樣。
//   招式：summon＝叫小怪、guard＝護盾（受到傷害 ×0.3）、dash＝衝刺（速度 ×2）、heal＝回血（自己＋附近的怪）
// ・5 個區域魔王（第 4、10、15、19、22 關）＝「超大魔王」：畫大 1.25 倍、登場演出（畫面端），血量 ×TG.SUPER_BOSS_HP。
// 事件：sbIntro { e, super }（魔王登場）、sbMech { e, mech, n }（放招）、sbGate { e }（第一次停在城門）、sbGateHit { e, n }（城門扣命）、sbKill { e, super, gold }（被打倒）
// 11-25 晚：魔王守城門（engine.js 敵人移動段）＋血量 TG.BOSS_HP_K，規格見 mods/CONTRACT_v3.md §14h
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  const H = Math.hypot;

  // 關卡序號（0 起）→ 關卡魔王。base＝畫法與屬性的原型（要是該區已出現過的怪）
  TG.STAGE_BOSS = {
    0:  { id: "sbBeSlime",   name: "Be 史萊姆王",   base: "slime",    mech: "summon", minion: "mini",   color: "rgba(150,90,255,.22)" },
    1:  { id: "sbThirdS",    name: "三單 S 騎士王", base: "elite",    mech: "guard",                    color: "rgba(80,170,255,.22)" },
    2:  { id: "sbWhoGob",    name: "疑問詞哥布林王", base: "goblin",  mech: "dash",                     color: "rgba(255,120,60,.22)" },
    4:  { id: "sbIngGolem",  name: "進行式石像王",   base: "golem",   mech: "guard",                    color: "rgba(90,220,160,.22)" },
    5:  { id: "sbPastBat",   name: "過去式蝙蝠王",   base: "bat",     mech: "summon", minion: "bat", n: 2, color: "rgba(200,120,255,.22)" },
    6:  { id: "sbWillKnight", name: "未來式騎士王", base: "elite",    mech: "dash",                     color: "rgba(255,215,94,.25)" },
    7:  { id: "sbPrepSplit", name: "介系詞分裂王",   base: "splitter", mech: "summon", minion: "mini",  color: "rgba(80,200,255,.22)" },
    8:  { id: "sbMoreGob",   name: "比較級哥布林王", base: "goblin",  mech: "heal",                     color: "rgba(120,255,120,.2)" },
    10: { id: "sbMostGolem", name: "最高級石像王",   base: "golem",   mech: "heal",                     color: "rgba(255,180,90,.22)" },
    11: { id: "sbToPriest",  name: "不定詞祭司王",   base: "priest",  mech: "heal",                     color: "rgba(255,240,140,.22)" },
    12: { id: "sbHaveKnight", name: "完成式騎士王", base: "elite",    mech: "guard",                    color: "rgba(160,120,255,.22)" },
    13: { id: "sbUpSplit",   name: "片語分裂王",     base: "splitter", mech: "summon", minion: "mini",  color: "rgba(120,255,200,.22)" },
    15: { id: "sbPassGolem", name: "被動石像王",     base: "golem",   mech: "guard",                    color: "rgba(150,210,255,.25)" },
    16: { id: "sbWhoBat",    name: "關係詞蝙蝠王",   base: "bat",     mech: "dash",                     color: "rgba(150,230,255,.25)" },
    17: { id: "sbAskGob",    name: "問句哥布林王",   base: "goblin",  mech: "summon", minion: "frog", n: 3, color: "rgba(255,150,200,.22)" },
    19: { id: "sbMakePriest", name: "句型祭司王",   base: "priest",   mech: "heal",                     color: "rgba(255,120,80,.22)" },
    20: { id: "sbPhraseKnight", name: "片語騎士王", base: "elite",    mech: "dash",                     color: "rgba(255,90,90,.22)" },
    // ═════ 第二大陸「暮影大陸」22 隻新魔王（12-08 第 2 批；設定＝Gemini bosses.json continent2）
    //   12-09 招式改版（老闆試玩：「五大區的攻擊方式好像很奇怪」）：原本 22 隻從六種通用招式隨機兩兩配，區域之間分不出來、跟外形對不上
    //   （雲朵綿羊說「衝撞來囉」卻不會衝刺、寄居蟹和天馬王叫第一大陸的小史萊姆、吸能量常常找不到塔就沒放），而且招式一出就生效、沒有預告。
    //   現在每區一招「招牌招式」（mechs[0]，TG.SB.sig）：先蓄力 windT 秒（畫面有預告圈與招式名），玩家答對任何一題就打斷（魔王暈眩），
    //   已經生效的也會被答對的那一題解除；先答題玩法守城不出題，改成點魔王花能量打斷（能量只能靠答對取得）。第二招是第一大陸的通用招式，挑跟外形合的。
    //     珊瑚海岸＝漲潮（tide：一段時間內魔王和附近的怪持續回血）　沙漠遺跡＝流沙（sand：預告圈住的塔停火）
    //     天空浮島＝狂風（gust：全場的怪一起加速）　水晶洞窟＝晶盾（crystal：吸收傷害的水晶殼）　暗影王城＝暗影（shadow：隱身，塔、英雄打不到）
    //   sk＝這隻魔王的招牌招式名（畫面、簡報用）；暮影星皇是第二大陸最終魔王，五區招牌招式輪流用（像終極魔龍用前面魔王的招式）
    //   mechs＝招式輪流放；super＝區域大魔王（每區最後一關：取代區域魔王，畫大、登場演出、血量照對照區魔王）；img＝assets/bosses/<img>.webp 去背圖
    //   （畫面端 mods/stageboss.ui.js 載入，圖沒載到時退回 base 原型怪放大的程式畫法）；intro／defeat＝登場／被打倒台詞
    //   base 只決定「會不會飛」和沒圖時的畫法：會飛的魔王英雄擋不住（蒼穹天馬王是區域大魔王，照地面怪，不然只剩弓箭、魔法塔打得到；12-09 外部評審指出名字台詞都說會飛 → 不改飛行（難度會暴衝），台詞改成「收起翅膀、踏地衝鋒」，讓孩子知道牠在地上跑、英雄擋得住）
    22: { id: "c2b23", name: "泡影寄居蟹", base: "golem", mechs: ["tide","guard"], sk: "泡泡漲潮", img: "s23", intro: "漲潮前先收過路費！", defeat: "我的星紋殼裂開啦！", color: "rgba(255,130,170,.22)" },
    23: { id: "c2b24", name: "逐浪海馬", base: "elite", mechs: ["tide","dash"], sk: "浪花漲潮", img: "s24", intro: "跟得上我的浪花嗎？", defeat: "這波浪我翻船了……", color: "rgba(255,130,170,.22)" },
    24: { id: "c2b25", name: "珍珠水母后", base: "bat", mechs: ["tide","summon"], sk: "珍珠潮光", n: 2, img: "s25", intro: "潮水一來，傷口全好！", defeat: "電池耗盡，飄走啦……", color: "rgba(255,130,170,.22)" },
    25: { id: "c2b26", name: "潮汐珊瑚王", base: "golem", mechs: ["tide","guard"], sk: "珊瑚大漲潮", super: true, img: "s26", intro: "整片海岸都聽我號令！", defeat: "退潮了……算你厲害！", color: "rgba(255,130,170,.22)" },
    26: { id: "c2b27", name: "流沙甲蟲", base: "golem", mechs: ["sand","dash"], sk: "流沙漩渦", img: "s27", intro: "看我的流沙保齡球！", defeat: "球滾歪了，好暈啊！", color: "rgba(255,200,110,.22)" },
    27: { id: "c2b28", name: "星砂耳廓狐", base: "goblin", mechs: ["sand","dash"], sk: "沙塵迷眼", img: "s28", intro: "沙塵裡找得到我嗎？", defeat: "耳朵露餡被抓包啦！", color: "rgba(255,200,110,.22)" },
    28: { id: "c2b29", name: "繃帶石偶", base: "golem", mechs: ["sand","heal"], sk: "繃帶纏塔", img: "s29", intro: "千年午睡被你吵醒了！", defeat: "布條散了，先睡回籠覺。", color: "rgba(255,200,110,.22)" },
    29: { id: "c2b30", name: "赤尾沙蠍", base: "elite", mechs: ["sand","dash"], sk: "毒尾麻痺", img: "s30", intro: "毒尾一甩，塔都麻掉！", defeat: "鉗子夾到自己啦……", color: "rgba(255,200,110,.22)" },
    30: { id: "c2b31", name: "古碑術師", base: "priest", mechs: ["sand","summon"], sk: "古文封印", img: "s31", intro: "讀不懂古文就留下吧！", defeat: "這句文法你竟然會！", color: "rgba(255,200,110,.22)" },
    31: { id: "c2b32", name: "砂王獅身獸", base: "golem", mechs: ["sand","guard"], sk: "砂王謎陣", super: true, img: "s32", intro: "解開砂王的文法謎題吧！", defeat: "遺跡之門為你敞開了。", color: "rgba(255,200,110,.22)" },
    32: { id: "c2b33", name: "雲朵綿羊", base: "slime", mechs: ["gust","dash"], sk: "綿綿暴風", img: "s33", intro: "軟綿綿的衝撞來囉！", defeat: "毛被吹成爆炸頭啦！", color: "rgba(150,200,255,.22)" },
    33: { id: "c2b34", name: "疾風隼騎", base: "bat", mechs: ["gust","dash"], sk: "俯衝氣流", img: "s34", intro: "高空俯衝，抓不住我！", defeat: "逆風飛行太吃力了……", color: "rgba(150,200,255,.22)" },
    34: { id: "c2b35", name: "星雲魔鰩", base: "bat", mechs: ["gust","heal"], sk: "雲海旋風", img: "s35", intro: "乘著雲海旋風衝過去！", defeat: "提燈一亮就藏不住了！", color: "rgba(150,200,255,.22)" },
    35: { id: "c2b36", name: "風車機偶", base: "golem", mechs: ["gust","summon"], sk: "風車全開", img: "s36", intro: "風力全開，大家衝啊！", defeat: "齒輪卡住，停機重開……", color: "rgba(150,200,255,.22)" },
    36: { id: "c2b37", name: "蒼穹天馬王", base: "elite", mechs: ["gust","summon"], sk: "天馬旋風", super: true, img: "s37", intro: "收起翅膀，踏地衝鋒！誰敢擋路！", defeat: "蹄子跑酸啦，衝不動了！", color: "rgba(150,200,255,.22)" },
    37: { id: "c2b38", name: "稜鏡穿山甲", base: "golem", mechs: ["crystal","dash"], sk: "稜鏡鱗甲", img: "s38", intro: "攻擊全被我折射彈開！", defeat: "鱗片刮花不能照鏡子啦！", color: "rgba(190,140,255,.22)" },
    38: { id: "c2b39", name: "螢光晶蛾", base: "bat", mechs: ["crystal","heal"], sk: "晶粉護罩", img: "s39", intro: "晶粉一撒，傷不了我！", defeat: "鱗粉灑光，沒力氣飛了。", color: "rgba(190,140,255,.22)" },
    39: { id: "c2b40", name: "礦晶鼴鼠", base: "goblin", mechs: ["crystal","summon"], sk: "礦晶硬殼", img: "s40", intro: "挖出整隊水晶大軍！", defeat: "這塊硬骨頭挖不動啦！", color: "rgba(190,140,255,.22)" },
    40: { id: "c2b41", name: "萬花晶龍", base: "golem", mechs: ["crystal","summon"], sk: "萬花晶甲", super: true, img: "s41", intro: "在萬花鏡光中迷路吧！", defeat: "光芒折回來打到自己了！", color: "rgba(190,140,255,.22)" },
    41: { id: "c2b42", name: "夜霧提燈貓", base: "goblin", mechs: ["shadow","heal"], sk: "夜霧隱身", img: "s42", intro: "答不出來就別想看見我！", defeat: "喵嗚！燈太亮好刺眼！", color: "rgba(160,110,230,.24)" },
    42: { id: "c2b43", name: "影鎧騎士", base: "elite", mechs: ["shadow","dash"], sk: "影遁突襲", img: "s43", intro: "暗影突襲，接招吧！", defeat: "被你的星光看穿了……", color: "rgba(160,110,230,.24)" },
    43: { id: "c2b44", name: "暮影星皇", base: "priest", mechs: ["shadow","tide","sand","gust","crystal"], sk: "暮影永夜", super: true, img: "s44", intro: "暮影永夜，到此為止！", defeat: "星光破霧……你夠格見巨獸！", color: "rgba(160,110,230,.24)" }
  };
  // 數值（模擬調整；改了要回寫 mods/CONTRACT_v3.md §14h）
  TG.SB = {
    hp: 360, spd: 17, gold: 60, lifeDmg: 3, atk: 18, armor: [0, 1, 2, 3, 3],   // 依區域的護甲
    every: { summon: 9, guard: 10, dash: 9, heal: 10 }, first: 4,
    // 12-09 第二大陸五區招牌招式（取代 12-08 的 drain 吸塔能量／stealth 隱身）：
    //   windT＝蓄力預告秒數（這段時間答對任何一題＝打斷，魔王暈 stunT 秒不能走）；every＝從開始蓄力到下一招的秒數；first＝第二大陸魔王第一招（等登場橫幅播完）
    //   deg＝這次不出題（先答題守城中、或這關情境題量用完）：效果時間 ×degMul，可以點魔王花 ⚡cost 打斷／解除
    //   tide 漲潮：T 秒內魔王每秒回 self、半徑 r 內的怪每秒回 near（最大血量比例；城門下 ×gateMul）
    //   sand 流沙：蓄力時圈住離魔王最近的塔（半徑 r 內最多 max 座），生效後停火 T 秒
    //   gust 狂風：全場的怪速度 ×mul，T 秒
    //   crystal 晶盾：吸收 hp×最大血量的傷害，最多撐 T 秒
    //   shadow 暗影：隱身 T 秒（城門下 gateT 秒），塔、英雄打不到
    sig: { windT: 3.5, stunT: 1.2, every: 11, first: 6, degMul: 0.6, cost: 2,
      tide: { T: 6, self: 0.025, near: 0.04, r: 90, gateMul: 0.5 },
      sand: { T: 6, r: 60, max: 3 },
      gust: { T: 5, mul: 2 },
      crystal: { T: 8, hp: 0.18 },
      shadow: { T: 7, gateT: 2.5 } },
    summonMax: 4, summonN: 3, summonBack: 70, guardT: 3, guardMul: 0.3, dashT: 2.2, dashMul: 2, dashMulFly: 1.4, healSelf: 0.08, healNear: 0.06, healR: 60,
    // 11-25 晚 守城門（engine.js 敵人移動段）：魔王走到終點前 gateD 停下，每 gateEvery 秒扣 1 命（超大魔王 gateEverySuper），打倒才過關；
    //   打倒給金幣，停點距終點的距離由各關地圖指定；停在城門時護甲歸零。
    gateD: 40, gateEvery: 2, gateEverySuper: 1.5, killGold: 40, killGoldSuper: 80
  };
  TG.SUPER_BOSS_HP = 1.0;   // 超大魔王血量倍率（舊的單一值，保留相容）
  // 每關魔王（st.bossType 那隻）血量倍率（11-25 晚，守城門後要打得死；只乘魔王本身，小怪不動；不看答對率）
  TG.BOSS_HP_K = [1, 0.45, 0.5, 0.25, 0.6, 0.25, 0.21, 0.32, 1, 0.22, 0.15, 0.15, 0.15, 0.2, 0.35, 0.16, 0.1, 0.4, 0.25, 0.15, 0.15, 0.25];
  // 第二大陸沒列＝用對照關。12-08 平衡（4 種子全對機器人）：第 37 關天馬王、第 42 關提燈貓、第 44 關暮影星皇守城門打不死（全對 0～50%），魔王血量改成對照關的 ×0.5／×0.4／×0.6；第 40 關（全對 75%）×0.6
  TG.BOSS_HP_K[36] = TG.BOSS_HP_K[14] * 0.5; TG.BOSS_HP_K[39] = TG.BOSS_HP_K[17] * 0.6; TG.BOSS_HP_K[41] = TG.BOSS_HP_K[19] * 0.4; TG.BOSS_HP_K[43] = TG.BOSS_HP_K[21] * 0.6;
  // 12-09 三家評測 C：第 25 關珍珠水母后（會飛、會回血）原本沒列 → 繼承第 3 關地面怪的 0.50（其他飛行魔王 0.10～0.25）；C2_HP_ADJ[25]＝0.42 其實有乘到牠。
  //   明確設成對照關 ×0.8（0.40，GPT 案）；Gemini 案（0.20＋C2_HP_ADJ[25] 0.42→1.00）四主角模擬法師 65%／80% 首過率掉到 17%／50%、騎士 65% 100→83%，不採用
  TG.BOSS_HP_K[24] = TG.BOSS_HP_K[2] * 0.8;
  TG.gateDist = s => s && s.map && s.map.gateD !== undefined ? s.map.gateD : TG.SB.gateD;
  TG.gateEvery = (s, e) => (TG.isSuperBoss(s, e) ? TG.SB.gateEverySuper : TG.SB.gateEvery);
  TG.isGateBoss = (s, e) => !!(s && s.stage && e && e.type === s.stage.bossType && TG.ENEMIES[e.type] && TG.ENEMIES[e.type].boss);
  TG.MECH_NAME = { summon: "叫小怪", guard: "護盾", dash: "衝刺", heal: "回血", tide: "漲潮", sand: "流沙", gust: "狂風", crystal: "晶盾", shadow: "暗影隱身" };
  TG.SB_SIG = { tide: 1, sand: 1, gust: 1, crystal: 1, shadow: 1 };   // 招牌招式（要蓄力、答題打斷）
  if (TG.ENERGY_COST && TG.ENERGY_COST.sbBreak == null) TG.ENERGY_COST.sbBreak = TG.SB.sig.cost;
  // 招牌招式在這隻魔王身上叫什麼（STAGE_BOSS 的 sk 是牠第一招的專屬名字；其他招用通用名）
  TG.sbSkillName = (type, m) => { for (const k in TG.STAGE_BOSS) { const d = TG.STAGE_BOSS[k]; if (d.id === type) return d.sk && d.mechs && d.mechs[0] === m ? d.sk : TG.MECH_NAME[m] || m; } return TG.MECH_NAME[m] || m; };
  // 第二大陸區域大魔王：血量、護甲、金幣照對照區的區域魔王（第一大陸 Be 巨人／樹妖／九頭蛇／巫妖／魔龍），BOSS_HP_K 才對得上
  const SUPER_LIKE = ["beGiant", "treant", "hydra", "lich", "dragonKing"];

  // 登錄怪物資料、把關卡魔王掛到關卡上（st.bossType；st.boss 仍是 false＝不是魔王關，世界地圖、簡報照舊分辨）
  for (const k in TG.STAGE_BOSS) {
    // 11-25 晚：原型怪不在（例：只載 engine＋stageboss、沒載 creatures 的祭司）也照登錄——魔王數值都來自 TG.SB，原型只決定畫法與會不會飛
    //   （原本 !b 就略過，node 單獨載入時第 12、20 關沒有魔王，模擬和瀏覽器不一樣）
    const d = TG.STAGE_BOSS[k], st = TG.STAGES[+k], b = TG.ENEMIES[d.base] || {};
    if (!st || (st.boss && !d.super)) continue;
    const mech = d.mech || (d.mechs && d.mechs[0]);
    const E = TG.ENEMIES[d.id] = { name: d.name, em: "👑", hp: TG.SB.hp, spd: TG.SB.spd, armor: TG.byRegion(TG.SB.armor, st.r) || 0, gold: TG.SB.gold, lifeDmg: TG.SB.lifeDmg, atk: TG.SB.atk,
      boss: true, sb: mech, sbBase: d.base, fly: !!b.fly, mech: "sb_" + mech };
    if (d.mechs) E.mechs = d.mechs.slice();
    if (d.super) {   // 區域大魔王：數值照對照區的區域魔王；換掉區域的 boss（finishStages 重跑也對）
      const L = TG.ENEMIES[SUPER_LIKE[TG.regionLike(st.r)]] || TG.ENEMIES.boss || {};
      Object.assign(E, { hp: L.hp || 800, spd: L.spd || 14, armor: L.armor || 3, gold: L.gold || 150, lifeDmg: L.lifeDmg || 5, atk: L.atk || 30, superB: true });
      TG.REGIONS[st.r].boss = d.id; st.bossType = d.id;
    } else { st.bossType = d.id; st.sboss = d.id; }
  }
  TG.bossMechs = type => { const b = TG.ENEMIES[type]; return !b || !b.sb ? [] : (b.mechs || [b.sb]); };
  TG.isStageBoss = type => !!(TG.ENEMIES[type] && TG.ENEMIES[type].sb);
  TG.isSuperBoss = (s, e) => !!(s && s.stage && s.stage.boss && e && TG.ENEMIES[e.type] && TG.ENEMIES[e.type].boss && e.type === s.stage.bossType);

  // 兩招的魔王（第二大陸）輪流放：第 1 次放 mechs[0]、第 2 次 mechs[1]…
  const nextMech = (b, e) => b.mechs && b.mechs.length > 1 ? b.mechs[(e.sbN || 0) % b.mechs.length] : b.sb;
  TG.sbNextMech = (e) => { const b = TG.ENEMIES[e.type]; return b && b.sb ? nextMech(b, e) : null; };
  function cast(s, e) {
    const b = TG.ENEMIES[e.type], C = TG.SB, m = nextMech(b, e);
    e.sbN = (e.sbN || 0) + 1;
    if (TG.SB_SIG[m]) {   // 第二大陸招牌招式：先蓄力
      if (startWind(s, e, m)) return;
      if (b.mechs.length > 1 && !s._sbRetry) { s._sbRetry = 1; try { cast(s, e); } finally { s._sbRetry = 0; } }   // 場上沒塔可圈的流沙：直接換下一招（原本空放但照樣輪過去）
      return;
    }
    if (m === "summon") {
      const d = TG.STAGE_BOSS[s.stage ? s.stage.i : -1] || {}, n = d.n || C.summonN, t = d.minion || "mini";
      e.sbSumN = (e.sbSumN || 0) + 1;   // 叫小怪的次數（單招魔王＝sbN，同舊制）
      if (e.sbSumN > C.summonMax || !TG.ENEMIES[t]) return;
      // 12-09：第二大陸魔王在城門下叫的小怪從後面一段路冒出來（原本貼著魔王生、離城門 54～90，1.5～2.5 秒就進城）；第一大陸照舊
      const back = b.mechs && e.atGate ? C.summonBack : 6, gap = b.mechs && e.atGate ? 14 : 9;
      for (let i = 0; i < n; i++) TG._spawn(s, t, { r: e.r, d: Math.max(0, e.d - back - i * gap) });
    } else if (m === "guard") e.sbGuardT = C.guardT;
    else if (m === "dash") e.sbDashT = C.dashT;
    else if (m === "heal") {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * C.healSelf);
      for (const o of s.enemies) if (o !== e && H(o.x - e.x, o.y - e.y) < C.healR) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * C.healNear);
    }
    s.events.push({ k: "sbMech", e, mech: m, n: e.sbN });
  }

  // ───── 12-09 第二大陸招牌招式：蓄力（預告）→ 生效；答對任何一題＝打斷（蓄力中）或解除（生效中）
  const SG = () => TG.SB.sig;
  const live = (s, e) => s.enemies.indexOf(e) >= 0;
  // 流沙要圈的塔：離魔王最近、還在打的塔，再加它半徑 r 內的塔（最多 max 座）。沒有塔＝不放
  TG.sbSandPick = (s, e) => {
    const C = SG().sand, ok = t => !(TG.TOWERS[t.type] || {}).energy && !(t.drainT > 0) && !(t.sealT > 0);
    const pool = (s.towers || []).filter(ok).sort((a, b) => H(a.x - e.x, a.y - e.y) - H(b.x - e.x, b.y - e.y));
    if (!pool.length) return [];
    const c = pool[0];
    return pool.filter(t => H(t.x - c.x, t.y - c.y) <= C.r).slice(0, C.max);
  };
  // 這次不出題（先答題守城中、或情境題量用完）：效果短一點，可以花能量打斷
  const degNow = s => !(TG.qSituOk ? TG.qSituOk(s, "fill") : true);
  function startWind(s, e, m) {
    const C = SG();
    let tw = null;
    if (m === "sand") { tw = TG.sbSandPick(s, e); if (!tw.length) return false; }
    const deg = degNow(s);
    e.sbWindId = (e.sbWindId || 0) + 1;
    e.sbWind = { m, t: C.windT, T: C.windT, id: e.sbWindId, deg, tw: tw ? tw.map(t => t.id) : null };
    s.events.push({ k: "sbWind", e, eid: e.id, mech: m, id: e.sbWindId, deg, tw: e.sbWind.tw, sk: TG.sbSkillName(e.type, m) });
    return true;
  }
  function fireSig(s, e, w) {
    const C = SG(), m = w.m, k = w.deg ? C.degMul : 1;
    e.sbSig = { m, id: w.id, deg: w.deg };
    if (m === "tide") e.sbTideT = C.tide.T * k;
    else if (m === "sand") {
      const tws = (s.towers || []).filter(t => w.tw.includes(t.id));
      for (const t of tws) t.drainT = Math.max(t.drainT || 0, C.sand.T * k);
      e.sbSandIds = tws.map(t => t.id);
    } else if (m === "gust") { s.sbGustT = C.gust.T * k; s.sbGustBy = e.id; }
    else if (m === "crystal") { e.sbCrystal = e.sbCrystalMax = e.maxHp * C.crystal.hp; e.sbCrystalT = C.crystal.T * k; }
    else if (m === "shadow") e.sbStealthT = (e.atGate ? C.shadow.gateT : C.shadow.T) * k;
    s.events.push({ k: "sbMech", e, mech: m, n: e.sbN, sig: true, deg: w.deg, tws: m === "sand" ? e.sbSandIds.slice() : undefined });
  }
  // 這隻魔王的招牌招式還在生效嗎
  const sigOn = (s, e) => !!(e.sbSig && ((e.sbSig.m === "tide" && e.sbTideT > 0) || (e.sbSig.m === "sand" && (s.towers || []).some(t => (e.sbSandIds || []).includes(t.id) && t.drainT > 0)) ||
    (e.sbSig.m === "gust" && s.sbGustT > 0 && s.sbGustBy === e.id) || (e.sbSig.m === "crystal" && e.sbCrystal > 0) || (e.sbSig.m === "shadow" && e.sbStealthT > 0)));
  TG.sbSigOn = sigOn;
  function endSig(s, e) {
    const m = e.sbSig && e.sbSig.m;
    if (m === "tide") e.sbTideT = 0;
    else if (m === "sand") { for (const t of s.towers || []) if ((e.sbSandIds || []).includes(t.id)) t.drainT = 0; e.sbSandIds = null; }
    else if (m === "gust") { if (s.sbGustBy === e.id) s.sbGustT = 0; }
    else if (m === "crystal") { e.sbCrystal = 0; e.sbCrystalT = 0; }
    else if (m === "shadow") e.sbStealthT = 0;
    e.sbSig = null;
    return m;
  }
  // 反制：蓄力中＝打斷（招式不放，魔王暈 stunT 秒）；生效中＝立刻解除。how＝"answer"（答對題目）／"energy"（花能量）。回傳有沒有反制到
  TG.sbCounter = function (s, e, how) {
    if (!e || !live(s, e)) return false;
    if (e.sbWind) {
      const m = e.sbWind.m; e.sbWind = null; e.sbStunT = SG().stunT;
      s.events.push({ k: "sbBreak", e, eid: e.id, mech: m, phase: "wind", how });
      return true;
    }
    if (sigOn(s, e)) {
      const m = endSig(s, e);
      if (m === "shadow") s.events.push({ k: "sbReveal", e, why: how === "energy" ? "energy" : "answer" });
      s.events.push({ k: "sbBreak", e, eid: e.id, mech: m, phase: "active", how });
      return true;
    }
    return false;
  };
  TG.sbCanBreak = (s, e) => !!(e && (e.sbWind || sigOn(s, e)));
  // 花能量打斷（先答題守城中、或不想等題目時）。回傳 false＝沒有可打斷的招或能量不夠
  TG.sbBreakPay = function (s, eid) {
    const e = s.enemies.find(x => x.id === eid);
    if (!TG.sbCanBreak(s, e)) return false;
    const n = TG.energyCost ? TG.energyCost("sbBreak", s) : SG().cost;
    if (!TG.canSpend(s, n) || !TG.spendEnergy(s, n, "sbBreak")) return false;
    return TG.sbCounter(s, e, "energy");
  };
  // 畫面端出的「打斷魔王」題：照一般作答記帳（kind mcq、src sbBreak）；答對時 onAnswer 會打斷場上所有魔王的招牌招式
  TG.sbAnswer = (s, ok, info) => TG.answerResult(s, !!ok, Object.assign({}, info || {}, { kind: "mcq", src: "sbBreak" }));

  TG.sbHidden = e => !!(e && e.sbStealthT > 0);
  TG.registerMod({
    name: "stageboss",
    onSpawn(s, e) {
      const b = TG.ENEMIES[e.type]; if (!b || !b.boss) return;
      if (b.sb) e.mechT = b.mechs && TG.SB_SIG[b.mechs[0]] ? TG.SB.sig.first : TG.SB.first;   // 第二大陸：等登場橫幅播完才開始蓄力
      if (TG.isGateBoss(s, e)) e.sbGate = true;   // 守城門（engine.js）
      if (b.sb || TG.isSuperBoss(s, e)) s.events.push({ k: "sbIntro", e, super: !b.sb || !!b.superB });
    },
    onKill(s, e) {
      if (e.sbSig && e.sbSig.m === "gust" && s.sbGustBy === e.id) s.sbGustT = 0;   // 放狂風的魔王倒了，風就停
      if (e.sbSig && e.sbSig.m === "sand") for (const t of s.towers || []) if ((e.sbSandIds || []).includes(t.id)) t.drainT = 0;
      if (!e.sbGate) return;
      const sup = TG.isSuperBoss(s, e), g = sup ? TG.SB.killGoldSuper : TG.SB.killGold;
      s.gold += g; s.sbKilled = (s.sbKilled || 0) + 1;
      s.events.push({ k: "sbKill", e, super: sup, gold: g });
    },
    bossMech(s, e) {
      const b = TG.ENEMIES[e.type]; if (!b || !b.sb) return;
      if (e.sbWind || sigOn(s, e)) { e.mechT = 1; return; }   // 上一招還沒結束：等一下
      const m = nextMech(b, e);
      e.mechT = TG.SB_SIG[m] ? TG.SB.sig.every : TG.SB.every[m] || 10;
      // 11-25 晚：在城門攻城時不放護盾／衝刺／回血（回血魔王在城門邊補血，城門邊只有 2～3 座塔，全對也打不死）；兩招魔王跳過這招輪到下一招
      //   12-09：第二大陸招牌招式城門下照放（有預告、答對就打斷；漲潮回血減半、隱身時間縮短）
      if (e.atGate && m !== "summon" && !TG.SB_SIG[m]) { if (b.mechs) { e.sbN = (e.sbN || 0) + 1; e.mechT = 3; } return; }
      cast(s, e);
    },
    beforeUpdate(s, dt) {
      const C = SG();
      for (const e of s.enemies) {
        if (e.sbGuardT > 0) e.sbGuardT -= dt; if (e.sbDashT > 0) e.sbDashT -= dt;
        if (e.sbStunT > 0) e.sbStunT -= dt;
        if (e.sbStealthT > 0 && (e.sbStealthT -= dt) <= 0) { e.sbStealthT = 0; s.events.push({ k: "sbReveal", e, why: "time" }); }
        if (e.sbWind && (e.sbWind.t -= dt) <= 0) { const w = e.sbWind; e.sbWind = null; fireSig(s, e, w); }
        if (e.sbTideT > 0) {
          e.sbTideT -= dt;
          const g = e.atGate ? C.tide.gateMul : 1;
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * C.tide.self * g * dt);
          for (const o of s.enemies) if (o !== e && H(o.x - e.x, o.y - e.y) < C.tide.r) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * C.tide.near * g * dt);
        }
        if (e.sbCrystalT > 0 && (e.sbCrystalT -= dt) <= 0) { e.sbCrystalT = 0; if (e.sbCrystal > 0) { e.sbCrystal = 0; s.events.push({ k: "sbShatter", e, why: "time" }); } }
      }
      if (s.sbGustT > 0) s.sbGustT = Math.max(0, s.sbGustT - dt);
      for (const t of s.towers || []) if (t.drainT > 0) t.drainT = Math.max(0, t.drainT - dt);
    },
    // 隱身：塔、英雄都打不到；答對任何一題就現形
    targetable(e) { if (e.sbStealthT > 0) return false; },
    heroBlock(h, e) { if (e.sbStealthT > 0) return false; },
    enemyMove(s, e) { if (e.sbStunT > 0) return false; },   // 被打斷：暈一下
    onAnswer(s, correct) {
      if (!correct || !s.waveActive) return;
      for (const e of s.enemies.slice()) if (TG.sbCanBreak(s, e)) TG.sbCounter(s, e, "answer");
    },
    damageTaken(d, e, s) {
      if (e.sbGuardT > 0) d *= TG.SB.guardMul;
      if (e.sbCrystal > 0 && d > 0) {
        const a = Math.min(d, e.sbCrystal); e.sbCrystal -= a; d -= a;
        if (e.sbCrystal <= 1e-6) { e.sbCrystal = 0; e.sbCrystalT = 0; if (s) s.events.push({ k: "sbShatter", e, why: "dmg" }); }
      }
      return d;
    },
    enemySpeed(v, e, s) {
      if (e.sbDashT > 0) v *= TG.ENEMIES[e.type].fly ? TG.SB.dashMulFly : TG.SB.dashMul;   // 11-25 晚：會飛的魔王英雄擋不住，衝刺只 ×1.4（關係詞蝙蝠王原本 0／15 被打倒）
      if (s && s.sbGustT > 0) v *= SG().gust.mul;
      return v;
    },
    enemyHpMul(mul, type, s) {
      if (!s || !s.stage || type !== s.stage.bossType) return mul;
      const k = TG.byStage(TG.BOSS_HP_K, s.stage); mul *= k === undefined ? 1 : k;   // 三大陸：沒有這關＝用對照關
      if (s.sprint) return mul * 0.42;
      // 區域魔王的戰前挑戰只影響本局魔王本身，重生的小怪及其他關卡不變。
      const lesson = s.bossLessonPct === 10 || s.bossLessonPct === 5 ? s.bossLessonPct : 0;
      return s.stage.boss ? mul * TG.SUPER_BOSS_HP * (1 - lesson / 100) : mul;
    },
    // ───── 模擬測試（regression.js）：看到「打斷魔王」題後 4～8 秒作答（和一般打法答一題的秒數一樣）；不出題（deg）時能量夠就點魔王花能量打斷
    botEvent(s, ev, yes, rng) {
      if (ev.k !== "sbWind") return;
      const q = s._sbBot = s._sbBot || [];
      if (!ev.deg) q.push({ t: s.time + 4 + rng() * 4, eid: ev.eid, ans: true });
      else if (TG.SB_BOT.pay) q.push({ t: s.time + 1 + rng() * 2, eid: ev.eid, ans: false });
    },
    botAct(s, yes) {
      if (!s._sbBot || !s._sbBot.length) return;
      const due = s._sbBot.filter(x => x.t <= s.time); s._sbBot = s._sbBot.filter(x => x.t > s.time);
      for (const x of due) {
        const e = s.enemies.find(o => o.id === x.eid);
        if (x.ans) TG.sbAnswer(s, yes(), { try: 1, qk: "fill", sec: 5 });   // 題目照樣答（魔王倒了也算練習）
        else if (e && TG.sbCanBreak(s, e)) TG.sbBreakPay(s, x.eid);
      }
    }
  });
  TG.SB_BOT = { pay: true };
  if (typeof module !== "undefined") module.exports = TG;
})(typeof window !== "undefined" ? window : globalThis);
