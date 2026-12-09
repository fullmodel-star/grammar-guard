// 區域套件：水晶洞窟（第二大陸，主題鍵 crystal）— 2026-12-08。介面同 art/CONTRACT.md「第二刀」的 ART.REGION_KITS，
// 但先掛在 ART.REGION_KITS_BY_THEME.crystal（整合時再接到區域編號，見 _research/c2_maps 回報的整合清單）。
// 地貌故事：地底洞穴。上方是木架礦坑口（左右另有礦車隧道），路面是淡紫灰石板；路以外是深紫岩床，遠離路的地方隆起成岩壁，
// 岩壁上長著發光的藍紫水晶簇、鋪著礦車軌道；低處有發光的地下水池；越靠近城堡越有燈火。全部自繪向量，不用外部圖檔。
// 色調跟第一大陸一樣是星夜奇幻（墨藍描邊、暗角、暖色燈火）。配色：ART.REGION_THEME_EXTRA.crystal（沒併進 REGION_THEME 時本套件在 preRoad 自己蓋上去）。
(function () {
  "use strict";
  const ART = window.ART = window.ART || {};
  ART.REGION_KITS_BY_THEME = ART.REGION_KITS_BY_THEME || {};
  ART.REGION_THEME_EXTRA = ART.REGION_THEME_EXTRA || {};
  const PI2 = Math.PI * 2, HY = Math.hypot;

  const EXTRA = ART.REGION_THEME_EXTRA.crystal = {
    grass: ["#3b3560", "#231f3c"], patchL: "rgba(150,140,230,.14)", patchD: "rgba(4,4,16,.32)", tuft: "#5c5690", tuft2: "#48427a",
    verge: "#5a5488", verge2: "#47417a", roadFill: "#c0b6c6", roadEdge: "#211a2c", roadCenter: "rgba(240,234,250,.30)",
    pebble: "#9c90a8", pebble2: "#d2c8da", pebbleOl: "rgba(30,20,44,.55)",
    water: "#4ad8f0", waterDeep: "#1a4c8c", waterLight: "rgba(220,255,255,.9)",
    trunk: "#3a2e3a", leaf: [["#5c5690", "#36305e"]], pine: [["#5c5690", "#36305e"]], pineRatio: 0, berry: "#9ae8ff", fruit: null,
    rock: ["#8a84b6", "#57507e", "#2e2a4a"], moss: "#4a6e8c",
    flowers: ["#9ae8ff", "#d0b0ff"], flowerGlow: "rgba(150,220,255,A)", mushCap: "#6aa8e8", mushGlow: "rgba(120,200,255,A)",
    cliff: ["#4a4474", "#24203e"], cliffRim: "#8a84c0", caveMouth: ["#000000", "#140f24"], mist: "rgba(150,170,255,.18)",
    thorn: "#3c3460", darkTrunk: "#221c30", darkLeaf: ["#28224a", "#1c1838"],
    wildTint: "rgba(30,10,60,.40)", homeTint: "rgba(255,200,130,.14)", nightLight: "rgba(150,170,255,.10)", vignette: "rgba(4,3,14,.6)",
    enemyGlow: "rgba(200,120,255,A)",
    particle: "crystal", decor: "crystal", cave: [], pond: "pond"
  };
  const K = {
    floor: ["#3a345e", "#2a2548", "#1d1a34"], crack: "rgba(8,6,20,.5)", slab: "rgba(160,150,220,.07)",
    wallTop: ["#5a5288", "#3e386a"], wallFace: ["#3a3462", "#26223f", "#161328"], wallRim: "rgba(190,180,255,.32)",
    xtal: [["#bff4ff", "#5ac8f4", "#2a6ab8"], ["#e6d0ff", "#a070f0", "#5a34b0"]], xGlow: ["rgba(110,210,255,A)", "rgba(180,120,255,A)"],
    pool: ["#7ef0ff", "#28b4e0", "#123c7a"], poolGlow: "rgba(70,220,255,A)", poolRim: "#2c2650",
    rail: "#b4b8cc", railD: "#5a5e78", sleeper: ["#8a6440", "#5e4230"], cart: ["#7a5a3c", "#5a4028"], cartRim: "#a8acc0", ore: ["#9ae8ff", "#c8a0ff"],
    beam: ["#9a7048", "#6e4c30", "#4a3220"], lampCore: "#fff0b8", lampGlow: "rgba(255,200,120,A)",
    mite: ["#6c6698", "#433e6c", "#2a2648"]
  };
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const glowCache = {};
  function glowSprite(col) {
    if (glowCache[col]) return glowCache[col];
    if (typeof document === "undefined") return null;
    const k = document.createElement("canvas"); k.width = k.height = 48; const g = k.getContext("2d");
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, col.replace("A", 1)); gr.addColorStop(0.35, col.replace("A", 0.45)); gr.addColorStop(1, col.replace("A", 0));
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return (glowCache[col] = k);
  }
  const mk = (w, h) => { const k = document.createElement("canvas"); k.width = w; k.height = h; return k; };
  function tint(mask, fill) {
    const W = mask.width, Hh = mask.height, k = W / 300, o = mk(W, Hh), g = o.getContext("2d");
    g.drawImage(mask, 0, 0); g.globalCompositeOperation = "source-in"; g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = typeof fill === "function" ? fill(g) : fill; g.fillRect(-10, -10, 320, 420); return o;
  }
  function blob(cx, cy, rx, ry, R, amp, n) {
    n = n || 18; const p1 = R() * PI2, p2 = R() * PI2, pts = [];
    for (let i = 0; i < n; i++) { const th = i / n * PI2, k = 1 + amp * Math.sin(3 * th + p1) + amp * 0.5 * Math.sin(5 * th + p2); pts.push([cx + Math.cos(th) * rx * k, cy + Math.sin(th) * ry * k]); }
    return pts;
  }
  function smooth(c, pts) {
    const n = pts.length; c.beginPath(); c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    c.closePath();
  }

  let S = null;

  // ═════ 規劃：水池、岩壁遮罩
  function plan(H, W, Hh) {
    const P = H.P, R = mul(5507 + (H.m.id || "").length * 11), L = P.castle;
    const slotD = (x, y) => { let d = 1e9; for (const [sx, sy] of P.slots) d = Math.min(d, HY(sx - x, (sy - y) * 1.3)); return d; };
    const castleTop = L.type === "bottom" ? L.bbox.y0 : 400;
    const topEntries = P.entries.filter(e => e.y <= 1);
    const nearTop = (x, y, r) => topEntries.some(e => HY(e.x - x, e.y - y) < r);
    // 1) 地下水池：最空的地方
    const pools = [];
    for (const [rx, ry] of [[26, 13], [22, 11], [18, 9], [15, 8], [13, 7]]) {
      if (pools.length >= 3) break;
      const cand = [];
      for (let x = 16; x <= 284; x += 5) for (let y = 30; y <= castleTop - 14; y += 5) {
        let ok = true;
        for (let i = 0; i < 14 && ok; i++) { const a = i * PI2 / 14, px = x + Math.cos(a) * (rx + 3), py = y + Math.sin(a) * (ry + 3); if (P.distRoad(px, py) < 19 || slotD(px, py) < 19 || P.inZone(px, py, 4) || nearTop(px, py, 30)) ok = false; }
        if (!ok || pools.some(o => HY((o.x - x) / (o.rx + rx + 18), (o.y - y) / (o.ry + ry + 18)) < 1)) continue;
        cand.push({ x, y, s: P.distRoad(x, y) + R() * 6 - Math.abs(x - 150) * 0.05 });
      }
      cand.sort((a, b) => b.s - a.s);
      for (const cd of cand) { if (pools.length >= 3) break; if (pools.some(o => HY((o.x - cd.x) / (o.rx + rx + 18), (o.y - cd.y) / (o.ry + ry + 18)) < 1)) continue; pools.push({ x: cd.x, y: cd.y, rx, ry, pts: blob(cd.x, cd.y, rx, ry, R, 0.1) }); }
    }
    const poolD = (x, y) => { let d = 1e9; for (const o of pools) d = Math.min(d, Math.max(0, HY((x - o.x) / o.rx, (y - o.y) / o.ry) - 1) * o.ry); return d; };
    // 2) 岩壁：遠離路、塔位、水池的地方隆起
    const k = W / 300, mask = mk(W, Hh), g = mask.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = "#fff";
    const wallAt = [];
    for (let x = -4; x <= 304; x += 4) for (let y = -4; y <= 404; y += 4) {
      const n = Math.sin(x * 0.11 + y * 0.05) * 4 + Math.sin(y * 0.13 - x * 0.07) * 4;
      if (P.distRoad(x, y) < 46 + n || slotD(x, y) < 31 || poolD(x, y) < 8 || nearTop(x, y, 36)) continue;
      if (y > castleTop - 6 && x > 40 && x < 260) continue;
      g.beginPath(); g.arc(x, y, 4.6, 0, PI2); g.fill(); wallAt.push([x, y]);
    }
    const id = g.getImageData(0, 0, W, Hh).data;
    const wall = (x, y) => { const px = Math.round(x * k), py = Math.round(y * k); if (px < 0 || py < 0 || px >= W || py >= Hh) return true; return id[(py * W + px) * 4 + 3] > 120; };
    return { R, pools, poolD, slotD, mask, wall, wallAt, castleTop, nearTop };
  }

  // ═════ 洞底（岩床、裂紋、石板）
  function drawFloor(H) {
    const c = H.c, f = H.f, R = S.R, P = H.P;
    c.fillStyle = f.lg(0, 0, 0, 400, K.floor); c.fillRect(0, 0, 300, 400);
    for (let i = 0; i < 30; i++) { const x = R() * 300, y = R() * 400, r = 16 + R() * 30; f.circ(x, y, r); c.fillStyle = f.rg(x, y, 0, r, [i % 2 ? H.T.patchL : H.T.patchD, "rgba(0,0,0,0)"]); c.fill(); }
    // 不規則石板（淡）
    for (let i = 0; i < 70; i++) {
      const x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 16) continue;
      const pts = blob(x, y, 5 + R() * 6, 3.5 + R() * 4, R, 0.15, 7);
      f.poly(pts); c.fillStyle = K.slab; c.fill(); c.strokeStyle = K.crack; c.lineWidth = 0.5; c.stroke();
    }
    // 裂紋
    c.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      let x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 18) continue;
      c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 12; y += (R() - 0.5) * 12; c.lineTo(x, y); }
      c.strokeStyle = K.crack; c.lineWidth = 0.8; c.stroke();
    }
    // 碎石
    for (let i = 0; i < 160; i++) { const x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 16) continue; f.ell(x, y, 0.8 + R() * 1.2, 0.5 + R() * 0.7); f.paint(R() < 0.5 ? H.T.tuft : H.T.tuft2, null); }
    // 入口一帶偏紫暗、城堡一帶偏暖
    for (const e of P.entries) { f.circ(e.x, e.y, 110); c.fillStyle = f.rg(e.x, e.y, 0, 110, [H.T.wildTint, H.T.wildTint.replace(/[\d.]+\)$/, "0)")]); c.fill(); }
    { const [ex, ey] = P.end; f.circ(ex, ey, 140); c.fillStyle = f.rg(ex, ey, 0, 140, [H.T.homeTint, H.T.homeTint.replace(/[\d.]+\)$/, "0)")]); c.fill(); }
  }

  // ═════ 地下水池
  function drawPool(H, o) {
    const c = H.c, f = H.f, T = H.T, R = S.R;
    f.glow(o.x, o.y, o.rx * 1.7, K.poolGlow, 0.32);
    c.save(); c.translate(o.x, o.y); c.scale(1.12, 1.2); c.translate(-o.x, -o.y); smooth(c, o.pts); c.restore(); f.paint(K.poolRim, T.ol, T.olw);
    smooth(c, o.pts); f.paint(f.rg(o.x - o.rx * 0.3, o.y - o.ry * 0.4, 1, o.rx * 1.2, K.pool), null);
    c.strokeStyle = "rgba(220,255,255,.7)"; c.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) { const yy = o.y - o.ry * 0.35 + i * o.ry * 0.35, xx = o.x - o.rx * 0.4 + R() * o.rx * 0.3; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 4 + R() * 5, yy); c.stroke(); }
    // 池邊小水晶與石頭
    for (let i = 0; i < 3; i++) { const a = R() * PI2, x = o.x + Math.cos(a) * (o.rx + 4), y = o.y + Math.sin(a) * (o.ry + 3) + 2; if (H.P.distRoad(x, y) < 16 || S.slotD(x, y) < 17) continue; if (i === 0) crystal(H, x, y, 0.55, R); else f.rock(x, y, 0.45, R); }
    S.shine.push([o.x - o.rx * 0.2, o.y - o.ry * 0.2, o.rx]);
  }

  // ═════ 岩壁（隆起的岩床：側面＋頂面＋描邊）
  function drawWalls(H, W, Hh) {
    const c = H.c, f = H.f, T = H.T, R = S.R, m = S.mask, H0 = 9;
    const olT = tint(m, T.ol), face = tint(m, g => { const q = g.createLinearGradient(0, 0, 0, 400); K.wallFace.forEach((col, i) => q.addColorStop(i / 2, col)); return q; });
    // 側面往下長（頂面往上抬 H0）：先畫外框
    for (const [dx, dy] of [[0, 1.4], [-1.3, 0], [1.3, 0], [-1.3, -H0], [1.3, -H0], [0, -H0 - 1.4]]) c.drawImage(olT, dx, dy, 300, 400);
    for (let dy = 0; dy >= -H0 + 1; dy -= 1.5) c.drawImage(face, 0, dy, 300, 400);
    // 頂面（漸層＋紋理，用遮罩剪齊）
    const k = W / 300, top = mk(W, Hh), g = top.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0);
    let gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, K.wallTop[0]); gr.addColorStop(1, K.wallTop[1]); g.fillStyle = gr; g.fillRect(0, 0, 300, 400);
    for (let i = 0; i < 40; i++) { const x = R() * 300, y = R() * 400, r = 8 + R() * 18, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? "rgba(170,160,240,.18)" : "rgba(10,6,30,.28)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, PI2); g.fill(); }
    g.strokeStyle = "rgba(14,10,34,.45)"; g.lineWidth = 0.6;
    for (let i = 0; i < 60; i++) { let x = R() * 300, y = R() * 400; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (R() - 0.5) * 10; y += (R() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(m, 0, 0);
    c.drawImage(top, 0, -H0, 300, 400);
    // 頂面亮緣
    const rim = tint(m, K.wallRim), edge = mk(W, Hh), eg = edge.getContext("2d"); eg.drawImage(rim, 0, 0); eg.globalCompositeOperation = "destination-out"; eg.drawImage(m, 0, 1.6 * k);
    c.drawImage(edge, 0, -H0, 300, 400);
    S.H0 = H0;
  }
  const onWall = (x, y, pad) => S.wall(x, y + S.H0) && S.wall(x - pad, y + S.H0) && S.wall(x + pad, y + S.H0) && S.wall(x, y + S.H0 - pad) && S.wall(x, y + S.H0 + pad);

  // ═════ 水晶簇
  function crystal(H, x, y, s, R, hue) {
    const c = H.c, f = H.f, T = H.T, h = hue == null ? (R() < 0.55 ? 0 : 1) : hue, col = K.xtal[h];
    f.glow(x, y - 8 * s, 16 * s, K.xGlow[h], 0.55);
    f.shadow(x + 1.5 * s, y + 0.5, 9 * s, 2.6 * s);
    const n = 3 + Math.floor(R() * 3);
    const shards = [];
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1) - 0.5; shards.push({ x: x + t * 12 * s + (R() - 0.5) * 2 * s, a: t * 0.9 + (R() - 0.5) * 0.2, h: (i === Math.floor(n / 2) ? 20 : 9 + R() * 8) * s, w: (2.6 + R() * 1.4) * s }); }
    shards.sort((p, q) => q.h - p.h);
    for (const sd of [...shards.slice(1), shards[0]]) {
      c.save(); c.translate(sd.x, y); c.rotate(sd.a);
      const w = sd.w, hh = sd.h;
      f.poly([[-w, 0], [-w, -hh * 0.72], [0, -hh], [w, -hh * 0.72], [w, 0]]); f.paint(col[1], T.ol, T.olw * 0.8);
      f.poly([[-w, 0], [-w, -hh * 0.72], [0, -hh], [0, 0]]); f.paint(col[0], null);
      f.poly([[w * 0.2, 0], [w * 0.2, -hh * 0.8], [w, -hh * 0.72], [w, 0]]); f.paint(col[2], null);
      f.poly([[-w, 0], [-w, -hh * 0.72], [0, -hh], [w, -hh * 0.72], [w, 0]]); f.paint(null, T.ol, T.olw * 0.8);
      c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-w * 0.55, -hh * 0.15); c.lineTo(-w * 0.55, -hh * 0.65); c.stroke();
      c.restore();
    }
    S.glints.push([x + shards[0].x - x, y - shards[0].h * 0.85, h]);
  }
  function stalagmite(H, x, y, s, R) {
    const f = H.f, T = H.T;
    f.shadow(x + 1.5, y + 0.5, 5 * s, 2 * s);
    const hh = (9 + R() * 6) * s;
    f.poly([[x - 4 * s, y], [x - 1.2 * s, y - hh], [x + 0.6 * s, y - hh * 0.96], [x + 4 * s, y]]); f.paint(f.lg(x - 4 * s, 0, x + 4 * s, 0, K.mite), T.ol, T.olw * 0.8);
    f.ell(x - 1.4 * s, y - hh * 0.4, 0.7 * s, hh * 0.25); f.paint("rgba(200,190,255,.35)", null);
  }
  // ═════ 礦車軌道（岩壁頂上沿等高線鋪）＋礦車
  function planRails(H) {
    const R = S.R, out = [];
    for (let k = 0; k < 400 && out.length < 3; k++) {
      const x0 = 8 + R() * 284, y0 = 10 + R() * 360, ang = [0, Math.PI / 2, 0.5, -0.5, Math.PI / 2 + 0.4][Math.floor(R() * 5)];
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let len = 0; for (let d = 0; d < 130; d += 3) { const x = x0 + dx * d, y = y0 + dy * d; if (x < -6 || x > 306 || y < -6 || y > 404 || !onWall(x, y, 7)) break; len = d; }
      if (len < 48) continue;
      if (out.some(o => HY(o.x0 + o.dx * o.len / 2 - (x0 + dx * len / 2), o.y0 + o.dy * o.len / 2 - (y0 + dy * len / 2)) < 60)) continue;
      out.push({ x0, y0, dx, dy, len });
    }
    return out;
  }
  function drawRail(H, o) {
    const c = H.c, f = H.f, T = H.T, ang = Math.atan2(o.dy, o.dx);
    c.save(); c.translate(o.x0, o.y0); c.rotate(ang);
    for (let d = 2; d < o.len; d += 4.5) { f.rr(d - 1.1, -4.6, 2.2, 9.2, 0.6); f.paint(K.sleeper[Math.round(d) % 2], T.ol, 0.45); }
    for (const yy of [-2.8, 2.8]) { c.beginPath(); c.moveTo(0, yy); c.lineTo(o.len, yy); c.strokeStyle = T.ol; c.lineWidth = 1.8; c.stroke(); c.strokeStyle = K.rail; c.lineWidth = 0.9; c.stroke(); }
    c.restore();
    if (o.len > 60) {   // 礦車停在軌道上
      const t = 0.35 + S.R() * 0.3, x = o.x0 + o.dx * o.len * t, y = o.y0 + o.dy * o.len * t;
      cart(H, x, y, ang);
    }
  }
  function cart(H, x, y, ang) {
    const c = H.c, f = H.f, T = H.T;
    f.shadow(x + 1.5, y + 2, 8, 3);
    c.save(); c.translate(x, y);
    const flat = Math.abs(Math.cos(ang)) > 0.6;
    const w = flat ? 8 : 6;
    for (const sx of [-w + 2, w - 2]) { f.circ(sx, 3.4, 1.8); f.paint("#2a2838", T.ol, 0.5); }
    f.poly([[-w - 1, -6], [w + 1, -6], [w - 1, 3], [-w + 1, 3]]); f.paint(f.lg(0, -6, 0, 3, [K.cart[0], K.cart[1]]), T.ol, T.olw * 0.8);
    f.rr(-w - 1.4, -7.2, (w + 1.4) * 2, 2, 0.6); f.paint(K.cartRim, T.ol, 0.5);
    for (let i = 0; i < 4; i++) { const ox = -w + 2 + i * (w - 1) * 0.66; f.poly([[ox - 1.6, -7], [ox, -10 - (i % 2) * 1.5], [ox + 1.6, -7]]); f.paint(K.ore[i % 2], T.ol, 0.4); }
    f.glow(0, -8, 9, K.xGlow[0], 0.35);
    c.restore();
  }

  // ═════ 出怪口：上方＝木架礦坑口；左右＝岩壁上的礦車隧道
  function mineShaft(H, e) {
    const c = H.c, f = H.f, T = H.T, x = e.x;
    // 黑洞
    f.poly([[x - 20, -2], [x - 18, 14], [x + 18, 14], [x + 20, -2]]); f.paint(f.lg(0, -2, 0, 16, ["#000000", "#130e22"]), T.ol, T.olw);
    f.glow(x, 8, 20, H.T.enemyGlow, 0.35);
    eyes(H, x - 6, 6); eyes(H, x + 7, 4);
    // 木架
    for (const sg of [-1, 1]) { f.rr(x + sg * 20 - 3, -4, 6, 22, 1); f.paint(f.lg(x + sg * 20 - 3, 0, x + sg * 20 + 3, 0, K.beam), T.ol, T.olw); f.circ(x + sg * 20, 10, 0.9); f.paint("#c8b080", null); }
    f.rr(x - 26, 0, 52, 6.5, 1.2); f.paint(f.lg(0, 0, 0, 6.5, [K.beam[0], K.beam[2]]), T.ol, T.olw);
    for (const bx of [x - 18, x + 18]) { f.circ(bx, 3.2, 0.9); f.paint("#c8b080", null); }
    // 吊燈
    c.strokeStyle = T.ol; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x + 12, 6.5); c.lineTo(x + 12, 10); c.stroke();
    f.glow(x + 12, 12, 10, K.lampGlow, 0.6); f.rr(x + 10.4, 10, 3.2, 4, 0.8); f.paint(K.lampCore, T.ol, 0.5);
    S.lamps.push([x + 12, 12]);
  }
  function sideTunnel(H, e) {
    const c = H.c, f = H.f, T = H.T;
    c.save(); if (e.side === "R") { c.translate(300, 0); c.scale(-1, 1); }
    const y = e.y;
    // 岩體
    f.poly([[-6, y - 36], [30, y - 34], [36, y - 22], [30, y - 15], [32, y + 15], [36, y + 24], [26, y + 36], [-6, y + 38]]); f.paint(f.lg(0, y - 36, 0, y + 38, [K.wallTop[0], K.wallFace[2]]), T.ol, T.olw);
    for (const [rx, ry, s] of [[24, y - 26, 1.1], [10, y - 30, 0.9], [22, y + 30, 1]]) f.rock(rx, ry, s, S.R);
    // 隧道口（木框）
    f.poly([[-2, y - 15], [22, y - 15], [22, y + 15], [-2, y + 15]]); f.paint(f.lg(0, 0, 22, 0, ["#000000", "#150f26"]), T.ol, T.olw);
    f.glow(8, y, 18, H.T.enemyGlow, 0.35);
    eyes(H, 7, y - 4); eyes(H, 12, y + 6);
    f.rr(20, y - 18, 5, 36, 1); f.paint(f.lg(20, 0, 25, 0, K.beam), T.ol, T.olw);
    f.rr(-4, y - 20, 29, 5, 1); f.paint(f.lg(0, y - 20, 0, y - 15, [K.beam[0], K.beam[2]]), T.ol, T.olw);
    const ng = S.glints.length; crystal(H, 28, y - 20, 0.5, S.R, 1); S.glints.length = ng;   // 鏡像座標不登記閃光
    c.restore();
  }
  function eyes(H, x, y) { const f = H.f, T = H.T; f.glow(x, y, 4, T.eyeGlow, 0.7); f.circ(x - 1.1, y, 0.75); f.paint(T.enemyEye, null); f.circ(x + 1.1, y, 0.75); f.paint(T.enemyEye, null); }
  function lampPost(H, x, y) {   // 礦工燈柱（靠近城堡）
    const f = H.f, T = H.T;
    f.shadow(x + 1, y + 0.5, 4, 1.6);
    f.rr(x - 1, y - 12, 2, 12, 0.6); f.paint(K.beam[1], T.ol, 0.55);
    f.rr(x - 1, y - 12, 6, 1.6, 0.4); f.paint(K.beam[1], T.ol, 0.45);
    f.glow(x + 4, y - 7.5, 9, K.lampGlow, 0.55); f.rr(x + 2.6, y - 10, 2.8, 4, 0.8); f.paint(K.lampCore, T.ol, 0.5);
    S.lamps.push([x + 4, y - 8]);
  }

  // ═════ 裝飾配置
  function decorCrystal(H) {
    const P = H.P, f = H.f, R = mul(3307), items = [], placed = [];
    const zoneOk = (x, y) => !P.inZone(x, y, 2) && !S.nearTop(x, y, 34) && y < S.castleTop - 2 && S.poolD(x, y) > 6;
    // 岩壁上：大水晶簇
    for (const [wx, wy0] of S.wallAt) {
      const wy = wy0 - S.H0;
      if (R() > 0.07 || !onWall(wx, wy, 6) || placed.some(p => HY(p[0] - wx, p[1] - wy) < 22) || P.distRoad(wx, wy) < 20 || S.slotD(wx, wy) < 22 || S.slotD(wx, wy - 14) < 24 || P.distRoad(wx, wy - 18) < 16) continue;   // 水晶往上長，上方也不能有塔位與路
      placed.push([wx, wy]); const s = 0.7 + R() * 0.55;
      items.push({ y: wy, fn: () => crystal(H, wx, wy, s, R) });
    }
    // 洞底：小水晶、石筍、碎石、燈柱
    for (let gx = 5; gx < 300; gx += 10.5) for (let gy = 5; gy < 400; gy += 10.5) {
      const x = gx + (R() - 0.5) * 7, y = gy + (R() - 0.5) * 7, d = P.distRoad(x, y), k = R();
      if (d < 18 || S.wall(x, y) || S.wall(x, y + 8) || !zoneOk(x, y) || S.slotD(x, y) < 19) continue;
      if (placed.some(p => HY(p[0] - x, p[1] - y) < 12)) continue;
      const home = HY(x - P.end[0], y - P.end[1]) < 140;
      if (k < 0.07 && S.slotD(x, y - 10) > 21 && P.distRoad(x, y - 10) > 16) { placed.push([x, y]); items.push({ y, fn: () => crystal(H, x, y, 0.42 + R() * 0.2, R) }); }
      else if (k < 0.16 && d > 22 && S.slotD(x, y - 10) > 19) { placed.push([x, y]); items.push({ y, fn: () => stalagmite(H, x, y, 0.8 + R() * 0.4, R) }); }
      else if (k < 0.22) items.push({ y, fn: () => f.rock(x, y, 0.45 + R() * 0.35, R) });
      else if (k < (home ? 0.27 : 0.235) && d < 30) { placed.push([x, y]); items.push({ y, fn: () => lampPost(H, x, y) }); }
    }
    items.sort((a, b) => a.y - b.y).forEach(it => it.fn());
  }

  ART.REGION_KITS_BY_THEME.crystal = {
    replaceDecor: true,
    preRoad(H) {
      Object.assign(H.T, EXTRA);
      const c = H.c, W = c.canvas.width, Hh = c.canvas.height;
      S = plan(H, W, Hh); S.lamps = []; S.glints = []; S.shine = []; S.drawn = new Set();
      drawFloor(H);
      for (const o of S.pools) drawPool(H, o);
      drawWalls(H, W, Hh);
      S.rails = planRails(H);
      for (const o of S.rails) drawRail(H, o);
      // 洞頂透下的微光
      c.fillStyle = H.f.rg(150, 0, 10, 300, [H.T.nightLight, H.T.nightLight.replace(/[\d.]+\)$/, "0)")]); c.fillRect(0, 0, 300, 400);
      const RA = mul(91); S.dust = []; for (let i = 0; i < 18; i++) S.dust.push([RA() * 300, RA() * 380, RA() * PI2, 0.5 + RA()]);
    },
    entrance(H, e) {
      const key = Math.round(e.x) + "," + Math.round(e.y);
      if (!S.drawn.has(key)) { S.drawn.add(key); if (e.y <= 1) mineShaft(H, e); else sideTunnel(H, e); }
      return true;
    },
    decor(H) {
      decorCrystal(H);
      const names = ["幽光礦坑", "西礦車道", "東礦車道"], seen = new Set();
      for (const e of H.P.entries) {
        const key = Math.round(e.x) + "," + Math.round(e.y); if (seen.has(key)) continue; seen.add(key);
        const t = e.y <= 1 ? names[0] : e.side === "L" ? names[1] : names[2];
        let x = e.y <= 1 ? e.x + (e.x <= 150 ? 50 : -50) : e.side === "L" ? 40 : 260, y = e.y <= 1 ? 12 : e.y + 48;
        const clear = (x, y) => y >= 8 && y <= 392 && x >= 18 && x <= 282 && [-16, 0, 16].every(dx => H.P.distRoad(x + dx, y) >= 13 && !H.P.slotNear(x + dx, y, 16));   // 字寬約 32，左右都要避開路與塔位
        if (!clear(x, y)) { x = e.y <= 1 ? e.x + (e.x <= 150 ? -50 : 50) : x; y = e.y <= 1 ? 12 : e.y - 46; if (!clear(x, y)) continue; }
        H.f.label(x, y, t, 6.4 * (ART.textK || 1));
      }
    },
    ambient(ctx, t, H) {
      if (!S) return;
      ctx.globalCompositeOperation = "lighter";
      // 水晶閃光（輪流亮，≤ 14 點）
      const n = Math.min(14, S.glints.length);
      ctx.strokeStyle = "#ffffff"; ctx.lineCap = "round";
      for (let i = 0; i < n; i++) {
        const s = Math.sin(t * 1.1 + i * 2.39); if (s < 0.75) continue;
        const [x, y] = S.glints[i], k = (s - 0.75) / 0.25, r = 1.2 + k * 2.6;
        ctx.globalAlpha = 0.35 + k * 0.6; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
      }
      // 水池微光脈動
      const pg = glowSprite(K.poolGlow);
      if (pg) S.shine.forEach(([x, y, r], i) => { ctx.globalAlpha = 0.12 + 0.08 * Math.sin(t * 1.4 + i); ctx.drawImage(pg, x - r, y - r * 0.6, r * 2, r * 1.2); });
      // 燈火閃爍
      const lg = glowSprite(K.lampGlow);
      if (lg) S.lamps.slice(0, 10).forEach(([x, y], i) => { ctx.globalAlpha = 0.22 + 0.12 * Math.sin(t * 6 + i * 1.9); ctx.drawImage(lg, x - 8, y - 8, 16, 16); });
      // 飄浮的發光塵（往上慢慢飄）
      const dg = glowSprite(K.xGlow[0]);
      if (dg) for (const [x0, y0, p, s] of S.dust) { const y = ((y0 - t * 6 * s) % 400 + 400) % 400, x = x0 + Math.sin(t * 0.7 + p) * 5; ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + p); ctx.drawImage(dg, x - 3, y - 3, 6, 6); }
      ctx.globalAlpha = 1;
    }
  };
})();
