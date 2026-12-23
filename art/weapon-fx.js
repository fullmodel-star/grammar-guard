/* 文法片語守衛戰：裝備武器的戰場特效。 */
(function (root) {
  "use strict";
  const ART = root.ART = root.ART || {};
  const TAU = 2 * Math.PI;
  const rarity = [
    null,
    { pale: "#c0f4ff", mid: "#69c5ff", dark: "#285b91", rgb: "90,198,255" },
    { pale: "#f5ddff", mid: "#bc91ff", dark: "#6146a4", rgb: "195,142,255" },
    { pale: "#fff4c6", mid: "#ffd374", dark: "#9e6533", rgb: "255,205,103" }
  ];
  const origins = new Map([
    ["knight", [12, -15]],
    ["elf", [14, -14]],
    ["mage", [19, -24]],
    ["sylph", [18, -24]]
  ]);
  const weapons = new Set(["dagger", "sword", "spear"]);
  const fallback = { ol: "#0c1122", olw: 1.14, lightLeft: false };
  const rgba = (rgb, a) => `rgba(${rgb},${a})`;

  // 深色外框沿用主題，亮面放在前端；特效與角色一起鏡射。
  function sg3(ctx, x0, x1, p, theme) {
    const fill = ctx.createLinearGradient(x0, 0, x1, 0);
    fill.addColorStop(0, theme.lightLeft ? p.pale : p.dark);
    fill.addColorStop(.52, p.mid);
    fill.addColorStop(1, theme.lightLeft ? p.dark : p.pale);
    return fill;
  }

  function edged(ctx, fill, theme, width = 1) {
    ctx.strokeStyle = theme.ol || fallback.ol;
    ctx.lineWidth = (theme.olw || fallback.olw) * width;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function glow(ctx, r, p) {
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    light.addColorStop(0, rgba(p.rgb, .73));
    light.addColorStop(.36, rgba(p.rgb, .32));
    light.addColorStop(1, rgba(p.rgb, 0));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.restore();
  }

  function starPath(ctx, x, y, r) {
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * .18, y - r * .18, x + r * .74, y);
    ctx.quadraticCurveTo(x + r * .18, y + r * .18, x, y + r);
    ctx.quadraticCurveTo(x - r * .18, y + r * .18, x - r * .74, y);
    ctx.quadraticCurveTo(x - r * .18, y - r * .18, x, y - r);
    ctx.closePath();
  }

  function slash(ctx, angle, reach, width, p, theme) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.bezierCurveTo(reach * .34, -width, reach * .78, -width, reach, 2);
    ctx.bezierCurveTo(reach * .68, -width * .44, reach * .34, width * .55, -2, -2);
    ctx.closePath();
    edged(ctx, sg3(ctx, 0, reach, p, theme), theme);
    ctx.restore();
  }

  function flight(ctx, hero, gearId, u, star, p, theme, second) {
    const long = gearId === "spear";
    const distance = (long ? 20 : 8) + u * (long ? 24 : 25);
    const head = distance - (second ? 4 : 0);
    const y = gearId === "dagger" ? (second ? -1 : 1) * (2 + u * 4) : 0;
    const tail = head - (long ? 22 : 9 + u * 5 + star);
    const width = long ? 3.1 : hero === "mage" ? 2.4 : 1.55;
    const light = ctx.createLinearGradient(tail, 0, head, 0);
    light.addColorStop(0, rgba(p.rgb, 0));
    light.addColorStop(.57, rgba(p.rgb, .62));
    light.addColorStop(1, p.pale);
    ctx.beginPath();
    ctx.moveTo(tail, y);
    ctx.quadraticCurveTo(head - 8, y - width, head, y - width * .72);
    ctx.lineTo(head, y + width * .72);
    ctx.quadraticCurveTo(head - 8, y + width, tail, y);
    ctx.fillStyle = light;
    ctx.fill();

    ctx.beginPath();
    if (hero === "mage") {
      ctx.moveTo(head - 5, y);
      ctx.lineTo(head - 1, y - 3.9);
      ctx.quadraticCurveTo(head + 1, y - 4.7, head + 5, y);
      ctx.lineTo(head + 1, y + 3.8);
      ctx.closePath();
      const ice = theme.deepIce || ["#dcfbff", "#52bce4", "#1a5a90"];
      edged(ctx, sg3(ctx, head - 5, head + 5, { ...p, pale: ice[0] }, theme), theme);
    } else {
      // 箭鏃、長槍尖各用一條帶稜線的剪影。
      ctx.moveTo(head + (hero === "knight" ? 9 : 6), y);
      ctx.quadraticCurveTo(head + 1, y - 1.5, head - 4, y - width - .8);
      ctx.lineTo(head - 2, y);
      ctx.lineTo(head - 4, y + width + .8);
      ctx.quadraticCurveTo(head + 1, y + 1.5, head + (hero === "knight" ? 9 : 6), y);
      edged(ctx, sg3(ctx, head - 4, head + 8, p, theme), theme);
      if (hero === "elf") {
        ctx.beginPath();
        ctx.moveTo(head - 3, y);
        ctx.lineTo(head - 10, y);
        ctx.lineTo(head - 13, y - 1.8);
        ctx.moveTo(head - 10, y);
        ctx.lineTo(head - 13, y + 1.8);
        ctx.strokeStyle = p.pale;
        ctx.lineWidth = .78;
        ctx.stroke();
      }
    }
  }

  function leaf(ctx, x, y, size, rise) {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + size * .24, y + size * rise, x + size, y + size * rise * .82);
    ctx.quadraticCurveTo(x + size * .74, y + size * rise * .06, x, y);
    ctx.closePath();
  }

  function vine(ctx, gearId, u, star, p, theme) {
    const long = gearId === "spear";
    const end = long ? 25 + u * 19 : 18 + u * 10;
    const wave = long ? 1.15 : 4 + u * 4;
    const foliage = theme.elfCloak || ["#78e397", "#2e8a5a", "#194c39"];
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.bezierCurveTo(end * .32, -wave * 1.6, end * .67, wave * 1.45, end, 0);
    if (gearId === "dagger") {
      ctx.moveTo(-2, -1);
      ctx.bezierCurveTo(end * .34, wave * 1.6, end * .7, -wave * 1.4, end - 3, -1);
    }
    ctx.strokeStyle = theme.ol || fallback.ol;
    ctx.lineWidth = (theme.olw || fallback.olw) * 3.3;
    ctx.stroke();
    ctx.strokeStyle = sg3(ctx, 0, end, p, theme);
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.beginPath();
    leaf(ctx, end * .31, -wave * .4, 5, -1);
    leaf(ctx, end * .53, wave * .15, 5, 1);
    if (star >= 2) leaf(ctx, end * .73, wave * .28, 5.5, -1);
    edged(ctx, sg3(ctx, 0, end, { pale: p.pale, mid: foliage[0], dark: foliage[1] }, theme), theme, .72);

    // 花瓣和花心共用輪廓，花心用稀有度亮色點出。
    for (let i = 0; i < (gearId === "dagger" ? 2 : 1); i++) {
      const x = end - i * 6;
      const y = -i * 5;
      ctx.beginPath();
      for (let petal = 0; petal < 5; petal++) {
        const a = petal * TAU / 5 + u;
        const px = x + Math.cos(a) * 2.2;
        const py = y + Math.sin(a) * 2.2;
        ctx.moveTo(px + 1.75, py);
        ctx.arc(px, py, 1.75, 0, TAU);
      }
      edged(ctx, p.mid, theme, .6);
      ctx.beginPath();
      ctx.arc(x, y, 1.25, 0, TAU);
      ctx.fillStyle = theme.flowerCenter || p.pale;
      ctx.fill();
    }
  }

  function clock(ctx, radius, angle, ticks, p) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.strokeStyle = rgba(p.rgb, .55);
    ctx.lineWidth = .85;
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < ticks; i++) {
      const a = TAU * i / ticks;
      const x = Math.cos(a);
      const y = Math.sin(a);
      const inner = radius - (i % 2 ? 1.7 : 2.7);
      ctx.moveTo(x * inner, y * inner);
      ctx.lineTo(x * radius, y * radius);
    }
    ctx.moveTo(Math.cos(angle) * (radius - 1), Math.sin(angle) * (radius - 1));
    ctx.lineTo(0, 0);
    ctx.lineTo(Math.cos(angle * .4 + 2) * radius * .46, Math.sin(angle * .4 + 2) * radius * .46);
    ctx.strokeStyle = p.pale;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function hourglass(ctx, p, theme) {
    ctx.beginPath();
    ctx.moveTo(-2.5, -3.6);
    ctx.lineTo(2.5, -3.6);
    ctx.quadraticCurveTo(2.3, -1.3, .45, 0);
    ctx.quadraticCurveTo(2.3, 1.3, 2.5, 3.6);
    ctx.lineTo(-2.5, 3.6);
    ctx.quadraticCurveTo(-2.3, 1.3, -.45, 0);
    ctx.quadraticCurveTo(-2.3, -1.3, -2.5, -3.6);
    ctx.closePath();
    edged(ctx, theme.clockFace || p.pale, theme, .9);
    ctx.beginPath();
    ctx.moveTo(-1.2, -2.3);
    ctx.lineTo(1.2, -2.3);
    ctx.lineTo(0, -.8);
    ctx.closePath();
    ctx.moveTo(0, .8);
    ctx.lineTo(1.6, 2.9);
    ctx.lineTo(-1.6, 2.9);
    ctx.closePath();
    ctx.fillStyle = p.dark;
    ctx.fill();
  }

  // 字母以筆畫畫成。面向左時反轉排列方向，但保留每個字母的正面。
  function phrase(ctx, x, y, dir, p) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) starPath(ctx, 1.1 + i * 4.35, 2.8, .72);
    ctx.fillStyle = p.mid;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -2); ctx.lineTo(2.2, -2);
    ctx.moveTo(1.1, -2); ctx.lineTo(1.1, 1.4);
    ctx.moveTo(0, 1.4); ctx.lineTo(2.2, 1.4);
    ctx.moveTo(4.2, 1.4); ctx.lineTo(4.2, -2); ctx.lineTo(6.7, 1.4); ctx.lineTo(6.7, -2);
    ctx.moveTo(11.2, -1.5);
    ctx.bezierCurveTo(9.3, -3.4, 8, -1, 8.7, .65);
    ctx.quadraticCurveTo(9.5, 2.1, 11.2, .94);
    ctx.lineTo(11.2, -.25); ctx.lineTo(10.1, -.25);
    ctx.strokeStyle = p.pale;
    ctx.lineWidth = .83;
    ctx.stroke();
    ctx.restore();
  }

  ART.weaponFx = function (ctx, gearId, hero, star, x, y, a, dir, t) {
    if (!weapons.has(gearId) || !origins.has(hero) || !Number.isInteger(star) ||
        star < 1 || star > 3 || !Number.isFinite(a) || a <= 0) return;
    const p = rarity[star];
    const theme = ART.theme || fallback;
    const u = 1 - Math.min(1, a);
    const d = dir === -1 ? -1 : 1;
    const [ox, oy] = origins.get(hero);
    ctx.save();
    ctx.translate(x + d * ox, y + oy);
    ctx.scale(d, 1);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.globalAlpha *= Math.min(1, a * 1.5);

    glow(ctx, (hero === "mage" ? 7 : 4.5) + star + u * 3, p);
    if (hero === "mage") {
      ctx.beginPath();
      starPath(ctx, 0, 0, 3 + u * 4);
      ctx.fillStyle = theme.iceSpark || p.pale;
      ctx.fill();
    }

    if (hero === "sylph") {
      vine(ctx, gearId, u, star, p, theme);
    } else if (hero === "knight" && gearId !== "spear") {
      if (gearId === "dagger") {
        ctx.save();
        ctx.translate(0, -7);
        slash(ctx, .58 + u * .13, 22 + u * 2, 5 + star, p, theme);
        ctx.restore();
        slash(ctx, -.63 + u * .2, 22 + u * 5, 5 + star, p, theme);
      } else {
        slash(ctx, -1.04 + u * 1.83, 28 + u * 5, 7 + star, p, theme);
      }
    } else {
      flight(ctx, hero, gearId, u, star, p, theme, false);
      if (gearId === "dagger") flight(ctx, hero, gearId, u, star, p, theme, true);
    }

    if (gearId === "sword") {
      ctx.save();
      ctx.translate(14 + u * 11, hero === "knight" ? -3 : 8);
      clock(ctx, 8 + u * 2, -.9 + u * 4.3, 6, p);
      ctx.translate(8, 6.5);
      hourglass(ctx, p, theme);
      ctx.restore();
    } else if (gearId === "spear") {
      const labelX = 11 + u * 19 + (d < 0 ? 11.2 : 0);
      phrase(ctx, labelX, 6, d, p);
    }

    // 史詩增加星芒，傳說再延伸兩點。刻度、花瓣與符文用合併路徑繪製。
    if (star >= 2) {
      const drift = Math.sin((Number.isFinite(t) ? t : 0) * 13) * .8;
      ctx.beginPath();
      starPath(ctx, 10 + u * 14, -8 - u * 4 + drift, 2 + star * .3);
      if (star === 3) {
        starPath(ctx, 22 + u * 15, -6 - u * 4, 2.1);
        starPath(ctx, 7 + u * 16, 6 + u * 6 - drift, 1.7);
      }
      ctx.fillStyle = p.pale;
      ctx.fill();
    }
    ctx.restore();
  };

  ART.weaponAura = function (ctx, gearId, hero, star, x, y, t) {
    if (star !== 3 || !weapons.has(gearId) || !origins.has(hero)) return;
    const time = Number.isFinite(t) ? t : 0;
    const theme = ART.theme || fallback;
    const p = rarity[3];
    ctx.save();
    ctx.translate(x, y - (hero === "knight" ? 14 : 15));
    ctx.globalAlpha *= .19 + Math.sin(time * 2) * .035;
    ctx.lineCap = "round";
    ctx.strokeStyle = theme.goldL || p.mid;
    ctx.fillStyle = p.pale;
    ctx.lineWidth = .85;
    if (gearId === "sword") {
      ctx.rotate(time * .34);
      clock(ctx, 18, -Math.PI / 2, 12, p);
    } else if (gearId === "dagger") {
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const a = time * .65 + i * Math.PI;
        ctx.moveTo(18 * Math.cos(a - .54), 18 * Math.sin(a - .54));
        ctx.arc(0, 0, 18, a - .54, a);
      }
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const a = time * .65 + i * Math.PI;
        starPath(ctx, 18 * Math.cos(a), 18 * Math.sin(a), 1.9);
      }
      ctx.fill();
    } else {
      phrase(ctx, -5.6 + Math.sin(time * .85) * 3, 19, 1, p);
    }
    ctx.restore();
  };

  ART.WEAPON_FX_VERSION = "929-wfx-1";
})(typeof window !== "undefined" ? window : globalThis);
