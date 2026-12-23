(function(U,T,M){
  "use strict";
  const esc=U.esc, heroes={knight:"文法騎士",elf:"疾風弓手",mage:"冰雪法師",sylph:"森林精靈"};
  const names={knight:"時態",elf:"修飾",mage:"句型",sylph:"名詞與問句"};
  const ids=Object.keys(heroes);
  const menu=document.createElement("div");
  menu.id="hall7Menu";
  menu.innerHTML='<button id="bAwake7"><b>英雄覺醒</b><small></small></button><button id="bDungeon8"><b>副本與週挑戰</b><small></small></button>';
  document.getElementById("bEndless").before(menu);
  const panel=document.createElement("dialog");
  panel.id="hall7";panel.setAttribute("aria-label","英雄覺醒");
  document.body.appendChild(panel);
  let hero,practice;
  function refresh(){
    const S=U.S;
    menu.querySelector("#bAwake7 small").textContent=ids.filter(id=>M.awake(S,id)).length+" / 4 覺醒 · "+ids.reduce((n,id)=>n+M.count(S,id),0)+" / 35 精通";
    menu.querySelector("#bDungeon8 small").textContent=window.Dungeon8?.status()||"每週新挑戰";
  }
  function view(html){
    panel.innerHTML='<header><button data-do="back">'+(practice?"‹ 回到覺醒":"‹ 主畫面")+'</button><b>'+heroes[hero]+'</b><button data-do="exit" aria-label="關閉">×</button></header><main>'+html+'</main>';
    panel.scrollTop=0;
    if(!panel.open)panel.showModal();
    panel.querySelector("main").setAttribute("tabindex","-1");
    panel.querySelector("main").focus({preventScroll:true});
  }
  function render(){
    practice=null;
    const S=U.S, info=T.Hero.awakeInfo(hero), count=M.count(S,hero), ready=M.awake(S,hero);
    const tabs=ids.map(id=>'<button data-hero="'+id+'" aria-pressed="'+(id===hero)+'">'+heroes[id].slice(-2)+'<small>'+ (M.awake(S,id)?"已覺醒":M.count(S,id)+" / 2")+'</small></button>').join("");
    const list=M.schools[hero].map(gp=>{
      const bits=M.history(S,gp);
      return '<button class="lesson7" data-gp="'+gp+'"><span>'+esc(QDB_GP[gp].name)+'</span><small>'+(bits==="seal"?"✓ 已精通":bits?bits.replaceAll("0","○").replaceAll("1","●")+"　續練":"練習")+' ›</small></button>';
    }).join("");
    view('<nav>'+tabs+'</nav><section class="skill7"><small>第三階絕招　／　'+(ready?"已覺醒":"精通 "+count+" / 2 項")+'</small><h2>'+esc(info.name)+'</h2><p>'+esc(info.desc)+'</p><p>'+esc(info.trigger)+'</p></section>'+
      '<h3>'+names[hero]+' · 精通任兩項即可覺醒</h3><p>同一文法最近 5 題答對 4 題即可永久精通。冒險、每日五題與副本都能累積。● 答對　○ 再練</p>'+list+
      '<section class="bond7"><b>召喚獸羈絆</b><p>'+esc(T.bond7?.(S)||"帶召喚獸出戰，累積進化經驗。")+'</p></section>');
  }
  function shuffle(arr){
    for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
    return arr;
  }
  function start(gp){
    const available=QDB.filter(q=>q.gp===gp&&(!q.k||q.k==="fill")&&q.o?.length>=2&&q.q.includes("___"));
    const level=Math.min(5,2+Math.floor(U.cleared()/6));
    const suitable=available.filter(q=>q.lv<=level);
    const pool=suitable.length>=5?suitable:available;
    if(pool.length<5)return;
    practice={gp,queue:shuffle(pool).slice(0,5),index:0,score:0};
    ask();
  }
  function ask(){
    const p=practice,q=p.queue[p.index];
    p.answered=false;
    view('<small>文法精通　／　'+esc(QDB_GP[p.gp].name)+'　'+(p.index+1)+' / 5</small><h2 lang="en">'+esc(q.q)+'</h2><p>'+esc(q.zh||"")+'</p><div class="opts7">'+shuffle(q.o.map((o,i)=>'<button lang="en" data-answer="'+i+'">'+esc(o)+'</button>')).join("")+'</div><div role="status" class="feedback7"></div>');
  }
  function answer(btn){
    const p=practice;
    if(!p||p.answered)return;
    p.answered=true;
    const q=p.queue[p.index],ok=btn.dataset.answer==="0",S=U.S;
    if(ok)p.score++;
    const r=M.record(S,p.gp,ok);
    T.noteSeen?.(S,q.id);
    window.TGSRS?.onAnswer(S,q.id,ok);
    window.TGPARENT?.logAnswer(q,ok);
    if(!ok){S.wrongQ||={};S.wrongQ[q.id]=1}
    U.save();refresh();
    panel.querySelectorAll("[data-answer]").forEach(b=>{
      b.disabled=true;
      if(b.dataset.answer==="0")b.classList.add("good7");
      else if(b===btn)b.classList.add("miss7");
    });
    const last=p.index===4,fb=panel.querySelector(".feedback7");
    fb.innerHTML='<b>'+(ok?"答對了":"正解是 "+esc(q.o[0]))+'</b><p>'+esc(q.e||QDB_GP[p.gp].rule)+'</p>'+
      (r?.pass?'<p class="seal7">'+(r.unlocked?heroes[hero]+"已覺醒！下次出戰生效。":"這項文法已精通！")+'</p>':"")+
      (last?'<p>本輪答對 '+p.score+' / 5 題</p>':"")+'<button data-do="'+(last?"back":"next")+'">'+(last?"查看精通進度":"下一題 ›")+'</button>';
    fb.querySelector("button").focus({preventScroll:true});
    fb.scrollIntoView({block:"nearest"});
  }
  panel.onclick=e=>{
    const b=e.target.closest("button");if(!b||b.disabled)return;
    const d=b.dataset;
    if(d.do==="exit")panel.close();
    else if(d.do==="back")practice?render():panel.close();
    else if(d.hero){hero=d.hero;render()}
    else if(d.gp)start(d.gp);
    else if(d.answer!=null)answer(b);
    else if(d.do==="next"&&practice?.answered){practice.index++;ask()}
  };
  panel.addEventListener("keydown",e=>e.stopPropagation());
  panel.onclose=refresh;
  menu.querySelector("#bAwake7").onclick=()=>{hero=T.Hero.cur(U.S)||"knight";render()};
  menu.querySelector("#bDungeon8").onclick=()=>window.Dungeon8.open();
  U.hall7={refresh};
  U.add("answer",(q,ok)=>{if(q?.gp)M.record(U.S,q.gp,!!ok)});
  refresh();
})(window.TGUI,TG,TG.Master7);
