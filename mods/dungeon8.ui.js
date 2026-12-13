// Two practice rooms and a local Monday-to-Sunday expedition.
(function (W, U, R) {
  "use strict";
  if (!U || !R || !W.TG) return;
  const esc = U.esc;
  const modes = {
    weekly: {name:"每週遠征", kinds:["fill","fix","order","fill","fix","order"], chest:"star"},
    fix: {name:"錯咒工坊", kinds:Array(4).fill("fix"), chest:"silver"},
    order: {name:"星階迴廊", kinds:Array(4).fill("order"), chest:"silver"}
  };
  const themes = [
    ["時光之塔", [1,2,3,4,5,11,25,26]],
    ["迷霧森林", [6,7,8,9,10,14,22,23]],
    ["月影圖書館", [15,16,17,18,19,20,21,24]],
    ["回聲山谷", [12,13,27,28,29,30,31,32,33,34,35]]
  ];
  const byId = new Map(QDB.map(q=>[q.id,q]));
  const pool = QDB.filter(q=>q.gp && q.zh && (q.k==="order" ? TG.orderable(q)
    : q.o?.length>=2 && (q.k==="fix" ? TG.fixIndex(q)>=0 : (!q.k || q.k==="fill") && q.q.includes("___"))));
  function monday() {
    const date = R.today();
    return R.addDays(date, -((new Date(date+"T12:00:00").getDay()+6)%7));
  }
  const serial = week=>Math.floor(Date.parse(week)/604800000);
  const key = (mode,week)=>"d8:"+mode+":"+week;
  const obj = x=>x && typeof x==="object" && !Array.isArray(x);
  function state() {
    const m = U.S.mods ||= {};
    if (!obj(m.dungeon8)) m.dungeon8 = {};
    const d = m.dungeon8;
    if (!obj(d.runs)) d.runs = {};
    if (!obj(d.wins)) d.wins = {};
    return d;
  }
  // Independent rooms share the reward ledger but each keeps its own current turn.
  function current(mode, week) {
    const r = state().runs[mode];
    if (!obj(r) || (mode==="weekly" && r.week!==week) || !Number.isInteger(r.seed) ||
        !Array.isArray(r.ids) || r.ids.length!==modes[mode].kinds.length ||
        !Array.isArray(r.results) || r.results.length>r.ids.length ||
        !r.ids.every((id,i)=>(byId.get(id)?.k || (byId.has(id)?"fill":""))===modes[mode].kinds[i]) ||
        !r.results.every(x=>obj(x) && typeof x.ok==="boolean")) return null;
    return r;
  }
  function start(mode, week) {
    const config = modes[mode], prior = current(mode,week);
    const seed = mode==="weekly" ? (prior ? prior.seed+1 : serial(week)*101) : Math.floor(Math.random()*1e9);
    const rng = TG.mulberry(seed), ids = [], used = new Set();
    const theme = themes[serial(week)%themes.length][1];
    const limit = Math.min(5,2+Math.floor(U.cleared()/6));
    for (const kind of config.kinds) {
      let candidates = pool.filter(q=>(q.k||"fill")===kind && !ids.includes(q.id));
      const themed = candidates.filter(q=>theme.includes(Number(q.gp.slice(1))));
      if (mode==="weekly" && themed.length) candidates = themed;
      const easy = candidates.filter(q=>q.lv<=limit);
      if (easy.length) candidates = easy;
      const fresh = candidates.filter(q=>!used.has(q.gp) && !prior?.ids.includes(q.id));
      if (fresh.length) candidates = fresh;
      const q = candidates[Math.floor(rng()*candidates.length)];
      ids.push(q.id); used.add(q.gp);
    }
    state().runs[mode] = {week,seed,ids,results:[],picked:[]};
    U.save(); play(mode,week);
  }
  const count = r=>r.results.filter(x=>x.ok).length;
  const won = (m,w)=>state().wins[key(m,w)]===1;
  function status() {
    const w=monday(), r=current("weekly",w);
    return won("weekly",w) ? "本週遠征已通關" : "每週遠征 · "+(r?.results.length||0)+" / 6";
  }
  // Keep unclaimed wins across week boundaries if the existing inventory is full.
  function collect() {
    const d = state(), loot=U.loot.data();
    let n = 0;
    for (const k of Object.keys(d.wins)) {
      const match = /^d8:(weekly|fix|order):(\d{4}-\d\d-\d\d)$/.exec(k);
      if (!match || d.wins[k]!==1 || loot.got[k]) continue;
      const m = modes[match[1]];
      if (TG.LOOT.grant(loot,m.chest,m.name+" · "+match[2],k)) n++;
    }
    if (n) U.save();
    return n;
  }
  const panel = document.createElement("dialog");
  panel.id="dungeon8"; panel.setAttribute("aria-labelledby","d8heading");
  document.body.append(panel);
  panel.addEventListener("keydown",e=>e.stopPropagation());
  panel.addEventListener("close",()=>{
    if (panel.open) return;
    U.show("ovMenu"); U.hall7?.refresh();
    document.getElementById("bDungeon8")?.focus({preventScroll:true});
  });
  const btn=(action,text,cls="")=>'<button type="button" data-d8="'+action+'" class="'+cls+'">'+text+'</button>';
  function draw(title,body,action,inside=false) {
    panel.classList.toggle("d8-playing",inside && body.includes("d8-between"));
    panel.innerHTML='<header>'+(inside?btn("back","‹ 副本"):'<span aria-hidden="true">✦</span>')+
      '<strong id="d8heading">'+title+'</strong>'+btn("close","關閉")+'</header><main>'+body+'</main>';
    panel.scrollTop=0;
    for (const b of panel.querySelectorAll("[data-d8]")) b.onclick=()=>{
      if (!panel.open || !panel.contains(b)) return;
      const a=b.dataset.d8;
      if (a==="close") panel.close();
      else if (a==="back") open();
      else action(a);
    };
  }
  function open() {
    if (!panel.open) { panel.showModal(); U.show(null); }
    const week=monday(), added=collect(), loot=U.loot.data();
    const pending=Object.keys(state().wins).some(k=>state().wins[k]===1 && !loot.got[k]);
    const cards=Object.entries(modes).map(([m,c])=>{
      const r=current(m,week), len=c.kinds.length, n=r?.results.length||0;
      const done=n===len && !r.feedback, win=won(m,week);
      const label=done?"查看成果":r?.feedback?"繼續看解析":r?"接續挑戰":"進入副本";
      const brief=m==="weekly"?"填空、改錯、排句各兩題":m==="fix"?"修復句子中標出的錯誤":"點選字塊，排出完整句子";
      return '<section class="d8-card '+m+'"><canvas data-chest="'+c.chest+'" width="112" height="112" aria-hidden="true"></canvas><small>'+(m==="weekly"?"本週主題 · "+themes[serial(week)%themes.length][0]:"常駐副本")+
        '</small><h2>'+c.name+'</h2><p>'+brief+'。答對 '+(len-1)+' / '+len+' 題過關。</p><div class="d8-between"><b>'+
        (win?"本週已通關":"本週首勝")+' · '+TG.LOOT.CHESTS[c.chest].name+'</b><span>'+n+' / '+len+'</span></div>'+
        btn(m,label+"　›","d8-main")+'</section>';
    }).join("");
    draw("特殊副本",'<p>'+week.slice(5)+' 至 '+R.addDays(week,6).slice(5)+'　每週一更新遠征與獎勵</p>'+
      (added?'<p role="status">已補發 '+added+' 個寶箱。</p>':"")+
      (pending?'<p role="status">'+(TG.LOOT.missing(loot).length?"背包已滿，開箱後再回來補領。":"收藏已齊全，保留領獎資格。")+'</p>':"")+cards,
      m=>{ if(monday()!==week) return open(); current(m,week)?play(m,week):start(m,week); });
    for (const cv of panel.querySelectorAll("[data-chest]")) {
      if (W.ART?.chestIcon) W.ART.chestIcon(cv,cv.dataset.chest,0,0);
      else cv.remove();
    }
  }
  function play(mode,week) {
    const r=current(mode,week), cfg=modes[mode];
    if (!r || monday()!==week) return open();
    const total=r.ids.length, i=r.results.length-Number(!!r.feedback);
    if (i===total) {
      const passed=count(r)>=total-1;
      const delivered=U.loot.data().got[key(mode,r.week)];
      const reward=TG.LOOT.CHESTS[cfg.chest].name;
      const summary=passed ? delivered ? reward+"已放入收藏背包，每週限領一次。" : "獎勵已保留，回到副本頁可查看。" : "再挑戰一次，答對 "+(total-1)+" 題即可過關。";
      const review=r.ids.map((id,j)=>r.results[j].ok?"":'<p>'+esc(TG.qFull(byId.get(id)))+'<br><small>'+esc(byId.get(id).e)+'</small></p>').join("");
      draw(cfg.name,'<section class="d8-card"><small>首答正確 '+count(r)+' / '+total+'</small><h2>'+(passed?"封印解除":"還差 "+(total-1-count(r))+" 題")+
        '</h2><p>'+summary+'</p>'+btn("again","再挑戰一輪","d8-main")+btn("back","回到副本列表")+review+'</section>',
        ()=>monday()===week?start(mode,week):open(),true);
      return;
    }
    if (mode!=="weekly" && !r.feedback) r.week=week;
    const q=byId.get(r.ids[i]), rng=TG.mulberry(r.seed+i+31);
    const order=q.k==="order"?TG.makeOrder(q,rng):null;
    const choices=order ? order.shuffled : q.o.map((_,idx)=>idx);
    if (!order) for(let j=choices.length-1;j>0;j--){const k=Math.floor(rng()*(j+1));[choices[j],choices[k]]=[choices[k],choices[j]]}
    if (!Array.isArray(r.picked) || !r.picked.every(x=>Number.isInteger(x)&&x>=0&&x<choices.length) || new Set(r.picked).size!==r.picked.length) r.picked=[];
    const words=()=>r.picked.map(j=>choices[j]);
    function answer(ok,text) {
      if (r.feedback || r.results.length!==i) return;
      r.results.push({ok,text}); r.feedback=true; r.picked=[];
      const S=U.S;
      TG.noteSeen?.(S,q.id);
      R.onAnswer(S,q.id,ok);
      if (!ok) { S.wrongQ ||= {}; S.wrongQ[q.id]=1; }
      W.TGPARENT?.logAnswer(q,ok);
      TG.Master7.record(S,q.gp,ok);
      if (r.results.length===total && count(r)>=total-1) {
        state().wins[key(mode,r.week)]=1;
        collect();
      }
      U.save(); play(mode,week);
    }
    const prompt=order?"依中文排出句子":q.k==="fix"?"換掉標出的錯字":"選出正確填法";
    const idx=q.k==="fix"?TG.fixIndex(q):-1;
    const sentence=idx<0?esc(q.q):esc(q.q.slice(0,idx))+"<mark>"+esc(q.q.slice(idx,idx+q.bad.length))+"</mark>"+esc(q.q.slice(idx+q.bad.length));
    const label='<div class="d8-between"><span>第 '+(i+1)+' / '+total+' 題</span><b>答對 '+count(r)+' 題</b></div>';
    let body=label+'<section class="d8-card"><small>'+esc(QDB_GP[q.gp].name)+'</small>';
    const result=r.results[i];
    if (result) {
      body+='<h2 role="status">'+(result.ok?"答對了":"一起修正")+'</h2>'+(result.ok?"":'<p>你的答案　'+esc(result.text)+'</p>')+
        '<p class="d8-stem" lang="en">'+esc(TG.qFull(q))+'</p><p>'+esc(q.zh)+'</p><p>'+esc(q.e)+'</p>'+
        btn("next",i===total-1?"查看成果":"下一題","d8-main");
    } else {
      body+='<h2>'+prompt+'</h2>'+(order?"":'<p class="d8-stem" lang="en">'+sentence+'</p>')+'<p>'+esc(q.zh)+'</p>';
      if (order) body+='<p class="d8-stem" aria-live="polite" lang="en">'+esc(words().join(" ")||"___")+esc(order.tail||"")+'</p>';
      body+='<div class="d8-'+(order?"tiles":"opts")+'">'+choices.map((v,j)=>order&&r.picked.includes(j)?"":btn(String(j),esc(order?v:q.o[v]))).join("")+'</div>';
      if (order && r.picked.length) body+=btn("undo","撤回一字")+(r.picked.length===choices.length?btn("check","確認語序","d8-main"):"");
    }
    draw(cfg.name,body+"</section><small>進度自動儲存，可中途離開。</small>",a=>{
      if (monday()!==week) return open();
      if (a==="next") {
        r.feedback=false; U.save(); play(mode,week);
        if (W.TGPARENT?.tryRemind("between")) panel.close();
      } else if (!order) answer(choices[+a]===0,q.o[choices[+a]]);
      else if (a==="check") answer(TG.orderAccepts(order,words()),words().join(" "));
      else {
        if (a==="undo") r.picked.pop(); else r.picked.push(+a);
        U.save(); play(mode,week);
      }
    },true);
  }
  W.Dungeon8={open,status};
})(window,window.TGUI,window.TGSRS);
