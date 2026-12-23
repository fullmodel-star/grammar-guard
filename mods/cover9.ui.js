// Four schools of magic on the cover. Portraits remain still and readable.
(function(U){
  "use strict";
  const menu=document.getElementById("ovMenu"), art=document.getElementById("guardArt");
  const canvas=document.getElementById("sky9"), c=canvas.getContext("2d");
  const links=[...document.querySelectorAll("#heroLinks button")];
  const toggle=document.getElementById("motion9");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const lite=navigator.hardwareConcurrency<=2||navigator.deviceMemory<=2;
  const colors=links.map(b=>b.style.getPropertyValue("--sig"));
  const tau=2*Math.PI;
  let w=0,h=0,frame=0,clock=0,last=0,hover=-1,visible=false;
  const icons=[
    "M12 2 21 6V11Q21 18 12 22Q3 18 3 11V6ZM12 6V17M7 10H17",
    "M3 21 20 4M14 4H20V10M6 18V13M6 18H11M3 6Q18 6 18 21",
    "M12 2V22M3 7 21 17M3 17 21 7M9 5 12 8 15 5M9 19 12 16 15 19M4 11 8 10 7 6M17 18 16 14 20 13M4 13 8 14 7 18M17 6 16 10 20 11",
    "M12 20Q2 20 2 9Q11 10 12 20Q13 10 22 9Q22 20 12 20ZM8 11Q8 6 12 2Q16 6 16 11"
  ];
  links.forEach((el,i)=>{
    const mark=document.createElement("i");
    mark.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>';
    el.prepend(mark);
    el.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")hover=i});
    el.addEventListener("pointerleave",()=>hover=-1);
    el.addEventListener("focus",()=>hover=i);
    el.addEventListener("blur",()=>hover=-1);
  });
  let halos=[];
  function resize(){
    const dpr=Math.min(devicePixelRatio||1,lite?1:1.75);
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    halos=colors.map(color=>{
      const halo=c.createRadialGradient(0,0,0,0,0,w*.67/4);
      halo.addColorStop(0,color+"77");halo.addColorStop(1,color+"00");
      return halo;
    });
    sync();
  }
  function sparkle(x,y,r){
    c.beginPath();c.moveTo(x,y-r*1.6);c.lineTo(x+r*.23,y-r*.2);c.lineTo(x+r,y);
    c.lineTo(x+r*.23,y+r*.2);c.lineTo(x,y+r*1.6);c.lineTo(x-r*.23,y+r*.2);
    c.lineTo(x-r,y);c.lineTo(x-r*.23,y-r*.2);c.closePath();c.fill();
  }
  function draw(t){
    c.clearRect(0,0,w,h);
    c.globalCompositeOperation="lighter";
    const unit=w/4;
    for(let i=0;i<4;i++){
      const x=(i+.5)*unit, y=h*.73;
      const color=colors[i],beat=(1+Math.cos(t*1.3-i*Math.PI/2))*.5;
      const focus=hover>=0?Number(i===hover):beat**4;
      c.save();c.translate(x,y);
      c.globalAlpha=.17+focus*.72;c.fillStyle=halos[i];c.fillRect(-unit*.7,-unit*.7,unit*1.4,unit*1.4);
      c.strokeStyle=color;c.fillStyle="#fff9e1";
      // Light travelling on two tilted elliptical paths around each emblem.
      for(let k=0;k<2;k++){
        const angle=(k?-1:1)*t*(1.2+.1*i)+i*1.3+k*2;
        c.save();c.rotate(k?.28:-.28);c.globalAlpha=.18+focus*.45;
        const rx=unit*(k?.48:.42),ry=unit*(k?.11:.14);
        c.lineWidth=.85;c.beginPath();c.ellipse(0,0,rx,ry,0,angle-2.8,angle);c.stroke();
        sparkle(rx*Math.cos(angle),ry*Math.sin(angle),2+focus*1.8);c.restore();
      }
      for(let j=0;j<(lite?6:14);j++){
        const seed=i*37+j*11, u=(seed*.173+t*(.14+(seed%7)*.018))%1;
        const side=j%2?1:-1;
        const px=side*(.14+.30*Math.abs(Math.sin(seed*9.1+u*2)))*unit;
        const py=h*(.13-.66*u);
        c.globalAlpha=Math.sin(Math.PI*u)*(.46+focus*.45);
        c.fillStyle=j%3?color:"#fffde5";
        if(i===3&&j%3){
          c.beginPath();c.ellipse(px,py,1.2,3,seed+u*5,0,tau);c.fill();
        }else if(i===1&&j%3){
          c.strokeStyle=color;c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px-4,py+3,px-7,py+4);c.stroke();
        }else if(i===0&&j%3)c.fillRect(px,py,1.5,3);
        else sparkle(px,py,(1.2+1.4*Math.sin(u*Math.PI)**5)*(1+.25*Math.sin(seed+t*3)));
      }
      c.restore();
    }
  }
  function tick(ms){
    if(ms-last>=(lite?80:40)){
      clock+=Math.min(100,ms-last)/1000;last=ms;draw(clock);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);frame=0;
    const still=reduced.matches||!!U.S.mods?.ui?.coverStill;
    toggle.hidden=reduced.matches;
    toggle.setAttribute("aria-label",still?"播放封面動畫":"暫停封面動畫");
    toggle.dataset.still=String(still);
    if(!w||!h||!visible||document.hidden||!art.naturalWidth||menu.classList.contains("hide")||document.querySelector("dialog[open]"))return;
    if(still)draw(.6);
    else{last=performance.now();frame=requestAnimationFrame(tick)}
  }
  toggle.onclick=()=>{
    const mods=U.S.mods ||= {};
    const prefs=mods.ui ||= {};
    prefs.coverStill=!prefs.coverStill;
    U.save();sync();
  };
  reduced.addEventListener?.("change",sync);
  document.addEventListener("visibilitychange",sync);
  art.addEventListener("load",resize);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(canvas);
  const observer=new MutationObserver(sync);
  observer.observe(menu,{attributes:true,attributeFilter:["class"]});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
  resize();
})(window.TGUI);
