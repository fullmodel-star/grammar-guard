// 外掛：knight（引擎端，node 可載入）— v3 文法騎士：三種絕招、技能樹的騎士專屬效果、戰力公式、存檔遷移
// 負責：第 5 組（騎士引擎）。合約：mods/CONTRACT_v3.md §8（§8.1–8.5、§8.2a）、mods/CONTRACT_hero.md。數值一律讀 _data/knight_tree.json（TG.DATA_KNIGHT → TG.KNIGHT）。
// 11-29：怒氣、詠唱、技能點、經驗、封頂、戰力框架、機器人搬到四位主角共用的 mods/hero_core.js；本檔只留騎士自己的部分，TG.knight* 名稱照舊（接到 TG.Hero）。
// 載入順序：hero_core 之後、其他主角檔與 gear 之前（技能樹的加法先算，gear 的倍率後算；封頂另外排在所有外掛最後，見 hero_core 的 ensureCap）。
//
// 開關：只有開局參數 opts.knight = { tree, ult, chant, tiers?, cleared? }（或通用的 opts.kit）存在時才啟用（s.kn，同一個物件也在 s.hk）；沒給＝舊流程。
//   tiers＝徽章階級 { gp: 0～3 }（TG.badgeTiers(S.mods.gear)，選填，給徽章節點、金牌強化、第 3 級演出判斷）；cleared＝已通關數（選填，給絕招解鎖複查）。
//
// 給畫面（第 6 組）用的入口：
//   TG.knightReady(s)／TG.knightCastWait(s)／TG.knightChantPlan(s)／TG.knightCast(s, oks)／TG.knightInfuse(s)／TG.knightTier(s, chantOk)
//   技能樹：TG.knightPoints／knightSpent／knightValid／knightCanLearn／knightLearn／knightAutoFirst／knightUltOk／knightUltsUnlocked
//   經驗：TG.knightXpNeed／knightXpFor／knightGainXp／knightStageXp／knightLevelUp／knightDailyRewardXp（hero_core 定義，四位共用）
//   戰力：TG.knightPowerDisplay（顯示）／TG.knightBuildR（配裝倍率 R）／TG.knightPowerHpMul（給第 1 組的 powerHpMul）— 都看「目前主角」是誰
// 紅線（老闆裁示）：任何絕招都不打 Be 小怪（不傷、不暈、不推，仍要點對主詞）、不會把字盾拿掉（仍要拼字）；怒氣只由答題、擋怪、灌注增加。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  if (!TG.Hero && typeof require !== "undefined") require("./hero_core.js");
  const Hero = TG.Hero; if (!Hero) return;
  const H = Math.hypot;

  // ═════════ 資料（合約 §8.3；數值以 JSON 為準）
  const D = TG.DATA_KNIGHT || null, tr = (D && D.tree) || {};
  TG.KNIGHT = {
    VER: 1,
    ON: !!D,                                    // knight.data.js 是 null（--empty 基準）時整個外掛不啟用
    BOT: true,                                  // 模擬機器人（regression botOpts）帶 v3 騎士配置。合約 §8.2a：第 1 組以「TG.knightBuildR 存在」切換新戰力公式＋botLvByCleared，
                                                //   本檔一載入三件事同時生效；要看「新曲線但舊騎士」的對照才設 false
    RAGE: (D && D.rage) || { max: 100, minCastInterval: 30, keepAfterCastMax: 40 },
    RAGE_MAX: (D && D.rage && D.rage.max) || 100,
    CHANT: (D && D.chant) || { time: 12, okMul: 1.5, wrongMul: 1 },
    EVO_LV: (D && D.level && D.level.evoLv) || TG.KNIGHT_EVO_LV,
    LEVEL: (D && D.level) || null,              // xpNeed／xpCum／botLvByCleared
    XP: (D && D.xp) || null,
    POINTS_PER_LV: (D && D.level && D.level.pointsPerLevel) || 2,
    UNLOCK_LV: tr.tierLv || [3, 5, 7, 10, 15, 20],
    PATHS: tr.paths || [],
    RULES: tr.rules || {},
    TREE: tr.nodes || [],
    ULTS: (D && D.ults) || { wall: { name: "盾牆", unlock: { lv: 1 } } },
    BADGES: (D && D.badges) || null,            // tiers／phase1／groups（徽章組 A～F）
    CAPS: (D && D.caps) || {},
    TEAM_POWER: (D && D.teamPower) || null
  };
  const K = TG.KNIGHT, R = K.RAGE, CAPS = K.CAPS;
  K.ULT_IDS = Object.keys(K.ULTS).filter(id => K.ULTS[id] && typeof K.ULTS[id] === "object" && K.ULTS[id].name);
  K.CHANT_MODES = ["ask", "auto", "off"];
  K.GOLD_ON = !!(K.BADGES && K.BADGES.phase1 && K.BADGES.phase1.goldEnabled);   // 第 1 期金牌關閉 → fxGold 不會生效
  K.ULT_PATH = { wall: "guard", tense3: "blade", beWrath: "chant" };
  const NODE = {}; for (const n of K.TREE) NODE[n.id] = n;

  const isBoss = Hero.isBoss, isFly = Hero.isFly, isBeMinion = Hero.isBeMinion;   // 紅線：絕招一律不碰 Be 小怪
  const knightOf = s => { const h = s && s.heroes && s.heroes[0]; return h && (h.id || "knight") === "knight" ? h : null; };   // 主角＝隊伍第 1 位（夥伴版騎士不算）
  // 12-08 城門長槍：魔王停在城門攻城時（e.atGate），騎士普攻伸得到 reach 以內的牠（騎士攻擊距離只有 26，站在原位常常差 10 來格打不到，
  //   城門邊只剩 1～2 座塔在打 → 第 15 關九頭蛇「到城門＝輸」的懸崖）。和精靈的守門藤蔓、弓手的城門狙擊同一類天生本領；
  //   本關作答 needAnswer 題後才有（答對答錯都算、逾時略過不算）：一題都不答的玩家不能因此多過關（紅線）。
  TG.KNIGHT_GATE = { reach: 120, needAnswer: 1 };
  // 騎士主角狀態（s.kn；主角不是騎士回 null）
  const KN = s => { const kn = Hero.state(s); return kn && kn.hero === "knight" ? kn : null; };

  // ═════════ 舊名接到共用核心（行為不變）
  TG.knightState = KN;
  // 這位英雄這一局用不用怒氣、上限多少：TG.heroRageMax(s, idx)（hero_core）
  TG.knightRageOn = s => !!KN(s);
  TG.knightPoints = Hero.points;
  TG.knightSpent = tree => Hero.spent("knight", tree);
  TG.knightPointsLeft = (tree, lv) => TG.knightPoints(lv) - TG.knightSpent(tree);
  TG.knightValid = (tree, lv, tiers) => Hero.valid("knight", tree, lv, tiers);
  TG.knightCanLearn = (tree, id, lv, tiers) => Hero.canLearn("knight", tree, id, lv, tiers, (t, l, ti) => TG.knightValid(t, l, ti));
  TG.knightLearn = (tree, id, lv, tiers) => { if (!TG.knightCanLearn(tree, id, lv, tiers)) return false; tree[id] = 1; return true; };
  TG.knightReset = tree => Hero.reset("knight", tree);   // 重置免費
  TG.knightAutoFirst = (tree, lv, tiers) => Hero.autoFirst("knight", tree, lv, tiers);
  TG.knightRefTree = (lv, order) => Hero.refTree("knight", lv, order);
  TG.knightUltOk = (id, lv, tiers, cleared, keep) => Hero.ultOk("knight", id, lv, tiers, cleared, keep);
  TG.knightUltsUnlocked = (lv, tiers, cleared) => Hero.ultsUnlocked("knight", lv, tiers, cleared);
  TG.knightMods = (tree, ult, tiers) => Hero.mods("knight", tree, ult, tiers);
  TG.knightAddRage = Hero.addRage;
  TG.knightRageFor = Hero.rageFor;
  TG.knightCanInfuse = Hero.canInfuse;
  TG.knightInfuse = Hero.infuse;
  TG.knightCastGap = Hero.castGap;
  TG.knightCastWait = Hero.castWait;
  TG.knightReady = Hero.ready;
  TG.knightTier = Hero.tier;
  TG.knightChantPlan = Hero.chantPlan;
  TG.knightChantResult = Hero.chantResult;
  TG.knightCast = Hero.cast;
  TG.knightBotBuild = (lv, cleared) => Hero.botBuild("knight", lv, cleared);
  TG.knightBotCast = Hero.botCast;
  TG.knightEnsureCap = Hero.ensureCap;

  // ═════════ 三招（合約 §8.2）
  const stunFor = Hero.stunFor, tgt = Hero.target, ultHurt = Hero.hurt, ultEvent = Hero.ultEvent, applyArmor = Hero.applyArmor;
  function openWall(s, h, dur, r, self) {
    const kn = s.kn;
    h.wallT = Math.max(h.wallT || 0, dur); kn.wallT = Math.max(kn.wallT || 0, dur); kn.wallR = r; kn.wallSelf = self;
  }
  const ULT = {
    // 盾牆：半徑內地面怪全部擋住（不限擋怪數）、騎士受傷減半；開場重擊（穿甲）
    wall(ctx) {
      const { s, h, U } = ctx, W = K.ULTS.wall;
      const r = (U.radius !== undefined ? U.radius : W.radius) + (U.radiusAdd || 0);
      const dur = Math.min(W.durationCap || 10, (W.duration + (U.durationAdd || 0)) * (W.durationScale === "Pc" ? ctx.Pc : 1));
      const self = Math.min(W.selfDamageTaken, U.selfDamageTaken !== undefined ? U.selfDamageTaken : W.selfDamageTaken);
      openWall(s, h, dur, r, self);
      const hit = [];
      for (const e of s.enemies.slice()) if (!isFly(e) && H(e.x - h.x, e.y - h.y) <= r) { const p = tgt(e); if (ultHurt(ctx, e, W.strike.mul, false)) hit.push(p); }
      ultEvent(ctx, 0, 1, hit, "STOP", { radius: r, dur });
    },
    // 時態三連斬：三刀排進 s.kn.q，依遊戲時間結算（json.ults.tense3.hitAt 依演出等級，對齊 KnightFX 刀光）
    tense3(ctx) {
      const T = K.ULTS.tense3, U = ctx.U, hits = T.hits.slice();
      if (U.extraHit) hits.push(U.extraHit);
      const tab = (T.hitAt && T.hitAt[ctx.tier]) || [], n = hits.length;
      Hero.queue(ctx, hits.map((hd, i) => ({ at: tab[i] !== undefined ? tab[i] : (T.duration || 0.6) * i / Math.max(1, n - 1), i, n, hd, ctx, fn: tenseHit })));
    },
    // Be 之怒：am／is／are 三圈各打一次、全部暈眩、護甲歸零；Be 巨人額外扣最大血（每關上限）
    beWrath(ctx) {
      const { s, h, U, kn } = ctx, B = K.ULTS.beWrath, rm = U.radiusMul || 1;
      const stun = U.stun !== undefined ? U.stun : B.stun, armT = U.armorZeroTime !== undefined ? U.armorZeroTime : B.armorZeroTime;
      const rings = B.rings || [];
      let outer = 0;
      rings.forEach((rg, i) => {
        const r = rg.radius * rm, hit = []; outer = Math.max(outer, r);
        for (const e of s.enemies.slice()) if (H(e.x - h.x, e.y - h.y) <= r) { const p = tgt(e); if (ultHurt(ctx, e, rg.mul, B.fly !== false)) hit.push(p); }
        ultEvent(ctx, i, rings.length, hit, rg.label, { radius: r });
      });
      for (const e of s.enemies) {
        if (isBeMinion(e) || H(e.x - h.x, e.y - h.y) > outer) continue;
        e.frozenT = Math.max(e.frozenT || 0, stunFor(ctx, e, stun, B.stunCap));
        if (armT) { e.knArmT = Math.max(e.knArmT || 0, armT); applyArmor(e); }
      }
      const per = B.beBossCutPerStage || 0;
      for (const e of s.enemies.slice()) {
        if (kn.beCut >= per) break;
        const b = TG.ENEMIES[e.type] || {};
        if (b.mech === "be" && H(e.x - h.x, e.y - h.y) <= outer) { TG._hurt(s, e, e.maxHp * (B.beBossMaxHpCut || 0), true); kn.beCut++; }
      }
    }
  };
  // 三連斬每一刀
  function tenseHit(job) {
    const { ctx, hd, i, n } = job, { s, h, U } = ctx, hit = [];
    const inR = r => s.enemies.filter(e => !isBeMinion(e) && (hd.fly !== false || !isFly(e)) && H(e.x - h.x, e.y - h.y) <= r);
    if (hd.onlyMarked) {
      for (const e of inR(hd.radius).filter(e => e.knVulnT > 0)) { const p = tgt(e); if (ultHurt(ctx, e, hd.mul, true)) hit.push(p); }
    } else if (hd.targets) {
      const nT = Math.max(hd.targets, U.futureTargets || 0);
      const list = inR(hd.radius).sort((a, b) => (isBoss(b) - isBoss(a)) || b.hp - a.hp).slice(0, nT);
      const vuln = U.vuln !== undefined ? U.vuln : hd.vuln, vt = U.vulnTime !== undefined ? U.vulnTime : hd.vulnTime;
      for (const e of list) {
        const p = tgt(e);
        if (!ultHurt(ctx, e, hd.mul, true)) continue;
        hit.push(p);
        if (vuln && s.enemies.indexOf(e) >= 0) { e.knVuln = Math.max(e.knVulnT > 0 ? e.knVuln || 0 : 0, vuln); e.knVulnT = Math.max(e.knVulnT || 0, vt || 0); }
      }
    } else {
      for (const e of inR(hd.radius)) {
        const p = tgt(e);
        if (!ultHurt(ctx, e, hd.mul, true)) continue;
        hit.push(p);
        if (s.enemies.indexOf(e) < 0) continue;
        if (hd.pushBack) e.d = Math.max(0, e.d - (isBoss(e) ? (hd.pushBackBoss || 0) : hd.pushBack));
        if (hd.stun) e.frozenT = Math.max(e.frozenT || 0, stunFor(ctx, e, hd.stun, hd.stunCap));
      }
    }
    ultEvent(ctx, i, n, hit, hd.label, { radius: hd.radius });
  }

  // ═════════ 戰力（合約 §8.2a；json.teamPower）— 一律用「標準作答」估，不看本局答得多好
  const TP = () => K.TEAM_POWER || {};
  const ULT_BASE = { wall: 33, tense3: 34, beWrath: 36 };
  // 騎士本身的標準戰力（A＋U）×F；o.noBadge／noStars＝R 用（不算徽章節點與金牌、不算裝備星數）
  function knightPower(b, o) {
    o = o || {};
    let tree = TG.knightValid(b.tree, b.lv, o.noBadge ? {} : b.tiers);
    if (o.noBadge) tree = Object.fromEntries(Object.keys(tree).filter(id => !NODE[id].badge).map(id => [id, 1]));
    const M = TG.knightMods(tree, b.ult, o.noBadge ? {} : b.tiers), st = TG.HEROES.knight.stats(b.lv);
    const SA = TP().standardAnswering || { perMin: 4, firstTry: 0.65 }, a = SA.firstTry;
    const g = {}; for (const id of b.gear || []) g[id] = 1;
    const gk = id => o.noStars ? 0 : Math.max(0, Math.min(2, ((b.gearLv || {})[id] | 0 || 1) - 1));
    const tenseShare = 0.3;
    const weapon = g.sword ? 1 + Math.min(1, SA.perMin * a * tenseShare * (10 + 3 * gk("sword")) / 60) : 1;
    const spdE = g.dagger ? 1 + (1 / (0.5 - 0.05 * gk("dagger")) - 1) * 0.45 : 1;
    const chain = g.ring ? (0.6 + 0.2 * gk("ring")) * 0.5 : 0;
    const hit = Math.min(CAPS.atkHitMulMax || 3, weapon * (1 + M.stat.dmgAdd + M.stat.bossDmgAdd * 0.2));
    const cd = st.cd * M.stat.cdMul, spd = Math.min(CAPS.atkSpeedMulMax || 2.8, spdE);
    let A = st.dmg * hit / cd * spd * (1 + chain) * 0.6;
    if (M.rule.tenseCrit) A *= 1 + (M.rule.tenseCrit.mul - 1) * Math.min(1, cd / M.rule.tenseCrit.every) * 0.5;
    if (M.rule.killChase) A *= 1 + 0.15 * M.rule.killChase.mul;
    const interval = Hero.rageInterval(M, Math.min(M.rage.blockCap, 40 * M.rage.blockPerSec) * 0.75);
    const chantStd = Hero.chantStd(M);
    const U0 = M.ult[b.ult] || {}, any = M.ult.any || {};
    let U = (ULT_BASE[b.ult] || 33) * st.dmg * Math.min(CAPS.ultScaleMax || 2.5, (U0.mul || 1) * (U0.countsAsMul || 1) * chantStd) / interval;
    if (U0.futureTargets) U *= 1.1;
    if (b.ult === "wall" && (U0.radius > 60 || U0.radiusAdd || U0.durationAdd)) U *= 1 + 0.05 * ((U0.durationAdd || 0) + (U0.radiusAdd || 0) / 10 + (U0.radius > 60 ? 1 : 0));
    if (any.armorBreak) U *= 1.05;
    if (any.afterCastHaste) A *= 1 + (1 / any.afterCastHaste.cdMul - 1) * any.afterCastHaste.time / interval;
    if (any.afterCastCrit) A *= 1 + (any.afterCastCrit.mul - 1) / any.afterCastCrit.everyNth * any.afterCastCrit.time / interval;
    let extraBlock = M.stat.block + (M.rule.standGuard ? (M.rule.standGuard.block || 0) * 0.5 : 0);
    if (any.afterCastGuard) extraBlock += (any.afterCastGuard.block || 0) * any.afterCastGuard.time / interval;
    let effHp = (1 + M.stat.hpMul) / (g.plate ? 1 - (0.5 + 0.08 * gk("plate")) : 1);
    if (M.rule.lastStand) effHp *= 1.15;
    if (any.castWall) effHp *= 1.05;
    const F = (1 + 0.15 * extraBlock) * Math.pow(effHp, 0.3);
    return { A, U, F, interval, chantStd, power: (A + U) * F };
  }
  TG.knightPowerParts = Hero.powerParts;
  // 顯示用戰力（含一切：徽章、金牌、裝備星數、同伴、召喚獸）
  TG.knightPowerDisplay = Hero.powerDisplay;
  // 配裝倍率 R＝你的配置 ÷ 同等級、同裝備件數的參考配置（引擎看到這個函式存在，就用新等級曲線與新戰力公式）
  TG.knightBuildR = Hero.buildR;
  // 加難用：powerHpMul = 1 + U[區] × clamp((R − 1.15) ÷ 0.35, 0, 1)；英雄挑戰、鐵人、騎士試煉不加（給第 1 組接 TG.powerHpMul）
  TG.knightPowerHpMul = Hero.powerHpMul;
  TG.knightPowerMul = TG.knightPowerHpMul;   // 空殼舊名（合約 §10）

  // ═════════ 存檔遷移（合約 §8.5）：補 S.hero.day、S.mods.knight，S.ver = 4（之後 hero_core 的遷移再升到 5）
  TG.knightSaveDefault = () => ({ v: 1, tree: {}, ult: "wall", chant: "ask", seenEvo: 0 });
  TG.knightMigrate = function (S) {
    if (!S || typeof S !== "object") return S;
    if (!S.hero || typeof S.hero !== "object" || Array.isArray(S.hero)) S.hero = { lv: 1, xp: 0 };
    const max = (K.LEVEL && K.LEVEL.max) || TG.HERO_MAX || 20, h = S.hero;
    h.lv = Math.max(1, Math.min(max, Math.floor(+h.lv) || 1));   // 不降級
    const need = TG.knightXpNeed(h.lv), xp = Math.floor(+h.xp);
    h.xp = h.lv >= max || !Number.isFinite(xp) || xp < 0 ? 0 : Math.min(xp, Number.isFinite(need) ? need - 1 : xp);
    const dy = h.day;
    if (!dy || typeof dy !== "object" || Array.isArray(dy)) h.day = { d: "", ax: 0 };
    else { dy.d = typeof dy.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dy.d) ? dy.d : ""; const ax = +dy.ax; dy.ax = Number.isFinite(ax) && ax > 0 ? ax : 0; }
    if (!S.mods || typeof S.mods !== "object" || Array.isArray(S.mods)) S.mods = {};
    let m = S.mods.knight;
    if (!m || typeof m !== "object" || Array.isArray(m)) m = S.mods.knight = TG.knightSaveDefault();
    m.v = 1;
    const t = m.tree && typeof m.tree === "object" && !Array.isArray(m.tree) ? m.tree : {};
    m.tree = {}; for (const id of Object.keys(t)) if (NODE[id] && t[id]) m.tree[id] = 1;
    if (!K.ULT_IDS.includes(m.ult)) m.ult = "wall";
    if (!K.CHANT_MODES.includes(m.chant)) m.chant = "ask";
    const se = Math.floor(+m.seenEvo); m.seenEvo = Number.isFinite(se) ? Math.max(0, Math.min(K.EVO_LV.length, se)) : 0;
    // 11-29 絕招解鎖改成四位統一（第 3 招：10 級，或 7 級＋任意 4 銀）。舊條件（7 級＋G01、G03 銀牌）已經拿到 Be 之怒的玩家永久保留；只在第一次讀到舊存檔時判斷一次
    if (!m.keepUlt || typeof m.keepUlt !== "object" || Array.isArray(m.keepUlt)) {
      const ti = TG.badgeTiers ? TG.badgeTiers(S.mods.gear || {}) : {};
      m.keepUlt = h.lv >= 7 && ti.G01 >= 2 && ti.G03 >= 2 ? { beWrath: 1 } : {};
    }
    if (!(+S.ver >= 4)) S.ver = 4;
    return S;
  };
  // 怒氣制與否一律看這一局的 s.kn（TG.heroRageMax／TG.knightRageOn）：引擎、index 怒氣光環、knight.ui 都已改問它們（2026-11-23 整合 G2），
  //   不再設全域旗標 TG.HEROES.knight.rageMax，也不再包 heroUlt／heroCast（拋棄式局面不會影響正式局面）。
  if (K.ON && TG.SAVE_MIGRATIONS && !TG.SAVE_MIGRATIONS.includes(TG.knightMigrate)) TG.SAVE_MIGRATIONS.push(TG.knightMigrate);

  // ═════════ 登錄到共用核心（局內掛勾；順序固定：共用的部分在 hero_core，這裡只放騎士專屬）
  const tenseList = () => TG.GEAR_TENSE || ["G02", "G04", "G05", "G11"];
  const blockedByKnight = (s, e, h) => !!h && h.dead <= 0 && !h.moving && !isFly(e) && (H(h.x - e.x, h.y - e.y) <= 16 || (s.kn.wallT > 0 && H(h.x - e.x, h.y - e.y) <= s.kn.wallR));

  Hero.register({
    id: "knight",
    cfg: K,                                     // 設定物件就是 TG.KNIGHT（畫面與測試直接讀、改）
    data: D,
    def: TG.HEROES.knight,                      // 主角版數值與舊流程大招（engine.js）
    art: "Knight", compArt: true,               // 夥伴版騎士也用 5 階外觀
    intro: { line: "站在路口，把怪擋下來打", fit: "想穩穩過關、喜歡衝前面", theme: "be 動詞、第三人稱與過去式" },   // 選角卡文字（DESIGN_主角選擇 1.1、1.6）
    stageNames: ["見習騎士", "鐵衛騎士", "銀翼騎士", "金獅騎士", "星光傳說騎士", "暮影聖騎士", "晨暮雙星騎士"], badgeTitle: "文法聖騎士",
    evRage: "knightRage", evUlt: "knightUlt",   // 事件名照舊（knight.ui、knight.fx.ui 在聽）
    own: { why: "block", perKey: "blockPerSec", capKey: "blockCap", accKey: "blockAcc", waveKey: "blockWave" },   // 本職怒氣＝擋怪
    refOrder: ["guard", "blade", "chant"],
    botOrder: { wall: ["guard", "blade", "chant"], tense3: ["blade", "chant", "guard"], beWrath: ["chant", "blade", "guard"] },
    ults: ULT,
    stateDef: () => ({ beCut: 0, lastStandN: 0, standT: 0, critReady: false, critLast: -99, chaseLast: -99, tenseAcc: 0, tenseShare: 0.25 }),
    initState(s) {
      const gps = s.stage ? s.stage.gps : [], nq = s.stage ? gps.length + (s.stage.orig || []).length : 0;
      return { tenseShare: s.stage ? (nq ? gps.filter(x => tenseList().includes(x)).length / nq : 0) : 0.25 };
    },
    modsPost(M, ult) { if (M.ult.any.castWall && ult === "wall") delete M.ult.any.castWall; },   // 裝盾牆時城牆之誓改成盾牆 +2 秒、半徑 +20（已在 M.ult.wall）
    afterCast(ctx) { const any = ctx.any; if (any.castWall) openWall(ctx.s, ctx.h, any.castWall, (K.ULTS.wall || {}).radius || 60, (K.ULTS.wall || {}).selfDamageTaken || 0.5); },
    vuln(e, s, kn) { return kn.mods.rule.blockedVuln && blockedByKnight(s, e, knightOf(s)) ? kn.mods.rule.blockedVuln : 0; },
    power: knightPower,
    botShouldCast(s, h) {
      const near = s.enemies.filter(e => H(e.x - h.x, e.y - h.y) < 60).length;
      return !(near < 3 && !s.enemies.some(e => isBoss(e) && H(e.x - h.x, e.y - h.y) < 120));
    },
    hooks: {
      onAnswer(s, ok, info, kn) {
        const M = kn.mods;
        if (!(info.timeout || info.skip)) kn.gateAns = (kn.gateAns || 0) + 1;   // 城門長槍：本關作答題數
        // 時態連擊（bC）：答對時態題 → 下一下普攻爆擊（畫面看真題目的 gp；node 模擬照本關時態題比例）
        if (ok && M.rule.tenseCrit && info.src !== "chant") {
          if (info.gp) { if (tenseList().includes(info.gp)) kn.critReady = true; }
          else if (!s._gUI && info.kind !== "word" && !info.word) { kn.tenseAcc += kn.tenseShare; if (kn.tenseAcc >= 1) { kn.tenseAcc -= 1; kn.critReady = true; } }
        }
      },
      heroStats(st, h, s, kn) {
        const M = kn.mods.stat, any = kn.mods.ult.any || {}, sg = kn.mods.rule.standGuard, stance = sg && kn.standT >= (sg.after || 2);
        st.hp *= 1 + M.hpMul;
        st.dmg *= 1 + M.dmgAdd;
        st.cd *= M.cdMul; if (kn.hasteT > 0 && any.afterCastHaste) st.cd *= any.afterCastHaste.cdMul;
        st.block += M.block + (kn.guardT > 0 && any.afterCastGuard ? any.afterCastGuard.block || 0 : 0) + (stance ? sg.block || 0 : 0);
        if (stance) st.range += sg.rangeAdd || 0;
        st.regen = (st.regen + M.regenAdd) * M.regenMul * (stance && sg.regenMul ? sg.regenMul : 1);
        if (M.fly) {
          if (s.gearOn && s.gearOn.spear && kn.mods.rule.spearRangeAdd) st.range = Math.max(st.range, 44 + 6 * (TG.gearK ? TG.gearK(s, "spear") : 0)) + kn.mods.rule.spearRangeAdd;
          st.fly = true;
        }
        st.pierce = Math.max(2, M.pierce || 0);
        const G = TG.KNIGHT_GATE;   // 城門長槍（見檔頭 TG.KNIGHT_GATE）
        if (G && G.reach > 0 && (kn.gateAns || 0) >= (G.needAnswer || 0)) for (const e of s.enemies) if (e.atGate) st.range = Math.max(st.range, Math.min(G.reach, H(e.x - h.x, e.y - h.y) + 1));
        return st;
      },
      // 盾牆半徑大於引擎內建的 60 時，60～半徑之間的地面怪也停住
      enemyMove(s, e, kn) {
        if (!(kn.wallT > 0) || kn.wallR <= 60 || isFly(e)) return;
        const h = knightOf(s);
        if (h && h.dead <= 0 && H(h.x - e.x, h.y - e.y) <= kn.wallR) return false;
      },
      towerStats(st, tw, s, kn) {
        const w = Math.max((kn.mods.ult.any && kn.mods.ult.any.wallTowerSpd) || 0, kn.ult === "wall" ? ((kn.mods.ult.wall || {}).wallTowerSpd || 0) : 0);   // g8 不落城門：和城牆之誓取大、不相加
        if (w && kn.wallT > 0) st.cd /= 1 + Math.min(w, CAPS.towerSpdPoolMax || 0.5);
        return st;
      },
      afterUpdate(s, dt, kn, h, idx) {
        const M = kn.mods, any = M.ult.any || {}, rule = M.rule;
        // 受傷調整：盾牆中 selfDamageTaken（引擎已算 0.5）、放招後守勢、守位金牌 → 把多扣的補回來
        if (kn._alive && h.dead <= 0 && h.hp < kn._hp0) {
          let f = 1;
          if (kn.wallT > 0 && h.wallT > 0 && kn.wallSelf < 0.5) f = Math.min(f, kn.wallSelf / 0.5);
          if (kn.guardT > 0 && any.afterCastGuard) f = Math.min(f, any.afterCastGuard.damageTaken);
          if (rule.standGuard && rule.standGuard.damageTaken && kn.standT >= (rule.standGuard.after || 2)) f = Math.min(f, rule.standGuard.damageTaken);
          if (rule.blockedHitTaken && h.blockedN > 0) f = Math.min(f, rule.blockedHitTaken.mul);   // g7 暮影壁壘：擋著怪時受傷 −10%
          if (f < 1) h.hp += (kn._hp0 - h.hp) * (1 - f);
        }
        // 不屈（g5）：每關 1 次致命傷留 1 滴血＋自動盾牆（不耗怒氣、不算放絕招）；否則復活快 reviveCut 秒
        if (kn._alive && h.dead > 0) {
          const ls = rule.lastStand;
          if (ls && kn.lastStandN < (ls.perStage || 1)) {
            kn.lastStandN++; h.dead = 0; h.hp = ls.keepHp || 1;
            for (let i = s.events.length - 1; i >= 0; i--) if (s.events[i].k === "heroDown" && s.events[i].idx === idx) { s.events.splice(i, 1); break; }
            openWall(s, h, ls.wall || 3, (K.ULTS.wall || {}).radius || 60, (K.ULTS.wall || {}).selfDamageTaken || 0.5);
            s.events.push({ k: "knightLastStand", x: h.x, y: h.y });
          } else if (rule.reviveCut) h.dead = Math.max(0.5, h.dead - rule.reviveCut);
        }
        // g8 不落城門：盾牆結束那一刻震開半徑內地面怪（倍率×主角普攻、減速；魔王減速只吃 3 成）
        const EQ = kn.ult === "wall" && M.ult.wall && M.ult.wall.endQuake;
        if (EQ && kn._wPrev > 0 && !(kn.wallT > 0) && h.dead <= 0) {
          const base = (h.st ? h.st.dmg : 0) * Math.sqrt(s.hpMul || 1), hit = [];
          for (const e of s.enemies.slice()) if (!isFly(e) && !isBeMinion(e) && H(e.x - h.x, e.y - h.y) <= EQ.radius) { hit.push(Hero.target(e)); TG._hurt(s, e, base * EQ.mul, 2); if (s.enemies.indexOf(e) >= 0) Hero.slow(s, e, EQ.slow, EQ.slowT); }
          s.events.push({ k: "knightQuake", x: h.x, y: h.y, radius: EQ.radius, targets: hit });
        }
        kn._wPrev = kn.wallT;
        // 擋怪怒氣：擋住 ≥1 隻地面怪的每一秒 +blockPerSec，每波上限 blockCap
        if (h.dead <= 0 && h.blockedN > 0) Hero.ownRage(s, dt);
        kn.standT = h.dead > 0 || h.moving ? 0 : kn.standT + dt;
        // 普攻追加：打魔王加成、穿甲補差、爆擊（時態連擊／完成斬替代效果取最大、不相乘）、完成式追擊（不連鎖、不爆擊）
        const st = h.st;
        if (st) for (const ev of s.events) {
          if (ev.k !== "slash" || ev.idx !== idx || ev._kn) continue;
          ev._kn = 1;
          const base = st.dmg * Math.sqrt(s.hpMul || 1), e = s.enemies.find(o => H(o.x - ev.x, o.y - ev.y) < 2);
          if (e) {
            if (M.stat.bossDmgAdd && isBoss(e)) TG._hurt(s, e, base * M.stat.bossDmgAdd, 2);
            if ((st.pierce || 2) > 2 && !TG.HERO_PIERCE_STAT && s.enemies.indexOf(e) >= 0) { const ar = e.armor || 0, x = Math.max(0, ar - 2) - Math.max(0, ar - st.pierce); if (x > 0) TG._hurt(s, e, x, true); }
            let c = 1;
            if (kn.critReady && rule.tenseCrit && s.time - kn.critLast >= rule.tenseCrit.every) { c = Math.max(c, rule.tenseCrit.mul); kn.critReady = false; kn.critLast = s.time; }
            if (kn.critT > 0 && any.afterCastCrit) { kn.critN++; if (kn.critN % (any.afterCastCrit.everyNth || 3) === 0) c = Math.max(c, any.afterCastCrit.mul); }
            if (rule.everyNthCrit) { kn.nthN = (kn.nthN || 0) + 1; if (kn.nthN % rule.everyNthCrit.n === 0) c = Math.max(c, rule.everyNthCrit.mul); }   // b8 替代效果：每第 5 下 ×2.5
            if (c > 1 && s.enemies.indexOf(e) >= 0) { TG._hurt(s, e, base * (c - 1), 2); s.events.push({ k: "knightCrit", x: e.x, y: e.y, mul: c }); }
          } else if (rule.killChase && s.time - kn.chaseLast >= (rule.killChase.every || 1)) {
            const kc = rule.killChase;
            let best = null, bd = kc.radius || 40;
            for (const o of s.enemies) { const dd = H(o.x - ev.x, o.y - ev.y); if (dd <= bd && !isBeMinion(o) && (kc.fly || !isFly(o)) && TG.every("targetable", o, s, h)) { best = o; bd = dd; } }
            if (best) { kn.chaseLast = s.time; s.events.push({ k: "chain", pts: [[ev.x, ev.y], [best.x, best.y]] }); TG._hurt(s, best, base * kc.mul, 2); }
          }
        }
      }
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
