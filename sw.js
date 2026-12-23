/* RL_FRESH_START — 2026-10-19 全家族「離線要有，但不能擋更新」（母版：04_管理工具\PWA新鮮度\rl_fresh_sw.js，用 apply.py 重新套用，不要在這裡手改）
   問題：原本 fetch 對網頁本身也是 cache-first → 重整先畫舊畫面、發新版要開兩次才看得到。
   做法：這段排在 sw.js 最前面、最先註冊 fetch：網頁／程式／樣式／資料（.html .js .mjs .css .json 與導覽）一律先拿線上最新的，
   4 秒沒回應或離線才用快取；成功時存一份到 rl-fresh 快取，離線也有最新版可用。
   圖片、字型、地圖圖磚等其他檔案不攔，交給原本的 handler（照舊 cache-first）。
   攔下的請求呼叫 stopImmediatePropagation()，原本的 fetch handler 不會再處理同一個請求。 */
(function(){
  var FRESH = 'grammar-guard-fresh';
  var CODE = /\.(?:html?|m?js|css|json|webmanifest)$/i;
  function fromCache(req){
    return caches.match(req).then(function(r){
      if (r) return r;
      return caches.match(req, { ignoreSearch: true }).then(function(r2){
        if (r2 || req.mode !== 'navigate') return r2;
        return caches.match('./').then(function(r3){ return r3 || caches.match('./index.html') || caches.match('index.html'); });
      });
    });
  }
  function fresh(e, req){
    var net = fetch(req).then(function(res){
      if (res && res.ok && res.type === 'basic'){
        var copy = res.clone();
        e.waitUntil(caches.open(FRESH).then(function(c){ return c.put(req, copy); }).catch(function(){}));
      }
      return res;
    });
    var timer = new Promise(function(resolve){ setTimeout(function(){ resolve(null); }, 4000); });
    return Promise.race([net.catch(function(){ return null; }), timer]).then(function(res){
      if (res && (res.ok || res.status === 304 || res.type === 'opaqueredirect')) return res;
      return fromCache(req).then(function(c){
        if (c) return c;
        return net.catch(function(){ return Response.error(); });   /* 快取也沒有：再等網路（可能只是慢） */
      });
    });
  }
  self.addEventListener('fetch', function(e){
    var req = e.request;
    if (req.method !== 'GET') return;
    var url; try { url = new URL(req.url); } catch (x) { return; }
    if (url.origin !== self.location.origin) return;
    if (url.pathname.indexOf('/api/') === 0) return;          /* 有自己 API 的 App（Worker）交給原本邏輯 */
    var isDoc = req.mode === 'navigate' || url.pathname.slice(-1) === '/' || CODE.test(url.pathname);
    if (!isDoc) return;
    if (url.pathname.slice(-6) === '/sw.js' || url.pathname === '/sw.js') return;
    e.stopImmediatePropagation();
    e.respondWith(fresh(e, req));
  });
})();
/* RL_FRESH_END */
/* 929 文法片語守衛戰：預快取（離線可玩）。CACHE 版號由 CI stamp-version.mjs 蓋掉。 */
const CACHE = 'grammar-guard-v51';
const PRECACHE = ["./","index.html","art/cover9.css","mods/cover9.ui.js","mods/score9.ui.js","art/hall7.css","art/dungeon8.css","mods/master7.js","mods/dungeon8.ui.js","mods/hall7.ui.js","art/world-scenery.js","assets/guardians.webp","assets/familiars.webp","art/daily5.css","mods/daily5.ui.js","mods/milestones5.js","mods/transfer5.js","engine.js","words.js","questions_db.js","art/art-sprites.js","art/art-map.js","art/region-meadow.js","art/region-swamp.js","art/region-ice.js","art/region-volcano.js","art/region-coral.js","art/region-desert.js","art/region-sky.js","art/region-crystal.js","art/region-shadow.js","art/region-giant.js","mods/juice.ui.js","mods/creatures.js","mods/creatures.ui.js","mods/bosses.js","mods/bosses.ui.js","mods/stageboss.js","mods/stageboss.ui.js","mods/terrain.js","mods/terrain.ui.js","mods/companions.js","mods/companions.ui.js","mods/knight.js","mods/knight.ui.js","mods/gear.js","mods/gear.ui.js","mods/modes.js","mods/modes.ui.js","mods/trial.js","mods/trial.ui.js","mods/coach.js","mods/coach.ui.js","mods/wordbullet.js","mods/wordbullet.ui.js","mods/giant.js","mods/giant.ui.js","mods/qkinds.js","mods/qcard.ui.js","mods/qpanel.ui.js","mods/camp.ui.js","mods/cards.data.js","mods/knight.data.js","art/knight-art.js","mods/knight.fx.ui.js","mods/team.ui.js","mods/flow.ui.js","mods/prepfirst.ui.js","mods/review.ui.js","mods/gatequiz.ui.js","mods/hero_core.js","mods/hero_elf.data.js","mods/hero_mage.data.js","mods/hero_sylph.data.js","mods/hero_elf.js","mods/hero_mage.js","mods/hero_sylph.js","mods/hero_select.ui.js","mods/hero_fx.ui.js","art/archer-art.js","art/mage-art.js","art/sylph-art.js","game-bgm.js","mods/music.ui.js","mods/loot.js","mods/loot.ui.js","art/dragon-art.js","art/gear-art.js","art/cosm-art.js","art/cosm-art2.js","art/weapon-fx.js","art/hero67-knight.js","art/hero67-elf.js","art/hero67-mage.js","art/hero67-sylph.js","art/summon-evo2-art.js","mods/savekit.ui.js","mods/srs.js","mods/srs.ui.js","mods/parent.ui.js","mods/typein.js","mods/typein.ui.js","mods/focus.js","mods/focus.ui.js","mods/collect.js","mods/collect.ui.js","mods/atmosphere.ui.js","mods/bank.js","mods/bank.ui.js","mods/bank2.js","mods/bosslesson.ui.js","mods/evolution.js","mods/evolution.ui.js","mods/spaced.js","mods/sprint.ui.js","mods/victory.ui.js","assets/gear_c2/dusk_exchange.webp","assets/gear_c2/dusk_shard.webp","assets/gear_c2/excl_elf.webp","assets/gear_c2/excl_knight.webp","assets/gear_c2/excl_mage.webp","assets/gear_c2/excl_sylph.webp","assets/gear_c2/crystalmirror.webp","assets/gear_c2/duskblade.webp","assets/gear_c2/duskmail.webp","assets/gear_c2/nightlantern.webp","assets/gear_c2/sandcloak.webp","assets/gear_c2/skycompass.webp","assets/gear_c2/starhammer.webp","assets/gear_c2/tidehalberd.webp","assets/gear_c2/tidehourglass.webp","manifest.json","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png","favicon-32.png","assets/bgm/map.mp3","assets/bgm/battle.mp3","assets/bgm/boss.mp3","assets/bgm/result.mp3","assets/bosses/s23.webp","assets/bosses/s24.webp","assets/bosses/s25.webp","assets/bosses/s26.webp","assets/bosses/s27.webp","assets/bosses/s28.webp","assets/bosses/s29.webp","assets/bosses/s30.webp","assets/bosses/s31.webp","assets/bosses/s32.webp","assets/bosses/s33.webp","assets/bosses/s34.webp","assets/bosses/s35.webp","assets/bosses/s36.webp","assets/bosses/s37.webp","assets/bosses/s38.webp","assets/bosses/s39.webp","assets/bosses/s40.webp","assets/bosses/s41.webp","assets/bosses/s42.webp","assets/bosses/s43.webp","assets/bosses/s44.webp","assets/giants/giant1.webp","assets/giants/giant2.webp","assets/giants/giant3.webp","assets/giants/giant4.webp","assets/giants/giant5.webp"];
const CORE = PRECACHE.filter(u => !/\.mp3$/.test(u));   // 12-09 第四輪（GPT）：除了背景音樂，全部檔案都要下載成功才換新版（原本只看 4 個核心檔，模組缺檔也會換版）   // 12-08 第三輪評測（GPT）：這幾個沒下載成功就不換新版（舊版快取留著，離線還能玩）
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRECACHE.map(u => c.add(u).catch(err => { if (CORE.includes(u)) throw err; console.warn('precache miss', u); }))))); });   // 逐檔加：單一檔失敗不會讓整個 SW 裝不起來
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('grammar-guard-') && k !== CACHE && k !== 'grammar-guard-fresh').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  const d = e.data; if (d === 'SKIP_WAITING' || d === 'skipWaiting' || (d && (d.type === 'SKIP_WAITING' || d.action === 'skipWaiting'))) self.skipWaiting();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const range = e.request.headers.get('range');
  if (range) {   // 12-02 背景音樂：<audio> 會發 Range 請求，Safari 要 206 才肯播 → 有快取就切片回 206，沒有就交給網路
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r ? r.arrayBuffer().then(buf => {
      const n = buf.byteLength, m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : n - 1;
      if (!m[1] && m[2]) { a = Math.max(0, n - +m[2]); b = n - 1; }
      b = Math.min(b, n - 1);
      if (a > b) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
      return new Response(buf.slice(a, b + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': 'bytes ' + a + '-' + b + '/' + n, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' } });
    }) : fetch(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
