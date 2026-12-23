(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  const fallback = {
    ol: "#0c1122", olw: 1.14, skin: "#f0c8a0", pupil: "#120a1e", eyeWhite: "#fff2c8",
    wood: "#8a6a48", woodLight: "#ad8a5e", woodDark: "#4a3624", plume: "#d0506a",
    goldL: "#f3d494", allyRing: "#6ac8ff", allyRingFill: "rgba(106,200,255,.18)",
    shadowRGB: "0,0,10", shadowA: .42,
    mount: ["#f6a070", "#cc5a3a", "#6a2420"], iron: ["#8a94a4", "#4d5664", "#2a3038"]
  };
  const palette = [
    { scale: .67, body: null, belly: ["#ffe2a7","#eb9b65","#9b4e43"], wing: ["#ffc18b","#e67770","#8f354d"], armor: ["#e4aa70","#a76944","#51323b"], trim: "#ffd496" },
    { scale: .78, body: ["#ff9978","#d1444f","#6a2039"], belly: ["#ffe0a4","#df8a69","#934453"], wing: ["#ff9789","#ae405a","#552046"], armor: null, trim: "#cdd9e8" },
    { scale: .90, body: ["#e86b83","#a82e51","#481b3b"], belly: ["#b6c6fc","#7778ac","#452c58"], wing: ["#da7898","#8b355f","#392449"], armor: ["#e7faff","#809fce","#384776"], trim: "#8febff" },
    { scale: 1.02, body: ["#ffe39c","#eb8745","#892b3c"], belly: ["#fff0ab","#eeb35b","#a05243"], wing: ["#ffbf78","#d45a52","#741e49"], armor: ["#fff5ba","#e1a34f","#875037"], trim: "#ffe8a0" },
    { scale: 1.10, body: ["#8689db","#41386f","#1b193e"], belly: ["#afb7fc","#686bc0","#383466"], wing: ["rgba(170,241,255,.85)","rgba(151,117,239,.67)","rgba(68,46,136,.37)"], armor: ["#c8c8ff","#6663ab","#29264f"], trim: "#e9dbff" }
  ];

  ART.DRAGON_STAGES = [
    { id: 0, name: "見習龍騎", minLv: 1, desc: "皮甲少年騎著圓滾滾的赤色幼龍，手持木柄短槍。" },
    { id: 1, name: "赤鱗龍騎", minLv: 5, desc: "赤鱗飛龍展開雙翼，紅纓鐵甲騎士握著鐵頭長槍。" },
    { id: 2, name: "蒼焰龍騎", minLv: 10, desc: "深紅鱗上的蒼焰與龍嘴火星，呼應銀藍騎士的藍焰龍槍。" },
    { id: 3, name: "金鱗龍王", minLv: 15, desc: "金骨紅翼、紅披風與雙叉龍槍，金色火星盤旋於光環之上。" },
    { id: 4, name: "星光傳說", minLv: 20, desc: "星座光鱗與星雲雙翼迎著光柱，王冠與光之龍槍照亮夜空。" }
  ];
  ART.DRAGON_FX = [
    { breath: ["#fff2b4","#ffad4e","#ee593a"], spark: "rgba(255,139,71,A)" },
    { breath: ["#fff7c4","#ffb44d","#f05236"], spark: "rgba(255,113,52,A)" },
    { breath: ["#e7ffff","#70dbff","#456de8"], spark: "rgba(100,207,255,A)" },
    { breath: ["#fffbd7","#ffd570","#f39435"], spark: "rgba(255,203,100,A)" },
    { breath: ["#ffffff","#d3c5ff","#9675fa"], spark: "rgba(195,170,255,A)" }
  ];
  ART.DRAGON_ART_VERSION = "929-dragon-1";
  ART.dragonStage = lv => lv >= 20 ? 4 : lv >= 15 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0;
  const clampStage = stage => Math.max(0, Math.min(4, Math.trunc(Number(stage)) || 0));
  const unit = (value, fallbackValue = 0) => value == null ? fallbackValue : Math.max(0, Math.min(1, Number(value) || 0));

  // 路徑指令依序是起點、直線、二次曲線、三次曲線。描邊沿用遊戲主題。
  function path(g, points, close) {
    g.beginPath();
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      if (p.length === 2) g.lineTo(...p);
      else if (p.length === 4) g.quadraticCurveTo(...p);
      else g.bezierCurveTo(...p);
    }
    if (close) g.closePath();
  }
  function paint(g, fill, stroke, width) {
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
  }
  function shape(g, p, fill, T) {
    path(g, p, true);
    paint(g, fill, T && T.ol, T && T.olw);
  }
  function line(g, p, color, width) {
    path(g, p, false);
    paint(g, null, color, width);
  }
  function oval(g, x, y, rx, ry, fill, T, angle = 0) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    paint(g, fill, T && T.ol, T && T.olw);
  }
  function sg3(g, x, y, w, h, colors) {
    const shade = g.createLinearGradient(x, y + h, x + w, y);
    shade.addColorStop(0, colors[2]);
    shade.addColorStop(.54, colors[1]);
    shade.addColorStop(1, colors[0]);
    return shade;
  }
  function glow(g, x, y, r, spark, alpha) {
    const shade = g.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, spark.replace("A", alpha));
    shade.addColorStop(1, spark.replace("A", 0));
    g.save();
    g.globalCompositeOperation = "lighter";
    oval(g, x, y, r, r, shade);
    g.restore();
  }
  function star(g, x, y, r, color) {
    const n = r * .26;
    shape(g, [[x,y-r],[x+n,y-n],[x+r,y],[x+n,y+n],[x,y+r],[x-n,y+n],[x-r,y],[x-n,y-n]], color);
  }

  const flap = [0, -2.5, 0, 2.1];
  const breathing = [0, -.7, -1.25, -.55];
  function poseFor(o) {
    if (o.cast || o.anim === "cast") return "cast";
    if (o.block || o.anim === "block") return "block";
    const attack = unit(o.attack, o.anim === "attack" ? .85 : 0);
    if (o.anim === "idle" || attack <= 0) return "idle";
    return attack > .65 ? "strike" : attack > .25 ? "follow" : "recover";
  }
  function rig(stage, frame, pose) {
    const striking = pose === "strike";
    const attack = striking ? 1 : pose === "follow" ? .65 : pose === "recover" ? .25 : 0;
    const block = pose === "block";
    const cast = pose === "cast";
    const b = breathing[frame] + (block ? 3.2 : 0);
    return {
      b, attack, block, cast,
      wing: flap[frame] * (block ? .38 : 1) + (block ? 4 : cast ? -1.8 : 0),
      hx: (stage === 0 ? 10 : 11) + attack * 2.1 + (block ? 1.4 : 0),
      hy: (stage === 0 ? -15.8 : -16.5) + b - (cast ? 3 : 0),
      angle: cast ? -.39 : block ? .12 : -attack * .07,
      sx: 3 + attack * 4.3 + (block ? 2.2 : 0),
      sy: -20 + b + (block ? 4 : 0),
      lance: cast ? -.91 : block ? -.06 : attack ? -.13 : -.56
    };
  }

  function wing(g, s, r, P, T, far) {
    const span = [ .60, .77, .88, .98, 1 ][s];
    g.save();
    g.translate(far ? 5 : -6.2, (far ? -14.6 : -11.5) + r.b);
    if (far) g.scale(-.81, .92);
    g.scale(span, span);
    const f = r.wing * (far ? -.7 : 1);
    const tips = [[-11,-20+f],[-17.4,-13+f*.65],[-16,-4+f*.25],[-11,2]];
    const [a,b,c,d] = tips;
    shape(g, [[0,2],[-4,-8,-7,-15+f,a[0],a[1]],[-13,-15+f,-16,-15+f,b[0],b[1]],
      [-14,-11+f,-13,-8+f,c[0],c[1]],[-12,-4,-10,-2,d[0],d[1]],[-7,-.8,-4,2,0,2]],
    sg3(g,-18,-21+f,17,23,P.wing), T);
    const bone = s >= 3 ? P.trim : P.body[0];
    line(g, [[-.5,.7],[-5,-10,-8,-14+f,a[0],a[1]]], bone, far ? .9 : 1.36);
    for (const [x,y] of tips.slice(1)) {
      line(g, [[-.5,.7],[-6,-7+f*.3,x,y]], bone, .7);
    }
    if (s === 4) {
      line(g, [[-13,-12+f],[-10,-8+f,-6,-14+f*.3,-3,-5]], "rgba(172,239,255,.6)", 1.1);
      star(g, -8, -9+f*.5, 1.35, "#f2e9ff");
      oval(g, -11,-5+f*.3,.52,.52,"#d5edff");
      oval(g, -6.2,-5+f*.31,.4,.4,"#f2e9ff");
    }
    g.restore();
  }

  function foot(g, x, y, P, T, reach = 0) {
    shape(g, [[x-3,y-7],[x+1,y-8,x+2,y-5],[x+2+reach,y-2],[x+5+reach,y-1,x+3+reach,y-.4],
      [x-1+reach*.7,y-.4],[x-4,y-2,x-3,y-7]], sg3(g,x-3,y-8,7+reach,8,P.body), T);
    line(g, [[x+1+reach,y-1.8],[x+2+reach,y-.8]], P.belly[0], .7);
    line(g, [[x+2.6+reach,y-1.9],[x+3.4+reach,y-.9]], P.belly[0], .7);
  }

  function mount(g, s, r, P, T) {
    const { b, attack } = r;
    const tail = s === 0 ? -17 : -22.8;
    shape(g, [[-6,-12+b],[-11,-7+b,-15,-6,tail,-10+b*.4],
      [tail+.5,-5,-15,-2,-10,-3],[-4,-3,0,-6,-.5,-10]],
    sg3(g,tail,-12+b,21,11,P.body),T);
    if (s) {
      shape(g, [[tail+2,-7],[tail-.35,-8.3],[tail+.3,-12+b*.4],[tail+4,-9]], P.trim, T);
      for (let i = 0; i < 3; i++) {
        const x = -17+i*3.2;
        shape(g, [[x,-7+b*.2],[x+.2,-10+b*.3],[x+2.8,-7.3+b*.4]], P.body[0], T);
      }
    }
    foot(g, -7, -.9, P, T);
    foot(g, 4, -.8, P, T, attack);
    oval(g, -1,-8.5+b*.64,s === 0 ? 10.5 : 11.2,6.4,sg3(g,-12,-15+b,23,13,P.body),T,-.13);
    shape(g, [[1,-12+b],[6,-17+b,12,-17+b],[15,-13+b,12,-8+b],[7,-3+b*.45,0,-4+b*.45],
      [4,-7+b,1,-12+b]], sg3(g,0,-17+b,14,15,P.belly),T);
    shape(g, [[4,-10+b],[5,-15+b,r.hx-3,r.hy-1],[r.hx+3,r.hy+1],
      [r.hx+4,r.hy+4,9,-7+b],[6,-7+b,4,-10+b]], sg3(g,4,r.hy-1,12,13,P.body),T);
    for (let i = 0; i < 3; i++) {
      line(g, [[5-i*.7,-11+b+i*2],[8-i*.7,-9.7+b*.85+i*2,11-i*.9,-11+b*.8+i*2]], P.belly[2], .7);
    }
    oval(g, -7,-4.7+b*.35,4,3.8,sg3(g,-11,-9+b,8,8,P.body),T,-.18);
    foot(g, -6, 0, P, T);
    if (attack > .4) {
      const x = 8 + attack * 3;
      shape(g, [[5,-10+b],[8,-10+b,x,-6-attack],[x+5,-8-attack],
        [x+5.8,-6.6-attack,x+3,-5.8-attack],[x-1,-3-attack,5,-6+b]], P.body[0], T);
      line(g, [[x+2,-6.3-attack],[x+3.9,-7.4-attack]], P.belly[0], .85);
    } else {
      foot(g, 7, 0, P, T);
    }
    if (s === 2) {
      shape(g, [[-5,-5+b*.4],[-8,-7+b,-6,-9+b],[-6,-6+b,-4,-8+b],
        [-4,-10+b,-3,-11+b],[-2,-8+b,-2,-7+b],[-3,-5+b,-5,-5+b*.4]], "#67cdf5");
    }
    if (s === 3) {
      for (let i = 0; i < 4; i++) {
        const x = -10+i*2.25, y = -10.5+b+(i%2)*1.7;
        line(g, [[x-1,y],[x,y+1.6,x+1,y]], P.trim, .8);
      }
    }
    if (s === 4) {
      const points = [[-9,-8+b*.5],[-6,-10+b*.5],[-3,-7+b*.5],[0,-9+b*.5]];
      line(g, points, "#929cf1", .65);
      for (const [x,y] of points) star(g,x,y,.87,"#edf4ff");
    }
  }

  function dragonHead(g, s, r, P, T) {
    g.save();
    g.translate(r.hx, r.hy);
    g.rotate(r.angle);
    if (s >= 1) {
      const h = [0, 0, 1.4, 2.4, 3][s];
      const horn = sg3(g,-9,-10-h,11,9,[P.trim,P.belly[1],P.belly[2]]);
      shape(g, [[-1,-3],[-1,-7,1,-8-h],[2.5,-5,3,-3]], horn, T);
      shape(g, [[-5,-3],[-7,-5,-8.2,-8-h],[-4,-8-h,-1.8,-4.8],[-2,-2]], horn, T);
      if (s >= 3) {
        shape(g, [[-5,0],[-9,-2,-12,-5],[-6,-5,-3,-2],[-3,2]], P.body[1],T);
        line(g, [[-10,-4],[-6,-3,-4,-1]], P.trim, .85);
      }
    } else {
      oval(g,-4,-3.1,2.1,3.2,P.body[0],T,-.48);
    }
    shape(g, [[-5.2,3],[-7.2,0,-5.2,-5,-1,-5.4],[2,-6,4,-4.4,5,-2.4],
      [8.4,-2.8,10,-1,9.7,1.1],[9.5,3.2,6.3,4.7,2.4,4.1],[-1,5,-4,4,-5.2,3]],
    sg3(g,-6,-6,16,11,P.body),T);
    if (r.cast) {
      shape(g, [[.7,2.6],[4,2.9,9.5,1.7],[9.6,5.2,7.2,6.1],[4,6.9,1,4.4]], P.body[0],T);
      shape(g, [[2,3],[6.7,3.2,9.3,1.8],[8.2,5.2,6,5.4],[3.6,5.2,2,3]], T.ol);
      shape(g, [[6.7,3.1],[7.6,2.9],[7.25,4.15]], T.eyeWhite);
    } else {
      line(g, [[3.6,2],[6,3.7,9.5,1.4]], T.ol, .71);
      if (s >= 2) shape(g, [[5.3,2.7],[6.45,2.73],[6.05,4.35]], T.eyeWhite,T);
    }
    const eye = s >= 2 ? P.trim : T.eyeWhite;
    oval(g, .8,-1.33,s ? 2.05 : 2.34,s ? 1.47 : 2.19,eye,T,s ? .16 : .06);
    oval(g, 1.55,-1.11,s >= 2 ? .42 : .81,1.02,T.pupil);
    oval(g, 1.83,-1.66,.38,.42,"#fff");
    oval(g, 7.45,-.45,.66,.44,T.ol,null,-.22);
    if (s === 0) oval(g,-.7,1.84,1.57,.78,"#f88d85");
    if (s >= 2) line(g, [[-4,.1],[-2.1,1.4,-.5,1.1]], P.trim, .85);
    if (s === 4) star(g,-2.5,-2.7,1.25,"#f5e1ff");
    g.restore();
  }

  function rider(g, s, r, P, T) {
    const lean = r.attack*1.6 + (r.block ? 1.7 : 0);
    g.save();
    g.translate(-2.9 + lean, -18.6 + r.b + (r.block ? 1.4 : 0));
    const metal = sg3(g,-5,-8,10,17,P.armor);
    if (s >= 3) {
      const cape = s === 3 ? ["#f98b86","#bd3454","#591f48"] : ["#baabff","#6255a1","#33264f"];
      shape(g, [[-2,-4],[-6,-1,-13,1+r.wing*.25],[-11,3,-13,7],[-7,5,-3,6],[1,1]],sg3(g,-13,-4,15,12,cape),T);
      line(g, [[-3,0],[-6,3,-11,5]], cape[0], .75);
    }
    // 馬鞍、垂下的短靴與護肩保留騎乘輪廓。
    oval(g,-.8,5.4,6.5,1.65,T.woodDark,T,-.13);
    shape(g, [[-2,2],[2,2,3,4],[.5,7],[2,8.4],[1,9.7,-2.6,9.2],[-3,7,-1,4]],metal,T);
    shape(g, [[-3.5,-4],[.2,-5.8,3.2,-3],[4,1,2.3,4.8],[-.8,6,-4.2,3],[-4.8,.1,-3.5,-4]],metal,T);
    line(g, [[-3.3,2],[.6,3.6,3,2]], s ? P.trim : T.woodLight, 1);
    oval(g,1.7,.06,.96,1.15,P.trim,T);
    const y = s === 0 ? -7.9 : -8.8;
    if (!s) {
      oval(g,-.2,y,4.95,5.05,T.skin,T);
      shape(g, [[-5,y+1],[-6,y-2,-4,y-4.9,0,y-5.45],[2,y-5.7,4,y-4.5,4.7,y-3],
        [1.9,y-3,1,y-1],[.2,y-2,-.8,y-3],[-1.5,y+.5,-2.2,y+.4],[-3,y-1,-4,y+1]], "#784547",T);
      oval(g,2.6,y+.1,.53,.76,T.pupil);
      line(g, [[1.5,y+2.2],[2.7,y+2.8,3.5,y+2]], "#985857", .58);
    } else {
      if (s === 1) {
        shape(g, [[1,y-3.5],[.5,y-9,-7,y-8.4],[-4,y-6,-6.4,y-4],[-2,y-5.3,-1,y-2]], T.plume,T);
      } else if (s === 2) {
        for (const dx of [-4.1,2.05]) {
          shape(g, [[dx,y-3],[dx-2.5,y-6.7,dx-2,y-8],[dx-.5,y-6,dx+2,y-4.2]],P.trim,T);
        }
      } else if (s === 3) {
        shape(g, [[0,y-3],[-5,y-4,-8,y-8.2],[-7.8,y-5,-6.9,y-3],[-8.4,y-3.8],[-6.3,y+.2,-3,y+.9]],P.trim,T);
        line(g, [[-7.1,y-5.8],[-5,y-3,-3.1,y-2]],P.armor[2],.7);
      } else {
        oval(g,-.2,y-7.85,5.5,1.65,null,{ol:"#dfcaff",olw:.9},-.1);
        shape(g, [[-3.7,y-4.3],[-4.4,y-7.35],[-2,y-6],[0,y-9.15],[1.6,y-6.2],[4.2,y-7.35],[3.6,y-4.3]],P.trim,T);
        star(g,0,y-7.05,1.25,"#fff");
      }
      shape(g, [[-4.7,y+2.5],[-6,y-2.3,-3.6,y-5.6,.5,y-5.6],[3.6,y-5.4,5,y-3.5,5.1,y+.5],
        [4.5,y+3.1,2.2,y+4.6],[-1.5,y+4.2,-4.7,y+2.5]],sg3(g,-5,y-6,10,11,P.armor),T);
      shape(g, [[-2,y-.6],[2,y-1.6,5,y-.9],[4.4,y+.9],[.8,y+.7,-1.7,y+1.7]],T.ol);
      line(g, [[1.2,y-.1],[3.65,y-.43]],s >= 2 ? P.trim : T.eyeWhite,.65);
      line(g, [[-.9,y+2.8],[2.4,y+2.75,4,y+1.8]],P.trim,.78);
    }
    oval(g, .9,-2.4,3.3,2.45,metal,T,-.28);
    g.restore();
    const arm = [[-1+lean,-20+r.b+(r.block?1.4:0)],[.5+lean,r.sy+2.8,r.sx,r.sy]];
    line(g,arm,T.ol,4.6);
    line(g,arm,P.armor[1],2.7);
  }

  function spear(g, s, r, P, T) {
    g.save();
    g.translate(r.sx,r.sy);
    g.rotate(r.lance);
    const end = [9,13,14.2,15.5,14.4][s];
    const shaft = [[s ? -10.3 : -7.2,0],[end,0]];
    line(g,shaft,T.ol,s === 4 ? 3 : 2.65);
    line(g,shaft,s === 4 ? "#d9c6ff" : s >= 3 ? T.goldL : T.woodLight,s ? 1.32 : 1.13);
    if (s === 4) line(g,shaft,"#fff",.55);
    g.translate(end,0);
    const blade = sg3(g,-3,-4,7,8,s < 2 ? ["#f7f8ff","#aebbd0","#5e7087"] : [P.trim,P.belly[0],P.armor[1]]);
    if (s === 3) {
      shape(g,[[-3,0],[-1,-3.4],[3.35,-3.9],[1.25,-1.5],[.15,0],[1.25,1.5],[3.35,3.9],[-1,3.4]],blade,T);
    } else {
      const tip = s ? 3.9 : 2.6;
      shape(g,[[-3,0],[-1.5,-2.35],[tip,0],[-1.5,2.35]],blade,T);
      line(g,[[-2,0],[tip-.78,0]],s === 4 ? "#fff" : P.trim,.65);
    }
    if (s === 2) {
      shape(g,[[-4,-.6],[-2,-4,-.1,-4.4],[-.4,-2,1.5,-2.2],[1.5,-3.2,3,-2.4],[2.3,-1,3.4,-.65],
        [.9,.6,-1.8,1],[-4,-.6]],"#87e6ff");
    } else if (s === 4) {
      star(g,-.7,0,3.5,"#e2d2ff");
      star(g,-.7,0,1.7,"#fff");
    }
    g.restore();
    oval(g,r.sx,r.sy,1.7,1.55,s === 0 ? T.skin : P.armor[0],T);
  }

  // 以腳底為原點。翅膀、前爪與槍尖共用同一組姿態座標。
  function body(g, s, frame, pose, T) {
    const colors = palette[s];
    const P = { ...colors, body: colors.body || T.mount, armor: colors.armor || T.iron };
    const r = rig(s, frame, pose);
    g.save();
    g.scale(P.scale,P.scale);
    wing(g,s,r,P,T,true);
    mount(g,s,r,P,T);
    wing(g,s,r,P,T,false);
    rider(g,s,r,P,T);
    dragonHead(g,s,r,P,T);
    spear(g,s,r,P,T);
    g.restore();
  }

  function aura(g, s, sel, T) {
    const w = [11,13,15,18,20][s];
    oval(g,-.5,.8,w,3.3,"rgba("+T.shadowRGB+","+T.shadowA+")");
    if (s >= 3) {
      const fx = ART.DRAGON_FX[s];
      g.save();
      g.translate(0,-1);
      g.scale(1,.34);
      glow(g,0,0,w+1,fx.spark,s === 4 ? .54 : .35);
      g.restore();
      if (s === 4) {
        const beam = g.createLinearGradient(0,-35,0,4);
        beam.addColorStop(0,"rgba(179,151,255,0)");
        beam.addColorStop(.66,"rgba(179,151,255,.21)");
        beam.addColorStop(1,"rgba(223,210,255,.59)");
        shape(g,[[-11,-34],[9,-34],[13,1],[5,6,-13,2]],beam);
        line(g,[[-8,-21],[-11,1]],"rgba(217,214,255,.32)",.75);
        line(g,[[7,-28],[10,1]],"rgba(217,214,255,.44)",.75);
      }
      oval(g,0,.6,w+1,3.8,null,{ol:fx.breath[1],olw:1});
      oval(g,0,.65,w-3,2.3,null,{ol:fx.spark.replace("A",.55),olw:.65});
    }
    if (sel) {
      oval(g,0,.8,w+3,4.5,T.allyRingFill,{ol:T.allyRing,olw:1.3});
      oval(g,0,.8,w+5,5.5,null,{ol:"rgba(204,245,255,.7)",olw:.7});
    }
  }

  function breath(g, s, frame) {
    const r = rig(s,frame,"cast");
    const scale = palette[s].scale;
    const [inner,mid,outer] = ART.DRAGON_FX[s].breath;
    g.save();
    g.scale(scale,scale);
    g.translate(r.hx,r.hy);
    g.rotate(r.angle);
    g.translate(9.15,3.65);
    const l = [23,26,29,33,36][s], f = [0,2,1,-1][frame], w = 4.5+s*.75;
    glow(g,l*.53,0,l*.67,ART.DRAGON_FX[s].spark,.43);
    const grad = sg3(g,0,-w,l,w*2,[outer,mid,inner]);
    shape(g,[[0,0],[5,-4,l*.51,-w-f],[l*.73,-w-3,l-3,-w-f],[l*.69,-w+2,l,-3],
      [l-2,0,l+3,f+2],[l*.64,2,l*.49,w+f],[l*.47,2,l*.27,3],[5,4,0,0]],grad);
    shape(g,[[.3,0],[l*.25,-2.6,l*.75,-2.5-f],[l*.53,0,l*.84,1+f],
      [l*.42,1.1,l*.48,3.8],[l*.2,2.2,.3,0]],inner);
    const ember = s === 4 ? star : (ctx,x,y,radius,color) => oval(ctx,x,y,radius,radius*.65,color);
    ember(g,l*.73,-w-f-2,1.25,mid);
    ember(g,l*.93,3+f,1,inner);
    ember(g,l*.46,w+f+2,.85,mid);
    g.restore();
  }

  // 本體、白色遮罩與大型特效按解析度獨立快取。命中時只混合現成影像。
  const bodyBox = { x:-29, y:-51, w:59, h:54 };
  const auraBox = { x:-29, y:-40, w:58, h:65 };
  const breathBox = { x:0, y:-60, w:78, h:56 };
  const cache = new Map();
  const CACHE_MAX = 3_600_000;
  let cachePx = 0;
  let themeRef;
  let theme;

  function qOf(g) {
    const m = g.getTransform && g.getTransform();
    const scale = m ? Math.max(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d)) : 1;
    return Math.max(1,Math.min(4,Math.ceil(scale*2)/2));
  }
  function sprite(key, q, box, draw) {
    key += "@" + q;
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key,hit); return hit; }
    const w = Math.ceil(box.w*q), h = Math.ceil(box.h*q);
    const cv = root.document ? root.document.createElement("canvas") : new root.OffscreenCanvas(w,h);
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    g.setTransform(w/box.w,0,0,h/box.h,-box.x*w/box.w,-box.y*h/box.h);
    g.lineJoin = g.lineCap = "round";
    draw(g,cv);
    const px = w*h;
    while (cachePx+px > CACHE_MAX && cache.size) {
      const oldest = cache.keys().next().value;
      cachePx -= cache.get(oldest).px;
      cache.delete(oldest);
    }
    const entry = { cv, box, px };
    cache.set(key,entry);
    cachePx += px;
    return entry;
  }
  function blit(g, entry) {
    const { cv, box } = entry;
    g.drawImage(cv,box.x,box.y,box.w,box.h);
  }
  ART.dragonCacheInfo = () => ({ n: cache.size, px: cachePx, max: CACHE_MAX });
  ART.clearDragonCache = () => { cache.clear(); cachePx = 0; };

  function motes(g, s, t, frame, pose) {
    if (s < 2) return;
    const fx = ART.DRAGON_FX[s], k = palette[s].scale;
    const r = rig(s,frame,pose);
    if (s === 2 && !r.cast) {
      g.save();
      g.scale(k,k);
      g.translate(r.hx,r.hy);
      g.rotate(r.angle);
      g.globalCompositeOperation = "lighter";
      for (let i=0;i<3;i++) {
        const p = ((t*1.9+i/3)%1+1)%1;
        oval(g,9.4+p*5,2-p*3,.8-p*.35,.7-p*.35,fx.spark.replace("A",1-p));
      }
      g.restore();
      return;
    }
    if (s < 3) return;
    g.globalCompositeOperation = "lighter";
    const count = s === 4 ? 8 : 5;
    for (let i=0;i<count;i++) {
      const a = t*(s === 4 ? 1.8 : 1.25) + i*2.39996;
      const x = Math.cos(a)*(17+i%3*3)*k;
      const y = (-4-(i%4)*9+Math.sin(a*1.8)*3)*k;
      const radius = .63 + (1+Math.sin(a*2))*.4;
      if (s === 4 && i%2 === 0) star(g,x,y,radius*1.6,fx.breath[1]);
      else oval(g,x,y,radius,radius,fx.spark.replace("A",.46+radius*.34));
    }
  }

  ART.drawDragon = function (g, x, y, o = {}) {
    const alpha = unit(o.alpha,1);
    if (!alpha) return;
    if (themeRef !== ART.theme || !theme) {
      themeRef = ART.theme;
      theme = { ...fallback, ...themeRef };
      ART.clearDragonCache();
    }
    const s = o.stage == null ? ART.dragonStage(o.lv) : clampStage(o.stage);
    const t = Number.isFinite(+o.t) ? +o.t : 0;
    const frame = Math.floor(t*4)&3;
    const pose = poseFor(o), q = qOf(g);
    const key = s + "|" + frame + "|" + pose;
    const base = sprite(key,q,bodyBox,c => body(c,s,frame,pose,theme));
    g.save();
    g.translate(x,y+5);
    if ((o.facing || o.dir || 1) < 0) g.scale(-1,1);
    g.globalAlpha *= alpha;
    if (!o.noFx) blit(g,sprite("a|"+s+"|"+!!o.sel,q,auraBox,c => aura(c,s,o.sel,theme)));
    blit(g,base);
    const flash = unit(o.flash);
    if (flash) {
      const white = sprite("w|"+key,q,bodyBox,(c,cv) => {
        c.setTransform(1,0,0,1,0,0);
        c.drawImage(base.cv,0,0);
        c.globalCompositeOperation = "source-in";
        c.fillStyle = "#fff";
        c.fillRect(0,0,cv.width,cv.height);
      });
      g.save();
      g.globalAlpha *= flash*.86;
      blit(g,white);
      g.restore();
    }
    if (!o.noFx) {
      if (pose === "cast") blit(g,sprite("f|"+s+"|"+frame,q,breathBox,c => breath(c,s,frame)));
      motes(g,s,t,frame,pose);
    }
    g.restore();
  };

  // 血條保留所有姿勢的頭頂空間，圖示再依身形和特效選取取景框。
  ART.dragonTop = stage => [-19,-26,-30,-36,-39][clampStage(stage)];
  ART.dragonIcon = function (canvas, stage, pose = "idle") {
    if (!canvas || !canvas.width || !canvas.height) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    const s = clampStage(stage), k = palette[s].scale;
    const o = { stage:s, t:.04, ...(typeof pose === "string" ? { anim:pose } : pose) };
    const r = rig(s,0,poseFor(o));
    const selected = o.sel && !o.noFx;
    const fullStance = r.attack || r.block;
    let left = Math.min(-24.5*k, selected ? -[17,19,21,24,26][s] : 0);
    let right = Math.max((fullStance ? 28 : s === 2 && !o.noFx ? 26 : 23)*k, -left);
    if (r.cast && !o.noFx) right = (53+s*3.5)*k;
    if ((o.facing || o.dir || 1) < 0) [left,right] = [-right,-left];
    const top = r.cast && !o.noFx ? [-27,-34,-41,-47,-53][s] : ART.dragonTop(s);
    const bottom = selected || (s >= 3 && !o.noFx) ? 12 : 10;
    const sc = Math.min(canvas.width/(right-left+4),canvas.height/(bottom-top+4));
    g.save();
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,canvas.width,canvas.height);
    g.setTransform(sc,0,0,sc,canvas.width/2-(right+left)*sc/2,canvas.height/2-(top+bottom)*sc/2);
    ART.drawDragon(g,0,0,o);
    g.restore();
  };
})(typeof window !== "undefined" ? window : globalThis);
