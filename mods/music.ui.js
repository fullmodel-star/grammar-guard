// 畫面端：背景音樂（2026-12-02）。播放器＝根目錄 game-bgm.js（共用母版原樣複製，不要改；要改先改 04_管理工具\14_遊戲配樂\game-bgm.js）
// 曲子由 _music/score.py 產生在 assets/bgm/（全部原創、程式合成）。
// 情境：map＝主選單／世界地圖／簡報／各收藏畫面；battle＝守城戰鬥；boss＝這一局魔王上場之後（直到結算）；result＝結算／全破紀念。
// 音樂開關和「音效」開關（S.muted：合成音效）、「朗讀」開關（S.mods.ui.speechOff：英文朗讀，12-07 分出來）三個分開；音樂記在 localStorage「bgm:grammar-guard:muted」。
// 開關鈕放三處：主選單設定列（音效鈕旁）、世界地圖頂列、戰鬥中的暫停選單——都不在塔防地圖上，不擋操作。
(function () {
  "use strict";
  if (!window.GameBGM || !window.TGUI) return;   // 播放器沒載到就安靜略過，遊戲照玩
  var BGM = window.GameBGM;
  BGM.init({ key: "grammar-guard", tracks: { map: "assets/bgm/map.mp3", battle: "assets/bgm/battle.mp3", boss: "assets/bgm/boss.mp3", result: "assets/bgm/result.mp3" } });

  var css = document.createElement("style");
  css.textContent = ".bgm-btn{min-width:44px;min-height:44px;border-radius:10px;border:1px solid #4b6478;background:#111a2a;color:#eef2fa;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:0;padding:2px 6px;line-height:1.1;cursor:pointer;font:inherit}" +
    ".bgm-btn .em{font-size:18px}.bgm-btn small{font-size:10px;color:#a7c0ae;font-weight:700}" +
    ".wm-top .bgm-btn{border-color:#E1B86A;background:#1B3545;flex:none}" +
    ".pz-row .bgm-btn{width:100%;min-height:48px;flex-direction:row;gap:8px;font-size:15px;font-weight:900;border-radius:12px;background:linear-gradient(#26384f,#172539);box-shadow:0 3px 0 #0a1222}" +
    ".pz-row .bgm-btn .em{font-size:20px}.pz-row #bQuit{grid-column:1/-1}.pz-row.bgm-has{grid-template-columns:repeat(3,1fr)}.pz-row.bgm-has .pz-btn,.pz-row.bgm-has .bgm-btn{font-size:14px;gap:4px;padding:0 4px}.pz-row.bgm-has .pz-btn svg{width:20px;height:20px}.pz-row.bgm-has .bgm-btn .em{font-size:17px}";
  document.head.appendChild(css);

  function label(b, long) {
    var m = BGM.muted();
    b.innerHTML = '<span class="em" aria-hidden="true">' + (m ? "🔇" : "🔊") + "</span>" + (long ? "<span>音樂" + (m ? "關" : "開") + "</span>" : "<small>音樂</small>");
    b.setAttribute("aria-label", m ? "背景音樂：關（點一下打開）" : "背景音樂：開（點一下關掉）");
    b.setAttribute("aria-pressed", m ? "false" : "true");
    b.title = m ? "背景音樂關" : "背景音樂開";
  }
  function refreshAll() { document.querySelectorAll(".bgm-btn").forEach(function (b) { label(b, b.dataset.long === "1"); }); }
  function makeBtn(id, long) {
    var b = document.createElement("button"); b.type = "button"; b.className = "bgm-btn"; b.id = id; if (long) b.dataset.long = "1";
    b.addEventListener("click", function (e) { e.stopPropagation(); BGM.toggle(); refreshAll(); tick(); });
    label(b, long); return b;
  }

  // 主選單：音效、朗讀鈕後面
  var mm = document.getElementById("bSpeechMenu") || document.getElementById("bMuteMenu");
  if (mm && !document.getElementById("bMusicMenu")) mm.insertAdjacentElement("afterend", makeBtn("bMusicMenu", false));
  // 世界地圖頂列最右邊
  var wt = document.querySelector("#ovWorld .wm-top");
  if (wt && !document.getElementById("bMusicWorld")) wt.appendChild(makeBtn("bMusicWorld", false));
  // 暫停選單每次重畫（confirmLeave）→ 看到 #bMute2 就在它後面補一顆
  function patchPause() {
    var m2 = document.getElementById("bSpeech2") || document.getElementById("bMute2");
    if (m2 && !document.getElementById("bMusic2")) { m2.insertAdjacentElement("afterend", makeBtn("bMusic2", true)); if (m2.parentNode) m2.parentNode.classList.add("bgm-has"); }
  }
  TGUI.add("pause", patchPause);   // 12-08 程式整理：暫停選單畫好時 index.html 會通知，不再監看整頁

  // 依畫面決定情境（輪詢：index.html 的 show() 是區域函式，掛不到；0.3 秒一次很便宜）
  var bossOf = null;   // 這一局（G 物件）魔王已經上場過 → 一直放魔王曲到結算
  function vis(id) { var e = document.getElementById(id); return !!(e && !e.classList.contains("hide")); }
  function scene() {
    if (vis("ovEnd") || vis("ovFinale")) return "result";
    var G = TGUI.G;
    if (G && !vis("ovMenu") && !vis("ovWorld") && !vis("ovBrief")) {
      if (bossOf === G) return "boss";
      if (!G.over && window.TG && TG.bossOnField && TG.bossOnField(G)) { if (G.stage) bossOf = G; return "boss"; }   // 無盡模式：魔王在場才放，不黏住
      return "battle";
    }
    return "map";
  }
  var last = null;
  function tick() { var sc = scene(); if (sc !== last || BGM.state().want !== sc) { last = sc; BGM.play(sc); } }
  TGUI.add("start", function () { bossOf = null; tick(); });
  // 12-08 程式整理：改成事件觸發（畫面切換、結算、放棄、暫停），戰鬥中魔王登場靠每格畫面的 frame 掛勾每 0.3 秒看一次；閒置時完全不跑
  ["screen", "end", "leave", "pause", "sheet"].forEach(function (k) { TGUI.add(k, function () { tick(); }); });
  var fT = 0; TGUI.add("frame", function (G, run, dt) { fT += dt || 0; if (fT >= 0.3) { fT = 0; tick(); } });
  tick();
  window.TGMusic = { scene: scene, tick: tick };   // 測試用
})();
