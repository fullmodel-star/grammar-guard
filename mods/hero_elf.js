// 外掛：hero_elf（引擎端，node 可載入）— 疾風弓手（程式代號 elf）「主角版」。①弓手組的檔；合約 mods/CONTRACT_hero.md
// 打法：站在後面遠射、專打飛行與魔王。夥伴版弓手在 mods/companions.js（維持原樣，不要動）。
// 資料：_data/hero_elf.json → node _data/gen_data.mjs --only=hero_elf → mods/hero_elf.data.js（TG.DATA_HERO_ELF）；數值一律讀資料檔。
// 三招：rain 箭雨（怪最多的那條路，每隻 3 箭）／pierce 穿雲一箭（直線穿透，魔王或精英吃重擊＋易傷）／volley 疾風連射（攻速加快、每箭彈射）。
// 本職怒氣：自己射倒 1 隻怪 +1（每波上限由共用核心算）。
// 紅線：絕招（含連射期間的追加傷害與彈射）不碰 Be 小怪；自動追加的箭（連射、彈射、追擊）也一律跳過 Be 小怪（仍要點對主詞）。
// 事件：絕招每一擊 "heroUlt"（連射另外在前三次彈射各推一個，text 依序 in／on／at）；追加的箭推 {k:"chain", pts, elf:1}（畫面可只畫成箭線）。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  if (!TG.Hero && typeof require !== "undefined") require("./hero_core.js");
  const Hero = TG.Hero; if (!Hero) return;
  const H = Math.hypot;
  const D = TG.DATA_HERO_ELF || null;

  const isBoss = e => Hero.isBoss(e), isBe = e => Hero.isBeMinion(e);
  const ELITE = ["elite", "golem", "goblin"];                 // 精英＝字盾騎士、石像、錯字哥布林
  const isElite = e => isBoss(e) || ELITE.includes(e.type);
  const foes = s => s.enemies.filter(e => !isBe(e));          // 絕招打得到的怪
  const ultData = u => ((D || {}).ults || {})[u] || {};
  const BOT = { crowd: 8, r: 90, near: 2 };                    // 機器人放招門檻（平衡模擬用，不影響孩子手動放招）
  const wordOf = (ctx, i) => { const w = (ctx.kit.cfg.ULTS[ctx.ult] || {}).words || [""]; return w[i % w.length]; };
  // 怪最多的那條路（同數量取走最前面的那一路）；沒有怪回 null
  function crowdedRoute(list) {
    const n = {}, front = {};
    for (const e of list) { n[e.r] = (n[e.r] || 0) + 1; front[e.r] = Math.max(front[e.r] || 0, e.d); }
    let best = null;
    for (const r of Object.keys(n)) if (best === null || n[r] > n[best] || (n[r] === n[best] && front[r] > front[best])) best = r;
    return best === null ? null : { r: +best, n: n[best] };
  }

  // ═════════ 箭雨：分 arrows 波落下，每波打「當下」那條路上的所有怪（穿雲層可打飛行）
  function rainWave(job) {
    const { ctx, i, n } = job, R = ultData("rain"), s = ctx.s, hit = [];
    const all = !!ctx.U.allRoutes;
    for (const e of foes(s)) {
      if (!all && e.r !== job.route) continue;
      const p = Hero.target(e);
      if (Hero.hurt(ctx, e, R.mul, true)) hit.push(p);
    }
    Hero.ultEvent(ctx, i, n, hit, wordOf(ctx, i), { route: all ? null : job.route, allRoutes: all });
  }
  function rain(ctx) {
    const R = ultData("rain"), c = crowdedRoute(foes(ctx.s)), n = R.arrows;
    Hero.queue(ctx, Array.from({ length: n }, (_, i) => ({ at: i * R.gap, i, n, ctx, route: c ? c.r : 0, fn: rainWave })));
  }

  // ═════════ 穿雲一箭：從主角朝目標射一直線。優先瞄魔王，其次精英，都沒有就瞄打得到最多隻的方向
  function lineHits(h, aim, list, width, len) {
    const dx = aim.x - h.x, dy = aim.y - h.y, L = H(dx, dy) || 1, ux = L > 1e-9 ? dx / L : 1, uy = dy / L, out = [];
    for (const e of list) {
      const px = e.x - h.x, py = e.y - h.y, t = px * ux + py * uy, off = Math.abs(px * uy - py * ux);
      if (e === aim || (t >= -width && t <= len && off <= width)) out.push({ e, t });
    }
    out.sort((a, b) => a.t - b.t);
    return { hits: out, to: { x: h.x + ux * len, y: h.y + uy * len } };
  }
  function bestLine(h, list, width, len) {
    const pool = list.some(isBoss) ? list.filter(isBoss) : list.some(isElite) ? list.filter(isElite) : list;
    let best = null, score = -1, hp = -1;
    for (const aim of pool) {
      const ln = lineHits(h, aim, list, width, len), n = ln.hits.length, sum = ln.hits.reduce((a, o) => a + o.e.hp, 0);
      if (n > score || (n === score && sum > hp)) { best = ln; score = n; hp = sum; }
    }
    return best;
  }
  function pierce(ctx) {
    const P = ultData("pierce"), { s, h, U } = ctx, lines = Math.max(1, U.lines || P.lines || 1);
    const vuln = U.vuln !== undefined ? U.vuln : P.vuln, vt = (U.vulnTime !== undefined ? U.vulnTime : P.vulnTime) + (U.markTimeAdd || 0);   // h8 穿夜一箭：標記 +2 秒
    const done = new Set();
    let shot = 0;
    for (let i = 0; i < lines; i++) {
      const left = foes(s).filter(e => !done.has(e.id)), ln = left.length ? bestLine(h, left, P.width, P.len) : null;
      if (!ln) break;
      // 重擊給這一線上第一隻魔王或精英；整線都沒有就給血最多的那隻
      const first = ln.hits.find(o => isElite(o.e)) || ln.hits.slice().sort((a, b) => b.e.hp - a.e.hp)[0];
      const main = first.e, hit = [];
      for (const { e } of ln.hits) {
        done.add(e.id);
        const p = Hero.target(e);
        if (!Hero.hurt(ctx, e, e === main ? P.mainMul : P.mul, true)) continue;
        hit.push(p);
        if (e === main) Hero.markVuln(s, e, vuln, vt);
      }
      // 必中之眼：標記擴散到同一路線的魔王與精英
      if (U.spread) for (const e of foes(s)) if (e !== main && e.r === main.r && isElite(e)) Hero.markVuln(s, e, vuln, vt);
      // h8 穿夜一箭：線外再多穿 extraTargets 隻（離主目標最近、還沒中過的）
      for (let k = 0; k < (U.extraTargets || 0); k++) {
        const ex = foes(s).filter(e => !done.has(e.id)).sort((a, b) => H(a.x - main.x, a.y - main.y) - H(b.x - main.x, b.y - main.y))[0];
        if (!ex) break; done.add(ex.id); const p = Hero.target(ex); if (Hero.hurt(ctx, ex, P.mul, true)) hit.push(p);
      }
      Hero.ultEvent(ctx, i, lines, hit, wordOf(ctx, 0), { from: { x: h.x, y: h.y }, to: ln.to, width: P.width, main: main.id });
      shot++;
    }
    if (!shot) Hero.ultEvent(ctx, 0, lines, [], wordOf(ctx, 0), { from: { x: h.x, y: h.y }, to: { x: h.x + P.len, y: h.y }, width: P.width });
  }

  // ═════════ 疾風連射：一段時間攻速加快（heroStats），每一箭追加傷害並彈到旁邊的怪（afterUpdate → shoot）
  function startVolley(kn, dur, scale, bounce, extra, ctx) {
    if (!(dur > kn.volleyT)) return;
    kn.volleyT = dur; kn.volleyScale = scale; kn.volleyBounce = bounce; kn.volleyExtra = extra; kn.volleyCtx = ctx || null; kn.volleyWords = 0;
  }
  function volley(ctx) {
    const V = ultData("volley"), U = ctx.U, dur = V.duration + (U.durationAdd || 0);
    ctx.kn.volleyT = 0;   // 重新開一輪
    startVolley(ctx.kn, dur, ctx.scale, V.bounce + (U.bounceAdd || 0) + (U.extraRounds || 0), U.targetsAdd || 0, ctx);   // w8 暴風眼「多一輪」＝每支箭多彈 1 次
    Hero.ultEvent(ctx, 0, ((ctx.kit.cfg.ULTS.volley || {}).words || []).length + 1, [], "", { dur, radius: ((ctx.h.st && ctx.h.st.range) || 0) + V.rangeAdd });
  }

  // 追加的箭找下一隻：離 from 最近、半徑內、還沒射過、不是 Be 小怪、看得到
  function nextTarget(s, h, from, radius, used) {
    let best = null, bd = radius;
    for (const e of s.enemies) {
      if (used.has(e.id) || isBe(e)) continue;
      const d = H(e.x - from.x, e.y - from.y);
      if (d <= bd && TG.every("targetable", e, s, h)) { best = e; bd = d; }
    }
    return best;
  }
  const hurtBy = (s, e, dmg, pierceArg) => TG.asDmg("hero", () => TG._hurt(s, e, dmg, pierceArg));
  function arrow(s, from, e, dmg) {
    s.events.push({ k: "chain", pts: [[from.x, from.y], [e.x, e.y]], elf: 1 });
    const p = { x: e.x, y: e.y, id: e.id }, hp0 = e.hp;
    hurtBy(s, e, dmg, 2);
    return { p, done: Math.max(0, hp0 - Math.max(0, e.hp)) };
  }

  // 一次普攻（engine 的 slash 事件）之後的追加效果
  function shoot(s, kn, h, ev) {
    const st = h.st, rule = kn.mods.rule, M = kn.mods.stat, any = kn.mods.ult.any || {}, CAPS = Hero.kit("elf").cfg.CAPS;
    const base = st.dmg * Math.sqrt(s.hpMul || 1), V = ultData("volley"), on = kn.volleyT > 0;
    let e = s.enemies.find(o => H(o.x - ev.x, o.y - ev.y) < 2) || null;
    const used = new Set(); if (e) used.add(e.id);
    const at = { x: ev.x, y: ev.y };
    kn.atkN++;
    if (e) {
      if (M.bossDmgAdd && isBoss(e)) hurtBy(s, e, base * M.bossDmgAdd, 2);
      // 穿甲：引擎普攻固定穿 2，這裡把差額補回去
      if ((st.pierce || 2) > 2 && !TG.HERO_PIERCE_STAT && s.enemies.indexOf(e) >= 0) { const ar = e.armor || 0, x = Math.max(0, ar - 2) - Math.max(0, ar - st.pierce); if (x > 0) hurtBy(s, e, x, true); }
      if (rule.focus && s.enemies.indexOf(e) >= 0) {   // 連續射同一隻越射越痛
        kn.focusN = kn.focusId === e.id ? kn.focusN + 1 : 0; kn.focusId = e.id;
        const f = Math.min(rule.focus.max, rule.focus.perHit * kn.focusN);
        if (f > 0) hurtBy(s, e, base * f, 2);
      }
      if (kn.critT > 0 && any.afterCastCrit && s.enemies.indexOf(e) >= 0) {
        kn.critN++;
        if (kn.critN % (any.afterCastCrit.everyNth || 3) === 0) { hurtBy(s, e, base * (any.afterCastCrit.mul - 1), 2); s.events.push({ k: "elfCrit", x: e.x, y: e.y, mul: any.afterCastCrit.mul }); }
      }
      if (on && !isBe(e) && s.enemies.indexOf(e) >= 0) {   // 連射期間的加傷：詠唱／節點倍率，仍守普攻封頂（每下 ≤×3、每下×攻速 ≤×5）
        const b = Hero.kit("elf").spec.def.stats(h.lv), hit = st.dmg / b.dmg, spd = b.cd / st.cd;
        const mul = Math.max(1, Math.min(kn.volleyScale, (CAPS.atkHitMulMax || 3) / hit, (CAPS.atkSustainMax || 5) / (hit * spd)));
        if (mul > 1) { const hp0 = e.hp; hurtBy(s, e, base * (mul - 1), 2); kn.ultDmg = (kn.ultDmg || 0) + Math.max(0, hp0 - Math.max(0, e.hp)); }
      }
      if (rule.aimMark) Hero.markVuln(s, e, rule.aimMark.vuln, rule.aimMark.time);
      if (s.enemies.indexOf(e) < 0) e = null;
    } else if (rule.killChase && s.time - kn.chaseLast >= rule.killChase.every) {   // 射倒後追一箭
      const c = nextTarget(s, h, at, rule.killChase.radius, used);
      if (c) { kn.chaseLast = s.time; used.add(c.id); arrow(s, at, c, base * rule.killChase.mul); }
    }
    // 連射：同時多射射程內的另一隻（tree 的「連射」＋終極的多一隻）
    const multi = [];
    if (rule.multiShot) for (let i = 0; i < rule.multiShot.n; i++) multi.push(rule.multiShot.mul);
    if (rule.everyNthExtraArrow && kn.atkN % rule.everyNthExtraArrow.n === 0) multi.push(rule.everyNthExtraArrow.mul);   // w8 替代效果：每第 4 下多 1 支
    if (on) for (let i = 0; i < kn.volleyExtra; i++) multi.push(V.bounceMul * kn.volleyScale);
    for (const mul of multi) {
      const t = nextTarget(s, h, { x: h.x, y: h.y }, st.range, used);
      if (!t) break;
      used.add(t.id); arrow(s, h, t, base * mul);
    }
    // 彈射
    let bounces = 0, bmul = 0;
    if (on) { bounces = kn.volleyBounce; bmul = V.bounceMul * kn.volleyScale; }
    else if (rule.ricochet && kn.atkN % rule.ricochet.every === 0) { bounces = 1; bmul = rule.ricochet.mul; }
    let from = at;
    for (let i = 0; i < bounces; i++) {
      const t = nextTarget(s, h, from, V.bounceR, used);
      if (!t) break;
      used.add(t.id);
      const r = arrow(s, from, t, base * bmul);
      if (on) {
        kn.ultDmg = (kn.ultDmg || 0) + r.done;
        const ctx = kn.volleyCtx, words = ctx ? (ctx.kit.cfg.ULTS.volley || {}).words || [] : [];
        if (ctx && kn.volleyWords < words.length) {   // 前三次彈射依序浮現 in → on → at
          const w = kn.volleyWords++;
          Hero.ultEvent(Object.assign({}, ctx, { ult: "volley" }), w + 1, words.length + 1, [r.p], words[w], { from: { x: from.x, y: from.y } });
        }
      }
      from = r.p;
    }
  }

  // ═════════ 城門狙擊（弓手天生本領）：魔王停在城門攻城、超出普攻射程但在 reach 以內時，每隔 every 秒補一支遠箭（傷害 × mul）
  function gateSnipe(s, h, dt) {
    const G = D && D.gate; if (!G || h.dead > 0 || !h.st) return;
    if (h._snipeT > 0) { h._snipeT -= dt; return; }
    const e = s.enemies.find(o => o.atGate && isBoss(o)); if (!e) return;
    const d = H(e.x - h.x, e.y - h.y);
    if (d <= h.st.range || d > G.reach || !TG.every("targetable", e, s, h)) return;
    h._snipeT = G.every;
    s.events.push({ k: "chain", pts: [[h.x, h.y], [e.x, e.y]], elf: 1, snipe: 1 });
    hurtBy(s, e, h.st.dmg * G.mul * Math.sqrt(s.hpMul || 1), 2);
  }

  // ═════════ 戰力（顯示戰力與配裝倍率 R 用；一律用標準作答估）：和共用預設公式同架構，多算弓手自己的規則
  function power(b, o) {
    o = o || {};
    const kit = Hero.kit("elf"), cfg = kit.cfg, cap = cfg.CAPS, TP = kit.data.teamPower;
    let tree = Hero.valid("elf", b.tree, b.lv, o.noBadge ? {} : b.tiers);
    if (o.noBadge) tree = Object.fromEntries(Object.keys(tree).filter(id => !kit.NODE[id].badge).map(id => [id, 1]));
    const M = Hero.mods("elf", tree, b.ult, o.noBadge ? {} : b.tiers), st = kit.spec.def.stats(b.lv), rule = M.rule, any = M.ult.any || {};
    const g = {}; for (const id of b.gear || []) g[id] = 1;
    const gk = id => o.noStars ? 0 : Math.max(0, Math.min(2, ((b.gearLv || {})[id] | 0 || 1) - 1));
    const SA = Hero.standard(), a = SA.firstTry;
    const weapon = g.sword ? 1 + Math.min(1, SA.perMin * a * 0.3 * (10 + 3 * gk("sword")) / 60) : 1;
    const spdE = g.dagger ? 1 + (1 / (0.5 - 0.05 * gk("dagger")) - 1) * 0.45 : 1;
    const chain = g.ring ? (0.6 + 0.2 * gk("ring")) * 0.5 : 0;
    const hit = Math.min(cap.atkHitMulMax || 3, weapon * (1 + M.stat.dmgAdd + M.stat.bossDmgAdd * 0.2));
    const cd = st.cd * M.stat.cdMul;
    let A = st.dmg * hit / cd * Math.min(cap.atkSpeedMulMax || 2.8, spdE) * (1 + chain) * 0.6;
    if (rule.multiShot) A *= 1 + rule.multiShot.n * rule.multiShot.mul * 0.4;
    if (rule.focus) A *= 1 + rule.focus.max * 0.3;
    if (rule.killChase) A *= 1 + 0.12 * rule.killChase.mul;
    if (rule.aimMark) A *= 1 + rule.aimMark.vuln * 0.5;
    if (rule.perch) A *= 1 + rule.perch.dmgAdd * 0.7;
    if (rule.ricochet) A *= 1 + rule.ricochet.mul / rule.ricochet.every * 0.5;
    const own = M.rage[kit.own.capKey], interval = Hero.rageInterval(M, Math.min(own, 40 * M.rage[kit.own.perKey]) * 0.75), chantStd = Hero.chantStd(M);
    const U0 = M.ult[b.ult] || {};
    let U = TP.ultBase[b.ult] * st.dmg * Math.min(cap.ultScaleMax || 2.5, (U0.mul || 1) * (U0.countsAsMul || 1) * chantStd) / interval;
    if (U0.lines > 1) U *= 1.08;
    if (b.ult === "volley") U *= (1 + 0.02 * (U0.durationAdd || 0)) * (1 + 0.05 * (U0.bounceAdd || 0)) * (1 + 0.04 * (U0.targetsAdd || 0));
    if (any.armorBreak) U *= 1.05;
    if (any.markBest) U *= 1.05;
    if (any.afterCastHaste) A *= 1 + (1 / any.afterCastHaste.cdMul - 1) * any.afterCastHaste.time / interval;
    if (any.afterCastCrit) A *= 1 + (any.afterCastCrit.mul - 1) / any.afterCastCrit.everyNth * any.afterCastCrit.time / interval;
    if (any.castVolley) A *= 1 + 0.5 * any.castVolley / interval;
    const effHp = (1 + M.stat.hpMul) / (g.plate ? 1 - (0.5 + 0.08 * gk("plate")) : 1);
    const F = (1 + 0.15 * M.stat.block) * Math.pow(effHp, 0.3);
    const tab = TP.displayByLv || [], k = tab.length ? tab[Math.max(0, Math.min(tab.length - 1, (b.lv | 0) - 1))] : 1;   // 只影響顯示高低，R 是同等級相除會抵消
    return { A, U, F, interval, chantStd, power: (A + U) * F * k };
  }

  Hero.register({
    id: "elf",
    data: D,
    shareChant: true,                       // 詠唱路線節點用共用那一套（只有 c4 用資料檔 chantPath 蓋掉）
    art: "Elf", compArt: false,             // 美術 art/archer-art.js：ART.drawElf／elfStage／elfIcon／elfTop；夥伴版弓手維持舊圖
    def: {
      name: "疾風弓手", em: "🧝", color: "#3fae6a", role: "ranged", domain: "介系詞與片語動詞", gps: ["G10", "G14", "G22"],
      ult: "箭雨", ultDesc: "怪最多的那條路，每隻怪都中箭（打得到飛行怪）", ultCd: 30,
      // 主角版數值（11-29 用 TG_HERO=elf node test/regression.js 校正；DESIGN_主角選擇 1.1 初稿是 血 200＋20×lv、傷害 12＋2.6×lv、0.7 秒、射程 90）。
      //   重箭慢射（1.0 秒一下）＋射程 120（「射得最遠」）；傷害分三段成長：1～6 級每級 +1.6、7～10 級 +1.2、11～14 級 +1.8、15 級起 +3.4（最後幾關怪硬）
      stats: lv => ({ hp: 200 + 20 * lv, dmg: 16 + 1.6 * Math.min(lv, 6) + 1.2 * Math.max(0, Math.min(lv, 10) - 6) + 1.8 * Math.max(0, Math.min(lv, 14) - 10) + 3.4 * Math.max(0, lv - 14), cd: 1.0, block: 0, regen: 5 + lv, range: 120, fly: true }),
      // 舊流程（這一局沒帶 opts.kit：冷卻制、答題大招）
      ultFx: (s, h, p) => {
        const st = TG.MAIN_HEROES.elf.stats(h.lv), c = crowdedRoute(s.enemies.filter(e => !isBe(e)));
        if (!c) return;
        for (const e of s.enemies.slice()) if (e.r === c.r && !isBe(e)) hurtBy(s, e, st.dmg * 3 * p * TG.powMul(s), true);
      }
    },
    ults: { rain, pierce, volley },
    stateDef: () => ({ volleyT: 0, volleyScale: 1, volleyBounce: 1, volleyExtra: 0, volleyWords: 0, volleyCtx: null, farT: 0, standT: 0, focusId: null, focusN: 0, atkN: 0, chaseLast: -99 }),
    timers: ["volleyT", "farT"],
    refOrder: ["chant", "gale", "hawk"],   // 戰力的參考配置；用詠唱優先，機器人各種配法的配裝倍率 R 才落在 0.90～1.05（不會被誤判成「刻意疊加成」而加怪血）
    botOrder: { rain: ["chant", "gale", "hawk"], pierce: ["hawk", "gale", "chant"], volley: ["gale", "hawk", "chant"] },
    // 裝著對應絕招時，終極節點的「任何絕招」替代效果不重複生效
    modsPost(M, ult) { if (ult === "volley") delete M.ult.any.castVolley; if (ult === "pierce") delete M.ult.any.markBest; },
    afterCast(ctx) {
      const any = ctx.any, s = ctx.s;
      if (any.castVolley) startVolley(ctx.kn, any.castVolley, 1, ultData("volley").bounce, 0, null);   // 暴風箭陣：放別招也來一小段連射
      if (any.markBest) {                                                                              // 必中之眼：放別招時標記最難纏的一隻
        const t = foes(s).sort((a, b) => (isBoss(b) - isBoss(a)) || b.hp - a.hp)[0];
        if (t) Hero.markVuln(s, t, any.markBest.vuln, any.markBest.time);
      }
    },
    power: D ? power : undefined,
    // 機器人放招時機（三招一樣）：場上有魔王就放；不然等怪夠多（≥8 隻）而且已經有 2 隻以上走到身邊 90 內（不空放，也讓放招次數和騎士相近）
    botShouldCast(s, h) {
      const list = foes(s);
      return list.some(isBoss) || (list.length >= BOT.crowd && list.filter(e => H(e.x - h.x, e.y - h.y) <= BOT.r).length >= BOT.near);
    },
    hooks: {
      onStartWave(s, kn) { kn.focusId = null; kn.focusN = 0; },
      // 遠望：答對後一段時間射得更遠（答越多看越遠；一題都不答就沒有）
      onAnswer(s, ok, info, kn) { const far = kn.mods.rule.farSight; if (ok && far) kn.farT = Math.max(kn.farT, far.time); },
      heroStats(st, h, s, kn) {
        st = Hero.defaultStats(st, kn);
        const p = kn.mods.rule.perch;
        if (p && kn.standT >= p.after) { st.range += p.rangeAdd; st.dmg *= 1 + p.dmgAdd; }
        if (kn.volleyT > 0) { const V = ultData("volley"); st.cd *= V.cdMul; st.range += V.rangeAdd; }
        if (kn.farT > 0 && kn.mods.rule.farSight) st.range += kn.mods.rule.farSight.rangeAdd;
        return st;
      },
      // 本職怒氣：自己射倒的怪（普攻、追加箭、絕招都算「自己射倒」）
      onKill(s) { if (TG.dmgSource() === "hero") Hero.ownRage(s, 1); },
      afterUpdate(s, dt, kn, h) {
        kn.standT = h.dead > 0 || h.moving ? 0 : kn.standT + dt;
        if (!(kn.volleyT > 0)) kn.volleyCtx = null;
        if (!h.st) return;
        const sn = kn.mods.rule.autoSnipe;   // h8 替代效果：每 6 秒對血最多的怪補一支遠箭
        if (sn && h.dead <= 0) {
          kn.snipeT = (kn.snipeT || 0) + dt;
          if (kn.snipeT >= sn.every) { const t = foes(s).sort((a, b) => b.hp - a.hp)[0]; if (t) { kn.snipeT = 0; arrow(s, h, t, h.st.dmg * Math.sqrt(s.hpMul || 1) * sn.mul); } else kn.snipeT = sn.every; }
        }
        const n = s.events.length;   // 這一步追加的事件不用再掃
        for (let i = 0; i < n; i++) {
          const ev = s.events[i];
          if (ev.k !== "slash" || ev.idx !== 0 || ev._elf) continue;
          ev._elf = 1;
          shoot(s, kn, h, ev);
        }
      }
    }
  });
  // 城門狙擊是天生本領、不是怒氣制的加成：有沒有帶開局參數都一樣
  TG.registerMod({
    name: "heroElfBase",
    afterUpdate(s, dt) { const h = s.heroes[0]; if (h && h.id === "elf") gateSnipe(s, h, dt); }
  });
})(typeof window !== "undefined" ? window : globalThis);
