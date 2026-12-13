// 疾風弓手技能樹、絕招資料：由 node _data/gen_data.mjs 從 _data/hero_elf.json 產生，勿手改（格式見 mods/CONTRACT_v3.md）
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  TG.DATA_HERO_ELF = {
 "_about": "疾風弓手（程式代號 elf）主角資料（①弓手組）。格式見 mods/CONTRACT_hero.md §3；改完跑 node _data/gen_data.mjs --only=hero_elf。等級、經驗、答題怒氣、詠唱、徽章組、封頂、詠唱路線節點四位共用（_data/knight_tree.json），這裡不要重寫。傷害倍率的單位＝主角當下一下普攻傷害。",
 "version": 1,
 "id": "elf",
 "intro": {
  "line": "站在後面，遠遠射穿最危險的怪",
  "fit": "喜歡瞄準、打魔王",
  "theme": "介系詞與片語動詞"
 },
 "stageNames": [
  "見習獵手",
  "林地遊俠",
  "銀葉射手",
  "金穗神射",
  "星光傳說",
  "暮影神射",
  "晨暮星弓"
 ],
 "badgeTitle": "文法神射手",
 "own": {
  "per": 1,
  "cap": 15,
  "rule": "自己射倒 1 隻怪 +1（每波最多 15）"
 },
 "gate": {
  "reach": 150,
  "every": 2,
  "mul": 0.6,
  "rule": "城門狙擊：魔王停在城門攻城、普攻射不到但在 150 以內時，每 2 秒補一支遠箭（0.6 倍傷害）"
 },
 "ults": {
  "rain": {
   "name": "箭雨",
   "path": "chant",
   "unlock": {
    "lv": 1
   },
   "words": [
    "down",
    "off",
    "out"
   ],
   "short": "怪最多的那條路，每隻怪中 3 箭",
   "desc": "怪最多的那條路上，每隻怪中 3 箭（每箭 0.6 倍傷害），打得到飛行怪。怪越多越划算。",
   "arrows": 3,
   "mul": 0.6,
   "gap": 0.2
  },
  "pierce": {
   "name": "穿雲一箭",
   "path": "hawk",
   "unlock": {
    "lv": 5,
    "any": [
     {
      "stageCleared": 6
     },
     {
      "badgeGroupAny": [
       "A",
       "B",
       "C",
       "D",
       "E",
       "F"
      ],
      "tier": "bronze",
      "n": 1
     }
    ]
   },
   "words": [
    "through"
   ],
   "short": "一箭穿過整排怪，重擊魔王或精英",
   "desc": "射出一直線穿透所有怪（各 1.6 倍傷害）；線上第一隻魔王或精英（字盾騎士、石像、錯字哥布林）吃 7 倍重擊，5 秒內多受 25% 傷害。沒有魔王精英時重擊血最多的一隻。打得到飛行怪。",
   "lines": 1,
   "width": 18,
   "len": 600,
   "mul": 1.6,
   "mainMul": 7,
   "vuln": 0.25,
   "vulnTime": 5
  },
  "volley": {
   "name": "疾風連射",
   "path": "gale",
   "unlock": {
    "any": [
     {
      "lv": 10
     },
     {
      "lv": 7,
      "badgeGroupAny": [
       "A",
       "B",
       "C",
       "D",
       "E",
       "F"
      ],
      "tier": "silver",
      "n": 4
     }
    ]
   },
   "words": [
    "in",
    "on",
    "at"
   ],
   "short": "9 秒內射超快，箭會彈到第 2 隻",
   "desc": "9 秒內攻速 ×2、射程 +20，每一箭再彈到附近第 2 隻（0.65 倍傷害）。詠唱答對時這段時間的傷害也變高。",
   "duration": 9,
   "cdMul": 0.5,
   "rangeAdd": 20,
   "bounce": 1,
   "bounceMul": 0.65,
   "bounceR": 60
  }
 },
 "tree": {
  "paths": [
   {
    "id": "hawk",
    "name": "鷹眼",
    "groups": [
     "A",
     "B"
    ],
    "role": "射得遠、專打魔王；配穿雲一箭"
   },
   {
    "id": "gale",
    "name": "疾風",
    "groups": [
     "C",
     "D"
    ],
    "role": "射得快、一次射多隻；配疾風連射"
   },
   {
    "id": "chant",
    "name": "詠唱",
    "groups": [
     "E",
     "F"
    ],
    "role": "怒氣與詠唱加成、箭雨；英文答得越準越強"
   }
  ],
  "tierLv": [
   3,
   5,
   7,
   10,
   15,
   20,
   25,
   30
  ],
  "rules": {
   "capstoneLimit": 1,
   "capstone2Limit": 1,
   "autoFirstTime": [
    "h1",
    "w1",
    "c1"
   ]
  },
  "nodes": [
   {
    "id": "h1",
    "path": "hawk",
    "tier": 1,
    "lv": 3,
    "cost": 1,
    "need": null,
    "badge": null,
    "name": "遠望",
    "fx": {
     "rule": {
      "farSight": {
       "time": 45,
       "rangeAdd": 20
      }
     }
    },
    "short": "答對後射得更遠",
    "desc": "答對一題後 45 秒內射程 +20（再答對就重新計時）。"
   },
   {
    "id": "h2",
    "path": "hawk",
    "tier": 2,
    "lv": 5,
    "cost": 2,
    "need": "h1",
    "badge": null,
    "name": "銳眼",
    "fx": {
     "stat": {
      "bossDmgAdd": 0.15
     }
    },
    "short": "打魔王更痛",
    "desc": "普攻打魔王 +15%。"
   },
   {
    "id": "h3",
    "path": "hawk",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "h2",
    "badge": null,
    "name": "破風箭",
    "fx": {
     "stat": {
      "pierce": 5,
      "dmgAdd": 0.05
     }
    },
    "short": "射穿硬殼",
    "desc": "普攻穿甲 2→5、傷害 +5%。"
   },
   {
    "id": "hA",
    "path": "hawk",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "h2",
    "badge": {
     "group": "A",
     "tier": "silver",
     "n": 2
    },
    "name": "冠詞標靶",
    "fx": {
     "rule": {
      "aimMark": {
       "vuln": 0.1,
       "time": 2
      }
     }
    },
    "fxGold": {
     "rule": {
      "aimMark": {
       "vuln": 0.15,
       "time": 3
      }
     }
    },
    "short": "被你射中的怪更怕打",
    "desc": "普攻射中的怪 2 秒內受到所有傷害 +10%（金牌組 +15%、3 秒）。屬於「易傷」，和其他易傷取最大值、不相加。"
   },
   {
    "id": "h4",
    "path": "hawk",
    "tier": 4,
    "lv": 10,
    "cost": 3,
    "need": "h3",
    "badge": null,
    "name": "穿雲一箭・精煉",
    "fx": {
     "ult": {
      "pierce": {
       "mul": 1.25,
       "vuln": 0.35,
       "vulnTime": 6
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "afterCastCrit": {
        "time": 8,
        "everyNth": 3,
        "mul": 2.5
       }
      }
     }
    },
    "short": "穿雲一箭更強",
    "desc": "穿雲一箭傷害 +25%、標記 25%→35%、5→6 秒（魔王最多 20%）。沒裝穿雲一箭時：放任何絕招後 8 秒內，每第 3 下普攻 ×2.5。"
   },
   {
    "id": "hB",
    "path": "hawk",
    "tier": 4,
    "lv": 10,
    "cost": 2,
    "need": "h3",
    "badge": {
     "group": "B",
     "tier": "silver",
     "n": 2
    },
    "name": "定點瞄準",
    "fx": {
     "rule": {
      "perch": {
       "after": 2,
       "rangeAdd": 10,
       "dmgAdd": 0.1
      }
     }
    },
    "fxGold": {
     "rule": {
      "perch": {
       "after": 2,
       "rangeAdd": 14,
       "dmgAdd": 0.18
      }
     }
    },
    "short": "站定不動射得更遠更痛",
    "desc": "站定 2 秒後：射程 +10、傷害 +10%；一移動就解除（金牌組 +14、+18%）。"
   },
   {
    "id": "h5",
    "path": "hawk",
    "tier": 5,
    "lv": 15,
    "cost": 4,
    "need": "h4",
    "badge": null,
    "name": "雙穿",
    "fx": {
     "ult": {
      "pierce": {
       "lines": 2
      }
     }
    },
    "fxAlt": {
     "stat": {
      "dmgAdd": 0.1,
      "bossDmgAdd": 0.1
     }
    },
    "short": "一次射兩條線",
    "desc": "穿雲一箭改射 2 條直線（第 2 條瞄另一群，同一隻不重複打）。沒裝穿雲一箭時：普攻傷害 +10%、打魔王再 +10%。"
   },
   {
    "id": "h6",
    "path": "hawk",
    "tier": 6,
    "lv": 20,
    "cost": 4,
    "need": "h5",
    "badge": null,
    "capstone": true,
    "name": "必中之眼",
    "fx": {
     "ult": {
      "pierce": {
       "spread": true
      },
      "any": {
       "markBest": {
        "vuln": 0.2,
        "time": 5
       }
      }
     }
    },
    "short": "把最難纏的怪全部標起來",
    "desc": "穿雲一箭的標記擴散到同一路線的魔王與精英。裝別招時：放招後把最難纏的一隻標記 5 秒（多受 20% 傷害）。"
   },
   {
    "id": "w1",
    "path": "gale",
    "tier": 1,
    "lv": 3,
    "cost": 1,
    "need": null,
    "badge": null,
    "name": "輕弦",
    "fx": {
     "stat": {
      "cdMul": 0.96
     }
    },
    "short": "射得更快",
    "desc": "普攻間隔 ×0.96（攻速約 +4%）。"
   },
   {
    "id": "w2",
    "path": "gale",
    "tier": 2,
    "lv": 5,
    "cost": 2,
    "need": "w1",
    "badge": null,
    "name": "連射",
    "fx": {
     "rule": {
      "multiShot": {
       "n": 1,
       "mul": 0.25
      }
     }
    },
    "short": "一次射 2 隻",
    "desc": "普攻時順便射射程內另一隻怪（0.25 倍傷害）。"
   },
   {
    "id": "w3",
    "path": "gale",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "w2",
    "badge": null,
    "name": "越射越怒",
    "fx": {
     "rage": {
      "ownPer": 2,
      "ownCap": 25
     }
    },
    "short": "射倒怪怒氣加倍",
    "desc": "射倒怪的怒氣每隻 +2（原本 +1），每波最多 25（原本 15）。"
   },
   {
    "id": "wC",
    "path": "gale",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "w2",
    "badge": {
     "group": "C",
     "tier": "silver",
     "n": 2
    },
    "name": "現在進行箭",
    "fx": {
     "rule": {
      "focus": {
       "perHit": 0.05,
       "max": 0.25
      }
     }
    },
    "fxGold": {
     "rule": {
      "focus": {
       "perHit": 0.08,
       "max": 0.4
      }
     }
    },
    "short": "一直射同一隻越射越痛",
    "desc": "連續射同一隻怪，每多一箭傷害 +5%（最多 +25%；金牌組每箭 +8%、最多 +40%）。"
   },
   {
    "id": "w4",
    "path": "gale",
    "tier": 4,
    "lv": 10,
    "cost": 3,
    "need": "w3",
    "badge": null,
    "name": "疾風連射・精煉",
    "fx": {
     "ult": {
      "volley": {
       "durationAdd": 2,
       "mul": 1.15
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "afterCastHaste": {
        "time": 5,
        "cdMul": 0.77
       }
      }
     }
    },
    "short": "疾風連射更久更痛",
    "desc": "疾風連射 9→11 秒、連射期間傷害 ×1.15。沒裝疾風連射時：放任何絕招後 5 秒普攻攻速 +30%。"
   },
   {
    "id": "wD",
    "path": "gale",
    "tier": 4,
    "lv": 10,
    "cost": 2,
    "need": "w3",
    "badge": {
     "group": "D",
     "tier": "silver",
     "n": 2
    },
    "name": "完成式追風",
    "fx": {
     "rule": {
      "killChase": {
       "mul": 1,
       "radius": 60,
       "every": 1
      }
     }
    },
    "fxGold": {
     "rule": {
      "killChase": {
       "mul": 1.5,
       "radius": 60,
       "every": 1
      }
     }
    },
    "short": "射倒一隻再追一箭",
    "desc": "普攻射倒怪時，對附近另一隻怪追一箭（1 倍傷害；金牌組 1.5 倍），每 1 秒最多 1 次。"
   },
   {
    "id": "w5",
    "path": "gale",
    "tier": 5,
    "lv": 15,
    "cost": 4,
    "need": "w4",
    "badge": null,
    "name": "再彈一次",
    "fx": {
     "ult": {
      "volley": {
       "bounceAdd": 1
      }
     }
    },
    "fxAlt": {
     "rule": {
      "ricochet": {
       "every": 4,
       "mul": 0.8
      }
     }
    },
    "short": "箭多彈一次",
    "desc": "疾風連射的箭改彈 2 次。沒裝疾風連射時：每第 4 下普攻彈到附近另一隻（0.8 倍傷害）。"
   },
   {
    "id": "w6",
    "path": "gale",
    "tier": 6,
    "lv": 20,
    "cost": 4,
    "need": "w5",
    "badge": null,
    "capstone": true,
    "name": "暴風箭陣",
    "fx": {
     "ult": {
      "volley": {
       "durationAdd": 2,
       "targetsAdd": 1
      },
      "any": {
       "castVolley": 3
      }
     }
    },
    "short": "箭陣鋪天蓋地",
    "desc": "疾風連射再 +2 秒、每次多射 1 隻。裝別招時：放招後附送 3 秒連射。"
   },
   {
    "id": "h7",
    "path": "hawk",
    "tier": 7,
    "lv": 25,
    "cost": 5,
    "need": "h5",
    "badge": null,
    "name": "暮光遠眺",
    "short": "射更遠，專打魔王",
    "desc": "射程 +10；打魔王 +12%。",
    "fx": {
     "stat": {
      "rangeAdd": 10,
      "bossDmgAdd": 0.12
     }
    }
   },
   {
    "id": "h8",
    "path": "hawk",
    "tier": 8,
    "lv": 30,
    "cost": 6,
    "need": "h7",
    "badge": null,
    "capstone2": true,
    "name": "穿夜一箭",
    "short": "穿雲一箭多穿 1 隻、標記更久",
    "desc": "穿雲一箭多穿 1 隻，標記時間 +2 秒（易傷值不變，仍取最大值）。沒裝穿雲一箭時：每 6 秒自動對血最多的怪補一支 1.2 倍遠箭。",
    "fx": {
     "ult": {
      "pierce": {
       "extraTargets": 1,
       "markTimeAdd": 2
      }
     }
    },
    "fxAlt": {
     "rule": {
      "autoSnipe": {
       "every": 6,
       "mul": 1.2
      }
     }
    }
   },
   {
    "id": "w7",
    "path": "gale",
    "tier": 7,
    "lv": 25,
    "cost": 5,
    "need": "w5",
    "badge": null,
    "name": "追風",
    "short": "射得更快",
    "desc": "出手間隔 ×0.92（攻速約 +9%）。",
    "fx": {
     "stat": {
      "cdMul": 0.92
     }
    }
   },
   {
    "id": "w8",
    "path": "gale",
    "tier": 8,
    "lv": 30,
    "cost": 6,
    "need": "w7",
    "badge": null,
    "capstone2": true,
    "name": "暴風眼",
    "short": "疾風連射多一輪",
    "desc": "疾風連射多射 1 輪（每輪傷害照舊）。沒裝疾風連射時：每第 4 下普攻多射 1 支 0.6 倍的箭。",
    "fx": {
     "ult": {
      "volley": {
       "extraRounds": 1
      }
     }
    },
    "fxAlt": {
     "rule": {
      "everyNthExtraArrow": {
       "n": 4,
       "mul": 0.6
      }
     }
    }
   }
  ]
 },
 "chantPath": {
  "c4": {
   "name": "箭雨・覆蓋全路線",
   "desc": "箭雨改成射所有路線。沒裝箭雨時：絕招打到的怪 6 秒護甲 −4。",
   "fx": {
    "ult": {
     "rain": {
      "allRoutes": true,
      "countsAsMul": 1.25
     }
    }
   },
   "fxAlt": {
    "ult": {
     "any": {
      "armorBreak": {
       "time": 6,
       "armor": -4
      }
     }
    }
   }
  }
 },
 "teamPower": {
  "ultBase": {
   "rain": 33,
   "pierce": 34,
   "volley": 36
  },
  "displayByLv_note": "顯示戰力的校正係數（第 1～20 級）：弓手射得遠、出手時間多，用同一條公式會低估；乘上這個係數後，同等級標準配法和騎士顯示戰力一致。只乘在總分上，配裝倍率 R 不受影響。改了普攻數值、技能樹或騎士數值要重算。",
  "displayByLv": [
   1.096,
   1.182,
   1.356,
   1.423,
   1.724,
   1.783,
   1.671,
   1.74,
   1.941,
   1.711,
   1.734,
   1.903,
   1.903,
   1.914,
   1.627,
   1.72,
   1.664,
   1.625,
   1.586,
   1.647
  ]
 }
};
})(typeof window !== "undefined" ? window : globalThis);
