/* 文法片語守衛戰：裝備、外框、寶箱、金色寶箱怪。 */
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  const TAU = Math.PI * 2;
  const GOLD = ["#fff1ae", "#e1b86a", "#875027"];
  const STEEL = ["#eef2f6", "#aab8c8", "#596b88"];
  const INK = "#0c1122";
  const rarities = [
    { name: "普通", c: "#c1cfde", pale: "#f1f6ff", dark: "#506278", top: "#344151", bottom: "#19232f", rgb: "192,213,235" },
    { name: "稀有", c: "#69c5ff", pale: "#c0f4ff", dark: "#285b91", top: "#204466", bottom: "#101f3d", rgb: "90,198,255" },
    { name: "史詩", c: "#bc91ff", pale: "#f5ddff", dark: "#6146a4", top: "#493266", bottom: "#21163a", rgb: "195,142,255" },
    { name: "傳說", c: "#ffd374", pale: "#fff4c6", dark: "#9e6533", top: "#55402f", bottom: "#2b1b2a", rgb: "255,205,103" }
  ];
  const heroes = ["knight", "elf", "mage", "sylph"];
  const weapons = ["dagger", "sword", "spear"];
  const kinds = ["wood", "silver", "gold", "star"];
  const cache = new Map();
  const cacheLimit = 5_000_000;
  let cachePixels = 0;
  let cacheTheme;
  let themeStyle;
  let c;
  let T;
  let outline;

  // 只在第一次實際繪製時配置離屏畫布。
  function makeCanvas(w, h) {
    if (root.document) {
      const canvas = root.document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      return canvas;
    }
    return typeof root.OffscreenCanvas === "function" ? new root.OffscreenCanvas(w, h) : null;
  }

  function qOf(scale) {
    return Math.min(4, Math.max(1, Math.ceil(scale * 2) / 2));
  }

  function sprite(key, q, box, lineWidth, draw) {
    const theme = ART.theme;
    const style = theme ? [theme.ol, theme.olw, theme.lightLeft, theme.armor, theme.goldL, theme.gold,
      theme.deepIce, theme.elfCloak, theme.clockFace, theme.wood, theme.woodLight, theme.woodDark,
      theme.rope, theme.flame, theme.pupil].join("|") : "";
    if (cacheTheme !== theme || themeStyle !== style) {
      cache.clear();
      cachePixels = 0;
      cacheTheme = theme;
      themeStyle = style;
    }
    const k = key + "@" + q;
    let canvas = cache.get(k);
    if (canvas) {
      cache.delete(k);
      cache.set(k, canvas);
      return canvas;
    }
    const [w, h, ox = 0, oy = 0] = box;
    canvas = makeCanvas(Math.ceil(w * q), Math.ceil(h * q));
    if (!canvas) return null;
    const previous = [c, T, outline];
    c = canvas.getContext("2d");
    T = theme || {};
    outline = lineWidth * (T.olw || 1.14) / 1.14;
    try {
      c.setTransform(canvas.width / w, 0, 0, canvas.height / h, ox * canvas.width / w, oy * canvas.height / h);
      c.lineJoin = c.lineCap = "round";
      draw();
    } finally {
      [c, T, outline] = previous;
    }
    cache.set(k, canvas);
    cachePixels += canvas.width * canvas.height;
    // 依像素預算淘汰最久沒用的圖。
    while (cachePixels > cacheLimit && cache.size > 1) {
      const [oldKey, old] = cache.entries().next().value;
      cache.delete(oldKey);
      cachePixels -= old.width * old.height;
    }
    return canvas;
  }

  const bounded = (value, low, high, fallback = low) =>
    Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
  const seconds = t => Number.isFinite(t) ? t : 0;
  const color = (rgb, alpha) => `rgba(${rgb},${alpha})`;
  const gold = () => [T.goldL || GOLD[0], T.gold || GOLD[1], GOLD[2]];
  const armor = () => T.armor || STEEL;
  const ice = () => T.deepIce || ["#dcfbff", "#52bce4", "#1a5a90"];
  const leaves = () => T.elfCloak || ["#78e397", "#2e8a5a", "#194c39"];
  const wood = () => [T.woodLight || "#ad8a5e", T.wood || "#8a6a48", T.woodDark || "#4a3624"];

  function gradient(x1, y1, x2, y2, stops) {
    const g = c.createLinearGradient(x1, y1, x2, y2);
    stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop));
    return g;
  }

  function sg3(x, radius, palette) {
    const [light, mid, dark] = palette;
    return gradient(x - radius, 0, x + radius, 0, T.lightLeft ? palette : [dark, mid, light]);
  }

  // 路徑資料直接交給 Canvas Path2D，頁面不需要圖檔。
  function path(data, fill, stroke = T.ol || INK, width = outline) {
    const p = new root.Path2D(data);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(p); }
  }

  function ellipse(x, y, rx, ry, fill, stroke = null, width = outline) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }

  function rounded(x, y, w, h, r, fill, stroke, width) {
    path(`M${x+r} ${y} H${x+w-r} Q${x+w} ${y} ${x+w} ${y+r}
      V${y+h-r} Q${x+w} ${y+h} ${x+w-r} ${y+h} H${x+r}
      Q${x} ${y+h} ${x} ${y+h-r} V${y+r} Q${x} ${y} ${x+r} ${y} Z`, fill, stroke, width);
  }

  function glow(x, y, radius, rgb, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color(rgb, alpha));
    g.addColorStop(.48, color(rgb, alpha * .40));
    g.addColorStop(1, color(rgb, 0));
    c.save();
    c.globalCompositeOperation = "lighter";
    ellipse(x, y, radius, radius, g);
    c.restore();
  }

  function spark(x, y, r, ink) {
    path(`M${x} ${y-r} Q${x+r*.18} ${y-r*.18} ${x+r*.75} ${y}
      Q${x+r*.18} ${y+r*.18} ${x} ${y+r} Q${x-r*.18} ${y+r*.18} ${x-r*.75} ${y}
      Q${x-r*.18} ${y-r*.18} ${x} ${y-r}Z`, ink, null);
  }

  function gem(x, y, r, p) {
    path(`M${x} ${y-r} L${x+r*.78} ${y-r*.24} ${x+r*.62} ${y+r*.55}
      ${x} ${y+r} ${x-r*.62} ${y+r*.55} ${x-r*.78} ${y-r*.24}Z`,
      sg3(x, r, [p.pale, p.c, p.dark]), T.ol || INK, .95);
    path(`M${x} ${y-r*.78} L${x+r*.44} ${y-r*.23} ${x} ${y+r*.39} ${x-r*.3} ${y-r*.23}Z`, p.pale, null);
  }

  function coin(x, y, r) {
    ellipse(x, y, r * .76, r, sg3(x, r, gold()), T.ol || INK, .65);
    ellipse(x + r * .12, y - r * .05, r * .18, r * .55, "#fff3b0");
  }

  // 用手繪筆畫表現英文符文。武器上的 N–O–W 與 I–N–G 保留可讀的字形。
  const glyphs = {
    A: "M0 4 L1.5 0 3 4 M.65 2.6H2.35", I: "M0 0H3 M1.5 0V4 M0 4H3",
    N: "M0 4V0L3 4V0", O: "M1.5 0Q3 0 3 2T1.5 4Q0 4 0 2T1.5 0Z",
    W: "M0 0L.65 4 1.5 2 2.35 4 3 0",
    G: "M3 .65Q2.6 0 1.5 0 0 0 0 2T1.5 4Q3 4 3 3V2.2H1.8"
  };

  function lettering(x, y, word, size, ink, linked = false) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    for (const letter of word) {
      path(glyphs[letter], null, ink, .72);
      if (linked) path("M3.55 2H4.6", null, ink, .55);
      c.translate(5, 0);
    }
    c.restore();
  }

  function clock(x, y, r, p) {
    ellipse(x, y, r, r, sg3(x, r, gold()), T.ol || INK, 1.1);
    ellipse(x, y, r * .72, r * .72, T.clockFace || "#f0e2c0", "#744835", .65);
    path(`M${x} ${y-r*.47} V${y} L${x+r*.33} ${y+r*.23}`, null, "#392c42", 1);
    ellipse(x, y, .8, .8, p.dark);
  }

  function leaf(data, vein) {
    path(data, sg3(32, 25, leaves()), T.ol || INK, 1.35);
    path(vein, null, "#b6e78b", .75);
  }

  function weaponTilt(angle, draw) {
    c.save();
    c.translate(32, 32);
    c.rotate(angle);
    c.translate(-32, -32);
    draw();
    c.restore();
  }

  // 四位主角各用同一套構造語彙，靠長度與標誌區分三件武器。
  function blade(id, p) {
    const short = id === "dagger";
    const pole = id === "spear";
    weaponTilt(.68, () => {
      if (short) {
        path("M25 44 Q15 39 20 23 Q22 18 25 15 Q22 29 31 34L33 40Z", sg3(24, 8, armor()));
        path("M23 33 Q19 29 23 22", null, p.pale, 1);
      }
      const shaft = pole ? "M28 54L29 24H35L35 54Q32 58 28 54Z" : "M28 50V36H36V50Q32 54 28 50Z";
      path(shaft, sg3(32, 4, wood()));
      path(pole ? "M30 43H34 M30 47H34 M30 51H34" : "M29 42L35 40 M29 46L35 44 M29 49L35 47", null, "#d8a35d", .95);
      const head = pole ? "M32 3 Q35 13 40 19 L38 24 34 29H30L26 24 24 19Q29 13 32 3Z"
        : short ? "M35 10 Q42 24 37 32L33 39H27L26 31Q32 27 35 10Z"
          : "M32 4Q37 7 38.5 13L38 28 35 37H29L26 28 25.5 13Q28 8 32 4Z";
      path(head, sg3(32, 8, armor()));
      path(pole ? "M32 6V25L37 20Z" : short ? "M35 13Q38 26 33 34H29Q33 26 35 13Z"
        : "M32 7V34H35L37 26 36.5 13Z", "#e6faff", null);
      if (pole) {
        path("M25 23Q32 27 39 23L37 29Q32 32 27 29Z", sg3(32, 7, gold()));
        path("M35 31Q42 30 44 34Q44 40 39 40L35 38Z", "#304f73", T.ol || INK, 1);
        lettering(38, 34, "ING", .43, p.pale, true);
      } else {
        path("M22 36Q27 38 28 34L32 35 36 34Q37 38 42 35L41 40Q37 43 32 40 27 43 23 40Z", sg3(32, 10, gold()));
        if (short) gem(32, 38, 2.5, p);
        else {
          clock(32, 37, 5.6, p);
          lettering(28.5, 17, "NOW", .53, p.dark);
        }
      }
    });
  }

  function arrow(y, end, p) {
    path(`M13 ${y-2} L19 ${y-2} 22 ${y} 19 ${y+2} 13 ${y+2} 15 ${y}Z`, p.c, T.ol || INK, .75);
    path(`M18 ${y} H${end-5}`, null, p.pale, 1);
    path(`M${end-6} ${y-2.8} L${end} ${y} ${end-6} ${y+2.8} ${end-5} ${y}Z`, p.pale, T.ol || INK, .7);
  }

  function bow(id, p) {
    const short = id === "dagger";
    const long = id === "spear";
    weaponTilt(-.30, () => {
      const top = short ? 13 : long ? 5 : 9;
      const bottom = 64 - top;
      path(`M24 ${top+2} L19 32 24 ${bottom-2}`, null, "#efdfb0", 1.1);
      path(`M24 ${top} C47 ${top+1} 48 22 43 32 C48 42 47 ${bottom-1} 24 ${bottom}
        Q40 ${bottom-9} 37 40 L34 32 37 24 Q40 ${top+9} 24 ${top}Z`, sg3(38, 14, gold()));
      path(`M26 ${top+1} Q44 ${top+9} 41 25 M41 39 Q44 ${bottom-9} 26 ${bottom-1}`, null, "#fff0ab", 1);
      leaf(`M30 ${top+4}Q31 ${top-1} 39 ${top+2}Q39 ${top+8} 35 ${top+9}Z`,
        `M32 ${top+4}l4 -1`);
      leaf(`M30 ${bottom-4}Q31 ${bottom+1} 39 ${bottom-2}Q39 ${bottom-8} 35 ${bottom-9}Z`,
        `M32 ${bottom-4}l4 1`);
      path("M35 27Q40 25 44 28L43 36Q40 39 35 37Z", sg3(40, 5, leaves()), T.ol || INK, 1.25);
      if (short) {
        arrow(29, 54, p);
        arrow(36, 56, p);
        gem(41, 33, 2.7, p);
      } else {
        arrow(32, long ? 57 : 54, p);
        if (long) {
          path("M27 43Q37 47 43 42L40 49 27 51Z", "#265853", T.ol || INK, 1);
          lettering(28.5, 45.5, "ING", .62, p.pale, true);
        } else {
          clock(41, 32, 6, p);
          path("M35 17Q39 17 40 22 M39 42Q38 46 34 47", null, p.pale, 1.15);
        }
      }
    });
  }

  function crystal(x, y, r, p) {
    path(`M${x} ${y-r} L${x+r*.58} ${y-r*.22} ${x+r*.48} ${y+r*.45}
      ${x} ${y+r*.8} ${x-r*.44} ${y+r*.4} ${x-r*.53} ${y-r*.15}Z`, sg3(x, r, ice()), T.ol || INK, 1.4);
    path(`M${x} ${y-r*.84} L${x+r*.38} ${y-r*.19} ${x} ${y+r*.43}Z`, "#e9fdff", null);
    path(`M${x-r*.38} ${y-r*.12} L${x} ${y+r*.23} ${x+r*.43} ${y-r*.18}`, null, p.pale, .65);
  }

  function hourglass(x, y, p) {
    c.save();
    c.translate(x, y);
    path("M-5 -6H5 Q4 -2 1 0Q4 2 5 6H-5Q-4 2 -1 0Q-4 -2 -5 -6Z", "#b5e8ed", T.ol || INK, 1.15);
    path("M-3 -4H3L0 -.4Z M0 1.9L3.8 5.5H-3.8Z", p.c, null);
    path("M-6 -6H6 M-6 6H6", null, "#ffe4a3", 1.7);
    c.restore();
  }

  function staff(id, p, living) {
    const short = id === "dagger";
    const long = id === "spear";
    const end = short ? 53 : 58;
    weaponTilt(living ? .60 : .58, () => {
      const shaft = living
        ? `M28 ${end} Q26 50 30 41 T30 24 L35 23 Q39 32 34 42 T34 ${end}Q31 ${end+3} 28 ${end}Z`
        : `M28 ${end-1} L29 26 35 24 35 ${end-1}Q32 ${end+3} 28 ${end-1}Z`;
      path(shaft, sg3(32, 5, living ? wood() : ["#b4e8ff", "#578db6", "#34486c"]));
      if (living) {
        path("M29 46Q39 41 35 36T31 29", null, "#70c475", 2);
        leaf("M33 39Q44 29 46 36Q43 43 33 43Z", "M36 41l6 -4");
        leaf("M29 48Q19 45 21 40Q29 40 31 46Z", "M24 42l5 4");
        path("M30 30Q17 25 21 16Q22 12 25 11Q20 21 29 23L35 23Q42 20 39 11Q48 17 43 24Q39 31 30 30Z", sg3(32, 12, leaves()));
        if (short) {
          leaf("M29 23Q18 21 20 9Q30 10 33 20Z", "M23 13l7 8");
          leaf("M31 20Q34 9 44 10Q44 21 34 24Z", "M40 13l-6 8");
          ellipse(32, 21, 3.6, 3.6, "#fcb1d5", T.ol || INK, 1.15);
          ellipse(33, 20, 1.45, 1.45, "#fff0af");
        } else if (long) {
          leaf("M28 21Q26 11 36 3Q43 14 35 24Z", "M35 7l-3 14");
        } else {
          leaf("M25 15Q20 9 23 6Q31 6 32 13Z", "M25 10l5 3");
          leaf("M34 13Q36 5 43 7Q43 14 38 17Z", "M40 10l-4 4");
          hourglass(32, 17, p);
        }
      } else {
        path("M26 27Q20 22 22 14L27 20 32 23 38 20 42 13Q46 23 37 28L32 31Z", sg3(32, 11, ice()));
        if (short) {
          crystal(27, 15, 6.4, p);
          crystal(37, 14, 7.8, p);
        } else if (long) {
          crystal(32, 13, 10, p);
          crystal(24, 21, 4.2, p);
          crystal(40, 20, 5, p);
        } else {
          ellipse(32, 16, 9, 9, sg3(32, 9, ice()), T.ol || INK, 1.6);
          hourglass(32, 16, p);
        }
        path("M29 34L35 31 M29 38L35 35 M29 42L35 39 M29 48L35 45", null, "#d6f7ff", .95);
      }
      if (long) {
        path("M28 29Q37 30 44 29L42 36Q35 37 28 34Z", living ? "#255a43" : "#294369", T.ol || INK, 1);
        lettering(30, 31, "ING", .65, p.pale, true);
      }
      gem(32, 27, 2.5, p);
    });
  }

  function book() {
    path("M24 29Q29 27 32 30Q36 27 40 28L39 37Q35 36 32 39Q28 36 24 37Z", "#fff0c0", T.ol || INK, 1.2);
    path("M32 30V38 M26 31Q29 30 30 32 M26 34Q29 33 30 35 M34 32Q36 30 38 31 M34 35Q36 33 38 34", null, "#94623f", .75);
  }

  function chestplate(p, thorn) {
    const plates = thorn ? ["#d5dfb1", "#73917c", "#375458"] : armor();
    path("M15 18L23 15H41L49 18 54 29 46 35 41 30 43 49Q32 56 21 49L23 30 18 35 10 29Z", sg3(32, 23, plates));
    path("M17 20Q26 20 29 24H35Q40 20 47 20L45 30 41 34 42 45Q32 51 22 45L23 34 19 30Z", sg3(32, 15, plates));
    path("M23 15Q32 22 41 15L38 22Q32 27 26 22Z", sg3(32, 10, gold()), T.ol || INK, 1.2);
    path("M15 23L12 28 18 32 M49 23L52 28 46 32 M23 43Q32 48 41 43 M24 47Q32 52 40 47", null, thorn ? "#c3d6a3" : "#e5f5ff", 1);
    if (!thorn) {
      path("M23 27L41 27 42 37Q38 42 32 43 26 42 22 37Z", sg3(32, 10, [p.dark, "#254165", "#15253b"]), "#d5aa65", 1.1);
      book();
      return;
    }
    const vine = "M12 24Q17 37 31 30T49 20 M19 43Q24 37 34 40T47 43 M24 49Q31 47 37 37";
    path(vine, null, "#172a2d", 4.3);
    path(vine, null, "#65b46d", 2.1);
    leaf("M18 32L11 35 15 28Z", "M14 33l3 -3");
    leaf("M25 32L22 24 29 31Z", "M24 28l3 3");
    leaf("M37 28L39 20 42 26Z", "M39 25l1 -3");
    leaf("M23 39L16 39 20 44Z", "M18 40l3 1");
    leaf("M42 42L46 36 47 43Z", "M44 41l1 -2");
    gem(33, 34, 3.2, p);
  }

  function cloak(p) {
    glow(34, 40, 20, "255,133,104", .27);
    path("M20 16Q32 10 43 16Q43 22 39 25Q43 37 54 43Q49 46 50 54Q40 50 33 54Q26 55 24 58Q19 51 10 51Q21 40 22 25Z", sg3(32, 22, ["#eb7893", "#9e3a64", "#401e50"]));
    path("M11 50Q24 53 24 57Q31 51 36 53Q44 48 50 53 M22 26Q25 37 17 48 M39 25Q37 40 47 49", null, "#ecab76", 1.25);
    path("M19 17Q29 20 32 22Q35 20 44 16L42 24 33 28 22 25Z", sg3(32, 12, gold()));
    path("M28 48Q32 43 30 38Q25 34 25 28Q32 31 35 37Q39 34 39 31Q44 41 31 48L27 50Z", sg3(34, 10, T.flame || ["#fff6b8", "#ffb040", "#ff5a20"]), "#542747", 1);
    path("M28 48Q36 43 36 38 M31 42l-4 -5 M35 42l5 -5", null, "#fff1b0", .9);
    gem(32, 24, 3.8, p);
  }

  function amulet(p) {
    path("M15 15Q20 6 32 10Q43 6 49 15Q49 26 36 31H28Q15 25 15 15Z", null, T.ol || INK, 4.5);
    path("M15 15Q20 6 32 10Q43 6 49 15Q49 26 36 31H28Q15 25 15 15Z", null, gold()[1], 2.6);
    path("M17 12L19 15 M23 10L24 13 M40 10L40 13 M46 13L44 16 M17 19L20 18 M44 23L46 24 M23 26L25 24", null, "#fff0b1", 1.05);
    rounded(28.5, 24, 7, 9, 2.4, sg3(32, 4, gold()));
    path("M32 27Q42 27 45 36L43 48Q39 54 32 57Q24 54 20 48L19 36Q22 27 32 27Z", sg3(32, 13, gold()));
    path("M32 31Q39 31 41 37L39 47 32 52 25 47 23 37Q25 31 32 31Z", sg3(32, 10, ["#527a92", "#293b63", "#202244"]), "#ffdf9a", .8);
    glow(32, 42, 12, p.rgb, .5);
    path("M24 37Q26 34 29 37H37Q40 38 39 41H37V46Q37 50 32 47H26Q24 46 26 43V39Z", "#fff1c1", "#68482f", 1);
    lettering(28, 40, "ING", .62, "#336882");
    gem(32, 31, 2.5, p);
  }

  function glove(p) {
    path("M18 51L14 45 13 35Q13 31 16 31Q18 31 21 36L21 18Q21 15 24 15Q27 15 27 19V25L28 13Q29 9 32 10Q35 10 35 14V23L37 15Q38 12 41 13Q44 14 43 18L42 25 45 20Q47 17 50 19Q52 20 50 24L47 35 45 44 41 51Z", sg3(32, 19, armor()));
    path("M22 26Q34 22 46 28L45 34Q34 29 23 34Z", sg3(34, 12, ["#97b7da", "#4c6389", "#30405d"]), T.ol || INK, 1.1);
    path("M16 43Q26 42 31 46Q36 43 46 44L44 53Q31 58 18 53Z", sg3(32, 16, gold()));
    path("M19 48Q32 52 44 48", null, "#ffecb2", 1);
    path("M26 31Q33 32 39 29L38 39Q36 43 32 45Q28 43 25 39Z", sg3(32, 7, [p.c, "#335485", "#1b2f54"]), "#d9b878", 1.2);
    lettering(29.7, 34.3, "A", 1.36, "#fff2c8");
  }

  function loop(x, y, angle, palette) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    path("M0 -14C6 -14 10 -8 10 0S6 14 0 14 -10 8 -10 0 -6 -14 0 -14Z M0 -9C-3 -9 -5 -5 -5 0S-3 9 0 9 5 5 5 0 3 -9 0 -9Z", sg3(0, 10, palette), T.ol || INK, 1.2);
    path("M1 -12Q8 -10 8 -2 M1 12Q6 11 7 6", null, "#fff1bb", .8);
    c.restore();
  }

  function ring(p) {
    loop(38, 35, .61, armor());
    loop(25, 34, -.61, gold());
    // 把右環的一小段移到前景，交叉處就能看出互扣。
    path("M36 44Q40 42 42 39L45 41Q41 47 36 49L33 46Z", sg3(40, 5, armor()), T.ol || INK, 1.05);
    gem(20, 23, 5.5, p);
    gem(46, 24, 4.3, p);
    glow(33, 22, 13, p.rgb, .31);
    path("M23 22L27 18 31 23 35 18 39 23 43 22", null, p.c, 2.2);
    path("M23 22L27 18 31 23 35 18 39 23 43 22", null, p.pale, .8);
  }

  const shared = {
    plate: p => chestplate(p, false), cloak, thorn: p => chestplate(p, true),
    amulet, glove, ring
  };
  const iconIds = [...weapons, ...Object.keys(shared)];

  function gear(id, hero, rank) {
    const p = rarities[rank];
    glow(32, 32, rank === 3 ? 30 : 25, p.rgb, [.0, .22, .34, .49][rank]);
    if (rank > 1) {
      path("M10 36A22 22 0 0 1 34 10 M54 28A22 22 0 0 1 31 54", null, color(p.rgb, .42), .75);
      path("M9 26l2 2 2 -2 M51 38l2 -2 2 2 M35 8l2 2 -2 2 M27 56l-2 -2 2 -2", null, color(p.rgb, .78), .95);
    }
    if (!weapons.includes(id)) shared[id](p);
    else if (hero === "knight") blade(id, p);
    else if (hero === "elf") bow(id, p);
    else staff(id, p, hero === "sylph");
    if (rank > 1) {
      gem(13, 45, 2.2, p);
      spark(49, 15, 3.3, p.pale);
      spark(17, 13, 2, p.c);
    }
    if (rank === 3) {
      glow(49, 15, 10, p.rgb, .5);
      glow(51, 49, 8, p.rgb, .4);
      spark(49, 15, 5, "#fffbed");
      spark(51, 49, 4, "#fffbed");
      spark(12, 32, 2.75, p.pale);
      spark(38, 53, 2.1, p.pale);
    }
  }

  const iconBox = [64, 64];

  // 每個 API 畫滿自己的透明圖層，保留呼叫端的 Canvas 狀態。
  function show(canvas, key, draw) {
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    if (!ctx || !width || !height) return;
    const size = Math.min(width, height);
    const layer = sprite(key, qOf(size / 64), iconBox, 1.9, draw);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (layer) ctx.drawImage(layer, (width - size) / 2, (height - size) / 2, size, size);
    ctx.restore();
  }

  ART.GEAR_ICON_IDS = iconIds.slice();
  ART.RARITY = rarities.map(({ name, c }) => ({ name, c }));
  ART.gearIcon = function (canvas, id, hero, star) {
    const rank = Math.round(bounded(star, 1, 3));
    const owner = weapons.includes(id) ? (heroes.includes(hero) ? hero : "knight") : "";
    const known = iconIds.includes(id);
    show(canvas, known ? `gear:${id}:${owner}:${rank}` : "empty", () => {
      if (known) gear(id, owner, rank);
    });
  };

  function frame(rank) {
    const p = rarities[rank];
    rounded(1.5, 1.5, 61, 61, 11, gradient(7, 2, 51, 62, [p.top, p.bottom, p.top]), T.ol || INK, 2.25);
    glow(34, 28, 28, p.rgb, .12 + rank * .045);
    rounded(3.4, 3.4, 57.2, 57.2, 9, null, gradient(5, 52, 57, 9, [p.dark, p.c, p.pale, p.dark]), 1.55);
    rounded(7, 7, 50, 50, 6, null, color(p.rgb, .28), .75);
    path("M9 42V48 M55 16V22 M19 55H24 M40 9H45", null, color(p.rgb, .45), .75);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(32, 32);
      c.rotate(i * Math.PI / 2);
      c.translate(-32, -32);
      path("M3.8 16V11Q3.8 3.8 11 3.8H17L13 7.5H10.5L7.5 10.5V13Z", sg3(10, 7, [p.pale, p.c, p.dark]), T.ol || INK, .75);
      if (rank > 1) gem(8.4, 8.4, 2.7, p);
      if (rank === 3) path("M11 14L14 11 16 12 12 16Z", p.pale, null);
      c.restore();
    }
    if (rank > 0) {
      gem(32, 4.5, rank === 3 ? 3 : 2.2, p);
      gem(32, 59.5, rank === 3 ? 3 : 2.2, p);
    }
  }

  function frameShine(canvas, t) {
    const ctx = canvas.getContext("2d");
    const size = Math.min(canvas.width, canvas.height);
    if (!ctx || !size) return;
    const phase = ((t % 3.2) + 3.2) % 3.2 / 3.2;
    const x = -7 + phase * 78;
    const s = size / 64;
    ctx.save();
    ctx.setTransform(s, 0, 0, s, (canvas.width - size) / 2, (canvas.height - size) / 2);
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(x - 10, 0, x + 10, 5);
    g.addColorStop(0, "#fff4bb00");
    g.addColorStop(.5, "#fff4bbdd");
    g.addColorStop(1, "#fff4bb00");
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.65;
    ctx.stroke(new root.Path2D("M13 4.2H51Q59.8 4.2 59.8 13V51Q59.8 59.8 51 59.8H13Q4.2 59.8 4.2 51V13Q4.2 4.2 13 4.2Z"));
    ctx.restore();
  }

  ART.rarityFrame = function (canvas, rarity, t) {
    const rank = Math.round(bounded(rarity, 0, 3));
    show(canvas, "frame:" + rank, () => frame(rank));
    if (rank === 3 && Number.isFinite(t)) frameShine(canvas, t);
  };

  // 箱蓋的後緣繫在鉸鏈上，前緣隨進度翻起，露出箱口及箱內的金幣。
  function chest(kind, open) {
    const metal = kind === "silver" ? armor() : gold();
    const box = kind === "wood" ? wood() : kind === "silver" ? ["#b6d1e1", "#6f89a8", "#374962"]
      : kind === "gold" ? ["#e49b4a", "#9c4e35", "#502d35"] : ["#9676ef", "#4c428c", "#252246"];
    const p = rarities[{ wood: 3, silver: 1, gold: 3, star: 2 }[kind]];
    const light = kind === "star" ? "206,166,255" : kind === "silver" ? "140,219,255" : "255,209,109";
    const flip = Math.sin(open * Math.PI / 2);
    const seam = 37 - flip * 22;
    const crown = 25 - flip * 18;
    ellipse(32, 54, 25, 5, "rgba(4,8,20,.36)");
    if (open > 0) glow(32, 34, 28, light, open * .59);
    path("M9 35L14 29H50L55 35V49Q55 53 51 54H13Q9 53 9 49Z", sg3(32, 23, box));
    path("M11 39L16 42H48L53 39V47Q53 50 49 50H15Q11 50 11 47Z", sg3(32, 22, box));
    path("M13 44H24 M40 44H51 M14 48H23 M42 48H50", null, kind === "wood" ? "#533b31" : color(p.rgb, .38), .9);
    path("M9 38L14 40V49L19 52H13Q9 51 9 48Z M55 38L50 40V49L45 52H51Q55 51 55 48Z", sg3(32, 24, metal), T.ol || INK, 1);
    path("M13 51Q32 54 51 51", null, metal[0], .9);
    path("M9 34L15 28H49L55 34 50 39H14Z", sg3(32, 23, metal));
    path("M14 34L17 30H47L50 34 47 37H17Z", "#1a1932", T.ol || INK, .95);
    if (open > 0) {
      path(`M13 30L11 ${seam-1}L17 ${seam}L21 30Z M51 30L53 ${seam-1}L47 ${seam}L43 30Z`,
        sg3(32, 21, [metal[1], box[1], box[2]]), T.ol || INK, .95);
      ellipse(32, 35, 15, 2, color(light, .34 + open * .27));
      coin(22, 34, 2.05);
      coin(28, 33.3, 2.65);
      coin(34.5, 34, 2.45);
      if (kind === "star") gem(41, 33.5, 2.55, p);
      else coin(41, 34.5, 2.1);
      path("M16 32L13 29 M48 32L51 29", null, metal[1], 2);
      if (open > .45) glow(32, 19, 18, light, open * .29);
    }
    path(`M10 ${seam-4} Q9 ${crown} 18 ${crown-2} H46 Q55 ${crown} 54 ${seam-4}
      L53 ${seam} Q32 ${seam+3} 11 ${seam}Z`, sg3(32, 23, box));
    path(`M13 ${seam-6} Q32 ${crown-2} 51 ${seam-6} M12 ${seam-3}Q32 ${seam} 52 ${seam-3}`,
      null, color(kind === "wood" ? "255,212,153" : p.rgb, .55), .85);
    path(`M12 ${seam}Q10 ${crown+1} 16 ${crown-1}L20 ${crown-2}Q16 ${crown+3} 17 ${seam+.5}Z
      M52 ${seam}Q54 ${crown+1} 48 ${crown-1}L44 ${crown-2}Q48 ${crown+3} 47 ${seam+.5}Z`,
      sg3(32, 23, metal), T.ol || INK, 1);
    path(`M11 ${seam-1}Q32 ${seam+3} 53 ${seam-1}L52 ${seam+1.5}Q32 ${seam+5} 12 ${seam+1.5}Z`,
      sg3(32, 23, metal), T.ol || INK, .9);
    rounded(27, seam-5, 10, 10.5, 2.5, sg3(32, 5, metal), T.ol || INK, 1.25);
    if (kind === "star") {
      gem(32, seam-1, 4.2, p);
      spark(23, seam-5.5, 2.6, "#d9c2ff");
      spark(41, seam-5.5, 2.6, "#d9c2ff");
    } else {
      ellipse(32, seam-.8, 1.35, 1.55, INK);
      path(`M32 ${seam}v2`, null, INK, .95);
      if (kind === "gold") {
        gem(23, seam-5.1, 2.4, p);
        gem(41, seam-5.1, 2.4, p);
      }
    }
    if (open > 0) {
      const beamTop = 32 - 27 * flip;
      c.save();
      c.globalCompositeOperation = "lighter";
      path(`M27 35L${27-10*flip} ${beamTop} Q32 ${beamTop-4} ${37+10*flip} ${beamTop}L37 35Z`,
        gradient(0, 35, 0, beamTop, [color(light, open * .65), color(light, open * .21), color(light, 0)]), null);
      path(`M30 35L${31-4*flip} ${beamTop+1}L${34+4*flip} ${beamTop+1}L34 35Z`,
        gradient(0, 35, 0, beamTop, [color("255,249,218", open * .65), color(light, 0)]), null);
      c.restore();
      if (open >= .5) {
        spark(23, 33 - flip * 6, 2.8, p.pale);
        spark(43, 28 - flip * 5, 3.65, p.pale);
      }
    }
  }

  ART.chestIcon = function (canvas, kind, open, t) {
    const type = kinds.includes(kind) ? kind : "wood";
    const progress = bounded(open, 0, 1);
    const pose = Math.round(progress * 24);
    const { width, height } = canvas;
    const size = Math.min(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx || !size) return;
    const image = sprite(`chest:${type}:${pose}`, qOf(size / 64), iconBox, 1.65, () => chest(type, pose / 24));
    const sway = progress === 0 ? Math.sin(seconds(t) * 6) * .041 : 0;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
    ctx.rotate(sway);
    if (image) ctx.drawImage(image, -size / 2, -size / 2, size, size);
    if (progress > .3) {
      ctx.scale(size / 64, size / 64);
      const shimmer = (Math.sin(seconds(t) * 8) + 1) / 2;
      const ink = type === "star" ? "224,198,255" : type === "silver" ? "200,241,255" : "255,236,169";
      flashPoint(ctx, -12, -8 - progress * 12, progress * 3, ink, .5 + shimmer * .5);
      flashPoint(ctx, 16, -10 - progress * 10, progress * 3.8, ink, 1 - shimmer * .55);
      if (progress > .77) flashPoint(ctx, 2, -17 - shimmer * 5, 2.6, ink, .55 + shimmer * .45);
    }
    ctx.restore();
  };

  // 即時光點只用簡單路徑，本體、陰影及受擊遮罩皆可重用。
  function flashPoint(ctx, x, y, r, rgb, a) {
    ctx.beginPath();
    ctx.moveTo(x, y-r);
    ctx.quadraticCurveTo(x+r*.12, y-r*.13, x+r*.7, y);
    ctx.quadraticCurveTo(x+r*.12, y+r*.13, x, y+r);
    ctx.quadraticCurveTo(x-r*.12, y+r*.13, x-r*.7, y);
    ctx.quadraticCurveTo(x-r*.12, y-r*.13, x, y-r);
    ctx.fillStyle = color(rgb, a);
    ctx.fill();
  }

  const impBox = [28, 26, 14, 24];
  const poses = [
    { back: [-5.7, -2.3], front: [5, -1.6], bob: 0, arm: 1.1 },
    { back: [-3.7, -4.7], front: [2.9, -1.5], bob: -.65, arm: 0 },
    { back: [3.1, -2.8], front: [-5.2, -1.6], bob: 0, arm: -1.1 },
    { back: [1.6, -1.5], front: [-3.8, -4.8], bob: -.95, arm: 0 }
  ];

  function boot(x, y, light) {
    path(`M${x-1.25} ${y-1.1}Q${x} ${y-1.7} ${x+1.5} ${y-1.1}L${x+2.5} ${y+.13}
      Q${x+2.8} ${y+1.1} ${x+1.4} ${y+1.1}H${x-1.4}Q${x-2.3} ${y+.5} ${x-1.25} ${y-1.1}Z`,
      light ? "#7b4450" : "#472c47", T.ol || INK, .8);
  }

  function imp(pose) {
    const { back, front, bob, arm } = poses[pose];
    const ink = T.ol || INK;
    const skin = ["#fff0a3", "#efb446", "#b8682b"];
    const sack = ["#e2a275", "#a46257", "#603b52"];
    const leg = (x, y, x0, light) => {
      const trace = `M${x0} -6.4Q${x*.30} -4.7 ${x} ${y}`;
      path(trace, null, ink, 3.25);
      path(trace, null, light ? "#e7a847" : "#a76233", 1.85);
      boot(x, y, light);
    };
    leg(...back, -.4, false);
    c.save();
    c.translate(0, bob);
    path("M-5.2 -17.4Q-3.5 -19.4 -6 -21L-9 -20.4 -10.3 -18.4 -7.8 -16.5Z", sg3(-8, 2.6, sack), ink, .9);
    path("M-6 -18.1Q-2.6 -17.4 -2 -13Q-1 -7.1 -6.5 -6.5Q-11 -6.4 -11.7 -10.4Q-12.3 -14.1 -8 -17.4Z", sg3(-7, 5, sack), ink, 1);
    path("M-10 -11.4Q-10.6 -14.2 -8.8 -15.2 M-9.4 -10l1 .45", null, "#e3a080", .65);
    path("M-9.3 -17.7Q-7.1 -16.6 -5.1 -17.7", null, T.rope || "#cdb080", 1.1);
    spark(-7, -12.4, 1.5, "#f8c47f");
    path("M-3.1 -10.7Q-.7 -12.8 3.9 -10.9Q6 -9.5 4.2 -6.2Q2.4 -4.8 -1.7 -5.7Q-4.6 -6.3 -3.1 -10.7Z", sg3(1, 4.3, ["#e69f86", "#b86464", "#623d55"]), ink, .95);
    path("M-5.7 -16.2Q-5.6 -18.8 -1.7 -18.8Q.3 -22.2 3.2 -21Q2.2 -20.6 2.8 -19.6Q7.3 -19.1 8.1 -16.1Q10.5 -17.6 11.5 -17.3Q11.4 -13.6 8 -12.8Q7 -9.2 3 -9.3Q-1.9 -9.4 -3.2 -12.6Q-6.3 -12.7 -7.1 -16.1Q-6.5 -16.5 -5.7 -16.2Z", sg3(2, 9, skin), ink, 1.05);
    path("M8.5 -14Q9.3 -15.8 10.5 -16 M-5.6 -15.5Q-4.5 -15.4 -4.1 -14.2", null, "#bf6d49", .72);
    path("M-2 -16.8Q-.7 -17.7 0 -17.1 M4.7 -17.3Q5.9 -17.9 6.6 -16.8", null, "#654027", .68);
    ellipse(.15, -15.15, 1.45, 1.75, "#fff7da", ink, .5);
    ellipse(5.12, -15.25, 1.33, 1.7, "#fff7da", ink, .5);
    ellipse(.65, -14.9, .58, .86, T.pupil || "#120a1e");
    ellipse(5.6, -15.0, .57, .85, T.pupil || "#120a1e");
    ellipse(3.05, -12.0, .81, .8, "#743b39");
    ellipse(6.45, -12.55, .82, .4, "#ef9775");
    path("M-2.2 -10.5L-.4 -6", null, "#e8bb7e", 1);
    const reach = 5.5 + arm;
    path(`M2.6 -9.2Q${reach-.5} -8.4 ${reach} ${-10.5+arm*.5}`, null, ink, 2.9);
    path(`M2.6 -9.2Q${reach-.5} -8.4 ${reach} ${-10.5+arm*.5}`, null, "#f3bd56", 1.55);
    c.restore();
    leg(...front, 1.6, true);
  }

  ART.drawTreasureImp = function (ctx, x, y, t, o = {}) {
    const opts = o || {};
    const time = seconds(t);
    const pose = ((Math.floor(time * 12) % 4) + 4) % 4;
    const transform = ctx.getTransform ? ctx.getTransform() : null;
    const q = qOf(transform ? Math.max(Math.hypot(transform.a, transform.b), Math.hypot(transform.c, transform.d)) : 1);
    const alpha = bounded(opts.alpha, 0, 1, 1);
    if (!alpha) return;
    const body = sprite("imp:" + pose, q, impBox, 1, () => imp(pose));
    const flash = bounded(opts.flash, 0, 1);
    const shade = sprite("imp:shade", q, impBox, 1, () => {
      glow(-6, -12, 10, "255,198,91", .27);
      ellipse(0, -.5, 8.4, 1.55, "rgba(8,9,22,.34)");
    });
    const [w, h, ox, oy] = impBox;
    ctx.save();
    ctx.translate(x, y);
    if (opts.dir === -1) ctx.scale(-1, 1);
    ctx.globalAlpha *= alpha;
    if (shade) ctx.drawImage(shade, -ox, -oy, w, h);
    if (body) ctx.drawImage(body, -ox, -oy, w, h);
    if (flash && body) {
      const white = sprite("imp:white:" + pose, q, impBox, 1, () => {
        c.drawImage(body, -ox, -oy, w, h);
        c.globalCompositeOperation = "source-in";
        c.fillStyle = "#ffffff";
        c.fillRect(-ox, -oy, w, h);
      });
      ctx.save();
      ctx.globalAlpha *= flash;
      if (white) ctx.drawImage(white, -ox, -oy, w, h);
      ctx.restore();
    }
    const drift = ((time * 2.2 % 1) + 1) % 1;
    const trailX = -10 - drift * 7;
    ctx.beginPath();
    ctx.ellipse(trailX, -8 + drift * 6, .75 + .3 * (1 - drift), 1.27, -.42, 0, TAU);
    ctx.fillStyle = color("255,207,101", (1 - drift) * .87);
    ctx.fill();
    flashPoint(ctx, -14 - drift * 4, -14 + drift * 6, 1.65, "255,237,164", 1 - drift);
    flashPoint(ctx, -7, -19.1, 1.5, "255,244,188", .45 + drift * .5);
    ctx.restore();
  };

  ART.treasureImpIcon = function (canvas) {
    show(canvas, "imp:icon", () => {
      glow(30, 29, 28, "255,199,100", .42);
      ellipse(33, 52, 16, 3.5, "rgba(5,9,19,.30)");
      c.save();
      c.translate(33, 52);
      c.scale(1.87, 1.87);
      imp(0);
      c.restore();
      coin(10, 40, 2);
      spark(14, 18, 3.2, "#fff3b4");
      spark(51, 16, 4.1, "#fff3b4");
      spark(55, 40, 2.5, "#ffd579");
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
