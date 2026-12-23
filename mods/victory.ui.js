/* 結算沿用主角當前外觀。靜態遠景只繪製一次，動態由 CSS 限時播放。 */
(function(U,T){
  "use strict";
  const palettes = [
    ["#143961","#56b5a3","#ffd798","#287979","#154453","#ce4750"],
    ["#241b55","#7970bf","#ffbf85","#544184","#24294e","#1e9684"],
    ["#122849","#458495","#b9ecb5","#316477","#133550","#8c65c5"],
    ["#172758","#647fe0","#ffeeee","#597ab4","#263868","#427ee7"],
    ["#331843","#c34164","#ffc068","#893657","#3d2347","#c73a2b"]
  ];
  function panorama(canvas,region) {
    const [night,mid,dawn,far,near,flag] = palettes[region%5];
    const c=canvas.getContext("2d"), rng=T.mulberry(929+region);
    c.scale(2,2);
    const path=(color, ...points)=>{
      c.fillStyle=color;c.beginPath();
      for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.closePath();c.fill();
    };
    const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const sun=(color,r)=>{c.fillStyle=color;c.beginPath();c.arc(180,66,r,0,Math.PI*2);c.fill()};
    const sky=c.createLinearGradient(0,0,0,96);
    sky.addColorStop(0,night);sky.addColorStop(.59,mid);sky.addColorStop(1,dawn);
    box(sky,0,0,360,110);
    for(let i=0;i<60;i++){
      const x=rng()*360,y=rng()*50;
      box("#fff8dbaf",x,y,1,1);
      if(i%8===0){box("#fff6de",x-2,y,5,1);box("#fff6de",x,y-2,1,5)}
    }
    for(let i=0;i<24;i++){
      c.save();c.translate(180,66);c.rotate(i*Math.PI/12);
      path("#fff6be18",0,0,-7,-116,7,-116);c.restore();
    }
    sun("#fff1be25",61);sun("#fff4bd45",49);sun("#ffeda8",42);sun("#fff4d1",39);
    for(let i=0;i<17;i++){
      const x=rng()*360,y=30+rng()*48;
      box("#ffedda4d",x,y,30*rng()+8,1.5);box("#ffedda40",x+6,y-2,10,2);
    }
    for(let x=-28;x<370;x+=27){
      const y=45+Math.abs(180-Math.abs(x-180))*.14+rng()*16;
      path(far,x-57,105,x,y,x+50,105);
      path("#fff3df33",x,y,x+50,105,x+28,105);
      if(region===3)path("#deeffa",x-10,y+10,x,y,x+11,y+12,x+2,y+7,x-1,y+10,x-4,y+6);
    }
    for(const side of [1,-1]){
      c.save();if(side<0){c.translate(360,0);c.scale(-1,1)}
      for(let i=0;i<48;i++){
        const x=rng()*145,y=48+x*.31+rng()*10,h=rng()*15+6;
        path(near,x-5,y+10,x,y-h,x+5,y+10);
        box(near,x-5,y+9,10,60);
      }
      for(const [x,y,w] of [[16,48,21],[45,60,15],[74,72,12]]) {
        box("#141f3a",x-w/2,y,w,80);box("#263655",x-w/2+2,y,w*.56,60);
        path("#111b32",x-w*.75,y+1,x,y-w*1.24,x+w*.75,y+1);
        path("#4a5976",x-w*.6,y-1,x,y-w,x+1,y-1);
        box("#e1ab68",x-w*.7,y,w*1.4,2);
        for(let j=0;j<3;j++)box("#ffdf94",x-1,y+6+10*j,2,5);
        if(x===16){box("#fbd186",x,y-39,1,16);path(flag,x+1,9,43,13,35,17,43,22,x+1,19)}
      }
      path("#101d34",0,68,78,91,170,100,180,110,0,110);
      c.restore();
    }
    path("#111e35",0,104,83,97,129,96,138,88,222,88,231,96,277,97,360,104,360,110,0,110);
    box("#f5c478",138,88,84,2);box("#775a4d",134,94,92,2);
    for (const x of [108,251]){
      box("#ffdd94",x,39,1.5,57);box("#ffd285",x-8,43,18,2);
      path(flag,x-6,45,x+8,45,x+8,71,x+1,78,x-6,71);
      path("#ffe5a3",x+1,50,x+5,58,x+1,65,x-3,58);
    }
  }
  U.add("answer",(q,ok,kind,G,run)=>{
    if(!run || !q.gp || !QDB_GP[q.gp])return;
    if(!ok)run.studyMiss=q;
    else if(!run.studyWin || T.kindOf(q)!=="fill")run.studyWin=q;
  });
  function paint(el,G,run){
    const col=el.querySelector(".end-col"), head=col?.querySelector(".end-hero");
    if(!col || !G.stage)return;
    if(G.won && head){
      const view=document.createElement("div");
      view.className="gg-horizon";view.setAttribute("aria-hidden","true");
      view.innerHTML='<canvas width="720" height="220"></canvas><canvas width="176" height="176"></canvas>';
      panorama(view.firstChild,G.stage.r);
      ART.icon(view.lastChild,"hero",G.heroes[0]?.id||"knight",U.S.hero.lv);
      for(let i=0;i<14;i++){
        const p=document.createElement("i");
        p.style.cssText="left:"+(8+((i*31)%84))+"%;bottom:"+(4+i%5*8)+"%;animation-delay:"+(i%6)*.12+"s";
        view.appendChild(p);
      }
      head.prepend(view);
      U.loot?.victory?.(head,run);
    }
    const q=run.studyMiss||run.studyWin;
    if(!q)return;
    const text=U.qcard.sentenceText(q);
    if(!text)return;
    const kind=T.kindOf(q);
    const prompt=kind==="dlg" ? q.q.split("\n")[0].replace(/^A:\s*/,"")
      : ["trf","trans","sit"].includes(kind) ? q.q : "";
    const note=document.createElement("section");
    note.className="gg-recall";
    note.innerHTML='<button type="button" aria-label="朗讀完整例句">'+U.uic("snd",false)+'聽</button><b>'+
      (run.studyMiss?"再練一句":"這句答對了")+' · '+U.esc(QDB_GP[q.gp].name)+'</b>'+
      (prompt?'<p class="gg-prompt">'+U.esc(prompt)+'</p>':'')+
      '<div lang="en">'+U.esc(text)+'</div>'+
      (q.e?'<details><summary>為什麼這樣用？</summary>'+U.esc(q.e)+'</details>':'');
    note.querySelector("button").onclick=()=>U.qcard.speakQ(q,true);
    (col.querySelector(".end-stats")||col.querySelector(".tips")||head||col.lastElementChild).after(note);
  }
  U.paintResult=paint;
  const style=document.createElement("style");
  style.textContent=`
  #ovEnd .end-col{display:flex;flex-direction:column;gap:10px;min-width:0}
  .end.win .end-hero{padding-top:0;background:linear-gradient(#182d48,#101d34 46%,#192c48);border-color:#a38a5a}
  .end.win .end-hero:before{display:none}
  .gg-horizon{height:clamp(78px,12vh,128px);margin:0 -10px 4px;overflow:hidden;pointer-events:none}
  .gg-horizon canvas{position:absolute;border-radius:0;box-shadow:none;background:none;left:50%;transform:translateX(-50%)}
  .gg-horizon canvas:first-child{top:0;width:100%;height:100%}
  .gg-horizon canvas:nth-child(2){height:102%;width:auto;bottom:9%;filter:drop-shadow(0 2px 2px #0007)}
  .gg-horizon i{position:absolute;width:4px;height:4px;background:#fff0b7;box-shadow:0 0 4px #ffcc65;opacity:0}
  .end-hero .gg-claim{position:absolute;top:4px;right:3%;width:clamp(84px,23%,112px);height:clamp(70px,11vh,116px);display:flex;flex-direction:column;justify-content:center;align-items:center;gap:0;padding:0;border:0;background:radial-gradient(ellipse,#ffdb7a8c,transparent 68%);box-shadow:none;color:#ffefa9;cursor:pointer}
  .gg-claim canvas{background:none;box-shadow:none;height:calc(100% - 21px);width:auto;filter:drop-shadow(0 2px 4px #231507);pointer-events:none}
  .gg-claim span{white-space:nowrap;font-size:13px;line-height:19px;border:1px solid #ebbd66;border-radius:9px;padding:1px 6px;background:#1e1a2feb}
  .gg-claim:focus-visible{outline:2px solid #ffd468}
  .gg-claim::before,.gg-claim::after{content:"✦";position:absolute;top:26%;left:10%;font-size:17px;color:#fff6b8;text-shadow:0 0 5px #f6b739;pointer-events:none}
  .gg-claim::after{top:6%;left:77%;font-size:12px}
  .gg-recall{background:#152941;color:#d8e6fc;border:1px solid #37516e;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.5;text-align:left}
  .gg-recall b{color:#91dfce;font-size:13px}
  .gg-recall .gg-prompt{font-size:15px;line-height:1.4;margin:7px 0 2px;color:#c4d6ed}
  .gg-short-score{display:flex;align-items:center;gap:12px;padding:10px 14px;background:#14253b;border:1px solid #354d68;border-radius:14px;font-size:14px}
  .gg-short-score b{display:block;color:#ffdc90;font-size:21px;line-height:1.25;font-variant-numeric:tabular-nums}
  .gg-short-score div{flex:none;text-align:center;color:#b2c8df;font-size:13px}
  .gg-short-score span{border-left:1px solid #41516c;padding-left:12px;line-height:1.5}
  .gg-recall div{font-size:18px;color:#fff;font-weight:700;line-height:1.35;margin:4px 0;overflow-wrap:anywhere}
  .gg-recall button{display:flex;float:right;gap:5px;align-items:center;justify-content:center;color:#ffda8c;min-height:44px;min-width:58px;background:#0d1f36;border:1px solid #53708f;border-radius:12px;margin:0 0 6px 10px}
  .gg-recall svg{width:18px;height:18px}
  .gg-recall summary{cursor:pointer;min-height:44px;display:list-item;line-height:44px;color:#bfd1ea}
  @media(prefers-reduced-motion:no-preference){
    .gg-horizon canvas:nth-child(2){animation:gg-arrive .55s ease-out both}
    .gg-claim canvas{animation:gg-reward .65s .14s ease-out both}
    .gg-claim::before,.gg-claim::after{animation:gg-twinkle .86s .4s ease-in-out 3}
    .gg-claim::after{animation-delay:.77s}
    @keyframes gg-reward{0%{transform:translateY(-35%) scale(.5);opacity:0}62%{transform:translateY(6%) scale(1.08)}}
    @keyframes gg-twinkle{50%{transform:rotate(65deg) scale(1.5);opacity:.42}}
    .gg-horizon i{animation:gg-rise 1.3s ease-out 2}
    @keyframes gg-arrive{0%{transform:translate(-50%,18%) scale(.86);opacity:0}70%{transform:translate(-50%,-4%) scale(1.04)}}
    @keyframes gg-rise{0%{opacity:0}24%{opacity:1}100%{transform:translate(9px,-68px) rotate(315deg);opacity:0}}
  }
  @media(prefers-reduced-motion:reduce){#ovEnd .jz-star{animation:none!important}}
  `;
  document.head.appendChild(style);
})(window.TGUI,window.TG);
