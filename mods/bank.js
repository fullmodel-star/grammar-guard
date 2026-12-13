// 題庫增補。直接沿用題號作為存檔鍵，新增時保留既有代碼。
(function (root) {
  "use strict";
  const TG = root.TG || require("../engine.js");
  const db = typeof QDB !== "undefined" ? { QDB, QDB_GP } : require("../questions_db.js");
  const rows = db.QDB, gps = db.QDB_GP;
  if (rows.some(q => q.id === "b01dlg")) return;

  // 保留原來的題號；慣用搭配併入片語，分詞修飾名詞併入形容詞。
  const tags = {
    G14: [28, 29, 53, 57, 60, 85, 86, 87, 90, 149, 150],
    G03: [58, 113], G29: [129, 130, 175, 176], G07: [136]
  };
  for (const [gp, ids] of Object.entries(tags)) {
    for (const q of rows) {
      if (q.gp || !q.id.startsWith("o") || !ids.includes(Number(q.id.slice(1)))) continue;
      q.gp = gp;
      // 舊綜合題的等級比所屬文法點高時，對齊該點的最高級。
      q.lv = Math.min(q.lv, gps[gp].lvMax);
    }
  }
  gps.G14.name = "片語動詞與固定搭配";
  gps.G14.rule = "片語要整組記，留意搭配的動詞、介系詞和受詞位置。";
  gps.G29.name = "連綴動詞與分詞形容詞";

  // 每題三個選項，第一個為正解，作答時由引擎洗牌。提示不直接揭露正解。
  function add(code, lv, q, answers, e, h1, h2, ins) {
    const gp = "G" + code.slice(0, 2), k = code.slice(2);
    const o = answers.split("|");
    rows.push({
      id: "b" + code, gp, lv, k, t: gp === "G14" ? "p" : "g",
      q: k === "dlg" ? "A: " + q + "\nB: ___" : q,
      o, e, w: { [o[1]]: h1, [o[2]]: h2 }, ins, wb: false, src: null
    });
  }

  // 對話
  add("01dlg",1,"Are you ready?","Yes, I am.|Yes, I is.|Yes, I are.","回答自己的狀態，主詞 I 配 am。","is 配 he、she 或 it。","問句中的 you 換成 I，動詞也要跟著換。");
  add("02dlg",2,"Were the twins at home last night?","Yes, they were.|Yes, they are.|Yes, they was.","last night 表示過去，雙胞胎是兩個人，用 they were。","昨晚已經過去了。","they 是複數。");
  add("03dlg",1,"What does Kim do after school?","She plays chess.|She play chess.|She playing chess.","回答的是平常的習慣，主詞 She 後面的 play 加 s。","直述句沒有 does 幫忙，動詞要變化。","playing 前缺少 be 動詞。");
  add("04dlg",2,"How did Sam get here yesterday?","He took a bus.|He takes a bus.|He take a bus.","yesterday 指過去，take 的過去式是 took。","takes 是現在式。","答句沒有 did，動詞要用過去式。");
  add("05dlg",2,"What are the girls doing now?","They are skating.|They is skating.|They are skate.","現在進行式用 be 加 V-ing，they 配 are。","girls 不只一人。","現在正在做的動作要用 V-ing。");
  add("06dlg",5,"Must I finish the entire report today?","No, you don't have to.|No, you must to stop.|No, you don't must.","回答是否「必須」時，表示不必可用 don't have to。","must 後不能加 to。","must 本身是助動詞，不和 don't 連用。");
  add("07dlg",5,"Which route is less crowded, A or B?","A is far less crowded.|A is very less crowded.|A is the least crowded than B.","far 能加強比較級，far less crowded 表示人少得多。","一般不用 very 直接修飾比較級。","than 前應該使用比較級。");
  add("09dlg",5,"What did you decide to do?","I decided to stay.|I decided staying.|I decided stay.","decide 後接 to 加原形動詞，表示決定要做某事。","decide 後不能直接接動名詞。","decide 後不能直接接原形動詞。");
  add("11dlg",5,"How long has Leo lived here?","He has lived here since May.|He has lived here for May.|He lives here since May.","從五月一直住到現在，用現在完成式加 since 起點。","for 後接一段時間，May 是起點。","從過去持續到現在要用完成式。");
  add("13dlg",5,"Which jacket is yours?","The one whose zip is broken.|The one who zip is broken.|The one which zip is broken.","拉鍊屬於外套，whose 可表達物品的所屬關係。","who 指人，且沒有表達所屬關係。","which 不能直接放在名詞前表示所屬。");
  add("18dlg",3,"Was there any milk in the fridge?","Yes, there was.|Yes, there were.|Yes, there is.","milk 不可數，過去式用 there was。","milk 不是複數名詞。","問題問的是過去。");
  add("20dlg",1,"How often do you swim?","Twice a week.|At the pool.|With my sister.","How often 問頻率，twice a week 是一週兩次。","這是地點。","這是一起游泳的人。");
  add("27dlg",5,"Did you buy both books?","No, I bought neither of them.|No, I bought neither or them.|No, I bought neither of they.","兩本都沒買可用 neither of them，介系詞後接受格。","neither or 不是正確搭配。","介系詞後不能接主格。");
  add("28dlg",5,"When will you call me?","As soon as I arrive.|As soon as I will arrive.|As soon as I arriving.","as soon as 引導未來的時間子句，動詞用現在式。","時間子句裡用現在式表未來。","arriving 前面少了助動詞。");
  add("32dlg",5,"Do you know what time the shop opens?","I'm not sure when it opens.|I'm not sure when does it open.|I'm not sure when it open.","when 後是間接問句，用主詞 it 加動詞 opens。","間接問句不把助動詞移到主詞前。","it 作主詞，現在式動詞要變化。");
  add("34dlg",5,"Did your dad use to ride to work?","Yes, he used to cycle daily.|Yes, he used to cycled daily.|Yes, he use to cycle daily.","肯定句 used to 後接原形，表示以前的習慣。","used to 後的動詞不再變過去式。","答句沒有 did，use 要變過去式。");

  // 中翻英
  add("06trans",5,"你本來應該先問老師的。","You should have asked the teacher first.|You should asked the teacher first.|You should have ask the teacher first.","should have 加過去分詞表示本來應該做卻沒做。","should 後不能直接接過去式。","have 後面要用過去分詞。");
  add("07trans",5,"這條路比那條路窄得多。","This road is much narrower than that one.|This road is more narrower than that one.|This road is narrower that one.","much 加比較級表程度，than 引出比較對象。","不能同時用 more 和 -er。","比較對象前缺連接詞。");
  add("08trans",3,"她是班上跑得最快的學生。","She is the fastest runner in class.|She is the faster runner in class.|She is the most fastest runner in class.","全班中跑最快，用 the fastest。","全班比較要用最高級。","最高級標記用了一次就夠。");
  add("09trans",5,"我期待再次見到你。","I look forward to seeing you again.|I look forward to see you again.|I look forward seeing you again.","look forward to 裡的 to 是介系詞，後接動名詞。","這裡的 to 不是不定詞記號。","look forward 與動名詞之間少了介系詞。");
  add("11trans",5,"這是我第一次搭飛機。","This is the first time I have flown.|This is the first time I have flew.|This is the first time I am fly.","This is the first time 後用現在完成式，fly 的過去分詞是 flown。","flew 是過去式。","am 不能直接接原形動詞。");
  add("12trans",3,"這座橋建於去年。","This bridge was built last year.|This bridge built last year.|This bridge is built last year.","橋被建造，去年用過去式，被動寫成 was built。","橋是被建造的，需要被動語態。","last year 不能配現在式。");
  add("13trans",5,"我有一位會說日語的朋友。","I have a friend who speaks Japanese.|I have a friend which speaks Japanese.|I have a friend who speak Japanese.","先行詞 a friend 是一個人，用 who，動詞用 speaks。","which 通常指事物。","先行詞是單數，關係子句的動詞也要配合。");
  add("14trans",3,"請把它關掉。","Please turn it off.|Please turn off it.|Please turn it on.","turn off 的受詞是代名詞 it 時，要放在動詞與 off 之間。","代名詞不能放在這組片語最後。","turn on 是打開。");
  add("15trans",1,"我需要兩杯水。","I need two glasses of water.|I need two glass of water.|I need two glasses of waters.","water 不可數，兩杯要讓單位 glass 變成複數。","two 後的可數單位要用複數。","已有量詞，水本身不用加 s。");
  add("18trans",3,"昨晚桌上有兩份報紙。","There were two newspapers on the desk last night.|There was two newspapers on the desk last night.|There are two newspapers on the desk last night.","two newspapers 是複數，last night 指過去，所以用 were。","兩份報紙是複數。","昨晚不是現在。");
  add("19trans",1,"我們一起走路上學吧！","Let's walk to school!|Let's walking to school!|Let's to walk to school!","Let's 後面直接接原形動詞 walk。","Let's 後不用動名詞。","Let's 後不用加 to。");
  add("27trans",5,"她既會唱歌也會跳舞。","She can both sing and dance.|She can both sing or dance.|She can both sing and dancing.","both A and B 連接對稱成分，can 後兩個動詞都用原形。","both 要和表示並列的連接詞搭配。","前後的動詞形式要一致。");
  add("28trans",5,"除非下雨，否則我們會出去。","We'll go out unless it rains.|We'll go out unless it doesn't rain.|We'll go out unless it will rain.","unless 已經含否定意思，條件子句用現在式表未來。","再加否定會使意思相反。","條件子句不用 will 表示一般未來。");
  add("32trans",5,"我不知道他把鑰匙放在哪裡。","I don't know where he put the keys.|I don't know where did he put the keys.|I don't know where he puts the keys every day.","問過去一次放鑰匙的地點，間接問句用 where he put，put 的過去式不變。","間接問句要用直述句語序。","every day 多出了每天的意思。");
  add("34trans",5,"媽媽買了一把傘給我。","Mom bought an umbrella for me.|Mom bought an umbrella to me.|Mom bought I an umbrella.","替人買東西用 buy something for someone，也能說 buy someone something。","buy 表示替某人買時用另一個介系詞。","動詞後的人要用受格。");

  // 雙空格。選項以全形豎線分開，沿用題卡的雙格顯示與朗讀。
  add("01fill2",1,"I ___ six. My sisters ___ ten.","am｜are|is｜are|am｜is","I 配 am，sisters 是複數，配 are。","第一格的主詞是 I。","第二格的主詞不只一人。");
  add("06fill2",5,"The door may ___ locked, so we might ___ a key.","be｜need|is｜need|be｜needs","may 和 might 後面都要用原形動詞，包含 be 動詞。","第一格在助動詞後。","第二格前有 might，不要加 s。");
  add("07fill2",5,"The ___ you read, the ___ you learn.","more｜more|most｜more|more｜most","the 加比較級連用兩次，表示越讀越學得多。","第一格表示變化，不是極值。","第二格也要和第一格對稱。");
  add("09fill2",5,"She avoided ___ and offered ___ instead.","driving｜to walk|to drive｜to walk|driving｜walking","avoid 接動名詞，offer 接不定詞。","第一格跟在 avoid 後。","第二格跟在 offer 後。");
  add("10fill2",2,"We meet ___ noon ___ Fridays.","at｜on|in｜on|at｜in","中午是特定時刻用 at，星期幾用 on。","noon 是一個時間點。","Fridays 表示每週五。");
  add("11fill2",5,"Leo ___ here for years, but his sister ___ just arrived.","has lived｜has|have lived｜has|has lived｜have","Leo 與 his sister 都是第三人稱單數，兩個子句都用 has 加過去分詞。","第一個主詞是 Leo 一人。","第二個主詞是他的妹妹一人。");
  add("13fill2",5,"The nurse ___ helped me has a dog ___ loves to run.","who｜that|which｜that|who｜whose","nurse 指人用 who，dog 作第二個子句的主詞可用 that。","第一格前面是人。","whose 表示所屬，後面通常接名詞。");
  add("16fill2",1,"This is ___ bag. Please give it to ___.","my｜me|me｜me|my｜I","名詞前用所有格 my，介系詞 to 後用受格 me。","第一格修飾 bag。","第二格跟在介系詞後。");
  add("17fill2",1,"Mia has ___ cat and ___ orange fish.","a｜an|an｜an|a｜a","cat 開頭是子音，orange 開頭是母音，要分別用 a 和 an。","cat 的第一個音是子音。","看 orange 的第一個音，不看 fish。");
  add("18fill2",3,"Yesterday there ___ one egg. Now there ___ six.","was｜are|were｜are|was｜is","昨天一顆用 was，現在六顆用 are。","昨天只有一顆。","現在有六顆。");
  add("23fill2",2,"I don't ski, and Tom doesn't ___. We ___ go skiing.","either｜never|too｜never|either｜always","否定句的「也」用 either，兩人都不滑雪，所以用 never。","too 一般用在肯定句。","兩人都不滑雪，頻率不會是每次。");
  add("24fill2",2,"How ___ rice and how ___ apples do we need?","much｜many|many｜many|much｜much","rice 不可數用 much，apples 可數用 many。","米在此作不可數名詞。","apples 是複數。");
  add("27fill2",5,"Neither the coach ___ the players ___ ready.","nor｜are|or｜are|nor｜is","neither 和 nor 配對，動詞依較近的 players 用複數。","neither 的搭配錯了。","離動詞較近的主詞是複數。");
  add("28fill2",5,"If the bus ___ late tomorrow, we ___ a taxi.","is｜will take|will be｜will take|is｜takes","描述未來的真實條件，if 子句用現在式，主要子句可用 will。","if 子句用現在式就能表示未來。","we 不會配 takes。");
  add("32fill2",5,"Can you tell me where she ___ and what she ___?","works｜does|does work｜do|work｜does","兩個間接問句都用直述句語序，主詞 she 的動詞加 s 或 es。","第二格要注意 she 的人稱。","第一格主詞是 she。");
  add("34fill2",5,"I mailed a card ___ his address and baked a cake ___ him.","to｜for|for｜for|to｜to","寄送地址前用 to，替某人烤蛋糕用 for。","第一格表示寄送的目的地。","烤蛋糕是替對方做一件事。");

  // 句型轉換
  add("03trf",2,"They watch TV.","Max watches TV.|Max watch TV.|Max watchs TV.","Max 是一人，watch 結尾是 ch，所以加 es。","主詞改成第三人稱單數了。","ch 結尾只加 s 不夠。","把主詞改成 Max");
  add("06trf",5,"He can solve it.","Can he solve it?|Does he can solve it?|Can he solves it?","把 can 移到主詞前面，後面保留原形 solve。","已有助動詞，不再加 does。","助動詞後不用加 s。","改為一般疑問句");
  add("07trf",5,"My bike is cheaper than yours.","Your bike is more expensive than mine.|Your bike is less expensive than mine.|Your bike is expensiver than mine.","換比較方向後，便宜的反面是 more expensive。","比較方向顛倒了。","expensive 的比較級不用 -er。","用 expensive 改寫，意思不變");
  add("09trf",5,"May likes to paint.","May enjoys painting.|May enjoys to paint.|May enjoys paint.","enjoy 後接動名詞，paint 要變成 painting。","enjoy 後不用不定詞。","enjoy 後不能直接接原形。","改用 enjoy 表達同樣意思");
  add("11trf",5,"I started working here in 2020. I still work here.","I have worked here since 2020.|I have worked here for 2020.|I worked here since 2020.","從某年持續至今，用現在完成式與 since 加起點。","年份是起點，並非一段時間。","工作到現在仍在持續。","用現在完成式合併");
  add("13trf",5,"I saw a boy. His bike was red.","I saw a boy whose bike was red.|I saw a boy who bike was red.|I saw a boy which bike was red.","His 指男孩所有，合併時要用 whose 修飾 bike。","who 沒有表達所屬。","which 不能表示男孩的所有物。","用關係代名詞合成一句");
  add("18trf",3,"There are three buses.","Were there three buses?|Was there three buses?|Did there are three buses?","複數過去式用 were，改問句把 were 放句首。","three buses 是複數。","be 動詞的問句不用 did。","改為過去式的一般疑問句");
  add("21trf",1,"Ben eats meat.","Ben doesn't eat meat.|Ben don't eat meat.|Ben doesn't eats meat.","Ben 是第三人稱單數，用 doesn't，後面接原形 eat。","Ben 只有一個人。","動詞已經有助動詞幫忙了。","改為否定句");
  add("25trf",2,"We visit Grandma every week.","We will visit Grandma tomorrow.|We will visits Grandma tomorrow.|We will visiting Grandma tomorrow.","will 後接原形動詞 visit。","助動詞後面不加 s。","will 不直接接 V-ing。","改用 will 表達明天要去");
  add("27trf",5,"Both Tom and Lisa sing.","Not only Tom but also Lisa sings.|Not only Tom or Lisa sings.|Not only Tom but also Lisa sing.","not only 和 but also 配對，動詞配合較近的 Lisa。","缺少與 not only 配對的部分。","離動詞較近的 Lisa 是單數。","用 Not only 開頭，保留人名順序");
  add("28trf",5,"He was sick, so he stayed home.","Because he was sick, he stayed home.|Because he was sick, so he stayed home.|Because he stayed home, he was sick.","because 引出原因，主句直接說結果。","because 和 so 不用同時連接這兩個子句。","原因和結果放反了。","用 Because 開頭，意思不變");
  add("30trf",4,"The box is so heavy that I can't lift it.","The box is too heavy for me to lift.|The box is too heavy for me lift.|The box is too heavy for I to lift.","too 加形容詞後可接 for 加受格，再接 to 加原形。","lift 前少了不定詞記號。","for 後要用受格。","改成 too…to 句型");
  add("32trf",5,"Where did Jo go?","Do you know where Jo went?|Do you know where did Jo go?|Do you know where Jo go?","間接問句改用直述句語序，拿掉 did 後要保留過去式 went。","不要保留直接問句的倒裝。","原句問過去，動詞要變化。","改成 Do you know 開頭的間接問句");
  add("33trf",4,"Ella has finished.","Ella has finished, hasn't she?|Ella has finished, doesn't she?|Ella has finished, has she?","現在完成式已有助動詞 has，肯定陳述的一般確認問句用 hasn't she。","要沿用原本的助動詞。","此題要用前肯後否。","加上前肯後否的附加問句");
  add("35trf",4,"It is a beautiful day.","What a beautiful day!|What beautiful day!|What a day beautiful!","What 加 a、形容詞、單數可數名詞。","day 是單數可數名詞，缺冠詞。","形容詞要放在 day 前面。","改為 What 開頭的感嘆句");

  // 短文理解：選出最符合線索、語法正確的句子。
  add("01sit",1,"Mia is nine. Leo is nine, too. How old are they?","They are nine.|They is nine.|They are ten.","兩個人都是九歲，they 配 are。","主詞是兩個人。","再讀一次兩人的年齡。");
  add("06sit",5,"The sign says “No swimming.” Tim is at the lake. What is the rule?","He must not swim.|He doesn't have to swim.|He must not swims.","禁止游泳是 must not swim，不是沒有必要游泳。","不必和禁止不同。","助動詞後要接原形。");
  add("07sit",5,"A ticket costs $30. A pass costs $50. Compare the prices.","The pass is $20 more expensive.|The pass is $20 cheaper.|The pass is $20 most expensive.","50 減 30 是 20，通行證比票貴 20 元。","通行證價格比較高。","比較兩個價格要用比較級。");
  add("11sit",5,"Nina left for Japan on Monday. She is still there. Where is she now?","She has gone to Japan.|She has already returned home.|She have gone to Japan.","has gone to 表示去了某地還沒回來，符合 still there。","她仍然在日本。","主詞是第三人稱單數。");
  add("13sit",5,"Ben is a nurse. His sister is a pilot. Which sentence is true?","Ben is the nurse whose sister flies planes.|Ben is the pilot whose sister is a nurse.|Ben is the nurse who sister flies planes.","Ben 是護理師，飛行員是他的姊妹，所屬用 whose。","兩個人的工作放反了。","關係代名詞要表達所屬。");
  add("18sit",3,"Two cats were in the yard. One ran away. What is true now?","There is one cat left.|There are two cats left.|There are one cat left.","剩下一隻貓，單數用 there is。","有一隻已經離開。","注意剩下的數量。");
  add("22sit",2,"The bank is left of the café. The park is right of the café. Where is the café?","It's between the bank and the park.|It's under the bank.|It's right of the park.","銀行在左、公園在右，咖啡館夾在兩者之間，用 between A and B。","文章描述左右位置。","公園才在右邊。");
  add("26sit",4,"At eight I was washing dishes. The phone rang then. What was I doing when it rang?","I was washing dishes.|I was making a call.|I were washing dishes.","電話響時正在洗碗，過去進行式用 I was washing。","電話響並不表示我正在打電話。","I 的過去進行式要用單數 be 動詞。");
  add("27sit",5,"Jen loves music. Her brother does too. Which sentence matches?","Both Jen and her brother love music.|Neither Jen nor her brother loves music.|Both Jen and her brother loves music.","兩人都喜歡，用 both…and 連接兩個人，動詞用複數形式。","neither 表示兩者都不。","並列主詞有兩個人。");
  add("28sit",5,"The game starts at nine. We can play only if it stops raining. It is still raining at nine. Why can't we play?","Because it is still raining.|Because the game starts at ten.|Because the rain has stopped.","因為雨還沒停，所以不能開賽。because 後面接原因。","時間和文章不符。","雨還在下。");
  add("29sit",3,"The show lasted three hours. Jo fell asleep because she found it dull. How did Jo feel?","She was bored.|She was boring.|She was excited.","Jo 覺得無聊，用 bored，boring 表示令人無聊。","題目問 Jo 的感受。","dull 表示乏味。");
  add("31sit",4,"Ann wanted to go out. Her dad said yes. What happened?","He let her go out.|He let her to go out.|He made her stay home.","爸爸同意，let 後接受詞和原形動詞 go。","let 後的動詞不加 to。","爸爸同意了她的要求。");

  const kinds = ["fill2", "trans", "dlg", "trf", "sit"];
  TG.QK_CARD_OK.push(...kinds);
  // 傳統技能問答只會畫單空格，保留 choice。一般面板和營地才使用完整題卡。
  TG.QK_USE.panel = ["fill", ...kinds];
  TG.QK_USE.camp.push(...kinds);

  // 每四題保留一次應用機會，避開近期題號，沒有合適題目仍走原本的權重。
  const pick = TG.pickQuestion;
  TG.pickQuestion = function (src, lv, rng, wrong, recent, ctx) {
    if ((ctx?.use === "camp" || ctx?.use === "panel") && recent?.length) {
      const last = recent.slice(-3);
      if (last.length === 3 && last.every(id => !/^b\d\d/.test(id))) {
        const mixed = src.filter(q => kinds.includes(q.k) && (lv == null || q.lv === lv) && !recent.includes(q.id));
        if (mixed.length) return pick(mixed, lv, rng, wrong, recent, ctx);
      }
    }
    return pick(src, lv, rng, wrong, recent, ctx);
  };
})(typeof window !== "undefined" ? window : globalThis);
