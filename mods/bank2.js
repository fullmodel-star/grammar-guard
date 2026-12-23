// 每個文法點兩組規則、每組兩個不同情境。組內共用錯因，不共用題號。
// A/B 是永久題組代碼，分組內既有題目的順序不可變更。
(function () {
  "use strict";
  const rows = typeof QDB !== "undefined" ? QDB : require("../questions_db.js").QDB;
  if (rows.some(q => q.id === "b01A1")) return;
  const types = { d: "dlg", s: "sit", z: "trans", t: "trf", f: "fill2" };
  // 素材格式為 [題型, 題幹, 選項模板, 改寫指令]；模板的括號依序列出正解與兩個干擾項。
  function pair(code, lv, rule, hint1, hint2, a, b) {
    const gp = "G" + code.slice(0, 2), sk = gp + ".context" + code.slice(2);
    [a, b].forEach(([type, prompt, pattern, ins], index) => {
      const k = types[type];
      const o = [0, 1, 2].map(i => pattern.replace(/\[([^\]]+)\]/g, (_, list) => list.split("|")[i]));
      rows.push({
        id: "b" + code + (index + 1), gp, sk, lv, k, wb: false, src: null,
        t: gp === "G14" ? "p" : "g", ins, o,
        q: k === "dlg" ? "A: " + prompt + "\nB: ___" : prompt,
        e: rule, w: { [o[1]]: hint1, [o[2]]: hint2 }
      });
    });
  }

  // 主詞一致、時間與動作
  pair("01A",1,"代替單數物品用 it，現在式配 is。","are 通常配複數。","am 只能配 I。",
    ["d","Is the music room open?","Yes, it [is|are|am]."],
    ["s","I have a kite. It looks like a bird. What does it look like?","It [is|are|am] like a bird."]);
  pair("01B",1,"兩人是複數，they 要配 are。","is 表示單數。","原形 be 不能單獨當這裡的現在式。",
    ["d","Are your parents at the game?","Yes, they [are|is|be]."],
    ["s","Kai is on the team. Mia is too. Who is on the team?","They [are|is|be] both on the team."]);
  pair("02A",2,"yesterday 和 last 表示過去，單數地點用 was。","複數才用 were。","注意不是問現在。",
    ["d","Was the bakery busy yesterday?","Yes, it [was|were|is]."],
    ["s","The park closed last Sunday for repairs. Was it open that day?","It [was|were|is] closed."]);
  pair("02B",3,"過去的複數主詞用 were，否定縮寫 weren't。","wasn't 配單數。","aren't 說的是現在。",
    ["d","Were your friends at school yesterday?","No, they [weren't|wasn't|aren't]."],
    ["s","All the seats were taken last night. Were any seats free then?","No, they [weren't|wasn't|aren't] free."]);
  pair("03A",1,"第三人稱單數習慣動作用動詞加 s。","這裡不是複數主詞。","動詞加 ing 前少了 be。",
    ["z","我哥哥每天騎腳踏車。","My brother [rides|ride|riding] a bike every day."],
    ["t","I read before bed.","Sara [reads|read|reading] before bed.","主詞改 Sara，維持現在簡單式"]);
  pair("03B",2,"子音加 y 結尾，第三人稱單數把 y 改成 ies。","不能直接加 s。","主詞是單數，動詞要變化。",
    ["z","她每晚研讀歷史。","She [studies|studys|study] history every night."],
    ["t","We carry lunch boxes.","Jim [carries|carrys|carry] lunch boxes.","主詞改 Jim，保留現在式"]);
  pair("04A",2,"明確的過去時間用過去式，規則動詞加 ed。","這是現在式。","此處沒有助動詞，不能只寫原形。",
    ["z","阿姨昨天洗了車。","My aunt [washed|washes|wash] the car yesterday."],
    ["t","Sue visits Dad every week.","Sue [visited|visits|visit] Dad yesterday.","把 every week 改為 yesterday，調整動詞"]);
  pair("04B",3,"不規則過去式要個別記，不能直接加 ed。","這個動詞不是規則變化。","過去分詞不能單獨作過去式。",
    ["z","我昨晚寫了一首詩。","I [wrote|writed|written] a poem last night."],
    ["t","They see a rainbow.","They [saw|seed|seen] a rainbow.","改成一般過去式"]);
  pair("05A",2,"現在正在做的事用 be 加 V-ing，複數用 are。","少了 be 動詞。","現在進行式的動詞要加 ing。",
    ["z","他們正在客廳跳舞。","They [are dancing|dancing|are dance] in the living room."],
    ["t","We cook dinner.","We [are cooking|cooking|are cook] dinner.","改為現在進行式"]);
  pair("05B",3,"單音節短母音後只有一個子音時，這兩題要重複字尾子音再加 ing。","少寫了一個字尾子音。","主詞只有一人。",
    ["z","他正在河裡游泳。","He [is swimming|is swiming|are swimming] in the river."],
    ["t","Amy runs home.","Amy [is running|is runing|are running] home.","改為現在進行式"]);
  pair("06A",2,"can 表能力，後面接原形動詞。","有助動詞就不用加 s。","can 後不加 to。",
    ["d","Can your sister play the violin?","Yes, she can [play|plays|to play] it well."],
    ["s","Dan knows how to sail. He won a race. What can he do?","He can [sail|sails|to sail] a boat."]);
  pair("06B",5,"might have 加過去分詞，表示對過去情況的猜測。","have 後不是接一般過去式。","助動詞之後要用原形 have。",
    ["d","Why is May late? Could she have taken the wrong train?","She might [have taken|have took|has taken] the wrong train."],
    ["s","Leo isn't at his desk. His bag is gone. What might have happened?","He might [have gone|have went|has gone] home."]);
  pair("07A",2,"兩者比較，短形容詞加 er，後接 than。","比較兩者不是最高級。","不能重複使用 more 和 er。",
    ["f","My dog is ___ ___ your dog.","[taller｜than|tallest｜than|more taller｜than]"],
    ["z","這個房間比我的小。","This room is [smaller|smallest|more smaller] than mine."]);
  pair("07B",5,"much 可以加強比較級，than 帶出對象。","very 不能直接修飾這個比較級。","比較級不能配表示相等的 as。",
    ["f","The express train is ___ faster ___ the local train.","[much｜than|very｜than|much｜as]"],
    ["z","山上比市區冷得多。","The mountains are [much colder than|very colder than|much colder as] the city center."]);
  pair("08A",3,"三者以上比較用 the 加最高級。","兩者比較的形式不符合題意。","重複使用 most 和 est。",
    ["f","Of all the trees, this one is ___ ___.","[the｜tallest|the｜taller|the｜most tallest]"],
    ["s","A is 1 cm long, B is 4 cm and C is 7 cm. Which is longest?","C is the [longest|longer|most longest] of the three."]);
  pair("08B",4,"good 的最高級是 best，前面用 the。","better 是比較級。","good 的最高級不加 est。",
    ["f","Of the five teams, ours got ___ ___ score.","[the｜best|the｜better|the｜goodest]"],
    ["s","Of ten players, Lin ranked first. Who did the coach rate most highly?","Lin was the [best|better|goodest] player."]);
  pair("09A",2,"want 和 hope 要接 to 加原形來表達想做的事。","動詞前少了 to。","這裡不能直接接動名詞。",
    ["d","What do you want to learn?","I want [to skate|skate|skating]."],
    ["t","We would like to win.","We hope [to win|win|winning].","用 hope 取代 would like"]);
  pair("09B",5,"mind 和 finish 後的動作用動名詞 V-ing。","不能接 to 加原形。","不能直接接原形。",
    ["d","Can we wait here?","Sure. I don't mind [waiting|to wait|wait]."],
    ["t","I completed my essay.","I finished [writing|to write|write] my essay.","使用 finished 和 write 改寫"]);
  pair("10A",2,"星期和日期前用 on，時刻前用 at。","第一格不是年份或月份。","時刻不是星期幾。",
    ["f","Call me ___ Monday ___ six.","[on｜at|in｜at|on｜on]"],
    ["f","Tryouts start ___ May 3 ___ noon.","[on｜at|in｜at|on｜on]"]);
  pair("10B",3,"明確指出哪一天的早上或晚上時，整段時間前用 on。","只說早晚、不指定日期時才用 in。","at 常搭配時刻。",
    ["z","我們星期六早上見面。","We meet [on|in|at] Saturday morning."],
    ["z","課程在星期五晚上結束。","The course ends [on|in|at] Friday evening."]);
  pair("11A",3,"現在完成式用 have 或 has 加過去分詞，單數第三人稱用 has。","過去式和過去分詞不一樣。","第三人稱單數不能直接用 have。",
    ["d","Has Rita ever seen snow?","Yes, she [has seen|has saw|have seen] snow twice."],
    ["s","Noah knows this dish well. He has tried it many times. Has he eaten it before?","He [has eaten|has ate|have eaten] it before."]);
  pair("11B",5,"從過去延續至今，for 表示一段時間，since 表示起點。","這是時間長度，不是起點。","這裡說的是持續到現在的狀況。",
    ["d","How long have you known May?","I [have known her for|have known her since|know her for] six years."],
    ["s","We joined in June. It is now September, exactly three months later. We are still members. How long have we been members?","We [have been members for|have been members since|are members for] three months."]);
  pair("12A",3,"過去被動用 was 或 were 加過去分詞。","少了被動語態需要的 be。","昨天的事不用現在式。",
    ["z","我的午餐昨天被偷了。","My lunch [was stolen|stolen|is stolen] yesterday."],
    ["t","Tom cleaned the room yesterday.","The room [was cleaned|cleaned|is cleaned] by Tom yesterday.","以 The room 開頭改成被動句"]);
  pair("12B",3,"現在式被動用 be 加過去分詞，複數主詞用 are。","注意主詞是複數。","被動語態需要過去分詞。",
    ["z","這些鞋是在臺灣製造的。","These shoes [are made|is made|are make] in Taiwan."],
    ["t","They sell stamps here.","Stamps [are sold|is sold|are sell] here.","以 Stamps 開頭改成被動句，省略動作者"]);

  // 名詞、代名詞、位置與數量
  pair("13A",4,"先行詞指人，關係代名詞在子句裡作主詞，用 who。","which 通常用來指事物。","whose 表示所屬，後面要有名詞。",
    ["d","Which girl won the race?","The girl [who|which|whose] wears glasses."],
    ["t","I know a man. He teaches art.","I know a man [who|which|whose] teaches art.","以關係代名詞合併"]);
  pair("13B",5,"逗號後補充說明前面的物品，用 which。","逗號隔開的非限定子句不用 that。","who 指人。",
    ["d","Did you fix your bike?","Yes. My bike, [which|that|who] was broken, is fine now."],
    ["t","My phone is new. It cost $300.","My phone, [which|that|who] cost $300, is new.","將第二句作為補充說明"]);
  pair("14A",2,"turn on 和 turn off 遇到代名詞時，把代名詞放在中間。","代名詞的位置需要調整。","動作和題意相反。",
    ["f","The lamp is off. It's dark. Please turn ___ ___.","[it｜on|on｜it|it｜off]"],
    ["s","The radio is too loud. I want silence. What should I do to stop the sound?","Turn [it off|off it|it on]."]);
  pair("14B",4,"look after 是照顧，look for 是尋找，look up 指查閱。","需要找的是人或物的位置。","此處並非查閱資料。",
    ["f","I can't find my keys. I'm ___ ___ them.","[looking｜for|looking｜after|looking｜up]"],
    ["s","June lost her cat. She is searching the streets. What is she doing?","She's [looking for|looking after|looking up] her cat."]);
  pair("15A",1,"可數名詞在二以上的數字後要用複數，ch 或 x 結尾加 es。","單數不符合數量。","字尾只加 s 不夠。",
    ["f","I have two ___ and three ___.","[boxes｜peaches|box｜peach|boxs｜peachs]"],
    ["z","兩隻狐狸在樹下。","Two [foxes|fox|foxs] are under the tree."]);
  pair("15B",2,"不可數名詞不加 s，表示數量時讓單位變複數。","應變化的是單位。","不可數名詞本身不加 s。",
    ["f","We need three ___ of ___.","[bags｜rice|bag｜rice|bags｜rices]"],
    ["z","我喝了兩杯牛奶。","I drank two [cups of milk|cup of milk|cups of milks]."]);
  pair("16A",1,"主詞用主格，動詞的受詞用受格。","主詞位置不能用受格。","動詞後接受格。",
    ["f","___ saw ___ at the bus stop.","[He｜her|Him｜her|He｜she]"],
    ["z","她邀請了我們。","[She invited us|Her invited us|She invited we]."]);
  pair("16B",2,"所有格後要有名詞，所有代名詞可獨立使用。","第一處後面有名詞。","第二處後面沒有名詞。",
    ["f","This is ___ coat. That one is ___.","[my｜yours|mine｜yours|my｜your]"],
    ["z","這是她的包包，那是我的。","[This is her bag. That is mine|This is hers bag. That is mine|This is her bag. That is my]."]);
  pair("17A",1,"a 接子音開頭的讀音，an 接母音開頭的讀音。","第一個名詞以子音開頭。","第二個名詞以母音開頭。",
    ["f","I drew ___ bus and ___ apple.","[a｜an|an｜an|a｜a]"],
    ["z","我看見一隻狗和一隻大象。","I saw [a dog and an elephant|an dog and an elephant|a dog and a elephant]."]);
  pair("17B",2,"this 和 that 指單數，these 和 those 指複數。","單數名詞不能配複數指示詞。","第二個名詞是複數。",
    ["f","___ chair is new, but ___ tables are old.","[This｜those|These｜those|This｜that]"],
    ["z","那隻貓喜歡這些玩具。","[That cat likes these toys|Those cat likes these toys|That cat likes this toys]."]);
  pair("18A",1,"現在有多個東西，用 there are 加複數名詞。","注意名詞數量。","原形 be 不能直接放這裡。",
    ["d","How many pencils are in the box?","There [are|is|be] five pencils."],
    ["t","The farm has two cows.","There [are|is|be] two cows on the farm.","用 There 開頭改寫，維持現在式"]);
  pair("18B",3,"過去只有一個東西，形容存在用 there was。","were 要配複數。","注意是過去的情況。",
    ["d","What was on the wall yesterday?","There [was|were|is] a map."],
    ["t","There is a fire drill today.","There [was|were|is] a fire drill yesterday.","改為昨天的情況"]);
  pair("19A",1,"用 Don't 加原形動詞表示禁止。","Don't 後不能加 ing。","Don't 後不能用 to 加原形。",
    ["f","The paint is wet. ___ ___ it!","[Don't｜touch|Don't｜touching|Don't｜to touch]"],
    ["s","This is a library. The sign says Quiet, please. What should you tell a noisy friend?","Don't [shout|shouting|to shout] here."]);
  pair("19B",2,"Let's 加原形動詞提出一起做某事的建議。","Let's 後不加 to。","此處不接動名詞。",
    ["f","We're hungry. ___ ___ lunch together!","[Let's｜eat|Let's｜to eat|Let's｜eating]"],
    ["s","Our bus is late. The station is near. Suggest walking together.","Let's [walk|to walk|walking] to the station."]);
  pair("20A",1,"Where 問地點，選能指出位置的答案。","回答的是時間。","回答的是人物。",
    ["d","Where is the science fair?","[In the gym.|At noon.|My teacher.]"],
    ["s","Dad met Sue at the gate at seven. Where did they meet?","[At the gate.|At seven.|Sue.]"]);
  pair("20B",2,"How much 在這裡詢問價錢，回答要有金額。","這是物品的數量。","這是時間。",
    ["d","How much is this scarf?","[Ten dollars.|Ten scarves.|Ten minutes.]"],
    ["s","Three tickets cost $12 in total. The film starts at two. How much do all three tickets cost?","[Twelve dollars.|Three tickets.|At two.]"]);
  pair("21A",1,"單數第三人稱現在式疑問句用 Does，後面接原形。","主詞是一個人。","已有助動詞，動詞不要再加 s。",
    ["z","妳姊姊打排球嗎？","[Does your sister play|Do your sister play|Does your sister plays] volleyball?"],
    ["t","Leo likes math.","[Does Leo like|Do Leo like|Does Leo likes] math?","改成一般疑問句"]);
  pair("21B",2,"過去否定用 didn't 加原形，過去時間由 did 表達。","did 後不能再用過去式。","時間是過去，不能用現在式。",
    ["z","我們昨天沒去市場。","We [didn't go|didn't went|don't go] to the market yesterday."],
    ["t","They ate lunch yesterday.","They [didn't eat|didn't ate|don't eat] lunch yesterday.","改為否定句"]);
  pair("22A",1,"in 是在裡面，on 是在表面上，under 是在下方。","題目沒有說物品在表面上。","不是在下方。",
    ["d","I put my ring inside the box. Where is it?","It's [in|on|under] the box."],
    ["s","The dog climbed inside the tent. It stayed there. Where is it?","It's [in|on|under] the tent."]);
  pair("22B",2,"站在兩個對象中間，用 between A and B。","between 後的兩者不能用 or 連接。","among 不適合這個明確的兩點位置。",
    ["d","If Amy is on my left and Sue on my right, where am I?","You're [between Amy and Sue|between Amy or Sue|among Amy and Sue]."],
    ["s","Farm A is north of us. Farm B is south of us. Where are we?","We're [between A and B|between A or B|among A and B]."]);
  pair("23A",2,"頻率副詞通常放在 be 動詞後、一般動詞前。","頻率副詞不能放在冠詞和名詞中間。","不應把副詞插在動詞與直接受詞之間。",
    ["f","He is ___ volunteer and ___ the bags.","[often a｜usually carries|a often｜usually carries|often a｜carries usually]"],
    ["z","她常是隊長，也總是幫我們。","[She is often the captain and always helps us|She is the often captain and always helps us|She is often the captain and helps always us]."]);
  pair("23B",3,"肯定句末的「也」用 too，否定句末用 either。","前句是肯定句。","後句是否定句。",
    ["f","I like tea ___. I don't drink soda ___.","[too｜either|either｜either|too｜too]"],
    ["z","我也會唱歌，也不會跳舞。","[I can sing too. I can't dance either|I can sing either. I can't dance either|I can sing too. I can't dance too]."]);
  pair("24A",1,"many 修飾可數複數，much 修飾不可數名詞。","第一個名詞可以逐個數。","第二個名詞是不可數的。",
    ["f","How ___ oranges and how ___ juice do we need?","[many｜much|much｜much|many｜many]"],
    ["z","我們沒有很多椅子，也沒有太多空間。","We don't have [many chairs or much space|much chairs or much space|many chairs or many space]."]);
  pair("24B",3,"a few 搭配可數複數，a little 搭配不可數名詞。","第一處是可數複數。","第二處是不可數名詞。",
    ["f","Add ___ berries and ___ sugar.","[a few｜a little|a little｜a little|a few｜a few]"],
    ["z","我有幾本書和一點錢。","I have [a few books and a little money|a little books and a little money|a few books and a few money]."]);

  // 複句及進階句型
  pair("25A",2,"will 表未來，後面直接接原形。","will 後不接 to。","動詞不用加 s。",
    ["z","他明天會來看我們。","He will [visit|to visit|visits] us tomorrow."],
    ["t","Zoe plays tennis.","Zoe will [play|to play|plays] tennis.","用 will 改成未來式"]);
  pair("25B",3,"be going to 加原形表示計畫，複數主詞配 are。","主詞有兩人以上。","to 後不接 ing。",
    ["z","孩子們打算搭火車。","The children [are going to take|is going to take|are going to taking] a train."],
    ["t","We plan to camp.","We [are going to camp|is going to camp|are going to camping].","用 be going to 改寫"]);
  pair("26A",3,"過去某刻正在進行的動作用 was 或 were 加 V-ing。","留意單複數與主詞。","be 動詞後需要 V-ing。",
    ["f","At eight last night, I ___ and they ___.","[was reading｜were painting|were reading｜was painting|was read｜were paint]"],
    ["s","It was noon yesterday. Kim was still asleep. What was Kim doing at noon?","Kim [was sleeping|were sleeping|was sleep]."]);
  pair("26B",4,"過去進行式描述背景，突然發生的事用過去簡單式。","背景動作需要 be 加 V-ing。","突然發生的事也要用過去式。",
    ["f","We ___ when the alarm ___.","[were eating｜rang|eating｜rang|were eating｜rings]"],
    ["s","The lights went out during the movie last night. What happened?","We [were watching a movie when the lights went out|watching a movie when the lights went out|were watching a movie when the lights go out]."]);
  pair("27A",2,"but 表轉折，so 表結果，or 表選擇。","此處的兩件事形成對比，不表示因果。","兩件事都發生了，並非二選一。",
    ["f","He was hungry ___ ate nothing. He was tired ___ stayed up.","[but｜but|so｜so|or｜or]"],
    ["s","Sam had a ticket. Even so, he missed the concert. Which sentence shows the contrast?","Sam had a ticket, [but|so|or] he missed the concert."]);
  pair("27B",5,"either A or B 表二選一，兩個動作用對稱形式。","either 和 or 配對。","有 can 時，兩個動詞都用原形。",
    ["f","We can either ___ now ___ wait here.","[leave｜or|leave｜nor|leaving｜or]"],
    ["s","You can choose one activity. Swimming and skating are available. What are your options?","I can either [swim or skate|swim nor skate|swim or skating]."]);
  pair("28A",2,"because 後接完整子句，指出原因。","because of 後不直接接完整子句。","此處要直接引出原因，不能加額外的連接詞或代名詞。",
    ["d","Why did you take a taxi instead of riding the bus?","[Because|Because of|Because of that] I missed the bus."],
    ["t","It was hot, so we rested.","We rested [because|because of|because so] it was hot.","從 We rested 開始改寫原因"]);
  pair("28B",5,"用 when 或 if 描述未來的時間或條件，子句用現在式。","一般時間或條件子句不加 will。","主詞為第三人稱單數。",
    ["d","When will he text us?","He'll text us when he [lands|will land|land]."],
    ["t","It may snow tomorrow. In that case, we will stay in.","If it [snows|will snow|snow] tomorrow, we will stay in.","用 If 開頭合併"]);
  pair("29A",3,"事情本身令人有某種感覺用 ing，人的感受用 ed。","表示事情帶來的感受時不要用 ed。","此處需要形容詞，不是原形動詞。",
    ["d","What did you think of the roller coaster?","It was [exciting|excited|excite]."],
    ["s","The film made me yawn. I lost interest. What was the film like?","It was [boring|bored|bore]."]);
  pair("29B",4,"連綴動詞後接形容詞，說明主詞的狀態。","這裡沒有要修飾動作。","需要形容詞，不是名詞。",
    ["d","How does the pillow feel?","It feels [soft|softly|softness]."],
    ["s","Eva is smiling. Her eyes are bright. How does she look?","She looks [happy|happily|happiness]."]);
  pair("30A",3,"It is 加形容詞再接 to 加原形，說明做某事的感受。","形容詞後少了 to。","to 後用原形。",
    ["f","It is important ___ ___ your hands.","[to｜wash|for｜wash|to｜washing]"],
    ["s","The trail is flat and short. A beginner can finish it. Which sentence fits?","It is easy [to walk|walk|to walking] this trail."]);
  pair("30B",5,"too 加形容詞再接 to 加原形，表示太過而無法做某事。","so 表示程度時要接對應的 that 子句。","to 後應該用原形。",
    ["f","This bag is ___ heavy for me ___.","[too｜to carry|so｜to carry|too｜to carrying]"],
    ["s","The shelf is very high. Sam cannot reach it. Which sentence fits?","The shelf is [too high for Sam to reach|so high for Sam to reach|too high for Sam to reaching]."]);
  pair("31A",4,"主動語態的使役動詞 make 後接受詞與原形。","make 在此不需要 to。","前面已有主要動詞，不再改成過去式。",
    ["f","The coach made us ___ and then ___ again.","[jump｜run|to jump｜to run|jumped｜ran]"],
    ["s","The teacher gave an order. Everyone had to sit down. What happened?","She made us [sit|to sit|sat] down."]);
  pair("31B",5,"感官動詞後接人與原形動詞，可表達看到完整過程。","主動語態的 see 後不加 to。","看到的動作不另外變過去式。",
    ["f","I saw him ___ the door and ___ inside.","[open｜step|to open｜to step|opened｜stepped]"],
    ["s","Jo crossed the street from one side to the other. I saw the whole thing. What did I see?","I saw Jo [cross|to cross|crossed] the street."]);
  pair("32A",3,"間接問句用疑問詞加主詞再加動詞，不使用倒裝。","這是直接問句的語序。","注意單複數。",
    ["d","Can you help me find my bag?","I know where [it is|is it|it are]."],
    ["t","Where are the keys?","Tell me where [the keys are|are the keys|the keys is].","改成 Tell me 開頭的句子"]);
  pair("32B",5,"過去的間接問句用直述句語序，動詞保留過去式。","不要將 did 移到主詞前。","這裡問已經發生的事。",
    ["d","Do you know why the game ended early yesterday?","I'm not sure why [it ended|did it end|it ends] early yesterday."],
    ["t","What did Ellen buy last night?","I wonder what [Ellen bought|did Ellen buy|Ellen buys] last night.","改成 I wonder 開頭"]);
  pair("33A",3,"肯定的現在簡單式陳述，確認時用否定助動詞和代名詞。","陳述已是肯定，題目要前肯後否。","第三人稱單數應該使用 does 的形式。",
    ["d","Let's check whether Ben plays soccer. How can I ask for confirmation with a negative tag?","Ben plays soccer, [doesn't he|does he|don't he]?"],
    ["t","Grace lives here.","Grace lives here, [doesn't she|does she|don't she]?","加上否定的附加問句"]);
  pair("33B",4,"含 never 的陳述已有否定意思，一般確認問句用肯定助動詞。","留意 never 已經表示否定。","主詞是複數。",
    ["d","We never eat here. How do I add a positive tag?","We never eat here, [do we|don't we|does we]?"],
    ["t","They never drive.","They never drive, [do they|don't they|does they]?","加上肯定的附加問句"]);
  pair("34A",3,"give 或 show 接物品再接人時，用 to 引出接收者。","接收物品的人前面不使用 at。","先寫物品時，人前面不能少介系詞。",
    ["d","What did you give Max?","I gave [a pen to Max|a pen at Max|a pen Max]."],
    ["t","Sue showed me the map.","Sue showed [the map to me|the map at me|the map me].","讓 the map 緊接在 showed 之後"]);
  pair("34B",5,"以前的習慣用 used to 加原形動詞。","過去的意思已由 used 負責。","這裡不是 be used to 表示習慣於。",
    ["d","What did you do after school back then?","I used to [ride|rode|riding] my bike."],
    ["t","We often ate out in the past.","We used to [eat|ate|eating] out.","改用 used to"]);
  pair("35A",3,"How 加形容詞，後面保留主詞再接動詞。","感嘆句不用倒裝。","How 後面不需加冠詞。",
    ["z","這座塔好高啊！","How [tall this tower is|tall is this tower|a tall this tower is]!"],
    ["t","The sea is very blue.","How [blue the sea is|blue is the sea|a blue the sea is]!","用 How 開頭改為感嘆句"]);
  pair("35B",4,"What 加形容詞與複數名詞，複數前不放 a。","a 只能修飾單數。","形容詞應放在名詞前。",
    ["z","好美的花朵啊！（多朵）","What [beautiful flowers|a beautiful flowers|flowers beautiful]!"],
    ["t","These are lovely birds.","What [lovely birds|a lovely birds|birds lovely]!","用 What 開頭改為簡短感嘆句"]);
})();
