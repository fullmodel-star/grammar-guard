// 外掛：hero_mage（引擎端，node 可載入）— 冰雪法師（程式代號 mage）「主角版」。②法師組的檔；合約 mods/CONTRACT_hero.md
// 夥伴版法師在 mods/companions.js（維持原樣，不要動）。
// 資料：_data/hero_mage.json → node _data/gen_data.mjs --only=hero_mage → mods/hero_mage.data.js（TG.DATA_HERO_MAGE）。數值一律讀資料檔。
// 打法：站後面遠射、不擋路；本關作答過 1 題後普攻讓怪減速（打得到飛行）；三招＝冰封／暴風雪／冰晶爆裂；本職怒氣＝場上有被法師減速（或凍住）的怪的每一秒。
// 控場上限（法師最容易讓怪動不了）：凍住一律走 iceFreeze（Hero.freeze：最長 2 秒、魔王 ×0.3、Be 小怪不碰；再加「同一隻怪解凍後一段時間內法師不能再凍」），
//   減速一律走 Hero.slow（取最大值不相乘、魔王 ×0.3、Be 小怪不碰）。任何絕招與節點追加傷害都不打 Be 小怪（紅線）。
//
// 給演出（⑤）的事件：heroUlt（核心格式）— 暴風雪每秒一擊另帶 cx, cy（雪區中心）、radius、dur；
//   mageHeart { x, y, n }（永凍之心自動冰封）；mageShard { x, y, r }（打倒怪的冰屑）；mageCrit { x, y, mul }（普攻重擊）。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  if (!TG.Hero && typeof require !== "undefined") require("./hero_core.js");
  const Hero = TG.Hero; if (!Hero) return;
  const H = Math.hypot;
  const isBoss = Hero.isBoss, isBe = Hero.isBeMinion;
  const D = TG.DATA_HERO_MAGE || null;
  const CHILL = (D && D.chill) || { slow: 0.3, time: 1.5 };
  const LOCK = D && D.freezeLock !== undefined ? D.freezeLock : 8;

  // 法師的凍住：Hero.freeze（≤2 秒、魔王 ×0.3、Be 小怪不碰）＋防連凍：解凍後 LOCK 秒內法師不能再凍同一隻（冰封接永凍之心也不會超過 2 秒）。回傳實際秒數
  function iceFreeze(s, e, t) {
    if (isBe(e) || s.time < (e.mgLock || 0)) return 0;
    const v = Hero.freeze(s, e, t);
    if (v > 0) e.mgLock = s.time + v + LOCK;
    return v;
  }
  const inRange = (s, x, y, r) => s.enemies.filter(e => !isBe(e) && H(e.x - x, e.y - y) <= r);
  const slowed = e => e.slowT > 0 || e.frozenT > 0;   // 「被減速或凍住」＝任何來源（法師、冰霜塔…）
  // 獨自守城：第 1～3 關（夥伴解鎖前）而且沒帶夥伴 → 傷害加成（遠程主角沒人擋路，補開頭）。英雄挑戰、後面的關卡（含故意不帶夥伴）都沒有
  // 寒氣覺醒：本關作答過幾題（答對答錯都算、逾時略過不算）。一題都不答的玩家拿不到法師的被動（紅線：零答題不能因為換主角多過關）；答錯不懲罰
  const woke = (kn, key) => !(kit.data[key] || {}).needAnswer || kn.answered >= kit.data[key].needAnswer;
  const alone = s => !!(s.stage && !s.heroic && s.heroes.length === 1 && s.stage.i < (TG.COMP && TG.COMP.firstUnlock ? TG.COMP.firstUnlock() : 3));

  // ═════════ 三招
  // 暴風雪下在哪：每隻怪往前 lead 的位置當候選點，挑圈內「權重」最大的（魔王算 4、越靠近城堡權重越高）
  function bestZone(s, h, r, lead) {
    const list = s.enemies.filter(e => !isBe(e));
    let best = { x: h.x, y: h.y, score: 0, n: 0, boss: false };
    for (const c of list) {
      const rt = s.map.routes[c.r], p = TG.posOn(rt, Math.min(rt.len, c.d + (c.atGate ? 0 : lead)));
      let score = 0, n = 0, boss = false;
      for (const e of list) {
        if (H(e.x - p.x, e.y - p.y) > r) continue;
        n++; if (isBoss(e)) boss = true;
        score += (isBoss(e) ? 4 : 1) * (1 + 0.5 * e.d / s.map.routes[e.r].len);
      }
      if (score > best.score) best = { x: p.x, y: p.y, score, n, boss };
    }
    return best;
  }
  const blizzardRadius = (W, U) => (W.radius + (U.radiusAdd || 0)) * (U.radiusMul || 1);
  const burstChillR = (W, U) => Math.max(U.chillRadius || 0, (W.chill || {}).radius || 0);

  const ULT = {
    // 冰封：全場凍住＋小傷害；字隨演出等級 cold → colder → coldest
    freeze(ctx) {
      const { s, U } = ctx, W = ctx.kit.cfg.ULTS.freeze, hit = [];
      let dur = 0;
      for (const e of s.enemies.slice()) {
        if (isBe(e)) continue;
        const p = Hero.target(e);
        if (!Hero.hurt(ctx, e, W.mul, true)) continue;
        hit.push(p);
        if (s.enemies.indexOf(e) < 0) continue;
        const got = iceFreeze(s, e, W.time); dur = Math.max(dur, got);
        if (U.linger) Hero.slow(s, e, U.linger.slow, got + U.linger.time);   // 解凍後的殘留減速
      }
      const words = W.words || [];
      Hero.ultEvent(ctx, 0, 1, hit, words[Math.min(words.length, ctx.tier) - 1] || "", { dur });
      // f8 永夜冰河：冰封結束時，被凍住的地方留一片冰面（地面怪走過減速；魔王只吃 3 成，Hero.slow 處理）
      if (U.iceGround) ctx.kn.iceG = hit.map(p => ({ x: p.x, y: p.y, r: 30, from: s.time + dur, until: s.time + dur + U.iceGround.t, slow: U.iceGround.slow }));
    },
    // 暴風雪：固定一塊區域，每秒一擊（排進分段結算）；區域內的減速在 afterUpdate 每一步套（走進來馬上變慢）
    blizzard(ctx) {
      const { s, h, U, kn } = ctx, W = ctx.kit.cfg.ULTS.blizzard;
      const r = blizzardRadius(W, U), dur = W.duration + (U.durationAdd || 0), tick = W.tick || 1;
      const c = bestZone(s, h, r, W.lead || 0), n = Math.max(1, Math.round(dur / tick));
      kn.zone = { x: c.x, y: c.y, r, slow: W.slow }; kn.zoneT = dur;
      chillZone(s, kn, 0.25);
      Hero.queue(ctx, Array.from({ length: n }, (_, i) => ({ at: i * tick, i, n, ctx, zone: kn.zone, dur, fn: snowTick })));
    },
    // 冰晶爆裂：先讓身邊的怪受寒（保證不會放空），接著所有被減速或凍住的怪碎裂
    burst(ctx) {
      const { s, h, U } = ctx, W = ctx.kit.cfg.ULTS.burst, C = W.chill || {};
      for (const e of inRange(s, h.x, h.y, burstChillR(W, U))) Hero.slow(s, e, C.slow, C.time);
      shatter(ctx, 0, U.secondMul ? 2 : 1, W.mul);
      if (U.secondMul) Hero.queue(ctx, [{ at: 0.6, i: 1, ctx, fn: () => shatter(ctx, 1, 2, U.secondMul) }]);
      if (U.afterShock) Hero.queue(ctx, [{ at: (U.secondMul ? 0.6 : 0) + U.afterShock.delay, i: 2, ctx, fn: () => shatter(ctx, 2, 3, U.afterShock.mul) }]);   // i8 晶落連星：再震一次
    }
  };
  function chillZone(s, kn, t) {
    const z = kn.zone; if (!z) return;
    for (const e of inRange(s, z.x, z.y, z.r)) Hero.slow(s, e, z.slow, t);
  }
  function snowTick(job) {
    const { ctx, zone, i, n, dur } = job, { s } = ctx, W = ctx.kit.cfg.ULTS.blizzard, hit = [];
    for (const e of inRange(s, zone.x, zone.y, zone.r)) { const p = Hero.target(e); if (Hero.hurt(ctx, e, W.mul, true)) hit.push(p); }
    const words = W.words || [""];
    Hero.ultEvent(ctx, i, n, hit, words[i % words.length], { cx: zone.x, cy: zone.y, radius: zone.r, dur });
  }
  function shatter(ctx, i, n, mul) {
    const { s, U } = ctx, W = ctx.kit.cfg.ULTS.burst, hit = [];
    const armT = U.armorZeroTime || W.armorZeroTime || 0;
    for (const e of s.enemies.slice()) {
      if (isBe(e) || !slowed(e)) continue;
      const p = Hero.target(e);
      // 先破甲再打：碎裂這一下就吃得到（絕招本來就穿甲），之後塔與普攻跟著受益
      if (armT && s.enemies.indexOf(e) >= 0) { e.knArmT = Math.max(e.knArmT || 0, armT); Hero.applyArmor(e); }
      if (Hero.hurt(ctx, e, mul, true)) hit.push(p);
    }
    Hero.ultEvent(ctx, i, n, hit, (W.words || [""])[0], { armorTime: armT });
  }

  // ═════════ 局內：普攻（減速、節點追加）、本職怒氣、暴風雪區域、永凍之心
  function onSlash(s, kn, h, ev) {
    const st = h.st, rule = kn.mods.rule, M = kn.mods.stat, any = kn.mods.ult.any || {};
    const base = st.dmg * Math.sqrt(s.hpMul || 1), e = s.enemies.find(o => H(o.x - ev.x, o.y - ev.y) < 2);
    const f = rule.chillSlow || CHILL.slow, cold = woke(kn, "chill");
    const ct = CHILL.time + (rule.focus && kn.standT >= (rule.focus.after || 2) ? rule.focus.chillTimeAdd || 0 : 0) + (rule.chillTimeAdd || 0);   // f7 霜夜：寒氣 +0.5 秒
    const extra = (o, dmg, pierce) => TG.asDmg("hero", () => TG._hurt(s, o, dmg, pierce));
    kn.atkN++;
    if (e && !isBe(e)) {
      const was = slowed(e);
      if (cold) Hero.slow(s, e, f, ct);
      let add = 0;
      if (M.bossDmgAdd && isBoss(e)) add += M.bossDmgAdd;
      if (rule.chillHit && was) add += rule.chillHit;
      if (rule.dmgVsSlowed && was) add += rule.dmgVsSlowed.add;   // f7 霜夜
      if (add) extra(e, base * add, 2);
      if ((st.pierce || 2) > 2 && s.enemies.indexOf(e) >= 0) { const ar = e.armor || 0, x = Math.max(0, ar - 2) - Math.max(0, ar - st.pierce); if (x > 0) extra(e, x, true); }
      // 爆擊（時態冰針、放招後爆擊）取最大、不相乘
      let c = 1;
      if (rule.needle && kn.atkN % (rule.needle.everyNth || 4) === 0) c = Math.max(c, rule.needle.mul);
      if (kn.critT > 0 && any.afterCastCrit) { kn.critN++; if (kn.critN % (any.afterCastCrit.everyNth || 3) === 0) c = Math.max(c, any.afterCastCrit.mul); }
      if (c > 1 && s.enemies.indexOf(e) >= 0) { extra(e, base * (c - 1), 2); s.events.push({ k: "mageCrit", x: ev.x, y: ev.y, mul: c }); }
    }
    // 霜徑：旁邊的怪一起變慢
    if (cold && rule.chillRadius) for (const o of inRange(s, ev.x, ev.y, rule.chillRadius)) if (o !== e) Hero.slow(s, o, f, ct);
    // 冰雹：小範圍傷害
    if (rule.hail) for (const o of inRange(s, ev.x, ev.y, rule.hail.radius + (rule.hailRadiusAdd || 0))) if (o !== e && TG.every("targetable", o, s, h)) extra(o, base * rule.hail.mul, 2);
    // i8 替代效果：普攻打倒怪時，旁邊的怪受碎冰傷害（不連鎖）
    if (rule.killShatter && !e) for (const o of inRange(s, ev.x, ev.y, rule.killShatter.radius)) if (TG.every("targetable", o, s, h)) extra(o, base * rule.killShatter.mul, 2);
    // 未來碎冰：這一下把目標打倒了
    const sh = rule.shard;
    if (sh && !e && s.time - kn.shardLast >= (sh.every || 1)) {
      const list = inRange(s, ev.x, ev.y, sh.radius).filter(o => TG.every("targetable", o, s, h));
      if (list.length) {
        kn.shardLast = s.time; s.events.push({ k: "mageShard", x: ev.x, y: ev.y, r: sh.radius });
        for (const o of list) { if (cold) Hero.slow(s, o, f, ct); extra(o, base * sh.mul, 2); }
      }
    }
  }
  // 永凍之心：每關有限次數；剩命少又有怪快進城堡 → 全場凍住（不耗怒氣、不算放絕招、沒有傷害）
  function heart(s, kn, h) {
    const R = kn.mods.rule.heart;
    if (!R || !woke(kn, "chill") || kn.heartN >= (R.perStage || 1) || s.lives > R.lives) return;
    if (!s.enemies.some(e => !isBe(e) && e.d >= s.map.routes[e.r].len * R.at)) return;
    let n = 0;
    for (const e of s.enemies) if (!(e.frozenT > 0) && iceFreeze(s, e, R.time) > 0) n++;
    if (!n) return;   // 全場本來就凍著 → 次數留著
    kn.heartN++; s.events.push({ k: "mageHeart", x: h.x, y: h.y, n });
  }

  // ═════════ 戰力（合約 §7）：「只換玩法不換戰力」——標準配法顯示的數字＝同等級、同裝備的騎士標準配法；
  //   自己配的好壞用「法師樹與絕招的相對值 q」放大縮小：power ＝ 騎士標準配法戰力 × q(你的配法) ÷ q(法師標準配法)。
  //   裝備的部分沿用騎士公式（四位拿到的裝備價值相同），所以配裝倍率 R 只反映配點、絕招與裝備件數。
  // q＝(普攻 A＋絕招 U)×坦度 F，用標準作答估
  function quality(b, o) {
    let tree = Hero.valid("mage", b.tree, b.lv, o.noBadge ? {} : b.tiers);
    if (o.noBadge) tree = Object.fromEntries(Object.keys(tree).filter(id => !kit.NODE[id].badge).map(id => [id, 1]));
    const M = Hero.mods("mage", tree, b.ult, o.noBadge ? {} : b.tiers), st = TG.MAIN_HEROES.mage.stats(b.lv), C = kit.cfg.CAPS;
    const r = M.rule, any = M.ult.any || {}, U0 = M.ult[b.ult] || {};
    const interval = Hero.rageInterval(M, Math.min(M.rage.ownCap, 40 * M.rage.ownPer) * 0.75), chantStd = Hero.chantStd(M);
    const hit = Math.min(C.atkHitMulMax || 3, 1 + M.stat.dmgAdd + M.stat.bossDmgAdd * 0.2);
    let A = st.dmg * hit / (st.cd * M.stat.cdMul) * 0.6;
    // 節點的期望價值（控場折成輸出）
    if (r.chillSlow) A *= 1 + (r.chillSlow - CHILL.slow) * 1.2;
    if (r.chillRadius) A *= 1.16;
    if (r.chillVuln) A *= 1 + r.chillVuln * 0.5;
    if (r.chillHit) A *= 1 + r.chillHit * 0.5;
    if (r.frozenVuln) A *= 1.02;
    if (M.stat.pierce > 2) A *= 1.03;
    if (r.needle) A *= 1 + (r.needle.mul - 1) / r.needle.everyNth * 0.6;
    if (r.shard) A *= 1.04;
    if (r.hail) A *= 1 + r.hail.mul * 0.2;
    if (r.focus) A *= 1.03;
    if (any.afterCastHaste) A *= 1 + (1 / any.afterCastHaste.cdMul - 1) * any.afterCastHaste.time / interval;
    if (any.afterCastCrit) A *= 1 + (any.afterCastCrit.mul - 1) / any.afterCastCrit.everyNth * any.afterCastCrit.time / interval;
    const base = ((kit.data.teamPower || {}).ultBase || {})[b.ult] || 34;
    let U = base * st.dmg * Math.min(C.ultScaleMax || 2.5, (U0.mul || 1) * (U0.countsAsMul || 1) * chantStd) / interval;
    if (U0.linger) U *= 1.1;
    if (U0.radiusMul || U0.durationAdd) U *= 1.05;
    if (U0.secondMul) U *= 1.08;
    if (any.zeroField) U *= 1.15;
    if (any.crystalRain) U *= 1.06;
    if (any.armorBreak) U *= 1.05;
    let F = Math.pow(1 + M.stat.hpMul, 0.3);
    if (r.heart) F *= 1.1;
    return { A, U, F, interval, chantStd, power: (A + U) * F };
  }
  function power(b, o) {
    o = o || {};
    const q = quality(b, o), kk = Hero.kit("knight");
    if (!kk || !kk.cfg.ON || !kk.spec.power) return q;
    const k = kk.spec.power({ hero: "knight", lv: b.lv, tree: Hero.refTree("knight", b.lv), ult: kk.cfg.ULT_IDS[0], tiers: {}, gear: b.gear, gearLv: b.gearLv }, o);
    const q0 = quality({ lv: b.lv, tree: Hero.refTree("mage", b.lv), ult: "freeze", tiers: {} }, { noBadge: true });
    const m = k.power / q0.power;
    return { A: q.A * m, U: q.U * m, F: q.F, interval: q.interval, chantStd: q.chantStd, power: q.power * m };
  }

  // ═════════ 機器人什麼時候放招
  function botShouldCast(s, h, kn) {
    const list = s.enemies.filter(e => !isBe(e)); if (!list.length) return false;
    const far = e => e.d / s.map.routes[e.r].len;
    const boss = list.some(e => isBoss(e) && far(e) > 0.25);
    const U = kn.mods.ult[kn.ult] || {}, W = Hero.kit("mage").cfg.ULTS[kn.ult] || {}, BB = Hero.kit("mage").data.bot;
    const B = s.heroes.length === 1 && BB.solo ? BB.solo : BB;   // 獨自守城：沒人擋路，早一點放
    // 冰封：怪多、魔王走進場、或好幾隻快到城堡
    if (kn.ult === "freeze") return list.length >= B.freeze || boss || list.filter(e => far(e) > 0.65).length >= B.late;
    // 暴風雪：找得到一圈怪夠多，或圈裡有魔王
    if (kn.ult === "blizzard") { const z = bestZone(s, h, blizzardRadius(W, U), W.lead || 0); return z.n >= B.blizzard || (boss && z.boss); }
    // 冰晶爆裂：會被炸到的（身邊＋已經減速）夠多，或魔王在裡面
    const r = burstChillR(W, U), tg = list.filter(e => slowed(e) || H(e.x - h.x, e.y - h.y) <= r);
    return tg.length >= B.burst || tg.some(isBoss);
  }

  const kit = Hero.register({
    id: "mage",
    data: D,
    shareChant: true,
    art: "Mage", compArt: false,            // 美術 art/mage-art.js：ART.drawMage／mageStage／mageIcon／mageTop；夥伴版法師維持舊圖
    def: {
      name: "冰雪法師", em: "🧙", color: "#5fb6f0", role: "ranged", domain: "比較級、最高級與數量詞", gps: ["G07", "G08", "G24"],
      ult: "冰封", ultDesc: "全場的怪凍住一下（魔王時間較短）", ultCd: 30,
      // 主角版數值（TG_HERO=mage node test/regression.js 校正；初稿 9＋2×lv、射程 80 → 前期太弱、後期太強，改成起點高、成長緩）
      stats: lv => ({ hp: 190 + 20 * lv, dmg: 20 + 0.8 * lv, cd: 1.0, block: 0, regen: 5 + lv, range: 74, fly: true }),
      // 舊流程（沒帶開局參數、冷卻制）：全場小傷害＋凍住
      ultFx: (s, h, p) => {
        const st = TG.MAIN_HEROES.mage.stats(h.lv);
        for (const e of s.enemies.slice()) {
          if (isBe(e)) continue;
          TG.asDmg("hero", () => TG._hurt(s, e, st.dmg * 1.5 * p * TG.powMul(s), true));
          if (s.enemies.indexOf(e) >= 0) iceFreeze(s, e, 1.5 * p);
        }
        s.events.push({ k: "cmpFreeze", p, t: Math.min(2, 1.5 * p) });   // 舊流程沿用夥伴冰封的畫面事件
      }
    },
    ults: ULT,
    refOrder: ["frost", "crystal", "chant"],
    botOrder: { freeze: ["frost", "crystal", "chant"], blizzard: ["chant", "frost", "crystal"], burst: ["crystal", "chant", "frost"] },
    stateDef: () => ({ answered: 0, zone: null, zoneT: 0, standT: 0, atkN: 0, heartN: 0, shardLast: -99 }),
    timers: ["zoneT"],
    // 任何絕招放完：絕對零度（全場減速）、千晶風暴的替代效果（身邊再打一下）
    afterCast(ctx) {
      const { s, h, any } = ctx;
      if (any.crystalRain) for (const e of inRange(s, h.x, h.y, any.crystalRain.radius)) Hero.hurt(ctx, e, any.crystalRain.mul, true);
      if (any.zeroField) for (const e of s.enemies) Hero.slow(s, e, any.zeroField.slow, any.zeroField.time);
      if (any.frontSlow) for (const e of s.enemies.filter(o => !isBe(o) && !Hero.isFly(o)).sort((a, b) => b.d / s.map.routes[b.r].len - a.d / s.map.routes[a.r].len).slice(0, any.frontSlow.n)) Hero.slow(s, e, any.frontSlow.slow, any.frontSlow.t);   // f8 替代效果
    },
    // 易傷：碎冰（凍住的怪）、數量霜花（被法師減速或凍住的怪）；核心和其他易傷取最大值並封頂
    vuln(e, s, kn) {
      const r = kn.mods.rule;
      return Math.max(r.frozenVuln && e.frozenT > 0 ? r.frozenVuln : 0, r.chillVuln && e.hsT > 0 ? r.chillVuln : 0);
    },
    botShouldCast,
    power,
    hooks: {
      onAnswer(s, ok, info, kn) { if (!(info.timeout || info.skip)) kn.answered++; },   // 本關作答題數（寒氣覺醒用）
      heroStats(st, h, s, kn) {
        Hero.defaultStats(st, kn);
        if (alone(s) && woke(kn, "solo")) st.dmg *= (kit.data.solo || {}).dmgMul || 1;
        const f = kn.mods.rule.focus;
        if (f && kn.standT >= (f.after || 2)) { st.range += f.rangeAdd || 0; if (f.cdMul) st.cd *= f.cdMul; }
        return st;
      },
      afterUpdate(s, dt, kn, h, idx) {
        kn.standT = h.dead > 0 || h.moving ? 0 : kn.standT + dt;
        if (h.st) for (const ev of s.events) {
          if (ev.k !== "slash" || ev.idx !== idx || ev._mage) continue;
          ev._mage = 1; onSlash(s, kn, h, ev);
        }
        if (kn.zoneT > 0) chillZone(s, kn, 0.25);
        if (kn.iceG && kn.iceG.length) {   // f8 冰面
          kn.iceG = kn.iceG.filter(g => s.time < g.until);
          for (const g of kn.iceG) if (s.time >= g.from) for (const e of inRange(s, g.x, g.y, g.r)) if (!Hero.isFly(e)) Hero.slow(s, e, g.slow, 0.25);
        }
        heart(s, kn, h);
        if (s.enemies.some(e => e.hsT > 0)) Hero.ownRage(s, dt);   // 本職怒氣
      }
    }
  });
  // 測試與平衡腳本用
  TG.MAGE = { iceFreeze, bestZone, kit };
})(typeof window !== "undefined" ? window : globalThis);
