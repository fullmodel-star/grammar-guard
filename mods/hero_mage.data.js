// 冰雪法師技能樹、絕招資料：由 node _data/gen_data.mjs 從 _data/hero_mage.json 產生，勿手改（格式見 mods/CONTRACT_v3.md）
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  TG.DATA_HERO_MAGE = {
 "_about": "冰雪法師（程式代號 mage）主角資料（②法師組）。格式見 mods/CONTRACT_hero.md §3；改完跑 node _data/gen_data.mjs --only=hero_mage。等級、經驗、答題怒氣、詠唱、徽章組、封頂、詠唱路線節點四位共用（_data/knight_tree.json），這裡不要重寫。控場上限：凍住最長 2 秒、魔王控場只吃 3 成、減速取最大值不相乘、法師自己不連續重複凍同一隻（freezeLock 秒）。",
 "version": 1,
 "id": "mage",
 "intro": {
  "line": "讓整條路慢下來，塔就打得完",
  "fit": "喜歡控場、看全局",
  "theme": "比較級、最高級與數量詞",
  "note": "寒氣覺醒：每一關先答 1 題，普攻才會讓怪變慢。第 1～3 關一個人守城時，答過 1 題後打得更痛。"
 },
 "stageNames": [
  "見習學徒",
  "霜語法師",
  "銀霜術士",
  "金雪賢者",
  "星光傳說",
  "暮影冰皇",
  "晨暮星霜賢者"
 ],
 "badgeTitle": "文法大賢者",
 "own": {
  "per": 1,
  "cap": 15,
  "rule": "場上有被法師減速的怪的每一秒 +1（每波最多 15）"
 },
 "chill": {
  "slow": 0.3,
  "time": 1.5,
  "needAnswer": 1,
  "rule": "本關作答過 1 題（答對答錯都算）後寒氣覺醒：普攻開始讓怪變慢（含霜徑）。一題都不答就沒有減速（零答題不能因為換主角多過關）"
 },
 "freezeLock": 8,
 "solo": {
  "dmgMul": 1.8,
  "needAnswer": 1,
  "rule": "第 1～3 關（夥伴解鎖前）獨自守城、本關作答過 1 題後法師傷害 ×1.8：遠程主角不擋路，補開頭；英雄挑戰與之後的關卡沒有"
 },
 "bot": {
  "freeze": 10,
  "late": 5,
  "blizzard": 7,
  "burst": 7,
  "solo": {
   "freeze": 6,
   "late": 3,
   "blizzard": 4,
   "burst": 4
  }
 },
 "ults": {
  "freeze": {
   "name": "冰封",
   "path": "frost",
   "unlock": {
    "lv": 1
   },
   "words": [
    "cold",
    "colder",
    "coldest"
   ],
   "time": 2,
   "mul": 2.5,
   "short": "全場的怪凍住 2 秒",
   "desc": "全場的怪凍住 2 秒（魔王 0.6 秒），每隻受 2.5 倍傷害，打得到飛行怪。不打 Be 小怪。"
  },
  "blizzard": {
   "name": "暴風雪",
   "path": "chant",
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
    "more",
    "most"
   ],
   "radius": 60,
   "duration": 6,
   "tick": 1,
   "mul": 1,
   "slow": 0.5,
   "lead": 18,
   "short": "怪最多的地方下 6 秒大雪",
   "desc": "在怪最多的地方下 6 秒暴風雪（半徑 60）：範圍內的怪減速 50%（魔王 15%），每秒受 1 倍傷害，打得到飛行怪。不打 Be 小怪。"
  },
  "burst": {
   "name": "冰晶爆裂",
   "path": "crystal",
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
    "the hardest"
   ],
   "mul": 7,
   "armorZeroTime": 6,
   "chill": {
    "radius": 90,
    "slow": 0.3,
    "time": 1.5
   },
   "short": "被減速的怪一起碎裂",
   "desc": "先讓身邊 90 內的怪受寒（減速 30%），接著所有被減速或凍住的怪碎裂：受 7 倍傷害、護甲歸零 6 秒，打得到飛行怪。不打 Be 小怪。"
  }
 },
 "tree": {
  "paths": [
   {
    "id": "frost",
    "name": "冰霜",
    "groups": [
     "A",
     "B"
    ],
    "role": "減速更深、控場更久；配冰封"
   },
   {
    "id": "crystal",
    "name": "寒晶",
    "groups": [
     "C",
     "D"
    ],
    "role": "冰錐傷害、碎冰；配冰晶爆裂"
   },
   {
    "id": "chant",
    "name": "詠唱",
    "groups": [
     "E",
     "F"
    ],
    "role": "怒氣與詠唱加成、暴風雪；英文答得越準越強"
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
    "f1",
    "i1",
    "c1"
   ]
  },
  "nodes": [
   {
    "id": "f1",
    "path": "frost",
    "tier": 1,
    "lv": 3,
    "cost": 1,
    "need": null,
    "badge": null,
    "name": "寒氣加深",
    "short": "普攻讓怪更慢",
    "desc": "普攻減速 30%→40%（持續 1.5 秒；魔王只吃 3 成）。本關作答過 1 題後生效。",
    "fx": {
     "rule": {
      "chillSlow": 0.4
     }
    }
   },
   {
    "id": "f2",
    "path": "frost",
    "tier": 2,
    "lv": 5,
    "cost": 2,
    "need": "f1",
    "badge": null,
    "name": "霜徑",
    "short": "旁邊的怪也變慢",
    "desc": "普攻打中的怪周圍 24 內的怪也一起減速。",
    "fx": {
     "rule": {
      "chillRadius": 24
     }
    }
   },
   {
    "id": "f3",
    "path": "frost",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "f2",
    "badge": null,
    "name": "寒意蓄怒",
    "short": "怪變慢時怒氣加倍",
    "desc": "本職怒氣：每秒 +2（原本 +1），每波最多 25（原本 15）。",
    "fx": {
     "rage": {
      "ownPer": 2,
      "ownCap": 25
     }
    }
   },
   {
    "id": "fA",
    "path": "frost",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "f2",
    "badge": {
     "group": "A",
     "tier": "silver",
     "n": 2
    },
    "name": "數量霜花",
    "short": "被減速的怪比較脆",
    "desc": "被法師減速或凍住的怪，受到所有傷害 +10%（金牌組 +15%）。屬於「易傷」，和其他易傷取最大值、不相加。",
    "fx": {
     "rule": {
      "chillVuln": 0.1
     }
    },
    "fxGold": {
     "rule": {
      "chillVuln": 0.15
     }
    }
   },
   {
    "id": "f4",
    "path": "frost",
    "tier": 4,
    "lv": 10,
    "cost": 3,
    "need": "f3",
    "badge": null,
    "name": "冰封・延長",
    "short": "解凍後還是慢吞吞",
    "desc": "冰封解凍後，怪再減速 40%、持續 3 秒（魔王只吃 3 成）。凍住時間仍最長 2 秒。沒裝冰封時：放任何絕招後 6 秒普攻間隔 ×0.75。",
    "fx": {
     "ult": {
      "freeze": {
       "linger": {
        "slow": 0.4,
        "time": 3
       }
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "afterCastHaste": {
        "time": 6,
        "cdMul": 0.75
       }
      }
     }
    }
   },
   {
    "id": "fB",
    "path": "frost",
    "tier": 4,
    "lv": 10,
    "cost": 2,
    "need": "f3",
    "badge": {
     "group": "B",
     "tier": "silver",
     "n": 2
    },
    "name": "更遠一點",
    "short": "站定打得更遠",
    "desc": "法師站定 2 秒後：攻擊距離 +14、普攻減速持續 +0.5 秒；一移動就解除。金牌組：另外普攻間隔 ×0.9。",
    "fx": {
     "rule": {
      "focus": {
       "after": 2,
       "rangeAdd": 14,
       "chillTimeAdd": 0.5
      }
     }
    },
    "fxGold": {
     "rule": {
      "focus": {
       "after": 2,
       "rangeAdd": 14,
       "chillTimeAdd": 0.5,
       "cdMul": 0.9
      }
     }
    }
   },
   {
    "id": "f5",
    "path": "frost",
    "tier": 5,
    "lv": 15,
    "cost": 4,
    "need": "f4",
    "badge": null,
    "name": "永凍之心",
    "short": "城堡危急時自動冰封",
    "desc": "每關 1 次（本關作答過 1 題後）：剩 10 命以下、又有怪走過路線的 85% 時，自動讓全場凍住 2 秒（魔王 0.6 秒；不耗怒氣、不算放絕招、沒有傷害）。血量 +10%。",
    "fx": {
     "rule": {
      "heart": {
       "perStage": 1,
       "lives": 10,
       "at": 0.85,
       "time": 2
      }
     },
     "stat": {
      "hpMul": 0.1
     }
    }
   },
   {
    "id": "f6",
    "path": "frost",
    "tier": 6,
    "lv": 20,
    "cost": 4,
    "need": "f5",
    "badge": null,
    "capstone": true,
    "name": "絕對零度",
    "short": "放完絕招全場變超慢",
    "desc": "放任何絕招後，全場的怪減速 50%、持續 5 秒（魔王 15%；和別的減速取最大值、不相乘）。",
    "fx": {
     "ult": {
      "any": {
       "zeroField": {
        "slow": 0.5,
        "time": 5
       }
      }
     }
    }
   },
   {
    "id": "i1",
    "path": "crystal",
    "tier": 1,
    "lv": 3,
    "cost": 1,
    "need": null,
    "badge": null,
    "name": "冰錐",
    "short": "普攻更痛",
    "desc": "法師傷害 +12%。",
    "fx": {
     "stat": {
      "dmgAdd": 0.12
     }
    }
   },
   {
    "id": "i2",
    "path": "crystal",
    "tier": 2,
    "lv": 5,
    "cost": 2,
    "need": "i1",
    "badge": null,
    "name": "碎冰",
    "short": "打冰住的怪更痛",
    "desc": "普攻打已經被減速或凍住的怪 +20% 傷害；凍住的怪受到所有傷害 +25%（易傷，和其他易傷取最大值；魔王最多 +20%）。",
    "fx": {
     "rule": {
      "chillHit": 0.2,
      "frozenVuln": 0.25
     }
    }
   },
   {
    "id": "i3",
    "path": "crystal",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "i2",
    "badge": null,
    "name": "冰穿",
    "short": "刺穿厚盔甲",
    "desc": "普攻穿甲 2→6；打魔王 +15%。",
    "fx": {
     "stat": {
      "pierce": 6,
      "bossDmgAdd": 0.15
     }
    }
   },
   {
    "id": "iC",
    "path": "crystal",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "i2",
    "badge": {
     "group": "C",
     "tier": "silver",
     "n": 2
    },
    "name": "時態冰針",
    "short": "每幾下一發重擊",
    "desc": "每第 4 下普攻 ×2（金牌組 ×2.2、每第 3 下）。屬於「爆擊」，不和其他爆擊相乘。",
    "fx": {
     "rule": {
      "needle": {
       "everyNth": 4,
       "mul": 2
      }
     }
    },
    "fxGold": {
     "rule": {
      "needle": {
       "everyNth": 3,
       "mul": 2.2
      }
     }
    }
   },
   {
    "id": "i4",
    "path": "crystal",
    "tier": 4,
    "lv": 10,
    "cost": 3,
    "need": "i3",
    "badge": null,
    "name": "冰晶爆裂・精煉",
    "short": "爆裂更強",
    "desc": "冰晶爆裂傷害 +25%、護甲歸零 6→8 秒、受寒範圍 90→120。沒裝冰晶爆裂時：放任何絕招後 8 秒內，每第 3 下普攻 ×2.5（爆擊）。",
    "fx": {
     "ult": {
      "burst": {
       "mul": 1.25,
       "armorZeroTime": 8,
       "chillRadius": 120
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
    }
   },
   {
    "id": "iD",
    "path": "crystal",
    "tier": 4,
    "lv": 10,
    "cost": 2,
    "need": "i3",
    "badge": {
     "group": "D",
     "tier": "silver",
     "n": 2
    },
    "name": "未來碎冰",
    "short": "打倒怪會炸出冰屑",
    "desc": "法師普攻打倒怪時，冰屑打周圍 30 內的怪 1.2 倍傷害並減速（每 1 秒最多 1 次，不連鎖）。金牌組：1.6 倍。",
    "fx": {
     "rule": {
      "shard": {
       "mul": 1.2,
       "radius": 30,
       "every": 1
      }
     }
    },
    "fxGold": {
     "rule": {
      "shard": {
       "mul": 1.6,
       "radius": 30,
       "every": 1
      }
     }
    }
   },
   {
    "id": "i5",
    "path": "crystal",
    "tier": 5,
    "lv": 15,
    "cost": 4,
    "need": "i4",
    "badge": null,
    "name": "冰雹",
    "short": "普攻打一小片",
    "desc": "普攻同時打中目標周圍 24 內的怪（50% 傷害），打得到飛行怪。",
    "fx": {
     "rule": {
      "hail": {
       "radius": 24,
       "mul": 0.5
      }
     }
    }
   },
   {
    "id": "i6",
    "path": "crystal",
    "tier": 6,
    "lv": 20,
    "cost": 4,
    "need": "i5",
    "badge": null,
    "capstone": true,
    "name": "千晶風暴",
    "short": "冰晶再爆一次",
    "desc": "冰晶爆裂 0.6 秒後再爆一次（被減速或凍住的怪 3 倍傷害）。沒裝冰晶爆裂時：放任何絕招後，身邊 80 內的怪受 3 倍傷害。",
    "fx": {
     "ult": {
      "burst": {
       "secondMul": 3,
       "countsAsMul": 1.25
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "crystalRain": {
        "radius": 80,
        "mul": 3
       }
      }
     }
    }
   },
   {
    "id": "f7",
    "path": "frost",
    "tier": 7,
    "lv": 25,
    "cost": 5,
    "need": "f5",
    "badge": null,
    "name": "霜夜",
    "short": "打被減速的怪更痛",
    "desc": "普攻打到正在減速或冰封的怪 +12%（加法池）；寒氣減速時間 1.5→2 秒（減速值不變）。",
    "fx": {
     "rule": {
      "dmgVsSlowed": {
       "add": 0.12
      },
      "chillTimeAdd": 0.5
     }
    }
   },
   {
    "id": "f8",
    "path": "frost",
    "tier": 8,
    "lv": 30,
    "cost": 6,
    "need": "f7",
    "badge": null,
    "capstone2": true,
    "name": "永夜冰河",
    "short": "冰封結束後地上留一片冰",
    "desc": "冰封結束時，那一段路留 3 秒冰面：走過的地面怪減速 35%（魔王 ×0.3，減速取最大值）。沒裝冰封時：每次放絕招，路上最前面 3 隻地面怪減速 35%、3 秒。",
    "fx": {
     "ult": {
      "freeze": {
       "iceGround": {
        "t": 3,
        "slow": 0.35
       }
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "frontSlow": {
        "n": 3,
        "slow": 0.35,
        "t": 3
       }
      }
     }
    }
   },
   {
    "id": "i7",
    "path": "crystal",
    "tier": 7,
    "lv": 25,
    "cost": 5,
    "need": "i5",
    "badge": null,
    "name": "寒晶淬鍊",
    "short": "冰錐更痛",
    "desc": "普攻傷害 +10%；冰雹（i5）範圍 +6。",
    "fx": {
     "stat": {
      "dmgAdd": 0.1
     },
     "rule": {
      "hailRadiusAdd": 6
     }
    }
   },
   {
    "id": "i8",
    "path": "crystal",
    "tier": 8,
    "lv": 30,
    "cost": 6,
    "need": "i7",
    "badge": null,
    "capstone2": true,
    "name": "晶落連星",
    "short": "冰晶爆裂後再震一次",
    "desc": "冰晶爆裂結束後 0.5 秒，同一範圍再震一次 0.5 倍（算同一次施放，總倍率仍 ≤2.5）。沒裝冰晶爆裂時：普攻打倒怪時，旁邊 30 內的怪受 0.5 倍碎冰傷害（不連鎖）。",
    "fx": {
     "ult": {
      "burst": {
       "afterShock": {
        "delay": 0.5,
        "mul": 0.5
       }
      }
     }
    },
    "fxAlt": {
     "rule": {
      "killShatter": {
       "radius": 30,
       "mul": 0.5
      }
     }
    }
   }
  ]
 },
 "chantPath": {
  "c4": {
   "name": "暴風雪・擴大",
   "desc": "暴風雪半徑 60→72、持續 6→7 秒。沒裝暴風雪時：絕招打到的怪 6 秒護甲 −4。",
   "fx": {
    "ult": {
     "blizzard": {
      "radiusMul": 1.2,
      "durationAdd": 1,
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
   "freeze": 33,
   "blizzard": 34,
   "burst": 36
  }
 }
};
})(typeof window !== "undefined" ? window : globalThis);
