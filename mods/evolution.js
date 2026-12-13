// 與四種攻擊塔共用專精解鎖、升級扣款及事件。書本塔只有 Lv1 → Lv2。
(function (root) {
  "use strict";
  const TG = root.TG || require("../engine.js");
  const bonus = 6, radius = 95, boost = 12;
  TG.BRANCHES.book = {
    A: { name: "智慧之塔", desc: "答對多得能量的次數上限增加 " + bonus + " 次" },
    B: { name: "真理之塔", radius, boost, desc: "距離 " + radius + " 內的攻擊塔傷害 +" + boost + "%" }
  };
  TG.BRANCHES.arrow.A.desc = "射程 +60、單發傷害 ×2.2，射速減半，適合打王";
  TG.BRANCHES.arrow.B.desc = "一次瞄準最多 3 隻，適合攔截大群怪物";
  TG.BRANCHES.mage.A.desc = "連鎖最多 4 隻，每跳傷害少 25%，適合成群敵人";
  TG.BRANCHES.mage.B.desc = "爆炸半徑 +10，15% 機率將普通怪變成青蛙";
  TG.BRANCHES.ice.A.desc = "半徑 40 內群體減速，適合路口";
  TG.BRANCHES.ice.B.desc = "單體冰凍 1.2 秒，攻擊間隔 ×1.6";
  TG.BRANCHES.cannon.A.desc = "射程 +50，能打飛行怪，兼顧多條路線";
  TG.BRANCHES.cannon.B.desc = "地面埋雷，傷害 ×1.4，適合密集地面怪";

  TG.bookExtraCap = s => s && s.towers && s.towers.some(t => t.type === "book" && t.branch === "A") ? bonus : 0;
  TG.inBookAura = (book, tw) => tw.type !== "book" && Math.hypot(book.x - tw.x, book.y - tw.y) <= radius;
  TG.hasBookAura = (s, tw) => s.towers.some(t => t.type === "book" && t.branch === "B" && !(t.sealT > 0) && TG.inBookAura(t, tw));
  TG.registerMod({
    towerStats(stats, tw, s) {
      if (s.bookBuilt && TG.hasBookAura(s, tw)) return { ...stats, dmg: stats.dmg * (1 + boost / 100) };
    }
  });

  TG.setTowerAim = (tw, aim) => {
    if (!tw || tw.type === "book" || !["front", "strong", "weak"].includes(aim)) return false;
    tw.aim = aim;
    return true;
  };
})(typeof window === "undefined" ? globalThis : window);
