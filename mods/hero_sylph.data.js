// 森林精靈技能樹、絕招資料：由 node _data/gen_data.mjs 從 _data/hero_sylph.json 產生，勿手改（格式見 mods/CONTRACT_v3.md）
(function (root) {
  const TG = root.TG || (typeof require !== "undefined" ? require("../engine.js") : null);
  if (!TG) return;
  TG.DATA_HERO_SYLPH = {
 "_about": "森林精靈（程式代號 sylph）主角資料。③精靈組。格式見 mods/CONTRACT_hero.md §3；改完跑 node _data/gen_data.mjs --only=hero_sylph。等級、經驗、答題怒氣、詠唱、徽章組、封頂、詠唱路線節點四位共用（_data/knight_tree.json），這裡不要重寫。主題文法（助動詞 G06、不定詞與動名詞 G09）只影響絕招浮現的英文字與介紹文字，不影響出題與數值。",
 "version": 1,
 "id": "sylph",
 "intro": {
  "line": "召喚樹靈擋路、幫城堡回血、讓塔更快",
  "fit": "喜歡幫忙、看顧全隊",
  "theme": "助動詞與不定詞",
  "note": "每一關先答 1 題，普攻的纏住和守門藤蔓才會開始（答對答錯都算）。"
 },
 "stageNames": [
  "林間幼苗",
  "青葉使者",
  "銀露精靈",
  "金枝賢靈",
  "星光傳說",
  "暮影古靈",
  "晨暮世界樹之靈"
 ],
 "badgeTitle": "文法森靈",
 "basic": {
  "_note": "主角版基本數值（11-29 regression 校正）。dmgMin＝低等級傷害保底（前三關沒有夥伴擋路）；gateReach＝守門藤蔓：魔王停在城門時普攻伸得到牠的最遠距離（本關作答 gateNeedAnswer 題後才生效）；普攻纏住：減速 15%、1.5 秒（和別的減速取最大值）",
  "stats": {
   "hp": 190,
   "hpPerLv": 20,
   "dmg": 12,
   "dmgPerLv": 1.6,
   "dmgMin": 28,
   "cd": 1,
   "range": 80
  },
  "gateReach": 360,
  "gateNeedAnswer": 1,
  "tangleNeedAnswer": 1,
  "tangle": 0.15,
  "tangleTime": 1.5
 },
 "own": {
  "per": 1,
  "cap": 15,
  "summon": 5,
  "rule": "自己召出的樹靈每擋住怪 1 秒 +1（每隻分開算）；召喚神獸 1 次 +5（合計每波最多 15）"
 },
 "ults": {
  "treeGuard": {
   "name": "樹靈守衛",
   "path": "forest",
   "unlock": {
    "lv": 1
   },
   "words": [
    "grow",
    "grew",
    "grown"
   ],
   "count": 2,
   "cap": 2,
   "duration": 8,
   "durationCap": 12,
   "hp": 150,
   "hpPerLv": 25,
   "atk": 2,
   "atkReach": 24,
   "strike": {
    "mul": 10,
    "radius": 150,
    "slow": 0.5,
    "slowTime": 4,
    "beats": 3,
    "gap": 0.2
   },
   "king": {
    "hpMul": 2,
    "capAdd": 2,
    "durationAdd": 2,
    "atkMul": 1.5,
    "strikeMul": 1.25
   },
   "short": "怪最多的路長出 2 隻樹靈擋路",
   "desc": "在地面怪最多的那條路召出 2 隻樹靈擋路 8 秒（詠唱答對更久，最長 12 秒），每隻擋 2 隻地面怪，並每秒用荊棘刺 1 隻身邊的怪（2 倍普攻傷害）；樹根同時刺傷樹靈前後的地面怪（共 10 倍普攻傷害）並纏住它們（減速 50% 4 秒，魔王只吃 3 成）。擋不住飛行怪。"
  },
  "blessing": {
   "name": "森之祝福",
   "path": "life",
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
    "may",
    "can",
    "will"
   ],
   "towerSpd": 0.3,
   "duration": 6,
   "durationCap": 10,
   "heal": 2,
   "healPerStage": 4,
   "rain": {
    "mul": 2,
    "beats": 3,
    "gap": 0.2
   },
   "short": "塔打更快，城堡回 2 命",
   "desc": "全部的塔攻速 +30% 6 秒（詠唱答對更久；和狂熱、卡片合計最多 ×1.6）；城堡回 2 命（每關合計最多回 4 命、不超過開局命數）；花雨打全場（共 2 倍普攻傷害，可打飛行）。"
  },
  "stampede": {
   "name": "萬獸奔騰",
   "path": "chant",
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
    "run",
    "ran",
    "running"
   ],
   "beats": 3,
   "gap": 0.3,
   "mul": 1.4,
   "push": 8,
   "short": "鹿群衝過怪最多的路",
   "desc": "鹿群沿怪最多的那條路衝三波，每波對整條路的怪 1.4 倍普攻傷害並往回推一點（魔王不會被推），可打飛行。"
  }
 },
 "tree": {
  "paths": [
   {
    "id": "forest",
    "name": "森語",
    "groups": [
     "A",
     "B"
    ],
    "role": "樹靈更硬、更多、會打怪；配樹靈守衛"
   },
   {
    "id": "life",
    "name": "生機",
    "groups": [
     "C",
     "D"
    ],
    "role": "回血、神獸、纏住、塔加速；配森之祝福"
   },
   {
    "id": "chant",
    "name": "詠唱",
    "groups": [
     "E",
     "F"
    ],
    "role": "怒氣與詠唱加成、萬獸奔騰；英文答得越準越強"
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
    "l1",
    "v1",
    "c1"
   ]
  },
  "nodes": [
   {
    "id": "l1",
    "path": "forest",
    "tier": 1,
    "lv": 3,
    "cost": 1,
    "need": null,
    "badge": null,
    "name": "樹靈更硬",
    "short": "樹靈血厚、撐更久",
    "fx": {
     "ult": {
      "treeGuard": {
       "hpAdd": 0.5,
       "durationAdd": 0.5
      }
     }
    },
    "fxAlt": {
     "stat": {
      "dmgAdd": 0.08
     }
    },
    "desc": "樹靈血量 +50%、多撐 0.5 秒。沒裝樹靈守衛時：普攻傷害 +8%。"
   },
   {
    "id": "l2",
    "path": "forest",
    "tier": 2,
    "lv": 5,
    "cost": 2,
    "need": "l1",
    "badge": null,
    "name": "多擋一隻",
    "short": "每隻樹靈多擋 1 隻",
    "fx": {
     "ult": {
      "treeGuard": {
       "capAdd": 1
      }
     }
    },
    "fxAlt": {
     "stat": {
      "dmgAdd": 0.1
     }
    },
    "desc": "每隻樹靈同時多擋 1 隻地面怪。沒裝樹靈守衛時：普攻傷害 +10%。"
   },
   {
    "id": "l3",
    "path": "forest",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "l2",
    "badge": null,
    "name": "樹靈出拳",
    "short": "樹靈打得更重",
    "fx": {
     "ult": {
      "treeGuard": {
       "atk": 0.6
      }
     }
    },
    "fxAlt": {
     "stat": {
      "cdMul": 0.9
     }
    },
    "desc": "樹靈每秒的攻擊從普攻 2 倍提高到 2.6 倍。沒裝樹靈守衛時：普攻攻速約 +11%。"
   },
   {
    "id": "lA",
    "path": "forest",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "l2",
    "badge": {
     "group": "A",
     "tier": "silver",
     "n": 2
    },
    "name": "藤蔓纏身",
    "short": "纏住的怪更怕打",
    "fx": {
     "rule": {
      "rootVuln": 0.15
     }
    },
    "fxGold": {
     "rule": {
      "rootVuln": 0.22
     }
    },
    "desc": "被纏住或被樹靈擋住的怪，受到所有傷害 +15%（金牌組 +22%）。屬於「易傷」，和其他易傷取最大值、不相加。"
   },
   {
    "id": "l4",
    "path": "forest",
    "tier": 4,
    "lv": 10,
    "cost": 3,
    "need": "l3",
    "badge": null,
    "name": "守衛・延長",
    "short": "樹靈多撐 2 秒",
    "fx": {
     "ult": {
      "treeGuard": {
       "durationAdd": 2,
       "strikeMul": 1.25,
       "countsAsMul": 1.1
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
    "desc": "樹靈多撐 2 秒、樹根傷害 +25%。沒裝樹靈守衛時：放任何絕招後 5 秒普攻攻速 +30%。"
   },
   {
    "id": "lB",
    "path": "forest",
    "tier": 4,
    "lv": 10,
    "cost": 2,
    "need": "l3",
    "badge": {
     "group": "B",
     "tier": "silver",
     "n": 2
    },
    "name": "守望藤蔓",
    "short": "射得遠、纏得久",
    "fx": {
     "stat": {
      "rangeAdd": 12
     },
     "rule": {
      "tangleTimeAdd": 0.5
     }
    },
    "fxGold": {
     "stat": {
      "rangeAdd": 18
     },
     "rule": {
      "tangleTimeAdd": 1
     }
    },
    "desc": "普攻射程 +12、纏住時間 +0.5 秒（金牌組：射程 +18、+1 秒）。"
   },
   {
    "id": "l5",
    "path": "forest",
    "tier": 5,
    "lv": 15,
    "cost": 4,
    "need": "l4",
    "badge": null,
    "name": "樹靈成林",
    "short": "多召 1 隻樹靈",
    "fx": {
     "ult": {
      "treeGuard": {
       "countAdd": 1
      }
     }
    },
    "fxAlt": {
     "stat": {
      "dmgAdd": 0.2
     }
    },
    "desc": "樹靈守衛多召 1 隻樹靈（共 3 隻）。沒裝樹靈守衛時：普攻傷害 +20%。"
   },
   {
    "id": "l6",
    "path": "forest",
    "tier": 6,
    "lv": 20,
    "cost": 4,
    "need": "l5",
    "badge": null,
    "capstone": true,
    "name": "古樹之王",
    "short": "1 隻樹靈變巨大古樹",
    "fx": {
     "ult": {
      "treeGuard": {
       "king": true,
       "countsAsMul": 1.15
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "castSpirit": 4
      }
     }
    },
    "desc": "第 1 隻樹靈變成古樹之王：血量 ×2、多擋 2 隻、多撐 2 秒、出拳 ×1.5，樹根傷害 +25%。沒裝樹靈守衛時：放任何絕招後在怪最多的路召 1 隻樹靈 4 秒。"
   },
   {
    "id": "v1",
    "path": "life",
    "tier": 1,
    "lv": 3,
    "cost": 1,
    "need": null,
    "badge": null,
    "name": "生命泉水",
    "short": "回血快、打更痛",
    "fx": {
     "stat": {
      "hpMul": 0.1,
      "regenAdd": 4,
      "dmgAdd": 0.08
     }
    },
    "desc": "精靈血量 +10%、每秒回血 +4、普攻傷害 +8%。"
   },
   {
    "id": "v2",
    "path": "life",
    "tier": 2,
    "lv": 5,
    "cost": 2,
    "need": "v1",
    "badge": null,
    "name": "呼朋引伴",
    "short": "神獸威力 +20%",
    "fx": {
     "rule": {
      "summonAdd": 0.2
     }
    },
    "desc": "召喚的神獸威力 +20%。"
   },
   {
    "id": "v3",
    "path": "life",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "v2",
    "badge": null,
    "name": "纏住加深",
    "short": "普攻讓怪更慢",
    "fx": {
     "rule": {
      "tangleSlow": 0.25
     }
    },
    "desc": "普攻纏住的減速 15%→25%（和別的減速取最大值、不相乘）。"
   },
   {
    "id": "vC",
    "path": "life",
    "tier": 3,
    "lv": 7,
    "cost": 2,
    "need": "v2",
    "badge": {
     "group": "C",
     "tier": "silver",
     "n": 2
    },
    "name": "花粉迷霧",
    "short": "放招時全場變慢",
    "fx": {
     "rule": {
      "castSlow": {
       "slow": 0.2,
       "time": 3
      }
     }
    },
    "fxGold": {
     "rule": {
      "castSlow": {
       "slow": 0.25,
       "time": 4
      }
     }
    },
    "desc": "放任何絕招時，全場的怪慢 20% 3 秒（金牌組 25%、4 秒；魔王只吃 3 成）。"
   },
   {
    "id": "v4",
    "path": "life",
    "tier": 4,
    "lv": 10,
    "cost": 3,
    "need": "v3",
    "badge": null,
    "name": "祝福・加長",
    "short": "祝福多 3 秒、更快",
    "fx": {
     "ult": {
      "blessing": {
       "durationAdd": 3,
       "spdAdd": 0.05,
       "countsAsMul": 1.1
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "castBloom": {
        "time": 4,
        "spd": 0.2
       }
      }
     }
    },
    "desc": "森之祝福多 3 秒、塔攻速加成 30%→35%。沒裝森之祝福時：放任何絕招後 4 秒全部的塔攻速 +20%。"
   },
   {
    "id": "vD",
    "path": "life",
    "tier": 4,
    "lv": 10,
    "cost": 2,
    "need": "v3",
    "badge": {
     "group": "D",
     "tier": "silver",
     "n": 2
    },
    "name": "花開時節",
    "short": "召神獸時塔加速",
    "fx": {
     "rule": {
      "summonBloom": {
       "time": 4,
       "spd": 0.15
      }
     }
    },
    "fxGold": {
     "rule": {
      "summonBloom": {
       "time": 6,
       "spd": 0.2
      }
     }
    },
    "desc": "召喚神獸後，全部的塔攻速 +15% 4 秒（金牌組 +20%、6 秒）。"
   },
   {
    "id": "v5",
    "path": "life",
    "tier": 5,
    "lv": 15,
    "cost": 4,
    "need": "v4",
    "badge": null,
    "name": "怒氣蓄得快",
    "short": "本職怒氣加倍",
    "fx": {
     "rage": {
      "ownPer": 2,
      "ownCap": 25,
      "keepAfterCast": 10
     }
    },
    "desc": "樹靈擋怪與召喚神獸的怒氣加倍、每波最多 25（原本 15）；放完絕招多留 10 怒氣（和餘韻合計最多 40）。"
   },
   {
    "id": "v6",
    "path": "life",
    "tier": 6,
    "lv": 20,
    "cost": 4,
    "need": "v5",
    "badge": null,
    "capstone": true,
    "name": "萬物復甦",
    "short": "回血上限多 1 命",
    "fx": {
     "rule": {
      "healCapAdd": 1
     },
     "ult": {
      "blessing": {
       "healAdd": 1,
       "countsAsMul": 1.1
      }
     }
    },
    "fxAlt": {
     "rule": {
      "healCapAdd": 1
     },
     "ult": {
      "any": {
       "castHeal": 1
      }
     }
    },
    "desc": "每關回血上限 4→5 命、森之祝福一次回 3 命。沒裝森之祝福時：放任何絕招後回 1 命（上限一樣 5 命、不超過開局命數）。"
   },
   {
    "id": "l7",
    "path": "forest",
    "tier": 7,
    "lv": 25,
    "cost": 5,
    "need": "l5",
    "badge": null,
    "name": "深根",
    "short": "樹靈更硬、撐更久",
    "desc": "樹靈血量 +25%、多撐 1 秒。",
    "fx": {
     "rule": {
      "spiritHpMul": 1.25,
      "spiritTimeAdd": 1
     }
    }
   },
   {
    "id": "l8",
    "path": "forest",
    "tier": 8,
    "lv": 30,
    "cost": 6,
    "need": "l7",
    "badge": null,
    "capstone2": true,
    "name": "暮影古林",
    "short": "古樹擋魔王更久",
    "desc": "樹靈擋得住魔王的時間：前 3 成→前 4 成；古樹（l6）倒下時，旁邊地面怪被纏住 1 秒（魔王 ×0.3）。沒裝樹靈守衛時：每次放絕招，在城門前多種 1 隻撐 4 秒的小樹靈。",
    "fx": {
     "ult": {
      "treeGuard": {
       "bossHoldFrac": 0.4,
       "fallRoot": {
        "t": 1
       }
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "gateSpirit": {
        "t": 4,
        "cap": 2
       }
      }
     }
    }
   },
   {
    "id": "v7",
    "path": "life",
    "tier": 7,
    "lv": 25,
    "cost": 5,
    "need": "v5",
    "badge": null,
    "name": "露光",
    "short": "神獸給的怒氣更多",
    "desc": "召喚神獸時本職怒氣 +5→+7；普攻纏住減速 15%→20%。",
    "fx": {
     "rule": {
      "summonOwnRage": 7,
      "tangleSlow": 0.2
     }
    }
   },
   {
    "id": "v8",
    "path": "life",
    "tier": 8,
    "lv": 30,
    "cost": 6,
    "need": "v7",
    "badge": null,
    "capstone2": true,
    "name": "生生不息",
    "short": "祝福時塔也變快",
    "desc": "森之祝福期間全塔攻速 +8%（全塔攻速池 ≤0.5）；回城血仍是每關最多 4 命，不加。沒裝森之祝福時：放任何絕招後 5 秒全塔攻速 +6%。",
    "fx": {
     "ult": {
      "blessing": {
       "spdAdd": 0.08
      }
     }
    },
    "fxAlt": {
     "ult": {
      "any": {
       "afterCastTowerSpd": {
        "time": 5,
        "spd": 0.06
       }
      }
     }
    }
   }
  ]
 },
 "chantPath": {
  "c4": {
   "name": "萬獸奔騰・強化",
   "desc": "萬獸奔騰傷害 +15%、推得更遠（每波多推 4）。沒裝萬獸奔騰時：絕招打到的怪 6 秒護甲 −4。",
   "fx": {
    "ult": {
     "stampede": {
      "countsAsMul": 1.25,
      "mul": 1.15,
      "pushAdd": 4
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
 "companion": {
  "_note": "夥伴版森林精靈（花能量＋冷卻、不答題）。strike＝召樹靈時樹根刺傷附近地面怪（夥伴普攻傷害的倍數）、strikeRadius＝沿路前後幾格",
  "dmg": 7,
  "dmgPerLv": 1.4,
  "cd": 0.8,
  "ultCd": 22,
  "dur": 6,
  "cap": 2,
  "strike": 3,
  "strikeRadius": 40
 },
 "teamPower": {
  "_note": "ultBase＝三招每次施放價值的設計估值（約 33～36 個普攻單位）；顯示戰力三招一律用 ultValue。scaleByLv＝1～20 級校正值（對齊騎士顯示戰力）",
  "ultBase": {
   "treeGuard": 33,
   "blessing": 34,
   "stampede": 36
  },
  "ultValue": 34,
  "nodePoint": 0.02,
  "scaleByLv": [
   0.69,
   0.812,
   1.046,
   1.183,
   1.528,
   1.654,
   1.813,
   1.936,
   2.23,
   2.206,
   2.2,
   2.397,
   2.376,
   2.393,
   2.122,
   2.312,
   2.294,
   2.306,
   2.31,
   2.415
  ]
 }
};
})(typeof window !== "undefined" ? window : globalThis);
