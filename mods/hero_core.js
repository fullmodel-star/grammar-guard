// 外掛：hero_core（引擎端，node 可載入）— 四位主角共用核心：怒氣、詠唱、絕招施放、技能樹／技能點、經驗、封頂、戰力公式、存檔、機器人、樹靈
// 合約：mods/CONTRACT_hero.md（每位主角要提供什麼、哪一組可以改哪些檔）。騎士原有名稱（TG.knight*）由 mods/knight.js 接到這裡，行為與數值不變。
// 載入順序：companions 之後、knight 之前（各主角檔 knight → hero_elf → hero_mage → hero_sylph，都要在 gear 之前：技能樹的加法先算，gear 的倍率後算）。
//
// 名詞：主角＝隊伍第 1 位（s.heroes[0]）；kit＝一位主角的登錄資料（TG.Hero.register）；主角狀態＝s.hk（怒氣、技能樹、絕招…；騎士局面另有同一個物件 s.kn）。
// 開關：只有開局參數 opts.kit = { hero?, tree, ult, chant, tiers?, cleared? }（騎士也認舊名 opts.knight）存在時，這一局才用怒氣制；沒給＝舊流程（冷卻制大招）。
// 紅線（老闆裁示，四位都一樣）：任何絕招都不打 Be 小怪（不傷、不暈、不減速、不推）、不會把字盾拿掉；怒氣只由答題、本職、灌注、營地卡增加。
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  const H = Math.hypot;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const Hero = TG.Hero = TG.Hero || {};
  Hero.IDS = ["knight", "elf", "mage", "sylph"];   // 固定順序（選角卡、夥伴格子都照這個順序）
  const KITS = Hero.kits = {};
  Hero.kit = id => KITS[id] || null;
  // 選角卡、隊伍頁用的文字：{ id, name, line 一句話, fit 適合誰, theme 主題文法, stageNames 五階稱號, badgeTitle }（新主角寫在資料檔，騎士寫在 knight.js 的登錄）
  Hero.info = id => {
    const k = KITS[id]; if (!k) return null;
    const pick = key => k.spec[key] || (k.data || {})[key];
    return Object.assign({ id, name: (TG.MAIN_HEROES[id] || {}).name, stageNames: pick("stageNames") || [], badgeTitle: pick("badgeTitle") || "" }, pick("intro") || {});
  };

  // ═════════ 共用資料（四位一樣）：等級曲線、經驗、答題怒氣、詠唱、徽章組、封頂、加難參數 — 權威＝_data/knight_tree.json
  const common = () => TG.DATA_KNIGHT || null;
  const RAGE_DEF = { max: 100, minCastInterval: 30, keepAfterCastMax: 40 }, CHANT_DEF = { time: 12, okMul: 1.5, wrongMul: 1 };
  function buildCfg(id, data) {
    const C = common() || {}, tr = (data && data.tree) || {};
    const cfg = {
      VER: 1,
      ON: !!(common() && data),                   // 資料檔是 null（--empty 基準）時整位主角不啟用怒氣制
      BOT: true,                                  // 模擬機器人帶這位主角的 v3 配置
      RAGE: C.rage || RAGE_DEF,
      RAGE_MAX: (C.rage && C.rage.max) || 100,
      CHANT: C.chant || CHANT_DEF,
      EVO_LV: (C.level && C.level.evoLv) || TG.KNIGHT_EVO_LV,
      LEVEL: C.level || null,                     // xpNeed／xpCum／botLvByCleared
      XP: C.xp || null,
      POINTS_PER_LV: (C.level && C.level.pointsPerLevel) || 2,
      UNLOCK_LV: tr.tierLv || [3, 5, 7, 10, 15, 20],
      PATHS: tr.paths || [],
      RULES: tr.rules || {},
      TREE: tr.nodes || [],
      ULTS: (data && data.ults) || {},
      BADGES: C.badges || null,                   // tiers／phase1／groups（徽章組 A～F）
      CAPS: C.caps || {},
      TEAM_POWER: C.teamPower || null
    };
    cfg.CHANT_MODES = ["ask", "auto", "off"];
    cfg.GOLD_ON = !!(cfg.BADGES && cfg.BADGES.phase1 && cfg.BADGES.phase1.goldEnabled);   // 第 1 期金牌關閉 → fxGold 不會生效
    return cfg;
  }
  // 「詠唱」路線四位完全一樣（數字相同）：新主角的資料檔不重寫，從騎士的詠唱路線複製；只有 10 級那格（c4「強化本路線絕招」）用自己的 data.chantPath.c4 蓋掉。
  function composeData(spec) {
    const raw = spec.data;
    if (!raw || !spec.shareChant) return raw;
    const C = common(); if (!C || !C.tree) return raw;
    const own = ((raw.tree || {}).nodes || []).filter(n => n.path !== "chant");
    const chant = C.tree.nodes.filter(n => n.path === "chant").map(n => {
      const o = JSON.parse(JSON.stringify(n)), rep = (raw.chantPath || {})[n.id];
      o.desc = String(o.desc || "").replace(/騎士/g, "主角");
      if (rep) for (const k of ["name", "desc", "fx", "fxAlt", "fxGold"]) { if (rep[k] !== undefined) o[k] = rep[k]; else if (k === "fx" || k === "fxAlt" || k === "fxGold") delete o[k]; }
      return o;
    });
    return Object.assign({}, raw, { tree: Object.assign({}, raw.tree, { nodes: own.concat(chant) }) });
  }

  // ═════════ 登錄一位主角（spec 欄位見 mods/CONTRACT_hero.md §2）
  // 進階絕招共用怒氣、詠唱、徽章、控場上限及原有存檔欄位。
  const advanced = {
    knight:[
      ["sunfall","日輪震地","近身震暈","對身邊 85 內最多 8 隻地面怪造成 3 倍傷害並暈眩 1.4 秒。","Stand your ground.","守住陣地。",0],
      ["oath","誓約裁決","鎖定強敵","重擊生命最高的地面怪 9 倍，標記易傷 25% 持續 5 秒。","The strongest foe falls.","最高級前面用 the。",1]
    ],
    elf:[
      ["skyhunt","獵空星矢","優先對空","優先瞄準飛行怪，最多射擊 5 隻。對空 5 倍，對地 2 倍。","Fly above the trees.","above 表示在上方。",0],
      ["crosswind","逆風追獵","攔截前排","追擊最靠近終點的 4 隻怪，各造成 3 倍傷害並減速 55% 持續 4 秒。","Run against the wind.","against 表示逆著。",1]
    ],
    mage:[
      ["icebind","冰鎖結界","封住先鋒","對最靠近終點的 7 隻怪造成 5 倍傷害。凍結 2 秒，同時減速 50% 持續 5 秒、易傷 30% 持續 4 秒。","The air gets colder.","colder 是比較級。",0],
      ["nova","極夜星爆","聚怪爆破","以怪群最密集的敵人為中心，在 58 內最多打擊 7 隻。一般 3 倍，已減速或凍結則 5 倍。","Ice melts when it gets warm.","when 引導時間子句。",1]
    ],
    sylph:[
      ["briar","荊棘囚籠","地面牽制","荊棘纏住最靠近終點的 10 隻地面怪，造成 4 倍傷害並減速 65% 持續 5 秒。","Vines grow quickly.","副詞 quickly 修飾 grow。",0],
      ["bloom","月華綻放","集火破防","花印鎖定生命最高的 7 隻怪，造成 4.5 倍傷害，標記易傷 25% 持續 6 秒。","Let the flowers bloom.","let 後接受詞和原形動詞。",1]
    ]
  };
  Hero.advancedTargets=function(s,h,ult){


    const left=e=>s.map.routes[e.r||0].len-e.d;
    let list=s.enemies.filter(e=>advancedEligible(e,h,ult));
    list.sort((a,b)=>left(a)-left(b));
    if(ult==="oath"||ult==="bloom")list.sort((a,b)=>b.hp-a.hp);
    if(ult==="skyhunt")list.sort((a,b)=>Number(Hero.isFly(b))-Number(Hero.isFly(a)));
    if(ult==="nova"&&list.length){
      let best=[];
      for(const p of list){
        const group=list.filter(e=>(e.x-p.x)**2+(e.y-p.y)**2<=58*58);
        if(group.length>best.length)best=[p,...group.filter(e=>e!==p)];
        if(best.length>=7)break;
      }
      list=best;
    }
    const count={sunfall:8,oath:1,skyhunt:5,crosswind:4,icebind:7,nova:7,briar:10,bloom:7}[ult];
    return list.slice(0,count);
  };
  function castAdvanced(ctx) {
    const {s,h,ult,kit}=ctx;
    const meta=kit.cfg.ULTS[ult];
    const hit=Hero.advancedTargets(s,h,ult),points=hit.map(Hero.target);
    for(const e of hit){
      if(ult==="icebind"){if(!Hero.hurt(ctx,e,5,true)||e.hp<=0)continue;Hero.freeze(s,e,2);Hero.slow(s,e,.5,5);Hero.markVuln(s,e,.3,4);continue}
      const mul={sunfall:3,oath:9,skyhunt:Hero.isFly(e)?5:2,crosswind:3,nova:e.slowT>0||e.frozenT>0?5:3,briar:4,bloom:4.5}[ult];
      if(!Hero.hurt(ctx,e,mul,true)||e.hp<=0)continue;
      if(ult==="sunfall")e.frozenT=Math.max(e.frozenT||0,Hero.stunFor(ctx,e,1.4));
      if(ult==="oath"||ult==="bloom")Hero.markVuln(s,e,.25,ult==="oath"?5:6);
      if(ult==="crosswind"||ult==="briar")Hero.slow(s,e,ult==="briar" ? .65 : .55,ult==="briar"?5:4);
    }
    Hero.ultEvent(ctx,0,1,points,meta.line,{k:"advancedUlt",hero:kit.id});
  }
  function addAdvanced(kit){
    const {id,cfg,spec}=kit;
    // Keep generated source data immutable when extending a kit at runtime.
    cfg.ULTS = { ...cfg.ULTS };
    if (kit.data?.teamPower?.ultBase) {
      const teamPower = kit.data.teamPower;
      kit.data = { ...kit.data, teamPower: { ...teamPower, ultBase: { ...teamPower.ultBase } } };
    }
    (advanced[id]||[]).forEach(([key,name,short,desc,line,note,route],i)=>{
      const path=cfg.ULT_PATH[cfg.ULT_IDS[route]];
      cfg.ULTS[key]={name,short,desc,line,note,path,advanced:true,unlock:{lv:i?8:3}};
      if(!cfg.ULT_IDS.includes(key))cfg.ULT_IDS.push(key);
      cfg.ULT_PATH[key]=path;
      spec.ults[key]=castAdvanced;
      const power=kit.data?.teamPower?.ultBase;
      if(power)power[key]=power[cfg.ULT_IDS[route]]||34;
    });
  }
  Hero.register = function (spec) {
    const id = spec.id;
    const data = composeData(spec), cfg = spec.cfg || buildCfg(id, data);
    if (!spec.cfg) {
      cfg.ULT_IDS = Object.keys(cfg.ULTS).filter(k => isObj(cfg.ULTS[k]) && cfg.ULTS[k].name);
      cfg.ULT_PATH = {}; for (const u of cfg.ULT_IDS) cfg.ULT_PATH[u] = cfg.ULTS[u].path || null;
    }
    const NODE = {}; for (const n of cfg.TREE) NODE[n.id] = n;
    const od = (data && data.own) || {};
    const own = Object.assign({ perKey: "ownPer", capKey: "ownCap", accKey: "ownAcc", waveKey: "ownWave", why: "own",
      per: od.per === undefined ? 1 : od.per, cap: od.cap === undefined ? 15 : od.cap }, spec.own || {});
    const kit = KITS[id] = { id, spec, data, cfg, NODE, own, hooks: spec.hooks || {}, art: spec.art || null };
    if (spec.def) {
      TG.MAIN_HEROES[id] = spec.def;
      wrapUltFx(kit);
    }
    addAdvanced(kit);
    if (cfg.ON) registerKitMod(kit);
    return kit;
  };
  const defaultUlt = kit => kit.cfg.ULT_IDS[0];
  const kitOrKnight = id => KITS[id] || KITS.knight || null;
  const cfgOf = id => { const k = kitOrKnight(id); return k ? k.cfg : buildCfg("knight", null); };
  const anyCfg = () => cfgOf("knight");   // 共用設定（怒氣、詠唱、封頂…）四位一樣

  // ═════════ 主角是誰、主角狀態
  const mainId = s => (s && s.heroes && s.heroes[0] && (s.heroes[0].id || "knight")) || "knight";
  Hero.mainId = mainId;
  const stateDefault = () => ({ q: [], lastCast: -99, casts: 0, rageLog: { answer: 0, block: 0, infuse: 0, card: 0 }, infWave: -1, campWave: -1,
    wallT: 0, wallR: 60, wallSelf: 0.5, guardT: 0, hasteT: 0, critT: 0, critN: 0, chantVulnT: 0, chantVuln: 0, tierMinNext: 0, chantAdd: 0, tiers: {}, chant: "ask" });
  function newState(kit) {
    const d = stateDefault(), own = kit.own;
    if (own.why !== "block") d.rageLog = { answer: 0, own: 0, infuse: 0, card: 0 };
    d[own.accKey] = 0; d[own.waveKey] = 0;
    return Object.assign(d, kit.spec.stateDef ? kit.spec.stateDef() : {});
  }
  // 主角狀態（s.kn 優先：測試／畫面可能只給 { ult, tree }）；缺欄位補齊；tree／ult 換掉時重算 mods
  function State(s) {
    if (!s) return null;
    const kn = s.kn || s.hk; if (!kn || typeof kn !== "object") return null;
    const kit = KITS[kn.hero || "knight"]; if (!kit) return null;
    if (!kn._v) { const d = newState(kit); for (const k in d) if (kn[k] === undefined || kn[k] === null) kn[k] = d[k]; kn.hero = kit.id; kn._v = 1; }
    if (!kit.cfg.ULT_IDS.includes(kn.ult)) kn.ult = defaultUlt(kit);
    if (!kn.tree || typeof kn.tree !== "object") kn.tree = {};
    if (!kn.mods || kn._mt !== kn.tree || kn._mu !== kn.ult) { kn.mods = Hero.mods(kit.id, kn.tree, kn.ult, kn.tiers); kn._mt = kn.tree; kn._mu = kn.ult; }
    return kn;
  }
  Hero.state = State;
  Hero.rageOn = s => !!State(s);
  // 這一局、有主角狀態的那位英雄（隊伍第 1 位，而且 id 對得上）
  const mainOf = (s, kn) => { const h = s && s.heroes && s.heroes[0]; return h && (!kn || (h.id || "knight") === kn.hero) ? h : null; };
  Hero.main = s => mainOf(s, State(s));
  const isMain = (s, h) => !!(s && s.heroes && s.heroes[0] === h);

  // 引擎：這位英雄這一局用不用怒氣、上限多少。主角（第 1 位、有登錄 kit）看主角狀態；其他人（夥伴）看自己的 def.rageMax（目前都沒有＝冷卻制）
  TG.heroRageMax = (s, idx) => {
    const i = idx || 0, h = s && s.heroes && s.heroes[i]; if (!h) return 0;
    const kit = i === 0 ? KITS[h.id || "knight"] : null;
    if (kit) { const kn = State(s); return kn && kn.hero === kit.id ? kit.cfg.RAGE_MAX : 0; }
    return TG.heroDef(h).rageMax || 0;
  };

  // ═════════ 技能樹（合約 §3；格式四位相同）
  const nodeOf = id => (kitOrKnight(id) || { NODE: {} }).NODE;
  const treeIds = (hid, tree) => { const N = nodeOf(hid); return (Array.isArray(tree) ? tree : Object.keys(tree || {}).filter(id => tree[id])).filter(id => N[id]); };
  const TIER_N = { bronze: 1, silver: 2, gold: 3 };
  const tierNum = t => typeof t === "string" ? (TIER_N[t] || 1) : (t | 0) || 1;
  // 總技能點：2 ×（lv − 1）＝Lv20 共 38 點（技能點不存檔，用算的；四位一樣）
  Hero.points = lv => anyCfg().POINTS_PER_LV * Math.max(0, Math.min(TG.HERO_MAX || 20, lv | 0) - 1);
  Hero.spent = (hid, tree) => { const N = nodeOf(hid); return treeIds(hid, tree).reduce((a, id) => a + (N[id].cost || 0), 0); };
  Hero.pointsLeft = (hid, tree, lv) => Hero.points(lv) - Hero.spent(hid, tree);
  // 徽章組（A～F）裡達到 tier 的文法點數（qkinds 有就用它）
  const groupCount = (tiers, gid, tier) => {
    if (TG.badgeSetCount) return TG.badgeSetCount(tiers || {}, gid, tier);
    const B = anyCfg().BADGES, g = B && (B.groups || []).find(x => x.id === gid), need = tierNum(tier);
    return g ? g.members.filter(gp => ((tiers || {})[gp] || 0) >= need).length : 0;
  };
  Hero.groupCount = groupCount;
  const badgeOk = (n, tiers) => !n.badge || groupCount(tiers, n.badge.group, n.badge.tier) >= (n.badge.n || 1);
  // 合法的 tree：依 tier 由低到高收（同層主線先、徽章節點後）；等級不夠／前置沒學／徽章不夠／點數不夠／終極超過上限 → 退掉
  Hero.valid = function (hid, tree, lv, tiers) {
    const NODE = nodeOf(hid), RULES = cfgOf(hid).RULES;
    const ids = treeIds(hid, tree).map((id, i) => ({ id, i, n: NODE[id] }));
    ids.sort((a, b) => a.n.tier - b.n.tier || (a.n.badge ? 1 : 0) - (b.n.badge ? 1 : 0) || a.i - b.i);
    const out = {}, capLim = (RULES.capstoneLimit === undefined ? 1 : RULES.capstoneLimit), cap2Lim = (RULES.capstone2Limit === undefined ? 1 : RULES.capstone2Limit);
    let left = Hero.points(lv), caps = 0, caps2 = 0;
    for (const { id, n } of ids) {
      if (out[id] || (lv | 0) < n.lv || (n.need && !out[n.need]) || !badgeOk(n, tiers) || n.cost > left || (n.capstone && caps >= capLim) || (n.capstone2 && caps2 >= cap2Lim)) continue;
      out[id] = 1; left -= n.cost; if (n.capstone) caps++; if (n.capstone2) caps2++;
    }
    return out;
  };
  // validFn：騎士傳 TG.knightValid（畫面／測試可能替換它）
  Hero.canLearn = (hid, tree, id, lv, tiers, validFn) => {
    if (!nodeOf(hid)[id] || (tree && tree[id])) return false;
    const valid = validFn || ((t, l, ti) => Hero.valid(hid, t, l, ti));
    const t = Object.assign({}, valid(tree, lv, tiers)); t[id] = 1;
    const v = valid(t, lv, tiers);
    return Object.keys(t).every(k => v[k]);   // 學得起來，而且不會把已學的擠掉
  };
  Hero.learn = (hid, tree, id, lv, tiers) => { if (!Hero.canLearn(hid, tree, id, lv, tiers)) return false; tree[id] = 1; return true; };
  Hero.reset = (hid, tree) => { const n = Hero.spent(hid, tree); for (const k of Object.keys(tree || {})) delete tree[k]; return n; };   // 重置免費
  // 第一次開技能樹（3 級）自動點三條路線第一格（tree.rules.autoFirstTime）；回傳有沒有點
  Hero.autoFirst = function (hid, tree, lv, tiers) {
    const cfg = cfgOf(hid);
    if (!tree || treeIds(hid, tree).length || (lv | 0) < (cfg.UNLOCK_LV[0] || 3)) return false;
    let any = false; for (const id of cfg.RULES.autoFirstTime || []) if (Hero.learn(hid, tree, id, lv, tiers)) any = true;
    return any;
  };
  const pathOrder = hid => { const k = kitOrKnight(hid); return k ? (k.spec.refOrder || k.cfg.PATHS.map(p => p.id)) : []; };
  // 參考配置／機器人用：照路線順序點主線（不含徽章節點）
  Hero.refTree = function (hid, lv, order) {
    order = order || pathOrder(hid);
    const cfg = cfgOf(hid), TREE = cfg.TREE;
    const tree = {}, capLim = (cfg.RULES.capstoneLimit === undefined ? 1 : cfg.RULES.capstoneLimit), cap2Lim = (cfg.RULES.capstone2Limit === undefined ? 1 : cfg.RULES.capstone2Limit);
    let left = Hero.points(lv), caps = 0, caps2 = 0;
    for (const p of order) for (const n of TREE.filter(x => x.path === p && !x.badge).sort((a, b) => a.tier - b.tier)) {
      if ((lv | 0) < n.lv || n.cost > left || (n.need && !tree[n.need]) || (n.capstone && caps >= capLim) || (n.capstone2 && caps2 >= cap2Lim)) continue;
      tree[n.id] = 1; left -= n.cost; if (n.capstone) caps++; if (n.capstone2) caps2++;
    }
    return tree;
  };

  // ═════════ 絕招解鎖（ults[id].unlock）
  const condOk = (c, lv, tiers, cleared) => {
    if (!c) return true;
    if (c.lv !== undefined && (lv | 0) < c.lv) return false;
    if (c.stageCleared !== undefined && (cleared === undefined || cleared === null || cleared < c.stageCleared)) return false;
    if (c.badgeGroupAny && c.badgeGroupAny.reduce((a, g) => a + groupCount(tiers, g, c.tier), 0) < (c.n || 1)) return false;
    if (c.badgeAll && !c.badgeAll.every(gp => ((tiers || {})[gp] || 0) >= tierNum(c.tier))) return false;
    return true;
  };
  //   keep（選填）＝存檔裡「永久保留的絕招」{ 絕招id: 1 }：改解鎖條件前已經拿到的不收回（目前只有舊制騎士的 Be 之怒）
  Hero.ultOk = function (hid, ultId, lv, tiers, cleared, keep) {
    const cfg = cfgOf(hid), u = cfg.ULTS[ultId]; if (!u || !cfg.ULT_IDS.includes(ultId)) return false;
    if (keep && keep[ultId]) return true;
    const un = u.unlock || {};
    if (un.lv !== undefined && (lv | 0) < un.lv) return false;
    return un.any ? un.any.some(c => condOk(c, lv, tiers, cleared)) : true;
  };
  Hero.ultsUnlocked = (hid, lv, tiers, cleared) => cfgOf(hid).ULT_IDS.filter(u => Hero.ultOk(hid, u, lv, tiers, cleared));

  // ═════════ 節點效果彙整 → 主角狀態的 mods
  // 合併規則：*Add、加法池（hpMul dmgAdd bossDmgAdd block regenAdd keepAfterCast）相加；乘數（cdMul regenMul answerMul mul radiusMul countsAsMul）相乘；
  //   受傷倍率（selfDamageTaken damageTaken）取小；其餘數值取大；布林取或；物件逐層合併。
  const SUM = new Set(["hpMul", "dmgAdd", "bossDmgAdd", "block", "regenAdd", "keepAfterCast"]);
  const MUL = new Set(["cdMul", "regenMul", "answerMul", "mul", "radiusMul", "countsAsMul"]);
  const MIN = new Set(["selfDamageTaken", "damageTaken"]);
  function mergeFx(dst, src) {
    for (const k of Object.keys(src || {})) {
      const v = src[k];
      if (v && typeof v === "object" && !Array.isArray(v)) dst[k] = mergeFx(dst[k] && typeof dst[k] === "object" ? dst[k] : {}, v);
      else if (typeof v === "number") {
        const d = dst[k];
        dst[k] = typeof d !== "number" ? v : (SUM.has(k) || /Add$/.test(k)) ? d + v : MUL.has(k) ? d * v : MIN.has(k) ? Math.min(d, v) : Math.max(d, v);
      } else if (typeof v === "boolean") dst[k] = !!dst[k] || v;
      else dst[k] = v;
    }
    return dst;
  }
  Hero.mergeFx = mergeFx;
  const keepMax = () => { const c = anyCfg(); return Math.min(c.RAGE.keepAfterCastMax || 40, c.CAPS.keepAfterCastMax || 40); };
  const statDefault = () => ({ hpMul: 0, dmgAdd: 0, bossDmgAdd: 0, cdMul: 1, block: 0, regenAdd: 0, regenMul: 1, pierce: 0, fly: false });
  Hero.mods = function (hid, tree, ult, tiers) {
    const kit = kitOrKnight(hid), cfg = kit.cfg, NODE = kit.NODE, own = kit.own, C = cfg.CHANT, R = cfg.RAGE;
    // 本職怒氣：騎士沿用 rage.block（perSec／capPerWave）與節點鍵 blockPerSec／blockCap；新主角用資料檔 own 與節點鍵 ownPer／ownCap
    const od = own.why === "block" ? (R.block || { perSec: 1, capPerWave: 15 }) : { perSec: own.per, capPerWave: own.cap };
    const rage = { answerMul: 1 }; rage[own.perKey] = od.perSec; rage[own.capKey] = od.capPerWave; rage.keepAfterCast = 0;
    const U = {}; for (const u of cfg.ULT_IDS) U[u] = {}; U.any = {};
    const M = {
      stat: kit.spec.statDefaults ? kit.spec.statDefaults() : statDefault(),
      rage,
      chant: { time: C.time, okMul: C.okMul, wrongMul: C.wrongMul, perfectRefund: 0, perfectTier: 0 },
      ult: U, rule: {}, nodes: []
    };
    const ultKeyOf = u => u ? cfg.ULT_IDS.find(k => u[k]) || null : null;
    const goldN = (cfg.BADGES && cfg.BADGES.groupRules && cfg.BADGES.groupRules.goldNode && cfg.BADGES.groupRules.goldNode.n) || 2;
    for (const id of treeIds(kit.id, tree)) {
      const n = NODE[id]; let fx = n.fx || {};
      if (cfg.GOLD_ON && n.badge && n.fxGold && groupCount(tiers, n.badge.group, "gold") >= goldN) fx = n.fxGold;
      else if (n.fxAlt && fx.ult && ultKeyOf(fx.ult) && ultKeyOf(fx.ult) !== ult) fx = n.fxAlt;   // 沒裝這招 → 替代效果（點數不浪費）
      for (const op of ["stat", "rage", "chant", "rule"]) if (fx[op]) mergeFx(M[op], fx[op]);
      if (fx.ult) for (const k of Object.keys(fx.ult)) M.ult[k] = mergeFx(M.ult[k] || {}, fx.ult[k]);
      M.nodes.push(id);
    }
    M.rage.keepAfterCast = Math.min(keepMax(), M.rage.keepAfterCast);
    if (kit.spec.modsPost) kit.spec.modsPost(M, ult);
    return M;
  };

  // ═════════ 怒氣（合約 §4；答題部分四位一樣，只有本職不同）
  const RAGE_WHY = { answer: 1, infuse: 1, card: 1 };   // card＝營地增益卡（答營地題換來的）；其他來源（除了自己的本職）一律拒絕（紅線）
  Hero.addRage = function (s, n, why) {
    const kn = State(s), h = mainOf(s, kn);
    if (!kn || !h || !(n > 0)) return 0;
    const kit = KITS[kn.hero]; if (!RAGE_WHY[why] && why !== kit.own.why) return 0;
    const v0 = h.rage || 0; h.rage = Math.min(kit.cfg.RAGE_MAX, v0 + n);
    const d = h.rage - v0; kn.rageLog[why] = (kn.rageLog[why] || 0) + d;
    if (d && why !== kit.own.why) s.events.push(Object.assign({ k: kit.spec.evRage || "heroRage", d, why, v: h.rage }, kit.spec.evRage ? null : { hero: kit.id }));
    return d;
  };
  // 本職怒氣：units＝這次的量（秒數、擊倒數…）；乘上每單位怒氣、取整數、受每波上限。各主角在自己的掛勾裡呼叫。回傳實際加了多少
  Hero.ownRage = function (s, units) {
    const kn = State(s); if (!kn || !mainOf(s, kn) || !(units > 0)) return 0;
    const o = KITS[kn.hero].own, M = kn.mods.rage;
    kn[o.accKey] += units * M[o.perKey] * cardMul(s);   // 熱血頭帶：本職怒氣漲得快，但每波上限不變
    const whole = Math.floor(kn[o.accKey] + 1e-6);
    if (whole <= 0) return 0;
    kn[o.accKey] -= whole;
    const add = Math.min(whole, Math.max(0, M[o.capKey] - kn[o.waveKey]));
    if (add <= 0) return 0;
    kn[o.waveKey] += add; return Hero.addRage(s, add, o.why);
  };
  const cardMul = s => (s && TG.cardRageMul ? TG.cardRageMul(s) || 1 : 1);   // 營地卡「熱血頭帶」：本波怒氣 ×1.5（進化 ×1.7）
  // 這題該給多少怒氣（純函式；答錯、詠唱題、舊答題大招題＝0）
  Hero.rageFor = function (s, ok, info) {
    if (!ok) return 0;
    info = info || {};
    const src = info.src, kind = info.kind || (info.word ? "word" : "mcq");
    if (src === "chant" || src === "ult") return 0;
    const R = anyCfg().RAGE, G = R.gain || {}, F = R.feverGain || {}, fev = TG.feverOn(s);
    let v;
    if (kind === "word" || info.word) v = fev ? F.wordBullet : G.wordBullet;
    else if (info.try === 2 || info.retry || (s && s.retryNext)) v = fev ? F.choiceRetry : G.choiceRetry;
    else if (src === "camp" || src === "campReroll" || src === "prep" || info.prep) v = fev ? F.other : G.camp;
    else if (kind === "spell" || kind === "fix" || kind === "order") v = fev ? F.other : G[kind];
    else if (src === "be") v = fev ? F.other : G.be;
    else v = fev ? F.choiceFirst : G.choiceFirst;
    const kn = State(s), mul = kn ? kn.mods.rage.answerMul : 1;
    return Math.round((v || 0) * mul * cardMul(s));
  };
  // 灌注：花能量換怒氣，每波 1 次（rage.infuse；費用走 TG.energyCost("infuse")）
  Hero.canInfuse = s => { const kn = State(s), h = mainOf(s, kn); return !!(kn && h && kn.infWave !== s.wave && (h.rage || 0) < KITS[kn.hero].cfg.RAGE_MAX && TG.canSpend(s, TG.energyCost("infuse", s))); };
  Hero.infuse = function (s) {
    if (!Hero.canInfuse(s) || !TG.spendEnergy(s, TG.energyCost("infuse", s), "infuse")) return false;
    const kn = State(s), R = KITS[kn.hero].cfg.RAGE;
    kn.infWave = s.wave; Hero.addRage(s, (R.infuse && R.infuse.rage) || 20, "infuse"); return true;
  };

  // ═════════ 施放：間隔、詠唱、演出等級（合約 §5）
  const castGapBase = () => { const c = anyCfg(); return Math.max(c.RAGE.minCastInterval || 30, c.CAPS.minCastInterval || 0); };
  // 本局實際間隔：外掛 fold 掛勾 knightCastGap(間隔, s, idx) 可改（gear「大招專注」：詠唱答對後下一次 −5 秒；名稱沿用舊的，四位主角都走這裡）
  Hero.castGap = s => Math.max(0, +TG.fold("knightCastGap", castGapBase(), s, 0) || 0);
  const ultCap = () => anyCfg().CAPS.ultScaleMax || 2.5;
  Hero.castWait = s => { const kn = State(s); return kn && typeof kn.lastCast === "number" ? Math.max(0, Hero.castGap(s) - ((s.time || 0) - kn.lastCast)) : 0; };
  function advancedEligible(e,h,ult){
    if(!(e.hp>0)||Hero.isBeMinion(e))return false;
    if((ult==="sunfall"||ult==="oath"||ult==="briar")&&Hero.isFly(e))return false;
    return ult!=="sunfall" || Math.hypot(e.x-h.x,e.y-h.y)<=85;
  }
  // 每幀檢查按鈕時只找第一個有效目標；實際出招才算範圍與排序。
  Hero.waitingTarget = function(s){
    const kn=s&&(s.kn||s.hk),h=s?.heroes?.[0];
    if(!h||!KITS[kn?.hero]?.cfg.ULTS[kn.ult]?.advanced)return false;
    return !s.enemies.some(e=>advancedEligible(e,h,kn.ult));
  };
  Hero.ready = function (s) {
    const kn = State(s), h = mainOf(s, kn);
    return !!(kn && h && h.dead <= 0 && (h.rage || 0) >= KITS[kn.hero].cfg.RAGE_MAX && Hero.castWait(s) <= 0 && !Hero.waitingTarget(s));
  };
  // 引擎的 heroUltReady／heroCast／heroUlt 都經過 TG.heroUltReady → 有主角狀態就改問 Hero.ready（30 秒間隔在這裡擋）
  const baseReady = TG.heroUltReady;
  TG.heroUltReady = function (s, idx) {
    const i = idx || 0, h = s && s.heroes && s.heroes[i];
    if (i === 0 && h && KITS[h.id || "knight"]) return (s.kn || s.hk) ? Hero.ready(s) : (h.dead <= 0 && h.ultCd <= 0);   // 有沒有怒氣只看主角狀態，不看全域 rageMax
    return baseReady(s, idx);
  };
  const isBoss = e => !!(TG.ENEMIES[e.type] && TG.ENEMIES[e.type].boss);
  const isFly = e => !!(TG.ENEMIES[e.type] && TG.ENEMIES[e.type].fly);
  const isBeMinion = e => !!e.callId || e.type === "beMinion";   // 紅線：絕招一律不碰
  Hero.isBoss = isBoss; Hero.isFly = isFly; Hero.isBeMinion = isBeMinion;
  const pathGold = kn => {
    const cfg = KITS[kn.hero].cfg;
    if (!cfg.GOLD_ON || !cfg.BADGES) return false;
    const p = cfg.ULT_PATH[kn.ult], paths = cfg.PATHS;
    // 騎士：徽章組自帶 path；新主角：資料檔 tree.paths[i].groups
    const groupsOf = kn.hero === "knight" ? (cfg.BADGES.groups || []).filter(g => g.path === p).map(g => g.id) : ((paths.find(x => x.id === p) || {}).groups || []);
    return groupsOf.some(g => groupCount(kn.tiers, g, "gold") >= 1);
  };
  // 演出等級：1 直接放；2 詠唱答對；3 詠唱答對且（狂熱中 或 魔王在場 或 對應路線徽章組有金牌）。只影響演出、不影響傷害。
  //   狂熱還沒開（TG.FEVER.on=false）時用「連對 ≥ FEVER.need」代替狂熱（DESIGN：連對越多等級越高）。
  Hero.tier = function (s, chantOk, o) {
    o = o || {}; const kn = State(s);
    let t = chantOk ? 2 : 1;
    if (chantOk && s) {
      const fever = TG.feverOn(s) || (!TG.FEVER.on && (s.comboFresh || 0) >= TG.FEVER.need);
      if (kn?.awake || fever || (s.enemies || []).some(isBoss) || (kn && pathGold(kn))) t = 3;
    }
    if (kn && kn.tierMinNext) t = Math.max(t, kn.tierMinNext);
    if (o.perfect && kn && kn.mods.chant.perfectTier) t = Math.max(t, kn.mods.chant.perfectTier);
    return Math.max(1, Math.min(3, t));
  };
  // 詠唱計畫（畫面問）：can＝題量預算還夠（不夠只能直接放）、time＝倒數秒、questions＝1 或 2（連珠詠唱）
  Hero.chantPlan = function (s) {
    const C = anyCfg().CHANT, kn = State(s), M = kn ? kn.mods.chant : C;
    return { can: TG.qCanAsk(s, "fill", "chant"), time: M.time, questions: M.extraQ ? 2 : 1, okMul: M.okMul, wrongMul: M.wrongMul, kinds: C.kinds || ["fill"] };
  };
  // 詠唱結果 → 倍率與演出：oks＝[第 1 題對錯, 第 2 題對錯?]；null／[]＝直接放
  //   chantAdd：營地卡「詠唱加成」（引擎卡片設；答對倍率 +add，封頂 2.0）
  Hero.chantResult = function (s, oks) {
    const kn = State(s), M = kn ? kn.mods.chant : anyCfg().CHANT;
    if (!oks || !oks.length) return { mul: 1, tier: Hero.tier(s, false), perfect: false, refund: 0, chant: false };
    const hk = s && (s.kn || s.hk);
    const a = !!oks[0], okMul = Math.max(M.okMul, Math.min(2, M.okMul + ((hk && hk.chantAdd) || 0)));
    let mul, perfect = false;
    if (!a) mul = M.wrongMul;
    else if (M.extraQ && oks.length >= 2) { perfect = !!oks[1]; mul = perfect ? Math.max(okMul, M.extraQ.bothOkMul) : okMul; }
    else mul = okMul;
    mul = Math.min(ultCap(), mul);
    return { mul, tier: Hero.tier(s, a, { perfect }), perfect, refund: perfect ? (M.perfectRefund || 0) : 0, chant: true };
  };
  // 主角放絕招（畫面與機器人共用）：詠唱題由畫面先答完（answerResult 帶 src:"chant"，不加怒氣）再呼叫這裡
  // o＝{ wb }：第 2 題是不是從錯題本出的（c8 溫故詠唱；畫面 knight.ui 用 TG.wbChantPick 抽題後帶進來；機器人照局面的錯題本題數）
  Hero.cast = function (s, oks, idx, o) {
    if (!Hero.ready(s)) return false;
    const r = Hero.chantResult(s, oks);
    // c8 溫故詠唱（12-09 第 5 批，只在第二大陸起）：連珠詠唱兩題全對時——
    //   第 2 題是錯題本的題 → 多拿暮影碎片（每關最多 perStage 枚，結算時由裝備外掛入帳；答對的題由作答紀錄移出錯題本）
    //   錯題本沒有可出的題（第 2 題是一般題）→ 替代效果：放完多留 10 怒氣（規格 fxAlt「答對多 10 怒氣」；和退還怒氣一起受保留上限 ≤40）
    const kn0 = s.kn || s.hk, R0 = (kn0 && kn0.mods && kn0.mods.rule) || {}, wb = R0.wrongBookChantShard, c2 = !!(s.stage && (s.stage.c | 0) >= 1);
    const fromWb = !!(o && o.wb), alt = wb && r.perfect && c2 && !fromWb && R0.wrongBookChantRage ? (R0.wrongBookChantRage.rage | 0) : 0;
    if (alt > 0) r.refund = (r.refund || 0) + alt;
    if (!TG.heroCast(s, idx === undefined ? 0 : idx, r.mul, { tier: r.tier, refund: r.refund, chant: r.chant, chantOk: !!oks?.[0], perfect: r.perfect })) return false;
    const kn = s.kn || s.hk; kn.tierMinNext = 0;
    if (wb && r.perfect && c2 && fromWb) { const got = Math.min(wb.n || 1, (wb.perStage || 2) - (s.duskChant | 0)); r.wbShard = Math.max(0, got); if (got > 0) { s.duskChant = (s.duskChant | 0) + got; s.duskEarn = (s.duskEarn | 0) + got; s.events.push({ k: "duskShard", n: got, why: "chant" }); } }
    if (alt > 0) { r.wbRage = alt; s.events.push({ k: "wbChantRage", n: alt }); }
    return r;
  };
  // c8 溫故詠唱的第 2 題：從錯題本（wrongQ＝{ 題號: 1 }）挑一題「詠唱能出的選擇題」。o＝{ gps：本關文法點（優先）, recent：最近出過的題號, rng }
  //   沒有可出的題回 null（畫面改出一般題，走替代效果）
  TG.wbChantPick = function (wrongQ, qdb, o) {
    o = o || {}; if (!wrongQ || typeof wrongQ !== "object" || !Array.isArray(qdb)) return null;
    const kinds = (TG.QK_USE && TG.QK_USE.choice) || ["fill"], recent = o.recent || [];
    const kindOf = q => (TG.kindOf ? TG.kindOf(q) : (q.k || "fill"));
    const ok = q => { if (!q || typeof q.id !== "string" || !wrongQ[q.id] || q.id.indexOf("w:") === 0 || typeof q.q !== "string" || !Array.isArray(q.o) || q.o.length < 2) return false;
      const k = kindOf(q); return kinds.includes(k) && (k !== "fill" || q.q.indexOf("___") >= 0); };
    let list = qdb.filter(ok); if (!list.length) return null;
    const fresh = list.filter(q => !recent.includes(q.id)); if (fresh.length) list = fresh;
    const inGp = o.gps && o.gps.length ? list.filter(q => o.gps.includes(q.gp)) : []; if (inGp.length) list = inGp;
    const r = typeof o.rng === "function" ? o.rng() : 0;
    return list[Math.min(list.length - 1, Math.floor(r * list.length))];
  };

  // ═════════ 絕招分派（引擎 heroCast → 主角 def.ultFx）：p＝1 直接放、1.5 詠唱答對…
  function wrapUltFx(kit) {
    const def = kit.spec.def;
    if (def._ultWrapped) return;
    const baseUltFx = def.ultFx;
    def._ultWrapped = true;
    def.ultFx = function (s, h, p, info) {
      const kn = State(s);
      if (!kn || kn.hero !== kit.id) { const r = baseUltFx && baseUltFx(s, h, p, info); if (def.ultCd) h.ultCd = Math.max(h.ultCd || 0, def.ultCd); return r; }   // 舊流程：一律照舊冷卻（引擎 heroCast 若走了 rageMax 分支也補回）
      let pc = p === undefined ? 1 : p;
      // 舊的答題大招 TG.heroUlt（不傳 info）＝答 1 題的詠唱：答對 okMul、答錯 wrongMul（v3 答錯不減半）
      if (info === undefined) pc = pc >= 1 ? kn.mods.chant.okMul : kn.mods.chant.wrongMul;
      else pc = Math.max(1, pc);
      castUlt(kit, s, h, pc, info || {});
    };
  }
  // Resolve mastery at deployment, then grant one follow-up per successful chant.
  const awakening = {
    knight: { name: "曙光聖壘", desc: "騎士回復 15% 生命，震暈最靠近終點的 3 隻地面怪 1.2 秒。" },
    elf: { name: "追月星矢", desc: "鎖定最靠近終點的 3 隻怪，各追加 2 倍傷害，能命中飛行怪。" },
    mage: { name: "霜星封印", desc: "凍結生命最高的 5 隻怪 1 秒，並標記易傷 20% 持續 6 秒。" },
    sylph: { name: "森靈回春", desc: "存活英雄各回復 15% 生命，精靈多留 12 怒氣，保留總量上限 40。" }
  };
  Hero.awakeInfo = id => Object.hasOwn(awakening, id)
    ? { ...awakening[id], trigger: "詠唱首題答對或使用備戰充能，絕招升至三階。" } : null;
  function awaken(ctx) {
    const { s, h, kit } = ctx, id = kit.id, info = Hero.awakeInfo(id);
    if (!info) return;
    const points = [];
    function heal(a) {
      if (a.dead > 0 || !(a.hp > 0 && a.hp < a.maxHp)) return;
      a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * .15));
      points.push(Hero.target(a));
    }
    if (id === "sylph") {
      s.heroes.forEach(heal);
      h.rage = Math.min(keepMax(), h.rage + 12);
    } else {
      const left = e => s.map.routes[e.r || 0].len - e.d;
      const list = s.enemies.filter(e => e.hp > 0 && !isBeMinion(e) && (id !== "knight" || !isFly(e)));
      if (id === "knight") heal(h);
      list.sort(id === "mage" ? (a, b) => b.hp - a.hp : (a, b) => left(a) - left(b));
      for (const e of list.slice(0, id === "mage" ? 5 : 3)) {
        points.push(Hero.target(e));
        if (id === "elf") Hero.hurt(ctx, e, 2, true);
        if (id === "knight") Hero.freeze(s, e, 1.2);
        if (id === "mage") { Hero.freeze(s, e, 1); Hero.markVuln(s, e, .2, 6); }
      }
    }
    Hero.ultEvent(ctx, 0, 1, points, info.name, { k: "heroAwake", hero: id });
  }
  function castUlt(kit, s, h, pc, info) {
    const kn = s.kn || s.hk, M = kn.mods, ult = kn.ult, U = M.ult[ult] || {}, any = M.ult.any || {};
    kn.lastCast = s.time; kn.casts++;
    h.rage = Math.min(kit.cfg.RAGE_MAX, Math.min(keepMax(), (M.rage.keepAfterCast || 0) + (info.refund || 0)));   // 放完歸零或保留，合計 ≤40
    const counts = U.countsAsMul || 1, pChant = Math.min(ultCap(), pc);
    const ctx = {
      s, h, kn, kit, U, any, ult, castId: kn.casts, t0: s.time,
      tier: Math.max(1, Math.min(3, info.tier || 1)), stage: TG.heroEvo(h),
      scale: Math.min(ultCap(), pc * (U.mul || 1) * counts) / counts,   // 節點倍率直接乘；countsAsMul 只算進封頂
      Pc: 1 + 0.5 * (pChant - 1),
      dmg: ((h.st && h.st.dmg) || kit.spec.def.stats(h.lv).dmg) * TG.powMul(s)
    };
    kn.lastScale = ctx.scale;
    const fn = (kit.spec.ults || {})[ult];
    if (fn) fn(ctx);
    if (kit.spec.afterCast) kit.spec.afterCast(ctx);
    if (kn.awake && ctx.tier === 3 && info.chant && info.chantOk) awaken(ctx);
    if (any.afterCastGuard) kn.guardT = any.afterCastGuard.time || 0;
    if (any.afterCastHaste) kn.hasteT = any.afterCastHaste.time || 0;
    if (any.afterCastCrit) { kn.critT = any.afterCastCrit.time || 0; kn.critN = 0; }
  }

  // ── 絕招共用工具（四位都用這些，紅線與封頂寫在這裡）
  // 絕招打一隻怪：Be 小怪不打（紅線）；字盾照引擎規則減傷、不會被拿掉
  Hero.hurt = function (ctx, e, mul, fly) {
    const s = ctx.s;
    if (isBeMinion(e) || s.enemies.indexOf(e) < 0 || (!fly && isFly(e))) return false;
    const hp0 = e.hp;
    TG.asDmg("hero", () => TG._hurt(s, e, ctx.dmg * mul * ctx.scale, true));
    ctx.kn.ultDmg = (ctx.kn.ultDmg || 0) + Math.max(0, hp0 - Math.max(0, e.hp));   // 統計（結算、平衡模擬用）
    const ab = ctx.any.armorBreak;
    if (ab && s.enemies.indexOf(e) >= 0) { e.knBrkT = Math.max(e.knBrkT || 0, ab.time || 0); e.knBrk = Math.abs(ab.armor || 0); Hero.applyArmor(e); }
    return true;
  };
  // 暈眩／凍住秒數：base × 控場倍率 Pc，最長 cap（預設 2 秒）、魔王只吃 3 成
  Hero.stunFor = (ctx, e, base, cap) => Math.min(cap || 2, base * ctx.Pc) * (isBoss(e) ? 0.3 : 1);
  const CONTROL_MAX = 2, BOSS_CONTROL = 0.3;
  // 主角的凍住：最長 2 秒、魔王 ×0.3、Be 小怪不碰（紅線）；e.hsT＝「被主角控住中」（法師本職怒氣用）。回傳實際秒數
  Hero.freeze = function (s, e, t) {
    if (isBeMinion(e) || !(t > 0)) return 0;
    const v = Math.min(CONTROL_MAX, t) * (isBoss(e) ? BOSS_CONTROL : 1);
    e.frozenT = Math.max(e.frozenT || 0, v); e.hsT = Math.max(e.hsT || 0, v);
    return v;
  };
  // 主角的減速：和別的減速取最大值、不相乘；魔王只吃 3 成；Be 小怪不碰。factor＝0～0.9（0.3＝慢 30%）
  Hero.slow = function (s, e, factor, t) {
    if (isBeMinion(e) || !(factor > 0) || !(t > 0)) return 0;
    const f = Math.min(0.9, factor) * (isBoss(e) ? BOSS_CONTROL : 1);
    e.slowF = Math.max(e.slowF || 0, f); e.slowT = Math.max(e.slowT || 0, t); e.hsT = Math.max(e.hsT || 0, t);
    return f;
  };
  // 易傷標記（四位共用欄位 knVuln／knVulnT）：取最大值、不相加；上限在 damageTaken 套（vulnMax／vulnMaxBoss）
  Hero.markVuln = function (s, e, vuln, t) {
    if (isBeMinion(e) || !(vuln > 0) || s.enemies.indexOf(e) < 0) return false;
    e.knVuln = Math.max(e.knVulnT > 0 ? e.knVuln || 0 : 0, vuln); e.knVulnT = Math.max(e.knVulnT || 0, t || 0); return true;
  };
  Hero.applyArmor = function (e) {
    if (e._knArm0 === undefined) e._knArm0 = e.armor || 0;
    e.armor = (e.knArmT > 0) ? 0 : Math.max(0, e._knArm0 - ((e.knBrkT > 0) ? (e.knBrk || 0) : 0));
  };
  Hero.target = e => ({ x: e.x, y: e.y, id: e.id });
  // 絕招事件（每一擊一個）。騎士：k "knightUlt"（舊格式）；新主角：k "heroUlt" 多帶 hero
  Hero.ultEvent = function (ctx, hit, n, targets, text, extra) {
    const ev = ctx.kit.spec.evUlt;
    ctx.s.events.push(Object.assign({ k: ev || "heroUlt", ult: ctx.ult, hit, n, x: ctx.h.x, y: ctx.h.y, tier: ctx.tier, stage: ctx.stage, targets, text, castId: ctx.castId, at: +(ctx.s.time - ctx.t0).toFixed(3) }, ev ? null : { hero: ctx.kit.id }, extra || {}));
  };
  // 分段結算（多段絕招）：jobs＝[{ at: 施放後第幾秒（遊戲時間）, i: 第幾段, fn: job => …, ctx, …自訂欄位 }]
  Hero.queue = function (ctx, jobs) { ctx.kn.q = ctx.kn.q.concat(jobs); runQueue(ctx.s); };
  function runQueue(s) {
    const kn = State(s); if (!kn || !kn.q.length) return;
    const due = kn.q.filter(j => s.time - j.ctx.t0 >= j.at - 1e-9);
    if (!due.length) return;
    kn.q = kn.q.filter(j => due.indexOf(j) < 0);
    due.sort((a, b) => a.at - b.at || a.i - b.i).forEach(j => j.fn(j));
  }
  Hero.runQueue = runQueue;
  // 回血（森林精靈用）：每關合計最多 perStage 命、不超過開局命數。回傳實際回了幾命
  Hero.healCastle = function (s, n, perStage) {
    const kn = State(s); if (!kn || s.over) return 0;
    if (kn.livesStart === undefined) kn.livesStart = s.lives;
    kn.healed = kn.healed || 0;
    const got = Math.max(0, Math.min(Math.floor(n), (perStage === undefined ? 4 : perStage) - kn.healed, kn.livesStart - s.lives));
    if (got > 0) { s.lives += got; kn.healed += got; s.events.push({ k: "heroHeal", n: got, lives: s.lives }); }
    return got;
  };

  // ═════════ 樹靈（擋路的召喚物；森林精靈主角版與夥伴版共用）
  // o＝{ r: 路線, d: 路線上的位置, t: 持續秒, cap: 同時擋幾隻地面怪, owner: 英雄 idx, hp?: 有給就會被打壞 }
  //   每一步 a.blockedN＝目前正擋住幾隻（本職怒氣：owner 0 且 blockedN > 0 的秒數）。飛行怪擋不住；魔王只在前 3 成時間擋得住。
  Hero.SPIRIT = "treeSpirit";
  Hero.SPIRIT_REACH = 14;
  Hero.spawnSpirit = function (s, o) {
    const rt = s.map.routes[o.r]; if (!rt) return null;
    const d = clamp(o.d, 0, Math.max(0, rt.len - 12)), p = TG.posOn(rt, d);
    const a = { kind: Hero.SPIRIT, r: o.r, d, x: p.x, y: p.y, t: o.t, t0: o.t, cap: o.cap || 1, blockedN: 0, owner: o.owner || 0, born: s.time };
    if (o.hp !== undefined) { a.hp = a.maxHp = o.hp; }
    s.allies.push(a); s.events.push({ k: "spirit", a, owner: a.owner });
    return a;
  };
  TG.ALLY_FX[Hero.SPIRIT] = (s, a, dt) => { a.t -= dt; a.blockedN = 0; return a.t > 0 && !(a.hp !== undefined && a.hp <= 0); };
  TG.registerMod({
    name: "heroSpirit",
    enemyMove(s, e, dt) {
      if (isFly(e) || !s.allies.length) return;
      for (const a of s.allies) {
        if (a.kind !== Hero.SPIRIT || a.r !== e.r || a.blockedN >= a.cap || Math.abs(a.d - e.d) > Hero.SPIRIT_REACH || (a.hp !== undefined && a.hp <= 0)) continue;
        if (isBoss(e) && a.t0 - a.t > a.t0 * (a.bossFrac || BOSS_CONTROL)) continue;
        a.blockedN++;
        if (a.hp !== undefined) a.hp -= ((TG.ENEMIES[e.type] || {}).atk || 0) * dt * Math.sqrt(s.hpMul || 1);
        return false;
      }
    }
  });

  // ═════════ 主角怪血倍率（11-29 四位平衡；12-08 三張表合成一張 Hero.HP_K）：只看「這一局的主角是誰」、第幾關、哪種玩法，絕不看答對率（老闆裁示：答得好不能被懲罰）。
  //   四位打法不同（遠程不擋路但輸出多半打在整條路上），同一套關卡血量下剩命差很多 → 用逐關倍率把四位拉齊；騎士邊打邊答是基準（全 1）。
  //   每位兩列、各 22 個數（第 1～22 關）：off＝邊打邊答；pf＝「先答題，再守城」（守城時不出題，怒氣只剩備戰答題那些）。
  //   12-08 以前是三張表相乘：STAGE_HP[主角][關]×PF_HP[主角][區]×PF_STAGE[主角][關]（PF_STAGE 的鍵是 0 起的序號），pf 列＝三者乘積，數值等價。
  //   關卡模式（含英雄挑戰、鐵人、練習）套用；無盡模式不套。小分身／召出來的小怪套平方根（和引擎的關卡血量同一個算法）。
  //   12-08 平衡：第 11～22 關重調（慢答孩子第 12 關、一般玩家四位逐關差、第 15 關先答題工作點），第 1～10 關一個數都沒動；過程見 _research/平衡調整_2026-12-08_工作紀錄.md。
  //   數值用 node test/hero_balance.js 量、調（--hp 可暫時蓋掉這張表）；改了要重跑並用另一組種子驗收（README「平衡」各節）。
  //   ※怪物血量最後剩這幾層（engine.js spawnEnemy 依序相乘）：
  //     ① 引擎 st.hpMul（地圖路線長度、關卡序號）× stageHpScale（第幾波）× openHpMul（開局兩波減量）
  //     ② 引擎 st.hpBoost ＝ STAGE_HP_BOOST[關] × BOSS_STAGE_BOOST（區域魔王關）× CHALLENGE_K[區]（挑戰性；鐵人要除掉，所以分開）；再乘 NEWCURVE_HP[區]（新等級曲線）
  //     ③ 引擎 TG.PF_HP[區]（先答題玩法、四位一樣；小怪也全額）
  //     ④ 引擎 TG.powerHpMul（養成遠超進度才加，看配裝不看答對率）
  //     ⑤ 本表 Hero.HP_K[主角].off／pf（唯一的主角層）
  //     ⑥ 魔王本身：mods/stageboss.js 的 BOSS_HP_K[關]；英雄挑戰／鐵人／練習／地形各自的模式倍率
  Hero.HP_K = {
    knight: {
      off: [1, 1, 1, 1,   1, 1, 1, 1, 1, 1,   1, 1, 1, 1, 0.933,   0.94, 0.996, 1, 0.913,   1, 0.998, 0.919],
      pf:  [1, 1.16, 1.17, 1.16,   1.19, 1.1, 1.08, 1.03, 1.11, 1.08,   1.06, 1, 1.14, 1.232, 0.822,   1.124, 1.34, 1.176, 0.984,   1.169, 1.05, 0.91]
    },
    elf: {
      off: [1, 1, 0.95, 1.11,   1.73, 1.17, 1.04, 0.93, 0.94, 1.19,   0.77, 1, 1.315, 1.277, 1.002,   1.412, 1.286, 1.239, 1.262,   0.828, 0.963, 1.082],
      pf:  [1, 1.24, 1.3015, 1.2765,   1.9203, 1.2987, 1.2272, 0.9765, 1.128, 1.2495,   1, 1.05, 1.499, 1.304, 1.042,   1.743, 1.491, 1.316, 1.381,   1.114, 1.226, 1.303]
    },
    mage: {
      off: [1, 1.02, 0.98, 1.15,   1.54, 1.05, 0.98, 0.78, 0.7, 0.98,   0.74, 0.78, 0.972, 1.209, 0.968,   1.065, 1.34, 1.081, 1.274,   1.056, 0.932, 1.061],
      pf:  [1, 1.2648, 1.2544, 1.1615,   1.8018, 1.176, 1.2054, 0.8892, 0.791, 1.0388,   0.9599, 0.82, 1.094, 1.282, 0.904,   1.178, 1.583, 1.202, 1.199,   1.191, 1.076, 1.036]
    },
    sylph: {
      off: [1.08, 1, 0.81, 0.97,   1.46, 0.9, 0.94, 0.81, 0.7, 0.8,   0.74, 0.7, 1.27, 1.13, 1.255,   1.6012, 1.175, 1.581, 1.3,   0.957, 1.235, 1.7],
      pf:  [1.08, 1.206, 1.1308, 1.1844,   1.606, 1.053, 1.0998, 0.8748, 0.854, 0.888,   0.7561, 0.68, 1.054, 0.951, 0.846,   1.333, 1.059, 1.185, 1.063,   0.923, 0.778, 0.921]
    }
  };
  // 12-09 三家評測 G-1：第二大陸（第 23～44 關）遠程三位自己的邊打邊答倍率（騎士不填＝沿用騎士對照關，見 hpMulSt）。
  //   校法：test/c2_balance.js 同一套機器人（真人進度＋第二大陸裝備），12 種子，從騎士對照關倍率往下試 1／0.8／0.65／0.5／0.4／0.3，
  //   取「80% 孩子第一次過 ≥75% 且 65% 孩子 ≥50%」的最大值（只降不升）；太鬆的關（80% 全過）再用 24 種子試 ×1.15，80%≥80%、65%≥60% 就採用。過程見 _research/c2_four_heroes_2026-12-09.md
  Hero.HP_K_C2 = {
    elf: [0.65, 0.8, 1, 0.575, 1, 1, 0.747, 1, 1, 1, 0.8, 0.8, 0.747, 0.92, 0.746, 0.94, 0.996, 1, 0.73, 1, 0.998, 0.845],
    mage: [0.4, 0.5, 1, 0.4, 0.8, 0.8, 0.747, 1, 1, 1, 0.5, 0.5, 0.8, 0.747, 0.467, 0.94, 0.996, 0.65, 0.593, 1, 0.998, 0.919],
    sylph: [0.5, 0.8, 1, 0.46, 0.92, 1, 0.575, 1, 1, 1, 0.8, 0.65, 0.65, 0.65, 0.429, 0.752, 0.647, 0.575, 0.457, 0.8, 0.998, 0.687],
  };
  for (const h of Object.keys(Hero.HP_K_C2)) Hero.HP_K_C2[h].forEach((k, j) => { Hero.HP_K[h].off[22 + j] = k; });
  Hero.hpMul = (hid, stageIdx, pfRegion) => {
    const t = Hero.HP_K[hid], row = t && (pfRegion >= 0 ? t.pf : t.off), k = row && row[stageIdx];
    return k > 0 ? k : 1;
  };
  // 12-08（GPT 審查第 6 條）：用關卡物件查表＝本格（新大陸自己的關卡序號）有值就用，沒有才退回對照關（TG.byStage）。
  //   三大陸合併到合一表 HP_K 後：off／pf 兩列都依關卡查；新大陸要給自己的值就寫在 HP_K[主角].off[st.i]／pf[st.i]（第 23 關起，陣列可以有洞）。
  //   pf 列已含舊 PF_HP（依區）× PF_STAGE（依關），新大陸退回對照關＝連對照關所在區的先答題倍率一起沿用（和舊算法 byRegion 退回對照區一致）。
  //   12-09 三家評測（Gemini G-1）：第二大陸退回第一大陸對照關的倍率不合理——對照關地圖、路線完全不同，C2_HP_ADJ 又是用騎士（倍率≈1）調的，
  //   弓手／法師／精靈在第二大陸某些關怪血 ×1.4～1.7（例 第 27 關弓手 1.73、第 44 關精靈 1.70）；四主角模擬（_research/c2_four_heroes_2026-12-09.md）非騎士主角首過率明顯落後。
  //   → 第二大陸（st.c===1）沒有自己這格的值時：四位都沿用「騎士」對照關的倍率（邊打邊答幾乎全 1；先答題只剩玩法本身的倍率），不再帶各主角第一大陸的逐關修正。
  //   騎士在第二大陸的數字完全不變；第一大陸、第三大陸照舊
  Hero.hpMulSt = (hid, st, pf) => {
    if (st && (st.c | 0) === 1) {
      const t = Hero.HP_K[hid], row = t && (pf ? t.pf : t.off), k = row && row[st.i]; if (k > 0) return k;
      const BS0 = TG.byStage || ((a, x) => a && a[x.i]), kk = BS0(pf ? Hero.HP_K.knight.pf : Hero.HP_K.knight.off, st); return kk > 0 ? kk : 1;
    }
    const BS = TG.byStage || ((a, x) => a && a[x.i]);
    const t = Hero.HP_K[hid], row = t && (pf ? t.pf : t.off), k = row ? BS(row, st) : undefined;
    return k > 0 ? k : 1;
  };
  TG.registerMod({
    name: "heroBalance",
    enemyHpMul(mul, type, s) {
      if (!s || !s.stage) return mul;
      const k = Hero.hpMulSt(mainId(s), s.stage, !!(TG.pfOn && TG.pfOn(s))), b = TG.ENEMIES[type] || {};
      return k === 1 ? mul : mul * (type === "mini" || type === "beMinion" || type === "frog" || b.minion ? Math.sqrt(k) : k);
    }
  });

  // ═════════ 經驗（合約 §6；四位共用一條主角等級；json.level／json.xp）
  // TG.knight* 是舊名（畫面與測試在用），本檔直接定義、Hero.* 是同一支
  TG.knightXpNeed = lv => { const L = anyCfg().LEVEL; if (!L) return TG.heroXpNeed(lv); return lv >= L.max ? Infinity : (L.xpNeed[lv] || Infinity); };
  const costPt = (info, kind) => { const k = kind === "spell" || kind === "fix" || kind === "order" || kind === "word" ? kind : ((info && info.qk) || "fill"); return TG.qCost(k); };
  // 這題的英雄經驗＝perCostPoint × 題目成本點 × 第一次 1／第二次 0.5（＋復仇題）；答錯 0；每天前 dailyQuota 點全額、之後半額
  TG.knightXpFor = function (info, ok, dayAx) {
    const X = anyCfg().XP; if (!X || !ok) return 0;
    info = info || {};
    const kind = info.kind || (info.word ? "word" : "mcq"), second = info.try === 2 || !!info.retry;
    let raw;
    if (kind === "word") raw = second ? 0 : (X.wordBulletFirstHit || 0);
    else raw = X.perCostPoint * costPt(info, kind) * (second ? X.retryMul : X.firstTryMul) + (info.revenge ? (X.revengeBonus || 0) : 0);
    const Q = X.dailyQuota || { fullAnswerXp: Infinity, afterMul: 1 }, used = Math.max(0, +dayAx || 0);
    const full = Math.max(0, Math.min(raw, Q.fullAnswerXp - used));
    return Math.round(full + (raw - full) * Q.afterMul);
  };
  TG.knightXp = (rightN, dayAx) => { let ax = +dayAx || 0, t = 0; for (let i = 0; i < (rightN | 0); i++) { const x = TG.knightXpFor({ kind: "mcq" }, true, ax); ax += x; t += x; } return t; };   // 空殼相容
  TG.knightDayKey = d => { d = d || new Date(); const p = n => (n < 10 ? "0" : "") + n; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  // 畫面每題呼叫：更新 hero.day（本地日期換日）、加經驗、升級；回傳 { xp, ups }（hero＝S.hero，四位共用）
  //   ctx＝{ stage }（12-08 三大陸）：第二大陸起，主角比這一關的預期等級低 catchUp.behindBy 級以上 → 答題經驗 ×answerXpMul（仍算進每日額度）
  TG.knightGainXp = function (hero, info, ok, now, ctx) {
    const key = TG.knightDayKey(now);
    if (!hero.day || hero.day.d !== key) hero.day = { d: key, ax: 0 };
    let xp = TG.knightXpFor(info, ok, hero.day.ax);
    if (xp > 0 && ctx && ctx.stage && Hero.catchUp(hero.lv, ctx.stage)) xp = Math.round(xp * Hero.catchUp(hero.lv, ctx.stage));
    hero.day.ax += xp; hero.xp = (hero.xp || 0) + xp;
    return { xp, ups: TG.knightLevelUp(hero) };
  };
  // 過關獎勵經驗（不吃每日額度）：o = { won, firstClear, heroic, practice, endlessWave }
  TG.knightStageXp = function (stars, o) {
    const X = anyCfg().XP; if (!X) return 0;
    o = o || {};
    if (o.endlessWave) return Math.min(X.endless.max, X.endless.perWave * o.endlessWave);
    if (o.won === false) return X.stage.lose || 0;
    const D = common() || {}, st = o.stage || null, c = st ? (st.c | 0) : 0;
    if (c >= 2 && D.xpC3) {   // 第三大陸巨獸戰：第一次打倒給大獎，重打 +100
      const G = D.xpC3;
      return o.firstClear ? (G.giantFirstClear[Math.min(G.giantFirstClear.length - 1, Math.max(0, st.ci | 0))] || 0) : (G.giantReplay || 0);
    }
    const S = c >= 1 && D.xpC2 ? Object.assign({}, X.stage, D.xpC2.stage) : X.stage;
    let xp = S.winBase + S.perStar * Math.max(0, Math.min(3, stars | 0)) + (o.firstClear ? S.firstClear : 0) + (o.heroic ? S.heroic : 0);
    if (o.practice) xp *= S.practiceStageMul;
    if (c === 0 && st && (o.lv | 0) >= 21 && D.replayXp) xp *= D.replayXp.c1StageRewardMulAbove20;   // 21 級以上重打第一大陸：過關獎勵減半（答題經驗照給）
    return Math.round(xp);
  };
  // 12-09 第 5 批：試煉之火、鐵人「這關第一次通過」的經驗（第二大陸起；第一大陸一律 0）。o＝{ stage, won, trialFirst, ironFirst }
  //   數值＝knight_tree.json xpC2.trialFire.perStage／xpC2.iron.perStage（第三大陸沿用同一張表）；不吃每日答題額度
  TG.knightModeXp = function (o) {
    o = o || {}; const st = o.stage, D = common() || {}, X = D.xpC2 || {};
    if (!st || (st.c | 0) < 1 || !o.won) return { xp: 0, why: [] };
    const why = [];
    if (o.trialFirst && X.trialFire && X.trialFire.perStage > 0) why.push([X.trialFire.perStage, "試煉之火第一次通過"]);
    if (o.ironFirst && X.iron && X.iron.perStage > 0) why.push([X.iron.perStage, "鐵人第一次完成"]);
    return { xp: why.reduce((a, w) => a + w[0], 0), why };
  };
  TG.knightLevelUp = function (hero) {
    const L = anyCfg().LEVEL, max = (L && L.max) || TG.HERO_MAX || 20; let ups = 0;
    hero.lv = Math.max(1, hero.lv | 0); hero.xp = Math.max(0, +hero.xp || 0);
    while (hero.lv < max && hero.xp >= TG.knightXpNeed(hero.lv)) { hero.xp -= TG.knightXpNeed(hero.lv); hero.lv++; ups++; }
    if (hero.lv >= max) hero.xp = 0;
    return ups;
  };
  TG.knightDailyRewardXp = streak => { const X = anyCfg().XP, r = X && X.dailyReward; return r ? Math.min(r.max, r.base + r.perDay * Math.max(0, streak | 0)) : 0; };
  Object.assign(Hero, { xpNeed: TG.knightXpNeed, xpFor: TG.knightXpFor, dayKey: TG.knightDayKey, gainXp: TG.knightGainXp, stageXp: TG.knightStageXp, levelUp: TG.knightLevelUp, dailyRewardXp: TG.knightDailyRewardXp });

  // ═════════ 三大陸成長延伸（12-08 第 3 批；規格＝scratchpad 成長延伸規格.md 第 1、3 節，資料＝knight_tree.json level／xpC2／xpC3／replayXp／catchUp／levelSync）
  //   等級上限 40、外觀 7 階；第 1～20 級的經驗、數值、外觀完全不變。
  {
    const LV = common() && common().level;
    if (LV && LV.max > (TG.HERO_MAX || 20)) TG.HERO_MAX = LV.max;
    if (LV && Array.isArray(LV.evoLv) && LV.evoLv.length > TG.KNIGHT_EVO_LV.length) TG.KNIGHT_EVO_LV = LV.evoLv.slice();
  }
  // 這一關的「一般孩子預期等級」：第一、二大陸看 botLvByCleared[關卡序號]，第三大陸看 botLvC3[第幾隻巨獸]
  Hero.expectLv = st => {
    const L = (common() || {}).level; if (!L || !st) return 0;
    if ((st.c | 0) >= 2 && Array.isArray(L.botLvC3)) return L.botLvC3[Math.min(L.botLvC3.length - 1, Math.max(0, st.ci | 0))] || 0;
    const t = L.botLvByCleared || []; return t[Math.min(t.length - 1, Math.max(0, st.i | 0))] || 0;
  };
  // 落後保護倍率（0＝不適用）。只在第二大陸起生效：第一大陸的數值一律不變
  Hero.catchUp = (lv, st) => {
    const C = (common() || {}).catchUp; if (!C || !st || (st.c | 0) < 1) return 0;
    const e = Hero.expectLv(st); return e && (lv | 0) <= e - C.behindBy ? C.answerXpMul : 0;
  };
  // 等級同步：第二、三大陸的關卡裡，主角與同伴的「基本數值」最多算到該區上限（技能點、節點、外觀、經驗照實際等級）
  Hero.syncCap = st => {
    const Y = (common() || {}).levelSync; if (!Y || !st || st.endless) return 0;
    const c = st.c | 0; if (c < 1) return 0;
    if (c >= 2) return Y.c3Cap || 0;
    const ri = TG.contRegionIdx(st);
    return Y.c2RegionCap[Math.min(Y.c2RegionCap.length - 1, ri)] || 0;
  };
  // 20 級以上成長減半：stats(lv) = stats(20) + statGrowthAbove20 ×（stats(lv) − stats(20)）；另外套等級同步上限（TG._statCap，開局時設）
  //   四位主角與同伴的 stats 函式都包一層（hero_sylph 載入後才換掉夥伴版 stats → 開局時再包一次）。20 級以下回傳原函式的結果，數值一模一樣
  Hero.wrapStats = function (def) {
    if (!def || typeof def.stats !== "function" || def.stats._g) return;
    const raw = def.stats;
    const g = function (lv) {
      lv = +lv || 1;
      const cap = TG._statCap | 0; if (cap > 0 && lv > cap) lv = cap;
      if (lv <= 20) return raw.call(this, lv);
      const k = ((common() || {}).level || {}).statGrowthAbove20; if (k === undefined) return raw.call(this, lv);
      const a = raw.call(this, 20), b = raw.call(this, Math.min(lv, TG.HERO_MAX || 40)), out = Object.assign({}, b);
      for (const key of Object.keys(a)) if (typeof a[key] === "number" && typeof b[key] === "number") out[key] = a[key] + k * (b[key] - a[key]);
      if (typeof out.block === "number") out.block = Math.floor(out.block);
      return out;
    };
    g._g = 1; g.raw = raw; def.stats = g;
  };
  Hero.wrapAllStats = () => { for (const T of [TG.HEROES, TG.MAIN_HEROES, TG.COMP_HEROES]) for (const id in (T || {})) Hero.wrapStats(T[id]); };
  // 五巨獸全倒（第三大陸每一關都有星）：沒有第三大陸關卡時一律 false
  Hero.giantsAllDown = S => {
    const st = TG.contStages ? TG.contStages(2) : []; if (!st.length || !S || !S.prog) return false;
    return st.every(x => S.prog[x.i] && S.prog[x.i].stars > 0);
  };
  // 外觀邏輯階段：等級換算；第 7 階（40 級）也可以由「五巨獸全倒」提早拿到（12-08 老闆裁示：先到先給）
  Hero.stageOf = (lv, S) => { const n = stageOfLv(lv); return S && TG.KNIGHT_EVO_LV.length >= 6 && Hero.giantsAllDown(S) ? TG.KNIGHT_EVO_LV.length : n; };
  // 美術介面：各主角 art 檔用 ART[鍵小寫+"StageMax"] 宣告畫到第幾階（0 起算；沒宣告＝4＝第 5 階）。畫面要的階段超過時退回畫得出來的最高階
  Hero.artStageMax = id => {
    const A = typeof window !== "undefined" ? window.ART : (typeof globalThis !== "undefined" ? globalThis.ART : null);
    const kit = KITS[id || "knight"], key = kit && kit.art ? kit.art.toLowerCase() : "knight", m = A && A[key + "StageMax"];
    return Number.isFinite(+m) && m !== null ? Math.max(0, Math.min(TG.KNIGHT_EVO_LV.length, m | 0)) : 4;
  };
  // 關卡在自己大陸的第幾區（0 起）
  TG.contRegionIdx = st => { if (!st || !TG.regionC) return 0; const c = st.c | 0; let n = 0; for (let i = 0; i < st.r; i++) if (TG.regionC(i) === c) n++; return n; };
  TG.heroStage = h => {   // 邏輯階段（名稱、解鎖提示用；0～6）
    if (!h) return 0;
    const id = h.id || "knight";
    if (id !== "knight" && !h.main && !TG.STAGED_COMP[id]) return 0;
    return Math.min(TG.KNIGHT_EVO_LV.length, Math.max(TG.KNIGHT_EVO_LV.filter(l => (h.lv || 1) >= l).length, h.look | 0));
  };
  TG.heroEvo = h => Math.min(TG.heroStage(h), Hero.artStageMax(h && h.id));   // 畫圖用：沒有畫的階段退回第 5 階外觀
  TG.registerMod({
    name: "levelSync",
    onNewGame(s) {
      Hero.wrapAllStats();
      TG._statCap = s && s.stage ? Hero.syncCap(s.stage) : 0;
      if (TG._statCap > 0 && s.heroes) for (const h of s.heroes) if (h && (h.lv | 0) > TG._statCap) { const st = TG.heroDef(h).stats(h.lv); h.maxHp = h.hp = Math.min(h.maxHp || st.hp, st.hp); }
      if (s) s.statCap = TG._statCap;
    }
  });
  // 12-08 第 4 批（巨獸戰接線時查到）：主角數值在 newGame 建英雄時就算好了，那時 TG._statCap 還是「上一局」的值
  //   → 先打第二大陸（上限 26）再進巨獸戰（上限 37）時，主角血量停在 26 級；回第一大陸時 20 級以上的主角也會被舊上限壓住。
  //   開局前先照這一關設好上限（levelSync 的 onNewGame 再設一次，值相同）。20 級以下不受上限影響＝第一大陸數值不變。
  { const _ng = TG.newGame; TG.newGame = function (stage) { try { Hero.wrapAllStats(); TG._statCap = stage ? Hero.syncCap(stage) : 0; } catch (e) {} return _ng.apply(this, arguments); }; }

  // ═════════ 戰力（合約 §7；json.teamPower）— 一律用「標準作答」估，不看本局答得多好
  const TP = () => anyCfg().TEAM_POWER || {};
  const heroIdOf = x => (x && x.heroes ? mainId(x) : (x && x.hero)) || "knight";
  function buildOf(x) {
    if (x && x.heroes) {
      const h = x.heroes[0] || { lv: 1 }, kn = x.kn || x.hk, hid = mainId(x);
      return { hero: hid, lv: h.lv, tree: kn ? kn.tree : {}, ult: kn ? kn.ult : defaultUlt(kitOrKnight(hid)), tiers: kn ? kn.tiers : {}, gear: Object.keys(x.gearOn || {}), gearLv: x.gearLv || {},
        cleared: x.stage ? x.stage.i : 0, comps: x.heroes.slice(1), summons: x.summons || {} };
    }
    x = x || {};
    const hid = x.hero || "knight";
    return { hero: hid, lv: x.lv || 1, tree: x.tree || {}, ult: x.ult || defaultUlt(kitOrKnight(hid)), tiers: x.tiers || {}, gear: x.gear || [], gearLv: x.gearLv || {}, cleared: x.cleared || 0, comps: x.comps || [], summons: x.summons || {} };
  }
  Hero.buildOf = buildOf;
  // 標準作答下的施放間隔（秒）與詠唱平均倍率：四位共用；M＝Hero.mods，own＝本職每分鐘估計怒氣（已乘每波上限）
  Hero.standard = () => TP().standardAnswering || { perMin: 4, firstTry: 0.65 };
  Hero.rageInterval = (M, ownPerMin) => {
    const cfg = anyCfg(), rpm = 59 * M.rage.answerMul + ownPerMin;
    return Math.max(castGapBase(), 60 * (cfg.RAGE_MAX - Math.min(keepMax(), M.rage.keepAfterCast)) / rpm);
  };
  Hero.chantStd = M => {
    const SA = Hero.standard(), a = SA.firstTry, C = M.chant, ex = C.extraQ ? a * C.extraQ.bothOkMul + (1 - a) * C.okMul : C.okMul;
    return SA.chantAlways === false ? 1 : a * ex + (1 - a) * C.wrongMul;
  };
  // 新主角的預設戰力公式（A 普攻＋U 絕招）×F 坦度；主角可用 spec.power(b, o) 整支換掉（騎士就是自己的公式）
  function defaultPower(kit, b, o) {
    o = o || {};
    let tree = Hero.valid(kit.id, b.tree, b.lv, o.noBadge ? {} : b.tiers);
    if (o.noBadge) tree = Object.fromEntries(Object.keys(tree).filter(id => !kit.NODE[id].badge).map(id => [id, 1]));
    const M = Hero.mods(kit.id, tree, b.ult, o.noBadge ? {} : b.tiers), st = kit.spec.def.stats(b.lv), cap = kit.cfg.CAPS;
    const g = {}; for (const id of b.gear || []) g[id] = 1;
    const gk = id => o.noStars ? 0 : Math.max(0, Math.min(2, ((b.gearLv || {})[id] | 0 || 1) - 1));
    const SA = Hero.standard(), a = SA.firstTry;
    const weapon = g.sword ? 1 + Math.min(1, SA.perMin * a * 0.3 * (10 + 3 * gk("sword")) / 60) : 1;
    const spdE = g.dagger ? 1 + (1 / (0.5 - 0.05 * gk("dagger")) - 1) * 0.45 : 1;
    const chain = g.ring ? (0.6 + 0.2 * gk("ring")) * 0.5 : 0;
    const hit = Math.min(cap.atkHitMulMax || 3, weapon * (1 + M.stat.dmgAdd + M.stat.bossDmgAdd * 0.2));
    let A = st.dmg * hit / (st.cd * M.stat.cdMul) * Math.min(cap.atkSpeedMulMax || 2.8, spdE) * (1 + chain) * 0.6;
    const o2 = M.rage[kit.own.capKey], interval = Hero.rageInterval(M, Math.min(o2, 40 * M.rage[kit.own.perKey]) * 0.75), chantStd = Hero.chantStd(M);
    const U0 = M.ult[b.ult] || {}, base = (((kit.data || {}).teamPower || {}).ultBase || {})[b.ult] || 34;
    let U = base * st.dmg * Math.min(ultCap(), (U0.mul || 1) * (U0.countsAsMul || 1) * chantStd) / interval;
    if (M.ult.any.armorBreak) U *= 1.05;
    const effHp = (1 + M.stat.hpMul) / (g.plate ? 1 - (0.5 + 0.08 * gk("plate")) : 1);
    const F = (1 + 0.15 * M.stat.block) * Math.pow(effHp, 0.3);
    return { A, U, F, interval, chantStd, power: (A + U) * F };
  }
  const parts = (b, o) => { const kit = kitOrKnight(b.hero); return kit.spec.power ? kit.spec.power(b, o) : defaultPower(kit, b, o); };
  Hero.powerParts = (x, o) => parts(buildOf(x), o);
  // 顯示用戰力（含一切：徽章、金牌、裝備星數、同伴、召喚獸）
  Hero.powerDisplay = function (x) {
    const b = buildOf(x); let p = parts(b).power;
    for (const c of b.comps) { const def = TG.COMP_HEROES[c.id] || TG.HEROES[c.id]; if (!def) continue; const st = def.stats(c.lv || 1); p += st.dmg / st.cd * 0.6 + st.dmg * 2 / (def.ultCd || 30); }
    for (const id of Object.keys(b.summons)) p += 3 * (1 + 0.1 * ((b.summons[id] || 1) - 1));
    return Math.round(p);
  };
  // 參考配置的裝備：TG.gearBotLoadout(通關數)，件數跟你一樣（★1）
  const refGear = (cleared, n) => {
    const base = TG.gearBotLoadout ? TG.gearBotLoadout(cleared).gear.slice() : [], out = [], slots = {};
    for (const id of base.concat(["dagger", "plate", "glove"])) {
      if (out.length >= n) break;
      const sl = TG.GEAR && TG.GEAR[id] ? TG.GEAR[id].slot : id;
      if (!slots[sl] && out.indexOf(id) < 0) { slots[sl] = 1; out.push(id); }
    }
    return out;
  };
  // 配裝倍率 R＝你的配置 ÷ 同一位主角、同等級、同裝備件數的參考配置（都不算徽章節點、金牌、裝備星數；等級用你的實際等級）
  Hero.buildR = function (x) {
    const b = buildOf(x), o = { noBadge: true, noStars: true }, kit = kitOrKnight(b.hero);
    const ref = { hero: kit.id, lv: b.lv, tree: Hero.refTree(kit.id, b.lv), ult: defaultUlt(kit), tiers: {}, gear: refGear(b.cleared, (b.gear || []).length), gearLv: {}, cleared: b.cleared, comps: [], summons: {} };
    const p0 = parts(ref, o).power;
    return p0 > 0 ? parts(b, o).power / p0 : 1;
  };
  // 加難用：powerHpMul = 1 + U[區] × clamp((R − 1.15) ÷ 0.35, 0, 1)；英雄挑戰、鐵人、試煉不加
  Hero.powerHpMul = function (s) {
    if (!s || !s.stage || s.heroic || s.noPowerUp || s.trial) return 1;
    const u = (TG.byRegion ? TG.byRegion(TP().U_byRegion || [], s.stage.r) : (TP().U_byRegion || [])[s.stage.r]) || 0; if (!u) return 1;
    if (s.knR === undefined) s.knR = Hero.buildR(s);
    return 1 + u * clamp((s.knR - 1.15) / 0.35, 0, 1);
  };

  // ═════════ 存檔（合約 §8）
  //   S.hero＝主角等級（四位共用）；S.mods.knight＝騎士的技能樹／絕招／詠唱設定／看過的外觀（舊格式原地保留，仍是騎士紀錄的唯一來源）
  //   S.mods.hero＝{ v:1, cur:目前主角, picked:選過了沒, old:舊玩家, swapTip:看過「可以換主角」提示, owned:[舊制已解鎖、永不收回的夥伴], look:{id:到過的最高外觀階段}, rec:{elf|mage|sylph:{tree,ult,chant,seenEvo}} }
  const LEGACY_UNLOCK = { elf: 3, mage: 7, dragon: 12 };   // 11-29 前的夥伴解鎖關卡（舊玩家照這份保留）
  const stageOfLv = lv => TG.KNIGHT_EVO_LV.filter(l => (+lv || 1) >= l).length;
  const clearedOf = S => Object.values((S && S.prog) || {}).filter(p => p && p.stars > 0).length;
  const hasProgress = S => clearedOf(S) > 0 || ((S.hero || {}).lv | 0) > 1 || +((S.hero || {}).xp) > 0 || +S.qTotal > 0;
  const flag = v => (v === 1 || v === true) ? 1 : 0;
  const int04 = v => { const n = Math.floor(+v); return Number.isFinite(n) ? clamp(n, 0, TG.KNIGHT_EVO_LV.length) : 0; };
  function cleanRec(id, r, chantDef) {
    const kit = KITS[id];
    r = isObj(r) ? r : {};
    const t = isObj(r.tree) ? r.tree : {};
    r.tree = {}; for (const n of Object.keys(t)) if ((!kit || !kit.cfg.ON || kit.NODE[n]) && t[n]) r.tree[n] = 1;
    if (kit && kit.cfg.ON && !kit.cfg.ULT_IDS.includes(r.ult)) r.ult = defaultUlt(kit);
    if (!["ask", "auto", "off"].includes(r.chant)) r.chant = chantDef || "ask";
    r.seenEvo = int04(r.seenEvo);
    return r;
  }
  Hero.migrate = function (S) {
    if (!isObj(S)) return S;
    if (!isObj(S.mods)) S.mods = {};
    let m = S.mods.hero;
    if (!isObj(m)) {
      const old = hasProgress(S), cl = clearedOf(S);
      m = S.mods.hero = { v: 1, cur: "knight", picked: old ? 1 : 0, old: old ? 1 : 0, swapTip: 0, owned: old ? Object.keys(LEGACY_UNLOCK).filter(id => cl >= LEGACY_UNLOCK[id]) : [], look: {}, rec: {} };
    }
    m.v = 1;
    if (!Hero.IDS.includes(m.cur)) m.cur = "knight";
    m.picked = flag(m.picked); m.old = flag(m.old); m.swapTip = flag(m.swapTip);
    if (!m.picked) { if (hasProgress(S)) { m.picked = 1; m.cur = "knight"; } }   // 沒選過主角但已經玩過＝騎士
    m.owned = Array.isArray(m.owned) ? m.owned.filter((id, i, a) => Object.prototype.hasOwnProperty.call(LEGACY_UNLOCK, id) && a.indexOf(id) === i) : [];
    const look = isObj(m.look) ? m.look : {}; m.look = {};
    for (const id of Hero.IDS) if (look[id] !== undefined) m.look[id] = int04(look[id]);
    // 目前主角到過的外觀階段永久記著（換下來當夥伴也不退）
    if (m.picked) { const st = stageOfLv((S.hero || {}).lv); if (st > (m.look[m.cur] || 0)) m.look[m.cur] = st; }
    const rec = isObj(m.rec) ? m.rec : {}; m.rec = {};
    for (const id of Hero.IDS) if (id !== "knight" && rec[id] !== undefined) m.rec[id] = cleanRec(id, rec[id]);
    if (!(+S.ver >= 5)) S.ver = 5;
    return S;
  };
  Hero.cur = S => { const m = S && S.mods && S.mods.hero; return m && Hero.IDS.includes(m.cur) && KITS[m.cur] ? m.cur : "knight"; };
  const heroData = S => { if (!isObj(S.mods) || !isObj(S.mods.hero)) Hero.migrate(S); return S.mods.hero; };
  // 某位主角的紀錄（直接改回傳的物件就是改存檔，改完呼叫端自己存）。騎士＝S.mods.knight（舊格式）
  Hero.rec = function (S, id) {
    const m = heroData(S);
    if (id === "knight") {
      if (!isObj(S.mods.knight)) S.mods.knight = { v: 1, tree: {}, ult: "wall", chant: "ask", seenEvo: 0 };
      return S.mods.knight;
    }
    if (!isObj(m.rec[id])) m.rec[id] = cleanRec(id, {}, (S.mods.knight || {}).chant);
    return m.rec[id];
  };
  // 外觀階段（0～4）：到過的最高階不收回；目前主角另外看現在的主角等級
  Hero.look = (S, id) => { const m = S && S.mods && S.mods.hero, v = (m && m.look && m.look[id]) | 0; return id === Hero.cur(S) ? Math.max(v, Hero.stageOf((S.hero || {}).lv, S)) : v; };
  Hero.noteLook = function (S, id, lv) { const m = heroData(S), st = Hero.stageOf(lv, S); if (st > (m.look[id] || 0)) { m.look[id] = st; return true; } return false; };
  // 換主角（關卡外才可以呼叫）。回傳成功與否
  Hero.select = function (S, id) {
    if (!S || !Hero.IDS.includes(id) || !KITS[id]) return false;
    const m = heroData(S);
    if (m.picked) Hero.noteLook(S, m.cur, (S.hero || {}).lv);
    m.cur = id; m.picked = 1; Hero.noteLook(S, id, (S.hero || {}).lv);
    const c = S.mods.companions; if (isObj(c) && c.pick === id) delete c.pick;   // 主角不能同時當夥伴
    return true;
  };
  // 畫面開局用：目前主角（或指定 id）的 opts.kit。o＝{ cleared, tiers }
  Hero.opts = function (S, o, id) {
    o = o || {}; id = id || Hero.cur(S);
    const r = Hero.rec(S, id), lv = (S.hero || {}).lv || 1, tiers = o.tiers || {}, kit = KITS[id];
    const ult = Hero.ultOk(id, r.ult, lv, tiers, o.cleared, r.keepUlt) ? r.ult : defaultUlt(kit);
    return { hero: id, ...(TG.Master7?.awake?.(S, id) ? { awake: true } : {}), tree: Hero.valid(id, r.tree, lv, tiers), ult, chant: r.chant || "ask", tiers, cleared: o.cleared, keep: r.keepUlt };
  };
  // 畫外觀用：回傳美術鍵（ART["draw"+鍵]、ART[鍵小寫+"Stage"／"Icon"／"Top"]）；null＝照舊 ART.hero。主角一律用新外觀；夥伴只有 kit.spec.compArt 的用
  Hero.artKey = h => { const kit = h && KITS[h.id || "knight"]; return kit && kit.art && (h.main || kit.spec.compArt) ? kit.art : null; };
  if (common() && TG.SAVE_MIGRATIONS && !TG.SAVE_MIGRATIONS.includes(Hero.migrate)) TG.SAVE_MIGRATIONS.push(Hero.migrate);

  // ═════════ 機器人（regression 的 botOpts／botAct）
  // 依通關數輪流裝已解鎖的絕招，技能樹照絕招的路線先點主線（不點徽章節點：徽章是加分不是平衡基準）
  Hero.botBuild = function (hid, lv, cleared, includeAdvanced = false) {
    // Keep the original campaign benchmark stable. Expanded simulations opt into all five.
    const kit = kitOrKnight(hid), ults = Hero.ultsUnlocked(kit.id, lv, {}, cleared).filter(u => includeAdvanced || !kit.cfg.ULTS[u].advanced), ult = ults[(cleared | 0) % ults.length] || defaultUlt(kit);
    let order = (kit.spec.botOrder || {})[ult];
    if (!order) { const paths = pathOrder(kit.id), p = kit.cfg.ULT_PATH[ult]; order = paths.includes(p) ? [p].concat(paths.filter(x => x !== p)) : paths; }
    return { tree: Hero.refTree(kit.id, lv, order), ult, chant: "auto", tiers: {}, cleared };
  };
  Hero.botCast = function (s, yes) {
    if (!Hero.ready(s)) return false;
    const kn = State(s), kit = KITS[kn.hero], h = mainOf(s, kn);
    // Keep single-target oath and crosswind on their hero's original timing.
    const targets = kit.cfg.ULTS[kn.ult]?.advanced && kn.ult !== "oath" && kn.ult !== "crosswind"
      ? Hero.advancedTargets(s, h, kn.ult) : null;
    const want = targets
      ? targets.length >= 3 || targets.some(e => isBoss(e) || e.d > s.map.routes[e.r].len * .65)
      : kit.spec.botShouldCast ? kit.spec.botShouldCast(s, h, kn) : (s.enemies.length >= 5 || s.enemies.some(isBoss));
    if (!want) return false;
    const plan = Hero.chantPlan(s), oks = [];
    if (TG.pfOn && TG.pfOn(s) && (s.pfCharge | 0) > 0) {   // 先備戰再守城：用備戰時充好的加強次數（同畫面端 onUlt）
      s.pfCharge--; oks.push(true);   // 一次只用 1 次
    } else if (plan.can) {
      const a = yes(); TG.answerResult(s, a, { kind: "mcq", src: "chant", qk: "fill", try: 1 }); oks.push(a);
      if (a && plan.questions > 1 && TG.qCanAsk(s, "fill", "chant")) { const b = yes(); TG.answerResult(s, b, { kind: "mcq", src: "chant", qk: "fill", try: 1 }); oks.push(b); }
    }
    // c8 溫故詠唱：機器人沒有真的題庫，照開局帶進來的錯題本題數（s.wrongBook）估：還有題＝第 2 題出錯題本，答對就少一題
    const wb = !!(s.stage && (s.stage.c | 0) >= 1 && oks.length >= 2 && (s.wrongBook | 0) - (s._wbUsed | 0) > 0);
    if (wb && oks[1]) s._wbUsed = (s._wbUsed | 0) + 1;
    return !!Hero.cast(s, oks, 0, { wb });
  };

  // ═════════ 局內：開局、每步、受傷、塔（每位主角登錄一個同名外掛；只有「主角是自己」的局面會動作）
  // 封頂（caps：普攻每下 ≤×3、攻速 ≤×2.8、每下×攻速 ≤×5，相對 stats(lv)）要在 gear 等所有 heroStats 之後算 →
  //   第一次開局時才登錄一個排在最後的外掛（此時所有外掛都已載入）
  let capMod = null;
  function ensureCap() {
    if (capMod && TG.MODS.indexOf(capMod) === TG.MODS.length - 1) return;
    if (capMod) TG.MODS.splice(TG.MODS.indexOf(capMod), 1);
    capMod = TG.registerMod({
      name: "heroCap",
      heroStats(st, h, s) {
        const kn = State(s); if (!kn || !isMain(s, h) || (h.id || "knight") !== kn.hero) return st;
        const kit = KITS[kn.hero], CAPS = kit.cfg.CAPS, b = kit.spec.def.stats(h.lv);
        let hit = st.dmg / b.dmg, spd = b.cd / st.cd;
        if (hit > (CAPS.atkHitMulMax || 3)) { hit = CAPS.atkHitMulMax || 3; st.dmg = b.dmg * hit; }
        if (spd > (CAPS.atkSpeedMulMax || 2.8)) { spd = CAPS.atkSpeedMulMax || 2.8; st.cd = b.cd / spd; }
        if (hit * spd > (CAPS.atkSustainMax || 5)) st.dmg = b.dmg * (CAPS.atkSustainMax || 5) / spd;
        return st;
      }
    });
  }
  Hero.ensureCap = ensureCap;
  // 新主角的預設屬性加成（spec.hooks.heroStats 沒給時用）
  Hero.defaultStats = function (st, kn) {
    const M = kn.mods.stat, any = kn.mods.ult.any || {};
    st.hp *= 1 + M.hpMul;
    st.dmg *= 1 + M.dmgAdd;
    st.cd *= M.cdMul; if (kn.hasteT > 0 && any.afterCastHaste) st.cd *= any.afterCastHaste.cdMul;
    st.block += M.block + (kn.guardT > 0 && any.afterCastGuard ? any.afterCastGuard.block || 0 : 0);
    st.regen = (st.regen + M.regenAdd) * M.regenMul;
    st.range += M.rangeAdd || 0;
    if (M.fly) st.fly = true;
    if (M.pierce) st.pierce = Math.max(2, M.pierce);
    return st;
  };
  function registerKitMod(kit) {
    const id = kit.id, spec = kit.spec, X = kit.hooks;
    // 這一局的主角是這位、而且有主角狀態才回傳狀態
    const K = s => { const kn = State(s); return kn && kn.hero === id ? kn : null; };
    const heroOfKit = s => { const h = s && s.heroes && s.heroes[0]; return h && (h.id || "knight") === id ? h : null; };
    TG.registerMod({
      name: id,
      onNewGame(s, opts) {
        let ko = id === "knight" && opts ? opts.knight : null;       // 騎士也認舊名 opts.knight
        if (!ko && opts && opts.kit && (!opts.kit.hero || opts.kit.hero === id)) ko = opts.kit;
        const h = heroOfKit(s);
        if (!ko || !h) return;   // 不帶開局參數的局面（簡報縮圖等拋棄式局面）＝舊流程；不碰任何全域設定
        const cfg = kit.cfg;
        const tiers = ko.tiers && typeof ko.tiers === "object" ? ko.tiers : {};
        const tree = Hero.valid(id, ko.tree || {}, h.lv, tiers);
        let ult = cfg.ULT_IDS.includes(ko.ult) ? ko.ult : defaultUlt(kit);
        if (ko.cleared !== undefined && !Hero.ultOk(id, ult, h.lv, tiers, ko.cleared, ko.keep)) ult = defaultUlt(kit);
        const kn = Object.assign(newState(kit), { hero: id, ult, tree, tiers, chant: cfg.CHANT_MODES.includes(ko.chant) ? ko.chant : "ask" }, spec.initState ? spec.initState(s, ko) : {});
        if (ko.awake === true) kn.awake = true;
        s.hk = kn; if (id === "knight") s.kn = kn;
        State(s);
        h.rage = cfg.RAGE.startOfStage || 0;
        h.maxHp = h.hp = Math.round(spec.def.stats(h.lv).hp * (1 + kn.mods.stat.hpMul));
        ensureCap();
        if (X.onNewGame) X.onNewGame(s, opts, kn, h);
      },
      onStartWave(s) {
        const kn = K(s); if (!kn) return;
        if (kn.livesStart === undefined) kn.livesStart = s.lives;
        kn[kit.own.waveKey] = 0; kn[kit.own.accKey] = 0;
        if (X.onStartWave) X.onStartWave(s, kn);
      },
      onAnswer(s, ok, info) {
        const kn = K(s); if (!kn) return;
        info = info || {};
        const M = kn.mods;
        if (X.onAnswer) X.onAnswer(s, ok, info, kn);
        if (ok && info.src === "chant" && M.rule.chantVuln) { kn.chantVulnT = M.rule.chantVuln.time || 0; kn.chantVuln = M.rule.chantVuln.vuln || 0; }   // 詠唱路線「子句連鎖」（四位共用）
        Hero.addRage(s, Hero.rageFor(s, ok, info), "answer");
        // 營地卡「複習便當」（復仇題）、「越挫越勇」（第二次機會）：答對另外給怒氣（每題合計仍最多 35，由引擎夾住）
        if (ok && info.src !== "chant" && info.src !== "ult" && TG.cardAnswerRage) Hero.addRage(s, TG.cardAnswerRage(s, info, !!(info.try === 2 || info.retry || s.retryNext)), "card");
        if (ok && M.rule.campRage && (info.src === "camp" || info.src === "campReroll") && kn.campWave !== s.wave) {   // 詠唱路線「句型共鳴」
          kn.campWave = s.wave; Hero.addRage(s, M.rule.campRage, "answer");
          if (M.rule.nextCastTierMin) kn.tierMinNext = Math.max(kn.tierMinNext || 0, M.rule.nextCastTierMin);
        }
      },
      heroStats(st, h, s) {
        const kn = K(s); if (!kn || !isMain(s, h) || (h.id || "knight") !== id) return st;
        return X.heroStats ? X.heroStats(st, h, s, kn) : Hero.defaultStats(st, kn);
      },
      enemyMove(s, e, dt) { const kn = X.enemyMove && K(s); if (kn) return X.enemyMove(s, e, kn, dt); },
      enemySpeed(v, e, s) { const kn = X.enemySpeed && K(s); if (kn) return X.enemySpeed(v, e, s, kn); },
      heroBlock(h, e, s) { const kn = X.heroBlock && K(s); if (kn) return X.heroBlock(h, e, s, kn); },
      // 易傷（四位共用 e.knVuln、詠唱路線 chantVuln＋主角自己的 vuln）取最大值、不相加；上限 vulnMax、魔王 vulnMaxBoss
      damageTaken(d, e, s) {
        const kn = K(s); if (!kn) return d;
        if (X.damageTaken) { const r = X.damageTaken(d, e, s, kn); if (r !== undefined) d = r; }
        let v = 0;
        if (e.knVulnT > 0) v = Math.max(v, e.knVuln || 0);
        if (kn.chantVulnT > 0) v = Math.max(v, kn.chantVuln || 0);
        if (spec.vuln) v = Math.max(v, spec.vuln(e, s, kn) || 0);
        if (!v) return d;
        const CAPS = kit.cfg.CAPS;
        return d * (1 + Math.min(v, isBoss(e) ? (CAPS.vulnMaxBoss || 0.2) : (CAPS.vulnMax || 0.35)));
      },
      towerStats(st, tw, s) { const kn = X.towerStats && K(s); if (kn) return X.towerStats(st, tw, s, kn); return st; },
      onSpawn(s, e) { const kn = X.onSpawn && K(s); if (kn) X.onSpawn(s, e, kn); },
      onKill(s, e) { const kn = X.onKill && K(s); if (kn) X.onKill(s, e, kn); },
      onLeak(s, e) { const kn = X.onLeak && K(s); if (kn) X.onLeak(s, e, kn); },
      onSummon(s, sid, power, lv) { const kn = X.onSummon && K(s); if (kn) X.onSummon(s, sid, power, lv, kn); },
      beforeUpdate(s, dt) {
        const kn = K(s); if (!kn) return;
        const h = heroOfKit(s); if (h) { kn._hp0 = h.hp; kn._alive = h.dead <= 0; }
        if (X.beforeUpdate) X.beforeUpdate(s, dt, kn, h);
      },
      afterUpdate(s, dt) {
        const kn = K(s); if (!kn) return;
        const h = heroOfKit(s);
        runQueue(s);
        if (h && X.afterUpdate) X.afterUpdate(s, dt, kn, h, 0);
        // 計時（絕招後效果、詠唱易傷；主角自訂計時欄位放 spec.timers）
        for (const k of ["wallT", "guardT", "hasteT", "critT", "chantVulnT"]) if (kn[k] > 0) kn[k] = Math.max(0, kn[k] - dt);
        for (const k of spec.timers || []) if (kn[k] > 0) kn[k] = Math.max(0, kn[k] - dt);
        for (const e of s.enemies) {
          if (e.knVulnT > 0) e.knVulnT -= dt;
          if (e.hsT > 0) e.hsT -= dt;
          if (e._knArm0 !== undefined) {
            if (e.knArmT > 0) e.knArmT -= dt;
            if (e.knBrkT > 0) e.knBrkT -= dt;
            if (!(e.knArmT > 0) && !(e.knBrkT > 0)) { e.armor = e._knArm0; delete e._knArm0; } else Hero.applyArmor(e);
          }
        }
      },
      botOpts(opts, st, cleared) {
        if (!kit.cfg.BOT) return;
        const main = (opts.heroes && opts.heroes[0] && opts.heroes[0].id) || "knight";
        if (main !== id) return;
        const b = Hero.botBuild(id, opts.heroLv || 1, cleared);
        if (id === "knight") opts.knight = b; else opts.kit = Object.assign({ hero: id }, b);
      },
      botAct(s, yes) { if (K(s)) Hero.botCast(s, yes); }
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = Hero;
})(typeof window !== "undefined" ? window : globalThis);
