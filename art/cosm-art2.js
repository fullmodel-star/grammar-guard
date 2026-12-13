(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  const TAU = Math.PI * 2;
  const BASE = { ol: "#0c1122", olw: 1.14, pupil: "#120a1e", goldL: "#f3d494" };
  const theme = () => ART.theme || BASE;
  const mod = (n, d) => {
    const remainder = n % d;
    return remainder < 0 ? remainder + d : remainder;
  };
  const clock = t => Number.isFinite(t) ? t : 0;
  const clamp = a => Math.max(0, Math.min(1, a));
  const WAVE = [0, .7, 1, .7, 0, -.7, -1, -.7];
  const COLORS = {
    mageRobe: ["#8ad4ff", "#3a7ac8", "#1e3e7a"],
    paper: ["#fff8bc", "#ffd86b", "#b17d2e"],
    slug: ["#d5f4a4", "#8abd76", "#436755"],
    eraser: ["#ffc9d7", "#ef7ea6", "#9a436f"],
    band: ["#c2f6ff", "#6dcdd4", "#315e81"],
    bronze: ["#f7ce83", "#c8924a", "#8a5a28"],
    dial: ["#fff9dc", "#f1e2c1", "#b9a17b"],
    fish: ["#d9fff2", "#62d5c0", "#2a6b95"],
    fin: ["#f4d6ff", "#a99ded", "#55569e"],
    rocket: ["#f6efe0", "#cfc2a8", "#8e8068"],
    pup: ["#ffdda7", "#c28d64", "#755047"],
    deer: ["#dec5e7", "#9c789e", "#584662"],
    deepIce: ["#dcfbff", "#52bce4", "#1a5a90"],
    phoenixFire: ["#ffcf8b", "#f26d50", "#9e365a"],
    plumeFire: ["#fff6b8", "#ffb040", "#d94c50"],
    basalt: ["#b58d8d", "#6d464c", "#302738"]
  };

  function add(items, rows) {
    items.push(...rows.map(([id, name, rarity, desc]) => ({ id, name, rarity, desc })));
  }
  add(ART.PETS ||= [], [
    ["inkslime", "墨水史萊姆", 0, "一滴藍墨水蹦了起來，身後還留著一串小墨點。"],
    ["notesnail", "便利貼蝸牛", 0, "牠背著一疊黃便利貼，最上面記著一個 A。"],
    ["erasermouse", "橡皮擦小鼠", 1, "牠穿著青色紙套，粉紅鼻尖一動就像在擦字。"],
    ["clockcat", "時鐘貓", 1, "圓臉上的指針會走，尾巴也像指針一樣滴答擺動。"],
    ["bubblefish", "泡泡魚", 1, "牠搖著淡紫色魚尾在空中游，嘴邊冒出一串泡泡。"],
    ["rocketpup", "火箭小狗", 2, "牠背著小火箭，噴出一束火苗後會飛高一點。"],
    ["crystaldeer", "水晶小鹿", 2, "淡紫小鹿每走一步，冰藍水晶鹿角就閃一下。"],
    ["phoenixchick", "鳳凰雛鳥", 3, "牠搧動火焰形的小翅膀，偶爾飄下一根火羽。"]
  ]);
  add(ART.AURAS ||= [], [
    ["music", "音符環", 1, "兩圈紫色譜線間，淡金與淡紫的音符輪流升起。"],
    ["clover", "幸運草環", 1, "四葉幸運草沿著翡翠光環轉動。"],
    ["magma", "熔岩環", 2, "深色岩片圍成一圈，縫隙透出金橘岩漿。"],
    ["aurora", "極光環", 3, "薄荷綠與淡紫光帶交疊，細小光柱向上浮動。"]
  ]);
  add(ART.TRAILS ||= [], [
    ["bubble", "泡泡", 1, "揮出一串大小不同的水藍泡泡，泡緣閃著高光。"],
    ["note", "音符", 1, "拍出兩道紫色譜線，幾枚音符跳出譜面。"],
    ["comet", "彗星", 2, "亮白彗核掃出兩道細長的藍色彗尾。"],
    ["dragonfire", "龍焰", 3, "龍首狀的焰尖拖著赤紅火鬃與金色火舌。"]
  ]);

  // 三色漸層與圓角描邊沿用星夜主題，缺色再用本地色票。
  function sg3(c, x, r, key) {
    const t = theme();
    const colors = t[key] || COLORS[key];
    const g = c.createLinearGradient(x - r, 0, x + r, 0);
    g.addColorStop(0, colors[t.lightLeft ? 0 : 2]);
    g.addColorStop(.52, colors[1]);
    g.addColorStop(1, colors[t.lightLeft ? 2 : 0]);
    return g;
  }
  function ellipse(c, x, y, rx, ry, turn = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, TAU);
  }
  function path(c, points, closed = true) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    if (closed) c.closePath();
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
  function orb(c, x, y, rx, ry, key, turn = 0, width) {
    ellipse(c, x, y, rx, ry, turn);
    ink(c, sg3(c, x, rx, key), width);
  }
  function dot(c, x, y, r, color) {
    ellipse(c, x, y, r, r);
    fill(c, color);
  }
  function line(c, points, color, width) {
    path(c, points, false);
    stroke(c, color, width);
  }
  function eye(c, x, y, f, size = 1) {
    const pupil = theme().pupil || BASE.pupil;
    if (f === 7) {
      line(c, [[x - .55 * size, y], [x, y + .15], [x + .55 * size, y]], pupil, .52);
      return;
    }
    ellipse(c, x, y, .66 * size, .83 * size);
    fill(c, pupil);
    dot(c, x + .19 * size, y - .25 * size, .2 * size, "#fff6df");
  }
  function smile(c, x, y) {
    c.beginPath();
    c.moveTo(x - .55, y);
    c.quadraticCurveTo(x, y + .72, x + .55, y - .06);
    stroke(c, theme().pupil || BASE.pupil, .43);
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

  // 身體的原點是腳底，八格姿勢的高度與第一批相同。
  const PET = {
    inkslime(c, f) {
      const peak = -9 + WAVE[f] * .54;
      c.beginPath();
      c.moveTo(-4.44, -1.82);
      c.bezierCurveTo(-5.7, -3.4, -2.63, -5.4, -.64, peak + 1);
      c.bezierCurveTo(.22, peak - .6, 1.12, peak - .38, 1.56, peak + 1.05);
      c.bezierCurveTo(2.34, -5.46, 5.08, -4.48, 4.96, -2.47);
      c.bezierCurveTo(4.93, -.41, -2.8, -.26, -4.44, -1.82);
      c.closePath();
      ink(c, sg3(c, 0, 5, "mageRobe"));
      c.beginPath();
      c.moveTo(1.47, peak + 1.85);
      c.quadraticCurveTo(1.7, -5.86, 2.66, -5.13);
      stroke(c, "#b5eeff", .58);
      eye(c, -.98, -3.83, f, .89);
      eye(c, 1.62, -3.83, f, .89);
      smile(c, .42, -2.71);
      dot(c, 3.04, -3.1, .43, "#8bdcff");
    },
    notesnail(c, f) {
      const tip = WAVE[f] * .38;
      c.beginPath();
      c.moveTo(-5.85, -1.42);
      c.quadraticCurveTo(-4.45, -3.43, .71, -2.95);
      c.quadraticCurveTo(2.76, -2.97, 2.78, -4.43);
      c.quadraticCurveTo(4.86, -5.95, 5.41, -3.87);
      c.quadraticCurveTo(6.71, -.18, 2.42, -.56);
      c.lineTo(-4.77, -.58);
      c.quadraticCurveTo(-5.8, -.67, -5.85, -1.42);
      c.closePath();
      ink(c, sg3(c, 0, 6, "slug"));
      for (const [x, y] of [[3.12, -6.24], [5.1, -6.12]]) {
        line(c, [[x - .25, -4.5], [x, y + tip]], "#436755", .62);
        dot(c, x, y + tip, .49, "#cbe699");
      }
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(-1.58 + .1 * i, -3.77 - .79 * i);
        c.rotate(-.14 + .075 * i);
        c.beginPath();
        c.roundRect(-3.02, -2.17, 6.04, 4.32, .55);
        ink(c, sg3(c, 0, 3, "paper"), .72);
        if (i === 2) {
          path(c, [[1.45, 2.05], [2.96, .63], [1.61, .8]]);
          fill(c, "#fff7c2");
          line(c, [[-1.5, .95], [-.67, -1.22], [.21, .91]], "#935630", .53);
          line(c, [[-1.14, .05], [-.13, .05]], "#935630", .46);
        }
        c.restore();
      }
      eye(c, 4.15, -3.65, f, .84);
      smile(c, 4.62, -2.49);
    },
    erasermouse(c, f) {
      c.beginPath();
      c.moveTo(-3.31, -2.25);
      c.quadraticCurveTo(-8.8, -1.18, -6.48, -3.68 - WAVE[f] * .4);
      stroke(c, "#7d486e", 1.01);
      stroke(c, "#f598b8", .47);
      orb(c, -2.48, -.96, 1.12, .63, "eraser");
      orb(c, 2.32, -.98, 1.06, .6, "eraser");
      orb(c, .18, -6.96, 1.6, 1.52, "eraser", -.32, .84);
      orb(c, 2.86, -6.51, 1.54, 1.61, "eraser", .2, .9);
      ellipse(c, 3, -6.63, .89, .93);
      fill(c, "#fbbcd0");
      c.save();
      c.rotate(-.09);
      c.beginPath();
      c.roundRect(-4.88, -6.03, 9.68, 5.22, 1.42);
      ink(c, sg3(c, .15, 4.8, "eraser"));
      path(c, [[-4.37, -4.87], [-3.83, -5.86], [-1.25, -5.86], [-1.25, -.95], [-3.76, -.95], [-4.37, -1.65]]);
      ink(c, sg3(c, -2.8, 1.65, "band"), .6);
      line(c, [[-3.51, -4.75], [-2.35, -4.75]], "#d2fcff", .48);
      line(c, [[-3.51, -3.85], [-2.7, -3.85]], "#d2fcff", .48);
      c.restore();
      eye(c, 2.96, -3.99, f, .89);
      dot(c, 4.83, -3.76, .57, theme().pupil || BASE.pupil);
      smile(c, 3.88, -2.88);
    },
    clockcat(c, f) {
      const tip = -5.93 + WAVE[f] * 1.1;
      path(c, [[-2.39, -1.57], [-4.84, -2.56], [-5.66, tip + 1.28], [-6.19, tip + 1.62],
        [-5.99, tip - .39], [-4.18, tip + .65], [-4.84, tip + .94], [-3.97, -3.19], [-2.25, -2.66]]);
      ink(c, sg3(c, -4, 2.33, "bronze"), .83);
      orb(c, -1.72, -.85, 1.02, .6, "bronze");
      orb(c, 1.88, -.85, 1.02, .6, "bronze");
      path(c, [[-3.71, -6.2], [-3.44, -10.25], [-.55, -8.4], [1.52, -8.51], [4.16, -10.21], [4.43, -6.12]]);
      ink(c, sg3(c, 0, 4.4, "bronze"), .93);
      orb(c, .34, -4.92, 4.38, 3.93, "bronze");
      orb(c, .34, -4.92, 3.47, 3.11, "dial", 0, .51);
      const hand = f * TAU / 8 - Math.PI / 2;
      const gold = theme().goldL || BASE.goldL;
      line(c, [[.34, -7.8], [.34, -7.38]], "#96643c", .49);
      line(c, [[.34, -2.43], [.34, -2.12]], "#96643c", .47);
      line(c, [[.34, -5.42], [.34 + Math.cos(hand) * 1.77, -5.42 + Math.sin(hand) * 1.58]], "#936144", .47);
      line(c, [[.34, -5.42], [-.64, -6.18]], "#774f43", .56);
      dot(c, .34, -5.42, .39, gold);
      eye(c, -1.15, -4.54, f, .71);
      eye(c, 1.82, -4.54, f, .71);
      smile(c, .34, -3.81);
    },
    bubblefish(c, f) {
      const tip = -4.75 + WAVE[f] * 1.22;
      c.beginPath();
      c.moveTo(-2.7, -4.88);
      c.quadraticCurveTo(-5.49, tip - 3.12, -6.86, tip - 2.19);
      c.quadraticCurveTo(-7.1, tip - 1.25, -6.34, tip);
      c.quadraticCurveTo(-7.1, tip + 1.25, -6.76, tip + 2.02);
      c.quadraticCurveTo(-5.04, tip + 2.36, -2.81, -3.73);
      c.closePath();
      ink(c, sg3(c, -5, 2.18, "fin"), .94);
      path(c, [[-2.18, -6.35], [-2.63, -9.29], [-.65, -8.74], [1.15, -6.96]]);
      ink(c, sg3(c, -.7, 2, "fin"), .72);
      orb(c, .79, -4.75, 4.57, 3.08, "fish");
      orb(c, -.92, -3.87, 1.32, .7, "fin", -.45 + WAVE[f] * .19, .61);
      line(c, [[-1.49, -6.22], [-.58, -6.55], [.27, -6.48]], "#d8fff0", .46);
      eye(c, 2.77, -5.3, f);
      dot(c, 3.44, -4.31, .42, "#f6afc9");
      ellipse(c, 4.96, -4.51, .5, .38);
      stroke(c, "#245575", .46);
    },
    rocketpup(c, f) {
      const leg = WAVE[f] * .34;
      line(c, [[-2.47, -2.34], [-4.64, -3.11], [-5.22, -4.05 - leg]], "#573a44", 1.55);
      stroke(c, "#c38c68", .74);
      orb(c, -1, -2.87, 3.2, 2.15, "pup");
      orb(c, -.98, -1.07 - leg, 1.04, .65, "pup", -.19, .83);
      orb(c, 2.3, -.95 + leg, 1.04, .64, "pup", .18, .83);
      c.save();
      c.translate(-3.22, -5.5);
      c.rotate(-.37);
      path(c, [[-1, 1.1], [-1.82, 3.03], [1.68, 3.03], [.96, 1.1]]);
      ink(c, "#a24d5b", .68);
      c.beginPath();
      c.moveTo(-1.42, 1.78);
      c.quadraticCurveTo(-1.91, -1.9, -.1, -4.2);
      c.quadraticCurveTo(1.85, -2.7, 1.66, 1.76);
      c.quadraticCurveTo(.1, 2.45, -1.42, 1.78);
      c.closePath();
      ink(c, sg3(c, 0, 1.75, "rocket"), .83);
      orb(c, .17, -.85, .76, .81, "deepIce", 0, .48);
      line(c, [[-.8, .89], [1.14, .89]], theme().nose || "#d84a50", .59);
      c.restore();
      orb(c, 2.07, -5.34, 3.12, 2.8, "pup");
      orb(c, -.1, -5.66, 1.07, 2.02, "pup", .48 + leg * .26, .86);
      orb(c, 3.82, -4.4, 1.85, 1.21, "dial", 0, .74);
      eye(c, 2.73, -5.88, f, .93);
      dot(c, 5.13, -4.68, .61, theme().pupil || BASE.pupil);
      smile(c, 4.2, -4.12);
    },
    crystaldeer(c, f) {
      const step = WAVE[f] * .41;
      for (const [x, shift] of [[-2.76, step], [-1.14, -step], [1.17, step], [2.78, -step]]) {
        orb(c, x + shift, -1.62, .65, 1.15, "deer", shift, .73);
      }
      orb(c, -4.32, -3.81, .93, .63, "dial", .35, .65);
      orb(c, -1.66, -3.04, 3.03, 1.85, "deer");
      for (const [x, y] of [[-3.58, -3.53], [-2.43, -3.81], [-1.53, -3.37]]) {
        dot(c, x, y, .31, "#e6d8ee");
      }
      for (const [x, y, s] of [[.32, -8.36, -1], [2.82, -8.58, 1]]) {
        const tip = x + s * 1.08;
        path(c, [[x - .5, y + .41], [x - .56, y - 1.06], [tip, y - 3.19],
          [x + .62, y - 1.88], [x + .54, y + .37]]);
        ink(c, sg3(c, x, 1.22, "deepIce"), .65);
        line(c, [[tip, y - 2.71], [x + .09, y - .46]], "#e9ffff", .41);
        path(c, [[x, y - .27], [x + s * 1.7, y - 1.97], [x + s * 1.94, y - .82], [x + s * .62, y + .28]]);
        ink(c, "#8beaf4", .5);
      }
      orb(c, -.15, -6.68, 1.52, .71, "deer", .42, .79);
      orb(c, 3.84, -6.99, 1.55, .66, "deer", -.39, .79);
      orb(c, 1.86, -5.81, 2.84, 2.59, "deer");
      orb(c, 3.23, -4.82, 1.49, .88, "dial", 0, .59);
      eye(c, 2.53, -6.2, f, .94);
      dot(c, 4.28, -5.12, .44, theme().pupil || BASE.pupil);
    },
    phoenixchick(c, f) {
      const wing = WAVE[f] * 1.28;
      for (const [x, y, r] of [[-4.18, -3.08, 2.11], [-5.32, -4.13, 1.86], [-4.07, -4.75, 1.7]]) {
        feather(c, x, y - wing * .33, r, -.95, sg3(c, 0, r, "plumeFire"), true);
      }
      orb(c, -.85, -.91, .95, .51, "plumeFire", 0, .76);
      orb(c, 1.65, -.9, .95, .51, "plumeFire", 0, .76);
      orb(c, .14, -3.83, 3.37, 3.14, "phoenixFire");
      feather(c, -2.1, -3.67, 2.85, -.89 - wing * .24, sg3(c, 0, 3, "plumeFire"), true);
      feather(c, .08, -8.63, 2.13, -.42 + wing * .12, sg3(c, 0, 2, "plumeFire"), true);
      feather(c, 1.8, -8.46, 1.64, .33, "#ffc477", true);
      orb(c, 1.15, -6.45, 2.98, 2.58, "phoenixFire");
      ellipse(c, 2.24, -5.62, 1.62, .98, -.19);
      fill(c, "#ffd496");
      eye(c, 1.85, -6.55, f);
      path(c, [[3.08, -6.08], [4.96, -5.67], [3.28, -5.07]]);
      ink(c, "#ffdf81", .58);
    }
  };

  function feather(c, x, y, r, angle, color, outlined = false) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(-.33 * r, .8 * r);
    c.bezierCurveTo(-.91 * r, .12 * r, -.05 * r, -.32 * r, .34 * r, -r);
    c.quadraticCurveTo(.85 * r, -.62 * r, .49 * r, .01 * r);
    c.quadraticCurveTo(.92 * r, -.16 * r, .77 * r, .39 * r);
    c.quadraticCurveTo(.27 * r, r, -.33 * r, .8 * r);
    c.closePath();
    if (outlined) ink(c, color, .73);
    else fill(c, color);
    line(c, [[-.22 * r, .59 * r], [.38 * r, -.39 * r]], "#fff0ae", .38);
    c.restore();
  }

  // 快取依主題、半格解析度與姿勢分組，使用像素總量限制 LRU。
  const PET_BOX = { w: 20, h: 16, ox: 10, oy: 13 };
  const AURA_BOX = { w: 34, h: 23, ox: 17, oy: 16 };
  const TRAIL_BOX = { w: 36, h: 28, ox: 1, oy: 25 };
  const cache = new Map();
  const CACHE_PIXELS = 2500000;
  let cachePixels = 0;
  function qOf(c) {
    const m = c.getTransform?.();
    const scale = m ? Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) : 1;
    return Math.min(8, Math.max(1, Math.ceil(scale * 2) / 2));
  }
  let activeTheme;
  let activeRegion;
  function sprite(ctx, key, box, draw) {
    const t = theme();
    if (t !== activeTheme || t.region !== activeRegion) {
      activeTheme = t;
      activeRegion = t.region;
      cache.clear();
      cachePixels = 0;
    }
    const q = qOf(ctx);
    const k = [key, q, t.ol, t.olw, t.lightLeft, t.pupil, t.goldL, t.nose].join("|");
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
    c.lineCap = c.lineJoin = "round";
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
      c.save();
      c.lineCap = c.lineJoin = "round";
      draw(c);
      c.restore();
    }
  }

  function bubble(c, x, y, r, color) {
    ellipse(c, x, y, r, r);
    fill(c, "rgba(110,207,255,.11)");
    stroke(c, color, .43 + r * .1);
    dot(c, x - r * .29, y - r * .39, r * .22, "#efffff");
  }
  function flame(c, x, y, length, width) {
    c.beginPath();
    c.moveTo(x - width, y);
    c.quadraticCurveTo(x - width * .59, y + length * .6, x + width * .25, y + length);
    c.quadraticCurveTo(x + width, y + length * .38, x + width, y);
    c.quadraticCurveTo(x, y - .65, x - width, y);
    c.closePath();
    fill(c, sg3(c, x, width, "plumeFire"));
  }
  function shine(c, x, y, r, color) {
    path(c, [[x, y - r], [x + r * .22, y - r * .24], [x + r * .75, y],
      [x + r * .22, y + r * .24], [x, y + r], [x - r * .22, y + r * .24],
      [x - r * .75, y], [x - r * .22, y - r * .24]]);
    fill(c, color);
  }
  function petAccent(c, id, t, boost) {
    const alpha = c.globalAlpha;
    if (id === "inkslime") {
      for (let i = 0; i < 3; i++) {
        const p = mod(t * 1.7 + i / 3, 1);
        c.globalAlpha = alpha * (.83 - p * .7);
        dot(c, -4.3 - p * 4.7, -.85 + (i % 2) * .65, .71 - p * .43, "#5c9cff");
      }
    } else if (id === "bubblefish") {
      for (let i = 0; i < 2; i++) {
        const p = mod(t * .91 + i * .5, 1);
        c.globalAlpha = alpha * (1 - p * .74);
        bubble(c, 5.7 + p * 4.1, -4.65 - p * 6.4, .64 + p * .82, "#9febff");
      }
    } else if (id === "rocketpup" && boost > 0) {
      c.save();
      c.translate(-2.13, -2.65);
      c.rotate(-.37);
      glow(c, 0, 1.1, 2.4, 2.9, "255,143,51", boost * .4);
      flame(c, 0, 0, 1 + boost * 3.3, .42 + boost * .47);
      c.restore();
    } else if (id === "crystaldeer") {
      const p = mod(t * .73, 1);
      glow(c, 2.3, -10.03, 4, 2.9, "107,230,255", .22 + .2 * Math.sin(p * Math.PI));
      if (p < .42) shine(c, 4.95, -10.65 - p * 2, 1.12 - p, "#e2ffff");
    } else if (id === "phoenixchick") {
      const p = mod(t + .17, 2.1) / .72;
      if (p < 1) {
        c.globalAlpha = alpha * (1 - p * .85);
        feather(c, -3.7 - p * 4.8, -5.3 + p * 3.8, 1.28, -1.22 + p * 2, "#ff9d5e");
      }
    }
    c.globalAlpha = alpha;
  }

  function note(c, x, y, r, color, paired = false) {
    c.beginPath();
    c.ellipse(x - .37 * r, y + .58 * r, .59 * r, .38 * r, -.32, 0, TAU);
    c.closePath();
    if (paired) {
      c.moveTo(x + (.58 + .58 * Math.cos(.32)) * r, y + (.4 - .58 * Math.sin(.32)) * r);
      c.ellipse(x + .58 * r, y + .4 * r, .58 * r, .36 * r, -.32, 0, TAU);
      c.closePath();
    }
    fill(c, color);
    c.beginPath();
    c.moveTo(x + .13 * r, y + .52 * r);
    c.lineTo(x + .13 * r, y - .88 * r);
    if (paired) {
      c.lineTo(x + 1.06 * r, y - 1.1 * r);
      c.lineTo(x + 1.06 * r, y + .34 * r);
    } else {
      c.quadraticCurveTo(x + .42 * r, y - .73 * r, x + .71 * r, y - .43 * r);
    }
    stroke(c, color, .39 * r);
  }
  function clover(c, x, y, r, color) {
    c.beginPath();
    for (const [dx, dy] of [[-.36, -.37], [.36, -.37], [.36, .36], [-.36, .36]]) {
      c.moveTo(x + (dx + .42) * r, y + dy * r);
      c.arc(x + dx * r, y + dy * r, .42 * r, 0, TAU);
    }
    fill(c, color);
    line(c, [[x, y + .32 * r], [x - .18 * r, y + 1.08 * r]], color, .29 * r);
  }
  const AURA = {
    music: { rgb: "159,117,255", rim: "#b395ff", colors: ["#fff0ba", "#d6b6ff"], mark: note },
    clover: { rgb: "69,224,142", rim: "#73ddae", colors: ["#c9ffa6", "#69f6c2"], mark: clover },
    magma: { rgb: "255,120,48", rim: "#ff9a51", colors: ["#fff1a6", "#ffa058"], mark: (c, x, y, r, color) => dot(c, x, y, r * .48, color) },
    aurora: { rgb: "103,225,230", rim: "#8af5e0", colors: ["#c2fff1", "#e7b1ff"], mark: shine }
  };
  function ring(c, rx, ry, color, width) {
    ellipse(c, 0, 0, rx, ry);
    stroke(c, color, width);
  }
  function auroraRibbon(c, tilt, rgb, color) {
    c.save();
    c.scale(tilt, 1);
    const g = c.createLinearGradient(0, -11, 0, 2);
    g.addColorStop(0, "rgba(" + rgb + ",0)");
    g.addColorStop(.52, "rgba(" + rgb + ",.36)");
    g.addColorStop(1, color);
    c.beginPath();
    c.moveTo(-14.2, -.7);
    c.bezierCurveTo(-8, -10.7, -2, -1.6, 5.2, -7.95);
    c.quadraticCurveTo(9.1, -10.6, 14, -10.7);
    c.quadraticCurveTo(12.4, -7.1, 9.1, -4.6);
    c.bezierCurveTo(-.75, 5.6, -7.2, -4.9, -14.2, -.7);
    c.closePath();
    fill(c, g);
    c.restore();
  }
  function auraBase(c, id, fx) {
    glow(c, 0, 0, 16.5, 7.5, fx.rgb, id === "aurora" ? .52 : .39);
    ring(c, 13, 4.95, theme().ol || BASE.ol, 1.8);
    ring(c, 13, 4.95, fx.rim, .79);
    if (id === "aurora") {
      c.globalCompositeOperation = "lighter";
      const colors = theme().aurora || ["#9affe8", "#8ad0ff", "#e8a8ff"];
      auroraRibbon(c, 1, "96,233,217", colors[0]);
      c.globalAlpha *= .64;
      auroraRibbon(c, -1, "201,111,247", colors[2]);
    } else if (id === "magma") {
      const basalt = sg3(c, 0, 14, "basalt");
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9;
        const b = a + .54;
        const m = (a + b) * .5;
        path(c, [[Math.cos(a) * 12.1, Math.sin(a) * 4.4],
          [Math.cos(a) * 13.9, Math.sin(a) * 5.6],
          [Math.cos(m) * 14.22, Math.sin(m) * 5.89],
          [Math.cos(b) * 13.8, Math.sin(b) * 5.68],
          [Math.cos(b) * 12.1, Math.sin(b) * 4.15]]);
        ink(c, basalt, .43);
      }
      ring(c, 10.8, 3.49, "#ffb55a", .7);
    } else {
      c.globalAlpha *= .66;
      ring(c, 11.35, 3.7, fx.colors[0], .53);
      if (id === "music") ring(c, 9.56, 2.66, "#aa98f1", .46);
    }
  }

  const TRAIL = {
    bubble: { rgb: "99,199,255", rim: "#a8eaff", color: "#7ddfff", mark: bubble },
    note: { rgb: "176,110,255", rim: "#f5d2ff", color: "#c49aff", mark: note },
    comet: { rgb: "93,160,255", rim: "#effcff", color: "#8ad9ff", mark: shine },
    dragonfire: { rgb: "255,108,52", rim: "#fff1af", color: "#ff9e64", mark: feather }
  };
  function cometBand(c, x, y, p, color, offset) {
    c.beginPath();
    c.moveTo(x + 2, y + offset);
    c.bezierCurveTo(x + 1, y + 7, x - 7, y + 9, x - 12 - p * 2, y + 10 + offset);
    c.bezierCurveTo(x - 4, y + 5, x - 2, y + 2, x - 1, y - 1);
    c.quadraticCurveTo(x + 1, y - 2, x + 2, y + offset);
    c.closePath();
    fill(c, color);
  }
  function dragonBand(c, x, y, color, inner) {
    c.save();
    c.translate(x, y);
    if (inner) {
      c.translate(1, .05);
      c.scale(.77, .61);
    }
    c.beginPath();
    c.moveTo(-14.1, 8.4);
    c.bezierCurveTo(-6.3, 5.9, -6.8, -.4, -.1, -2.87);
    c.quadraticCurveTo(-1.3, -4.4, -3.4, -5.9);
    c.quadraticCurveTo(-.64, -6.1, 2.13, -4.2);
    c.lineTo(3.87, -4.71);
    c.lineTo(3.7, -3.54);
    c.quadraticCurveTo(6.19, -3.26, 7.26, -.59);
    c.lineTo(4.4, -.14);
    c.lineTo(2.3, -1.01);
    c.quadraticCurveTo(3.09, .52, 4.86, 1.15);
    c.quadraticCurveTo(.85, 1.3, -1.76, 3.84);
    c.quadraticCurveTo(-5.06, 7.73, -14.1, 8.4);
    c.closePath();
    fill(c, color);
    c.restore();
  }
  function trailBase(c, id, fx, p) {
    const x = 15.3 + p * 3.35;
    const y = -12.02;
    glow(c, x, -10.81, 10.2, 9, fx.rgb, .5);
    c.globalCompositeOperation = "lighter";
    if (id === "comet") {
      cometBand(c, x, y, p, "#4d78db", 2.9);
      cometBand(c, x, y - .9, p, "#8cebff", .7);
      shine(c, x + .9, y - .8, 3.56, fx.rim);
    } else if (id === "dragonfire") {
      dragonBand(c, x, y, "#ef4a3a", false);
      dragonBand(c, x, y, "#ffb74f", true);
      dot(c, x + 3.57, y - 2.65, .52, fx.rim);
    } else if (id === "note") {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(x - 6.3, y + 2, 10.2 + i * 1.25, 6.3 + i * 1.03,
          -.32 + p * .41, -1.25, 1.24);
        stroke(c, i === 1 ? fx.rim : fx.color, i === 1 ? 1.06 : .53);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const a = -.97 + i * .51 + p * .72;
        bubble(c, x - 5.9 + Math.cos(a) * 9.99, y + 1.5 + Math.sin(a) * 7.55,
          (i === 2 ? 2.48 : 1.77) + (i % 2) * .31, i % 2 ? fx.color : fx.rim);
      }
    }
  }

  // 包裝既有函式，第一批及未知 id 仍交給原函式處理。
  const oldPet = ART.pet;
  ART.pet = function (ctx, id, x, y, t, o = {}) {
    if (!Object.hasOwn(PET, id)) return oldPet?.call(this, ctx, id, x, y, t, o);
    const alpha = clamp(o?.alpha ?? 1);
    if (!(alpha > 0)) return;
    t = clock(t);
    const f = Math.min(7, Math.floor(mod(t, 1.12) / .14));
    const ignition = mod(t, 2.55);
    const boost = id === "rocketpup" && ignition < .49 ? Math.sin(Math.PI * ignition / .49) : 0;
    const lift = (id === "bubblefish" ? -1.24 : -.36) - WAVE[f] * .43 - boost * 3.2;
    ctx.save();
    ctx.translate(x, y + lift);
    if (o?.dir < 0) ctx.scale(-1, 1);
    ctx.globalAlpha *= alpha;
    ctx.lineCap = ctx.lineJoin = "round";
    drawBody(ctx, "pet:" + id + ":" + f, PET_BOX, c => PET[id](c, f));
    petAccent(ctx, id, t, boost);
    ctx.restore();
  };
  const oldAura = ART.aura;
  ART.aura = function (ctx, id, x, y, t) {
    if (!Object.hasOwn(AURA, id)) return oldAura?.call(this, ctx, id, x, y, t);
    const fx = AURA[id];
    t = clock(t);
    ctx.save();
    ctx.translate(x, y);
    drawBody(ctx, "aura:" + id, AURA_BOX, c => auraBase(c, id, fx));
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.globalCompositeOperation = "lighter";
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 5; i++) {
      const a = t * 1.68 + i * TAU / 5;
      const p = mod(t * .7 + i * .371, 1);
      ctx.globalAlpha = alpha * (.85 - p * .57);
      fx.mark(ctx, Math.cos(a) * 12.4, Math.sin(a) * 4.55 - p * (id === "aurora" ? 9 : 6.1),
        (i % 2 ? 1.56 : 1.84) * (1 - p * .35), fx.colors[i % 2], i % 2 === 0);
    }
    ctx.restore();
  };
  const oldTrail = ART.trailFx;
  ART.trailFx = function (ctx, id, x, y, a, dir, t) {
    if (!Object.hasOwn(TRAIL, id)) return oldTrail?.call(this, ctx, id, x, y, a, dir, t);
    if (!(a > 0)) return;
    const fx = TRAIL[id];
    a = clamp(a);
    t = clock(t);
    const p = 1 - a;
    const f = Math.round(p * 7);
    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.globalAlpha *= Math.min(1, a * 1.78);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = ctx.lineJoin = "round";
    drawBody(ctx, "trail:" + id + ":" + f, TRAIL_BOX, c => trailBase(c, id, fx, f / 7));
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 4; i++) {
      const theta = t * .55 + i * 2.39996;
      const distance = 4.4 + (i % 3) * 1.28 + p * 5.4;
      const px = 15.3 + p * 3.35 + Math.cos(theta) * distance;
      const py = -10.1 + Math.sin(theta) * distance * .75;
      const r = (1.1 + i % 3 * .34) * (1 - p * .37);
      const color = i % 2 ? fx.color : fx.rim;
      ctx.globalAlpha = alpha * (.86 - i * .13);
      if (id === "dragonfire") fx.mark(ctx, px, py, r, theta, color);
      else fx.mark(ctx, px, py, r, color);
    }
    ctx.restore();
  };

  // 圖示使用和第一批相同的置中比例，保留呼叫前的繪圖設定。
  function icon(canvas, w, h, cx, cy, draw) {
    const c = canvas.getContext("2d");
    if (!c || !canvas.width || !canvas.height) return;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    const scale = Math.min(canvas.width / w, canvas.height / h);
    c.translate(canvas.width / 2 - cx * scale, canvas.height / 2 - cy * scale);
    c.scale(scale, scale);
    draw(c);
    c.restore();
  }
  const oldPetIcon = ART.petIcon;
  ART.petIcon = function (canvas, id) {
    if (!Object.hasOwn(PET, id)) return oldPetIcon?.call(this, canvas, id);
    const cy = id === "crystaldeer" ? -6.5 : -5.4;
    const cx = id === "bubblefish" ? .7 : 0;
    icon(canvas, 15.8, 15.8, cx, cy, c => ART.pet(c, id, 0, 0, .59));
  };
  const oldAuraIcon = ART.auraIcon;
  ART.auraIcon = function (canvas, id) {
    if (!Object.hasOwn(AURA, id)) return oldAuraIcon?.call(this, canvas, id);
    icon(canvas, 34, 22, 0, -2.9, c => ART.aura(c, id, 0, 0, .74));
  };
  const oldTrailIcon = ART.trailIcon;
  ART.trailIcon = function (canvas, id) {
    if (!Object.hasOwn(TRAIL, id)) return oldTrailIcon?.call(this, canvas, id);
    icon(canvas, 31, 28, 14.5, -10.5, c => ART.trailFx(c, id, 0, 0, .64, 1, .47));
  };
})(typeof window !== "undefined" ? window : globalThis);
