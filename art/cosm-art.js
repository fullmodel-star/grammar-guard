(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  const TAU = Math.PI * 2;
  const mod = (n, d) => {
    const result = n % d;
    return result < 0 ? result + d : result;
  };
  const clock = t => Number.isFinite(t) ? t : 0;
  const clamp = n => Math.max(0, Math.min(1, n));
  const BASE = { ol: "#0c1122", olw: 1.14, pupil: "#120a1e", goldL: "#f3d494" };
  const COLORS = {
    paper: ["#fff8db", "#ecdcae", "#b09370"],
    violet: ["#dab4ff", "#8e59c6", "#492972"],
    pencil: ["#e9b67c", "#bd7f56", "#714754"],
    honey: ["#fff6bd", "#ffd36a", "#e29a39"],
    cloud: ["#ffffff", "#d4e6f6", "#8aa8c8"],
    jelly: ["#d5feff", "#7acbef", "#6e6cce"],
    fox: ["#ffb878", "#f0722a", "#a83e14"],
    navy: ["#778bb6", "#40547d", "#242b53"],
    deepIce: ["#dcfbff", "#52bce4", "#1a5a90"],
    owl: ["#bfc0ff", "#6b68c7", "#3c336d"],
    dragon: ["#ffbc89", "#ef6a67", "#9b3552"],
    whale: ["#a1abff", "#515bb1", "#282758"]
  };
  const theme = () => ART.theme || BASE;
  const palette = key => theme()[key] || COLORS[key];
  const catalog = rows => rows.map(([id, name, rarity, desc]) => ({ id, name, rarity, desc }));

  ART.PETS = catalog([
    ["bookbat", "書本蝙蝠", 0, "牠拍著書頁飛，書籤還會跟著搖。"],
    ["pencilhog", "鉛筆刺蝟", 0, "牠背著彩色鉛筆，一走路就搖來搖去。"],
    ["abcchick", "字母小雞", 0, "牠挺著寫有 A 的小肚子，蹦蹦跳跳。"],
    ["cloudsheep", "雲朵綿羊", 1, "牠的羊毛像一團白雲，會飄在半空中。"],
    ["starjelly", "星星水母", 1, "牠的帽子透著星光，三條小觸手在空中搖。"],
    ["lanternfox", "燈籠狐", 1, "牠用尾巴上的小燈籠照亮前方。"],
    ["icepenguin", "冰晶企鵝", 2, "牠戴著三尖冰冠，走起路來像在滑冰。"],
    ["thunderowl", "雷光貓頭鷹", 2, "牠翅膀上的閃電亮了，就會冒出小電花。"],
    ["babydragon", "幼龍寶寶", 3, "牠拍著小翅膀，偶爾吐出一口暖暖的小火。"],
    ["skywhale", "星空小鯨", 3, "牠背著一片夜空，噴出的水花都是小星星。"]
  ]);
  ART.AURAS = catalog([
    ["leaf", "落葉環", 0, "綠葉繞著你的腳尖打轉。"],
    ["frost", "霜雪環", 1, "亮亮的雪花從冰藍色的圈裡升起。"],
    ["ember", "火花環", 1, "橘紅色的火星像小營火一樣往上跳。"],
    ["sakura", "櫻花環", 1, "粉紅花瓣繞著你轉了一圈又一圈。"],
    ["thunder", "雷電環", 2, "金黃的小閃電沿著藍紫色光圈跳動。"],
    ["rainbow", "彩虹環", 2, "彩色光帶像緞帶一樣繞著你的腳。"],
    ["goldsun", "金陽環", 3, "腳邊升起金色的光，就像一輪小太陽。"],
    ["galaxy", "銀河環", 3, "兩道星光繞過彼此，小星星跟著往上飛。"]
  ]);
  ART.TRAILS = catalog([
    ["flame", "烈焰", 1, "揮出一彎橘色火焰，火星跟著飛出去。"],
    ["frost", "寒冰", 1, "揮出一道冰藍月牙，尖尖的冰晶向外飛。"],
    ["petal", "花瓣", 1, "揮出一道粉紅光弧，撒下旋轉的花瓣。"],
    ["spark", "雷電", 2, "一道曲折的閃電帶著小電花跳出去。"],
    ["shadow", "暗影紫", 2, "兩彎紫色暗影甩出亮晶晶的碎片。"],
    ["rainbow", "彩虹", 2, "揮出五色彩虹，灑下一串彩色光點。"],
    ["gold", "金光", 3, "揮出像陽光一樣亮的金色光弧。"],
    ["stardust", "星塵", 3, "揮出藍紫色的光弧，小星星四散飛開。"]
  ]);

  // 角色路徑共用圓角描邊，三色漸層的亮面跟著主題方向。
  function sg3(c, x, r, colors) {
    const g = c.createLinearGradient(x - r, 0, x + r, 0);
    const left = theme().lightLeft;
    g.addColorStop(0, colors[left ? 0 : 2]);
    g.addColorStop(.52, colors[1]);
    g.addColorStop(1, colors[left ? 2 : 0]);
    return g;
  }
  function ellipse(c, x, y, rx, ry, turn = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, TAU);
  }
  function path(c, points, close = true) {
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) c.lineTo(x, y);
    if (close) c.closePath();
  }
  function fill(c, color) {
    c.fillStyle = color;
    c.fill();
  }
  function stroke(c, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function ink(c, color, width = theme().olw ?? BASE.olw) {
    fill(c, color);
    stroke(c, theme().ol || BASE.ol, width);
  }
  function orb(c, x, y, rx, ry, color, turn = 0) {
    ellipse(c, x, y, rx, ry, turn);
    ink(c, sg3(c, x, rx, palette(color)));
  }
  function dot(c, x, y, r, color) {
    ellipse(c, x, y, r, r);
    fill(c, color);
  }
  function line(c, points, color, width) {
    path(c, points, false);
    stroke(c, color, width);
  }
  function rays(c, x, y, r, count, inner, angle = -Math.PI / 2) {
    c.beginPath();
    for (let i = 0; i < count * 2; i++) {
      const a = angle + i * Math.PI / count;
      const d = r * (i % 2 ? inner : 1);
      if (!i) c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
  }
  function glow(c, x, y, rx, ry, rgb, strength) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, "rgba(" + rgb + "," + strength + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ellipse(c, 0, 0, rx, rx);
    fill(c, g);
    c.restore();
  }
  function eye(c, x, y, blink, scale = 1) {
    const pupil = theme().pupil || BASE.pupil;
    if (blink) {
      line(c, [[x - .57 * scale, y], [x, y + .16], [x + .57 * scale, y]], pupil, .52);
      return;
    }
    ellipse(c, x, y, .66 * scale, .83 * scale);
    fill(c, pupil);
    dot(c, x + .19 * scale, y - .25 * scale, .22 * scale, "#fff6df");
  }
  function smile(c, x, y) {
    c.beginPath();
    c.moveTo(x - .43, y);
    c.quadraticCurveTo(x, y + .63, x + .49, y - .03);
    stroke(c, theme().pupil || BASE.pupil, .42);
  }

  // 八幀循環。身體以腳底為原點，離地的位移在畫本體前套用。
  const WAVE = [0, .7, 1, .7, 0, -.7, -1, -.7];
  const PET = {
    bookbat(c, f) {
      const tip = -6 - WAVE[f] * 2.7;
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        c.beginPath();
        c.moveTo(0, -5.6);
        c.quadraticCurveTo(3.4, tip - 2.3, 6.6, tip - .7);
        c.lineTo(6.2, tip + 2.7);
        c.quadraticCurveTo(3.1, tip + .9, 0, -3.1);
        c.closePath();
        ink(c, palette("violet")[1]);
        c.beginPath();
        c.moveTo(.15, -5.9);
        c.quadraticCurveTo(3.5, tip - 2.35, 6.2, tip - .95);
        c.lineTo(5.85, tip + 1.92);
        c.quadraticCurveTo(2.7, tip + .7, .15, -3.85);
        c.closePath();
        ink(c, sg3(c, 3, 3, palette("paper")), .53);
        line(c, [[2, -5.8], [3.5, tip - .75], [5.4, tip - .6]], "#a68e82", .35);
        c.restore();
      }
      line(c, [[-2.9, -4.8], [-3.5 + WAVE[f] * .4, -2.1]], "#e86f84", .8);
      path(c, [[-2.7, -4.9], [-2.6, -7.6], [-.65, -5.9], [1.15, -6], [2.56, -7.35], [2.77, -4.2]]);
      ink(c, sg3(c, 0, 2.7, palette("violet")), .86);
      orb(c, 0, -3.33, 2.85, 2.82, "violet");
      eye(c, -.96, -3.7, f === 7);
      eye(c, 1.35, -3.75, f === 7);
      smile(c, .4, -2.48);
    },
    pencilhog(c, f) {
      const colors = ["#ea819c", "#ffc76a", "#6bd9bb", "#85a9ff"];
      colors.forEach((color, i) => {
        c.save();
        c.translate(-3.5 + i * 1.65, -5.17);
        c.rotate(-.62 + i * .29 + WAVE[f] * .085);
        path(c, [[-.72, .9], [-.72, -2.65], [0, -4.08], [.72, -2.65], [.72, .9]]);
        ink(c, color, .72);
        path(c, [[-.62, -2.65], [0, -3.93], [.62, -2.65]]);
        fill(c, "#f9deaa");
        dot(c, 0, -3.74, .26, color);
        c.restore();
      });
      orb(c, -1.2, -1.03, .95, .58, "pencil");
      orb(c, 2.41, -1.03, .95, .58, "pencil");
      orb(c, -.35, -3.53, 4.55, 2.73, "pencil");
      orb(c, 2.53, -2.97, 2.37, 1.78, "paper");
      eye(c, 2.51, -3.38, f === 7);
      dot(c, 4.65, -3.08, .58, BASE.pupil);
      dot(c, 3.13, -2.4, .39, "#f19b93");
    },
    abcchick(c, f) {
      orb(c, -1.63, -.81, 1.05, .5, "honey");
      orb(c, 1.65, -.81, 1.05, .5, "honey");
      path(c, [[-1.5, -8.7], [-1.2, -10], [0, -9.2], [.95, -10.05], [1.15, -8.34]]);
      ink(c, "#ffbb61", .68);
      orb(c, 0, -4.72, 4.03, 4.09, "honey");
      orb(c, -3.38, -4.17, 1.05, 1.64, "honey", .35 + WAVE[f] * .23);
      ellipse(c, .8, -3.41, 2.15, 2.38);
      fill(c, "#fff0ad");
      eye(c, -.49, -6.55, f === 7);
      eye(c, 2.11, -6.58, f === 7);
      path(c, [[.38, -5.85], [2.08, -5.83], [1.25, -4.99]]);
      ink(c, "#f69148", .5);
      // 胸前的 A 由兩筆路徑組成。
      line(c, [[-.36, -2.02], [.86, -4.44], [1.94, -2.02]], "#9a492a", .67);
      line(c, [[.17, -2.87], [1.59, -2.87]], "#9a492a", .55);
    },
    cloudsheep(c, f) {
      for (const x of [-2.55, 1.1]) orb(c, x, -.93, .64, .76, "navy", WAVE[f] * .25);
      c.beginPath();
      c.moveTo(-3.7, -2);
      c.bezierCurveTo(-6.35, -2.1, -6.3, -5.7, -4.32, -6.13);
      c.bezierCurveTo(-4.6, -8.72, -1.45, -9.32, -.4, -7.84);
      c.bezierCurveTo(.78, -9.05, 2.92, -8.29, 3.3, -6.76);
      c.bezierCurveTo(6.05, -6.25, 5.79, -2.35, 3.75, -2.04);
      c.quadraticCurveTo(.4, -.06, -3.7, -2);
      c.closePath();
      ink(c, sg3(c, 0, 5.7, palette("cloud")));
      orb(c, .2, -5.68, 1.07, .75, "navy", .43);
      orb(c, 4.36, -5.58, .89, .63, "navy", -.44);
      orb(c, 2.41, -4.5, 2.17, 2.14, "navy");
      orb(c, 1.95, -6.48, 1.55, .78, "cloud");
      eye(c, 2.02, -4.66, f === 7, .83);
      eye(c, 3.61, -4.66, f === 7, .83);
      smile(c, 3, -3.74);
    },
    starjelly(c, f) {
      for (let i = -1; i <= 1; i++) {
        c.beginPath();
        c.moveTo(i * 2.15, -3.8);
        c.bezierCurveTo(i * 2.17 - WAVE[f], -2.1, i * 2.3 + WAVE[f], -1.5, i * 2.6 + WAVE[f] * .75, -.52 - Math.abs(i) * .56);
        stroke(c, "#564986", 1.45);
        stroke(c, ["#dfbaff", "#acfbff", "#f1bcff"][i + 1], .65);
      }
      c.beginPath();
      c.moveTo(-4.75, -3.61);
      c.bezierCurveTo(-5.3, -7.2, -2.4, -9.6, .15, -9.56);
      c.bezierCurveTo(3.25, -9.56, 5.2, -6.99, 4.73, -3.6);
      c.quadraticCurveTo(3.89, -2.58, 2.4, -3.31);
      c.quadraticCurveTo(1.18, -2.43, 0, -3.25);
      c.quadraticCurveTo(-1.2, -2.48, -2.5, -3.28);
      c.quadraticCurveTo(-4, -2.6, -4.75, -3.61);
      c.closePath();
      c.globalAlpha *= .83;
      ink(c, sg3(c, 0, 4.8, palette("jelly")));
      c.globalAlpha /= .83;
      rays(c, -.95, -7.15, 1.77, 5, .45);
      fill(c, "#fff9bd");
      dot(c, 2.39, -7.28, .38, "#f3ffff");
      eye(c, -.93, -4.83, f === 7, .83);
      eye(c, 1.64, -4.83, f === 7, .83);
      smile(c, .54, -4.08);
    },
    lanternfox(c, f) {
      const tailY = -5.48 + WAVE[f] * .57;
      c.beginPath();
      c.moveTo(-.7, -1.81);
      c.quadraticCurveTo(-5.5, -.54, -5.66, tailY);
      c.quadraticCurveTo(-3.74, tailY - 1.42, -3.38, -4.4);
      c.quadraticCurveTo(-2.46, -3.04, -.4, -3.57);
      c.closePath();
      ink(c, sg3(c, -3, 3, palette("fox")));
      orb(c, -5.65, tailY, 1.71, 1.82, "honey");
      line(c, [[-6.18, tailY - 1.41], [-6.42, tailY], [-6.12, tailY + 1.35]], "#a65837", .46);
      line(c, [[-5.1, tailY - 1.41], [-4.88, tailY], [-5.14, tailY + 1.35]], "#a65837", .46);
      orb(c, -.8, -2.45, 2.88, 2.03, "fox");
      path(c, [[-1.91, -5.65], [-1.6, -9.9], [.53, -8.1], [2.55, -8.22], [4.62, -9.92], [4.57, -6.1], [5.01, -4.83], [3.77, -3.42], [1.8, -2.6], [-.3, -3.31]]);
      ink(c, sg3(c, 1.5, 3.8, palette("fox")));
      path(c, [[-.75, -7.07], [-.91, -8.47], [.16, -7.64]]);
      fill(c, "#ffd09b");
      path(c, [[-1.19, -5.12], [1.53, -4.81], [2.77, -5.41], [4.71, -4.75], [3.64, -3.58], [1.84, -2.99], [.14, -3.53]]);
      fill(c, "#fff0ce");
      eye(c, .53, -5.56, f === 7, .86);
      eye(c, 3.45, -5.73, f === 7, .86);
      dot(c, 2.6, -4.65, .45, BASE.pupil);
    },
    icepenguin(c, f) {
      orb(c, -1.54, -.85, 1.26, .59, "honey");
      orb(c, 1.85, -.85, 1.25, .59, "honey");
      orb(c, 0, -4.4, 3.68, 4.05, "navy");
      orb(c, -3.17, -3.6, .95, 1.68, "navy", .39 + WAVE[f] * .22);
      ellipse(c, .64, -3.82, 2.54, 3.07, -.12);
      fill(c, sg3(c, .64, 2.54, palette("cloud")));
      path(c, [[-2.55, -7.58], [-2.97, -10.01], [-1.14, -9.39], [.32, -11.49], [1.33, -9.57], [3.34, -10.21], [2.81, -7.56]]);
      ink(c, sg3(c, 0, 3.2, palette("deepIce")), .81);
      line(c, [[-.44, -8.39], [.31, -10.62], [.83, -8.46]], "#eaffff", .43);
      eye(c, -.49, -5.37, f === 7);
      eye(c, 1.92, -5.48, f === 7);
      path(c, [[.29, -4.53], [2.15, -4.62], [1.29, -3.54]]);
      ink(c, "#f2b364", .52);
    },
    thunderowl(c, f) {
      path(c, [[-3.61, -6.71], [-4.26, -9.4], [-1.75, -8.06], [1.6, -8.21], [3.97, -9.56], [3.66, -6.1]]);
      ink(c, sg3(c, 0, 4, palette("owl")), .87);
      orb(c, 0, -4.4, 3.86, 3.97, "owl");
      c.save();
      c.translate(-3.17, -4.5);
      c.rotate(.19 + WAVE[f] * .48);
      orb(c, 0, 0, 1.36, 2.59, "owl");
      path(c, [[-.25, -1.85], [-.96, .22], [-.09, .12], [-.45, 1.96], [1, -.53], [.16, -.36], [.52, -1.76]]);
      fill(c, "#ffe389");
      c.restore();
      orb(c, -.51, -5.66, 1.72, 1.61, "paper");
      orb(c, 1.97, -5.64, 1.6, 1.55, "paper");
      eye(c, -.23, -5.52, f === 7);
      eye(c, 2.09, -5.5, f === 7);
      path(c, [[.38, -4.54], [1.66, -4.59], [1, -3.51]]);
      ink(c, "#ffc160", .51);
      line(c, [[.36, -1.1], [.97, -.91], [1.67, -1.13]], theme().goldL || BASE.goldL, .58);
    },
    babydragon(c, f) {
      c.beginPath();
      c.moveTo(-.72, -1.81);
      c.quadraticCurveTo(-4.95, -.12, -6.47, -3.7);
      c.lineTo(-5.71, -5.17);
      c.quadraticCurveTo(-4.92, -2.09, -1.08, -3.57);
      c.closePath();
      ink(c, sg3(c, -3, 3.7, palette("dragon")), .91);
      orb(c, .05, -3.54, 3.31, 2.98, "dragon");
      const wing = -8.22 - WAVE[f] * 1.11;
      path(c, [[-1.19, -4.08], [-4.18, -4.92], [-4.88, wing + .3], [-2.81, wing + 1.63], [-2.17, wing + .89], [-.62, -5.46]]);
      ink(c, sg3(c, -2.7, 2.3, palette("violet")), .83);
      line(c, [[-4.06, wing + 1.13], [-2.47, -5.6], [-1.37, -5.1]], "#e9ace4", .49);
      path(c, [[.5, -8.3], [.6, -10.28], [1.87, -9.17], [2.37, -10.64], [3.26, -8.6]]);
      ink(c, "#ffe5ad", .64);
      orb(c, 2.23, -6.43, 3.3, 2.69, "dragon");
      orb(c, 4.03, -5.73, 1.65, 1.05, "honey");
      eye(c, 2.42, -6.83, f === 7);
      dot(c, 4.81, -5.95, .25, "#8d4255");
      smile(c, 4.3, -5.37);
      orb(c, 1.64, -.98, 1.4, .65, "dragon");
    },
    skywhale(c, f) {
      const tail = -4.5 + WAVE[f] * 1.5;
      c.beginPath();
      c.moveTo(-2.4, -4.6);
      c.quadraticCurveTo(-5, tail + .49, -5.87, tail - 1.13);
      c.quadraticCurveTo(-8, tail - 2.01, -7.34, tail - 3.64);
      c.quadraticCurveTo(-6.02, tail - 3.6, -5.39, tail - 2.77);
      c.quadraticCurveTo(-4.87, tail - 3.96, -3.73, tail - 4);
      c.quadraticCurveTo(-3.2, tail - 2.27, -4.52, tail - 1.14);
      c.quadraticCurveTo(-3.71, tail, -2.06, -3.45);
      c.closePath();
      ink(c, sg3(c, -5.6, 2.25, palette("whale")), .9);
      orb(c, .73, -4.63, 5.02, 3.91, "whale");
      c.beginPath();
      c.moveTo(-3.71, -3.27);
      c.quadraticCurveTo(.93, -4.72, 5.23, -3.49);
      c.bezierCurveTo(4.21, -.45, -.95, -.34, -3.71, -3.27);
      fill(c, sg3(c, .5, 4.65, palette("jelly")));
      orb(c, -.96, -2.91, .93, 1.62, "whale", -.82 + WAVE[f] * .29);
      rays(c, -1.29, -6.2, 1.24, 4, .35);
      fill(c, "#ffefad");
      dot(c, .34, -7.28, .35, "#d1c6ff");
      eye(c, 3.45, -4.99, f === 7);
      smile(c, 4.26, -3.98);
    }
  };

  // 離屏圖依解析度和主題快取，命中時移到 Map 尾端。
  const PET_BOX = { w: 20, h: 16, ox: 10, oy: 13 };
  const AURA_BOX = { w: 34, h: 16, ox: 17, oy: 8 };
  const cache = new Map();
  const CACHE_PIXELS = 2500000;
  let cachePixels = 0;
  let activeTheme;
  function qOf(ctx) {
    const m = ctx.getTransform?.();
    const scale = m ? Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) : 1;
    return Math.min(8, Math.max(1, Math.ceil(scale * 2) / 2));
  }
  function sprite(ctx, key, box, draw) {
    const t = theme();
    if (t !== activeTheme) {
      cache.clear();
      cachePixels = 0;
      activeTheme = t;
    }
    const q = qOf(ctx);
    const k = [key, q, t.region, t.ol, t.olw, t.lightLeft].join("|");
    let entry = cache.get(k);
    if (entry) {
      cache.delete(k);
      cache.set(k, entry);
      return entry;
    }
    const w = Math.ceil(box.w * q);
    const h = Math.ceil(box.h * q);
    let canvas;
    if (root.document) {
      canvas = root.document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
    } else if (typeof root.OffscreenCanvas === "function") {
      canvas = new root.OffscreenCanvas(w, h);
    }
    const c = canvas?.getContext("2d");
    if (!c) return null;
    c.setTransform(q, 0, 0, q, box.ox * q, box.oy * q);
    c.lineJoin = c.lineCap = "round";
    draw(c);
    entry = { canvas, q };
    cache.set(k, entry);
    cachePixels += w * h;
    while (cachePixels > CACHE_PIXELS && cache.size > 1) {
      const [oldKey, old] = cache.entries().next().value;
      cache.delete(oldKey);
      cachePixels -= old.canvas.width * old.canvas.height;
    }
    return entry;
  }
  function drawBody(c, key, box, draw) {
    const entry = sprite(c, key, box, draw);
    if (entry) {
      const { canvas, q } = entry;
      c.drawImage(canvas, -box.ox, -box.oy, canvas.width / q, canvas.height / q);
    } else {
      c.lineJoin = c.lineCap = "round";
      draw(c);
    }
  }

  function petAccent(c, id, t, f) {
    if (id === "lanternfox") {
      glow(c, -5.65, -5.48 + WAVE[f] * .57, 3.9, 3.7, "255,164,66", .43);
    } else if (id === "starjelly") {
      glow(c, -.95, -7.15, 4.6, 4.25, "98,221,255", .43);
    } else if (id === "thunderowl" && mod(t, 2.4) < .36) {
      const p = mod(t, 2.4) / .36;
      mark(c, "bolt", -4.5 - p * 2, -7.1 - p * 1.6, 1.65, .27, "#fff09a");
    } else if (id === "babydragon" && mod(t, 3.2) < .48) {
      const p = mod(t, 3.2) / .48;
      const x = 6 + p * 4.2;
      glow(c, x, -5.45 - p, 3.4, 2.65, "255,105,53", .48 * (1 - p));
      mark(c, "flame", x, -5.45 - p, 2 * (1 - p * .48), 1.2, "#ffb364");
      mark(c, "star", x + 1.3, -6.4 - p * 1.3, .57, 0, "#fff2a4");
    } else if (id === "skywhale") {
      const p = mod(t, 1.65) / 1.65;
      if (p < .75) {
        c.globalAlpha *= 1 - p * .92;
        mark(c, "star", 1.5 + p * 4.8, -9.4 - p * 6, 1.55 - p * .7, p, "#f9eea8");
        mark(c, "star", 1.1 - p * 4, -9.05 - p * 3.7, .93, -p, "#a5edff");
        dot(c, 1.25, -10.5 - p * 3, .47, "#b9acff");
      }
    }
  }
  ART.pet = function (ctx, id, x, y, t, o = {}) {
    if (!Object.hasOwn(PET, id)) return;
    const alpha = clamp(o?.alpha ?? 1);
    if (!(alpha > 0)) return;
    t = clock(t);
    const f = Math.min(7, Math.floor(mod(t, 1.12) / .14));
    const hop = id === "abcchick" || id === "pencilhog" || id === "icepenguin";
    const lift = hop ? -.82 * Math.max(0, WAVE[f]) : -.58 - WAVE[f] * .55;
    ctx.save();
    ctx.translate(x, y + lift);
    if (o?.dir < 0) ctx.scale(-1, 1);
    ctx.globalAlpha *= alpha;
    drawBody(ctx, "pet:" + id + ":" + f, PET_BOX, c => PET[id](c, f));
    petAccent(ctx, id, t, f);
    ctx.restore();
  };

  // 主題粒子以封閉路徑繪製，每個粒子只填一次。
  function mark(c, kind, x, y, r, angle, color) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    switch (kind) {
      case "leaf":
        c.beginPath();
        c.moveTo(-r, r * .72);
        c.quadraticCurveTo(-r * .85, -r * 1.08, r, -r * .62);
        c.quadraticCurveTo(r * .77, r * .75, -r * .48, r * .43);
        c.closePath();
        break;
      case "petal":
        c.beginPath();
        c.moveTo(0, r);
        c.bezierCurveTo(-1.48 * r, .17 * r, -.75 * r, -1.13 * r, -.13 * r, -.84 * r);
        c.lineTo(.19 * r, -.52 * r);
        c.bezierCurveTo(1.0 * r, -1.27 * r, 1.33 * r, .28 * r, 0, r);
        c.closePath();
        break;
      case "flame":
        c.beginPath();
        c.moveTo(.2 * r, -r);
        c.quadraticCurveTo(.22 * r, -.43 * r, .66 * r, -.03 * r);
        c.bezierCurveTo(1.28 * r, 1.07 * r, -.91 * r, 1.37 * r, -.77 * r, .26 * r);
        c.quadraticCurveTo(-.68 * r, -.31 * r, -.34 * r, -.49 * r);
        c.quadraticCurveTo(-.42 * r, .15 * r, -.1 * r, .17 * r);
        c.quadraticCurveTo(.08 * r, -.28 * r, .2 * r, -r);
        c.closePath();
        break;
      case "bolt":
        path(c, [[.02, -r], [-.8 * r, .12 * r], [-.05 * r, .12 * r], [-.37 * r, r], [.8 * r, -.37 * r], [.18 * r, -.27 * r], [.58 * r, -r]]);
        break;
      case "ice":
        path(c, [[0, -r], [.5 * r, -.2 * r], [.32 * r, .64 * r], [-.13 * r, r], [-.55 * r, .08 * r]]);
        break;
      case "snow":
        rays(c, 0, 0, r, 6, .29);
        break;
      case "sun":
        rays(c, 0, 0, r, 8, .63);
        break;
      case "star":
        rays(c, 0, 0, r, 4, .32);
        break;
      default:
        ellipse(c, 0, 0, r, r);
    }
    fill(c, color);
    c.restore();
  }

  const RAINBOW = ["#fe869d", "#ffce78", "#a8ef9f", "#8cdefb", "#c6a5ff"];
  const AURA = {
    leaf:    { rgb: "108,215,139", rim: "#74c79b", marks: ["leaf"], colors: ["#b5f48d", "#56d1a2", "#f3db8b"], n: 5 },
    frost:   { rgb: "94,179,255", rim: "#8ac9ff", marks: ["snow", "ice"], colors: ["#ebffff", "#a0d9ff"], n: 6 },
    ember:   { rgb: "255,105,56", rim: "#ff9764", marks: ["flame", "dot"], colors: ["#ffd58b", "#ff8b54", "#fff1ad"], n: 6 },
    sakura:  { rgb: "255,116,176", rim: "#e790bd", marks: ["petal"], colors: ["#ffc0dc", "#ff86b9", "#ffdded"], n: 6 },
    thunder: { rgb: "138,121,255", rim: "#978dff", marks: ["bolt", "star"], colors: ["#fff398", "#aecbff"], n: 5 },
    rainbow: { rgb: "163,145,255", rim: "#c1b8ff", marks: ["star", "dot"], colors: RAINBOW, n: 5 },
    goldsun: { rgb: "255,184,72", rim: "#ffce7d", marks: ["sun", "star"], colors: ["#ffecaf", "#ffcc66"], n: 8 },
    galaxy:  { rgb: "117,111,255", rim: "#a295ff", marks: ["star", "dot", "star"], colors: ["#eadcff", "#82e7ff", "#ffa9e7"], n: 8 }
  };
  function ring(c, rx, ry, color, width, tilt = 0) {
    ellipse(c, 0, 0, rx, ry, tilt);
    stroke(c, color, width);
  }
  function auraBase(c, id, fx) {
    glow(c, 0, 0, 16.5, 7.5, fx.rgb, id === "goldsun" || id === "galaxy" ? .55 : .36);
    ring(c, 13, 4.95, theme().ol || BASE.ol, 1.9);
    if (id === "rainbow") {
      RAINBOW.forEach((color, i) => ring(c, 13 - i * 1.32, 4.95 - i * .62, color, .62));
    } else {
      ring(c, 13, 4.95, fx.rim, .72);
      if (id === "galaxy") {
        ring(c, 11.4, 3.1, "#7de1f2", .66, -.22);
        ring(c, 10.2, 2.9, "#e092e5", .59, .23);
      } else {
        c.globalAlpha *= .53;
        ring(c, id === "goldsun" ? 10.1 : 11.1, 3.63, fx.colors[0], .55);
      }
    }
  }
  ART.aura = function (ctx, id, x, y, t) {
    if (!Object.hasOwn(AURA, id)) return;
    const fx = AURA[id];
    t = clock(t);
    ctx.save();
    ctx.translate(x, y);
    drawBody(ctx, "aura:" + id, AURA_BOX, c => auraBase(c, id, fx));
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    const start = t * (id === "thunder" ? 3.1 : 1.68);
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < fx.n; i++) {
      const angle = start + i * TAU / fx.n;
      const p = mod(t * (id === "ember" ? .94 : .68) + i * .371, 1);
      const radius = id === "galaxy" && i % 2 === 0 ? 9.2 : 12.7;
      ctx.globalAlpha = alpha * (.38 + .62 * (1 - p));
      mark(ctx, fx.marks[i % fx.marks.length], Math.cos(angle) * radius,
        Math.sin(angle) * 4.65 - p * (id === "goldsun" || id === "galaxy" ? 9 : 6.3),
        (i % 3 === 0 ? 1.85 : 1.39) * (1 - p * .33), angle, fx.colors[i % fx.colors.length]);
    }
    ctx.globalAlpha = alpha * .57;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.98, 4.95, 0, start, start + 1.12);
    stroke(ctx, fx.colors[0], id === "goldsun" ? 1.14 : .85);
    ctx.restore();
  };

  const TRAIL = {
    flame:    { rgb: "255,100,43", bands: ["#f86542", "#ffd692"], marks: ["flame", "star"], colors: ["#ff9861", "#ffd17a", "#fff4b0"], n: 6 },
    frost:    { rgb: "80,172,255", bands: ["#73b8ff", "#c8f7ff"], marks: ["ice", "snow"], colors: ["#e5ffff", "#96d7ff"], n: 6 },
    petal:    { rgb: "255,113,167", bands: ["#eb72ac", "#ffe0ed"], marks: ["petal"], colors: ["#ff96c6", "#ffc5dd", "#fda7d7"], n: 7 },
    spark:    { rgb: "111,104,255", bands: ["#9b8bff", "#fff3ae"], marks: ["bolt", "star"], colors: ["#ffee8f", "#d1c3ff"], n: 6 },
    shadow:   { rgb: "122,61,196", bands: ["#7736b8", "#da8dff"], marks: ["ice", "star"], colors: ["#a75cee", "#eaadff"], n: 5 },
    rainbow:  { rgb: "152,147,255", bands: RAINBOW, marks: ["dot", "star"], colors: RAINBOW, n: 6 },
    gold:     { rgb: "255,179,55", bands: ["#ffad48", "#ffe090", "#fff6c8"], marks: ["sun", "star"], colors: ["#ffdf87", "#fff2b5"], n: 7 },
    stardust: { rgb: "120,128,255", bands: ["#ae83fa", "#7ddfff", "#e8dbff"], marks: ["star", "ice", "star"], colors: ["#f8edff", "#91ebff", "#fcb2e6"], n: 8 }
  };
  function crescent(c, x, y, radius, angle, spread, depth, color) {
    const start = angle - spread;
    const end = angle + spread;
    const middle = radius - depth;
    c.beginPath();
    c.arc(x, y, radius, start, end);
    c.quadraticCurveTo(x + Math.cos(angle) * middle, y + Math.sin(angle) * middle,
      x + Math.cos(start) * radius, y + Math.sin(start) * radius);
    c.closePath();
    fill(c, color);
  }
  ART.trailFx = function (ctx, id, x, y, a, dir, t) {
    if (!Object.hasOwn(TRAIL, id) || !(a > 0)) return;
    const fx = TRAIL[id];
    a = clamp(a);
    t = clock(t);
    const p = 1 - a;
    const phase = -.39 + p * .78;
    const alpha = ctx.globalAlpha * Math.min(1, a * 1.78);
    const radius = 10.3 + p * 3.8;
    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.globalAlpha = alpha;
    // 每次最多一個光暈、五道弧帶和六個粒子，或三道弧帶和八個粒子。
    glow(ctx, 15.1 + p * 3, -10.8, 10.2, 9, fx.rgb, id === "shadow" ? .42 : .51);
    ctx.globalCompositeOperation = id === "shadow" || id === "rainbow" ? "source-over" : "lighter";
    if (id === "spark") {
      const bolt = [[6, -18], [14 + p * 2, -15], [11, -11.6], [21 + p * 3, -9], [16, -5.9], [22 + p * 2, -4]];
      ctx.lineJoin = ctx.lineCap = "round";
      line(ctx, bolt, fx.bands[0], 2.36);
      stroke(ctx, fx.bands[1], .82);
    } else if (id === "rainbow") {
      ctx.lineCap = "round";
      fx.bands.forEach((color, i) => {
        ctx.beginPath();
        ctx.arc(6.3, -10.4, radius - i * 1.15, phase - 1.25 + i * .055, phase + 1.23 - i * .055);
        stroke(ctx, color, .84);
      });
    } else {
      fx.bands.forEach((color, i) => {
        const spread = (id === "shadow" && i ? .72 : 1.17) + p * .12;
        ctx.globalAlpha = alpha * (i ? .73 : .52);
        crescent(ctx, 6.3, -10.4 - (id === "shadow" && i ? 1.65 : 0),
          radius + i * .4, phase - i * .09, spread - i * .055, (i ? 2.4 : 4.8) - i * .24, color);
      });
    }
    for (let i = 0; i < fx.n; i++) {
      const theta = t * .45 + i * 2.39996;
      const distance = 3.3 + (i % 3) * 1.12 + p * 7.8;
      ctx.globalAlpha = alpha * (.9 - (i % 3) * .14);
      mark(ctx, fx.marks[i % fx.marks.length], 14.4 + p * 3 + Math.cos(theta) * distance,
        -10.3 + Math.sin(theta) * distance * .74, (1.09 + (i % 3) * .36) * (1 - p * .43),
        theta, fx.colors[i % fx.colors.length]);
    }
    ctx.restore();
  };

  // 圖示使用固定動畫姿勢，以畫布內接區置中，並保留呼叫前的繪圖設定。
  function icon(canvas, w, h, cx, cy, draw) {
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    const scale = Math.min(canvas.width / w, canvas.height / h);
    ctx.translate(canvas.width / 2 - cx * scale, canvas.height / 2 - cy * scale);
    ctx.scale(scale, scale);
    draw(ctx);
    ctx.restore();
  }
  ART.petIcon = (canvas, id) => icon(canvas, 15.8, 15.8, id === "skywhale" ? -.8 : 0, id === "skywhale" ? -6.5 : -5.4,
    c => ART.pet(c, id, 0, 0, id === "skywhale" ? .3 : .59));
  ART.auraIcon = (canvas, id) => icon(canvas, 34, 22, 0, -2.9,
    c => ART.aura(c, id, 0, 0, .74));
  ART.trailIcon = (canvas, id) => icon(canvas, 31, 28, 14.5, -10.5,
    c => ART.trailFx(c, id, 0, 0, .64, 1, .47));
})(typeof window !== "undefined" ? window : globalThis);
