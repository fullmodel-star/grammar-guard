/* 三波短局與近兩週的本機學習紀錄。短局不進主線結算。 */
(function (U, T) {
  "use strict";
  const today = () => T.dayKey(new Date());
  const esc = U.esc;
  const gpName = gp => QDB_GP[gp]?.name || "片語";
  function data(S) {
    S.mods ||= {};
    return S.mods.study ||= { days: {}, reward: "" };
  }
  function daily(S) {
    const d = data(S), key = today();
    if (!d.days[key]) {
      d.days[key] = { n:0, ok:0, seconds:0, delayed:0, retained:0, gps:{} };
      const keys = Object.keys(d.days).sort();
      for (const old of keys.slice(0,-28)) delete d.days[old];
    }
    return d.days[key];
  }
  T.onSpacedResult = (S, q, ok, delayed) => {
    if (!delayed) return;
    const day = daily(S);
    day.delayed++;
    if (ok) day.retained++;
  };
  U.add("answer", (q, ok, kind, G, run, info) => {
    if (!q.gp || !QDB_GP[q.gp]) return;
    const day = daily(U.S), pair = day.gps[q.gp] ||= [0,0];
    day.n++; pair[0]++;
    if (ok) { day.ok++; pair[1]++; }
    day.seconds += Math.min(120, Math.max(0, Number(info?.sec) || 0));
    if (G?.sprint && !ok) run.sprintWeak.add(q.gp);
  });
  const percent = (a,b) => b ? Math.round(100*a/b)+"%" : "—";
  function week(S, from) {
    const days = data(S).days, out = { n:0, ok:0, seconds:0, delayed:0, retained:0 };
    const topics = {}, keys = new Set();
    let active = 0;
    for (let i=0, key=from; i<7; i++, key=T.prevDayKey(key)) {
      keys.add(key);
      const day = days[key];
      if (!day) continue;
      if (day.n) active++;
      for (const field in out) out[field] += day[field] || 0;
      for (const [gp,[n,ok]] of Object.entries(day.gps)) {
        const p = topics[gp] ||= { gp, n:0, ok:0 };
        p.n += n; p.ok += ok;
      }
    }
    const badges = Object.entries(S.mods.gear?.bday || {}).filter(([,tiers]) =>
      Object.values(tiers).some(day => keys.has(String(day).replaceAll("-",""))));
    return { ...out, active, topics, badges };
  }
  function report() {
    const now = today();
    let prev = now;
    for (let i=0;i<7;i++) prev = T.prevDayKey(prev);
    const a = week(U.S,now), b = week(U.S,prev);
    const details = [
      ["練習天數", w=>w.active+" 天"],
      ["戰鬥文法題", w=>w.n+" 題"],
      ["首次答對率", w=>percent(w.ok,w.n)],
      ["到期複習答對率", w=>percent(w.retained,w.delayed)+(w.delayed?" ("+w.retained+"/"+w.delayed+")":"")],
      ["答題時間", w=>!w.seconds ? "—" : w.seconds<60 ? Math.ceil(w.seconds)+" 秒" : Math.round(w.seconds/60)+" 分"],
      ["獲新徽章的文法點", w=>w.badges.length+" 項"]
    ];
    const weak = Object.values(a.topics).filter(p=>p.n>=3 && p.ok/p.n<0.8)
      .sort((x,y)=>x.ok/x.n-y.ok/y.n).slice(0,2);
    const tip = weak.length ? "優先練習"+weak.map(p=>"「"+esc(gpName(p.gp))+"」"+p.ok+"/"+p.n).join("、")
      : a.n ? "繼續練習不同句型，隔天再試試看。" : "完成一輪營地答題，就能看到本週的紀錄。";
    return '<section class="study-week"><h3>家長週報</h3><table><thead><tr><th>學習紀錄</th><th>近 7 天</th><th>前 7 天</th></tr></thead><tbody>'+
      details.map(([name,fmt])=>'<tr><th>'+name+'</th><td>'+fmt(a)+'</td><td>'+fmt(b)+'</td></tr>').join("")+
      '</tbody></table>'+(a.badges.length?'<p>新徽章 · '+a.badges.map(([gp])=>esc(gpName(gp))).join("、")+'</p>':'')+
      '<p>'+tip+'</p><small>從本版開始記錄。答題時間依戰鬥作答估算，每題最多計 2 分鐘。到期複習只計間隔至少 24 小時的錯題，— 表示尚無資料。</small>'+
      '<button class="big ghost" data-mm="sprint">三波守城 · 練 6 題</button></section>';
  }

  function deck(run) {
    const picked = [], ids = new Set(), S = U.S;
    run.sprintOrigins = {};
    run.sprintWeak = new Set();
    function take(q, origin) {
      if (!q || !T.kindOk(q,"camp") || ids.has(q.id) || picked.length>=6) return;
      picked.push(q); ids.add(q.id);
      if (origin) { run.sprintOrigins[q.id] = origin; ids.add(origin); }
    }
    for (const item of T.spacedDue(S,QDB)) {
      if (picked.length>=3) break;
      take(item.q,item.id);
    }
    const stats = week(S,today()).topics;
    const weak = Object.values(stats).filter(p=>p.ok<p.n).sort((a,b)=>a.ok/a.n-b.ok/b.n);
    const level = T.STAGES[Math.min(U.cleared(),T.STAGES.length-1)];
    const current = T.stagePool(QDB,level);
    const sample = (list,n) => {
      const pool = list.filter(q=>T.kindOk(q,"camp")&&!ids.has(q.id));
      while (pool.length && n-->0) take(pool.splice(Math.floor(U.rng()*pool.length),1)[0]);
    };
    const maxLv = Math.max(...current.map(r=>r.lv));
    if (weak.length) sample(QDB.filter(q=>q.gp===weak[0].gp && q.lv<=maxLv),2);
    if (!picked.some(q=>T.QK_CARD_OK.includes(q.k))) sample(current.filter(q=>T.QK_CARD_OK.includes(q.k)),1);
    sample(current,6-picked.length);
    if (picked.length<6) sample(T.stagePool(QDB,T.STAGES[0]),6-picked.length);
    return picked;
  }
  function start() {
    const st = {...T.STAGES[0], waves:3, name:"短局守城"};
    U.startStage(st,{sprint:true,heroic:false,prepFirst:true,allowTypes:null});
  }
  U.add("start", (G,run)=>{
    if (!G.sprint) return;
    G.gold += 80;
    run.sprintDeck = deck(run);
  });
  function finish(G,run) {
    const s = U.S, d = data(s), key = today();
    let bonus = "";
    if (G.won && run.qTotal>=6 && run.qRight>=1 && d.reward!==key) {
      d.reward = key; s.hero.xp += 30; T.knightLevelUp(s.hero);
      bonus = "今日短局獎勵 · 英雄經驗 +30";
    } else if (d.reward===key) bonus = "今天已領取短局獎勵";
    else bonus = "守完三波、完成 6 題並首次答對至少 1 題，可得 30 經驗。";
    U.save();
    const el = document.getElementById("ovEnd");
    const topics = [...run.sprintWeak].map(g=>esc(gpName(g))).join("、");
    el.innerHTML = '<div class="end solo '+(G.won?'win':'lose')+'"><div class="end-col"><div class="end-hero"><div class="end-kick">短局守城 · 第 '+G.wave+'／3 波</div>'+
      '<h2>'+(G.won?'守城成功！':'再試一次')+'</h2></div><div class="gg-short-score"><div><b>'+run.qRight+'／'+run.qTotal+'</b>首次答對</div><span>'+bonus+'</span></div>'+
      '<p>'+(topics?'下次練習 · '+topics:G.won?'下次試試不同例句。':'在城門附近蓋塔，攔截最後一波的魔王。')+'</p><small>本局不改變主線星數與關卡進度。</small></div></div>'+
      '<div class="end-btns solo"><button class="big" id="sprintAgain">再練一局</button><button class="big ghost" id="sprintReport">查看週報</button><button class="big ghost" id="sprintHome">主選單</button></div>';
    U.show("ovEnd");
    U.paintResult?.(el,G,run);
    el.querySelector("#sprintAgain").onclick = start;
    el.querySelector("#sprintReport").onclick = U.openReport;
    el.querySelector("#sprintHome").onclick = ()=>{U.show("ovMenu");U.menuInfo();};
  }
  const css = document.createElement("style");
  css.textContent = ".study-week{background:#142339;border:1px solid #354b67;border-radius:16px;padding:16px;margin:14px 0;text-align:left}.study-week h3,.study-week td:first-of-type{color:#ffdb8e}.study-week h3{margin:0 0 8px}.study-week table{width:100%;border-collapse:collapse;font-size:14px}.study-week th,.study-week td{padding:9px 2px;border-bottom:1px solid #32455e;font-weight:500}.study-week tr>*+*{text-align:right}.study-week small{display:block;color:#bacde6;line-height:1.55;margin-bottom:12px}.study-week button{width:100%}";
  document.head.appendChild(css);
  U.sprint = { start, finish, report, week };
  U.add("menu",{label:()=>"短局守城（"+(data(U.S).reward===today()?"今天已完成":"3 波 · 6 題")+"）",icon:"wave",onClick:start});
})(window.TGUI,window.TG);
