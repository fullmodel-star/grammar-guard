// 每日五題。選擇題沿用錯題本與驗收，手打題按文法點追蹤。
(function(W,U,R){
  "use strict";
  if(!U||!R||!W.TGTransfer5||!W.TGMilestones5)return;
  const bank=W.TGTransfer5,esc=U.esc;
  const eligible=q=>q&&bank[q.gp]&&(!q.k||q.k==="fill")&&q.o?.length>=2&&q.q.includes("___")&&q.o[0];
  const pool=QDB.filter(eligible),byId=new Map(pool.map(q=>[q.id,q]));
  const gps=Object.keys(bank).filter(g=>QDB_GP[g]&&pool.some(q=>q.gp===g));
  function progress(){
    const S=U.S; S.mods ||= {};
    return S.mods.daily5 ||= {days:{},topics:{},totals:{days:0,clean:0,transfer:0,review:0,topics:0}};
  }
  function rank(date){
    const S=U.S,d=progress(),pairs={},focus=S.mods.focus?.gps||[];
    for(const [day,rec] of Object.entries(S.mods.study?.days||{})){
      if(day<R.addDays(date,-6)||day>date)continue;
      for(const [gp,[n,right]] of Object.entries(rec.gps||{})){
        const pair=pairs[gp]||=[0,0];pair[0]+=n;pair[1]+=right;
      }
    }
    const missed=new Set(Object.keys(S.wrongQ||{}).filter(id=>S.wrongQ[id]).map(id=>byId.get(id)?.gp));
    const level=Math.min(5,1+Math.floor(U.cleared()/5)+Math.floor(d.totals.days/8));
    return gps.map(gp=>{
      const prev=d.topics[gp],pair=pairs[gp];
      const due=prev&&prev.due<=date;
      let reason="新觀念",score=0;
      if(due){score=90;reason=prev.step?"間隔複習":"再練一次"}
      else if(focus.includes(gp)){score=65;reason="本週指定"}
      else if(missed.has(gp)){score=50;reason="錯題加強"}
      else if(pair&&pair[0]>pair[1]){score=25+15*(1-pair[1]/pair[0]);reason="近期弱項"}
      else if(QDB_GP[gp].lv>level)score=-50-QDB_GP[gp].lv;
      if(prev&&!due)score-=80;
      return {gp,score,reason,due:prev?.due||""};
    }).sort((a,b)=>b.score-a.score||a.due.localeCompare(b.due)||QDB_GP[a.gp].lv-QDB_GP[b.gp].lv||a.gp.localeCompare(b.gp));
  }
  function plan(date){
    const S=U.S,d=progress(),out=[],used=new Set(),ranked=rank(date);
    const due=R.dueIds(S,date,pool);
    const recent=new Set(Object.values(d.days).flatMap(day=>day.tasks?.map(t=>t.id)||[]));
    function add(q,why,original){
      if(!q||used.has(q.id)||out.length>=3)return;
      const opts=q.o.map((_,i)=>i);
      for(let i=opts.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[opts[i],opts[j]]=[opts[j],opts[i]]}
      out.push({id:q.id,gp:q.gp,why,original,opts});used.add(q.id);
    }
    for(const id of due.slice(0,2)){
      const alt=R.altFor(S,id,QDB,eligible);
      add(alt||byId.get(id),alt?"換句驗收":"到期驗收",id);
    }
    for(const item of ranked){
      if(out.length===3)break;
      const candidates=pool.filter(q=>q.gp===item.gp&&!used.has(q.id)&&!S.mods.srs.items[q.id]);
      const wrong=candidates.find(q=>S.wrongQ?.[q.id]);
      const fresh=candidates.filter(q=>!recent.has(q.id));
      const options=TG.newFirst?TG.newFirst(fresh,Math.random):fresh;
      const choices=(options.length?options:candidates).sort((a,b)=>a.lv-b.lv);
      add(wrong||choices[Math.floor(Math.random()*Math.min(8,choices.length))],wrong?"錯題加強":item.reason);
    }
    for(const id of due.slice(2)){if(out.length===3)break;add(byId.get(id),"到期驗收",id)}
    for(const {gp,reason} of ranked.slice(0,2)){
      const prev=d.topics[gp];
      out.push({gp,index:((prev?.index??-1)+1)%bank[gp].length,why:reason});
    }
    return out;
  }
  function current(date){
    const d=progress();
    if(!d.days[date]){
      const tasks=plan(date);
      d.days[date]={tasks,n:0,right:0,done:false};
      for(const key of Object.keys(d.days).sort().slice(0,-35))delete d.days[key];
      U.save();
    }
    return d.days[date];
  }
  const question=t=>t.id?byId.get(t.id):bank[t.gp][t.index];
  const norm=x=>String(x).normalize("NFKC").trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ");
  function grade(date,day,t,value){
    if(date!==R.today())return home();
    if(day.done||day.tasks[day.n]!==t||t.result||day.feedback)return;
    const d=progress(),S=U.S,q=question(t),ans=t.id?q.o[0]:q.answer;
    const ok=t.id?value===0:norm(value)===norm(ans),first=ok&&!t.hint;
    let note="";
    if(t.id){
      TG.noteSeen?.(S,t.id);
      const item=S.mods.srs.items[t.original];
      if(t.original&&item&&item.due<=date){
        const result=R.check(S,t.original,first,date,t.original!==t.id);
        if(first)d.totals.review++;
        note={passed:"通過兩次間隔驗收",step2:"三天後再驗收",back:"原題已回到錯題本"}[result];
      }else{
        const step=R.onAnswer(S,t.id,first,date);
        if(!first){S.wrongQ||={};S.wrongQ[t.id]=1;note="已加入錯題本"}
        if(step==="enter")note="明天再驗收";
      }
    }else{
      const prev=d.topics[t.gp]||{step:0};
      if(first){
        d.totals.transfer++;
        if(!prev.ever)d.totals.topics++;
        if(prev.step&&prev.due<=date)d.totals.review++;
      }
      const advance=first&&(!prev.due||prev.due<=date);
      const step=first?Math.min(5,prev.step+Number(advance)):0;
      const gap=[1,1,3,7,14,30][step];
      const next=first&&!advance?prev.due:R.addDays(date,gap);
      d.topics[t.gp]={step,due:next,index:t.index,ever:prev.ever||first};
      note="下次排入複習　"+next.slice(5).replace("-","/");
    }
    TG.Master7.record(S,t.gp,first);
    W.TGPARENT?.logAnswer(q.gp?q:{...q,t:"g",gp:t.gp},first);
    t.result={ok,first,note,choice:t.id?value:null};
    day.n++;if(first)day.right++;
    day.feedback=true;
    if(day.n===day.tasks.length){day.done=true;d.totals.days++;if(day.right===day.n)d.totals.clean++}
    U.save();update();showQuestion(date,day);
  }
  const page=document.createElement("div");
  page.className="ov hide";page.id="daily5";page.setAttribute("aria-label","每日五題");
  document.getElementById("app").append(page);
  const launch=document.createElement("button");
  launch.id="dailyStart";document.getElementById("bAdventure").after(launch);
  function update(){
    const day=U.S.mods?.daily5?.days?.[R.today()],n=day?.n||0;
    launch.innerHTML=U.uic("chart",false)+'<span>每日五題<small>'+(day?.done?"查看今日成果":n?"接著練習":"選擇 3 題 · 換句手打 2 題")+'</small></span><b>'+n+' / 5　›</b>';
  }
  const btn=(id,label,main=false)=>'<button data-act="'+id+'" class="'+(main?"d5-gold":"")+'">'+label+'</button>';
  const topic=gp=>esc(QDB_GP[gp].name);
  function layout(title,body,playing){
    page.classList.toggle("d5-practice",playing);
    page.innerHTML='<div class="d5-wrap"><header>'+btn("back",playing?"‹ 進度":"‹ 首頁")+'<strong>'+title+'</strong><span>每日五題</span></header>'+body+'</div>';
    page.scrollTop=0;
    page.querySelector('[data-act="back"]').onclick=playing?home:close;
  }
  function close(){page.classList.add("hide");page.classList.remove("d5-practice");U.show("ovMenu");U.menuInfo();update();launch.focus({preventScroll:true})}
  function home(){
    U.show(null);page.classList.remove("hide");
    const date=R.today(),d=progress(),day=d.days[date];
    const picks=day?.tasks||plan(date);
    const typed=picks.filter(t=>!t.id);
    const rows=typed.map(t=>'<div class="d5-row"><strong>'+topic(t.gp)+'</strong><span>'+(t.result?(t.result.first?"獨立答對":t.result.ok?"提示後答對":"待加強"):t.why)+'</span></div>').join("");
    const summary=day?.done?'<b class="d5-big">首答正確 '+day.right+' / 5</b><div>手打題會按作答結果安排下次複習。</div>':"<b class='d5-big'>今天，換你寫出來</b><div>先選 3 題，再用新句子手打 2 題。每題都會自動儲存。</div>";
    const cta=day?.feedback?"接著看解析":day?.done?"回顧五題":day?.n?"繼續第 "+(day.n+1)+" 題":"開始練習";
    const review=Object.entries(d.topics).sort((a,b)=>a[1].due.localeCompare(b[1].due));
    const follow=review.length?'<details class="d5-box"><summary>手打複習安排 · '+review.length+' 項</summary><p>獨立答對後，間隔 1、3、7、14、30 天再練。用過提示或答錯，隔天優先練。每天最多兩項。</p>'+review.map(([gp,p])=>'<div class="d5-row"><strong>'+topic(gp)+'</strong><span>'+(p.due<=date?"待複習":p.due.slice(5).replace("-","/"))+'</span></div>').join("")+'</details>':"";
    layout("練習進度",'<section class="d5-box">'+summary+rows+btn("start",cta,true)+'</section>'+W.TGMilestones5.render(d,date)+follow,false);
    page.querySelector('[data-act="start"]').onclick=()=>{
      if(R.today()!==date)return home();
      const active=current(date);
      if(active.done&&!active.feedback)return recap(active);
      showQuestion(date,active);
    };
  }
  function explanation(t){
    const q=question(t),r=t.result,correct=t.id?q.o[0]:q.answer;
    const why=t.id?(!r.ok&&q.w?.[q.o[r.choice]])||q.e||QDB_GP[t.gp].rule:q.why;
    return '<p class="d5-solution" lang="en">'+esc(q.q).replace("___","<mark>"+esc(correct)+"</mark>")+'</p><div>'+esc(q.zh||"")+'</div><p>'+esc(why)+'</p>';
  }
  function recap(day){
    layout("今日回顧",day.tasks.map((t,i)=>'<details class="d5-box" '+(!t.result.first?"open":"")+'><summary>'+(i+1)+' · '+topic(t.gp)+'　'+(t.result.first?"首答正確":t.result.ok?"提示後答對":"再練習")+'</summary>'+explanation(t)+'</details>').join("")+btn("return","回到進度",true),true);
    page.querySelector('[data-act="return"]').onclick=home;
  }
  // 看完解析再默寫，這次只練習，不改第一次的成績。
  function retry(date,day,t){
    const q=question(t);
    layout("再寫一次",'<section class="d5-box"><div class="d5-label">不影響首答成績</div><p class="d5-solution" lang="en">'+esc(q.q)+'</p><p>'+esc(q.zh)+'</p><form><input maxlength="60" placeholder="試著自己寫出來" required aria-label="默寫答案" autocomplete="off" autocapitalize="none" spellcheck="false">'+btn("check","核對",true)+'</form><p role="status"></p>'+btn("return","回到解析")+'</section>',true);
    const form=page.querySelector("form"),input=form.querySelector("input");
    input.focus();
    form.onsubmit=e=>{
      e.preventDefault();
      const ok=norm(input.value)===norm(q.answer);
      page.querySelector('[role="status"]').textContent=ok?"寫對了！ "+q.q.replace("___",q.answer):q.hint;
      if(ok){form.hidden=true;page.querySelector('[data-act="return"]').focus()}
      else input.select();
    };
    page.querySelector('[data-act="return"]').onclick=()=>showQuestion(date,day);
  }
  function showQuestion(date,day){
    const i=day.n-Number(!!day.feedback),t=day.tasks[i],q=question(t),r=t.result;
    const dots=day.tasks.map((u,k)=>'<i class="'+(u.result?u.result.first?"ok":"again":k===i?"now":"")+'"></i>').join("");
    const badge='<div class="d5-track">'+dots+'</div><div class="d5-label">'+(t.id?"選擇":"換句手打")+' · '+t.why+'</div>';
    const feedback=r?'<section class="d5-box '+(r.first?'d5-pass':'d5-learn')+'" aria-live="polite"><b class="d5-big">'+(r.first?"首答正確":r.ok?"提示後答對":"一起看懂這一句")+'</b>'+(!r.ok&&t.id?'<div>你選了 '+esc(q.o[r.choice])+'</div>':'')+explanation(t)+'<small>'+topic(t.gp)+' · '+esc(r.note||"已記錄")+'</small>'+(!t.id&&!r.first?'<div class="d5-assist">'+btn('retry','遮住答案再寫一次')+'</div>':'')+btn("next",day.done?"查看成果":"下一題",true)+'</section>':"";
    const actions=t.id?'<div class="d5-opts">'+t.opts.map((n,k)=>'<button data-opt5="'+n+'"><small>'+"ABCD"[k]+'</small> '+esc(q.o[n])+'</button>').join("")+'</div>':
      '<form><input aria-label="填入英文答案" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" placeholder="輸入單字或片語" required>'+btn("send","確認答案",true)+'</form><div class="d5-assist">'+btn("hint","看提示")+btn("give","我還不會")+'</div><div class="d5-hint" aria-live="polite">'+(t.hint?esc(q.hint):"看提示後答對會另記為輔助完成。")+'</div>';
    layout("第 "+(i+1)+" / 5 題",badge+(feedback||'<section class="d5-box"><p class="d5-solution" lang="en">'+esc(q.q)+'</p><p>'+esc(q.zh||"")+'</p>'+actions+'</section>'),true);
    const get=id=>page.querySelector('[data-act="'+id+'"]');
    if(r){
      if(get("retry"))get("retry").onclick=()=>retry(date,day,t);
      get("next").onclick=()=>{day.feedback=false;U.save();if(day.done||date!==R.today())home();else showQuestion(date,day);W.TGPARENT?.tryRemind("between")};
    }else if(t.id){
      for(const el of page.querySelectorAll('[data-opt5]'))el.onclick=()=>grade(date,day,t,+el.dataset.opt5);
    }else{
      const input=page.querySelector("input");
      page.querySelector("form").onsubmit=e=>{e.preventDefault();if(input.value.trim())grade(date,day,t,input.value)};
      get("give").onclick=()=>grade(date,day,t,"");
      get("hint").onclick=()=>{t.hint=true;page.querySelector(".d5-hint").textContent=q.hint;U.save()};
    }
  }
  launch.onclick=home;
  U.daily5={open:home,update,report(){
    const d=U.S.mods?.daily5;if(!d)return "";
    return '<button class="big ghost" data-mm="daily5">每日五題 · 已完成 '+d.totals.days+' 天　›</button>';
  }};
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)update()});
  update();
})(window,window.TGUI,window.TGSRS);
