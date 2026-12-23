// 戰場光影。地形蒙版在換圖時重建，戰鬥單位、標籤與教學不經過調色。
(function (U, A) {
  "use strict";
  if (!U || !A || !A.ambient) return;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const budget = navigator.hardwareConcurrency <= 2 || navigator.deviceMemory <= 2;
  const frozen = () => budget || still?.matches || U.heroFx?.reduced || U.heroFx?.stats?.lite;
  // 陰影、散射光、光源座標、斜光帶偏移。熔岩由地面反照，沼澤只在兩側留淡霧。
  const zones = [
    ["#0c243b", "#ffe496",  54,  12, -110],
    ["#091937", "#9af8ce", 244,  46,  160],
    ["#181130", "#77eccc",  18, 186,    0],
    ["#102a59", "#befcff", 248,  18,  110],
    ["#180e2b", "#ff7438",  90, 345,    0],
    ["#122955", "#7ffdf2", 255,  28,  108], // 珊瑚海岸
    ["#452139", "#ffd796",  72,  60, -150], // 沙漠遺跡
    ["#1a2856", "#e4faff", 218,  34,  110], // 天空浮島
    ["#1e1043", "#9edfff",  44, 266,    0], // 水晶洞窟
    ["#180c30", "#ec9bef", 230, 210,    0], // 暗影王城
    ["#26162a", "#ffbb72", 155, 346,    0]  // 巨獸之境
  ];
  const surface = (w,h) => {
    const c = document.createElement("canvas");
    c.width=w; c.height=h;
    return c.getContext("2d");
  };
  // 依大陸分配風向與色光。粒子與原有區域動畫共用 18 fps 的快取層。
  const skies=[
    ["#ffe796","#ffeab0"], ["#ac91ff","#9ff8ff"], ["#ff8344","#fff1a4"]
  ];
  function weather(c,land,t){
    const [base,tip]=skies[land];
    c.save();
    for(let i=0;i<22;i++){
      const u=(i*.618+t*(.045+.008*(i%5)))%1;
      const x=10+(i*113%280)+Math.sin(i+t*.87)*7;
      const y=land===1?u*360:360*(1-u);
      c.globalAlpha=Math.sin(Math.PI*u)*(.62+.25*Math.cos(t*2+i));
      c.fillStyle=i%3?base:tip;
      if(land===0){
        c.beginPath();c.ellipse(x,y,2.6,1.1,Math.sin(t+i)*1.4,0,Math.PI*2);c.fill();
      }else if(land===1){
        c.fillRect(x-3,y,7,1);c.fillRect(x,y-3,1,7);
        c.fillStyle=tip;c.fillRect(x-.5,y-.5,2,2);
      }else{
        c.fillRect(x,y,1.6,3+i%5);c.fillStyle=tip;c.fillRect(x,y,1.6,1.6);
      }
    }
    c.restore();
  }
  // 靜態地景依地圖種子烘入光影層。保留道路、塔位、城門和巨獸舞台的空間。
  function inlay(c,map,land,tint){
    const rand=TG.mulberry(9537+(map.r||0)*127+map.slots.length*3+map.routes[0].len);
    const top=land===2?(map.bossArea?.y||8)+(map.bossArea?.h||112)+28:24;
    c.save();
    c.globalAlpha=.78;
    c.lineJoin=c.lineCap="round";
    for(let y=top;y<348;y+=27)for(let x=12;x<295;x+=30){
      const px=x+rand()*17-8, py=y+rand()*16-8;
      const size=.65+rand()*.52, margin=17+size*12;
      if(px<11||px>289||rand()<.36||TG.distToPath(map,px,py)<margin||map.slots.some(([a,b])=>(a-px)**2+(b-py)**2<margin**2))continue;
      c.save();c.translate(px,py);c.scale(size,size);
      c.fillStyle="#080f2860";c.beginPath();c.ellipse(0,1,8,2.6,0,0,Math.PI*2);c.fill();
      if(land===0){
        // 王國的苔葉與花簇，雪山與火山改用冷暖礦片。
        for(let j=-1;j<=1;j++){
          c.save();c.rotate(j*.86+.15);
          c.beginPath();c.moveTo(0,1);c.quadraticCurveTo(-4,-3,0,-6-rand()*4);
          c.quadraticCurveTo(4,-3,0,1);c.fillStyle=["#81ac4d","#378c68","#55a891","#97d9ed","#ab5346"][map.r]||"#609568";
          c.fill();c.strokeStyle="#091b3477";c.lineWidth=.65;c.stroke();
          c.beginPath();c.moveTo(0,-1);c.lineTo(0,-5);c.strokeStyle=tint+"9c";c.stroke();c.restore();
        }
        c.fillStyle=tint;c.fillRect(-2,-3,2,2);c.fillRect(2,-1,1.5,1.5);
      }else if(land===1){
        // 暮影晶簇的兩面折射不同色光。
        for(let j=-1;j<=1;j++){
          const h=j?5+rand()*3:10;
          c.save();c.translate(j*2,0);c.rotate(j*.7);
          c.fillStyle="#37275e";c.beginPath();c.moveTo(0,1);c.lineTo(-2,-h*.6);c.lineTo(0,-h);c.lineTo(2,-h*.6);c.fill();
          c.fillStyle=tint;c.beginPath();c.moveTo(0,1);c.lineTo(-2,-h*.6);c.lineTo(0,-h);c.fill();
          c.strokeStyle="#f9f4ff";c.lineWidth=.7;c.stroke();c.restore();
        }
      }else{
        // 巨獸爪痕帶出地表下的餘燼。
        c.transform(1,0,-.5,1,0,0);
        for(let j=-1;j<=1;j++){
          const dx=j*3;
          c.beginPath();c.moveTo(dx,-8+Math.abs(j)*3);c.lineTo(dx-1.5,-1);c.lineTo(dx,5);
          c.strokeStyle="#281630";c.lineWidth=2.4;c.stroke();
          c.strokeStyle=tint;c.lineWidth=.8;c.stroke();
        }
      }
      c.restore();
    }
    c.restore();
  }
  function prepare(map,land) {
    const [shade, tint, x, y, skew] = zones[map.r] || zones[0];
    const c=surface(300,400);
    const light=c.createRadialGradient(x,y,0,x,y,365);
    light.addColorStop(0,tint+"50");
    light.addColorStop(.48,shade+"28");
    light.addColorStop(1,shade+"60");
    c.fillStyle=light;
    c.fillRect(0,0,300,400);
    if(skew) {
      c.save();
      c.transform(1,0,-skew/400,1,0,0);
      const beams = c.createLinearGradient(0,0,0,332);
      beams.addColorStop(0,tint+"2e");
      beams.addColorStop(1,tint+"00");
      c.fillStyle=beams;
      for (const [dx,w] of [[-62,6],[-48,29],[-14,10],[36,56],[100,8]]) c.fillRect(x+dx,0,w,332);
      c.restore();
    }
    inlay(c,map,land,tint);
    // 道路正中保留原亮度，路肩柔化。路線、空地都沿用引擎的邏輯座標。
    c.globalCompositeOperation="destination-out";
    c.lineJoin=c.lineCap="round";
    c.beginPath();
    for(const route of map.routes) {
      c.moveTo(...route.path[0]);
      for(const point of route.path) c.lineTo(...point);
    }
    for(const width of [38,30,24,20]) {
      c.strokeStyle="rgba(0,0,0,.42)";
      c.lineWidth=width;
      c.stroke();
    }
    for(const [sx,sy] of map.slots) {
      c.globalCompositeOperation="source-over";
      const edge=c.createRadialGradient(sx,sy,10,sx,sy,24);
      edge.addColorStop(0,"#09132688");
      edge.addColorStop(1,"#09132600");
      c.fillStyle=edge;
      c.fillRect(sx-24,sy-24,48,48);
      c.globalCompositeOperation="destination-out";
      c.fillStyle="#000";
      c.beginPath();
      c.ellipse(sx,sy,15,9,0,0,Math.PI*2);
      c.fill();
    }
    // 只有遠離道路和塔位的局部地景可放反光，固定分區取點，避免隨機閃爍。
    const pools=[];
    for(const [left,top] of [[0,0],[150,90],[0,205],[150,235]]) {
      let best=24, spot=null;
      for(let px=left+15;px<left+145;px+=15) for(let py=top+15;py<top+110;py+=15) {
        const gap=Math.min(TG.distToPath(map,px,py),...map.slots.map(([a,b])=>Math.hypot(px-a,py-b)));
        if(gap>best){best=gap;spot=[px,py,Math.min(46,gap)]}
      }
      if(spot)pools.push(spot);
    }
    const glow=surface(72,72),falloff=glow.createRadialGradient(36,36,0,36,36,36);
    falloff.addColorStop(0,tint+"82");
    falloff.addColorStop(1,tint+"00");
    glow.fillStyle=falloff;
    glow.fillRect(0,0,72,72);
    return {map,land,mask:c.canvas,glow:glow.canvas,pools};
  }
  let scene;
  U.add("drawGround",(ctx,g)=>{
    const land=g.stage?.c||0;
    if(scene?.map!==g.map||scene.land!==land)scene=prepare(g.map,land);
    ctx.save();
    ctx.drawImage(scene.mask,0,0);
    if(!frozen()){
      const t=g.time||0;
      for(const [x,y,r] of scene.pools){
        const dx=4*Math.sin(t*.45+x);
        const h=r*(g.map.r===2 ? .35 : .8);
        ctx.globalAlpha=.27+.15*Math.sin(t*(g.map.r===4?1.4:.68)+y);
        ctx.drawImage(scene.glow,x-r+dx,y-h,r*2,h*2);
      }
    }
    ctx.restore();
  });
  // 原本的區域風車、燈籠、冰晶、火星仍由美術套件畫，降低對比並限制更新率。
  // 只快取環境層，戰鬥本身保持原幀率；低效能與減少動態模式只繪一次。
  const original=A.ambient;
  let frame,ground,lastLand,last=-Infinity;
  A.ambient=function(ctx,region,t){
    if(!U.G || !A.ground) return original.call(A,ctx,region,t);
    const now=frozen()?0:t;
    if(!frame)frame=surface(300,400);
    const land=U.G.stage?.c||0;
    if(ground!==A.ground||land!==lastLand||now<last||now-last>=1/18){
      frame.clearRect(0,0,300,400);
      original.call(A,frame,region,now);
      weather(frame,land,now);
      lastLand=land;
      last=now;
      ground=A.ground;
    }
    ctx.save();
    ctx.globalAlpha*=U.G.waveActive ? .52 : .72;
    ctx.drawImage(frame.canvas,0,0);
    ctx.restore();
  };
})(window.TGUI,window.ART);
