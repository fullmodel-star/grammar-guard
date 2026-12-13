// 遷移練習：同一文法點換情境，讓玩家自行寫出答案。題序也是本機紀錄的索引，請在各組末尾追加。
(function () {
  "use strict";
  const item = (q, zh, answer, why, hint) => ({ q, zh, answer, why, hint });
  window.TGTransfer5 = {
    G01: [
      item("The castle gates ___ open now. (be)", "城門現在都開著。", "are", "主詞 gates 是複數，現在式搭配 are。", "看清楚主詞的最後一個字。"),
      item("I ___ the team leader today. (be)", "我今天是隊長。", "am", "主詞是 I，現在式的 be 動詞用 am。", "第一人稱單數有專用的形式。"),
      item("The key to the towers ___ here now. (be)", "通往各座塔的鑰匙現在在這裡。", "is", "主詞的核心是單數 key，後面的 towers 不影響動詞。", "找出在這裡的是鑰匙還是塔。")
    ],
    G02: [
      item("Our camp ___ quiet last night. (be)", "昨晚我們的營地很安靜。", "was", "last night 表示過去，camp 是單數，搭配 was。", "先找時間，再看營地有幾個。"),
      item("You ___ at the library yesterday. (be)", "你昨天在圖書館。", "were", "即使只對一個人說話，you 的過去式也搭配 were。", "主詞是第二人稱，時間是昨天。")
    ],
    G03: [
      item("My sister ___ the map every night. (study)", "我姊姊每晚都研究地圖。", "studies", "sister 是單數，study 的 y 前是子音，改成 ies。", "注意動詞結尾的 y 前面是什麼字母。"),
      item("The fox ___ the road every morning. (watch)", "火狐每天早晨都守望這條路。", "watches", "一隻狐狸的習慣動作用現在式，watch 結尾是 ch，要加 es。", "主詞只有一隻，動詞以 ch 結尾。")
    ],
    G04: [
      item("We ___ a hidden path yesterday. (find)", "我們昨天發現了一條隱藏的小路。", "found", "yesterday 表示過去，find 的過去式是不規則的 found。", "昨天已經做完了，這個動詞不能直接加 ed。"),
      item("The bus ___ here ten minutes ago. (stop)", "公車十分鐘前停在這裡。", "stopped", "ago 表示過去。stop 要重複字尾 p 再加 ed。", "短母音後面只有一個子音，留意拼字。")
    ],
    G05: [
      item("Look! The dragon is ___ over the lake. (fly)", "看！巨龍正在湖面上飛翔。", "flying", "is 後面接現在分詞。fly 保留 y，直接加 ing。", "這是眼前正在發生的動作。"),
      item("We are ___ a cake right now. (make)", "我們現在正在做蛋糕。", "making", "are 後接現在分詞。make 去掉不發音的 e 再加 ing。", "注意動詞字尾不發音的 e。")
    ],
    G06: [
      item("The wolf can ___ very far. (jump)", "這隻狼能跳得非常遠。", "jump", "can 是助動詞，後面用原形 jump。", "看看動詞前面已經有哪個助動詞。"),
      item("Every player must ___ a helmet. (wear)", "每位玩家都必須戴頭盔。", "wear", "must 後面接原形 wear，即使主詞是單數也一樣。", "表示必須的助動詞後要用哪一種形式？")
    ],
    G07: [
      item("This shield is ___ than mine. (heavy)", "這面盾牌比我的重。", "heavier", "than 表示比較，heavy 的 y 改成 i 再加 er。", "盾牌有兩面，注意形容詞的字尾。"),
      item("The forest trail is ___ than the main road. (dangerous)", "森林小徑比大路危險。", "more dangerous", "dangerous 是多音節形容詞，前面加 more 表示更危險。", "這個長形容詞的比較級要用兩個字。")
    ],
    G08: [
      item("Who is the ___ runner on our team? (fast)", "我們隊上誰跑得最快？", "fastest", "比較全隊，fast 用最高級 fastest。", "要選出全隊第一名。"),
      item("This is the ___ painting in the hall. (beautiful)", "這是大廳裡最美的畫。", "most beautiful", "在所有畫中選出最美的一幅，beautiful 前面加 most。", "句中已經有 the，空格要填兩個字。")
    ],
    G09: [
      item("The children enjoy ___ stories. (read)", "孩子們喜歡讀故事。", "reading", "enjoy 後面接動名詞 reading。", "回想 enjoy 後接動名詞還是不定詞。"),
      item("We decided ___ the tower before sunset. (leave)", "我們決定在日落前離開高塔。", "to leave", "decide 後面用不定詞 to leave 表示決定做的事。", "把決定要做的動作填成兩個字。")
    ],
    G10: [
      item("The match starts ___ six o'clock. (in / on / at)", "比賽在六點開始。", "at", "六點是明確的時刻，前面用 at。", "判斷這是時刻、日期還是月份。"),
      item("We train ___ Friday mornings. (in / on / at)", "我們在每週五早上訓練。", "on", "指定星期五的早上，要用 on。", "這裡有指定星期幾。"),
      item("The festival takes place ___ July. (in / on / at)", "慶典在七月舉行。", "in", "只提月份，July 前面用 in。", "這個時間涵蓋一整個月。")
    ],
    G11: [
      item("I have already ___ my lunch. (eat)", "我已經吃過午餐了。", "eaten", "have 後面要用過去分詞。eat 的三態是 eat、ate、eaten。", "現在完成式需要動詞三態中的第三個。"),
      item("Mia has never ___ snow. (see)", "米亞從沒見過雪。", "seen", "has never 後面接過去分詞 seen，表示到現在都沒有這項經驗。", "有 never 也不會改變完成式的動詞形式。")
    ],
    G12: [
      item("This bridge was ___ by the villagers. (build)", "這座橋是村民建的。", "built", "橋是被建造的，was 後接 build 的過去分詞 built。", "想想橋是做事的一方，還是接受動作的一方。"),
      item("The flags are ___ by hand. (make)", "這些旗子是手工製作的。", "made", "旗子是被製作的，現在式被動語態用 are made。", "be 動詞已經有了，還缺哪種動詞形式？")
    ],
    G13: [
      item("Our coach, ___ lives nearby, walks to school.", "我們的教練住在附近，走路來學校。", "who", "逗號中補充說明的是人，且關係代名詞作主詞，用 who。", "找出住在附近的是誰。注意前後的逗號。"),
      item("This map, ___ shows every bridge, is useful.", "這張地圖標出了每一座橋，很實用。", "which", "逗號中補充說明 map 這個物品，用 which，不能用 that。", "補充說明的對象是物品，前面還有逗號。")
    ],
    G14: [
      item("Please turn ___ the lights before you leave. (on / off)", "離開前請把燈關掉。", "off", "turn off 表示關掉電器，離開前要關燈。", "看中文要把燈打開還是關掉。"),
      item("Can you look ___ my dog while I am away? (after / for)", "我不在時，你能照顧我的狗嗎？", "after", "look after 表示照顧，look for 則表示尋找。", "狗沒有走失，主人需要有人照料牠。")
    ],
    G15: [
      item("Three ___ are playing outside. (child)", "三個孩子在外面玩。", "children", "three 後接複數。child 的不規則複數是 children。", "這個名詞變複數不能直接加 s。"),
      item("We have too much ___ tonight. (homework)", "我們今晚的回家作業太多了。", "homework", "homework 是不可數名詞，搭配 much，不加 s。", "想想英文裡的作業能不能直接數。")
    ],
    G16: [
      item("The teacher gave ___ a new book. (I)", "老師給了我一本新書。", "me", "接受書的人是受詞，I 要改成 me。", "誰給書，誰收到書？"),
      item("That red backpack is ___. (she)", "那個紅色背包是她的。", "hers", "空格後沒有名詞，hers 可以單獨表示她的背包。", "這裡要用能單獨出現的所有格代名詞。"),
      item("Ben made the kite by ___. (he)", "班獨自做了這個風箏。", "himself", "by 加反身代名詞表示獨自完成。Ben 對應 himself。", "做風箏的人和獨自完成的人是同一個。")
    ],
    G17: [
      item("We waited for ___ hour. (a / an)", "我們等了一個小時。", "an", "hour 的 h 不發音，開頭是母音，所以用 an。", "把 hour 唸出來，聽第一個音。"),
      item("___ stars over there are bright. (this / these / that / those)", "遠處那些星星很亮。", "Those", "over there 指遠處，stars 是複數，所以用 Those。", "同時考慮遠近與數量。")
    ],
    G18: [
      item("There ___ a coin on the floor now. (be)", "現在地板上有一枚金幣。", "is", "a coin 是單數，現在式用 There is。", "數一數地板上的金幣。"),
      item("There ___ two owls in the tree now. (be)", "現在樹上有兩隻貓頭鷹。", "are", "two owls 是複數，現在式用 There are。", "決定動詞形式的是後面的名詞。")
    ],
    G19: [
      item("Please ___ the gate slowly. (open)", "請慢慢打開門。", "open", "用祈使句請人做事，please 後面直接用原形 open。", "這是請求，沒有寫出主詞。"),
      item("Let's ___ a team! (form)", "我們組一隊吧！", "form", "Let's 後面接原形 form，表示邀請大家一起做。", "這是一句邀請，不需要再加 to。")
    ],
    G20: [
      item("___ is the treasure? Under the tree. (who / where / why)", "寶藏在哪裡？在樹下。", "Where", "回答的是地點，所以用 Where 提問。", "看回答是在說人、地方還是原因。"),
      item("___ did you stop? Because I was tired. (who / when / why)", "你為什麼停下來？因為我累了。", "Why", "Because 引出原因，問題用 Why。", "注意回答開頭的連接詞。")
    ],
    G21: [
      item("___ your brother play chess every day? (do / does / did)", "你弟弟每天都下棋嗎？", "Does", "every day 表示習慣。your brother 是第三人稱單數，用 Does 提問。", "找出主詞的人稱與時態。"),
      item("Nina did not ___ the bell yesterday. (hear)", "妮娜昨天沒有聽到鐘聲。", "hear", "did 已經表示過去，後面用原形 hear。", "句子中已經有一個字負責表達過去。")
    ],
    G22: [
      item("The shop is ___ the bank and the park. (between / under)", "商店在銀行和公園之間。", "between", "between A and B 表示在兩個地點之間。", "兩個地點由 and 連接。"),
      item("My seat is next ___ the window.", "我的座位就在窗戶旁邊。", "to", "next to 是表示緊鄰的固定搭配。", "把表示旁邊的兩字片語補完整。")
    ],
    G23: [
      item("Kai loves music, and I do, ___. (too / either)", "凱喜歡音樂，我也喜歡。", "too", "肯定句的句尾用 too 表示也。", "先判斷這句話有沒有否定。"),
      item("I can't swim, and Sam can't, ___. (too / either)", "我不會游泳，山姆也不會。", "either", "兩人都不會游泳，否定句的句尾用 either。", "注意兩次出現的 can't。")
    ],
    G24: [
      item("How ___ arrows are left? (much / many)", "還剩多少支箭？", "many", "arrows 是能一支一支數的複數名詞，搭配 many。", "想一想箭能不能直接計數。"),
      item("How ___ water do we need? (much / many)", "我們需要多少水？", "much", "water 是不可數名詞，問水量用 How much。", "這裡問的是水量，沒有提幾瓶。")
    ],
    G25: [
      item("We will ___ the island tomorrow. (visit)", "明天我們會造訪那座島。", "visit", "will 已經表達未來，後面用原形 visit。", "看看明天的動作前面有哪個助動詞。"),
      item("Mia ___ going to paint a flag tomorrow. (be)", "米亞打算明天畫一面旗子。", "is", "be going to 表示計畫，Mia 是單數，搭配 is。", "計畫做這件事的是一個人。")
    ],
    G26: [
      item("At eight last night, I was ___ a letter. (write)", "昨晚八點我正在寫信。", "writing", "過去某一刻正在做的動作，用 was 加現在分詞。write 去 e 加 ing。", "was 已經表示過去，動作當時仍在進行。"),
      item("The guards ___ sleeping when the bell rang. (be)", "鐘響時，守衛們正在睡覺。", "were", "rang 表示過去，guards 是複數，所以用 were sleeping。", "找出鐘響的時間和睡覺的人數。")
    ],
    G27: [
      item("The bag is small ___ heavy. (but / so)", "這個袋子很小卻很重。", "but", "小卻很重，前後帶有轉折，用 but。", "前後兩項是因果關係，還是出乎預期？"),
      item("She plays not only the piano ___ also the drums.", "她不只會彈鋼琴，還會打鼓。", "but", "not only A but also B 連接兩種樂器。", "這裡要補齊「不只……還……」的固定搭配。")
    ],
    G28: [
      item("If it ___ tomorrow, we will stay home. (rain)", "如果明天下雨，我們就會待在家。", "rains", "表示未來可能發生的條件時，if 子句用現在式，it 搭配 rains。", "主句已有 will，條件子句要用哪個時態？"),
      item("I will call you when the train ___. (arrive)", "火車到站時，我會打電話給你。", "arrives", "when 引導未來時間子句時用現在式，單數 train 搭配 arrives。", "這裡的 when 表示某件事發生時。")
    ],
    G29: [
      item("The soup smells ___. (good / well)", "這碗湯聞起來很香。", "good", "smells 是連綴動詞，後面用形容詞 good 描述湯。", "空格在形容湯的味道。"),
      item("The children were ___ about the trip. (excited / exciting)", "孩子們對這趟旅行感到興奮。", "excited", "孩子感受到興奮，選 excited。exciting 表示令人興奮。", "判斷主詞是在感受情緒，還是引起情緒。")
    ],
    G30: [
      item("It takes me ten minutes ___ to school. (walk)", "我走路到學校要花十分鐘。", "to walk", "It takes 加人、時間，再接不定詞 to walk 說明做什麼。", "用兩個字寫出花時間做的動作。"),
      item("The box is ___ heavy for me to lift. (too / so)", "這個箱子太重了，我搬不起來。", "too", "too 加形容詞再接 for me to lift，表示重到我搬不起來。", "結尾是 to lift，後面沒有完整子句。")
    ],
    G31: [
      item("Our coach made us ___ another lap. (run)", "教練叫我們再跑一圈。", "run", "主動句的 make 加人再接原形動詞，所以用 run。", "made 後面已經有執行動作的人。"),
      item("I heard someone ___ outside my tent. (sing, 動作正在進行)", "我聽見有人正在我的帳篷外唱歌。", "singing", "強調當時聽見正在進行的動作，用 heard someone singing。", "想像你剛好聽到歌曲中間的一段。")
    ],
    G32: [
      item("Do you know where ___? (he lives / does he live)", "你知道他住在哪裡嗎？", "he lives", "where 後是間接問句，用主詞在前的直述句語序 he lives。", "最外層已經用 Do you know 提問。"),
      item("Please tell me what time ___. (it is / is it)", "請告訴我現在幾點。", "it is", "問時間的句子放在 tell me 後面，要用直述句語序 it is。", "先找子句的主詞，再安排 be 動詞。")
    ],
    G33: [
      item("You aren't tired, ___ you? (be)", "你不累，對吧？", "are", "前面是否定的 aren't，後面用肯定的 are you。", "前面已經有否定，後面的語氣要相反。"),
      item("Lily didn't miss the bus, ___ she? (do / does / did)", "莉莉沒有錯過公車，對吧？", "did", "didn't 表示過去的否定，附加問句用肯定的 did she。", "保留前面的時態，拿掉否定。")
    ],
    G34: [
      item("I gave the key ___ my brother. (to / for)", "我把鑰匙交給了弟弟。", "to", "give 先接物品，再用 to 引出收到物品的人。", "鑰匙從一個人交到另一個人手上。"),
      item("We used to ___ near the sea. (live)", "我們以前住在海邊。", "live", "used to 表示以前的習慣或狀態，後面接原形 live。", "這裡說的是過去的情況，並非習慣於某事。")
    ],
    G35: [
      item("___ a bright star it is! (What / How)", "這顆星星真亮啊！", "What", "a bright star 是名詞片語，感嘆句用 What 開頭。", "看看空格後面有沒有冠詞和名詞。"),
      item("___ quickly the fox runs! (What / How)", "這隻狐狸跑得真快啊！", "How", "強調副詞 quickly，用 How 引出感嘆句。", "這句強調的是跑的速度。")
    ]
  };
})();
