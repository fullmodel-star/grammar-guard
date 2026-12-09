// 外掛：hero_sylph（引擎端，node 可載入）— 森林精靈（程式代號 sylph）：主角版＋夥伴版覆寫。③精靈組的檔；合約 mods/CONTRACT_hero.md
// 打法：召喚樹靈擋路、幫城堡回血、讓塔更快。數值一律讀 _data/hero_sylph.json
//   （改完跑 node _data/gen_data.mjs --only=hero_sylph → mods/hero_sylph.data.js 的 TG.DATA_HERO_SYLPH）。
// 三招：樹靈守衛 treeGuard（1 級）／森之祝福 blessing（5 級）／萬獸奔騰 stampede（10 級）
// 普攻：打得到飛行、不擋路；打到的怪短暫「纏住」（減速，和別的減速取最大值）。守門藤蔓：魔王停在城門時射程自動拉長到打得到牠
//   （只在有主角狀態的局面；沒有這條，原位的遠程主角打不到城門，第 1 關全錯的孩子會輸在最後一隻魔王）。
// 本職怒氣：自己召出的樹靈（owner 0）每擋住怪 1 秒 +1（每隻分開算）、召喚神獸 1 次 +5；每波合計最多 15。
// 紅線：絕招與樹靈攻擊不碰 Be 小怪、不打破字盾；回血只走 TG.Hero.healCastle（每關最多 4 命、終極 +1、不超過開局命數）；
//   怒氣只由答題、本職、灌注、營地卡增加（本檔沒有任何「白送怒氣」的節點）。
// 局內暫存欄位：kn.blessT／blessSpd（祝福的塔加速）、kn.bloomT／bloomSpd（節點給的短加速）、e.syRootT（被纏住或被樹靈擋住）、
//   樹靈物件 a.syAtk（樹靈每秒傷害）、a.king（古樹之王，畫面用）。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  if (!TG.Hero && typeof require !== "undefined") require("./hero_core.js");
  const Hero = TG.Hero; if (!Hero) return;
  const H = Math.hypot;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const D = TG.DATA_HERO_SYLPH || null;
  const isFly = Hero.isFly, isBoss = Hero.isBoss, isBe = Hero.isBeMinion;
  const ULT_DATA = id => (D && D.ults && D.ults[id]) || {};
  const BASIC = (D && D.basic) || { tangle: 0.15, tangleTime: 1 };

  // ═════════ 共用小工具
  // 怪最多的那條路：count(e) 回 true 的才算；一樣多就選離主角近的路
  function busyRoute(s, h, count) {
    const n = s.map.routes.length, cnt = new Array(n).fill(0);
    for (const e of s.enemies) if (count(e)) cnt[e.r] = (cnt[e.r] || 0) + 1;
    let best = TG.nearOnMap(s.map, h.x, h.y).r;
    for (let r = 0; r < n; r++) if (cnt[r] > cnt[best]) best = r;
    return best;
  }
  const groundFoe = e => !isFly(e) && !isBe(e);
  const anyFoe = e => !isBe(e);
  // 樹靈要種在哪條路：地面怪最多的路；場上沒有地面怪就看全部
  const spiritRoute = (s, h) => busyRoute(s, h, s.enemies.some(groundFoe) ? groundFoe : anyFoe);

  // 在第 r 條路種樹靈：第 1 隻堵在最前面那隻地面怪前方，第 2 隻接住漏過來的，再多的往前排
  const SPOTS = [12, -8, 30, -26, 48];
  function plantSpirits(s, r, list) {
    const rt = s.map.routes[r]; if (!rt) return [];
    let front = null;
    for (const e of s.enemies) if (e.r === r && groundFoe(e) && (front === null || e.d > front)) front = e.d;
    const base = front === null ? rt.len * 0.7 : front;
    const kn = Hero.state(s), R = kn && kn.hero === "sylph" ? kn.mods.rule : {};   // l7 深根：樹靈血量 ×1.25、多撐 1 秒
    return list.map((o, i) => {
      if (R.spiritHpMul && o.hp !== undefined) o = Object.assign({}, o, { hp: Math.round(o.hp * R.spiritHpMul) });
      if (R.spiritTimeAdd) o = Object.assign({}, o, { t: o.t + R.spiritTimeAdd });
      const d = clamp(base + SPOTS[i % SPOTS.length], 0, rt.len - 12);
      const a = Hero.spawnSpirit(s, { r, d, t: o.t, cap: o.cap, owner: 0, hp: o.hp });
      if (a) { if (o.atk) { a.syAtk = o.atk; a.syCd = 0.5; } if (o.king) a.king = true; }
      return a;
    }).filter(Boolean);
  }
  const spiritHp = (lv, add) => { const G = ULT_DATA("treeGuard"); return Math.round(((G.hp || 60) + (G.hpPerLv || 10) * lv) * (1 + (add || 0))); };

  // 回血（唯一入口）：每關合計上限＝資料的 healPerStage（4）＋終極節點 healCapAdd
  function heal(s, kn, n) {
    return Hero.healCastle(s, n, (ULT_DATA("blessing").healPerStage || 4) + (kn.mods.rule.healCapAdd || 0));
  }
  // 短暫的塔加速（節點給的）：還在生效的話取比較快的那個，不相加
  function bloom(kn, time, spd) {
    const cur = kn.bloomT > 0 ? kn.bloomSpd : 0;
    kn.bloomT = Math.max(kn.bloomT || 0, time || 0); kn.bloomSpd = Math.max(cur, spd || 0);
  }
  // 纏住：減速（和別的減速取最大值、不相乘；魔王只吃 3 成；Be 小怪不碰）
  function tangle(s, e, slow, t) {
    if (!Hero.slow(s, e, slow, t)) return false;
    e.syRootT = Math.max(e.syRootT || 0, t);
    return true;
  }

  // ═════════ 三招
  const ULT = {
    // 樹靈守衛：怪最多的路召樹靈擋路，樹根沿路竄出打到樹靈附近的地面怪（分三下結算：grow → grew → grown）
    treeGuard(ctx) {
      const { s, h, U } = ctx, G = ULT_DATA("treeGuard");
      const dur = Math.min(G.durationCap || 10, (G.duration + (U.durationAdd || 0)) * ctx.Pc);
      const cap = (G.cap || 2) + (U.capAdd || 0), n = (G.count || 2) + (U.countAdd || 0);
      const atkMul = (G.atk || 0) + (U.atk || 0), atk = atkMul ? ctx.dmg * atkMul * ctx.scale : 0;
      const list = [];
      for (let i = 0; i < n; i++) {
        const king = !!U.king && i === 0, K = G.king || {};
        list.push({
          t: dur + (king ? K.durationAdd || 0 : 0),
          cap: cap + (king ? K.capAdd || 0 : 0),
          hp: Math.round(spiritHp(h.lv, U.hpAdd) * (king ? K.hpMul || 1 : 1)),
          atk: atk * (king ? K.atkMul || 1 : 1), king
        });
      }
      const r = spiritRoute(s, h), made = plantSpirits(s, r, list);
      // l8 暮影古林：擋魔王的時間比例、古樹（沒有古樹就每隻）倒下時纏住旁邊的地面怪
      if (U.bossHoldFrac || U.fallRoot) { const kings = made.filter(a => a.king), fr = kings.length ? kings : made; for (const a of made) { if (U.bossHoldFrac) a.bossFrac = U.bossHoldFrac; } if (U.fallRoot) { ctx.kn.fallSp = (ctx.kn.fallSp || []).concat(fr.map(a => ({ a, t: U.fallRoot.t }))); } }
      const words = G.words || [], beats = (G.strike && G.strike.beats) || 3;
      const jobs = [];
      for (let i = 0; i < beats; i++) jobs.push({ at: i * ((G.strike && G.strike.gap) || 0.2), i, n: beats, ctx, spots: made.map(a => a.d), r, dur, text: words[i % (words.length || 1)] || "", king: !!U.king, fn: rootHit });
      Hero.queue(ctx, jobs);
    },
    // 森之祝福：全部的塔攻速加快、城堡回血、花雨打全場（可打飛行）
    blessing(ctx) {
      const { s, U, kn } = ctx, B = ULT_DATA("blessing");
      const dur = Math.min(B.durationCap || 10, (B.duration + (U.durationAdd || 0)) * ctx.Pc);
      kn.blessT = Math.max(kn.blessT || 0, dur);
      kn.blessSpd = (B.towerSpd || 0.3) + (U.spdAdd || 0);
      const healed = heal(s, kn, (B.heal === undefined ? 2 : B.heal) + (U.healAdd || 0));
      const words = B.words || [], beats = (B.rain && B.rain.beats) || 3;
      const jobs = [];
      for (let i = 0; i < beats; i++) jobs.push({ at: i * ((B.rain && B.rain.gap) || 0.2), i, n: beats, ctx, dur, healed, text: words[i % (words.length || 1)] || "", fn: petalHit });
      Hero.queue(ctx, jobs);
    },
    // 萬獸奔騰：鹿群沿怪最多的路衝三波，範圍傷害＋小擊退（魔王不擊退），打得到飛行
    stampede(ctx) {
      const { s, h } = ctx, T = ULT_DATA("stampede");
      const r = busyRoute(s, h, anyFoe), words = T.words || [], beats = T.beats || 3;
      const jobs = [];
      for (let i = 0; i < beats; i++) jobs.push({ at: i * (T.gap || 0.3), i, n: beats, ctx, r, text: words[i % (words.length || 1)] || "", fn: deerHit });
      Hero.queue(ctx, jobs);
    }
  };
  // 樹根：打樹靈前後 radius（沿路距離）內的地面怪，每一下每隻怪只算一次
  function rootHit(job) {
    const { ctx, i, n, r } = job, { s, U } = ctx, G = ULT_DATA("treeGuard"), S = G.strike || {};
    const hit = [], radius = S.radius || 40, mul = (S.mul || 4) / n * (job.king ? (G.king || {}).strikeMul || 1 : 1) * (U.strikeMul || 1);
    for (const e of s.enemies.slice()) {
      if (e.r !== r || !job.spots.some(d => Math.abs(e.d - d) <= radius)) continue;
      const p = Hero.target(e);
      if (!Hero.hurt(ctx, e, mul, false)) continue;
      hit.push(p);
      if (i === 0 && S.slow && s.enemies.indexOf(e) >= 0) tangle(s, e, S.slow, (S.slowTime || 0) * ctx.Pc);   // 樹根纏住（魔王只吃 3 成）
    }
    Hero.ultEvent(ctx, i, n, hit, job.text, { route: r, dur: job.dur });
  }
  function petalHit(job) {
    const { ctx, i, n } = job, { s } = ctx, R = ULT_DATA("blessing").rain || {};
    const hit = [], mul = (R.mul || 0) / n;
    if (mul > 0) for (const e of s.enemies.slice()) { const p = Hero.target(e); if (Hero.hurt(ctx, e, mul, true)) hit.push(p); }
    Hero.ultEvent(ctx, i, n, hit, job.text, { dur: job.dur, healed: job.healed });
  }
  function deerHit(job) {
    const { ctx, i, n, r } = job, { s, U } = ctx, T = ULT_DATA("stampede");
    const hit = [], mul = T.mul || 2, push = (T.push || 0) + (U.pushAdd || 0);
    for (const e of s.enemies.slice()) {
      if (e.r !== r || isBe(e)) continue;
      const p = Hero.target(e);
      if (!Hero.hurt(ctx, e, mul, true)) continue;
      hit.push(p);
      if (push > 0 && !isBoss(e) && s.enemies.indexOf(e) >= 0) {   // 小擊退：魔王不擊退
        e.d = Math.max(0, e.d - push);
        const q = TG.posOn(s.map.routes[e.r], e.d); e.x = q.x; e.y = q.y;
      }
    }
    Hero.ultEvent(ctx, i, n, hit, job.text, { route: r });
  }

  // ═════════ 戰力（合約 §7）：(A 普攻＋U 絕招) ×（1＋P 技能點折算）× 等級校正。
  //   精靈的節點多半是樹靈、纏住、塔加速、回血這類支援效果，沒辦法逐項換成傷害 → 三條路線一律按「花掉的技能點」折算（teamPower.nodePoint），
  //   所以怎麼配點，配裝倍率 R 都接近 1（和「只換玩法不換戰力」一致）。A、U 用沒有技能樹的基本值，裝備照核心公式的算法。
  //   teamPower.scaleByLv 是 1～20 級的校正值，讓「同等級標準配法」和騎士的顯示戰力一樣（要求差 ≤5%；改了基本數值要重算，測試會擋）。
  function power(b, o) {
    o = o || {};
    const kit = Hero.kit("sylph"), TPD = (D && D.teamPower) || {};
    let tree = Hero.valid("sylph", b.tree, b.lv, o.noBadge ? {} : b.tiers);
    if (o.noBadge) tree = Object.fromEntries(Object.keys(tree).filter(id => !kit.NODE[id].badge).map(id => [id, 1]));
    const M = Hero.mods("sylph", {}, b.ult, {}), st = kit.spec.def.stats(b.lv), cap = kit.cfg.CAPS;
    const g = {}; for (const id of b.gear || []) g[id] = 1;
    const gk = id => o.noStars ? 0 : Math.max(0, Math.min(2, ((b.gearLv || {})[id] | 0 || 1) - 1));
    const SA = Hero.standard(), a = SA.firstTry;
    const weapon = g.sword ? 1 + Math.min(1, SA.perMin * a * 0.3 * (10 + 3 * gk("sword")) / 60) : 1;
    const spdE = g.dagger ? 1 + (1 / (0.5 - 0.05 * gk("dagger")) - 1) * 0.45 : 1;
    const chain = g.ring ? (0.6 + 0.2 * gk("ring")) * 0.5 : 0;
    const A = st.dmg * Math.min(cap.atkHitMulMax || 3, weapon) / st.cd * Math.min(cap.atkSpeedMulMax || 2.8, spdE) * (1 + chain) * 0.6;
    const interval = Hero.rageInterval(M, Math.min(M.rage[kit.own.capKey], 12 * M.rage[kit.own.perKey]) * 0.75), chantStd = Hero.chantStd(M);
    const U = (TPD.ultValue || 34) * st.dmg * chantStd / interval;
    const P = Object.keys(tree).reduce((n, id) => n + (kit.NODE[id].cost || 0), 0) * (TPD.nodePoint || 0);
    const tab = TPD.scaleByLv || [], scale = tab[clamp((b.lv | 0) - 1, 0, Math.max(0, tab.length - 1))] || 1;
    // 三招每次施放的價值視為相同（ultBase 的小差距不算進戰力），配裝倍率才不會因為換招跳動
    return { A, U, F: 1, P, interval, chantStd, power: (A + U) * (1 + P) * scale };
  }

  // ═════════ 登錄主角版
  Hero.register({
    id: "sylph",
    data: D,
    shareChant: true,
    art: "Sylph", compArt: true,            // 美術 art/sylph-art.js：ART.drawSylph／sylphStage／sylphIcon／sylphTop；夥伴版也用（沒有舊圖）
    def: {
      name: "森林精靈", em: "🧚", color: "#8fd66a", role: "ranged", domain: "助動詞與不定詞", gps: ["G06", "G09"],
      ult: "樹靈守衛", ultDesc: "在怪最多的那條路召出樹靈擋路", ultCd: 30,
      // 主角版數值（11-29 用 TG_HERO=sylph node test/regression.js 校正；數字在資料檔 basic.stats）
      stats: lv => {
        const B = BASIC.stats || { hp: 190, hpPerLv: 20, dmg: 8, dmgPerLv: 1.8, cd: 1.0, range: 80 };
        return { hp: B.hp + B.hpPerLv * lv, dmg: Math.max(B.dmgMin || 0, B.dmg + B.dmgPerLv * lv), cd: B.cd, block: 0, regen: 5 + lv, range: B.range, fly: true };   // dmgMin：低等級保底（前三關還沒有夥伴擋路）
      },
      // 舊流程（沒帶 opts.kit：冷卻制大招）：召樹靈擋路，不另外打傷害加成
      ultFx: (s, h, p) => {
        const G = ULT_DATA("treeGuard");
        plantSpirits(s, spiritRoute(s, h), [0, 1].map(() => ({ t: (G.duration || 6) * p, cap: G.cap || 2, hp: spiritHp(h.lv, 0) })));
        const st = TG.MAIN_HEROES.sylph.stats(h.lv);
        for (const e of s.enemies.slice()) if (H(e.x - h.x, e.y - h.y) <= st.range * 1.5) TG._hurt(s, e, st.dmg * 2 * p * TG.powMul(s), true);
      }
    },
    ults: ULT,
    refOrder: ["forest", "life", "chant"],
    stateDef: () => ({ answered: 0, blessT: 0, blessSpd: 0, bloomT: 0, bloomSpd: 0 }),
    timers: ["blessT", "bloomT"],
    afterCast(ctx) {
      const { s, h, kn, any } = ctx, rule = kn.mods.rule;
      if (any.castBloom) bloom(kn, any.castBloom.time, any.castBloom.spd);
      if (any.castSpirit) plantSpirits(s, spiritRoute(s, h), [{ t: any.castSpirit, cap: ULT_DATA("treeGuard").cap || 2, hp: spiritHp(h.lv, 0) }]);
      if (any.castHeal) heal(s, kn, any.castHeal);
      if (rule.castSlow) for (const e of s.enemies) tangle(s, e, rule.castSlow.slow || 0, rule.castSlow.time || 0);
      if (any.afterCastTowerSpd) bloom(kn, any.afterCastTowerSpd.time, any.afterCastTowerSpd.spd);   // v8 替代效果
      if (any.gateSpirit) {   // l8 替代效果：城門前多種 1 隻小樹靈（同時最多 cap 隻）
        const r = spiritRoute(s, h), rt = s.map.routes[r], mine = s.allies.filter(a => a.kind === Hero.SPIRIT && a.gate).length;
        if (rt && mine < (any.gateSpirit.cap || 2)) { const a = Hero.spawnSpirit(s, { r, d: Math.max(0, rt.len - 24), t: any.gateSpirit.t, cap: ULT_DATA("treeGuard").cap || 2, owner: 0, hp: spiritHp(h.lv, 0) }); if (a) a.gate = 1; }
      }
    },
    // 藤蔓纏身：被纏住或被樹靈擋住的怪多受傷（和其他易傷取最大值）
    vuln(e, s, kn) { return kn.mods.rule.rootVuln && e.syRootT > 0 ? kn.mods.rule.rootVuln : 0; },
    power,
    botShouldCast(s, h, kn) {
      const boss = s.enemies.some(isBoss);
      const per = pred => { const c = {}; for (const e of s.enemies) if (pred(e)) c[e.r] = (c[e.r] || 0) + 1; return Math.max(0, ...Object.values(c)); };
      const danger = s.enemies.some(e => anyFoe(e) && e.d > s.map.routes[e.r].len * 0.75);
      if (kn.ult === "treeGuard") return per(groundFoe) >= 4 || (boss && s.enemies.some(e => isBoss(e) && !isFly(e))) || (danger && per(groundFoe) >= 2);
      if (kn.ult === "blessing") {
        const cap = (ULT_DATA("blessing").healPerStage || 4) + (kn.mods.rule.healCapAdd || 0);
        const canHeal = kn.livesStart !== undefined && s.lives < kn.livesStart && (kn.healed || 0) < cap;
        return boss || s.enemies.length >= 7 || (canHeal && s.enemies.length >= 3);
      }
      return boss || per(anyFoe) >= 5 || (danger && per(anyFoe) >= 2);
    },
    hooks: {
      // 守門藤蔓：魔王停在城門時（e.atGate），普攻伸得到牠（精靈站在後面、不擋路，沒有這條的話原位打不到城門）。
      //   只在有主角狀態的局面、而且本關作答過 1 題後生效（答對答錯都算、逾時略過不算；和法師的寒氣覺醒同一個規矩：一題都不答的玩家不能因為換主角多過關）
      onAnswer(s, ok, info, kn) { if (!(info.timeout || info.skip)) kn.answered++; },
      heroStats(st, h, s, kn) {
        Hero.defaultStats(st, kn);
        const reach = kn.answered >= (BASIC.gateNeedAnswer || 0) ? BASIC.gateReach || 0 : 0;
        if (reach) for (const e of s.enemies) if (e.atGate) st.range = Math.max(st.range, Math.min(reach, H(e.x - h.x, e.y - h.y) + 1));
        return st;
      },
      // 召喚神獸 1 次：本職怒氣 +5（花能量召的；能量來自答題）
      onSummon(s, id, power, lv, kn) {
        Hero.ownRage(s, kn.mods.rule.summonOwnRage || ((D && D.own) || {}).summon || 5);   // v7 露光：+5→+7
        const b = kn.mods.rule.summonBloom;
        if (b) bloom(kn, b.time, b.spd);
      },
      // 森之祝福／短加速：塔攻速加快（加成最多 towerSpdPoolMax；連狂熱、卡片合計不超過共用上限 towerSpdTotal）
      towerStats(st, tw, s, kn) {
        const bonus = Math.min((Hero.kit("sylph").cfg.CAPS.towerSpdPoolMax) || 0.5, Math.max(kn.blessT > 0 ? kn.blessSpd : 0, kn.bloomT > 0 ? kn.bloomSpd : 0));
        if (!(bonus > 0)) return st;
        const total = (TG.CARD_CAPS && TG.CARD_CAPS.towerSpdTotal) || 1.6, cur = TG.towerSpdMul ? TG.towerSpdMul(s, tw) : 1;
        st.cd /= clamp(total / cur, 1, 1 + bonus);
        return st;
      },
      afterUpdate(s, dt, kn, h) {
        const rule = kn.mods.rule;
        for (const e of s.enemies) if (e.syRootT > 0) e.syRootT -= dt;
        if (kn.fallSp && kn.fallSp.length) {   // l8：古樹倒下（時間到或被打壞）→ 旁邊地面怪纏住
          const gone = kn.fallSp.filter(o => s.allies.indexOf(o.a) < 0 || (o.a.hp !== undefined && o.a.hp <= 0));
          kn.fallSp = kn.fallSp.filter(o => gone.indexOf(o) < 0);
          for (const o of gone) for (const e of s.enemies) if (e.r === o.a.r && groundFoe(e) && Math.abs(e.d - o.a.d) <= 40) { tangle(s, e, 0.9, o.t * (isBoss(e) ? 0.3 : 1)); e.frozenT = Math.max(e.frozenT || 0, o.t * (isBoss(e) ? 0.3 : 1)); }
        }
        // 樹靈：擋怪怒氣（每隻分開算）、標記被擋的怪、會攻擊的樹靈打身邊的地面怪
        for (const a of s.allies) {
          if (a.kind !== Hero.SPIRIT || a.owner !== 0) continue;
          if (a.blockedN > 0) {
            Hero.ownRage(s, dt);
            if (rule.rootVuln) for (const e of s.enemies) if (e.r === a.r && !isFly(e) && Math.abs(e.d - a.d) <= Hero.SPIRIT_REACH) e.syRootT = Math.max(e.syRootT || 0, 0.2);
          }
          if (!a.syAtk || (a.syCd -= dt) > 0) continue;
          let tg = null, bd = ULT_DATA("treeGuard").atkReach || 24;
          for (const e of s.enemies) { const d = Math.abs(e.d - a.d); if (e.r === a.r && groundFoe(e) && d <= bd) { tg = e; bd = d; } }
          if (!tg) continue;
          a.syCd = 1;
          s.events.push({ k: "spiritHit", x: tg.x, y: tg.y, fx: a.x, fy: a.y });   // 演出端可接；沒接就只有數值（樹靈本身有出拳動作）
          TG.asDmg("hero", () => TG._hurt(s, tg, a.syAtk, 2));
        }
        // 普攻纏住：打到的怪短暫減速（本關作答過 1 題後才有，同守門藤蔓）
        if (kn.answered >= (BASIC.tangleNeedAnswer || 0)) for (const ev of s.events) {
          if (ev.k !== "slash" || ev.idx !== 0 || ev._sy) continue;
          ev._sy = 1;
          const e = s.enemies.find(o => H(o.x - ev.x, o.y - ev.y) < 2);
          if (e) tangle(s, e, Math.max(BASIC.tangle || 0.15, rule.tangleSlow || 0), (BASIC.tangleTime || 1) + (rule.tangleTimeAdd || 0));
        }
      }
    }
  });

  // 召喚獸威力（生機路線「呼朋引伴」）：只有主角是森林精靈、學了節點的局面會動作
  TG.registerMod({
    name: "sylphSummon",
    summonPower(p, id, lv, s) {
      const kn = s && s.hk && s.hk.hero === "sylph" && Hero.mainId(s) === "sylph" ? Hero.state(s) : null;
      return kn && kn.mods.rule.summonAdd ? p * (1 + kn.mods.rule.summonAdd) : p;
    }
  });

  // ═════════ 夥伴版森林精靈（覆寫 mods/companions.js 的預設值；直接改同一個物件，TG.HEROES.sylph 也跟著變）
  //   花能量＋冷卻、不答題；召 1 隻樹靈（主角版是 2 隻、有血量加成節點）。數值比主角版弱，量測方法見 test/hero_sylph.test.js 檔頭。
  const CP = TG.SYLPH_COMP = (D && D.companion) || null;
  const comp = TG.COMP_HEROES && TG.COMP_HEROES.sylph;
  if (comp && CP) {
    const has = (lv, n) => lv >= n;
    comp.ultCd = CP.ultCd;
    comp.ultDesc = "在怪最多的那條路召出 1 隻樹靈擋路，樹根刺傷附近的地面怪";
    comp.stats = lv => ({ hp: 180 + 18 * lv, dmg: CP.dmg + CP.dmgPerLv * lv, cd: CP.cd, block: 0, regen: 5 + lv, range: 72 + lv, fly: true });
    comp.ultFx = (s, h, p) => {
      const idx = s.heroes.indexOf(h), r = spiritRoute(s, h), rt = s.map.routes[r], P = TG.SYLPH_COMP;
      let front = null;
      for (const e of s.enemies) if (e.r === r && groundFoe(e) && (front === null || e.d > front)) front = e.d;
      const d = front === null ? rt.len * 0.7 : clamp(front + 12, 0, rt.len - 12);
      Hero.spawnSpirit(s, { r, d, t: (P.dur + (has(h.lv, 15) ? 2 : 0)) * p, cap: P.cap + (has(h.lv, 10) ? 1 : 0), owner: idx });
      if (P.strike > 0) {
        const dmg = comp.stats(h.lv).dmg * P.strike * p * TG.powMul(s);
        for (const e of s.enemies.slice()) if (e.r === r && groundFoe(e) && Math.abs(e.d - d) <= P.strikeRadius) TG.asDmg("ally", () => TG._hurt(s, e, dmg, true));
      }
      if (has(h.lv, 20)) h.ultCd -= 8;   // 引擎先設好冷卻才呼叫 ultFx，這裡直接扣
      s.events.push({ k: "cmpSpirit", r, p });
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
