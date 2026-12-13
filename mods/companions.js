// 外掛：companions（引擎端，node 可載入）。規格見 mods/README.md 與 DESIGN.md §六。
// 同伴 5 位：文法騎士（近戰擋路）、疾風弓手（遠程・片語動詞，代號 elf）、冰雪法師（遠程控場・比較級最高級）、森林精靈（召樹靈擋路，代號 sylph）、龍騎士（近戰擋路・被動與關係代名詞）。
// 11-29 開局選主角（四格夥伴，mods/CONTRACT_hero.md §9）：沒當主角的三位依固定順序「騎士 → 弓手 → 法師 → 森林精靈」填第 3／7／9 關的格子，第 12 關是龍騎士。
// 成長做成「改機制」：每 5 級學會一招（多射一箭、普攻減速、龍息留下火焰…），不只加數字。
// v3（合約 §4，第 8b 組）：同伴大招不再答題 → 花能量 TG.energyCost("compUlt")＋冷卻（COMP.ult），全效果；能量只經過 spendEnergy。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  const H = Math.hypot;
  const isFly = e => !!(TG.ENEMIES[e.type] && TG.ENEMIES[e.type].fly);
  const isBoss = e => !!(TG.ENEMIES[e.type] && TG.ENEMIES[e.type].boss);

  // ───── 同伴登錄（TG.HEROES 共用格式；夥伴版另登錄在 TG.COMP_HEROES，主角版在 TG.MAIN_HEROES）
  const COMP = {
    ids: ["knight", "elf", "mage", "sylph", "dragon"],   // 全部可能當夥伴的角色（某一局能帶誰看 COMP.roster(主角)）
    order: ["knight", "elf", "mage", "sylph"],           // 固定順序：夥伴格子照這個順序跳過主角
    // 已通關數 ≥ 多少才有 — 這張表是「主角＝騎士」的對照（11-23 提早 3／7／12，11-29 加第 9 關）：elf／mage／sylph／dragon 四個鍵同時代表第 1～4 格的關卡；
    //   換主角時某位夥伴的關卡請問 COMP.unlockAt(id, 主角)。knight 鍵＝騎士當夥伴時一定排第 1 格
    unlock: { knight: 3, elf: 3, mage: 7, sylph: 9, dragon: 12 },
    // 剛加入時的等級（跟角色走、不跟格子走，換主角才不會改到存檔裡的夥伴等級）：11-23 提早解鎖後 4／7／11（原 6／9／12），比當時騎士（Lv6／9／12）略低，
    //   靠「落後主角經驗加倍」追上；照真人進度（每關 +0.4 級）到第 22 關約 Lv11／12／14
    startLv: { knight: 4, elf: 4, mage: 7, sylph: 9, dragon: 11 },
    MAX: 30,   // 12-08 三大陸：20 → 30（25、30 級各學一招；20 級以上數值成長減半，見 hero_core Hero.wrapStats）
    // 每 5 級學會的招式（畫面顯示用；效果寫在下方 stats／ultFx／afterUpdate）
    perks: {
      knight: [[5, "鐵壁：多擋 1 隻怪"], [10, "盾牆多 1 秒"], [15, "劍氣打得到飛行怪"], [20, "範圍斬：普攻掃到旁邊的怪"], [25, "鐵衛號令：盾牆期間全塔攻速 +8%"], [30, "雙重盾牆：盾牆結束時再張開 2 秒小盾牆"]],
      elf: [[5, "連射：普攻一次射 2 隻"], [10, "箭雨覆蓋所有路線"], [15, "箭雨讓怪變慢 3 秒"], [20, "箭雨冷卻縮短 8 秒"], [25, "穿林箭：普攻穿透打到後面 1 隻（0.5 倍）"], [30, "星落箭雨：箭雨 1 秒後多落一輪（0.5 倍）"]],
      mage: [[5, "寒氣：普攻讓怪變慢"], [10, "碎冰：被冰封的怪多受 30% 傷害"], [15, "冰封多 1 秒"], [20, "冰爆：普攻範圍傷害"], [25, "寒霧：冰爆範圍 +15%"], [30, "冰晶護城：冰封時城門前 60 內地面怪減速 30%（3 秒）"]],
      sylph: [[5, "纏住：普攻讓怪稍微變慢"], [10, "樹靈多擋 1 隻"], [15, "樹靈多撐 2 秒"], [20, "樹靈守衛冷卻縮短 8 秒"], [25, "落葉回春：樹靈倒下時，旁邊的英雄回 15% 血"], [30, "雙生樹靈：樹靈守衛一次種 2 隻（每隻撐的時間 ×0.7）"]],
      dragon: [[5, "鐵壁：多擋 1 隻怪"], [10, "龍息留下火焰 4 秒"], [15, "龍息與普攻燒得到飛行怪"], [20, "龍爪：普攻範圍傷害"], [25, "龍鱗：受到的傷害 −20%"], [30, "暮影龍息：火焰留 6 秒，燒到的怪多受龍騎士普攻 10%"]]
    }
  };
  TG.COMP = COMP;
  const has = (lv, n) => lv >= n;

  TG.HEROES.elf = {
    name: "疾風弓手", em: "🧝", color: "#3fae6a", role: "ranged", domain: "片語動詞", gps: ["G14"],
    ult: "箭雨", ultDesc: "一整條路上的怪都被箭射中（打得到飛行怪）", ultCd: 32,
    stats: lv => ({ hp: 200 + 20 * lv, dmg: 4 + 1 * lv, cd: 0.8, block: 0, regen: 5 + lv, range: 84 + lv, fly: true }),
    ultFx: (s, h, p) => {
      const st = TG.HEROES.elf.stats(h.lv), n = s.map.routes.length;
      let routes;
      if (has(h.lv, 10)) routes = s.map.routes.map((_, r) => r);
      else {   // 選怪最多的那條路（同數就選離英雄最近的路）
        const cnt = new Array(n).fill(0); for (const e of s.enemies) cnt[e.r] = (cnt[e.r] || 0) + 1;
        const near = TG.nearOnMap(s.map, h.x, h.y).r;
        let best = near; for (let r = 0; r < n; r++) if (cnt[r] > cnt[best]) best = r;
        routes = [best];
      }
      const dmg = st.dmg * 1.8 * p * TG.powMul(s);
      for (const e of s.enemies.slice()) if (routes.includes(e.r)) {
        TG._hurt(s, e, dmg * (isBoss(e) ? 0.6 : 1), true);
        if (has(h.lv, 15) && s.enemies.includes(e)) { e.slowF = Math.max(e.slowF, 0.5); e.slowT = Math.max(e.slowT, 3); }
      }
      if (has(h.lv, 20)) h.ultCd -= 8;   // 引擎先設好冷卻才呼叫 ultFx，這裡直接扣
      s.events.push({ k: "cmpRain", routes, p });
    }
  };
  TG.HEROES.mage = {
    name: "冰雪法師", em: "🧙", color: "#5fb6f0", role: "ranged", domain: "比較級與最高級", gps: ["G07", "G08"],
    ult: "冰封", ultDesc: "全場的怪凍住 3 秒（魔王只凍 1 秒）", ultCd: 36,
    // 11-23：攻擊 3＋0.8×等級、冷卻 1.2 → 4＋1.1×等級、0.9。提早解鎖後畫面預設帶「最新解鎖」的同伴＝第 8～12 關都是法師，
    //   舊數值下一般玩家（65%）每關都帶法師時第 3～5 區平均剩 9.1 命、6 種子輸 5 局（帶弓手 12.4、龍騎士 11.5）；調後 11.3 命、輸 1 局。
    //   （⚠ 以上是 11-23 當時「主角＝騎士、夥伴只有三位」的量測，已過時：11-29 起夥伴四格輪流帶、四位主角各有逐關怪血倍率（mods/hero_core.js 的 Hero.HP_K；12-08 前叫 Hero.STAGE_HP），
    //   現在要看夥伴強不強請用 node test/hero_balance.js，不要再拿這幾個數字比）
    //   Lv10 每秒傷害 9.2 → 16.7（弓手含連射約 30；法師主打減速冰封）。再強（4＋1.3×等級）七成對受益太多、「答得越好守得越好」差距不到 2 命
    stats: lv => ({ hp: 190 + 20 * lv, dmg: 4 + 1.1 * lv, cd: 0.9, block: 0, regen: 5 + lv, range: 72 + lv, fly: true }),
    ultFx: (s, h, p) => {
      const st = TG.HEROES.mage.stats(h.lv), base = 3 + (has(h.lv, 15) ? 1 : 0);
      for (const e of s.enemies.slice()) {
        const t = (isBoss(e) ? 1 : base) * p;
        TG._hurt(s, e, st.dmg * 0.6 * p * TG.powMul(s), true);
        if (!s.enemies.includes(e)) continue;
        e.frozenT = Math.max(e.frozenT || 0, t);
        if (has(h.lv, 10)) e.cmpIceT = Math.max(e.cmpIceT || 0, t);
      }
      s.events.push({ k: "cmpFreeze", p, t: base * p });
    }
  };
  TG.HEROES.dragon = {
    name: "龍騎士", em: "🐲", color: "#e0704a", role: "melee", domain: "被動語態與關係代名詞", gps: ["G12", "G13"],
    ult: "龍息", ultDesc: "朝怪最多的方向噴出一直線火焰，高傷害", ultCd: 32,
    stats: lv => ({ hp: 300 + 30 * lv, dmg: 8 + 2 * lv, cd: 1.0, block: 2 + (has(lv, 5) ? 1 : 0), regen: 6 + lv, range: 28, fly: has(lv, 15) }),
    ultFx: (s, h, p) => {
      const st = TG.HEROES.dragon.stats(h.lv), L = 140, W = 18, fly = has(h.lv, 15);
      const line = COMP.bestLine(s, h.x, h.y, L, W, fly);
      const dmg = st.dmg * 3.5 * p * TG.powMul(s);
      for (const e of s.enemies.slice()) if ((fly || !isFly(e)) && COMP.segDist(e.x, e.y, h.x, h.y, line.x2, line.y2) <= W) TG._hurt(s, e, dmg * (isBoss(e) ? 0.7 : 1), true);
      if (has(h.lv, 10)) { s.cmpFires = s.cmpFires || []; s.cmpFires.push({ x1: h.x, y1: h.y, x2: line.x2, y2: line.y2, w: W, t: 4, dps: st.dmg * 0.9 * TG.powMul(s) * p, fly }); }
      s.events.push({ k: "cmpBreath", x1: h.x, y1: h.y, x2: line.x2, y2: line.y2, p });
    }
  };

  // ───── 夥伴版騎士（11-29，DESIGN_主角選擇 2.2）：比主角版弱；大招＝盾牆（花能量＋冷卻、不答題、不用怒氣）
  TG.COMP_HEROES.knight = {
    name: "文法騎士", em: "🤺", color: "#d9a441", role: "melee", domain: "be 動詞與時態", gps: ["G01", "G03", "G04"],
    ult: "盾牆", ultDesc: "擋住附近所有地面怪並重擊", ultCd: 32,
    stats: lv => ({ hp: 240 + 25 * lv, dmg: 7 + 1.6 * lv, cd: 0.8, block: 2 + (has(lv, 5) ? 1 : 0), regen: 6 + lv, range: 26, fly: has(lv, 15) }),
    ultFx: (s, h, p) => {
      const st = TG.COMP_HEROES.knight.stats(h.lv), dur = (5 + (has(h.lv, 10) ? 1 : 0)) * p, fly = has(h.lv, 15);
      h.wallT = Math.max(h.wallT || 0, dur);
      for (const e of s.enemies.slice()) if ((fly || !isFly(e)) && H(e.x - h.x, e.y - h.y) <= 60) TG._hurt(s, e, st.dmg * 3 * p * TG.powMul(s), true);
      s.events.push({ k: "cmpWall", x: h.x, y: h.y, r: 60, t: dur, p });
    }
  };
  // ───── 夥伴版森林精靈（11-29，DESIGN_主角四人 第二、三節）：比主角版弱；大招＝召 1 隻樹靈（共用樹靈在 mods/hero_core.js）
  //   數值：固定夥伴跑第 13～22 關 × 6 種子，一般／13 秒／九成對的平均剩命 3.9／5.6／13.1，落在原有三位夥伴的範圍（4.1～4.9／5.5～5.9／13.0～14.6）下緣
  //   （⚠ 11-29 當時的量測；之後主角怪血倍率、第 15／18／20／21 關血量都調過，數字僅供參考，現況用 test/hero_balance.js 量）
  TG.COMP_HEROES.sylph = {
    name: "森林精靈", em: "🧚", color: "#8fd66a", role: "ranged", domain: "助動詞與不定詞", gps: ["G06", "G09"],
    ult: "樹靈守衛", ultDesc: "在怪最多的那條路召出 1 隻樹靈擋路", ultCd: 28,
    stats: lv => ({ hp: 180 + 18 * lv, dmg: 5 + 1.3 * lv, cd: 0.8, block: 0, regen: 5 + lv, range: 72 + lv, fly: true }),
    ultFx: (s, h, p) => {
      if (!TG.Hero) return;
      const idx = s.heroes.indexOf(h), r = COMP.busyRoute(s, h), rt = s.map.routes[r];
      const front = s.enemies.filter(e => e.r === r && !isFly(e)).sort((a, b) => b.d - a.d)[0];
      const d = front ? Math.min(rt.len - 20, front.d + 20) : rt.len * 0.7;
      TG.Hero.spawnSpirit(s, { r, d, t: (6 + (has(h.lv, 15) ? 2 : 0)) * p, cap: 2 + (has(h.lv, 10) ? 1 : 0), owner: idx });
      if (has(h.lv, 20)) h.ultCd -= 8;   // 引擎先設好冷卻才呼叫 ultFx，這裡直接扣
      s.events.push({ k: "cmpSpirit", r, p });
    }
  };
  TG.HEROES.sylph = TG.COMP_HEROES.sylph;
  for (const id of ["elf", "mage", "dragon"]) TG.COMP_HEROES[id] = TG.HEROES[id];
  // 怪最多的那條路（同數就選離英雄最近的路）
  COMP.busyRoute = (s, h) => {
    const n = s.map.routes.length, cnt = new Array(n).fill(0); for (const e of s.enemies) cnt[e.r] = (cnt[e.r] || 0) + 1;
    let best = TG.nearOnMap(s.map, h.x, h.y).r; for (let r = 0; r < n; r++) if (cnt[r] > cnt[best]) best = r;
    return best;
  };

  // ───── 幾何：點到線段距離、龍息找方向（16 個方向挑打到最多怪的）
  COMP.segDist = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L2));
    return H(px - (x1 + dx * t), py - (y1 + dy * t));
  };
  COMP.bestLine = (s, x, y, L, W, fly) => {
    let best = null;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L;
      let n = 0, hp = 0;
      for (const e of s.enemies) if ((fly || !isFly(e)) && COMP.segDist(e.x, e.y, x, y, x2, y2) <= W) { n++; hp += e.hp; }
      if (!best || n > best.n || (n === best.n && hp > best.hp)) best = { n, hp, x2, y2 };
    }
    return best;
  };

  // ───── 解鎖、等級、經驗（畫面端與測試共用）
  const SLOT_KEYS = ["elf", "mage", "sylph", "dragon"];   // 第 1～4 格的關卡＝COMP.unlock 的這四個鍵
  const mainOr = main => COMP.order.includes(main) ? main : "knight";
  // 這位主角的夥伴名單（照格子順序）：沒當主角的三位＋龍騎士
  COMP.roster = main => COMP.order.filter(id => id !== mainOr(main)).concat("dragon");
  // 這位夥伴要過幾關（主角自己＝永遠不能帶 Infinity）
  COMP.unlockAt = (id, main) => { const i = COMP.roster(main).indexOf(id); return i < 0 ? Infinity : COMP.unlock[SLOT_KEYS[i]]; };
  // 目前可以帶的夥伴（照格子順序）。owned＝舊玩家已解鎖、永不收回的夥伴（S.mods.hero.owned）
  COMP.unlocked = (cleared, main, owned) => COMP.roster(main).filter(id => cleared >= COMP.unlockAt(id, main) || !!(owned && owned.includes(id)));
  COMP.firstUnlock = () => Math.min(...SLOT_KEYS.map(k => COMP.unlock[k]));
  COMP.canBring = (st, cleared, main, owned) => COMP.unlocked(cleared, main, owned).length > 0 || !!(st && st.i >= COMP.firstUnlock());
  COMP.rec = (data, id) => {   // data＝S.mods.companions（舊存檔沒有也行）
    if (!data.lv || typeof data.lv !== "object" || Array.isArray(data.lv)) data.lv = {};
    if (!data.xp || typeof data.xp !== "object" || Array.isArray(data.xp)) data.xp = {};
    // 存檔防呆（11-21 QA）：lv:"abc" 會變 NaN、1e9 會直接帶上場 → 整數、夾在 起始等級～MAX；經驗夾在 0～升級所需
    const lv = Math.floor(+data.lv[id]);
    data.lv[id] = Number.isFinite(lv) && lv >= 1 ? Math.max(COMP.startLv[id] || 1, Math.min(COMP.MAX, lv)) : (COMP.startLv[id] || 1);
    const xp = Math.floor(+data.xp[id]);
    data.xp[id] = data.lv[id] >= COMP.MAX || !Number.isFinite(xp) || xp < 0 ? 0 : Math.min(xp, COMP.xpNeed(data.lv[id]) - 1);
    return { lv: data.lv[id], xp: data.xp[id] };
  };
  // 同伴自己的經驗曲線（11-21 第二刀 P2-14）：原本跟騎士一樣 200＋100×等級，精靈弓手 Lv6→20 要 20,300 經驗
  //   ≈ 113 場三星（一場約 8 分鐘＝15 小時）；改成 120＋40×等級 → 8,680 經驗 ≈ 48 場三星（約 6.5 小時；落後騎士時經驗加倍會更快）
  COMP.XP_BASE = 120; COMP.XP_STEP = 40;
  COMP.xpNeed = lv => COMP.XP_BASE + COMP.XP_STEP * lv;
  COMP.xpToMax = id => { let t = 0; for (let l = COMP.startLv[id]; l < COMP.MAX; l++) t += COMP.xpNeed(l); return t; };
  // 過關經驗：贏 60+40×星（英雄挑戰 +80）；輸了也給 25（陪練），無盡模式依波數；落後騎士等級時 ×2 追趕
  //   c＝這一關的大陸（0 起算）：第二大陸起 過關 120＋80×星、英雄挑戰 +160、輸了 50（companions_pets_c2.json xpForC2）
  COMP.XP_C2 = { winBase: 120, perStar: 80, lose: 50, heroic: 160 };
  COMP.xpFor = (won, stars, heroic, endlessWave, behind, c) => {
    const X = (c | 0) >= 1 ? COMP.XP_C2 : { winBase: 60, perStar: 40, lose: 25, heroic: 80 };
    let xp = endlessWave ? Math.min(240, 10 * endlessWave) : won ? X.winBase + X.perStar * stars + (heroic ? X.heroic : 0) : X.lose;
    return behind ? xp * 2 : xp;
  };
  // 沒帶出場的同伴：第二、三大陸拿出場同伴經驗的 30%（一關只能帶 1 位，4 位輪流的話永遠到不了 25 級）
  COMP.BENCH_SHARE = 0.3;
  COMP.benchXp = (xp, c) => ((c | 0) >= 1 ? Math.round(xp * COMP.BENCH_SHARE) : 0);
  // 結算時把板凳經驗發給其他已解鎖的同伴；回傳 [{ id, xp, ups }]
  COMP.giveBench = (data, ids, broughtId, xp, c) => {
    const n = COMP.benchXp(xp, c), out = []; if (!n) return out;
    for (const id of ids) if (id !== broughtId && COMP.ids.includes(id)) { const ups = COMP.gainXp(data, id, n); out.push({ id, xp: n, ups }); }
    return out;
  };
  // 加經驗，回傳 [{lv, perk}] 每升一級一筆
  COMP.gainXp = (data, id, xp) => {
    COMP.rec(data, id);
    const ups = [];
    if (data.lv[id] >= COMP.MAX) { data.xp[id] = 0; return ups; }
    data.xp[id] += xp;
    while (data.lv[id] < COMP.MAX && data.xp[id] >= COMP.xpNeed(data.lv[id])) {
      data.xp[id] -= COMP.xpNeed(data.lv[id]); data.lv[id]++;
      const pk = COMP.perks[id].find(x => x[0] === data.lv[id]);
      ups.push({ lv: data.lv[id], perk: pk ? pk[1] : null });
    }
    if (data.lv[id] >= COMP.MAX) data.xp[id] = 0;
    return ups;
  };
  COMP.idxOf = s => s.heroes.findIndex((h, i) => i > 0 && COMP.ids.includes(h.id));

  // ───── v3 同伴大招：花能量＋冷卻、不答題（合約 §4.1 ENERGY_COST.compUlt；卡片／每日規則可用 fold 掛勾 energyCost 改價）
  COMP.ultCost = (s, idx) => TG.energyCost("compUlt", s, idx);
  // 能不能放：是同伴、冷卻好了、沒倒下、能量夠
  COMP.canUlt = (s, idx) => !!s && idx > 0 && !!s.heroes[idx] && COMP.ids.includes(s.heroes[idx].id) && TG.heroUltReady(s, idx) && TG.canSpend(s, COMP.ultCost(s, idx));
  // 放大招：扣能量（spendEnergy）→ TG.heroCast（設冷卻、ultFx 全效果、推 ult 事件；不呼叫 answerResult＝不算答題）
  COMP.ult = function (s, idx) {
    if (!COMP.canUlt(s, idx)) return false;
    const cost = COMP.ultCost(s, idx);
    if (!TG.spendEnergy(s, cost, "compUlt")) return false;
    return TG.heroCast(s, idx, 1, { src: "compUlt", cost });
  };

  // 解鎖說明（別的外掛若也用同一個通關數，就接在後面）
  const addUnlock = (k, txt) => { TG.UNLOCKS[k] = TG.UNLOCKS[k] ? TG.UNLOCKS[k] + "、" + txt : txt; };
  const nameOf = id => (TG.compDef(id) || {}).name || id;
  // 過第 k 關拿到哪位夥伴的說明字（依主角）；沒有就是空字串
  COMP.unlockPhrase = (k, main) => COMP.roster(main).filter(id => COMP.unlockAt(id, main) === +k).map(id => "同伴「" + nameOf(id) + "」").join("、");
  for (const id of COMP.roster("knight")) addUnlock(COMP.unlockAt(id, "knight"), "同伴「" + nameOf(id) + "」");
  // TG.UNLOCKS 寫的是騎士主角版；其他主角把那一句換掉
  TG.unlockText = (k, main) => {
    const t = TG.UNLOCKS[k]; if (!t || mainOr(main) === "knight") return t;
    const from = COMP.unlockPhrase(k, "knight"), to = COMP.unlockPhrase(k, main);
    return from ? t.replace(from, to) : t;
  };

  // ───── 機器人用：帶哪位、何時放大招
  COMP.botPick = (cleared, main) => { const u = COMP.unlocked(cleared, main); return u.length ? u[cleared % u.length] : null; };
  // 理想進度（每關 +0.6 級；11-23 提早解鎖前是 +0.8，早加入的同伴照 0.8 會在第 22 關到 Lv17，比原本 Lv14 強太多）。regression 另用真人進度 realProg（+0.4）蓋掉
  COMP.botLv = (id, cleared, main) => Math.min(COMP.MAX, COMP.startLv[id] + Math.max(0, Math.floor((cleared - (main ? COMP.unlockAt(id, main) : COMP.unlock[id])) * 0.6)));
  COMP.wantUlt = (s, h) => {
    const n = s.enemies.length; if (!n) return false;
    if (h.id === "elf") { const cnt = {}; for (const e of s.enemies) cnt[e.r] = (cnt[e.r] || 0) + 1; return Math.max(...Object.values(cnt)) >= 5 || s.enemies.some(isBoss); }
    if (h.id === "mage") { const rt = s.map.routes; return n >= 7 || s.enemies.some(e => (isBoss(e) || n >= 4) && e.d > rt[e.r].len * 0.7); }
    if (h.id === "dragon") return COMP.bestLine(s, h.x, h.y, 140, 18, has(h.lv, 15)).n >= 3 || s.enemies.some(e => isBoss(e) && H(e.x - h.x, e.y - h.y) < 120);
    if (h.id === "knight") return s.enemies.filter(e => (has(h.lv, 15) || !isFly(e)) && H(e.x - h.x, e.y - h.y) <= 60).length >= 3 || s.enemies.some(e => isBoss(e) && H(e.x - h.x, e.y - h.y) < 60);
    if (h.id === "sylph") { const cnt = {}; for (const e of s.enemies) if (!isFly(e)) cnt[e.r] = (cnt[e.r] || 0) + 1; return Object.values(cnt).some(v => v >= 4) || s.enemies.some(isBoss); }
    return n >= 4;
  };

  // 機器人（regression 與瀏覽器共用，11-23 第 7 步平衡）：有塔金幣夠升級、但放完大招能量就不夠升級 → 先留能量升級；
  //   魔王在場或有怪走過路線 80% 照放（危急時大招優先）。s._botMaxLv＝機器人自己的升級上限（一般 3 級、完美 6 級；省略＝6）。
  COMP.botSaveForUp = function (s, idx) {
    if (s.enemies.some(e => isBoss(e) || e.d > s.map.routes[e.r].len * 0.8)) return false;
    const maxLv = s._botMaxLv || TG.MAX_LV || 6;
    const tw = s.towers.filter(t => !TG.TOWERS[t.type].energy && t.lv < maxLv && !(t.sealT > 0) && !TG.upgradeBlocked(s, t)).sort((a, b) => a.lv - b.lv)[0];
    if (!tw || s.gold < TG.upgradeCost(tw.type, tw.lv, s) + 20) return false;
    return (s.energy || 0) < COMP.ultCost(s, idx) + TG.energyCost("up", s, tw);
  };

  TG.registerMod({
    name: "companions",
    onNewGame(s) { s.cmpFires = []; },
    // 普攻的額外招式：讀這一步的 slash 事件（每個事件只處理一次）
    afterUpdate(s, dt) {
      for (const ev of s.events) {
        if (ev.k !== "slash" || ev._cmp) continue;
        ev._cmp = 1;
        const h = s.heroes[ev.idx]; if (!h || !ev.idx || !COMP.ids.includes(h.id)) continue;   // 第 1 位是主角，招式在各主角檔
        const st = h.st || TG.heroDef(h).stats(h.lv), dmg = st.dmg * Math.sqrt(s.hpMul);
        const tgt = s.enemies.find(e => H(e.x - ev.x, e.y - ev.y) < 2);
        if (h.id === "elf" && has(h.lv, 5)) {   // 連射：再射一隻
          const o = s.enemies.filter(e => e !== tgt && H(e.x - h.x, e.y - h.y) <= st.range && TG.every("targetable", e, s, h)).sort((a, b) => b.d - a.d)[0];
          if (o) { TG._hurt(s, o, dmg * 0.8, 2); s.events.push({ k: "cmpShot", x1: h.x, y1: h.y, x2: o.x, y2: o.y, _cmp: 1 }); }
        }
        if (h.id === "mage") {
          if (has(h.lv, 5) && tgt) { tgt.slowF = Math.max(tgt.slowF, 0.3); tgt.slowT = Math.max(tgt.slowT, 1.5); }
          if (has(h.lv, 20)) for (const o of s.enemies.slice()) if (o !== tgt && H(o.x - ev.x, o.y - ev.y) <= 26) TG._hurt(s, o, dmg * 0.5, 2);
        }
        if ((h.id === "dragon" || h.id === "knight") && has(h.lv, 20)) for (const o of s.enemies.slice()) if (o !== tgt && (st.fly || !isFly(o)) && H(o.x - ev.x, o.y - ev.y) <= 26) TG._hurt(s, o, dmg * 0.5, 2);
        if (h.id === "sylph" && has(h.lv, 5) && tgt) { tgt.slowF = Math.max(tgt.slowF, 0.15); tgt.slowT = Math.max(tgt.slowT, 1); }
      }
      // 龍息火焰、碎冰計時
      if (s.cmpFires && s.cmpFires.length) for (const f of s.cmpFires.slice()) {
        f.t -= dt;
        for (const e of s.enemies.slice()) if ((f.fly || !isFly(e)) && COMP.segDist(e.x, e.y, f.x1, f.y1, f.x2, f.y2) <= f.w) TG._hurt(s, e, f.dps * dt, true);
        if (f.t <= 0) s.cmpFires.splice(s.cmpFires.indexOf(f), 1);
      }
      for (const e of s.enemies) if (e.cmpIceT > 0) e.cmpIceT -= dt;
    },
    damageTaken(d, e) { return e.cmpIceT > 0 && e.frozenT > 0 ? d * 1.3 : d; },
    botOpts(opts, st, cleared) {
      const base = opts.heroes || [{ id: "knight", lv: opts.heroLv || 1 }], main = base[0].id;
      const id = COMP.botPick(cleared, main); if (!id) return;
      opts.heroes = base.concat([{ id, lv: COMP.botLv(id, cleared, main) }]);
    },
    // 機器人：怪多、能量夠就放（v3 不答題，yes 用不到）
    botAct(s) {
      s.heroes.forEach((h, idx) => {
        if (idx === 0 || !COMP.canUlt(s, idx)) return;
        if (COMP.wantUlt(s, h) && !COMP.botSaveForUp(s, idx)) COMP.ult(s, idx);
      });
    }
  });

  // ───── 12-08 同伴 25／30 級招式（第二大陸起才練得到；效果都在這個外掛，原本 1～20 級的招式不動）
  const lv25 = h => (h.lv | 0) >= 25, lv30 = h => (h.lv | 0) >= 30;
  const comps = s => s.heroes.filter((h, i) => i > 0 && COMP.ids.includes(h.id));
  TG.registerMod({
    name: "companionsC2",
    towerStats(st, tw, s) {   // 騎士 25：盾牆期間全塔攻速 +8%
      if (s.heroes && comps(s).some(h => h.id === "knight" && lv25(h) && h.wallT > 0)) st.cd /= 1.08;
      return st;
    },
    beforeUpdate(s) { for (const h of comps(s)) { h._c2Hp = h.hp; h._c2Dead = h.dead; } },
    afterUpdate(s, dt) {
      for (const h of comps(s)) {
        if (h.id === "knight" && lv30(h)) {   // 騎士 30：盾牆結束時再張開 2 秒小盾牆（每次盾牆一次）
          if (h._c2W > 0 && !(h.wallT > 0)) { if (!h._c2Mini) { h.wallT = 2; h._c2Mini = true; s.events.push({ k: "cmpWall", x: h.x, y: h.y, r: 40, t: 2, p: 1 }); } else h._c2Mini = false; }
          h._c2W = h.wallT;
        }
        if (h.id === "dragon" && lv25(h) && h._c2Dead <= 0 && h.dead <= 0 && h.hp < h._c2Hp) h.hp += (h._c2Hp - h.hp) * 0.2;   // 龍騎士 25：受傷 −20%
      }
      for (const ev of s.events) {
        if (ev._c2c) continue;
        const h = ev.idx > 0 ? s.heroes[ev.idx] : null;
        if (ev.k === "slash" && h && COMP.ids.includes(h.id)) {
          ev._c2c = 1;
          const st = h.st || TG.heroDef(h).stats(h.lv), dmg = st.dmg * Math.sqrt(s.hpMul || 1), tgt = s.enemies.find(e => H(e.x - ev.x, e.y - ev.y) < 2);
          if (h.id === "elf" && lv25(h) && tgt) { const b = s.enemies.filter(o => o !== tgt && o.r === tgt.r && o.d < tgt.d && tgt.d - o.d <= 40).sort((a, c) => c.d - a.d)[0]; if (b) TG._hurt(s, b, dmg * 0.5, 2); }
          if (h.id === "mage" && lv25(h) && (h.lv | 0) >= 20) for (const o of s.enemies.slice()) { const d = H(o.x - ev.x, o.y - ev.y); if (o !== tgt && d > 26 && d <= 30) TG._hurt(s, o, dmg * 0.5, 2); }   // 寒氣冰爆範圍 26→30
          if (h.id === "dragon" && lv30(h) && tgt && tgt.cmpBurnT > 0) TG._hurt(s, tgt, dmg * 0.1, 2);
        }
      }
      // 事件型招式：箭雨多一輪、冰晶護城、雙生樹靈、龍息火焰 6 秒
      for (const ev of s.events) {
        if (ev._c2u) continue;
        if (ev.k === "cmpRain") { ev._c2u = 1; const h = comps(s).find(x => x.id === "elf"); if (h && lv30(h)) (s.cmpRain2 || (s.cmpRain2 = [])).push({ t: 1, routes: ev.routes, dmg: TG.heroDef(h).stats(h.lv).dmg * 1.8 * 0.5 * (ev.p || 1) * TG.powMul(s) }); }
        if (ev.k === "cmpFreeze") { ev._c2u = 1; const h = comps(s).find(x => x.id === "mage"); if (h && lv30(h)) for (const e of s.enemies) if (!isFly(e) && e.d >= s.map.routes[e.r].len - 60) { e.slowF = Math.max(e.slowF || 0, 0.3 * (isBoss(e) ? 0.3 : 1)); e.slowT = Math.max(e.slowT || 0, 3); } }
        if (ev.k === "cmpSpirit") {
          ev._c2u = 1; const h = comps(s).find(x => x.id === "sylph");
          if (h && lv30(h) && TG.Hero) { const idx = s.heroes.indexOf(h), mine = s.allies.filter(a => a.kind === TG.Hero.SPIRIT && a.owner === idx), a = mine[mine.length - 1];
            if (a && !a._c2Twin) { a.t *= 0.7; a.t0 = a.t; a._c2Twin = 1; const b = TG.Hero.spawnSpirit(s, { r: a.r, d: Math.max(0, a.d - 26), t: a.t, cap: a.cap, owner: idx }); if (b) b._c2Twin = 1; } }
        }
      }
      if (s.cmpRain2 && s.cmpRain2.length) for (const r of s.cmpRain2.slice()) { r.t -= dt; if (r.t > 0) continue; s.cmpRain2.splice(s.cmpRain2.indexOf(r), 1); for (const e of s.enemies.slice()) if (r.routes.includes(e.r)) TG._hurt(s, e, r.dmg * (isBoss(e) ? 0.6 : 1), true); s.events.push({ k: "cmpRain", routes: r.routes, p: 0.5, _c2u: 1 }); }
      const dr = comps(s).find(x => x.id === "dragon" && lv30(x));
      if (dr && s.cmpFires) for (const f of s.cmpFires) { if (!f._c2) { f._c2 = 1; f.t += 2; } for (const e of s.enemies) if ((f.fly || !isFly(e)) && COMP.segDist(e.x, e.y, f.x1, f.y1, f.x2, f.y2) <= f.w) e.cmpBurnT = 0.3; }
      for (const e of s.enemies) if (e.cmpBurnT > 0) e.cmpBurnT -= dt;
      // 精靈 25：同伴的樹靈倒下（時間到或被打壞）→ 旁邊的英雄回 15% 血
      const sy = comps(s).find(x => x.id === "sylph" && lv25(x));
      if (sy && TG.Hero) {
        const idx = s.heroes.indexOf(sy), now = s.allies.filter(a => a.kind === TG.Hero.SPIRIT && a.owner === idx && !(a.hp !== undefined && a.hp <= 0));
        for (const a of (s._c2Sp || [])) if (now.indexOf(a) < 0) for (const h of s.heroes) if (h.dead <= 0 && H(h.x - a.x, h.y - a.y) <= 60) h.hp = Math.min(h.maxHp || h.hp, h.hp + (h.maxHp || 0) * 0.15);
        s._c2Sp = now;
      }
    }
  });

  if (typeof module !== "undefined" && module.exports) module.exports = COMP;
})(typeof window !== "undefined" ? window : globalThis);
