// 區域套件：暗影王城（第二大陸第 5 區，key＝shadow，第 42–44 關）。介面同 art/CONTRACT.md「第二刀」的 REGION_KITS（preRoad／postRoad／entrance／decor／castle／ambient）。
// 掛法：ART.REGION_KITS_BY_THEME.shadow（依地圖 theme 取套件；整合時 art-map.js 的 buildGround 要改成「先查 BY_THEME[m.theme]，再查 REGION_KITS[region]」）
//       ART.REGION_THEME_EXTRA.shadow（色盤；整合時 mkTheme 要能疊上這組，pond 設 none＝不要通用池塘）。
// 地景：夜晚苔綠地面＋破敗王城中庭石板、淡紫石板路（路緣石＋石階縫）、哥德式尖拱斷牆、斷柱、紫色鬼火燈籠、紫紅樹、夜霧；
//       出怪口＝北方大尖拱門（畫面頂端）／左右斷拱廊；城堡＝紫灰王城門＋鬼火火把（位置沿用 castleLayout 的 L，血量牌／裂痕／旗子由 castleOverlay 畫）。
// 可讀性：怪是墨紫色＋黃眼 → 地面維持偏綠灰、路面淡紫灰，霧只在路外、半透明，不蓋路。全部自繪向量，不用外部圖檔。
(function () {
  "use strict";
  const ART = window.ART = window.ART || {};
  ART.REGION_KITS_BY_THEME = ART.REGION_KITS_BY_THEME || {};
  ART.REGION_THEME_EXTRA = ART.REGION_THEME_EXTRA || {};
  const PI2 = Math.PI * 2, HY = Math.hypot;

  // ═════ 色盤（疊在 art-map.js 的 BASE 主題上；路、塔位、城堡、火把、粒子都從這裡取色）
  ART.REGION_THEME_EXTRA.shadow = {
    grass: ["#4a5a50", "#2c3638"], patchL: "rgba(140,170,120,.16)", patchD: "rgba(10,6,24,.32)", tuft: "#5f7a5c", tuft2: "#48604c",
    verge: "#55744f", verge2: "#41603f",
    roadShadow: "rgba(6,2,16,.5)", roadEdge: "#2a2236", roadFill: "#b3a9c4", roadCenter: "rgba(236,228,255,.28)", pebble: "#968baa", pebble2: "#c6bcd6", pebbleOl: "rgba(30,20,48,.55)",
    water: "#5a4c86", waterDeep: "#241c44", waterLight: "rgba(220,205,255,.55)",
    trunk: "#3a2630", leaf: [["#b4406a", "#6e1e44"], ["#c2507a", "#7a2450"]], pine: [["#6a5a86", "#34284e"]], pineRatio: 0, berry: "#e0a8ff", fruit: null,
    rock: ["#a49cba", "#716a8a", "#423c58"], moss: "#5e8a4a", flowers: ["#d8b4ff", "#a8c8ff"], flowerGlow: "rgba(200,150,255,A)",
    mushCap: "#8a5ac0", mushGlow: "rgba(190,130,255,A)",
    caveMouth: ["#05030c", "#1a1430"], mist: "rgba(170,150,230,.2)", mistDeep: "rgba(40,20,80,.6)", thorn: "#4a3060", darkTrunk: "#2a2030", darkLeaf: ["#2e2440", "#1e1830"],
    wall: ["#a8a0bc", "#787090", "#4a4462"], wallTopC: "#c6bed8", stoneLine: "rgba(16,10,30,.5)", crack: "#120c1e",
    gateDark: "#07040f", portcullis: "#b48cff", crest: "#3a2a6e", roofC: ["#5a4c86", "#3a2e62", "#211a3c"], roofLine: "rgba(0,0,0,.4)",
    castleFlag: "#b48cff", castleBanner: "#3a2a6e", windowGlow: "rgba(200,140,255,A)", torch: "rgba(180,110,255,A)", torchCore: "#f2e2ff",
    firefly: "rgba(200,160,255,A)", wildTint: "rgba(30,12,60,.5)", homeTint: "rgba(200,160,255,.1)",
    nightLight: "rgba(190,180,255,.16)", vignette: "rgba(6,4,20,.6)", enemyGlow: "rgba(230,120,255,A)",
    particle: "none", decor: "shadow", cave: [], pond: "none", end: [150, 392], name: "暗影王城"
  };

  // ═════ 套件專用色
  const C = {
    ground: ["#4d5d54", "#3d4a48", "#2e3639"],
    pave: ["#8a839e", "#6c6682", "#4c4762"], paveTop: "#a49cb8", paveLine: "rgba(18,12,32,.55)",
    ruin: ["#a49cbb", "#77708f", "#4b4563"], ruinTop: "#bdb5d1", ruinDark: "#2a2438", window: ["#3e3266", "#1a1430"],
    ivy: ["#6c9a52", "#45703e"], moon: "#efe8ff",
    fire: ["#fbf2ff", "#d8a8ff", "#9a5cf0", "#5a2aa8"], fireGlow: "rgba(176,108,255,A)",
    tree: [["#b4406a", "#6e1e44"], ["#a83a74", "#62183e"], ["#c2507a", "#7a2450"]], trunk: "#3a2630",
    fog: "rgba(176,160,232,A)", sky: ["#0b0a26", "#231c52"]
  };
  const F = H => H.f;

  // 這張圖的占用（裝飾互相避開、燈籠位置給 ambient 用）
  function free(H, x, y, o) {
    o = o || {};
    const P = H.P, S = H.sh;
    if (x < -4 || x > 304 || y < -4 || y > 404) return false;
    if (P.distRoad(x, y) < (o.road == null ? 18 : o.road)) return false;
    if (P.slotNear(x, y, o.slot == null ? 19 : o.slot)) return false;
    if (P.inZone(x, y, o.zone == null ? 2 : o.zone)) return false;
    if (S && S.occ.some(q => HY(q[0] - x, q[1] - y) < q[2] + (o.occ || 0))) return false;
    return true;
  }
  // 一個矩形足跡（x 置中、底在 y、往上 h）全部空著
  function freeRect(H, x, y, w, h, o) {
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 3; j++) if (!free(H, x - w / 2 + w * i / 4, y - h * j / 3, o)) return false;
    return true;
  }
  function mk(w, h) { if (typeof document === "undefined") return null; const k = document.createElement("canvas"); k.width = Math.max(1, w); k.height = Math.max(1, h); return k; }
  function softSprite(col, size) { const k = mk(size, size); if (!k) return null; const g = k.getContext("2d"), r = size / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, col.replace("A", 1)); gr.addColorStop(0.45, col.replace("A", 0.42)); gr.addColorStop(1, col.replace("A", 0)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return k; }

  // ═════ 地面：夜苔＋破敗中庭石板（重畫整張，蓋掉通用草地與池塘）
  function drawGround(H) {
    const c = H.c, f = F(H), P = H.P, R = H.R;
    c.fillStyle = f.lg(0, 0, 0, 400, C.ground); c.fillRect(0, 0, 300, 400);
    for (let i = 0; i < 28; i++) { const x = R() * 300, y = R() * 400, r = 16 + R() * 34; f.circ(x, y, r); c.fillStyle = f.rg(x, y, 0, r, i % 3 ? ["rgba(120,150,100,.16)", "rgba(0,0,0,0)"] : ["rgba(40,20,70,.3)", "rgba(0,0,0,0)"]); c.fill(); }
    // 出怪口一帶偏紫暗、王城門一帶微亮
    for (const e of P.entries) { f.circ(e.x, e.y, 120); c.fillStyle = f.rg(e.x, e.y, 0, 120, ["rgba(36,14,70,.5)", "rgba(36,14,70,0)"]); c.fill(); }
    { const [ex, ey] = P.end; f.circ(ex, ey, 120); c.fillStyle = f.rg(ex, ey, 0, 120, ["rgba(210,180,255,.12)", "rgba(210,180,255,0)"]); c.fill(); }
    // 破敗中庭石板：幾塊離路有點距離的鋪面，缺角、裂縫、苔縫
    const pads = [];
    for (let k = 0; k < 90 && pads.length < 6; k++) {
      const x = 20 + R() * 260, y = 30 + R() * 320, rw = 16 + R() * 16, rh = 9 + R() * 8;
      if (P.inZone(x, y, 6) || pads.some(p => HY(p.x - x, (p.y - y) * 1.5) < p.rw + rw + 8)) continue;
      let ok = true; for (let i = 0; i < 12 && ok; i++) { const a = i * PI2 / 12; if (P.distRoad(x + Math.cos(a) * rw, y + Math.sin(a) * rh) < 16) ok = false; }
      if (ok) pads.push({ x, y, rw, rh });
    }
    for (const p of pads) pavePatch(H, p);
    H.sh.pads = pads;
    // 草叢細線（取代通用草叢）
    c.lineCap = "round";
    for (let i = 0; i < 380; i++) { const x = R() * 300, y = R() * 400; if (P.distRoad(x, y) < 16 || pads.some(p => HY((x - p.x) / p.rw, (y - p.y) / p.rh) < 1)) continue; const s = 1.5 + R() * 1.5; c.strokeStyle = R() < 0.5 ? "#5f7a5c" : "#48604c"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - s * 0.6, y - s); c.lineTo(x, y); c.lineTo(x + s * 0.6, y - s); c.stroke(); }
    // 月光（右上）
    c.fillStyle = f.rg(268, 10, 6, 300, ["rgba(200,190,255,.2)", "rgba(200,190,255,0)"]); c.fillRect(0, 0, 300, 400);
  }
  function pavePatch(H, p) {
    const c = H.c, f = F(H), R = H.R, s = 7.5;
    c.save(); f.ell(p.x, p.y, p.rw, p.rh); c.clip();
    f.ell(p.x, p.y, p.rw, p.rh); c.fillStyle = C.pave[1]; c.fill();
    for (let y = p.y - p.rh; y < p.y + p.rh; y += s * 0.62) for (let x = p.x - p.rw + ((Math.round((y - p.y) / (s * 0.62)) & 1) ? s / 2 : 0); x < p.x + p.rw; x += s) {
      const e = HY((x + s / 2 - p.x) / p.rw, (y + s * 0.3 - p.y) / p.rh); if (e > 0.82 && R() < 0.6) continue; if (R() < 0.08) continue;   // 邊緣散落、偶爾缺一塊
      f.rr(x + 0.4, y + 0.4, s - 0.8, s * 0.62 - 0.8, 0.8); c.fillStyle = R() < 0.5 ? C.pave[0] : C.paveTop; c.fill(); c.strokeStyle = C.paveLine; c.lineWidth = 0.45; c.stroke();
    }
    // 苔縫
    for (let i = 0; i < 3; i++) { const x = p.x + (R() - 0.5) * p.rw * 1.4, y = p.y + (R() - 0.5) * p.rh; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 8, y + (R() - .5) * 4); c.strokeStyle = "rgba(90,130,70,.7)"; c.lineWidth = 0.9; c.stroke(); }
    c.restore();
    f.ell(p.x, p.y, p.rw, p.rh); c.strokeStyle = "rgba(14,10,26,.35)"; c.lineWidth = 0.8; c.stroke();
  }

  // ═════ 路面：石板縫（像一階一階的石階）＋路緣石
  function posDir(rt, d) {
    for (const g of rt.seg) if (d <= g.s + g.L) { const t = (d - g.s) / g.L; return { x: g.x1 + (g.x2 - g.x1) * t, y: g.y1 + (g.y2 - g.y1) * t, dx: (g.x2 - g.x1) / g.L, dy: (g.y2 - g.y1) / g.L }; }
    const g = rt.seg[rt.seg.length - 1]; return { x: g.x2, y: g.y2, dx: (g.x2 - g.x1) / g.L, dy: (g.y2 - g.y1) / g.L };
  }
  function roadStones(H) {
    const c = H.c, f = F(H), P = H.P, R = H.R, done = [];
    c.save(); c.lineCap = "butt";
    // 路面淡紫壓色（和地面拉開）
    c.lineJoin = "round"; c.lineCap = "round";
    for (const rt of P.routes) { c.beginPath(); rt.path.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = "rgba(150,130,190,.14)"; c.lineWidth = 25; c.stroke(); }
    c.lineCap = "butt";
    for (const rt of P.routes) for (let d = 6; d < rt.len - 4; d += 8.5) {
      const p = posDir(rt, d); if (p.x < -4 || p.x > 304 || p.y < -4 || p.y > 404) continue;
      if (done.some(q => HY(q[0] - p.x, q[1] - p.y) < 4)) continue;   // 多條路線共用的路段只畫一次
      done.push([p.x, p.y]);
      const nx = -p.dy, ny = p.dx, w = 11.6;
      // 石階縫：深線＋下緣亮線
      c.beginPath(); c.moveTo(p.x - nx * w, p.y - ny * w); c.lineTo(p.x + nx * w, p.y + ny * w); c.strokeStyle = "rgba(40,28,62,.42)"; c.lineWidth = 0.8; c.stroke();
      c.beginPath(); c.moveTo(p.x - nx * w + p.dx * 1, p.y - ny * w + p.dy * 1); c.lineTo(p.x + nx * w + p.dx * 1, p.y + ny * w + p.dy * 1); c.strokeStyle = "rgba(240,232,255,.22)"; c.lineWidth = 0.6; c.stroke();
      // 中間縱縫（錯縫）
      const o = ((d / 8.5) | 0) % 2 ? 4 : -4;
      c.beginPath(); c.moveTo(p.x + nx * o, p.y + ny * o); c.lineTo(p.x + nx * o + p.dx * 8.5, p.y + ny * o + p.dy * 8.5); c.strokeStyle = "rgba(40,28,62,.3)"; c.lineWidth = 0.55; c.stroke();
      // 路緣石（兩側；壓到另一條路就不畫）
      for (const sg of [-1, 1]) {
        const bx = p.x + nx * sg * 14, by = p.y + ny * sg * 14;
        if (P.distRoad(bx, by) < 13.2) continue;
        c.save(); c.translate(bx, by); c.rotate(Math.atan2(p.dy, p.dx));
        f.rr(-3.6, -1.9, 7.2, 3.8, 1); c.fillStyle = R() < 0.5 ? C.ruin[1] : C.ruin[0]; c.fill(); c.strokeStyle = H.T.ol; c.lineWidth = 0.6; c.stroke();
        f.rr(-3, -1.9, 6, 1.4, 0.6); c.fillStyle = "rgba(220,212,240,.35)"; c.fill();
        c.restore();
      }
    }
    c.restore();
  }

  // ═════ 裝飾零件
  function shadowE(H, x, y, rx, ry, a) { F(H).shadow(x, y, rx, ry, a); }
  // 哥德式尖拱斷牆：正面牆＋1～2 個尖拱窗（窗內夜霧）＋窗花圈＋缺口頂＋常春藤
  function gothicRuin(H, x, y, w, h, nWin, R) {
    const c = H.c, f = F(H), ol = H.T.ol;
    shadowE(H, x + 3, y + 1, w * 0.6, 3.4, 0.4);
    // 頂部缺口輪廓
    const top = [], n = 6;
    for (let i = 0; i <= n; i++) { const tx = x - w / 2 + w * i / n, broken = i > 0 && i < n && R() < 0.5; top.push([tx, y - h + (broken ? 4 + R() * h * 0.3 : R() * 2)]); }
    // 側面厚度（右側一條較暗的面）
    f.poly([[x + w / 2, y], [x + w / 2, top[n][1]], [x + w / 2 + 3.5, top[n][1] + 2], [x + w / 2 + 3.5, y - 1]]); f.paint(C.ruin[2], ol, 0.8);
    f.poly([[x - w / 2, y], ...top, [x + w / 2, y]]); f.paint(f.lg(0, y - h, 0, y, [C.ruin[0], C.ruin[1]]), ol, H.T.olw);
    // 頂面亮帶
    c.beginPath(); top.forEach(([px, py], i) => i ? c.lineTo(px, py + 1) : c.moveTo(px, py + 1)); c.strokeStyle = C.ruinTop; c.lineWidth = 1.4; c.stroke();
    // 石塊縫
    for (let r = 1; r * 6 < h - 4; r++) { const yy = y - r * 6; c.beginPath(); c.moveTo(x - w / 2 + 1, yy); c.lineTo(x + w / 2 - 1, yy); c.strokeStyle = "rgba(20,14,36,.3)"; c.lineWidth = 0.45; c.stroke(); for (let k = 0; k < w / 9; k++) { const xx = x - w / 2 + ((r & 1) ? 4.5 : 0) + k * 9; if (xx > x - w / 2 + 1 && xx < x + w / 2 - 1) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + 6); c.stroke(); } } }
    // 尖拱窗
    const ww = Math.min(11, w / (nWin + 0.8)), wb = y - 3, wt = y - h * 0.82;
    for (let i = 0; i < nWin; i++) {
      const cx = x - w / 2 + w * (i + 0.5) / nWin, sp = wt + (wb - wt) * 0.38;
      const arch = () => { c.beginPath(); c.moveTo(cx - ww / 2, wb); c.lineTo(cx - ww / 2, sp); c.quadraticCurveTo(cx - ww / 2, wt + 2, cx, wt); c.quadraticCurveTo(cx + ww / 2, wt + 2, cx + ww / 2, sp); c.lineTo(cx + ww / 2, wb); c.closePath(); };
      arch(); f.paint(f.lg(0, wt, 0, wb, [C.window[1], C.window[0]]), null);
      // 窗內遠霧
      arch(); c.save(); c.clip(); c.fillStyle = f.lg(0, wb - 8, 0, wb, ["rgba(170,150,230,0)", "rgba(170,150,230,.45)"]); c.fillRect(cx - ww, wb - 8, ww * 2, 8); c.restore();
      // 窗框＋中梃＋窗花圈
      arch(); f.paint(null, ol, 1.1); arch(); f.paint(null, C.ruinTop, 0.5);
      c.beginPath(); c.moveTo(cx, wt + ww * 0.65); c.lineTo(cx, wb); c.strokeStyle = C.ruin[1]; c.lineWidth = 1; c.stroke();
      f.circ(cx, wt + ww * 0.45, ww * 0.2); f.paint(null, C.ruin[0], 0.8);
    }
    // 常春藤
    if (R() < 0.8) ivy(H, x - w / 2 + R() * w, top[Math.min(n, Math.max(0, Math.round((R()) * n)))][1] + 2, 6 + R() * h * 0.5, R);
  }
  function ivy(H, x, y, len, R) {
    const c = H.c, f = F(H);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y + len * 0.5, x - 1, y + len); c.strokeStyle = "#2c4a2a"; c.lineWidth = 0.8; c.stroke();
    for (let k = 0; k < len; k += 2.6) { const lx = x + Math.sin(k * 0.7) * 1.6, ly = y + k; f.ell(lx + (k % 5 < 2.5 ? -1.2 : 1.2), ly, 1.5, 1.1, k); f.paint(k % 3 < 1.5 ? C.ivy[0] : C.ivy[1], H.T.ol, 0.35); }
  }
  // 斷柱（直立）
  function brokenPillar(H, x, y, s, R) {
    const c = H.c, f = F(H), h = (14 + R() * 10) * s, r = 3.6 * s, ol = H.T.ol;
    shadowE(H, x + 2.5, y + 0.6, 6 * s, 2.2 * s, 0.4);
    f.rr(x - r - 1.5 * s, y - 2.5 * s, (r + 1.5 * s) * 2, 3 * s, 0.8); f.paint(C.ruin[1], ol, 0.7);   // 柱礎
    c.beginPath(); c.moveTo(x - r, y - 2.5 * s); c.lineTo(x - r, y - h + 2); c.lineTo(x - r * 0.3, y - h - 1.5 * s); c.lineTo(x + r * 0.2, y - h + 1.5); c.lineTo(x + r, y - h - 0.5 * s); c.lineTo(x + r, y - 2.5 * s); c.closePath();
    f.paint(f.lg(x - r, 0, x + r, 0, [C.ruin[0], C.ruin[1], C.ruin[2]]), ol, H.T.olw * 0.9);
    for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * r * 0.5, y - 3 * s); c.lineTo(x + k * r * 0.5, y - h + 3); c.strokeStyle = "rgba(20,14,36,.3)"; c.lineWidth = 0.5; c.stroke(); }
    if (R() < 0.5) ivy(H, x - r * 0.4, y - h + 2, h * 0.6, R);
  }
  // 倒下的柱段＋碎石塊
  function rubble(H, x, y, s, R) {
    const c = H.c, f = F(H), ol = H.T.ol;
    shadowE(H, x + 1, y + 0.6, 8 * s, 2.4 * s, 0.35);
    for (let i = 0; i < 3; i++) { const bx = x + (i - 1) * 4.2 * s + (R() - .5) * 2, by = y - (i === 1 ? 2.5 : 0) * s, bw = (4.6 + R() * 2) * s, bh = (3.6 + R() * 1.6) * s; f.rr(bx - bw / 2, by - bh, bw, bh, 0.8); f.paint(i % 2 ? C.ruin[1] : C.ruin[0], ol, 0.7); f.rr(bx - bw / 2 + 0.4, by - bh + 0.3, bw - 0.8, 1.2, 0.5); f.paint("rgba(225,218,245,.35)", null); }
  }
  function fallenColumn(H, x, y, s, R) {
    const c = H.c, f = F(H), ol = H.T.ol, L = 18 * s, r = 3.4 * s, a = (R() - 0.5) * 0.5;
    c.save(); c.translate(x, y); c.rotate(a);
    shadowE(H, 1, 1.2, L * 0.6, 2.4 * s, 0.35);
    f.rr(-L / 2, -r * 2, L, r * 2, r); f.paint(f.lg(0, -r * 2, 0, 0, [C.ruin[0], C.ruin[2]]), ol, 0.9);
    for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(-L / 2 + k * L / 4, -r * 2 + 0.6); c.lineTo(-L / 2 + k * L / 4, -0.6); c.strokeStyle = "rgba(20,14,36,.35)"; c.lineWidth = 0.5; c.stroke(); }
    f.ell(L / 2, -r, 1.6 * s, r); f.paint(C.ruinTop, ol, 0.7);
    c.restore();
  }
  // 紫色鬼火燈籠（石座＋鐵盆＋鬼火）；位置記下給 ambient 閃
  function brazier(H, x, y, s) {
    const c = H.c, f = F(H), ol = H.T.ol;
    f.glow(x, y - 12 * s, 16 * s, C.fireGlow, 0.38);
    shadowE(H, x + 1.5, y + 0.5, 5 * s, 1.8 * s, 0.4);
    f.rr(x - 3 * s, y - 7 * s, 6 * s, 7.4 * s, 0.8); f.paint(f.lg(x - 3 * s, 0, x + 3 * s, 0, [C.ruin[0], C.ruin[2]]), ol, 0.8);
    f.rr(x - 3.8 * s, y - 8.6 * s, 7.6 * s, 2 * s, 0.6); f.paint(C.ruinTop, ol, 0.7);
    // 鐵盆
    c.beginPath(); c.moveTo(x - 4.4 * s, y - 11.6 * s); c.lineTo(x + 4.4 * s, y - 11.6 * s); c.lineTo(x + 2.4 * s, y - 8.6 * s); c.lineTo(x - 2.4 * s, y - 8.6 * s); c.closePath(); f.paint("#2a2238", ol, 0.8);
    // 鬼火
    c.beginPath(); c.moveTo(x - 3.4 * s, y - 11.6 * s); c.quadraticCurveTo(x - 3.6 * s, y - 15 * s, x - 0.6 * s, y - 19.5 * s); c.quadraticCurveTo(x - 0.2 * s, y - 16 * s, x + 1 * s, y - 17.4 * s); c.quadraticCurveTo(x + 3.8 * s, y - 14.5 * s, x + 3.4 * s, y - 11.6 * s); c.closePath(); f.paint(C.fire[2], ol, 0.6);
    c.beginPath(); c.moveTo(x - 2 * s, y - 11.8 * s); c.quadraticCurveTo(x - 1.6 * s, y - 15 * s, x - 0.2 * s, y - 16.6 * s); c.quadraticCurveTo(x + 2.4 * s, y - 14 * s, x + 2 * s, y - 11.8 * s); c.closePath(); f.paint(C.fire[1], null);
    f.ell(x, y - 12.6 * s, 1.1 * s, 1.6 * s); f.paint(C.fire[0], null);
    H.sh.fires.push([x, y - 13 * s, s]);
  }
  // 紫紅樹（夜裡的楓）：扭曲樹幹＋三團樹冠
  function crimsonTree(H, x, y, s, R) {
    const c = H.c, f = F(H), ol = H.T.ol, g = C.tree[(R() * C.tree.length) | 0];
    shadowE(H, x + 3 * s, y + 0.6, 10 * s, 3.4 * s, 0.4);
    c.beginPath(); c.moveTo(x - 2 * s, y); c.quadraticCurveTo(x - 0.5 * s, y - 6 * s, x - 2.4 * s, y - 11 * s); c.lineTo(x + 1.6 * s, y - 11 * s); c.quadraticCurveTo(x + 1.6 * s, y - 5 * s, x + 2.4 * s, y); c.closePath(); f.paint(C.trunk, ol, 0.8);
    f.union([() => f.circ(x - 5.6 * s, y - 13 * s, 6 * s), () => f.circ(x + 5.4 * s, y - 13.6 * s, 5.8 * s), () => f.circ(x, y - 18.5 * s, 7.4 * s)], g[1]);
    f.circ(x - 2 * s, y - 20 * s, 3.8 * s); f.paint(g[0], null); f.circ(x - 6.5 * s, y - 14.6 * s, 2.6 * s); f.paint(g[0], null);
    for (let i = 0; i < 4; i++) { f.circ(x + (R() - .5) * 12 * s, y - 12 * s - R() * 9 * s, 0.7 * s); f.paint("rgba(255,190,230,.7)", null); }
  }
  function bushP(H, x, y, s, R) { F(H).bush(x, y, s, R); }
  function grave(H, x, y, s, R) {
    const c = H.c, f = F(H), ol = H.T.ol;
    shadowE(H, x + 1.2, y + 0.4, 4 * s, 1.4 * s, 0.35);
    c.save(); c.translate(x, y); c.rotate((R() - 0.5) * 0.25);
    c.beginPath(); c.moveTo(-3 * s, 0); c.lineTo(-3 * s, -6 * s); c.quadraticCurveTo(-3 * s, -9.5 * s, 0, -9.5 * s); c.quadraticCurveTo(3 * s, -9.5 * s, 3 * s, -6 * s); c.lineTo(3 * s, 0); c.closePath(); f.paint(f.lg(-3 * s, 0, 3 * s, 0, [C.ruin[0], C.ruin[2]]), ol, 0.7);
    c.beginPath(); c.moveTo(0, -7.6 * s); c.lineTo(0, -3 * s); c.moveTo(-1.5 * s, -6 * s); c.lineTo(1.5 * s, -6 * s); c.strokeStyle = C.ruinDark; c.lineWidth = 0.7; c.stroke();
    c.restore();
  }
  // 破敗噴泉（中庭焦點，只在有大片空地時放一座）
  function fountain(H, x, y, R) {
    const c = H.c, f = F(H), ol = H.T.ol;
    shadowE(H, x + 2, y + 2, 20, 6, 0.35);
    f.ell(x, y, 18, 7.6); f.paint(C.ruin[1], ol, H.T.olw);
    f.ell(x, y - 1.6, 16, 6.4); f.paint(C.ruin[0], null);
    f.ell(x, y - 1, 13, 4.8); f.paint(f.lg(0, y - 6, 0, y + 4, ["#5a4c86", "#241c44"]), ol, 0.7);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - 8 + i * 6, y - 1 + (i % 2)); c.lineTo(x - 4 + i * 6, y - 1 + (i % 2)); c.strokeStyle = "rgba(220,205,255,.6)"; c.lineWidth = 0.6; c.stroke(); }
    // 斷掉的中柱＋小雕像底座
    f.rr(x - 2.6, y - 13, 5.2, 11, 1); f.paint(f.lg(x - 3, 0, x + 3, 0, [C.ruin[0], C.ruin[2]]), ol, 0.8);
    c.beginPath(); c.moveTo(x - 4.4, y - 13); c.lineTo(x + 4.4, y - 13); c.lineTo(x + 2.6, y - 16); c.lineTo(x + 0.6, y - 14.6); c.lineTo(x - 1.4, y - 17); c.lineTo(x - 3, y - 15.4); c.closePath(); f.paint(C.ruinTop, ol, 0.7);
    // 碎塊掉在池裡
    f.rr(x + 6, y - 2.4, 3.6, 2.4, 0.6); f.paint(C.ruin[1], ol, 0.5);
    f.glow(x, y - 1, 16, C.fireGlow, 0.18);
    H.sh.occ.push([x, y - 4, 24]);
  }
  // 低霧團（地面層，半透明；路上不畫）
  function groundFog(H) {
    const c = H.c, f = F(H), P = H.P, R = H.R;
    for (let i = 0; i < 26; i++) {
      const x = R() * 300, y = R() * 400, r = 12 + R() * 22;
      if (P.distRoad(x, y) < r * 0.6 + 14) continue;
      f.ell(x, y, r, r * 0.42); c.fillStyle = f.rg(x, y, 0, r, ["rgba(176,160,232,.2)", "rgba(176,160,232,0)"]); c.fill();
    }
  }

  // ═════ 出怪口：北方大尖拱門（頂端）／左右斷拱廊（側邊）
  function topGate(H, e) {
    const c = H.c, f = F(H), ol = H.T.ol, x = e.x, ow = 15, gh = 30, P = H.P;
    // 門內深處（往畫面外延伸的黑暗通道＋紫光）
    f.rr(x - ow, -2, ow * 2, gh + 2, 0); c.fillStyle = f.lg(0, -2, 0, gh, ["#06030e", "#1c1236", "rgba(60,40,110,0)"]); c.fill();
    f.glow(x, 6, 24, C.fireGlow, 0.35);
    // 兩側門柱（扶壁，緊貼路邊，避開塔位）＋小尖塔
    for (const sg of [-1, 1]) {
      const px = x + sg * (ow + 4);
      if (P.slotNear(px, 14, 17)) { f.rr(px - 4.5, gh - 12, 9, 12, 0.5); f.paint(f.lg(px - 4.5, 0, px + 4.5, 0, [C.ruin[0], C.ruin[2]]), ol, H.T.olw); f.rr(px - 5.5, gh - 2, 11, 4, 0.8); f.paint(C.ruin[1], ol, 0.8); continue; }   // 旁邊有塔位：只留斷柱根
      f.rr(px - 4.5, -6, 9, gh + 6, 0.5); f.paint(f.lg(px - 4.5, 0, px + 4.5, 0, sg < 0 ? [C.ruin[0], C.ruin[1]] : [C.ruin[1], C.ruin[2]]), ol, H.T.olw);
      for (let r = 1; r * 6 < gh; r++) { c.beginPath(); c.moveTo(px - 4.5, r * 6); c.lineTo(px + 4.5, r * 6); c.strokeStyle = "rgba(20,14,36,.35)"; c.lineWidth = 0.5; c.stroke(); }
      f.rr(px - 5.5, gh - 2, 11, 4, 0.8); f.paint(C.ruin[1], ol, 0.8);
      ivy(H, px + sg * 2.5, 2, 10 + H.R() * 8, H.R);
    }
    // 尖拱楣（頂點在畫面外，只露下緣）
    c.beginPath(); c.moveTo(x - ow - 8, 8); c.quadraticCurveTo(x - ow, -4, x - 4, -10); c.lineTo(x + 4, -10); c.quadraticCurveTo(x + ow, -4, x + ow + 8, 8); c.lineTo(x + ow + 8, -10); c.lineTo(x - ow - 8, -10); c.closePath();
    f.paint(f.lg(0, -10, 0, 8, [C.ruin[1], C.ruin[0]]), ol, H.T.olw);
    c.beginPath(); c.moveTo(x - ow + 1, 7); c.quadraticCurveTo(x - ow + 2, -2, x, -7); c.quadraticCurveTo(x + ow - 2, -2, x + ow - 1, 7); c.strokeStyle = C.ruinTop; c.lineWidth = 0.8; c.stroke();
    f.circ(x, -2, 3); f.paint(C.window[0], ol, 0.6);
    // 門檻石階
    for (let k = 0; k < 3; k++) { f.rr(x - ow + 1 - k, gh - 8 + k * 3.4, (ow - 1 + k) * 2, 3.2, 0.6); f.paint(k % 2 ? C.pave[0] : C.paveTop, ol, 0.6); }
    // 兩側鬼火燈籠（塔位附近就不放）
    for (const sg of [-1, 1]) { const bx = x + sg * (ow + 15), by = gh + 6; if (!P.slotNear(bx, by - 6, 18) && P.distRoad(bx, by) >= 13) { brazier(H, bx, by, 0.85); H.sh.occ.push([bx, by - 6, 12]); } }
    // 地名：找門右側或左側沒擋到的位置，並保留給裝飾避開
    for (const lx of [x + ow + 44, x - ow - 44]) { const ly = 12; if (lx > 26 && lx < 274 && P.distRoad(lx, ly) >= 14 && !P.slotNear(lx, ly, 20)) { f.label(lx, ly, "暗影拱門", 6.4 * (ART.textK || 1)); H.sh.occ.push([lx - 14, ly + 4, 12], [lx + 14, ly + 4, 12], [lx, ly + 4, 12]); break; } }
    H.sh.occ.push([x, 12, ow + 10]);
    return true;
  }
  function sideArcade(H, e) {
    const c = H.c, f = F(H), ol = H.T.ol, L = e.side === "L", x0 = L ? 0 : 300, y = e.y, dir = L ? 1 : -1, P = H.P;
    // 邊緣陰影通道
    c.fillStyle = f.lg(x0, 0, x0 + dir * 30, 0, ["rgba(6,3,14,.9)", "rgba(6,3,14,0)"]); c.fillRect(L ? 0 : 270, y - 17, 30, 34);
    f.glow(x0 + dir * 4, y, 22, C.fireGlow, 0.3);
    // 斷拱廊：路上下各一根扶壁柱（尖頂、一根斷頭），柱旁有塔位就改成矮斷柱
    const px = x0 + dir * 16;
    for (const sg of [-1, 1]) {
      const near = P.slotNear(px, y + sg * 24, 17), base = sg < 0 ? y - 17 : y + 28, h = near ? 7 : (sg < 0 ? 26 : 13);
      f.rr(px - 4.5, base - h, 9, h, 0.6); f.paint(f.lg(px - 4.5, 0, px + 4.5, 0, [C.ruin[0], C.ruin[2]]), ol, H.T.olw);
      for (let r = 1; r * 6 < h; r++) { c.beginPath(); c.moveTo(px - 4.5, base - r * 6); c.lineTo(px + 4.5, base - r * 6); c.strokeStyle = "rgba(20,14,36,.35)"; c.lineWidth = 0.5; c.stroke(); }
      if (!near && sg < 0) { c.beginPath(); c.moveTo(px - 5.5, base - h); c.lineTo(px, base - h - 9); c.lineTo(px + 5.5, base - h); c.closePath(); f.paint(C.ruin[2], ol, 0.8); }
      else { c.beginPath(); c.moveTo(px - 4.5, base - h); c.lineTo(px - 1, base - h - 2.5); c.lineTo(px + 1.5, base - h - 0.5); c.lineTo(px + 4.5, base - h - 2); c.strokeStyle = C.ruinTop; c.lineWidth = 0.9; c.stroke(); }
      f.rr(px - 5.5, base - 1.5, 11, 3, 0.6); f.paint(C.ruin[1], ol, 0.7);
      if (!near && sg < 0) ivy(H, px + dir * 2, base - h + 3, 12, H.R);
    }
    // 崩落的拱石散在路旁
    if (!P.slotNear(px + dir * 18, y + 30, 18) && P.distRoad(px + dir * 18, y + 30) >= 15) rubble(H, px + dir * 18, y + 32, 0.75, H.R);
    H.sh.occ.push([px, y - 30, 14], [px, y + 24, 10], [px + dir * 18, y + 30, 10]);
    return true;
  }
  // ═════ 城堡：沿用通用 bottom 城牆（castleLayout 的 L），換紫灰配色＋鬼火門光＋常春藤
  function castle(H, L) {
    const c = H.c, f = F(H);
    if (L.type !== "bottom") { f.drawCastle(L); return true; }
    f.drawCastle(L);
    // 城門紫光（門洞內）
    const gx = L.gx;
    c.save(); c.globalCompositeOperation = "lighter";
    f.ell(gx, 396, 14, 10); c.fillStyle = f.rg(gx, 396, 0, 14, ["rgba(170,110,255,.55)", "rgba(170,110,255,0)"]); c.fill();
    c.restore();
    // 牆面常春藤
    const R = H.R;
    for (let i = 0; i < 6; i++) { const x = 8 + R() * 284; if (Math.abs(x - gx) < 24 || L.towers.some(t => Math.abs(x - t.x) < t.r + 4)) continue; ivy(H, x, L.wallTop + 2, 8 + R() * 14, R); }
    return true;
  }

  // ═════ 裝飾擺放
  function placeAll(H) {
    const P = H.P, R = H.R, S = H.sh, items = [];
    // 1) 中庭噴泉：找離路最遠的大空地（≥ 38）
    { let best = null; for (let x = 60; x <= 240; x += 6) for (let y = 90; y <= 300; y += 6) { const d = P.distRoad(x, y); if (d < 38 || P.slotNear(x, y, 34) || P.inZone(x, y, 10)) continue; if (!best || d > best.d) best = { x, y, d }; } if (best) items.push({ y: best.y, f: () => fountain(H, best.x, best.y, R) }), S.occ.push([best.x, best.y - 4, 26]); }
    // 2) 哥德尖拱斷牆：沿左右邊與上下空地找位置（大的先放）
    const ruinSpots = [];
    for (let k = 0; k < 220 && ruinSpots.length < 6; k++) {
      const edge = R() < 0.7, x = edge ? (R() < 0.5 ? 6 + R() * 34 : 260 + R() * 34) : 30 + R() * 240, y = 40 + R() * 300;
      const w = 26 + R() * 14, h = 28 + R() * 14;
      if (!freeRect(H, x, y, w + 6, h + 4, { road: 17, slot: 17, occ: 4 })) continue;
      if (ruinSpots.some(r => HY(r.x - x, r.y - y) < 46)) continue;
      ruinSpots.push({ x, y, w, h }); S.occ.push([x, y - h / 2, Math.max(w, h) * 0.55]);
    }
    for (const r of ruinSpots) items.push({ y: r.y, f: () => gothicRuin(H, r.x, r.y, r.w, r.h, r.w > 32 ? 2 : 1, R) });
    // 3) 鬼火燈籠：沿路邊每隔一段放一盞（離路 20–26、離塔位夠遠、彼此 ≥ 70）
    const fires = [];
    for (const rt of P.routes) for (let d = 40; d < rt.len - 30; d += 18) {
      const g = rt.seg.find(s => d <= s.s + s.L); if (!g) continue; const t = (d - g.s) / g.L, px = g.x1 + (g.x2 - g.x1) * t, py = g.y1 + (g.y2 - g.y1) * t, nx = -(g.y2 - g.y1) / g.L, ny = (g.x2 - g.x1) / g.L;
      for (const sg of [-1, 1]) { const x = px + nx * sg * 22, y = py + ny * sg * 22 + 6; if (fires.some(q => HY(q[0] - x, q[1] - y) < 70)) continue; if (!free(H, x, y, { road: 19, slot: 22, occ: 6 }) || !free(H, x, y - 16, { road: 13, slot: 18 })) continue; fires.push([x, y]); S.occ.push([x, y - 6, 9]); break; }
    }
    for (const [x, y] of fires.slice(0, 8)) items.push({ y, f: () => brazier(H, x, y, 1) });
    // 4) 斷柱、紫紅樹、倒柱、碎石、墓碑、灌木：格點散佈
    const placed = [];
    for (let gx = 6; gx < 300; gx += 12) for (let gy = 8; gy < 400; gy += 12) {
      const x = gx + (R() - 0.5) * 8, y = gy + (R() - 0.5) * 8, k = R();
      if (!free(H, x, y, { occ: 2 })) continue;
      const d = P.distRoad(x, y), edge = Math.min(x, 300 - x) < 34;
      let tall = (k < (edge ? 0.36 : 0.12)) && d > 26 && placed.every(p => HY(p[0] - x, p[1] - y) > 18);
      if (tall && (P.distRoad(x, y - 20) < 17 || P.slotNear(x, y - 16, 20) || P.inZone(x, y - 22, 2) || !free(H, x, y - 18, { road: 15, slot: 18, occ: 0 }))) tall = false;
      const s = 0.85 + R() * 0.3;
      if (tall) { placed.push([x, y]); S.occ.push([x, y - 10, 10]); items.push({ y, f: () => (R() < 0.62 ? crimsonTree : brokenPillar)(H, x, y, s, R) }); }
      else if (k < 0.2) items.push({ y, f: () => bushP(H, x, y, 0.8 + R() * 0.3, R) });
      else if (k < 0.26) items.push({ y, f: () => rubble(H, x, y, 0.8 + R() * 0.3, R) });
      else if (k < 0.29 && d > 24) { S.occ.push([x, y, 12]); items.push({ y, f: () => fallenColumn(H, x, y, 0.85, R) }); }
      else if (k < 0.32) items.push({ y, f: () => grave(H, x, y, 0.9, R) });
    }
    items.sort((a, b) => a.y - b.y).forEach(it => it.f());
  }

  ART.REGION_KITS_BY_THEME.shadow = {
    replaceDecor: true,
    preRoad(H) {
      H.sh = { occ: [], fires: [], pads: [], ents: [] };
      if (H.P.ponds) H.P.ponds.length = 0;   // 不要通用池塘（重畫地面會蓋掉，distWater 也一起歸零）
      H.P.stream = null;
      drawGround(H);
      groundFog(H);
    },
    postRoad(H) { if (H.sh) roadStones(H); },
    entrance(H, e) {
      if (!H.sh) return false;
      if (H.sh.ents.some(q => HY(q[0] - e.x, q[1] - e.y) < 6)) return true;   // 分岔路線共用同一個出怪口：只畫一次
      H.sh.ents.push([e.x, e.y]);
      return e.y <= 2 ? topGate(H, e) : sideArcade(H, e);
    },
    decor(H) { if (H.sh) placeAll(H); },
    castle(H, L) { return castle(H, L); },
    ambient(ctx, t, H) {
      const S = H && H.sh; if (!S) return;
      if (!S.spr) S.spr = { fire: softSprite("rgba(186,120,255,A)", 32), fog: softSprite("rgba(176,160,232,A)", 64), wisp: softSprite("rgba(220,190,255,A)", 16) };
      // 鬼火燈籠閃爍（≤ 10）
      ctx.globalCompositeOperation = "lighter";
      const sp = S.spr.fire;
      if (sp) for (let i = 0; i < Math.min(10, S.fires.length); i++) { const [x, y, s] = S.fires[i], a = 0.4 + 0.2 * Math.sin(t * 7 + i * 2.1) + 0.1 * Math.sin(t * 13 + i); ctx.globalAlpha = Math.max(0.1, a); const r = (9 + Math.sin(t * 5 + i) * 1.2) * s; ctx.drawImage(sp, x - r, y - r, r * 2, r * 2); }
      // 飄浮的紫色小鬼火（12）
      const ws = S.spr.wisp;
      if (ws) for (let i = 0; i < 12; i++) { const bx = (i * 89 + 23) % 300, by = (i * 137 + 41) % 380 + 10, x = bx + Math.sin(t * 0.5 + i * 1.3) * 10, y = by + Math.cos(t * 0.4 + i) * 6 - ((t * 3 + i * 20) % 30), a = 0.25 + 0.25 * Math.sin(t * 2 + i * 1.7); ctx.globalAlpha = Math.max(0.05, a); ctx.drawImage(ws, x - 3, y - 3, 6, 6); }
      ctx.globalCompositeOperation = "source-over";
      // 夜霧帶（6 團，慢慢橫移；淡，不遮怪）
      const fg = S.spr.fog;
      if (fg) for (let i = 0; i < 6; i++) { const y = 40 + i * 62 + Math.sin(t * 0.2 + i) * 6, x = (((i * 131) + t * (4 + i % 3) * (i % 2 ? 1 : -1)) % 420 + 420) % 420 - 60; ctx.globalAlpha = 0.16; ctx.drawImage(fg, x - 60, y - 18, 120, 36); }
      ctx.globalAlpha = 1;
    }
  };
})();
