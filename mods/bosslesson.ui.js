// 區域決戰：最後一次營地結束後暫停，挑戰可略過，不消耗題額或變更三星／掌握度。
(function () {
  "use strict";
  const U = window.TGUI, TG = window.TG;
  if (!U || !TG || !TG.STAGE_BOSS || !window.HTMLDialogElement) return;
  U.bossLesson = ["主詞配對", "時光線索", "找出錯字", "解凍排句", "雙重試煉"];
  const choose = (stem, choices, why) => ({ stem, choices, why, answer: choices[0] });
  const order = (stem, chunks, why) => ({ stem, chunks, why, answer: chunks.join(" ") });
  const bank = [
    [
      choose("My sister and I ___ ready.", ["are", "is", "am"], "我和姊姊是兩個人，合起來是 we，要用 are。"),
      choose("One of the guards ___ asleep.", ["is", "are", "am"], "主詞的中心是 one，指其中一人，搭配 is。"),
      choose("I ___ the last guard.", ["am", "is", "are"], "主詞是 I，現在式的 be 動詞用 am。")
    ], [
      choose("We ___ the bridge yesterday.", ["crossed", "cross", "will cross"], "yesterday 表示昨天已經發生的事，cross 加上 -ed。"),
      choose("Look! The tree ___ right now.", ["is moving", "moved", "will move"], "Look! 和 right now 都提醒你，樹正移動中。單數主詞用 is moving。"),
      choose("They ___ here last night.", ["were", "are", "will be"], "last night 表示過去，they 搭配 were。")
    ], [
      choose("Mia enjoys swim in the lake.", ["swim", "enjoys", "lake"], "enjoy 後面的動詞改為 -ing 形式。Mia enjoys swimming in the lake."),
      choose("Ben has ate his lunch.", ["ate", "has", "his"], "has 後面要用過去分詞。Ben has eaten his lunch."),
      choose("The guards were wait outside.", ["wait", "were", "guards"], "過去進行式是 was／were 加 V-ing。The guards were waiting outside.")
    ], [
      order("你知道鑰匙在哪裡嗎？", ["Do you know", "where", "the key", "is?"], "間接問句用直述句語序，where 後面先放主詞 the key，再放 is。"),
      order("這座塔是我爺爺蓋的。", ["This tower", "was built", "by", "my grandfather."], "被動語態用 be 加過去分詞，by 後面放執行動作的人。"),
      order("我想知道誰拿了地圖。", ["I wonder", "who", "took", "the map."], "who 在這裡當主詞，後面直接接動詞 took。")
    ], [
      choose("The king made us ___ the gate.", ["open", "to open", "opened"], "使役動詞 make 後接人，再接原形動詞。made us open 就是要我們打開。"),
      choose("I look forward to ___ you again.", ["seeing", "see", "saw"], "look forward to 的 to 是介系詞，後接動名詞 seeing。"),
      choose("The gate is too heavy for me ___ alone.", ["to lift", "lift", "lifting"], "too 加形容詞，再接 for 人 to 加原形動詞，表示太重而無法獨自抬起。")
    ]
  ];
  const style = document.createElement("style");
  style.textContent = `
    dialog.gg-lesson[open] {position:fixed;display:block;margin:auto;inset:0;width:min(440px,94vw);height:fit-content;max-height:92vh;max-height:92dvh;
      padding:18px;overflow:auto;background:#122038;color:#f5f7fd;border:1px solid #e4b767;border-radius:19px;
      text-align:left;font-size:16px;line-height:1.5;box-shadow:0 15px 60px #0009}
    dialog.gg-lesson::backdrop {background:#020711ca}
    .gg-lesson h2 {margin:0;color:#ffdb8c;font-size:20px}
    .gg-lesson p {margin:8px 0;color:#c7d9f1}
    .gg-lesson strong {display:block;margin:14px 0;font-size:22px;overflow-wrap:anywhere}
    .gg-lesson button {display:block;width:100%;min-height:46px;font-size:17px;margin-top:8px;color:white;
      background:#213957;border:1px solid #52718f;border-radius:10px;padding:9px}
    .gg-lesson button:focus-visible {outline:3px solid #f9cf82}
    .gg-lesson button[data-back] {background:none;border:none;color:#c7d9f1;font-size:15px}
    .gg-lesson button[data-next] {background:#ffdb8c;color:#201606;font-weight:700}
    .gg-lesson .gg-chunks button {display:inline-block;width:auto;margin-right:6px}
    .gg-lesson .gg-built {background:#0c1729;border-radius:8px;min-height:48px;padding:10px}
  `;
  document.head.appendChild(style);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  let active;
  function open(g) {
    const r = g.stage.r % 5, name = TG.ENEMIES[g.stage.bossType].name;
    const rounds = r === 4 ? [pick(bank[4]), pick(bank[3])] : [pick(bank[r])];
    const pct = 10 / rounds.length;
    const dlg = document.createElement("dialog");
    dlg.className = "gg-lesson co-ov"; // 手機返回鍵沿用教學卡的 data-co 處理
    dlg.setAttribute("aria-labelledby", "gg-lesson-title");
    const esc = U.esc;
    let i = 0;
    function close() {
      if (active !== close) return;
      active = null;
      dlg.close();
      dlg.remove();
      if (g === U.G) U.hold(false);
    }
    function paint() {
      const q = rounds[i], items = shuffle(q.chunks || q.choices);
      if (q.chunks && items.join(" ") === q.answer) items.reverse();
      const prompt = q.chunks ? "依序點選，組成英文句子" : r === 2 ? "哪一個字用錯了？" : "選出適合空格的答案";
      const header = '<h2 id="gg-lesson-title" tabindex="-1">' + esc(name) + ' · ' + U.bossLesson[r] +
        (rounds.length > 1 ? " " + (i + 1) + "／2" : "") + '</h2>';
      dlg.innerHTML = header + '<p>遊戲暫停 · 答對可降低魔王血量 ' + pct + '%</p><b>' + prompt +
        '</b><strong>' + esc(q.stem) + '</strong>' + (q.chunks ? '<div class="gg-built" aria-live="polite">等待排句</div>' : '') +
        '<div class="' + (q.chunks ? 'gg-chunks' : '') + '">' +
        items.map((v, k) => '<button data-pick="' + k + '">' + esc(v) + '</button>').join("") + '</div>' +
        (q.chunks ? '<button data-undo disabled>回上一步</button>' : '') +
        '<button data-back data-co>略過挑戰，回到戰場</button>';
      const built = [];
      function answer(value) {
        const ok = value === q.answer;
        if (ok) g.bossLessonPct += pct;
        U.beep(ok ? 880 : 180, .15, "sine", .04);
        const full = q.chunks ? q.answer : r === 2 ? "錯字為 " + q.answer : q.stem.replace("___", q.answer);
        dlg.innerHTML = header + '<p>' + (ok ? "答對了！" : "你選了「" + esc(value) + "」") +
          '</p><strong>' + esc(full) + '</strong><p>' + esc(q.why) + '</p><b>' +
          (g.bossLessonPct ? "魔王血量降低 " + g.bossLessonPct + "%" : "魔王血量不變") +
          '</b><button data-next data-co>' + (i + 1 < rounds.length ? "下一道試煉" : "回到戰場") + '</button>';
        dlg.querySelector("h2").focus();
      }
      const buttons = dlg.querySelectorAll("[data-pick]");
      const update = () => {
        dlg.querySelector(".gg-built").textContent = built.map(k => items[k]).join(" ") || "等待排句";
        dlg.querySelector("[data-undo]").disabled = !built.length;
        buttons.forEach((btn, k) => { btn.disabled = built.includes(k); });
      };
      if (q.chunks) dlg.querySelector("[data-undo]").onclick = () => { built.pop(); update(); };
      buttons.forEach((btn, k) => { btn.onclick = () => {
        if (!q.chunks) return answer(items[k]);
        built.push(k);
        if (built.length === items.length) answer(built.map(j => items[j]).join(" "));
        else update();
      }; });
      dlg.querySelector("h2").focus();
      dlg.scrollTop = 0;
    }
    dlg.onclick = ev => {
      if (ev.target.hasAttribute("data-back")) close();
      else if (ev.target.hasAttribute("data-next")) { if (++i < rounds.length) paint(); else close(); }
    };
    dlg.oncancel = ev => { ev.preventDefault(); close(); };
    dlg.onkeydown = ev => ev.stopPropagation();
    g.bossLessonPct = 0;
    active = close;
    document.body.appendChild(dlg);
    try { paint(); dlg.showModal(); U.hold(true); }
    catch (err) { close(); throw err; }
  }
  U.add("start", () => { if (active) active(); });
  U.add("frame", g => {
    if (!g.stage?.boss || g.over || g.waveActive || g.wave + 1 !== g.maxWave || g.bossLessonPct !== undefined ||
        U.sheetMode || U.held || TG.campDue(g) || active) return;
    open(g);
  });
})();
