// 外掛：gear（引擎端，node 可載入）— 裝備、文法徽章、星星天賦（DESIGN.md §八）
// 規格見 mods/README.md。畫面在 mods/gear.ui.js；測試在 test/gear.test.js。
//
// 開局參數（UI 的 opts 掛勾或模擬的 botOpts 放進來）：
//   opts.gear    ＝ ["sword","plate","ring"]   已裝在主角身上的裝備（每格最多 1 件；11-29 起四位主角都能用，同一份裝備換主角不用重打造）
//   opts.talents ＝ ["gold","learn",...]        已學會的天賦
// 局內狀態：s.gearOn（{id:1}）、s.talentsOn（{id:1}）、s.gSwordT（時態之劍剩幾秒）、s.gGuard（守護結界還在不在）
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  const H = Math.hypot;

  // ═════════ 資料表
  // 時態之劍認得的文法點：be 過去、一般過去、進行式、完成式；v3 第 1 批加 do/does/did（G21）、未來式（G25）、過去進行式（G26）
  const TENSE = ["G02", "G04", "G05", "G11", "G21", "G25", "G26"];
  TG.GEAR_TENSE = TENSE;
  TG.GEAR_SLOTS = [
    { id: "weapon", name: "武器", em: "🗡️" },
    { id: "armor", name: "防具", em: "🛡️" },
    { id: "acc", name: "飾品", em: "💍" }
  ];
  // req：需要「任一個」列出的徽章（null＝不用徽章）；reqText 是畫面上的簡短說明
  TG.GEAR = {
    dagger: { slot: "weapon", name: "連擊匕首", em: "🗡️", cost: 4, req: null,
      desc: "連對 3 題以上時，英雄攻擊速度加倍；答錯就恢復原速。" },
    sword:  { slot: "weapon", name: "時態之劍", em: "⚔️", cost: 8, req: TENSE, reqText: "過去式、進行式、完成式或未來式",
      desc: "答對時態題（過去式、進行式、完成式、未來式），英雄攻擊 ×2，持續 10 秒。" },
    spear:  { slot: "weapon", name: "片語長槍", em: "🔱", cost: 8, req: ["G14", "片語"], reqText: "片語動詞或綜合片語",
      desc: "英雄攻擊距離變長，還能刺到飛在空中的蝙蝠。" },
    plate:  { slot: "armor", name: "文法盔甲", em: "🛡️", cost: 5, req: null,
      desc: "英雄受到的傷害減半，但是走路變慢。" },
    cloak:  { slot: "armor", name: "復活斗篷", em: "🧥", cost: 7, req: ["G01", "G03"], reqText: "be 動詞或第三人稱單數",
      desc: "英雄倒下 4 秒就復活（原本 10 秒），復活時張開 2 秒盾牆。" },
    thorn:  { slot: "armor", name: "荊棘甲", em: "🌵", cost: 9, req: ["G06", "G07", "G08", "G10"], reqText: "助動詞、比較級、最高級或時間介系詞",
      desc: "怪物打英雄時會被刺傷；英雄擋越多怪，刺得越多。" },
    amulet: { slot: "acc", name: "片語護符", em: "📿", cost: 6, req: null,
      desc: "片語題的作答時間多 5 秒。" },
    glove:  { slot: "acc", name: "字盾手套", em: "🧤", cost: 5, req: null,
      desc: "字盾變弱：還沒破盾的字盾騎士和魔龍，也會多受 60% 傷害。" },
    ring:   { slot: "acc", name: "關係戒指", em: "💍", cost: 10, req: ["G13", "G12"], reqText: "關係代名詞或被動語態",
      desc: "英雄每次攻擊，都會連鎖打到旁邊 1 隻怪。" }
  };
  // 裝備升星（11-21 第二刀 P2-14：裝備約 15 關就全打造完，之後碎片沒用 → 碎片可以把已打造的裝備升到 ★2、★3）
  //   費用：升 ★2＝打造價、升 ★3＝打造價 ×2（9 件全升滿共 186 碎片＝打造全部 62 的三倍；連打造共 248）。效果見 TG.gearK 與各效果的程式。
  TG.GEAR_STAR_MAX = 3;
  TG.GEAR_SHARDS_MAX = 9999;   // 碎片上限（全部打造＋升滿約 248；存檔壞掉時夾住）
  const STAR_TXT = {
    dagger: ["攻速 ×2.2", "攻速 ×2.5"], sword: ["持續 13 秒", "持續 16 秒"], spear: ["攻擊距離 50", "攻擊距離 56"],
    plate: ["傷害減 58%", "傷害減 66%"], cloak: ["3 秒復活", "2 秒復活"], thorn: ["反傷 ×1.3", "反傷 ×1.6"],
    amulet: ["片語題多 7 秒", "片語題多 9 秒"], glove: ["多受 80% 傷害", "多受 100% 傷害"], ring: ["連鎖傷害 80%", "連鎖傷害 100%"]
  };
  for (const id of Object.keys(TG.GEAR)) TG.GEAR[id].star = STAR_TXT[id] || [];
  // 天賦：tier 1 直接學；tier 2 要先學 need 指定的第 1 層
  TG.TALENTS = {
    gold:   { tier: 1, cost: 3, name: "軍費", em: "💰", desc: "開局多 50 金幣。" },
    wall:   { tier: 1, cost: 3, name: "城牆", em: "🏰", desc: "城堡多 2 條命。" },
    // v3：充能＝開局送「答對 1 題」的能量（引擎 ENERGY_GAIN.first：空殼 1、目標 2），說明跟著數值走
    charge: { tier: 1, cost: 3, name: "充能", em: "⚡", get desc() { return "開局就有 " + TG.talentChargeE() + " 格能量（＝答對 1 題）。"; } },
    eye:    { tier: 1, cost: 3, name: "鷹眼", em: "🎯", desc: "所有塔的射程 +5%。" },
    // v3：升級不再當場答題 → 錯中學改成「答錯後的下一題答對多 1 格能量」（答錯本來就不扣任何東西）
    learn:  { tier: 2, cost: 5, need: "gold", name: "錯中學", em: "📘", desc: "答錯之後，下一題答對多拿 1 格能量。" },
    guard:  { tier: 2, cost: 5, need: "wall", name: "守護結界", em: "✨", desc: "每關第一隻衝進城堡的怪不扣命。" },
    revive: { tier: 2, cost: 5, need: "wall", name: "快速復活", em: "💫", desc: "英雄倒下 6 秒就復活（原本 10 秒）。" },
    surge:  { tier: 2, cost: 5, need: "charge", name: "能量回流", em: "🔋", desc: "每次召喚完，退回 1 格能量。" },
    pierce: { tier: 2, cost: 5, need: "eye", name: "破盾之眼", em: "👁️", desc: "字盾騎士更弱：還沒破盾也多受 30% 傷害。" },
    // 第 3 層（11-22 老闆核准）：完美打法約第 14 關就學完 1、2 層（37 星），剩 29 星沒用 → 高階天賦。
    //   要先學 need 指定的第 2 層，而且「累積星數」（各關最高星數加總）要到 minStars 才開放。
    //   5 個共 29 星＋1、2 層 37 星＝66＝22 關全三星才能全部學滿；門檻 42～60 ≈ 完美打法第 14～20 關。
    //   效果都和答題綁在一起（復仇題、大招題、拼字、詞彈、連對），不是單純加數值。
    // v3（第 8b 組）：復仇筆記／大招專注／八連共鳴改成能量與騎士怒氣版本（id 不變，存檔不用動）
    notes:  { tier: 3, cost: 5, need: "learn",  minStars: 42, name: "復仇筆記", em: "📝", desc: "復仇題（之前答錯的題再出現）答對，多拿 2 格能量（能量滿了改拿 10 金幣）。" },
    focus:  { tier: 3, cost: 6, need: "revive", minStars: 46, name: "大招專注", em: "🎯", desc: "主角的詠唱題多 3 秒作答；詠唱答對後，下一次絕招可以提早 5 秒放。" },
    chain:  { tier: 3, cost: 6, need: "pierce", minStars: 50, name: "拼字連破", em: "🛡️", desc: "拼對字盾時，旁邊最近的另一隻字盾騎士也一起破盾（魔王除外）。" },
    quake:  { tier: 3, cost: 6, need: "guard",  minStars: 55, name: "詞彈震波", em: "💥", desc: "詞彈第一次就點對時，打中的地方震開：旁邊的怪受傷、變慢 2 秒。" },
    reso:   { tier: 3, cost: 6, need: "surge",  minStars: 60, name: "八連共鳴", em: "🔆", desc: "連對每到 8 題，馬上多 2 格能量（召喚獸更快能再叫）。" }
  };
  TG.TALENT_TIERS = 3;

  // ═════════ 三大陸第 3 批（12-08）：暮影裝備 9 件＋專屬武器 4 把＋暮影碎片＋天賦第 4 層（規格＝成長延伸規格.md 第 4、5 節、gear_c2.json、talents_t4.json）
  //   原本 9 件（晨星系列）的價錢、星數、效果完全不變；新裝備用「暮影碎片」打造、最高 ★5。
  //   暮影碎片只在第二大陸起的關卡掉；晨星碎片可以 4:1 換，每天最多換 10 枚。
  Object.assign(TG.GEAR, {"duskblade":{"series":"dusk","slot":"weapon","name":"暮影雙刃","em":"🗡️","cost":10,"starMax":5,"currency":"dusk","req":null,"desc":"打字題或拼字破盾答對：存 6 下強化普攻（×1.5，下一波開打照樣能用；最多存 12 下）。","v":{"mul":[1.5,1.6,1.7,1.8,1.9],"hits":6,"cap":12},"star":["普攻 ×1.6","普攻 ×1.7","普攻 ×1.8","普攻 ×1.9"]},"tidehalberd":{"series":"dusk","slot":"weapon","name":"潮汐長戟","em":"🔱","cost":10,"starMax":5,"currency":"dusk","req":["G14","G27"],"reqText":"片語動詞或連接詞（銅牌以上）","desc":"攻擊距離 +14、打得到飛行怪；答對題目後 3 秒（片語題 6 秒），普攻同時刺到後面 1 隻（0.6 倍）。","v":{"range":[14,16,18,20,22],"pierceMul":[0.6,0.65,0.7,0.75,0.8],"t":6,"tAny":3},"star":["距離 +16、穿刺 65%","距離 +18、穿刺 70%","距離 +20、穿刺 75%","距離 +22、穿刺 80%"],"ranged":{"range":[14,16,18,20,22],"flyDmg":[0.2,0.24,0.28,0.32,0.36]}},"starhammer":{"series":"dusk","slot":"weapon","name":"星墜戰鎚","em":"🔨","cost":12,"starMax":5,"currency":"dusk","req":["G11","G12","G26"],"reqText":"完成式、被動語態或過去進行式（銅牌以上）","desc":"每第 4 下普攻落下星墜，打半徑 30 內地面怪 1.2 倍（不算爆擊、不連鎖）。","v":{"every":[4,4,4,3,3],"mul":[1.2,1.3,1.4,1.3,1.4],"r":30},"star":["星墜 1.3 倍","星墜 1.4 倍","每第 3 下、1.3 倍","每第 3 下、1.4 倍"],"ranged":{"note":"遠程主角同效果（星墜落在目標位置）"}},"duskmail":{"series":"dusk","slot":"armor","name":"暮影鎧","em":"🛡️","cost":12,"starMax":5,"currency":"dusk","req":null,"desc":"主角受到的傷害 −40%，不會變慢（文法盔甲會變慢）。","v":{"damageTaken":[0.6,0.56,0.52,0.48,0.45]},"star":["減傷 44%","減傷 48%","減傷 52%","減傷 55%"],"ranged":{"dmg":[0.12,0.14,0.16,0.18,0.2],"text":"遠程主角：普攻傷害 +12%（★5 +20%）"}},"crystalmirror":{"series":"dusk","slot":"armor","name":"水晶鏡甲","em":"💎","cost":10,"starMax":5,"currency":"dusk","req":["G07","G08","G29"],"reqText":"比較級、最高級或感覺形容詞（銅牌以上）","desc":"怪物打主角時，把那一下的 50% 反射回去；第 4 區水晶洞窟中，反射 ×1.5。","v":{"reflect":[0.5,0.6,0.7,0.8,0.9],"caveMul":1.5},"star":["反射 60%","反射 70%","反射 80%","反射 90%"],"ranged":{"refractChance":[0.2,0.23,0.26,0.29,0.32],"refractMul":0.5,"text":"遠程主角：普攻有 20% 折射打第二隻（0.5 倍，不連鎖）"}},"sandcloak":{"series":"dusk","slot":"armor","name":"流沙斗篷","em":"🧥","cost":9,"starMax":5,"currency":"dusk","req":["G01","G03","G21"],"reqText":"be 動詞、第三人稱或 do／does／did（銅牌以上）","desc":"主角倒下 4 秒復活；每波第一次被怪打到、和復活時，腳下流沙 3 秒，地面怪減速 30%（魔王 ×0.3）。","v":{"revive":[4,3.5,3,2.5,2],"slow":0.3,"t":3,"firstHit":true},"star":["3.5 秒復活","3 秒復活","2.5 秒復活","2 秒復活"],"ranged":{"range":[8,9,10,11,12],"text":"遠程主角：攻擊距離 +8（★5 +12）"}},"nightlantern":{"series":"dusk","slot":"acc","name":"點燈提燈","em":"🏮","cost":8,"starMax":5,"currency":"dusk","req":null,"desc":"答對題目讓隱形刺客現形時，多現形 2 秒（刺客越多越好用）；迷霧、夜晚關卡的主角光圈 +30%。","v":{"lightR":[0.3,0.35,0.4,0.45,0.5],"revealAdd":[2,2,3,3,4]},"star":["光圈 +35%","光圈 +40%、現形 +3 秒","光圈 +45%","光圈 +50%、現形 +4 秒"]},"skycompass":{"series":"dusk","slot":"acc","name":"浮島羅盤","em":"🧭","cost":9,"starMax":5,"currency":"dusk","req":null,"desc":"打字題會先告訴你答案有幾個字母；打字題或拼字破盾答對 +8 金幣（每關最多 8 次）。","v":{"gold":[8,10,12,14,16],"perStage":8,"lenHint":true},"star":["+10 金幣","+12 金幣","+14 金幣","+16 金幣"]},"tidehourglass":{"series":"dusk","slot":"acc","name":"潮汐沙漏","em":"⏳","cost":20,"starMax":5,"currency":"dusk","req":null,"desc":"復仇題（之前答錯的題）答對：多 1 格能量（滿了改 10 金幣）；每關最多 6 次。","v":{"energy":[1,1,1,2,2],"goldIfFull":[10,12,14,16,18],"perStage":[6,7,8,8,9]},"star":["滿了改 12 金、7 次","滿了改 14 金、8 次","多 2 格能量","多 2 格、9 次"]},"excl_knight":{"series":"exclusive","slot":"weapon","name":"暮光誓約劍","em":"⚔️","cost":20,"starMax":5,"currency":"dusk","req":null,"hero":"knight","unlock":{"stageCleared":37,"text":"打倒第二大陸第 3 區魔王（第 37 關）"},"desc":"盾牆、時態三連斬、Be 之怒打中的怪，之後 5 秒受到騎士普攻 +20%、塔的傷害 +8%；答對時態題騎士回 8 點血，其他題回 4 點。","v":{"markDmg":[0.2,0.23,0.26,0.29,0.32],"t":5,"healOnTense":[8,10,12,14,16],"towerMark":[0.08,0.09,0.1,0.11,0.12],"healAnyMul":0.5},"star":["普攻 +23%、塔 +9%","+26%、塔 +10%、時態題回 12","+29%、塔 +11%","+32%、塔 +12%、時態題回 16"]},"excl_elf":{"series":"exclusive","slot":"weapon","name":"星隕長弓","em":"🏹","cost":20,"starMax":5,"currency":"dusk","req":null,"hero":"elf","unlock":{"stageCleared":37,"text":"打倒第二大陸第 3 區魔王（第 37 關）"},"desc":"答對片語題，或每答對 2 題其他題，下一支箭變成星隕箭：1.8 倍並穿透整條直線（每 5 秒最多 1 次，算爆擊，和其他爆擊取大）。","v":{"mul":[1.8,1.95,2.1,2.25,2.4],"icd":5,"anyEvery":2},"star":["1.95 倍","2.1 倍","2.25 倍","2.4 倍"]},"excl_mage":{"series":"exclusive","slot":"weapon","name":"永夜霜杖","em":"❄️","cost":20,"starMax":5,"currency":"dusk","req":null,"hero":"mage","unlock":{"stageCleared":37,"text":"打倒第二大陸第 3 區魔王（第 37 關）"},"desc":"冰封、暴風雪、冰晶爆裂的範圍 +12%；被法師減速的怪受到塔的傷害 +8%（全塔、加法，最多 +8%）。","v":{"radiusMul":[1.12,1.14,1.16,1.18,1.2],"towerVsSlowed":[0.08,0.09,0.1,0.11,0.12]},"star":["範圍 +14%","+16%、塔 +10%","+18%","+20%、塔 +12%"]},"excl_sylph":{"series":"exclusive","slot":"weapon","name":"世界樹嫩枝杖","em":"🌿","cost":20,"starMax":5,"currency":"dusk","req":null,"hero":"sylph","unlock":{"stageCleared":37,"text":"打倒第二大陸第 3 區魔王（第 37 關）"},"desc":"每召喚 1 次神獸，樹靈全部回滿血並多撐 2 秒；精靈的普攻纏住時間 1→1.5 秒。","v":{"spiritTimeAdd":[2,2.5,3,3.5,4],"rootT":1.5},"star":["多撐 2.5 秒","多撐 3 秒","多撐 3.5 秒","多撐 4 秒"]}});
  TG.GEAR_C2_IDS = Object.keys(TG.GEAR).filter(id => TG.GEAR[id].series);
  // 12-09 c7 平衡（成長節奏）：原本第 23 關就有三件暮影裝備、第 35 關雙刃 ★5、第 44 關專屬劍 ★4，第二大陸後段沒東西可追。
  //   主力四件打造價 雙刃 8→10、暮影鎧 8→12、潮汐沙漏 13→20、專屬武器 14→20；升星倍率 1／1.5／2／3 → 1／1.5／2.5／4（★4→★5 最貴）；晨星換暮影每天 10→6 枚。
  //   80% 孩子（journey_sim）：第二大陸結束約 專屬劍 ★3、暮影鎧 ★3、沙漏 ★2，★4～★5 留到第三大陸。其他 6 件暮影裝備價錢不變。
  TG.DUSK = { max: 9999, rate: 4, perDay: 6, starUp: [1, 1.5, 2.5, 4],
    drops: { firstClear: 3, perStar: 1, bossFirst: 3, bossReplay: 1, bossReplayPerDay: 3, revenge: 1, revengePerStage: 2, trialFire: 4, iron: 6, giantFirst: [10, 12, 14, 16, 20], giantReplay: 2 } };
  TG.EXCL_UNLOCK = 37;   // 專屬武器：打倒第二大陸第 3 區魔王（第 37 關蒼穹天馬王＝S.prog[36]；12-09 更正：原本寫 33，但第 33 關是天空浮島第 1 關、不是區域魔王）
  Object.assign(TG.TALENTS, {"dusknotes":{"tier":4,"cost":10,"need":"notes","minStars":0,"starPool":"c2","name":"溫故寶庫","em":"📚","desc":"第二大陸關卡中，復仇題（之前答錯的題）答對多 1 枚暮影碎片（每關最多 2 枚，和沙漏、溫故詠唱分開算）。","fx":{"revengeDusk":1,"perStage":2}},"calmbell":{"tier":4,"cost":10,"need":"focus","minStars":8,"starPool":"c2","name":"沉思之鐘","em":"🔔","desc":"打字題（含拼字破盾）第一次就答對，多 1 格能量（每關最多 6 次）。","fx":{"typingFirstEnergy":1,"perStage":6}},"shieldbreak":{"tier":4,"cost":11,"need":"chain","minStars":18,"starPool":"c2","name":"字盾崩解","em":"💥","desc":"拼字破盾時，那隻字盾騎士暈 1 秒（魔王 ×0.3；Be 小怪不受影響）。","fx":{"spellStun":1}},"quakeplus":{"tier":4,"cost":11,"need":"quake","minStars":30,"starPool":"c2","name":"震波共振","em":"🌊","desc":"詞彈震波半徑 48→60、減速 2→3 秒（減速值不變，取最大值）。","fx":{"quakeR":60,"quakeSlowT":3}},"twelve":{"tier":4,"cost":12,"need":"reso","minStars":42,"starPool":"c2","name":"十二連星","em":"🌟","desc":"連對每到 12 題，全塔攻速 +10%、持續 10 秒（全塔攻速池 ≤0.5）。","fx":{"every":12,"towerSpd":0.1,"t":10}},"duskwall":{"tier":4,"cost":12,"need":"guard","minStars":54,"starPool":"c2","name":"暮影城牆","em":"🏯","desc":"城堡多 2 條命；守護結界改成每關前 2 隻衝進城堡的怪不扣命。","fx":{"lives":2,"guardN":2}}});
  TG.TALENT_TIERS = 4;
  // 天賦第 4 層的星星：第二大陸各關最高星數加總（第 1～3 層照舊用第一大陸的星星，兩池分開）
  TG.starPool = (S, c) => { let n = 0; const P = (S && S.prog) || {}; for (const k of Object.keys(P)) { const st = TG.STAGES[k]; if (st && (st.c | 0) === (c | 0) && P[k]) n += P[k].stars || 0; } return n; };
  // 第二大陸局內經濟（economy_c2.json；第一大陸、無盡模式不動）
  TG.ECON_C2 = {"startGold":[200,215,230,245,260],"killGoldMul":[1.15,1.18,1.21,1.24,1.27],"upCostRate":[0.42,0.43,0.44,0.46,0.48],"revengeGold":18,"energyFullGold":12,"c3":{"startGold":300,"killGoldMul":1.27,"upCostRate":0.48}};

  // ═════════ 四位主角的裝備（11-29 開局選主角）
  //   上面 TG.GEAR／TG.TALENTS 的名稱與說明＝騎士（近戰、會擋路）。遠程主角（弓手、法師、森林精靈）不擋路、不會被怪打，
  //   所以「打飛行、減傷、復活、反傷」對他們沒用 → 改成下面的替代效果（k＝裝備星數 − 1）。其他裝備四位一模一樣。
  //   公平原則：三位遠程主角拿到的數字完全相同；加成用百分比或固定距離。
  //   數值照整局模擬校過（11-29，第 7～22 關、一般與九成對機器人，量「只穿這一件」比「完全不穿」多剩幾命）：和騎士同一件、同一格的增益相近
  TG.GEAR_HERO_NAME = {
    elf:   { dagger: "連擊短弓", sword: "時態之弓", spear: "片語長弓" },
    mage:  { dagger: "連擊冰杖", sword: "時態冰杖", spear: "片語長冰杖" },
    sylph: { dagger: "連擊藤杖", sword: "時態藤杖", spear: "片語長藤杖" }
  };
  TG.GEAR_HERO_NAME.elf.duskblade = "暮影雙弩"; TG.GEAR_HERO_NAME.mage.duskblade = "暮影雙杖"; TG.GEAR_HERO_NAME.sylph.duskblade = "暮影雙藤";
  TG.GEAR_HERO_EM = { elf: "🏹", mage: "❄️", sylph: "🌿" };   // 武器的表情圖案
  TG.GEAR_RANGED = {
    spear: { range: [12, 16, 20], fly: [0.20, 0.25, 0.30] },   // 射程加值、普攻打飛行怪多的傷害
    plate: { dmg: [0.12, 0.15, 0.18] },                        // 普攻傷害
    cloak: { range: [6, 8, 10] },                              // 射程加值
    thorn: { splash: [0.35, 0.43, 0.50], r: 26 },              // 普攻打中時，目標旁邊的地面怪受到的傷害比例、範圍
    revive: { cd: 0.96 }                                       // 天賦「快速復活」的替代：出手間隔 ×0.96
  };
  // 這位主角是不是遠程（不擋路）；省略／不認得＝騎士
  TG.gearRanged = hid => { const d = TG.mainDef(hid || "knight"); return !!d && d.role !== "melee"; };
  const pct = v => Math.round(v * 100);
  const RANGED_TEXT = {
    spear: { desc: k => "主角射得更遠（距離 +" + TG.GEAR_RANGED.spear.range[k] + "），普攻打飛行怪的傷害 +" + pct(TG.GEAR_RANGED.spear.fly[k]) + "%。",
      star: k => "距離 +" + TG.GEAR_RANGED.spear.range[k] + "、打飛行 +" + pct(TG.GEAR_RANGED.spear.fly[k]) + "%" },
    plate: { desc: k => "穿上更有力：主角普攻傷害 +" + pct(TG.GEAR_RANGED.plate.dmg[k]) + "%。", star: k => "普攻傷害 +" + pct(TG.GEAR_RANGED.plate.dmg[k]) + "%" },
    cloak: { name: "順風斗篷", desc: k => "順著風出手：主角攻擊距離 +" + TG.GEAR_RANGED.cloak.range[k] + "。", star: k => "距離 +" + TG.GEAR_RANGED.cloak.range[k] },
    thorn: { desc: k => "主角普攻打中怪時，旁邊的地面怪也被刺傷（傷害的 " + pct(TG.GEAR_RANGED.thorn.splash[k]) + "%）。", star: k => "刺傷 " + pct(TG.GEAR_RANGED.thorn.splash[k]) + "%" }
  };
  // 畫面用：某位主角看到的裝備資料 { id, slot, name, em, cost, req, reqText, desc, star:[★2, ★3], alt }。
  //   騎士＝TG.GEAR 原樣。lv（目前星數）只影響替代效果（alt=true）的 desc：數字直接是那一星的
  TG.gearInfo = function (id, hid, lv) {
    const g = TG.GEAR[id]; if (!g) return null;
    const o = Object.assign({ id, alt: false }, g);
    if (g.series) {   // 暮影／專屬：星數 1～5，遠程主角看 ranged.text（有的話）
      if (TG.gearRanged(hid)) { const nm = (TG.GEAR_HERO_NAME[hid] || {})[id]; if (nm) o.name = nm; if (g.ranged && g.ranged.text) { const R = g.ranged, pc = x => Math.round(x * 100);
          o.desc = g.ranged.text; o.alt = true;
          o.star = [1, 2, 3, 4].map(k => R.dmg ? "普攻 +" + pc(R.dmg[k]) + "%" : R.refractChance ? "折射 " + pc(R.refractChance[k]) + "%" : R.range ? "距離 +" + R.range[k] : g.star[k - 1]); } else o.desc = g.desc.replace(/英雄/g, "主角"); }
      return o;
    }
    if (!TG.gearRanged(hid)) return o;
    const nm = (TG.GEAR_HERO_NAME[hid] || {})[id], r = RANGED_TEXT[id];
    if (nm) { o.name = nm; o.em = TG.GEAR_HERO_EM[hid] || o.em; }
    if (r) {
      const k = Math.max(0, Math.min(TG.GEAR_STAR_MAX, (lv | 0) || 1) - 1);
      if (r.name) o.name = r.name;
      o.desc = r.desc(k); o.star = [r.star(1), r.star(2)]; o.alt = true;
    } else o.desc = g.desc.replace(/英雄/g, "主角");
    return o;
  };
  TG.gearName = (id, hid) => { const g = TG.gearInfo(id, hid); return g ? g.name : id; };
  // 天賦同理：只有「快速復活」對遠程主角換成別的效果（它是「大招專注」的前一層，遠程主角學了也要有用）
  TG.talentInfo = function (id, hid) {
    const t = TG.TALENTS[id]; if (!t) return null;
    const o = { id, tier: t.tier, cost: t.cost, need: t.need, minStars: t.minStars, name: t.name, em: t.em, desc: t.desc, alt: false };
    if (!TG.gearRanged(hid)) return o;
    if (id === "revive") { o.name = "輕快步伐"; o.em = "👟"; o.desc = "主角出手變快 " + pct(1 - TG.GEAR_RANGED.revive.cd) + "%。"; o.alt = true; }
    else o.desc = o.desc.replace(/英雄/g, "主角");
    return o;
  };
  // 充能給的能量＝答對 1 題第一次的能量（合約 §4.1 ENERGY_GAIN.first）
  TG.talentChargeE = () => Math.max(1, ((TG.ENERGY_GAIN && TG.ENERGY_GAIN.first) | 0) || 1);
  // 第 2、3 層效果數值（測試、說明共用）
  //   learnE：錯中學多給的能量；notesE：復仇筆記多給的能量（滿了改 notesGold 金幣）；
  //   focusSec：詠唱題多幾秒；focusGap：詠唱答對後，下一次絕招的最短間隔少幾秒（騎士引擎 fold 掛勾 knightCastGap）；
  //   focusCd：舊流程（騎士沒有怒氣、答題大招 src:"ult"）答對時冷卻 ×0.8（相容）
  TG.T3 = { learnE: 1, notesE: 2, notesGold: 10, focusSec: 3, focusGap: 5, focusCd: 0.8, chainR: 90, chainGold: 6, quakeR: 48, quakeHp: 0.3, quakeBoss: 0.05, quakeSlow: 0.4, quakeSlowT: 2, resoEvery: 8, resoGain: 2 };

  // ═════════ 文法徽章（純邏輯；UI 存檔與測試共用）
  // v3（合約 §8.4）：三階徽章 銅／銀／金。掌握度與門檻由 mods/qkinds.js（第 4 組）的 TG.masteryPush／badgeTier 計算，
  //   本外掛負責「何時呼叫、存到哪裡、給多少碎片」：S.mods.gear.mast（掌握度紀錄，masteryPush 寫入）、btier（{gp:0～3} 歷史最高）、bday（{gp:{階:日期}}）。
  //   qkinds 還是空殼（TG.QKINDS_VER < 1）時，沿用舊規則「最近 10 題對 8 題＝銅牌」，遊戲照樣拿得到徽章。
  const GPS35 = []; for (let i = 1; i <= 35; i++) GPS35.push("G" + (i < 10 ? "0" : "") + i);
  TG.BADGE_GPS = GPS35;
  TG.BADGE_KEYS = GPS35.concat(["文法", "片語"]);   // 「文法」「片語」是舊 key（原創題）：只給裝備需求相容，片語讀成 G14
  TG.BADGE_WINDOW = 10;      // 舊規則：看最近幾題
  TG.BADGE_NEED = 8;         // 舊規則：答對幾題（80%）
  TG.BADGE_SHARDS = 5;       // 銅牌送碎片（＝舊徽章）
  TG.BADGE_TIER_NAME = ["", "銅", "銀", "金"];
  // 各階碎片：照 knight_tree.json 的 badges.tiers（銅 5、銀 8、金 12）
  TG.badgeTierShards = tier => {
    const T = TG.DATA_KNIGHT && TG.DATA_KNIGHT.badges && TG.DATA_KNIGHT.badges.tiers, k = ["", "bronze", "silver", "gold"][tier];
    const v = T && T[k] && +T[k].shards; return Number.isFinite(v) ? v : [0, TG.BADGE_SHARDS, 8, 12][tier] || 0;
  };
  TG.badgeKey = q => (q && q.gp) || (q && q.t === "p" ? "片語" : "文法");
  TG.badgeGp = k => (k === "片語" ? "G14" : k);   // 舊 key「片語」→ G14
  TG.gearDay = now => { const d = new Date(now === undefined ? Date.now() : now), p = n => (n < 10 ? "0" : "") + n; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  // 存檔資料預設值（舊存檔缺欄位時補齊）
  TG.gearData = function (d) {
    d = d && typeof d === "object" ? d : {};
    if (typeof d.shards !== "number" || !(d.shards >= 0)) d.shards = 0;
    d.shards = Math.min(TG.GEAR_SHARDS_MAX, Math.floor(d.shards));   // 存檔防呆（11-21 QA）：Infinity／1e308 會讓碎片永遠用不完
    for (const k of ["hist", "badges", "owned", "talents", "glv", "mast", "btier", "bday"]) if (!isObj(d[k])) d[k] = {};
    if (typeof d.dusk !== "number" || !(d.dusk >= 0)) d.dusk = 0;
    d.dusk = Math.min(TG.DUSK.max, Math.floor(d.dusk));
    for (const k of ["duskX", "duskBoss"]) if (!isObj(d[k]) || typeof d[k].d !== "string") d[k] = { d: "", n: 0 }; else d[k].n = Math.max(0, Math.floor(+d[k].n) || 0);
    d.excl = d.excl === 1 ? 1 : 0;
    for (const id of Object.keys(d.glv)) { const v = Math.floor(+d.glv[id]); if (!TG.GEAR[id] || !d.owned[id] || !(v >= 2)) delete d.glv[id]; else d.glv[id] = Math.min(TG.gearStarMax(id), v); }
    if (!d.eq || typeof d.eq !== "object") d.eq = {};
    for (const sl of TG.GEAR_SLOTS) if (!(sl.id in d.eq) || (d.eq[sl.id] && !(TG.GEAR[d.eq[sl.id]] && d.owned[d.eq[sl.id]] && TG.GEAR[d.eq[sl.id]].slot === sl.id))) d.eq[sl.id] = null;
    // v3 三階徽章：型別防呆＋舊徽章讀成銅牌（「片語」→ G14；已拿到的不收回）
    for (const k of Object.keys(d.btier)) { const v = Math.floor(+d.btier[k]); if (!(v >= 1)) delete d.btier[k]; else d.btier[k] = Math.min(3, v); }
    for (const k of Object.keys(d.bday)) if (!isObj(d.bday[k])) delete d.bday[k];
    for (const k of Object.keys(d.mast)) if (!Array.isArray(d.mast[k])) delete d.mast[k];
    for (const k of Object.keys(d.badges)) if (d.badges[k]) { const g = TG.badgeGp(k); if (/^G\d\d$/.test(g)) d.btier[g] = Math.max(d.btier[g] || 0, 1); }
    return d;
  };
  // 目前的徽章階（0～3）：取存檔歷史最高（不收回）
  TG.gearTier = (d, k) => (d && d.btier && d.btier[TG.badgeGp(k)]) || (d && d.badges && d.badges[k] ? 1 : 0);
  // 記一題作答（畫面 answer 掛勾呼叫）→ { key, gp, badge: 這題是否剛好升階, tier, prev, shards } 或 null（不是文法題）
  //   info：合約 §3.2（qk、try、sec…）；now：毫秒（測試用，省略＝現在）
  TG.gearRecord = function (d, q, ok, info, now) {
    if (!q || (typeof q.id === "string" && q.id.slice(0, 2) === "w:") || (!Array.isArray(q.o) && !q.k)) return null;   // 只記文法／片語題（字盾單字等不算）
    info = info || {}; now = now === undefined ? Date.now() : now;
    const key = TG.badgeKey(q), gp = TG.badgeGp(key), prev = TG.gearTier(d, key);
    const h = d.hist[key] = Array.isArray(d.hist[key]) ? d.hist[key] : [];
    h.push(ok ? 1 : 0); while (h.length > TG.BADGE_WINDOW) h.shift();
    // 舊規則（qkinds 還是空殼時才用）：最近 10 題對 8 題＝銅牌
    if (!(TG.QKINDS_VER >= 1) && !d.badges[key] && h.length >= TG.BADGE_WINDOW && h.reduce((a, b) => a + b, 0) >= TG.BADGE_NEED) d.badges[key] = 1;
    // 掌握度（第一次作答才收、快答不收：由 masteryPush 自己判斷）
    // 作答掛勾只送一次，第二次機會才成功時 ok=false，首答應記錯一次。
    const k = info.kind === "order" || info.kind === "fix" ? info.kind : info.qk || TG.kindOf(q);
    if (/^G\d\d$/.test(gp) && TG.masteryPush) TG.masteryPush(d, {
      gp, qid: q.id, ok: !!ok, k, lv: q.lv || 1, t: now, try: ok ? info.try || 1 : 1, sec: info.sec,
      n: info.kind==="typein" ? 50 : k !== "order" && k !== "fix" && q.o?.length >= 2 ? q.o.length : undefined
    });
    let tier = Math.max(TG.badgeTier ? (TG.badgeTier(d, gp, now) | 0) : 0, d.badges[key] ? 1 : 0);
    tier = Math.min(3, tier);
    let shards = 0;
    if (tier > prev) {
      const day = TG.gearDay(now), bd = d.bday[gp] = isObj(d.bday[gp]) ? d.bday[gp] : {};
      for (let t = prev + 1; t <= tier; t++) { shards += TG.badgeTierShards(t); if (!bd[t]) bd[t] = day; }
      if (/^G\d\d$/.test(gp)) d.btier[gp] = tier;
      d.badges[key] = 1; d.shards = Math.min(TG.GEAR_SHARDS_MAX, d.shards + shards);
    }
    return { key, gp, badge: tier > prev, tier: Math.max(tier, prev), prev, shards };
  };
  // 過關碎片：每顆星 1 個，第一次過關多 2 個
  TG.gearStageShards = (stars, firstClear) => stars + (firstClear ? 2 : 0);
  // 每件裝備用哪種碎片、最高幾星（晨星系列 3 星；暮影、專屬 5 星）
  TG.gearCur = id => (TG.GEAR[id] && TG.GEAR[id].currency === "dusk" ? "dusk" : "shards");
  TG.gearStarMax = id => (TG.GEAR[id] && TG.GEAR[id].starMax) || TG.GEAR_STAR_MAX;
  // 專屬武器：打倒第 37 關才開放（d.excl 由畫面依存檔設定，見 TG.gearNoteProgress）
  TG.gearUnlocked = (d, id) => { const g = TG.GEAR[id]; return !!g && (!g.unlock || (d && d.excl === 1)); };
  TG.gearNoteProgress = (d, S) => { const p = S && S.prog && S.prog[TG.EXCL_UNLOCK - 1]; if (p && p.stars > 0 && TG.STAGES[TG.EXCL_UNLOCK - 1]) d.excl = 1; return d.excl === 1; };
  // 這位主角能不能裝（專屬武器只給對應主角；省略 hid＝不檢查）
  TG.gearForHero = (id, hid) => { const g = TG.GEAR[id]; return !!g && (!g.hero || !hid || g.hero === hid); };
  TG.gearReqOk = (d, id) => { const g = TG.GEAR[id]; return !!g && (!g.req || g.req.some(k => TG.gearTier(d, k) >= 1)) && TG.gearUnlocked(d, id); };
  TG.gearCanCraft = (d, id) => !!TG.GEAR[id] && !d.owned[id] && TG.gearReqOk(d, id) && d[TG.gearCur(id)] >= TG.GEAR[id].cost;
  TG.gearCraft = function (d, id) {
    if (!TG.gearCanCraft(d, id)) return false;
    d[TG.gearCur(id)] -= TG.GEAR[id].cost; d.owned[id] = 1;
    const sl = TG.GEAR[id].slot; if (!d.eq[sl]) d.eq[sl] = id;   // 那一格空著就直接裝上
    return true;
  };
  TG.gearEquip = function (d, id) {
    if (!TG.GEAR[id] || !d.owned[id]) return false;
    d.eq[TG.GEAR[id].slot] = id; return true;
  };
  TG.gearUnequip = function (d, slot) { if (slot in d.eq) d.eq[slot] = null; };
  // 升星
  TG.gearLv = (d, id) => (d && d.owned && d.owned[id] ? Math.max(1, Math.min(TG.gearStarMax(id), (d.glv && d.glv[id]) | 0 || 1)) : 0);
  //   lv＝目前星數。晨星系列：1→2 付打造價、2→3 付兩倍；暮影／專屬：cost ×（1、1.5、2、3）
  TG.gearStarCost = (id, lv) => { const g = TG.GEAR[id]; if (!g) return Infinity; return g.series ? Math.round(g.cost * (TG.DUSK.starUp[lv - 1] || Infinity)) : g.cost * lv; };
  TG.gearCanStar = (d, id) => { const lv = TG.gearLv(d, id); return lv >= 1 && lv < TG.gearStarMax(id) && d[TG.gearCur(id)] >= TG.gearStarCost(id, lv); };
  TG.gearStar = function (d, id) {
    if (!TG.gearCanStar(d, id)) return false;
    const lv = TG.gearLv(d, id); d[TG.gearCur(id)] -= TG.gearStarCost(id, lv); d.glv[id] = lv + 1; return true;
  };
  // 暮影碎片：晨星碎片 4:1 換，每天最多 10 枚。回傳實際換到幾枚
  TG.duskExchangeLeft = (d, now) => { const day = TG.gearDay(now); return Math.max(0, TG.DUSK.perDay - (d.duskX && d.duskX.d === day ? d.duskX.n : 0)); };
  TG.duskExchange = function (d, n, now) {
    const day = TG.gearDay(now); if (!d.duskX || d.duskX.d !== day) d.duskX = { d: day, n: 0 };
    const k = Math.max(0, Math.min(n | 0, TG.duskExchangeLeft(d, now), Math.floor(d.shards / TG.DUSK.rate), TG.DUSK.max - d.dusk));
    if (k > 0) { d.shards -= k * TG.DUSK.rate; d.dusk += k; d.duskX.n += k; }
    return k;
  };
  TG.duskAdd = (d, n) => { const k = Math.max(0, Math.min(n | 0, TG.DUSK.max - d.dusk)); d.dusk += k; return k; };
  // 一關結算拿到的暮影碎片（純函式，畫面與測試共用）。o＝{ stage, won, stars, prevStars, bossDay：今天已重打魔王領過幾次, inGame：局內累積（復仇題、溫故詠唱、溫故寶庫），
  //   trialFirst：這局是試煉之火、而且這關以前沒通過過試煉；ironFirst：這局是鐵人、而且這關以前沒拿過鐵人徽章（都由 TG.modeFirst 在開局算好） }
  //   第一大陸一律 0（只有第二大陸起才掉）
  TG.duskStage = function (o) {
    const st = o && o.stage, R = TG.DUSK.drops; if (!st || (st.c | 0) < 1) return { n: 0, why: [] };
    const why = [], add = (n, t) => { if (n > 0) why.push([n, t]); return n; };
    let n = add(o.inGame | 0, "答題");
    // 12-09 三家共識 E：巨獸戰輸了，照答對數給暮影碎片（每 5 題 1 枚、最多 2 枚；取代沒有用途的巨獸金幣）
    if (!o.won) { if ((st.c | 0) >= 2 && TG.GIANT_LOSE_DUSK) { const L = TG.GIANT_LOSE_DUSK; n += add(Math.min(L.max, Math.floor((o.giantRight | 0) / L.per)), "巨獸戰答對 " + (o.giantRight | 0) + " 題（每 " + L.per + " 題 1 枚、最多 " + L.max + " 枚），換"); } return { n, why }; }
    const first = !(o.prevStars > 0), news = Math.max(0, (o.stars | 0) - (o.prevStars | 0));
    // 12-09 第 5 批：試煉之火、鐵人「這一關第一次通過」各給一次（第二大陸起；和一般過關獎勵分開算，不重複給）
    const mode = () => add(o.trialFirst ? R.trialFire : 0, "試煉之火第一次通過") + add(o.ironFirst ? R.iron : 0, "鐵人第一次完成");
    if ((st.c | 0) >= 2) { n += add(first ? (R.giantFirst[Math.min(4, Math.max(0, st.ci | 0))] || 0) : R.giantReplay, first ? "第一次打倒巨獸" : "重打巨獸"); n += mode(); return { n, why }; }
    n += add(first ? R.firstClear : 0, "第一次過關") + add(news * R.perStar, "新的星星 " + news + " 顆");
    if (st.boss) n += add(first ? R.bossFirst : ((o.bossDay | 0) < R.bossReplayPerDay ? R.bossReplay : 0), first ? "第一次打倒魔王" : "重打魔王");
    n += mode();
    return { n, why, bossReplay: !!(st.boss && !first && (o.bossDay | 0) < R.bossReplayPerDay) };
  };
  // 開局時算：這一局如果贏了，算不算「這關第一次通過試煉之火／第一次完成鐵人」（結算時存檔已被試煉、鐵人外掛更新，所以要在開局先記）
  //   S＝整個存檔；G＝局面（G.trial.fire＞0＝有開試煉；G.modes.iron＝鐵人）。第一大陸一律 false（第一大陸獎勵不變）
  TG.modeFirst = function (S, G) {
    const st = G && G.stage; if (!st || (st.c | 0) < 1) return { trial: false, iron: false };
    const m = (S && S.mods) || {}, tb = (m.trial && m.trial.best) || {}, ir = (m.modes && m.modes.iron) || {};
    return { trial: !!(G.trial && G.trial.fire > 0) && !((tb[String(st.i)] | 0) > 0), iron: !!(G.modes && G.modes.iron) && !ir[st.i] };
  };
  TG.gearLevels = d => { const o = {}; for (const id of Object.keys(TG.GEAR)) if (d.owned[id]) o[id] = TG.gearLv(d, id); return o; };
  // 全部打造＋升滿要多少碎片（測試、說明用）
  //   series 省略＝晨星系列（原本 9 件，248）；"dusk"／"exclusive"＝暮影／專屬
  TG.gearSinkTotal = series => Object.keys(TG.GEAR).filter(id => (TG.GEAR[id].series || undefined) === series).reduce((a, id) => { let t = TG.GEAR[id].cost; for (let l = 1; l < TG.gearStarMax(id); l++) t += TG.gearStarCost(id, l); return a + t; }, 0);
  TG.gearEquipped = d => TG.GEAR_SLOTS.map(sl => d.eq[sl.id]).filter(id => id && TG.GEAR[id] && d.owned[id]);
  // 天賦
  //   12-08 起分兩池：第 1～3 層花第一大陸星星（totalStars），第 4 層（starPool "c2"）花第二大陸星星（c2Stars，省略＝0）
  const isC2T = id => !!(TG.TALENTS[id] && TG.TALENTS[id].starPool === "c2");
  TG.talentSpent = (owned, pool) => Object.keys(owned || {}).reduce((a, id) => a + (TG.TALENTS[id] && owned[id] && (pool === undefined || (pool === "c2") === isC2T(id)) ? TG.TALENTS[id].cost : 0), 0);
  TG.talentAvail = (owned, totalStars, c2Stars, pool) => pool === "c2" ? (c2Stars || 0) - TG.talentSpent(owned, "c2") : totalStars - TG.talentSpent(owned, "c1");
  // 累積星數到門檻了沒（第 3、4 層才有 minStars；第 4 層看第二大陸星星）
  TG.talentOpen = (id, totalStars, c2Stars) => !!TG.TALENTS[id] && ((isC2T(id) ? c2Stars : totalStars) || 0) >= (TG.TALENTS[id].minStars || 0);
  TG.talentCan = function (owned, id, totalStars, c2Stars) {
    const t = TG.TALENTS[id];
    return !!t && !owned[id] && (t.tier === 1 || !!owned[t.need]) && TG.talentOpen(id, totalStars, c2Stars) && TG.talentAvail(owned, totalStars, c2Stars, isC2T(id) ? "c2" : "c1") >= t.cost;
  };
  TG.talentLearn = function (owned, id, totalStars, c2Stars) { if (!TG.talentCan(owned, id, totalStars, c2Stars)) return false; owned[id] = 1; return true; };
  TG.talentReset = owned => { const n = TG.talentSpent(owned); for (const k of Object.keys(owned)) delete owned[k]; return n; };
  // 星星不夠（例如存檔被改）時，從高層開始退掉，回傳合法清單：
  //   依層數由低到高收；父天賦沒收到、累積星數沒到門檻、剩的星星付不起的都不收（第 3 層先退、再第 2 層）
  TG.talentValid = function (owned, totalStars, c2Stars) {
    const ids = Object.keys(owned || {}).filter(id => TG.TALENTS[id] && owned[id]);
    ids.sort((a, b) => TG.TALENTS[a].tier - TG.TALENTS[b].tier);
    const out = []; let left = totalStars, left2 = c2Stars || 0;
    for (const id of ids) {
      const t = TG.TALENTS[id], c2 = isC2T(id);
      if ((c2 ? left2 : left) >= t.cost && TG.talentOpen(id, totalStars, c2Stars) && (t.tier === 1 || out.includes(t.need))) { out.push(id); if (c2) left2 -= t.cost; else left -= t.cost; }
    }
    return out;
  };
  // 把存檔裡不合法的天賦直接退掉（星數退回）；回傳被退掉的 id。畫面開天賦／開局前呼叫
  TG.talentPrune = function (owned, totalStars, c2Stars) {
    if (!owned || typeof owned !== "object") return [];
    const keep = TG.talentValid(owned, totalStars, c2Stars), out = [];
    for (const k of Object.keys(owned)) if (!keep.includes(k)) { delete owned[k]; out.push(k); }
    return out;
  };

  // ═════════ 局內效果
  // 11-29：裝備作用在主角（隊伍第 1 位），四位主角都吃；夥伴（含夥伴版騎士）不吃。
  //   近戰主角（騎士）照原本效果；遠程主角打飛行、減傷、復活、反傷改用 TG.GEAR_RANGED 的替代效果
  const isGearHero = (s, h) => !!h && s.heroes[0] === h;
  const isRangedHero = h => !!h && TG.heroDef(h).role !== "melee";
  const G_ = s => s.gearOn || {}, T_ = s => s.talentsOn || {};
  // 局內裝備星數：k＝星數−1（0～2）
  TG.gearK = (s, id) => Math.max(0, Math.min(TG.gearStarMax(id), ((s && s.gearLv && s.gearLv[id]) | 0) || 1) - 1);
  TG.gearAmuletSec = s => (s && G_(s).amulet ? 5 + 2 * TG.gearK(s, "amulet") : 0);   // 片語護符多給的秒數（畫面端 qtime 用）
  // 答對時態題 → 時態之劍發光
  TG.gearTense = function (s) {
    if (!s || !G_(s).sword) return false;
    s.gSwordT = 10 + 3 * TG.gearK(s, "sword"); s.events.push({ k: "gearSword" }); return true;
  };
  TG.gearSetup = function (s, opts) {
    opts = opts || {};
    const g = s.gearOn = {}, used = {};
    const hid = (s.heroes && s.heroes[0] && s.heroes[0].id) || "knight";
    for (const id of opts.gear || []) { const it = TG.GEAR[id]; if (it && !used[it.slot] && TG.gearForHero(id, hid)) { g[id] = 1; used[it.slot] = 1; } }
    s.gearLv = {}; for (const id of Object.keys(g)) s.gearLv[id] = Math.max(1, Math.min(TG.gearStarMax(id), ((opts.gearLv || {})[id] | 0) || 1));
    const t = s.talentsOn = {};
    for (const id of opts.talents || []) if (TG.TALENTS[id]) t[id] = 1;
    // 父天賦沒學的不生效（依層數由低到高檢查，第 2 層被拿掉時第 3 層也跟著拿掉）
    for (const id of Object.keys(t).sort((a, b) => TG.TALENTS[a].tier - TG.TALENTS[b].tier)) if (TG.TALENTS[id].tier > 1 && !t[TG.TALENTS[id].need]) delete t[id];
    s._t3Combo = 0; s._t3Stats = { notes: 0, focus: 0, chain: 0, quake: 0, reso: 0, learn: 0 };
    s._gLearn = false; s.gFocusAt = null;
    if (t.gold) s.gold += 50;
    if (t.wall) s.lives += 2;
    if (t.duskwall) s.lives += TG.TALENTS.duskwall.fx.lives;   // 第 4 層暮影城牆
    s.duskEarn = 0; s.duskRev = 0; s.duskNotes = 0; s.duskChant = 0; s.gHourN = 0; s.gCalmN = 0; s.gTwelveT = 0; s._t4Combo = 0; s.gDuskT = 0; s.gDuskN = 0; s.gCompN = 0; s.gSandW = -1; s.gElfAcc = 0; s.gHalT = 0; s.gHamN = 0; s.gRefAcc = 0; s.gStarArrow = false; s.gStarLast = -99;
    if (t.charge) TG.addEnergy(s, TG.talentChargeE(), "talent");   // v3：能量一律經過 addEnergy（合約 §4.2）
    s.gGuard = !!t.guard; s.gGuardN = t.guard ? (t.duskwall ? TG.TALENTS.duskwall.fx.guardN : 1) : 0; s.gSwordT = 0; s.gTenseAcc = 0;
    // 模擬用：這關有多少比例的題目是時態題（node 模擬沒有真的題目）
    const gps = s.stage ? s.stage.gps : [];
    const n = s.stage ? gps.length + s.stage.orig.length : 0;
    s.gTenseShare = s.stage ? (n ? gps.filter(x => TENSE.includes(x)).length / n : 0) : 0.25;
  };

  // ═════════ 第 3 層天賦（全部走既有掛勾：onAnswer、onKill、afterUpdate；不改引擎）
  // 任何題目答完（引擎 answerResult → onAnswer）時檢查（v3：全部看 info 的明確欄位，不再猜標題字串或冷卻跳動）：
  //   復仇筆記：info.revenge 且答對（營地／側邊面板的復仇題；舊的備戰 prepAnswer 也會帶 revenge）→ addEnergy
  //   大招專注：info.src === "chant" 且答對 → 記下時間 s.gFocusAt；騎士引擎問 fold("knightCastGap") 時，
  //            最近一次施放就是這次詠唱 → 間隔少 focusGap 秒。舊流程（騎士沒有怒氣、src "ult" 的答題大招）答對 → 冷卻 ×focusCd
  //   拼字連破：info.kind === "spell"（TG.breakShield 已先把那隻的 shield 拿掉）
  //   八連共鳴：comboFresh（上次答錯後連續答對數）每到 8 的倍數一次 → addEnergy
  TG.talent3Answer = function (s, correct, info) {
    const t = T_(s), P = TG.T3, st = s._t3Stats || (s._t3Stats = { notes: 0, focus: 0, chain: 0, quake: 0, reso: 0, learn: 0 });
    info = info || {};
    if (t.notes && correct && info.revenge) {
      const gain = TG.addEnergy(s, P.notesE, "talent"); let gold = 0;
      if (gain <= 0) { gold = P.notesGold; s.gold += gold; }   // 能量滿了：改給金幣（複習照樣有獎勵）
      st.notes++; s.events.push({ k: "talentNotes", gain, gold });
    }
    if (t.focus && correct) {
      const k = s.heroes && s.heroes[0];
      if (info.src === "chant") {
        s.gFocusAt = s.time; st.focus++;
        if (k) s.events.push({ k: "talentFocus", idx: 0, x: k.x, y: k.y, gap: P.focusGap });
      } else if (info.src === "ult" && k && !TG.heroRageMax(s, 0) && k.ultCd >= TG.heroDef(k).ultCd - 0.01) {   // 相容：舊答題大招（heroUlt 先設好整段冷卻才記答題）
        k.ultCd *= P.focusCd; st.focus++;
        s.events.push({ k: "talentFocus", idx: 0, x: k.x, y: k.y, cd: k.ultCd });
      }
    }
    if (t.chain && correct && info.kind === "spell") {
      const src = s.enemies.filter(x => !x.shield && TG.ENEMIES[x.type] && TG.ENEMIES[x.type].shield && !x._t3Br);
      for (const x of src) x._t3Br = 1;
      const from = src[src.length - 1];
      if (from) {
        let best = null, bd = P.chainR;
        for (const e of s.enemies) {
          if (!e.shield || e === from || TG.ENEMIES[e.type].boss) continue;
          const d = H(e.x - from.x, e.y - from.y); if (d <= bd) { best = e; bd = d; }
        }
        if (best) {
          best.shield = false; best._t3Br = 1; s.gold += P.chainGold; st.chain++;
          s.events.push({ k: "shield", e: best, chain: true });
          s.events.push({ k: "talentChain", e: best, pts: [[from.x, from.y], [best.x, best.y]], gold: P.chainGold });
          s.events.push({ k: "chain", pts: [[from.x, from.y], [best.x, best.y]] });
        }
      }
    }
    if (t.reso) {
      const c = s.comboFresh || 0;
      if (c === 0) s._t3Combo = 0;
      else if (correct && c % P.resoEvery === 0 && c !== s._t3Combo) {
        s._t3Combo = c; st.reso++;
        const gain = TG.addEnergy(s, P.resoGain, "talent");
        s.events.push({ k: "talentReso", n: c, gain });
      }
    }
  };
  // 大招專注：騎士引擎的施放間隔 fold 掛勾用（knightCastGap(gap, s, idx)；第 5 組在 knight.js 呼叫 TG.fold("knightCastGap", 間隔, s, idx)）
  //   最近一次施放（s.kn.lastCast）就是詠唱答對的那一次（時間差 ≤2 秒）→ 下一招提早 focusGap 秒；最少留 1 秒
  TG.gearCastGap = function (s, gap, idx) {
    const kn = s && (s.kn || s.hk);   // 主角狀態（四位主角共用）
    if (!s || !T_(s).focus || (idx || 0) !== 0 || s.gFocusAt == null || !kn || typeof kn.lastCast !== "number") return gap;
    return Math.abs(kn.lastCast - s.gFocusAt) <= 2 ? Math.max(1, gap - TG.T3.focusGap) : gap;
  };
  // 錯中學：答錯（不含詞彈、逾時、略過）→ 記著；之後第一題答對（不含詞彈）多 learnE 格能量
  TG.talentLearn2 = function (s, correct, info) {
    info = info || {};
    if (info.word || info.timeout || info.skip) return 0;
    if (!correct) { s._gLearn = true; return 0; }
    if (!s._gLearn) return 0;
    s._gLearn = false;
    const gain = TG.addEnergy(s, TG.T3.learnE, "talent"), st = s._t3Stats || (s._t3Stats = {});
    st.learn = (st.learn || 0) + 1;
    s.events.push({ k: "talentLearn", gain });
    return gain;
  };
  // 詞彈震波：詞彈打中（wordbullet 外掛先設 e._critT 再 TG._kill）且第一次就點對（e.wb.miss === 0）
  TG.talentQuake = function (s, e) {
    if (!T_(s).quake || !e || !e.wb || !e.wb.fired || e.wb.miss || e._t3Q || !(e._critT > 0)) return 0;
    e._t3Q = 1;
    const P = TG.T3, qp = T_(s).quakeplus ? TG.TALENTS.quakeplus.fx : null, R = qp ? qp.quakeR : P.quakeR, ST = qp ? qp.quakeSlowT : P.quakeSlowT; let n = 0;
    for (const o of s.enemies.slice()) {
      if (o === e || H(o.x - e.x, o.y - e.y) > R) continue;
      const b = TG.ENEMIES[o.type] || {};
      o.slowF = Math.max(o.slowF || 0, P.quakeSlow); o.slowT = Math.max(o.slowT || 0, ST);
      TG._hurt(s, o, o.maxHp * (b.boss ? P.quakeBoss : P.quakeHp), true); n++;
    }
    (s._t3Stats || (s._t3Stats = {})).quake = ((s._t3Stats || {}).quake || 0) + 1;
    s.events.push({ k: "talentQuake", x: e.x, y: e.y, r: R, n });
    s.events.push({ k: "boom", x: e.x, y: e.y, r: R, type: "cannon" });
    return n;
  };

  TG.registerMod({
    name: "gear",
    onKill(s, e) { if (T_(s).quake) TG.talentQuake(s, e); },
    onNewGame(s, opts) { TG.gearSetup(s, opts); },
    heroStats(st, h, s) {
      if (!isGearHero(s, h)) return st;
      const g = G_(s), ranged = isRangedHero(h);
      if (g.dagger && s.combo >= 3) st.cd *= 0.5 - 0.05 * TG.gearK(s, "dagger");
      if (g.sword && s.gSwordT > 0) st.dmg *= 2;
      if (!ranged) {
        if (g.spear) { st.range = Math.max(st.range, 44 + 6 * TG.gearK(s, "spear")); st.fly = true; }
        return st;
      }
      const R = TG.GEAR_RANGED;
      if (g.spear) { st.range += R.spear.range[TG.gearK(s, "spear")]; st.fly = true; }
      if (g.plate) st.dmg *= 1 + R.plate.dmg[TG.gearK(s, "plate")];
      if (g.cloak) st.range += R.cloak.range[TG.gearK(s, "cloak")];
      if (T_(s).revive) st.cd *= R.revive.cd;
      return st;
    },
    towerStats(st, tw, s) {
      if (T_(s).eye) st.range *= 1.05;
      return st;
    },
    damageTaken(d, e, s) {
      if (!e.shield) return d;
      let m = 1;
      if (G_(s).glove) m *= 1.6 + 0.2 * TG.gearK(s, "glove");
      if (T_(s).pierce) m *= 1.3;
      return d * m;
    },
    beforeUpdate(s, dt) {
      if (s.gSwordT > 0) s.gSwordT -= dt;
      for (const h of s.heroes) { h._gHp = h.hp; h._gX = h.x; h._gY = h.y; h._gDead = h.dead; }
    },
    afterUpdate(s, dt) {
      const g = G_(s), t = T_(s);
      for (const h of s.heroes) {
        const isK = isGearHero(s, h) && !isRangedHero(h);   // 下面的復活盾牆、減傷、反傷、走路變慢只給近戰主角
        // 復活時間：斗篷 4 秒（只有近戰主角）＞ 天賦 6 秒
        const cap = isK && g.cloak ? 4 - TG.gearK(s, "cloak") : t.revive ? 6 : 0;
        if (cap && h.dead > cap) h.dead = cap;
        if (!isK) continue;
        if (g.cloak && h._gDead > 0 && h.dead <= 0) h.wallT = Math.max(h.wallT, 2);   // 剛復活：小盾牆
        if (h._gDead > 0 || h.dead > 0) continue;
        // 受傷：盔甲減半、荊棘反傷
        if (h.hp < h._gHp) {
          let lost = h._gHp - h.hp;
          if (g.plate) { const r = 0.5 + 0.08 * TG.gearK(s, "plate"); h.hp += lost * r; lost *= 1 - r; }
          if (g.thorn) {
            const near = s.enemies.filter(e => !TG.ENEMIES[e.type].fly && H(e.x - h.x, e.y - h.y) <= (h.wallT > 0 ? 60 : 20));
            const each = near.length ? lost * (2.5 + 0.75 * TG.gearK(s, "thorn")) * Math.sqrt(s.hpMul) / near.length : 0;
            for (const e of near) TG._hurt(s, e, each, true);
          }
        }
        // 盔甲：走路變慢（這一步只走 60%）
        if (g.plate && (h.x !== h._gX || h.y !== h._gY)) {
          h.x = h._gX + (h.x - h._gX) * 0.6; h.y = h._gY + (h.y - h._gY) * 0.6;
          h.moving = H(h.tx - h.x, h.ty - h.y) > 2;
        }
      }
      // 主角每次普攻的追加效果：關係戒指（四位都有）；遠程主角另有長弓／長杖打飛行加成、荊棘甲刺傷旁邊的怪
      const ranged = isRangedHero(s.heroes[0]);
      if (g.ring || (ranged && (g.spear || g.thorn))) for (const ev of s.events) {
        if (ev.k !== "slash" || ev._g) continue;
        ev._g = 1;
        const h = s.heroes[ev.idx]; if (!isGearHero(s, h) || !h.st) continue;
        const base = h.st.dmg * Math.sqrt(s.hpMul);
        // 遠程主角的追加傷害算「主角打的」（TG.dmgSource()，弓手本職怒氣認這個）；騎士照舊不標
        const strike = (e, d) => ranged ? TG.asDmg("hero", () => TG._hurt(s, e, d, 2)) : TG._hurt(s, e, d, 2);
        if (ranged && g.spear) {
          const e = s.enemies.find(o => H(o.x - ev.x, o.y - ev.y) < 2 && TG.ENEMIES[o.type].fly);
          if (e) strike(e, base * TG.GEAR_RANGED.spear.fly[TG.gearK(s, "spear")]);
        }
        if (ranged && g.thorn) {
          const R = TG.GEAR_RANGED.thorn;
          for (const e of s.enemies.slice()) {
            const d = H(e.x - ev.x, e.y - ev.y);
            if (d >= 2 && d <= R.r && !TG.ENEMIES[e.type].fly && TG.every("targetable", e, s, h)) strike(e, base * R.splash[TG.gearK(s, "thorn")]);
          }
        }
        if (!g.ring) continue;
        let best = null, bd = 41;
        for (const e of s.enemies) {
          const d = H(e.x - ev.x, e.y - ev.y);
          if (d < 1 || d >= bd || (!h.st.fly && TG.ENEMIES[e.type].fly) || !TG.every("targetable", e, s, h)) continue;
          best = e; bd = d;
        }
        if (best) { const pts = [[ev.x, ev.y], [best.x, best.y]]; strike(best, base * (0.6 + 0.2 * TG.gearK(s, "ring"))); s.events.push({ k: "chain", pts }); }
      }
    },
    onAnswer(s, correct, info) {
      const g = G_(s), t = T_(s);
      if (t.notes || t.focus || t.chain || t.reso) TG.talent3Answer(s, correct, info);
      // node 模擬沒有真的題目：照這關時態題的比例觸發時態之劍（畫面端用 answer 掛勾看真的題目）
      if (!s._gUI && correct && g.sword) { s.gTenseAcc += s.gTenseShare; if (s.gTenseAcc >= 1) { s.gTenseAcc -= 1; TG.gearTense(s); } }
      // 錯中學（v3）：答錯後的下一題答對多 1 格能量（TG.talentLearn2）
      if (t.learn) TG.talentLearn2(s, correct, info);
      // 相容（舊的答題升級 UPGRADE_MODE "quiz" 才會發生）：剛升級答錯的塔馬上能再試、連對數還原
      if (correct) s._gCombo = s.combo;
      else if (t.learn && s.upFail) { s.upFail.lockT = 0; s.upFail.failN = 0; s.combo = s._gCombo || 0; }   // 剛剛升級答錯的塔（引擎在 finishUpgrade 設 s.upFail）
    },
    // 大招專注：騎士引擎問施放間隔時縮短（見 TG.gearCastGap）
    knightCastGap(gap, s, idx) { return TG.gearCastGap(s, gap, idx); },
    onLeak(s, e) {
      if (!s.gGuard) return;
      s.gGuardN = (s.gGuardN || 1) - 1; if (s.gGuardN <= 0) s.gGuard = false;
      s.lives += TG.ENEMIES[e.type].lifeDmg || 1;
      s.events.push({ k: "gearGuard" });
    },
    onSummon(s) { if (T_(s).surge) TG.addEnergy(s, 1, "talent"); },   // 能量回流（v3：經過 addEnergy）
    // 模擬：一般孩子照進度慢慢拿到的中階裝備與天賦（約每關 2 星）
    botOpts(opts, st, cleared) {
      Object.assign(opts, TG.gearBotLoadout(cleared));
    }
  });
  // ═════════ 營地增益卡的遠程替代效果：擋怪卡、回血減傷卡只對「會擋路、會挨打」的主角有用
  //   卡片資料（_data/cards_v3.json）在同一個效果物件上多寫 rangedRange（擋怪卡 → 射程加值）、rangedCd（回血減傷卡 → 出手間隔倍率）；
  //   引擎不讀這兩個欄位（騎士照原效果），主角是遠程時才在這裡套用。
  TG.CARD_RANGED = { rangeMax: 24, cdMin: 0.8 };   // 多張疊起來的上限
  TG.registerMod({
    name: "heroCardAlt",
    heroStats(st, h, s) {
      if (!s || !s.cards || !s.cards.held.length || !s.heroes || s.heroes[0] !== h || !isRangedHero(h)) return st;
      let range = 0, cd = 1;
      for (const f of TG.cardActive(s, "heroBlock").list) range += f.rangedRange || 0;
      for (const f of TG.cardActive(s, "heal").list) if (f.rangedCd) cd *= f.rangedCd;
      if (range) st.range += Math.min(TG.CARD_RANGED.rangeMax, range);
      if (cd < 1) st.cd *= Math.max(TG.CARD_RANGED.cdMin, cd);
      return st;
    }
  });

  require_c2();
  require_cards_c2();
  TG.gearBotLoadout = function (cleared) {
    const gear = [];
    if (cleared >= 10) gear.push("sword"); else if (cleared >= 3) gear.push("dagger");
    if (cleared >= 6) gear.push("plate");
    if (cleared >= 16) gear.push("ring"); else if (cleared >= 4) gear.push("glove");
    const owned = {}, stars = cleared * 2;
    for (const id of ["gold", "eye", "charge", "wall", "learn", "pierce", "surge", "revive", "guard"]) TG.talentLearn(owned, id, stars);
    return { gear, talents: Object.keys(owned) };
  };
  // ═════════ 三大陸第 3 批：第二大陸的裝備效果、第 4 層天賦、暮影碎片（局內）、局內經濟（只在 s.stage.c ≥ 1 的關卡生效；第一大陸照舊）
  function require_c2() {
    const cOf = s => (s && s.stage ? s.stage.c | 0 : 0);
    const V = (s, id, key) => { const v = TG.GEAR[id].v[key]; return Array.isArray(v) ? v[Math.min(v.length - 1, TG.gearK(s, id))] : v; };
    const BOSS_CTL = 0.3;
    const slowOf = (s, e, f, t) => { const b = (TG.ENEMIES[e.type] || {}).boss; e.slowF = Math.max(e.slowF || 0, f * (b ? BOSS_CTL : 1)); e.slowT = Math.max(e.slowT || 0, t); };
    const isTyping = info => !!info && (info.kind === "typein" || info.kind === "spell");
    const isPhrase = info => !!info && (info.gp === "G14" || info.qt === "p" || info.phrase === true);
    const TENSE_GP = TENSE;
    const BASE = { revenge: TG.REVENGE_GOLD, full: TG.ENERGY_FULL_GOLD };
    const regionIdx = st => TG.contRegionIdx(st);
    const econ = s => { const c = cOf(s); if (!s || !s.stage || s.stage.endless || c < 1) return null; const E = TG.ECON_C2; if (c >= 2) return { gold: E.c3.startGold, kill: E.c3.killGoldMul, up: E.c3.upCostRate }; const i = Math.min(4, regionIdx(s.stage)); return { gold: E.startGold[i], kill: E.killGoldMul[i], up: E.upCostRate[i] }; };
    TG.econC2 = econ;
    // 升級價係數：第二大陸起依區（economy_c2.json upCostRate）
    const upBase = TG.upCostRate;
    TG.upCostRate = s => { const E = econ(s); return E ? E.up : upBase(s); };
    // 局內暮影碎片（結算時由畫面入帳）
    const dusk = (s, n, why, cap, key) => { if (cOf(s) < 1 || !(n > 0)) return 0; let k = n; if (cap !== undefined) { k = Math.min(n, cap - (s[key] | 0)); if (k <= 0) return 0; s[key] = (s[key] | 0) + k; } s.duskEarn = (s.duskEarn | 0) + k; s.events.push({ k: "duskShard", n: k, why }); return k; };
    TG.duskInGame = dusk;
    // 時態題答對（畫面看真題目；node 模擬照時態題比例）：專屬劍回血
    TG.gearTenseAny = function (s, mul) {
      if (!s || !G_(s).excl_knight) return 0;
      const h = s.heroes[0]; if (!h || h.dead > 0) return 0;
      const v = V(s, "excl_knight", "healOnTense") * (mul || 1), before = h.hp; h.hp = Math.min(h.maxHp || h.hp, h.hp + v); const got = h.hp - before; if (got > 0) s.events.push({ k: "gearHeal", n: Math.round(got), x: h.x, y: h.y }); return got;
    };
    // 片語題答對：潮汐長戟穿刺、星隕長弓
    TG.gearPhrase = function (s) {
      if (!s) return;
      if (G_(s).tidehalberd) s.gHalT = V(s, "tidehalberd", "t");
      if (G_(s).excl_elf && s.time - s.gStarLast >= TG.GEAR.excl_elf.v.icd) s.gStarArrow = true;
    };
    TG.registerMod({
      name: "gearC2",
      onNewGame(s) {
        if (TG.Hero && TG.Hero.wrapAllStats) TG.Hero.wrapAllStats();
        const E = econ(s);
        TG.REVENGE_GOLD = E ? TG.ECON_C2.revengeGold : BASE.revenge;
        TG.ENERGY_FULL_GOLD = E ? TG.ECON_C2.energyFullGold : BASE.full;
        if (E && s.stage) s.gold += E.gold - s.stage.gold;   // 開局金幣（第二大陸 200～260（12-09 由 260～300 調低）、第三大陸 300）
        s.gLightMul = G_(s).nightlantern ? 1 + V(s, "nightlantern", "lightR") : 1;   // 點燈提燈：夜晚／迷霧主角光圈變大（遊戲裡沒有「答對點燈」機制，改放大主角光圈）
        // 專屬法杖：絕招範圍 +12%；專屬藤杖：纏住 1→1.5 秒（直接改這一局的主角節點效果）
        const kn = s.hk || s.kn, g = G_(s);
        if (kn && kn.mods) {
          if (g.excl_mage && kn.hero === "mage") { const m = V(s, "excl_mage", "radiusMul"), U = kn.mods.ult; U.blizzard = Object.assign({}, U.blizzard, { radiusMul: ((U.blizzard || {}).radiusMul || 1) * m }); U.burst = Object.assign({}, U.burst, { chillRadius: Math.round(Math.max((U.burst || {}).chillRadius || 0, ((((TG.DATA_HERO_MAGE || {}).ults || {}).burst || {}).chill || {}).radius || 90) * m) }); }
          if (g.excl_sylph && kn.hero === "sylph") kn.mods.rule.tangleTimeAdd = Math.max(kn.mods.rule.tangleTimeAdd || 0, TG.GEAR.excl_sylph.v.rootT - 1);
        }
      },
      onKill(s, e) {
        const E = econ(s); if (E && E.kill > 1) s.gold += Math.round(((TG.ENEMIES[e.type] || {}).gold || 0) * (E.kill - 1));
      },
      heroStats(st, h, s) {
        if (!isGearHero(s, h)) return st;
        const g = G_(s), ranged = isRangedHero(h);
        if (g.duskblade && s.gDuskN > 0) st.dmg *= V(s, "duskblade", "mul");   // 12-09：改成存「強化普攻次數」（原本答對打字題後 8 秒，打字題在營地＝波與波之間，開打前就過期，實戰只有約 5% 的普攻吃到）
        if (g.tidehalberd) { st.range += V(s, "tidehalberd", "range"); st.fly = true; }
        if (ranged && g.duskmail) st.dmg *= 1 + TG.GEAR.duskmail.ranged.dmg[TG.gearK(s, "duskmail")];
        if (ranged && g.sandcloak) st.range += TG.GEAR.sandcloak.ranged.range[TG.gearK(s, "sandcloak")];
        return st;
      },
      towerStats(st, tw, s) {
        if (s.gTwelveT > 0) st.cd /= 1 + TG.TALENTS.twelve.fx.towerSpd;
        return st;
      },
      damageTaken(d, e, s) {   // 專屬法杖：被法師減速的怪受到塔的傷害 +8%（主角自己打的不算）；專屬劍：被標記的怪受到塔的傷害 +8%
        if (G_(s).excl_mage && e.hsT > 0 && TG.dmgSource() !== "hero") return d * (1 + V(s, "excl_mage", "towerVsSlowed"));
        if (G_(s).excl_knight && e.gxMarkT > 0 && TG.dmgSource() !== "hero") return d * (1 + V(s, "excl_knight", "towerMark"));   // 12-09 專屬劍：被標記的怪受到塔的傷害 +8%（原本只有騎士普攻 +20%，實戰每關只打到約 2 下）
        return d;
      },
      beforeUpdate(s, dt) {
        for (const k of ["gDuskT", "gHalT", "gTwelveT"]) if (s[k] > 0) s[k] -= dt;
        for (const e of s.enemies) if (e.gxMarkT > 0) e.gxMarkT -= dt;
        for (const h of s.heroes) { h._g2Hp = h.hp; h._g2Dead = h.dead; }
      },
      afterUpdate(s, dt) {
        const g = G_(s), h = s.heroes[0]; if (!h) return;
        const ranged = isRangedHero(h);
        // 流沙斗篷（近戰）：復活快；復活瞬間腳下流沙
        if (!ranged && g.sandcloak) {
          const cap = V(s, "sandcloak", "revive"); if (h.dead > cap) h.dead = cap;
          const R = TG.GEAR.sandcloak.v, rev = h._g2Dead > 0 && h.dead <= 0;
          // 12-09：主角很少倒下（模擬一般孩子每關約 0.4 次；血量掉到 3 成以下也只有每關約 0.8 次），流沙幾乎看不到 → 每波第一次被怪打到也放一次
          const low = !rev && h._g2Dead <= 0 && h.dead <= 0 && h.hp < h._g2Hp && s.waveActive && s.gSandW !== s.wave;
          if (rev || low) { if (low) s.gSandW = s.wave; for (const e of s.enemies) if (!TG.ENEMIES[e.type].fly && H(e.x - h.x, e.y - h.y) <= 50) slowOf(s, e, R.slow, R.t); s.events.push({ k: "gearSand", x: h.x, y: h.y, low }); }
        }
        if (!ranged && h._g2Dead <= 0 && h.dead <= 0 && h.hp < h._g2Hp) {
          let lost = h._g2Hp - h.hp;
          if (g.duskmail) { const r = 1 - V(s, "duskmail", "damageTaken"); h.hp += lost * r; lost *= 1 - r; }   // 暮影鎧：減傷、不變慢
          if (g.crystalmirror) {   // 水晶鏡甲：反射給身邊的地面怪
            const near = s.enemies.filter(e => !TG.ENEMIES[e.type].fly && H(e.x - h.x, e.y - h.y) <= (h.wallT > 0 ? 60 : 20));
            const each = near.length ? lost * V(s, "crystalmirror", "reflect") * Math.sqrt(s.hpMul || 1) * (s.stage && s.stage.cave ? TG.GEAR.crystalmirror.v.caveMul : 1) / near.length : 0;
            for (const e of near) TG._hurt(s, e, each, true);
          }
        }
        // 專屬劍：騎士絕招打到的怪標記 5 秒
        if (g.excl_knight) for (const ev of s.events) if (ev.k === "knightUlt" && !ev._gx) { ev._gx = 1; for (const t of ev.targets || []) { const e = s.enemies.find(o => o.id === t.id); if (e) e.gxMarkT = TG.GEAR.excl_knight.v.t; } }
        // 主角普攻的追加效果
        if (g.duskblade && s.gDuskN > 0) for (const ev of s.events) if (ev.k === "slash" && ev.idx === 0 && !ev._gD) { ev._gD = 1; s.gDuskN--; s.events.push({ k: "gearDuskHit", x: ev.x, y: ev.y, left: s.gDuskN }); }   // 暮影雙刃：每下普攻用掉 1 次
        if (!(g.tidehalberd || g.starhammer || g.crystalmirror || g.excl_knight || g.excl_elf)) return;
        for (const ev of s.events) {
          if (ev.k !== "slash" || ev._g2 || ev.idx !== 0 || !h.st) continue;
          ev._g2 = 1;
          const base = h.st.dmg * Math.sqrt(s.hpMul || 1), e = s.enemies.find(o => H(o.x - ev.x, o.y - ev.y) < 2);
          const strike = (o, d) => TG.asDmg("hero", () => TG._hurt(s, o, d, 2));
          if (e && g.excl_knight && e.gxMarkT > 0) strike(e, base * V(s, "excl_knight", "markDmg"));
          if (e && g.excl_elf && s.gStarArrow) {   // 星隕箭：1.8 倍，穿透同一條路後面的怪
            s.gStarArrow = false; s.gStarLast = s.time;
            const mul = V(s, "excl_elf", "mul"); strike(e, base * (mul - 1));
            for (const o of s.enemies.slice()) if (o !== e && o.r === e.r && o.d < e.d && e.d - o.d <= 80 && TG.every("targetable", o, s, h)) strike(o, base * mul);
            s.events.push({ k: "gearStarArrow", x: ev.x, y: ev.y, mul });
          }
          if (g.tidehalberd) {
            if (ranged && e && TG.ENEMIES[e.type].fly) strike(e, base * TG.GEAR.tidehalberd.ranged.flyDmg[TG.gearK(s, "tidehalberd")]);
            if (!ranged && s.gHalT > 0 && e) { const b = s.enemies.filter(o => o !== e && o.r === e.r && o.d < e.d && e.d - o.d <= 30).sort((a, c) => c.d - a.d)[0]; if (b) { strike(b, base * V(s, "tidehalberd", "pierceMul")); s.events.push({ k: "gearPierce", x: b.x, y: b.y }); } }
          }
          if (g.starhammer) {
            s.gHamN = (s.gHamN | 0) + 1;
            if (s.gHamN % V(s, "starhammer", "every") === 0) { const r = TG.GEAR.starhammer.v.r, m = V(s, "starhammer", "mul"); for (const o of s.enemies.slice()) if (!TG.ENEMIES[o.type].fly && H(o.x - ev.x, o.y - ev.y) <= r) strike(o, base * m); s.events.push({ k: "gearStarfall", x: ev.x, y: ev.y, r }); }
          }
          if (ranged && g.crystalmirror && e) {   // 遠程：折射（用累積機率，不擲骰子：結果可重現）
            s.gRefAcc += TG.GEAR.crystalmirror.ranged.refractChance[TG.gearK(s, "crystalmirror")];
            if (s.gRefAcc >= 1) { s.gRefAcc -= 1; const o = s.enemies.filter(x => x !== e && TG.every("targetable", x, s, h)).sort((a, b) => H(a.x - e.x, a.y - e.y) - H(b.x - e.x, b.y - e.y))[0]; if (o && H(o.x - e.x, o.y - e.y) <= 60) { strike(o, base * TG.GEAR.crystalmirror.ranged.refractMul); s.events.push({ k: "chain", pts: [[e.x, e.y], [o.x, o.y]] }); } }
          }
        }
      },
      onAnswer(s, correct, info) {
        info = info || {};
        const g = G_(s), t = T_(s), c = cOf(s);
        // 能量滿時答對換金幣：第二大陸 12（引擎照 TG.ENERGY_FULL_GOLD，開局已換好）
        if (!correct) { if (t.twelve && !(s.comboFresh > 0)) s._t4Combo = 0; return; }
        if (isTyping(info) && g.duskblade) { const D = TG.GEAR.duskblade.v; s.gDuskN = Math.min(D.cap, (s.gDuskN | 0) + D.hits); s.events.push({ k: "gearDusk", n: s.gDuskN }); }   // 暮影雙刃：存強化普攻
        if (isTyping(info) && g.skycompass && (s.gCompN | 0) < TG.GEAR.skycompass.v.perStage) { s.gCompN = (s.gCompN | 0) + 1; const gold = V(s, "skycompass", "gold"); s.gold += gold; s.events.push({ k: "gearCompass", gold }); }   // 浮島羅盤（12-09 改版：原本「打字題多 5 秒」，但打字題只在營地出、本來就不限時＝沒有作用）
        const phrase = isPhrase(info), tense = !!(info.gp && TENSE_GP.includes(info.gp));
        if (phrase) TG.gearPhrase(s);
        else {   // 12-09：片語題第二大陸 22 關只有 6 關出得多 → 一般題也算（長戟較短、長弓每 2 題 1 次）
          if (g.tidehalberd) s.gHalT = Math.max(s.gHalT || 0, TG.GEAR.tidehalberd.v.tAny);
          if (g.excl_elf && ++s.gElfAcc >= TG.GEAR.excl_elf.v.anyEvery && s.time - s.gStarLast >= TG.GEAR.excl_elf.v.icd) { s.gElfAcc = 0; s.gStarArrow = true; }
        }
        if (tense) TG.gearTenseAny(s);
        else if (g.excl_knight) TG.gearTenseAny(s, TG.GEAR.excl_knight.v.healAnyMul);   // 專屬劍：非時態題回一半（時態題只在約 4 成關卡出現）
        if (g.nightlantern && s.cr && s.cr.revealT > 0) s.cr.revealT = Math.max(s.cr.revealT, TG.REVEAL_T + V(s, "nightlantern", "revealAdd"));   // 點燈提燈：現形多 2 秒
        if (info.revenge) {
          if (g.tidehourglass && (s.gHourN | 0) < V(s, "tidehourglass", "perStage")) {   // 潮汐沙漏：復仇題答對多能量（滿了改金幣）
            s.gHourN = (s.gHourN | 0) + 1;
            const gain = TG.addEnergy(s, V(s, "tidehourglass", "energy"), "gear"); let gold = 0;
            if (gain <= 0) { gold = V(s, "tidehourglass", "goldIfFull"); s.gold += gold; }
            s.events.push({ k: "gearHourglass", gain, gold });
          }
          if (c >= 1) dusk(s, TG.DUSK.drops.revenge, "revenge", TG.DUSK.drops.revengePerStage, "duskRev");   // 復仇題（錯題本）答對 +1 暮影碎片（每關 ≤2）
          if (t.dusknotes) dusk(s, TG.TALENTS.dusknotes.fx.revengeDusk, "notes", TG.TALENTS.dusknotes.fx.perStage, "duskNotes");
        }
        if (t.calmbell && isTyping(info) && (info.try || 1) === 1 && (s.gCalmN | 0) < TG.TALENTS.calmbell.fx.perStage) { s.gCalmN = (s.gCalmN | 0) + 1; TG.addEnergy(s, TG.TALENTS.calmbell.fx.typingFirstEnergy, "talent"); }
        if (t.shieldbreak && info.kind === "spell") {   // 字盾崩解：剛破盾的那隻暈 1 秒（魔王 ×0.3；Be 小怪不碰）
          for (const e of s.enemies) if (!e.shield && TG.ENEMIES[e.type] && TG.ENEMIES[e.type].shield && !e._t4St && !TG.ENEMIES[e.type].beMinion) { e._t4St = 1; e.frozenT = Math.max(e.frozenT || 0, TG.TALENTS.shieldbreak.fx.spellStun * (TG.ENEMIES[e.type].boss ? BOSS_CTL : 1)); }
        }
        if (t.twelve) { const cf = s.comboFresh || 0, E = TG.TALENTS.twelve.fx; if (cf > 0 && cf % E.every === 0 && cf !== s._t4Combo) { s._t4Combo = cf; s.gTwelveT = E.t; s.events.push({ k: "talentTwelve", n: cf }); } }
      },
      onSummon(s) {   // 專屬藤杖：召喚神獸時，自己的樹靈回滿血、多撐幾秒
        if (!G_(s).excl_sylph) return;
        const add = V(s, "excl_sylph", "spiritTimeAdd");
        for (const a of s.allies) if (TG.Hero && a.kind === TG.Hero.SPIRIT && a.owner === 0) { if (a.maxHp) a.hp = a.maxHp; a.t += add; }
      },
      // 模擬：第二大陸起的裝備（gear_c2.json botLoadout；「excl」＝這位主角的專屬武器）。第一大陸、無盡模式照舊
      //   12-09 三家共識 D：星數改成 80% 孩子 journey_sim（4 種子）實際走到該關時的中位數（原本第 39～44 關 專屬★3～4／暮影鎧★4／沙漏★2～3，比真實高一星）；
      //   from＝已通過關數（第 from+1 關起）。第 45 關起（第三大陸）沿用第二大陸結束時的 專屬★3／暮影鎧★3／沙漏★2
      botOpts(opts, st) {
        if (!st || (st.c | 0) < 1) return;
        const cl = st.i | 0, L = [
          { from: 22, gear: ["sword", "plate", "ring"], stars: { sword: 3, plate: 3, ring: 3 } },
          { from: 24, gear: ["duskblade", "plate", "ring"], stars: { duskblade: 1, plate: 3, ring: 3 } },
          { from: 27, gear: ["duskblade", "duskmail", "tidehourglass"], stars: { duskblade: 2, duskmail: 1, tidehourglass: 1 } },
          { from: 29, gear: ["duskblade", "duskmail", "tidehourglass"], stars: { duskblade: 3, duskmail: 2, tidehourglass: 1 } },
          { from: 35, gear: ["duskblade", "duskmail", "tidehourglass"], stars: { duskblade: 3, duskmail: 3, tidehourglass: 2 } },
          { from: 37, gear: ["excl", "duskmail", "tidehourglass"], stars: { excl: 1, duskmail: 3, tidehourglass: 2 } },
          { from: 40, gear: ["excl", "duskmail", "tidehourglass"], stars: { excl: 2, duskmail: 3, tidehourglass: 2 } },
          { from: 43, gear: ["excl", "duskmail", "tidehourglass"], stars: { excl: 3, duskmail: 3, tidehourglass: 2 } }].filter(x => cl >= x.from).pop();
        if (!L) return;
        const hid = (opts.kit && opts.kit.hero) || (opts.heroes && opts.heroes[0] && opts.heroes[0].id) || "knight", ex = "excl_" + hid;
        opts.gear = L.gear.map(id => id === "excl" ? ex : id);
        opts.gearLv = {}; for (const k of Object.keys(L.stars)) opts.gearLv[k === "excl" ? ex : k] = L.stars[k];
        // 第 4 層天賦：一般孩子每關約 2 星，依第二大陸星數照 dusknotes → calmbell → shieldbreak → quakeplus 學
        //   12-09：要先有第 3 層（80% 孩子 journey_sim：進第二大陸時有 復仇筆記、大招專注），原本少了這步 → 第 4 層一個都學不到
        const own = Object.fromEntries((opts.talents || []).map(x => [x, 1])), c2 = (cl - 22) * 2;
        for (const id of ["notes", "focus"]) TG.talentLearn(own, id, 66);
        for (const id of ["dusknotes", "calmbell", "shieldbreak", "quakeplus"]) TG.talentLearn(own, id, 66, c2);
        opts.talents = Object.keys(own);
      }
    });
    if (TG.Hero && TG.Hero.wrapAllStats) TG.Hero.wrapAllStats();   // 數值包一層（20 級以上成長減半、等級同步）：全部主角／同伴檔都載入了
  }
  // ═════════ 三大陸第 3 批：第二大陸增益卡 15 張（cards_c2.json）。出現條件多兩個鍵：continent（第幾塊大陸起）、region（該大陸第幾區起）
  function require_cards_c2() {
    const cOf = s => (s && s.stage ? s.stage.c | 0 : 0);
    const isTyping = info => !!info && (info.kind === "typein" || info.kind === "spell");
    const BOSS_CTL = 0.3;
    const reqBase = TG.cardReqOk;
    TG.cardReqOk = function (s, req) {
      if (req && (req.continent !== undefined || req.region !== undefined)) {
        if (!s || !s.stage || s.stage.endless) return false;
        if (req.continent !== undefined && cOf(s) + 1 < req.continent) return false;
        if (req.region !== undefined && (cOf(s) + 1 !== (req.continent || cOf(s) + 1) || TG.contRegionIdx(s.stage) + 1 < req.region)) return false;
        const r = Object.assign({}, req); delete r.continent; delete r.region; return reqBase(s, r);
      }
      return reqBase(s, req);
    };
    const maxOf = (s, id, k, d) => TG.cardActive(s, "custom:" + id).list.reduce((a, f) => Math.max(a, f[k] || 0), d);
    const minOf = (s, id, k) => TG.cardActive(s, "custom:" + id).list.reduce((a, f) => Math.min(a, f[k] || 1), 1);
    const CC = TG.CARD_CUSTOM;
    // 打字題答對：多 1 格能量（先存進卡片能量存摺，照紅線 1 每題最多領 2 格）；進化再 +5 金
    CC.c2Typing = (s, h, ph, f, info) => { if (ph !== "answer" || !isTyping(info)) return; s.energyBank = (s.energyBank || 0) + (f.energy || 0); if (f.gold) s.gold += f.gold; };
    // 燈籠：夜晚／迷霧的主角光圈 ×mul（下面 terrainLit 讀）
    CC.c2Lamp = () => {};
    // 進化潮汐城牆：前 3 隻不扣命（超過一般卡片上限 2，只有這張）
    CC.c2Shield = (s, h, ph, f) => { if (ph === "take") s.castleShield = Math.max(s.castleShield || 0, f.n || 3); };
    // 時之沙漏：每答對 1 題，全場怪慢一下（取最大、只刷新時間；魔王 ×0.3）
    CC.c2Slow = (s, h, ph, f) => { if (ph !== "answer") return; for (const e of s.enemies) { const b = (TG.ENEMIES[e.type] || {}).boss; e.slowF = Math.max(e.slowF || 0, (1 - (f.mul || 1)) * (b ? BOSS_CTL : 1)); e.slowT = Math.max(e.slowT || 0, f.t || 3); } };
    // 暮影鍛爐：升級塔金幣打折（下面 upgradeCost 讀）
    CC.c2Forge = () => {};
    // 打字傳說：打字題答對 → 主角下 n 下普攻 ×2
    CC.c2NextHit = (s, h, ph, f, info) => { if (ph === "answer" && isTyping(info)) { s.c2Hit = Math.max(s.c2Hit | 0, f.n || 1); s.c2HitMul = f.mul || 2; } };
    // 巨獸剋星：對魔王傷害（下面 damageTaken 讀）
    CC.c2BossDmg = () => {};
    // 全清之星：連對每 6 題 → 主角與同伴回滿血、全塔攻速 +15% 8 秒
    CC.c2Combo6 = (s, h, ph, f) => {
      if (ph !== "answer" || !s.comboFresh || s.comboFresh % (f.every || 6)) return;
      for (const x of s.heroes) if (x.dead <= 0) x.hp = x.maxHp || x.hp;
      s.cardTmp.push({ op: "towerSpd", mul: f.spd || 1.15, t: f.t || 8, near: 0, x: 0, y: 0 });
      s.events.push({ k: "cardFx", id: "c2_allclear", x: 150, y: 200, r: 0 });
    };
    const up0 = TG.upgradeCost;
    TG.upgradeCost = (type, lv, s) => { const c = up0(type, lv, s); if (!s || !s.cards) return c; const m = minOf(s, "c2Forge", "mul"); return m < 1 ? Math.round(c * m) : c; };
    if (TG.terrainLit && TG.TERRAIN) {
      const lit0 = TG.terrainLit;
      TG.terrainLit = function (s, x, y) {
        if (lit0(s, x, y)) return true;
        const m = Math.max(maxOf(s, "c2Lamp", "mul", 1), s.gLightMul || 1), d = s.terrain && TG.TERRAIN[s.terrain]; if (m <= 1 || !d || !d.light) return false;
        return s.heroes.some(h => h && h.dead <= 0 && Math.hypot(h.x - x, h.y - y) <= d.light * m);
      };
    }
    TG.registerMod({
      name: "cardsC2",
      onNewGame(s) { s.c2Hit = 0; s.c2HitMul = 2; },
      damageTaken(d, e, s) {
        if (!s.cards || !s.cards.held.length) return d;
        if ((TG.ENEMIES[e.type] || {}).boss && cOf(s) < 2) { const m = maxOf(s, "c2BossDmg", "mul", 1); if (m > 1) d *= m; }
        if (s.c2Hit > 0 && TG.dmgSource() === "hero") { s.c2Hit--; d *= Math.min(3, s.c2HitMul || 2); }
        return d;
      }
    });
    TG.CARD_ON = TG.CARD_ON && TG.CARD_ON.concat(["c2_tidecoin", "c2_typingink", "c2_sandslow", "c2_skywind", "c2_crystalshard", "c2_lamp", "c2_review", "c2_tidewall", "c2_hourglass",
      "c2_duskforge", "c2_summonmoon", "c2_typinglegend", "c2_eclipse", "c2_giantbane", "c2_allclear"]);
  }
})(typeof window !== "undefined" ? window : globalThis);
