// 外掛：stageboss（畫面端）— 關卡魔王與超大魔王的外觀、登場演出、放招提示、敲城門警告、打倒演出、簡報說明（2026-11-25；引擎端 mods/stageboss.js）
// 11-25 晚老闆新規則：魔王（每關最後一波的關卡魔王、每區最後的超大魔王）走到城門會停下來敲城門（約每 2 秒扣 1 命，超大魔王更快），一定要打倒才過關。
//   引擎事件（mods/stageboss.js＋engine.js）：sbGate { e }（魔王第一次停到城門；之後 e.atGate＝true）、sbGateHit { e, n }（敲一下，n＝扣幾命，0＝被擋下）、sbKill { e, super, gold }（魔王被打倒）。
(function () {
  "use strict";
  const U = window.TGUI, TG = window.TG, ART = window.ART;
  if (!U || !TG || !TG.STAGE_BOSS) return;
  const esc = U.esc;
  const nowS = () => (window.performance && performance.now ? performance.now() : Date.now()) / 1000;
  const reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  // 外觀：關卡魔王＝原型怪放大 2 倍＋色調＋王冠；超大魔王＝區域魔王畫大 1.25 倍
  if (ART && ART.defStageBoss) for (const k in TG.STAGE_BOSS) { const d = TG.STAGE_BOSS[k]; if (TG.ENEMIES[d.id]) ART.defStageBoss(d.id, d.base, { color: d.color, scale: d.base === "golem" || d.base === "goblin" ? 1.8 : 2 }); }
  if (ART && ART.superBoss) { const done = {}; for (const st of TG.STAGES) if (st.boss && st.bossType && !done[st.bossType]) { done[st.bossType] = 1; ART.superBoss(st.bossType, 1.25); } }
  // 12-08 三大陸第 2 批：第二大陸 22 隻新魔王換成去背圖（assets/bosses/<img>.webp）；圖沒載到時就是上面程式畫的版本。
  //   長邊：關卡魔王 52、區域大魔王 66；萬花晶龍（s41，身形細長）放大兩級（12-09 戰場上仍太小：82→96）＋紫光；夜霧提燈貓、影鎧騎士、暮影星皇偏暗，身後加淡光才看得清楚
  const IMG_O = { s41: { size: 96, glow: "rgba(215,165,255,A)" }, s42: { glow: "rgba(170,200,255,A)" }, s43: { glow: "rgba(200,170,255,A)" }, s44: { glow: "rgba(210,170,255,A)" } };
  if (ART && ART.imgBoss) for (const k in TG.STAGE_BOSS) {
    const d = TG.STAGE_BOSS[k]; if (!d.img || !TG.ENEMIES[d.id]) continue;
    const o = Object.assign({ size: d.super ? 66 : 52, aura: d.super ? "#ffe07a" : "#ffd75e" }, IMG_O[d.img] || {});
    ART.imgBoss(d.id, "assets/bosses/" + d.img + ".webp", o);
  }
  const quoteOf = type => { for (const k in TG.STAGE_BOSS) { const d = TG.STAGE_BOSS[k]; if (d.id === type) return d; } return null; };

  // 登場橫幅副標用的短句（手感外掛的中央橫幅副標是畫布 11px、不會自動縮字，300 寬內要放得下：控制在 18 個字內）
  const MECH_SHORT = {
    summon: d => "招式：叫小怪，每次叫出 " + (d.n || TG.SB.summonN) + " 隻",
    guard: () => "招式：護盾，張開時塔只打出三成傷害",
    dash: () => "招式：衝刺，突然變兩倍快",
    heal: () => "招式：回血，幫自己和旁邊的怪補血",
    tide: () => "招式：漲潮回血，答對題目打斷",
    sand: () => "招式：流沙困塔，答對題目打斷",
    gust: () => "招式：狂風加速，答對題目打斷",
    crystal: () => "招式：水晶護殼，答對題目打碎",
    shadow: () => "招式：隱身，答對題目就現形"
  };
  // 簡報「最後一波魔王」卡名字下面的招式短句（11-25 試玩：原本的「👑 魔王招式」卡藏在「詳細」最底下、摘要被切成「魔王招式：B」→ 併進這張卡）
  const MECH_BRIEF = {
    summon: d => "叫小怪：每隔一段時間叫出 " + (d.n || TG.SB.summonN) + " 隻",
    guard: () => "護盾：張開 " + TG.SB.guardT + " 秒，這時塔只打出三成傷害",
    dash: () => "衝刺：突然變兩倍快，路的後段要多蓋塔",
    heal: () => "回血：幫自己和旁邊的怪補血，越快打倒越好",
    // 12-09 第二大陸招牌招式：先說會發生什麼，再說怎麼破（邊打邊答＝答對任何一題；先答題守城不出題＝點魔王花能量）
    tide: () => "漲潮：" + TG.SB.sig.tide.T + " 秒內牠和附近的怪一直回血",
    sand: () => "流沙：圈住的塔（最多 " + TG.SB.sig.sand.max + " 座）停火 " + TG.SB.sig.sand.T + " 秒，塔要分散蓋",
    gust: () => "狂風：全場的怪一起變快 " + TG.SB.sig.gust.T + " 秒，路的後段要多蓋塔",
    crystal: () => "晶盾：水晶殼先吃掉一段傷害，打碎才傷得到牠",
    shadow: () => "隱身：" + TG.SB.sig.shadow.T + " 秒內塔和英雄都打不到牠"
  };
  // 招牌招式怎麼破（簡報、蓄力提示共用）
  const breakTxt = () => pfSpan("蓄力時點魔王花 ⚡" + ((TG.energyCost && TG.energyCost("sbBreak", U.G)) || TG.SB.sig.cost) + " 打斷", "蓄力或生效時答對任何一題就打斷");
  // 超大魔王（區域魔王）的招式短句：先答題玩法守城不出題，說法不同（.pfon／.pfoff 由 index.html 依簡報上的「玩法」切換顯示）
  const pfSpan = (on, off) => on === off ? esc(on) : '<span class="pfoff">' + esc(off) + '</span><span class="pfon">' + esc(on) + '</span>';
  const SUPER_BRIEF = {
    be: ["很硬，路的後段多蓋塔、多升級", "會叫出 am／is／are 小怪，點對的那隻才打得傷牠"],
    seal: ["很硬，路的後段多蓋塔、多升級", "會封住塔，答對題目就能解封"],
    hydra: ["會長新頭：過幾秒自己枯掉，有能量可以點牠砍頭", "會長新頭：答對片語題就砍掉它"],
    lich: ["會張冰盾：撐幾秒就被塔磨掉，有能量可以點牠破盾", "會張冰盾：把句子排好就能打破"],
    dragon: ["三個階段，輪流用前面魔王的招式", "三個階段，輪流用前面魔王的招式"]
  };
  // 敲城門的秒數讀引擎（TG.SB.gateEvery／gateEverySuper；mods/stageboss.js），沒有就寫約 2 秒
  const secTxt = v => (Math.round(v * 10) / 10).toString();
  const gateTxt = sup => { const C = TG.SB || {}, v = sup ? (C.gateEverySuper || C.gateEvery) : C.gateEvery;
    return "走到城門會停下來一直敲（約每 " + (v ? secTxt(v) : "2") + " 秒扣 1 命" + (sup && !C.gateEverySuper ? "，敲得更快" : "") + "），一定要打倒牠才過關"; };
  const atGate = e => !!(e && (e.atGate || e.sbAtGate));   // 引擎：e.atGate（停在城門）；e.sbGate 只是「這隻會守城門」的標記
  // index.html 的簡報「會出現的怪 → 最後一波魔王」卡呼叫：回傳放在名字下面的 HTML
  function briefLines(st) {
    if (!st || !st.bossType) return "";
    const b = TG.ENEMIES[st.bossType]; if (!b) return "";
    const d = TG.STAGE_BOSS[st.i] || {}, sup = !!st.boss;
    let mech = "";
    const ms = TG.bossMechs ? TG.bossMechs(st.bossType) : (b.sb ? [b.sb] : []);
    if (ms.length && (!sup || b.superB)) {   // 第二大陸：每招都列；招牌招式寫專屬名字、預告秒數和怎麼破
      const sig = ms.filter(m => TG.SB_SIG && TG.SB_SIG[m]);
      mech = ms.filter(m => MECH_BRIEF[m]).map(m => TG.SB_SIG && TG.SB_SIG[m] ? "⭐「" + esc(TG.sbSkillName(st.bossType, m)) + "」" + esc(MECH_BRIEF[m](d)) : esc(MECH_BRIEF[m](d))).join("<br>");
      if (sig.length) mech += "<br>⏳ 放招前會蓄力 " + TG.SB.sig.windT + " 秒（頭上有倒數圈）：" + breakTxt();
    }
    else if (sup && SUPER_BRIEF[b.mech]) mech = pfSpan(SUPER_BRIEF[b.mech][0], SUPER_BRIEF[b.mech][1]);
    const fly = b.fly ? '<span class="sb-l">🦇 會飛：要用弓箭塔、魔法塔才打得到</span>' : "";
    const lesson = sup && U.bossLesson ? '<span class="sb-l sb-m">決戰前挑戰「' + esc(U.bossLesson[st.r%5]) + '」，最多降低魔王血量 10%</span>' : "";
    return (mech ? '<span class="sb-l sb-m">' + mech + '</span>' : "") + fly + lesson + '<span class="sb-l sb-g">🏰 ' + esc(gateTxt(sup)) + '</span>';
  }

  const FX = { summon: ["叫小怪！", "#ffd75e"], guard: ["護盾！", "#9bd4ff"], dash: ["衝刺！", "#ff9d5c"], heal: ["回血！", "#7fe3b0"] };
  // 招牌招式的顏色與生效時的飄字（12-09）
  const SIGC = { tide: "#6fd3ff", sand: "#f0c070", gust: "#c9f0ff", crystal: "#d8b8ff", shadow: "#b6a8ff" };
  const SIG_ON = { tide: "漲潮回血中", sand: "塔被流沙困住", gust: "狂風！怪變快", crystal: "水晶護殼", shadow: "隱身了" };
  const J = () => U.juice && typeof U.juice.centerBanner === "function" ? U.juice : null;
  // 每區各自的刻印、邊框、血條與招式提示。圖樣以中心為原點，沿用畫布的縮放。
  const seals = [
    ["#ffe69d", "#dc9032", "岩冠", "M-7 -4L-4 0L0 -6L4 0L7 -4L5 4H-5ZM-4 6H4", "點對 am、is、are 小怪", "在路線後段集中火力"],
    ["#adffd2", "#28af79", "時輪", "M-5 -6H5L4 -3L-4 3L-5 6H5L4 3L-4 -3ZM-2 4H2", "答對題目可解除封印", "讓多座塔交叉掩護"],
    ["#eac1ff", "#ad65d6", "蛇牙", "M0 6V-6M-2 -4L0 -6L2 -4M0 4L-6 -1V-4L-3 -2M0 4L6 -1V-4L3 -2", "答對片語題砍掉新頭", "點擊新頭可用能量砍除"],
    ["#bfeaff", "#479fef", "霜晶", "M0 -7V7M-6 -3.5L6 3.5M-6 3.5L6 -3.5M-2 -5L0 -3L2 -5M-2 5L0 3L2 5M-5 0L-3 -2V-4M5 0L3 2V4", "排好句子打破冰盾", "冰盾會消融，也能用能量破盾"],
    ["#ffbb83", "#f05b3b", "龍焰", "M0 -7Q6 -1 5 3Q4 7 0 7Q-7 6 -5 -3L-2 0ZM0 1L2 5H-2Z", "三階段換招，轉換時短暫無敵", "三階段換招，轉換時短暫無敵"]
  ].map(([light, color, label, path, live, prep]) => ({ light, color, label, mark: new Path2D(path), live, prep }));
  let duel = null;
  function insignia(c, seal, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = "round";
    c.fillStyle = "#101729"; c.strokeStyle = seal.color; c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 4 * i + Math.PI / 8; c.lineTo(10 * Math.cos(a), 10 * Math.sin(a));
    }
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = seal.light; c.lineWidth = 1.35; c.stroke(seal.mark); c.restore();
  }
  // 全部五區共用一條血條。依 run.bbY 自動避開魔王與 Be 小怪題目。青白殘量只顯示剛受到的傷害。
  function regionBar(c, e, run, status, statusColor) {
    if (!duel || e !== duel.e) return false;
    const { seal, cuts, pct, tail } = duel, k = ART?.textK || 1;
    const dragon = TG.ENEMIES[e.type].mech === "dragon";
    const alert = pct <= cuts[1], color = e.bm?.ice > 0 ? "#65cefa" : alert ? "#fc665a" : seal.color;
    c.save(); c.globalAlpha = run?.bbA ?? 1;
    c.translate(150, run?.bbY ?? 3); c.scale(k, k);
    roundRect(c, -104, 0, 208, 26, 6); c.fillStyle = "#090f21f2"; c.fill();
    c.strokeStyle = alert ? "#ff907b" : seal.color; c.lineWidth = 1; c.stroke();
    insignia(c, seal, -91, 13, 1);
    c.textBaseline = "middle"; c.textAlign = "left"; c.fillStyle = seal.light; c.font = "bold 10px system-ui,sans-serif";
    c.fillText(TG.ENEMIES[e.type].name + (dragon ? "  " + ["", "Ⅰ", "Ⅱ", "Ⅲ"][e.bm.phase] : ""), -77, 8, 63);
    c.font = "bold 9px system-ui,sans-serif"; c.textAlign = "right"; c.fillStyle = statusColor || "#d7e3f9";
    c.fillText(status || (alert ? "集中攻擊" : ""), 62, 8, 74);
    c.fillStyle = alert ? "#ffb7a4" : "#fff"; c.font = "bold 10px system-ui,sans-serif";
    c.fillText((pct > 0 ? Math.max(1, Math.round(pct * 100)) : 0) + "%", 97, 8);
    c.translate(-77, 15);
    c.fillStyle = "#343349"; c.fillRect(0, 0, 174, 6);
    c.fillStyle = "#d3eaf5"; c.fillRect(0, 0, 174 * tail, 6);
    c.fillStyle = color; c.fillRect(0, 0, 174 * pct, 6);
    c.fillStyle = "#ffffff61"; c.fillRect(0, 0, 174 * pct, 2);
    for (const f of cuts) {
      c.fillStyle = "#090f21"; c.fillRect(174 * f - 1, 0, 2, 6);
      c.fillStyle = pct > f ? seal.light : "#7a8394"; c.fillRect(174 * f - 1, 6, 2, 1.7);
    }
    c.restore(); return true;
  }
  // 前兩區由主畫面呼叫 ART.bossBar。其他關卡交還原本的繪圖函式。
  if (ART?.bossBar) {
    const base = ART.bossBar;
    ART.bossBar = function (ctx, name, f, y, t, opt) {
      if (duel && TG.ENEMIES[duel.e.type].name === name && regionBar(ctx, duel.e, U.run, opt?.sub, opt?.subCol)) return;
      return base.apply(this, arguments);
    };
  }
  // 刻印在地面，角色、怪物及戰術提示都會畫在它上方。掉血越過刻度時才短暫展開。
  U.add("drawGround", (c, G) => {
    if (!duel || duel.e.hp <= 0) return;
    const { e, seal, elapsed } = duel;
    const pulse = reduced ? 0 : Math.max(0, 1 - elapsed / 1.1);
    const radius = Math.min(36, Math.max(20, (ART?.enemySize?.(e.type)?.w || 40) * .46));
    const angle = reduced ? 0 : G.time * .22;
    c.save(); c.translate(e.x, e.y + 5); c.scale(1, .42);
    c.beginPath(); c.ellipse(0, 0, radius, radius, 0, 0, 7); c.fillStyle = "#080a2390"; c.fill();
    c.strokeStyle = seal.light; c.lineWidth = 1.9; c.globalAlpha = .8;
    for (let i = 0; i < 8; i++) {
      const a = angle + i * Math.PI / 4;
      c.beginPath(); c.arc(0, 0, radius, a, a + .58); c.stroke();
    }
    if (pulse) {
      c.globalAlpha = pulse; c.strokeStyle = seal.color; c.lineWidth = 3;
      c.beginPath(); c.arc(0, 0, radius + (1 - pulse) * 18, 0, 7); c.stroke();
    }
    c.restore();
    if (pulse) {
      c.save(); c.globalAlpha = pulse; c.fillStyle = seal.light;
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + .25;
        const x = e.x + Math.cos(a) * (radius + 5), y = e.y + 4 + radius * .42 * Math.sin(a) - (1 - pulse) * (20 + i * 3);
        c.fillRect(x - 1, y - 2, 2, 4); c.fillRect(x - 2, y - 1, 4, 2);
      }
      c.restore();
    }
  });

  // ───── 12-09 招牌招式：「打斷魔王」情境題（qbus prio 1、綁定魔王；答對＝引擎 onAnswer 打斷／解除）
  const breakCost = G => (TG.energyCost && TG.energyCost("sbBreak", G)) || TG.SB.sig.cost;
  const findB = (G, id) => G && G.enemies.find(x => x.id === id);
  function pushBreak(G, ev, nm) {
    const bus = U.qbus; if (!bus || !G) return null;
    const key = ev.eid + ":" + ev.id; if (breaks[key]) return breaks[key];
    breaks[key] = bus.push({
      src: "sbBreak", prio: 1, use: "choice", deadline: G.heroic ? 10 : 12, eid: ev.eid, keepShown: true,   // 12-09 三家評測：魔王離場時，已經顯示的這題不收走（qpanel）
      title: "⚡ 打斷" + (TG.ENEMIES[ev.e.type] || {}).name + "的「" + nm + "」",
      onResult(ok, info) {
        delete breaks[key];
        const e = findB(U.G, ev.eid), can = !!(e && TG.sbCanBreak(U.G, e));
        TG.sbAnswer(U.G, ok, info);
        if (ok && !can) U.toast("招式已經結束了，還是練習到了！");
      },
      onCancel() { delete breaks[key]; }
    });
    return breaks[key];
  }
  U.add("frame", G => {
    // 還在排隊的打斷題：招式已經結束（被別的題打斷、時間到）或魔王不在了 → 撤掉（已經顯示的那題讓玩家答完）
    const bus = U.qbus; if (!bus || !G) return;
    for (const k of Object.keys(breaks)) {
      const e = findB(G, +k.split(":")[0]);
      if ((!e || !TG.sbCanBreak(G, e)) && bus.list().some(x => x.id === breaks[k])) bus.cancel(breaks[k]);
    }
  });
  // 點魔王：蓄力中／生效中可以花能量打斷（先答題守城不出題時的唯一辦法；邊打邊答也可以用）
  U.add("tap", (x, y, G) => {
    if (!G || !TG.sbCanBreak) return false;
    let best = null, bd = 30;
    for (const e of G.enemies) if (TG.sbCanBreak(G, e)) { const d = Math.hypot(e.x - x, e.y + headTop(e) * 0.45 - y); if (d < bd) { bd = d; best = e; } }
    if (!best) return false;
    if (!TG.sbBreakPay(G, best.id)) U.toast("能量不夠（要 ⚡" + breakCost(G) + "）：" + (TG.pfOn && TG.pfOn(G) ? "下一輪備戰多答幾題就有" : "答對題目也能直接打斷"));
    return true;
  });

  // 沒有手感外掛時的備用 DOM 橫幅（2.4 秒）
  let banner = null, bannerT = 0;
  function showBanner(txt, sub, big) {
    const app = document.getElementById("app") || document.body;
    if (!banner) {
      banner = document.createElement("div"); banner.id = "sbBanner"; app.appendChild(banner);
      const css = document.createElement("style"); css.textContent =
        "#sbBanner{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.9);z-index:14;pointer-events:none;text-align:center;padding:10px 16px;border-radius:14px;background:linear-gradient(180deg,rgba(60,12,30,.92),rgba(24,8,20,.92));border:2px solid #e0566a;box-shadow:0 0 24px rgba(224,86,106,.6);color:#ffe2d6;opacity:0;transition:opacity .25s,transform .25s;width:max-content;max-width:86%;box-sizing:border-box}" +
        "#sbBanner.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#sbBanner b{display:block;font-family:var(--serif,serif);font-size:clamp(17px,5.2vw,21px);color:#ffd0a0;letter-spacing:1px;line-height:1.3}" +
        "#sbBanner small{display:block;font-size:13px;margin-top:4px;color:#ffe9d0}#sbBanner.big{border-color:#ffd75e;box-shadow:0 0 34px rgba(255,215,94,.75)}#sbBanner.big b{font-size:clamp(18px,5.6vw,23px);color:#ffe07a}" +
        "@media (prefers-reduced-motion:reduce){#sbBanner{transition:none}}";
      document.head.appendChild(css);
    }
    banner.className = big ? "big" : ""; banner.innerHTML = "<b>" + esc(txt) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "");
    requestAnimationFrame(() => banner.classList.add("on")); bannerT = 2.4;
  }

  // ───── 畫面狀態（真實時間，結算後的打倒演出也照常播）
  let floats = [], rings = [], gateWarn = null, killShow = null, lastLives = null, breakFx = [], windHint = false, breaks = {};
  const gateSeen = new WeakSet();
  const castleXY = G => { const m = G && G.map, e = m && m.end; return e ? { x: e[0], y: Math.min(e[1], 380) } : { x: 150, y: 380 }; };
  const headTop = e => (ART && ART.enemyTop ? ART.enemyTop(e.type) : -34);
  // 放招飄字（11-25 試玩：「叫小怪！」被傷害數字蓋住看不到）：自己畫，深色圓角底、從頭頂上方再往上飄，畫在傷害數字上面
  function addFloat(text, x, y, col, size) { floats.push({ text, x, y, col, size: size || 12, t0: nowS(), T: 1.4 }); if (floats.length > 8) floats.shift(); }
  function healRings(G, e, col) {
    const t0 = nowS(), z = ART && ART.enemySize ? ART.enemySize(e.type) : { w: 40, h: 50, foot: 16 }, fy = e.y + (z.foot || 0);
    rings.push({ x: e.x, y: fy - z.h * 0.45, r0: z.w * 0.35, r1: z.w * 0.9 + 10, t0, T: 0.9, w: 3.5, c: col });
    rings.push({ x: e.x, y: fy - z.h * 0.45, r0: z.w * 0.2, r1: z.w * 0.7 + 6, t0: t0 + 0.18, T: 0.8, w: 2.5, c: col });
    const R = col ? TG.SB.sig.tide.r : (TG.SB && TG.SB.healR) || 60;
    for (const o of G.enemies) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < R) rings.push({ x: o.x, y: o.y - 10, r0: 4, r1: 16, t0: t0 + 0.1, T: 0.7, w: 2, c: col });
    if (rings.length > 24) rings.splice(0, rings.length - 24);
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function pill(ctx, text, x, y, size, col, bg, edge) {
    ctx.font = "900 " + size + "px system-ui,'Microsoft JhengHei',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = ctx.measureText(text).width + size * 1.1, h = size + 8, xx = Math.max(w / 2 + 2, Math.min(298 - w / 2, x));
    y = Math.max(h / 2 + 2, y);   // 12-09：地圖上緣的魔王（剛出場）標籤不要被切掉
    ctx.fillStyle = bg; roundRect(ctx, xx - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.fillStyle = col; ctx.fillText(text, xx, y + 0.5);
  }

  U.add("start", () => { duel=null; const bus = U.qbus; if (bus) for (const k in breaks) bus.cancel(breaks[k]); floats = []; rings = []; gateWarn = null; killShow = null; lastLives = null; bannerT = 0; breakFx = []; windHint = false; breaks = {}; if (banner) banner.classList.remove("on"); });
  U.add("frame", (G, run, real) => {
    if (bannerT > 0 && (bannerT -= real) <= 0 && banner) banner.classList.remove("on");
    lastLives = G.lives;
    if (duel) {
      const d = duel, pct = Math.max(0, Math.min(1, d.e.hp / d.e.maxHp));
      d.elapsed += real;
      d.tail = reduced ? pct : Math.max(pct, d.tail - real * .32);
      if (d.crossed < 2 && pct <= d.cuts[d.crossed]) {
        d.crossed = pct <= d.cuts[1] ? 2 : 1;
        d.elapsed = 0;
      }
      d.pct = pct;
    }
  });
  U.add("end", () => { duel = null; bannerT = 0; if (banner) banner.classList.remove("on"); gateWarn = null; });
  U.add("event", (ev, G, run) => {
    if (ev.k === "sbIntro" && ev.e) {
      const b = TG.ENEMIES[ev.e.type] || {};
      // 有手感外掛：關卡魔王把招式短句併進牠那張「魔王登場」；超大魔王也併成同一張（11-25 試玩小安：第 4 關原本連播兩張約 4.6 秒、蓋住六成地圖）
      const j = J();
      const qd = quoteOf(ev.e.type), say = qd && qd.intro ? "「" + qd.intro + "」" : "";   // 第二大陸新魔王的登場台詞
      if (ev.super) {
        const seal = seals[G.stage.r%5];
        const cuts = b.mech === "dragon" ? TG.BOSSES.CFG.dragon.thr : [2 / 3, 1 / 3];
        duel = { e: ev.e, seal, cuts, elapsed: 0, tail: 1, pct: 1, crossed: 0 };
        const o = { upgrade: true, label: seal.label + "決戰", name: b.name, sub: TG.pfOn?.(G) ? seal.prep : seal.live, col: seal.light, T: 1.85 };
        if (j) {
          j.centerBanner(o);
          // 只改剛生成的那一張，縮短中央遮擋，保留原來的低音和英雄絕招優先權。
          if (j.boss?.kind === "boss" && j.boss.name === b.name) j.boss.T = o.T;
        } else {
          showBanner(b.name + " 來襲！", o.sub, true);
          U.beep(110, .5, "sawtooth", .06);
        }
      } else {
        const d = TG.STAGE_BOSS[G.stage ? G.stage.i : -1] || {}, sub = say || (MECH_SHORT[b.sb] ? MECH_SHORT[b.sb](d) : "");
        if (j) j.centerBanner({ merge: true, name: "魔王「" + b.name + "」", sub, col: "#ffd75e", T: 2.4 });
        else showBanner("魔王「" + b.name + "」登場！", sub, false);
        U.beep(160, .4, "square", .05);
      }
    } else if (ev.k === "sbMech" && ev.e) {
      if (ev.sig) {   // 招牌招式生效：招式名＋效果
        const nm = TG.sbSkillName(ev.e.type, ev.mech);
        addFloat("「" + nm + "」" + (SIG_ON[ev.mech] || ""), ev.e.x, ev.e.y + headTop(ev.e) - 16, SIGC[ev.mech] || "#fff", 12);
        if (ev.mech === "sand") for (const t of G.towers || []) if ((ev.tws || []).includes(t.id)) addFloat("停火！", t.x, t.y - 30, SIGC.sand, 11);
        if (ev.mech === "tide") healRings(G, ev.e, SIGC.tide);
        U.beep(ev.mech === "gust" ? 420 : 240, .25, "sawtooth", .04);
      } else {
        const f = FX[ev.mech];
        if (f) addFloat(f[0], ev.e.x, ev.e.y + headTop(ev.e) - 16, f[1], 12);
        if (ev.mech === "heal") healRings(G, ev.e);
      }
    } else if (ev.k === "sbWind" && ev.e) {
      // 招牌招式蓄力（預告）：頭上倒數圈＋招式名（drawTop），出一題「打斷魔王」情境題；第一次另外跳一句說明
      const nm = ev.sk || TG.sbSkillName(ev.e.type, ev.mech), pf = TG.pfOn && TG.pfOn(G);
      if (!ev.deg) pushBreak(G, ev, nm);
      if (!windHint) { windHint = true; U.toast(TG.ENEMIES[ev.e.type].name + "在蓄力「" + nm + "」！" + (ev.deg ? "點魔王花 ⚡" + breakCost(G) + " 打斷" : "答對題目就能打斷")); }
      else if (ev.deg && !pf) { /* 題量用完：頭上標籤會寫花能量 */ }
      U.beep(300, .18, "triangle", .04); setTimeout(() => U.beep(360, .18, "triangle", .04), 160);
    } else if (ev.k === "sbBreak" && ev.e) {
      const y = ev.e.y + headTop(ev.e) - 16;
      addFloat(ev.phase === "wind" ? "打斷了！牠暈了" : "破解「" + TG.sbSkillName(ev.e.type, ev.mech) + "」！", ev.e.x, y, "#fff3b8", 13);
      breakFx.push({ x: ev.e.x, y: ev.e.y + headTop(ev.e) * 0.5, t0: nowS(), T: 0.7, c: SIGC[ev.mech] || "#fff3b8" });
      [880, 1175].forEach((f, i) => setTimeout(() => U.beep(f, .14, "triangle", .05), i * 70));
    } else if (ev.k === "sbShatter" && ev.e && ev.why === "dmg") {
      addFloat("晶盾被打碎了！", ev.e.x, ev.e.y + headTop(ev.e) - 16, SIGC.crystal, 12);
    } else if (ev.k === "sbReveal" && ev.e && ev.why === "time") {
      addFloat("現形了", ev.e.x, ev.e.y + headTop(ev.e) - 16, "#e6e0ff", 11);
    } else if (ev.k === "sbGate" && ev.e) {
      if (gateSeen.has(ev.e)) return; gateSeen.add(ev.e);
      // 只跳一次（同一局第一次有魔王到城門）；畫在畫布上，不蓋按鈕
      if (!gateWarn || gateWarn.done) gateWarn = { t0: nowS(), T: 2.6, done: false, once: true, e: ev.e };
      U.beep(140, .25, "square", .06); setTimeout(() => U.beep(140, .25, "square", .06), 280);
    } else if (ev.k === "sbGateHit" && ev.e) {
      // 每敲一下：城門跳「咚！−1」；被城堡護盾卡／守護結界擋下＝「擋下了！」
      const c = castleXY(G); addFloat(ev.n > 0 ? "咚！−" + ev.n : "擋下了！", c.x + (ev.e.x < c.x ? 26 : -26), Math.min(c.y, 380) - 18, ev.n > 0 ? "#ffb0a0" : "#bfe6ff", 13);
      if (ev.n > 0) U.beep(95, .12, "square", .05);
    } else if (ev.k === "sbKill" && ev.e) {
      if (duel?.e === ev.e) duel = null;
      const b = TG.ENEMIES[ev.e.type] || {}, sup = !!ev.super, e = ev.e;
      const gold = (ev.gold | 0) || (b.gold | 0);   // 引擎給的打倒獎金（TG.SB.killGold）；沒有就寫牠本身的金幣
      killShow = { t0: nowS(), T: sup ? 2.6 : 1.9, sup, x: e.x, y: e.y + headTop(e) * 0.5, name: b.name || "魔王", gold, bonus: !!ev.gold };
      if (gold) addFloat((ev.gold ? "魔王獎金 +" : "+") + gold + " 金幣", e.x, e.y + headTop(e) - 20, "#ffe07a", sup ? 15 : 13);
      { const qd = quoteOf(e.type); if (qd && qd.defeat) addFloat("「" + qd.defeat + "」", e.x, e.y + headTop(e) - 42, "#fff3d6", 11); }   // 第二大陸：被打倒台詞
      // 打倒魔王常常就是最後一隻怪：結算畫面等演出播完再出來（index.html 讀 run.sbHoldUntil）
      if (run) run.sbHoldUntil = performance.now() + (sup ? 2400 : 1700);
      gateWarn = null;
      const fs = sup ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
      fs.forEach((f, i) => setTimeout(() => U.beep(f, .22, "triangle", .05), i * 90));
    }
  });

  // 12-08 第 2 批：隱身中的魔王只畫淡淡的影子（塔、英雄打不到；答對任何一題現形）；12-09 改成暗影王城的招牌招式「暗影」
  U.add("enemyDraw", (ctx, e, G) => {
    if (!(e.sbStealthT > 0) || !ART || !ART.enemy) return false;
    const t = performance.now() / 1000;
    ctx.save(); ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 6);
    ART.enemy(ctx, e.type, e.x, e.y, t, { id: e.id, boss: true, noBadge: true });
    ctx.restore();
    const hint = TG.pfOn && TG.pfOn(G) || (e.sbSig && e.sbSig.deg) ? "隱身中・點我 ⚡" + breakCost(G) + " 現形" : "隱身中・答對就現形";   // 先答題守城不出題：只能花能量
    ctx.save(); pill(ctx, hint, e.x, e.y + headTop(e) - 8, 9, "#e6e0ff", "rgba(20,14,44,.82)", "#9a8cff"); ctx.restore();
    return true;
  });
  // 護盾、衝刺中：魔王身邊畫一圈（藍＝護盾、橘＝衝刺）。依 ART.enemySize 圈住整隻（腳底＝e.y＋foot，身體中心＝腳底＋b−h/2）
  const lastX = new WeakMap(), dirOf = new WeakMap();   // 衝刺速度線畫在身後：自己記左右方向
  U.add("drawTop", (ctx, G) => {
    const now = reduced ? 0 : performance.now() / 1000, t = nowS();
    // 與既有登場橫幅同步，兩側放同款刻印，不擴大原先的遮蔽範圍。
    const intro = duel && J()?.boss;
    if (intro?.kind === "boss" && intro.name === TG.ENEMIES[duel.e.type].name && !U.heroFx?.busy?.() && !U.knightFx?.busy?.()) {
      const a = Math.min(1, intro.t / .18, Math.max(0, (intro.T - intro.t) / .4));
      ctx.save(); ctx.globalAlpha = a;
      for (const side of [-1, 1]) insignia(ctx, duel.seal, 150 + side * (118 + (reduced ? 0 : 12 * (1 - a))), 185, 1.25);
      ctx.restore();
    }
    drawSig(ctx,G,now,t);
    for (const e of G.enemies) {
      if (!(e.sbGuardT > 0 || e.sbDashT > 0)) continue;
      const z = ART && ART.enemySize ? ART.enemySize(e.type) : { w: 40, h: 50, foot: 16, b: 0 }, bd = ART && ART.ENEMY_DEFS && ART.ENEMY_DEFS[e.type];
      const fy = e.y + (z.foot || 0), bb = bd ? bd.body.b : 0, pul = Math.sin(now * 10) * 1.5;
      ctx.save(); ctx.lineWidth = 2.5;
      if (e.sbGuardT > 0) {
        const cy = fy + bb - z.h / 2, rx = z.w * 0.62 + 6 + pul, ry = z.h * 0.56 + 4 + pul;
        ctx.fillStyle = "rgba(155,212,255,.14)"; ctx.strokeStyle = "rgba(155,212,255,.9)";
        ctx.beginPath(); ctx.ellipse(e.x, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        const px = lastX.get(e); if (px !== undefined && Math.abs(e.x - px) > 0.02) dirOf.set(e, e.x > px ? 1 : -1); lastX.set(e, e.x);
        const rx = z.w * 0.7 + 4 + pul, ry = Math.max(6, z.w * 0.24), dir = dirOf.get(e) || 1;
        ctx.strokeStyle = "rgba(255,157,92,.9)"; ctx.beginPath(); ctx.ellipse(e.x, fy + 1, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,190,120,.75)";
        for (const k of [0.35, 0.65]) { const yy = fy + bb - z.h * k, x0 = e.x - dir * (z.w * 0.55 + 2); ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 - dir * (10 + 4 * Math.sin(now * 14 + k * 9)), yy); ctx.stroke(); }
      }
      ctx.restore();
    }
    // 被流沙困住的塔：腳下沙色漩渦＋停火倒數（12-09；原本 12-08 的紫色「吸能量」）
    for (const tw of G.towers || []) {
      if (!(tw.drainT > 0)) continue;
      ctx.save();
      ctx.globalAlpha = 0.45; ctx.fillStyle = "#c8913a"; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 2, 18, 8, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(255,214,140,.95)"; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const a0 = now * 5 + k * 2.1; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 2, 16 - k * 4, 7 - k * 1.8, 0, a0, a0 + 2.4); ctx.stroke(); }
      pill(ctx, "停火 " + Math.ceil(tw.drainT), tw.x, tw.y - 30, 9, "#ffe2b0", "rgba(60,36,8,.85)", "#f0c070");
      ctx.restore();
    }
    // 回血：綠色光圈（11-25 試玩小明：護盾、衝刺都有圈，只有回血沒有）
    if (rings.length) {
      ctx.save();
      rings = rings.filter(r => t - r.t0 < r.T);
      for (const r of rings) {
        const u = (t - r.t0) / r.T; if (u < 0) continue;
        ctx.globalAlpha = Math.max(0, 1 - u); ctx.strokeStyle = r.c || "#7fe3b0"; ctx.lineWidth = r.w;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u)), 0, 7); ctx.stroke();
        ctx.globalAlpha = 0.18 * Math.max(0, 1 - u); ctx.fillStyle = r.c || "#7fe3b0"; ctx.fill();
      }
      ctx.restore();
    }
    // 魔王在敲城門：城門一圈紅光一直閃（引擎設 e.atGate）
    const gateOn = G.enemies.filter(atGate);
    if (gateOn.length) {
      const c = castleXY(G), p = 0.5 + 0.5 * Math.sin(now * 9), sup = gateOn.some(e => !(TG.ENEMIES[e.type] || {}).sb);
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.25 * p; ctx.fillStyle = "#ff3b3b"; ctx.beginPath(); ctx.arc(c.x, c.y, (sup ? 34 : 30) + 4 * p, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.7 + 0.3 * p; ctx.strokeStyle = "#ff8a8a"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y, (sup ? 40 : 34) + 6 * p, 0, 7); ctx.stroke();
      ctx.restore();
    }
    // 敲城門警告：只跳一次，畫在城門上方（不蓋按鈕；2.6 秒）
    if (gateWarn && !gateWarn.done) {
      const u = (t - gateWarn.t0) / gateWarn.T;
      if (u >= 1) gateWarn.done = true;
      else {
        const c = castleXY(G), a = Math.min(1, u / 0.08, (1 - u) / 0.15), y = Math.max(44, Math.min(330, gateWarn.e ? gateWarn.e.y + headTop(gateWarn.e) - 26 : c.y - 70))   /* 畫在魔王頭頂上方，不蓋住魔王 */, sh = reduced ? 0 : Math.sin(t * 40) * 1.5 * Math.max(0, 1 - u * 3);
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(90,8,16,.92)"; roundRect(ctx, 22 + sh, y - 17, 256, 34, 9); ctx.fill();
        ctx.strokeStyle = "#ff6a6a"; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = "900 14px system-ui,'Microsoft JhengHei',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 3; ctx.strokeStyle = "#2a0006"; ctx.strokeText("魔王在敲城門！快打倒牠！", 150 + sh, y + 0.5);
        ctx.fillStyle = "#ffe2d6"; ctx.fillText("魔王在敲城門！快打倒牠！", 150 + sh, y + 0.5);
        ctx.restore();
      }
    }
    // 放招飄字、金幣飄字：深色圓角底＋往上飄（畫在傷害數字上面）
    if (floats.length) {
      floats = floats.filter(f => t - f.t0 < f.T);
      for (const f of floats) {
        const u = (t - f.t0) / f.T, a = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
        ctx.save(); ctx.globalAlpha = Math.max(0, a);
        pill(ctx, f.text, f.x, Math.max(16, f.y - (reduced ? 0 : 16 * (1 - (1 - u) * (1 - u)))), f.size, f.col, "rgba(10,14,32,.88)", f.col);
        ctx.restore();
      }
    }
    // 打倒魔王：金光爆開＋大字（超大魔王更大、更久）
    if (killShow) {
      const k = killShow, u = (t - k.t0) / k.T;
      if (u >= 1) killShow = null;
      else {
        const a = Math.min(1, u / 0.08, (1 - u) / 0.2), R = (k.sup ? 70 : 50) * (reduced ? .75 : 0.4 + 0.6 * Math.min(1, u / 0.35));
        ctx.save();
        ctx.globalAlpha = 0.5 * a; ctx.fillStyle = "#ffd75e"; ctx.beginPath(); ctx.arc(k.x, k.y, R, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.9 * a; ctx.strokeStyle = "#fff3b8"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(k.x, k.y, R * 1.25, 0, 7); ctx.stroke();
        if (!reduced) { ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6 + u * 1.2, r0 = R * 0.9, r1 = R * (1.4 + 0.3 * Math.sin(i * 2.3)); ctx.beginPath(); ctx.moveTo(k.x + Math.cos(an) * r0, k.y + Math.sin(an) * r0); ctx.lineTo(k.x + Math.cos(an) * r1, k.y + Math.sin(an) * r1); ctx.stroke(); } }
        // 大字：畫面中線，上下置中於地圖 40% 處
        const pop = reduced ? 1 : 1 + 0.35 * Math.max(0, 1 - u / 0.12), fs = (k.sup ? 30 : 24) * pop, y = 150;
        ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(40,24,4,.85)"; roundRect(ctx, 14, y - fs * 0.9, 272, fs * 1.8 + (k.sup ? 14 : 12), 12); ctx.fill();
        ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = "900 " + fs.toFixed(1) + "px system-ui,'Microsoft JhengHei',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const big = k.sup ? "打倒超大魔王！" : "打倒魔王！";
        ctx.lineWidth = 5; ctx.strokeStyle = "#3a1c00"; ctx.strokeText(big, 150, y); ctx.fillStyle = "#ffe07a"; ctx.fillText(big, 150, y);
        ctx.font = "bold " + (k.sup ? 13 : 12) + "px system-ui,'Microsoft JhengHei',sans-serif"; ctx.fillStyle = "#fff3d6";
        ctx.fillText(k.name + (k.gold ? (k.bonus ? "　獎金 +" : "　+") + k.gold + " 金幣" : ""), 150, y + fs * 0.62 + 6, 260);
        ctx.restore();
      }
    }
  });
  // ───── 招牌招式的畫面：蓄力倒數圈＋招式名（預告）、流沙預告圈、漲潮水波、狂風風線、晶盾、打斷爆光
  function drawSig(ctx, G, now, t) {
    const pf = TG.pfOn && TG.pfOn(G);
    // 狂風：全場斜向風線（風停就不畫）
    if (G.sbGustT > 0 && !reduced) {
      ctx.save(); ctx.strokeStyle = "rgba(220,245,255,.55)"; ctx.lineWidth = 1.6;
      for (let i = 0; i < 14; i++) { const y = (i * 29 + now * 40) % 400, x = ((i * 83 + now * 260) % 360) - 30; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26, y - 6); ctx.stroke(); }
      ctx.restore();
      for (const e of G.enemies) { ctx.save(); ctx.strokeStyle = "rgba(200,240,255,.8)"; ctx.lineWidth = 1.5; for (const k of [-4, 3]) { ctx.beginPath(); ctx.moveTo(e.x - 14, e.y + k - 6); ctx.lineTo(e.x - 24, e.y + k - 4); ctx.stroke(); } ctx.restore(); }
    }
    for (const e of G.enemies) {
      const w = e.sbWind, top = headTop(e), cy = e.y + top * 0.45;
      if (e.sbTideT > 0) {   // 漲潮：腳下藍色水波一圈圈往外
        ctx.save(); const R = TG.SB.sig.tide.r;
        for (let k = 0; k < 2; k++) { const u = ((now * 0.8 + k * 0.5) % 1); ctx.globalAlpha = 0.5 * (1 - u); ctx.strokeStyle = SIGC.tide; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(e.x, e.y + 6, R * u, R * u * 0.42, 0, 0, 7); ctx.stroke(); }
        ctx.restore();
      }
      if (e.sbCrystal > 0) {   // 晶盾：六角水晶殼＋剩多少（外圈）
        const R = Math.max(22, -top * 0.62), f = e.sbCrystal / (e.sbCrystalMax || 1);
        ctx.save(); ctx.fillStyle = "rgba(205,170,255,.22)"; ctx.strokeStyle = "#ecdcff"; ctx.lineWidth = 2;
        ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, px = e.x + Math.cos(a) * R, py = cy + Math.sin(a) * R; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = SIGC.crystal; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(e.x, cy, R + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke();
        ctx.restore();
      }
      if (!w) continue;
      const col = SIGC[w.m] || "#fff", u = 1 - w.t / w.T, R = Math.max(22, -top * 0.6) + 4;
      ctx.save();
      // 流沙預告：要被困住的塔腳下畫虛線圈（告訴玩家「這幾座塔要被困」）
      if (w.m === "sand") for (const tw of G.towers || []) if ((w.tw || []).includes(tw.id)) {
        const blink = 0.6 + 0.4 * Math.sin(now * 10);
        ctx.setLineDash([6, 5]); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;   // 魔王 → 目標塔的虛線（看得出是牠要困這座）
        ctx.beginPath(); ctx.moveTo(e.x, cy); ctx.lineTo(tw.x, tw.y - 6); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 0.25 + 0.2 * blink; ctx.fillStyle = "#c8913a"; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 2, 22, 10, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = blink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 2, 22, 10, 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1; pill(ctx, "⚠ 要被困住", tw.x, tw.y - 32, 9, "#ffe2b0", "rgba(60,36,8,.9)", col);
      }
      // 漲潮預告：回血範圍
      if (w.m === "tide") { ctx.setLineDash([6, 5]); ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(e.x, e.y + 6, TG.SB.sig.tide.r, TG.SB.sig.tide.r * 0.42, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
      // 魔王身上：底圈＋倒數弧（滿了就放招）
      ctx.fillStyle = "rgba(10,14,32,.25)"; ctx.beginPath(); ctx.arc(e.x, cy, R, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x, cy, R, 0, 7); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u); ctx.stroke();
      ctx.restore();
      ctx.save();
      // 一行兩段：招式名＋倒數（招式色）、怎麼破（金色）；剛出場在地圖上緣時改畫在腳下，不被上緣和魔王血條蓋住
      const ly = e.y + top - 10 < 34 ? e.y + 38 : e.y + top - 10;
      pill(ctx, "「" + TG.sbSkillName(e.type, w.m) + "」" + Math.ceil(w.t) + " 秒後放招", e.x, ly - 15, 10, col, "rgba(10,14,32,.92)", col);
      pill(ctx, w.deg || pf ? "點牠 ⚡" + breakCost(G) + " 打斷" : "答對題目就打斷！", e.x, ly + 1, 10, "#fff3b8", "rgba(40,24,4,.92)", "#ffd75e");
      ctx.restore();
    }
    // 打斷：金白色爆光
    if (breakFx.length) {
      breakFx = breakFx.filter(b => t - b.t0 < b.T);
      for (const b of breakFx) { const u = (t - b.t0) / b.T; ctx.save(); ctx.globalAlpha = 1 - u; ctx.strokeStyle = b.c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, 14 + 30 * u, 0, 7); ctx.stroke();
        if (!reduced) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a) * (18 + 20 * u), b.y + Math.sin(a) * (18 + 20 * u)); ctx.lineTo(b.x + Math.cos(a) * (28 + 26 * u), b.y + Math.sin(a) * (28 + 26 * u)); ctx.stroke(); }
        ctx.restore(); }
    }
  }
  window.TGSB = { showBanner, briefLines, gateTxt, regionBar, pushBreak, get breaks() { return breaks; } };
})();
