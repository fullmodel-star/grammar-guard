// Draw once per map layout. The route, level buttons and locks are painted above this layer.
(function () {
  "use strict";
  const light = [
    ["#ffe88d", "#9df7b2", "#66ffdd", "#ddfaff", "#ff914d"],
    ["#74fcff", "#ffdc8c", "#b3fcff", "#ffafff", "#cc98ff"],
    ["#b2f2aa", "#80f6ff", "#dfedff", "#ffad67", "#ffc6ff"]
  ];
  window.drawWorldScenery = function (g, {b, items, land, wide, near}) {
    const {x,y,w,h} = b;
    const zone = b.gz ?? b.lr;
    const sun = light[land][zone];
    const lm = items.find(p => p.lm);
    let seed = 2327 + zone * 17 + land * 139;
    const rand = () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
    function ellipse(px,py,rx,ry,color,angle=0) {
      g.fillStyle=color;
      g.beginPath();g.ellipse(px,py,rx,ry,angle,0,Math.PI*2);g.fill();
    }
    function wash(px,py,r,color) {
      const grad = g.createRadialGradient(px,py,0,px,py,r);
      grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+"00");
      g.fillStyle=grad;g.fillRect(px-r,py-r,2*r,2*r);
    }
    function polygon(vertices,color) {
      g.beginPath();g.moveTo(...vertices[0]);
      for(let k=1;k<vertices.length;k++)g.lineTo(...vertices[k]);
      g.closePath();g.fillStyle=color;g.fill();
    }
    // Small slivers of light on faceted peaks, shade on the leeward side.
    function peak(px,py,size) {
      g.save();g.translate(px,py);g.scale(size,size);
      ellipse(6,1,20,4,"#09162547");
      polygon([[-18,0],[-9,-10],[-6,-19],[-1,-25],[6,-12],[9,-11],[17,0]],"#111e34ab");
      polygon([[-18,0],[-9,-10],[-6,-19],[-1,-25],[-4,-11],[-2,-8],[-9,0]],sun+"67");
      polygon([[-1,-25],[6,-12],[3,-13],[-1,-7],[-4,-11]],sun+"39");
      polygon([[-7,-16],[-1,-25],[4,-16],[0,-18],[-2,-15],[-3,-18]],sun+"c9");
      g.restore();
    }
    // Blue pools in the valleys, violet pools on the second continent.
    function spring(px,py) {
      g.save();g.translate(px,py);g.rotate(-.18);
      ellipse(1,1,24,10,"#0c182968");
      ellipse(0,0,22,9,sun+"aa");
      const pool=g.createLinearGradient(0,-9,0,9);
      pool.addColorStop(0,"#102345");pool.addColorStop(1,land?"#8659b2":"#219da1");
      ellipse(0,-1,21,8,pool);
      ellipse(-4,-3,5,.7,"#dcfbffbd");ellipse(7,1,7,.65,"#dcfbff91");
      ellipse(-8,3,3,.6,"#dcfbffc2");
      for(const [dx,dy] of [[-19,4],[-15,6],[17,-6]]) {
        ellipse(dx,dy,3,2,"#253c45");ellipse(dx-1,dy-1,2,.9,sun+"7c");
      }
      g.restore();
    }
    g.save();g.beginPath();g.rect(x+1,y+1,w-2,h-2);g.clip();
    // Long strips get a cross-light gradient rather than a hard border.
    const vignette=wide?g.createLinearGradient(x,0,x+w,0):g.createLinearGradient(0,y,0,y+h);
    for(const [p,c] of [[0,"#08122b47"],[.16,"#08122b00"],[.42,sun+"14"],[.8,"#08122b00"],[1,"#08122b50"]])vignette.addColorStop(p,c);
    g.fillStyle=vignette;g.fillRect(x,y,w,h);
    for(let k=0;k<Math.min(60,w*h/3200);k++){
      const cx=x+w*rand(),cy=y+h*rand(),r=14+rand()*32;
      ellipse(cx,cy,r,r*.32,k%2?sun+"0d":"#04122a12",-.24);
    }
    // Use a low-density patch off the path. Keep each region's existing landmark clear.
    let best=null,room=0;
    for(let k=0;k<24;k++){
      const cx=x+32+rand()*(w-64),cy=y+41+rand()*(h-61);
      if(near(cx,cy,70,34)||near(cx,cy-20,58,22))continue;
      if(lm&&Math.hypot(lm.x-cx,lm.y-26-cy)<88)continue;
      let d=40;
      for(const p of items)d=Math.min(d,Math.abs(cx-p.x)+Math.abs(cy-p.y)*1.6);
      if(d>room){room=d;best=[cx,cy]}
    }
    if(best&&room>13) {
      const [cx,cy]=best;
      if((land===0&&zone<3)||b.th==="crystal"||b.th==="desert")spring(cx,cy);
      else if(b.th!=="coral"&&!(land===2&&zone===1)){
        peak(cx-12,cy-3,.85);peak(cx+7,cy,1.3);peak(cx+19,cy+3,.7);
      }
    }
    for(const p of items){
      if(!p.lm) {
        ellipse(p.x+3,p.y+1,4+rand()*5,2,"#08142643",-.15);
        continue;
      }
      g.save();g.translate(p.x,p.y);
      const k=land===2?(wide?1.45:1.15):1;
      g.scale(k,k);
      wash(0,-21,58,sun+"56");
      ellipse(6,3,31,7,"#06142b55");
      if(land===0){
        // Raised turf with strata, a light rim and a path toward the landmark.
        ellipse(0,1,31,8,"#0c1526ab");
        ellipse(0,-1,30,7,"#675545");
        ellipse(0,-3,30,7,sun+"c1");
        ellipse(0,-2,29,6,["#77a74b","#326751","#486b56","#aacbdd","#773832"][zone]);
        for(let j=0;j<3;j++)ellipse(0,2+j*2.3,6+j,.95,"#e0bb81");
      }else{
        // Twin arcs with compass points around the realm's focal building.
        g.strokeStyle=sun+"a6";g.lineWidth=.9;
        for(const radius of [34,39]){
          g.beginPath();g.ellipse(0,-1,radius,radius*.27,0,0,Math.PI*2);g.stroke();
        }
        for(const dx of [-37,37])polygon([[dx,-7],[dx+2,-1],[dx,4],[dx-2,-1]],sun);
      }
      for(let j=0;j<7;j++){
        const dx=(j%2?1:-1)*(21+rand()*16),dy=-8-rand()*34;
        ellipse(dx,dy,.9,1.9,sun+"db");ellipse(dx,dy,2,.5,"#ffffffc4");
      }
      g.restore();
    }
    g.restore();
  };
})();
