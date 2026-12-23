/* 遊戲背景音樂共用播放器 game-bgm.js v1.0（母版：04_管理工具\14_遊戲配樂\；各遊戲複製一份，不要改，要改先改母版）
   window.GameBGM.init({ key, tracks: { 情境名: 'assets/bgm/xxx.mp3', ... }, volume })
   GameBGM.play('情境名')   切換情境（同一首就不動；交叉淡入淡出約 0.8 秒）；play(null) 淡出停止
   GameBGM.toggle() / setMuted(bool) / muted()   靜音開關（記在 localStorage，各遊戲 key 分開）
   GameBGM.setVolume(0..1) / volume()          音量（記在 localStorage）
   GameBGM.state()                               { want, playing, muted, unlocked }（測試用）
   - 用 <audio> 播（iPhone 靜音鍵開著也聽得到；Web Audio 合成音會被靜音鍵關掉）。
   - 手機自動播放限制：第一次點擊／按鍵前只記住要播什麼，點了才開始。
   - 切到背景（換分頁、關螢幕）暫停，回來接著播。
   - 英文語音（speechSynthesis）說話時自動把音樂壓低，說完恢復。
   - 載入失敗、瀏覽器不支援都安靜略過，不影響遊戲。零外部請求（音檔都在自己網站）。 */
(function (root) {
  'use strict';
  if (root.GameBGM) return;
  var cfg = { key: 'game', tracks: {}, volume: 0.45 };
  var muted = false, vol = 0.45, want = null, unlocked = false, duckOn = false;
  var cur = null;           // { name, el }
  var fading = [];          // 淡出中的 <audio>
  var timer = null, duckTimer = null;

  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* 無痕模式 */ } }
  function target() { return muted ? 0 : vol * (duckOn ? 0.35 : 1); }

  function make(src) {
    if (typeof root.Audio === 'undefined') return null;
    try { var a = new root.Audio(); a.loop = true; a.preload = 'auto'; a.src = src; a._v = 0; try { a.volume = 0; } catch (e) { /* 唯讀 */ } a.setAttribute && a.setAttribute('playsinline', ''); return a; } catch (e) { return null; }
  }
  function tryPlay(a) { if (!a) return; try { var p = a.play(); if (p && p.catch) p.catch(function () { /* 等下一次點擊 */ }); } catch (e) { /* 略過 */ } }

  // 每 50ms 把音量往目標靠（淡入淡出、壓低都用這個）。音量記在 a._v：iPhone 的 audio.volume 唯讀（永遠 1），
  // 不能拿 a.volume 判斷淡完了沒；iPhone 上淡入淡出變成直接切換，靜音靠暫停。
  function setV(a, v) { a._v = v; try { a.volume = v; } catch (e) { /* 唯讀 */ } }
  function tick() {
    var t = target(), step = 0.05;
    if (cur && cur.el) { var v = cur.el._v || 0; setV(cur.el, Math.abs(v - t) <= step ? t : v + (t > v ? step : -step)); }
    fading = fading.filter(function (a) {
      var nv = (a._v || 0) - step; if (nv <= 0.001) { try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) { /* 略過 */ } return false; }
      setV(a, nv); return true;
    });
    if (cur && cur.el && muted && (cur.el._v || 0) <= 0.001) { try { cur.el.pause(); } catch (e) { /* 略過 */ } }
    if (!fading.length && (!cur || !cur.el || Math.abs((cur.el._v || 0) - t) < 0.001)) { clearInterval(timer); timer = null; }
  }
  function kick() { if (!timer) timer = setInterval(tick, 50); }

  function apply() {
    var name = want, src = name && cfg.tracks[name];
    if (!src || muted) {   // 停止（或靜音）：淡出目前的
      if (cur && cur.el) { if (muted && src && cur.name === name) { kick(); return; } fading.push(cur.el); cur = null; }
      kick(); return;
    }
    if (cur && cur.name === name) { if (unlocked && cur.el.paused && !document.hidden) tryPlay(cur.el); kick(); return; }
    if (cur && cur.el) fading.push(cur.el);
    cur = { name: name, el: make(src) };
    if (cur.el && unlocked && !document.hidden) tryPlay(cur.el);
    kick();
  }

  function unlock() {
    if (unlocked) return; unlocked = true;
    if (cur && cur.el && !muted && !document.hidden) tryPlay(cur.el);
    else apply();
  }
  function onVis() {
    if (!cur || !cur.el) return;
    if (document.hidden) { try { cur.el.pause(); } catch (e) { /* 略過 */ } }
    else if (unlocked && !muted) tryPlay(cur.el);
  }
  function duckPoll() {
    var s = root.speechSynthesis, on = !!(s && s.speaking);
    if (on !== duckOn) { duckOn = on; kick(); }
  }

  var api = {
    version: '1.0',
    init: function (o) {
      o = o || {};
      cfg.key = o.key || cfg.key; cfg.tracks = o.tracks || {}; cfg.volume = o.volume != null ? o.volume : cfg.volume;
      muted = lsGet('bgm:' + cfg.key + ':muted') === '1';
      var v = parseFloat(lsGet('bgm:' + cfg.key + ':vol')); vol = isFinite(v) ? Math.max(0, Math.min(1, v)) : cfg.volume;
      ['pointerdown', 'touchend', 'keydown', 'click'].forEach(function (ev) { root.addEventListener(ev, unlock, { capture: true, passive: true }); });
      document.addEventListener('visibilitychange', onVis);
      if (!duckTimer && root.speechSynthesis) duckTimer = setInterval(duckPoll, 200);
      return api;
    },
    play: function (name) { want = name || null; apply(); return api; },
    setMuted: function (m) { muted = !!m; lsSet('bgm:' + cfg.key + ':muted', muted ? '1' : '0'); if (!muted) { unlock(); if (cur && cur.el) tryPlay(cur.el); } apply(); return muted; },
    toggle: function () { return api.setMuted(!muted); },
    muted: function () { return muted; },
    setVolume: function (v) { vol = Math.max(0, Math.min(1, +v || 0)); lsSet('bgm:' + cfg.key + ':vol', String(vol)); kick(); return vol; },
    volume: function () { return vol; },
    state: function () { return { want: want, playing: cur ? cur.name : null, paused: cur && cur.el ? cur.el.paused : true, muted: muted, unlocked: unlocked, volume: cur && cur.el ? cur.el.volume : 0 }; }
  };
  root.GameBGM = api;
})(typeof window !== 'undefined' ? window : this);
