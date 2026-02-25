import Phaser from "phaser";
import {
  createBossRewardItem,
  createQuestRewardItem,
} from "@/src/client/systems/LootSystem";
import type {
  QuestReward,
  QuestSnapshot,
  QuestStatus,
} from "@/src/client/types/game";

const FOREST_TARGET_KILLS = 5;
const RIFT_TARGET_KILLS = 9;
const BOSS_TARGET_KILLS = 1;

export class QuestSystem {
  private forestStatus: QuestStatus = "not_started";
  private forestKills = 0;

  private riftStatus: QuestStatus = "not_started";
  private riftKills = 0;

  private bossStatus: QuestStatus = "not_started";
  private bossKills = 0;

  startForestQuest(): boolean {
    if (this.forestStatus !== "not_started") {
      return false;
    }
    this.forestStatus = "active";
    return true;
  }

  registerForestKill(): boolean {
    if (this.forestStatus !== "active") {
      return false;
    }

    this.forestKills = Math.min(FOREST_TARGET_KILLS, this.forestKills + 1);
    if (this.forestKills >= FOREST_TARGET_KILLS) {
      this.forestStatus = "completed";
    }
    return true;
  }

  claimForestReward(): QuestReward | null {
    if (this.forestStatus !== "completed") {
      return null;
    }

    this.forestStatus = "rewarded";
    return {
      exp: 150,
      item: createQuestRewardItem(),
    };
  }

  startBossQuest(): boolean {
    if (this.forestStatus !== "rewarded" || this.bossStatus !== "not_started") {
      return false;
    }

    this.bossStatus = "active";
    return true;
  }

  startRiftQuest(): boolean {
    if (this.forestStatus !== "rewarded" || this.riftStatus !== "not_started") {
      return false;
    }

    this.riftStatus = "active";
    return true;
  }

  registerRiftKill(): boolean {
    if (this.riftStatus !== "active") {
      return false;
    }

    this.riftKills = Math.min(RIFT_TARGET_KILLS, this.riftKills + 1);
    if (this.riftKills >= RIFT_TARGET_KILLS) {
      this.riftStatus = "completed";
    }
    return true;
  }

  registerBossKill(): boolean {
    if (this.bossStatus !== "active") {
      return false;
    }

    this.bossKills = BOSS_TARGET_KILLS;
    this.bossStatus = "completed";
    return true;
  }

  claimBossReward(): QuestReward | null {
    if (this.bossStatus !== "completed" || this.riftStatus !== "completed") {
      return null;
    }

    this.bossStatus = "rewarded";
    this.riftStatus = "rewarded";
    return {
      exp: 260,
      item: createBossRewardItem(),
    };
  }

  getForestStatus(): QuestStatus {
    return this.forestStatus;
  }

  getBossStatus(): QuestStatus {
    return this.bossStatus;
  }

  getRiftStatus(): QuestStatus {
    return this.riftStatus;
  }

  getSnapshot(): QuestSnapshot {
    const entries = [
      {
        id: "forest" as const,
        title: "Misi 1: Bayangan di Hutan Terlarang",
        description: "Kalahkan 5 makhluk kegelapan untuk melindungi perbatasan.",
        status: this.forestStatus,
        progress: this.forestKills,
        target: FOREST_TARGET_KILLS,
      },
      {
        id: "rift" as const,
        title: "Misi 2: Pembersihan Ebon Rift",
        description: "Kalahkan 9 makhluk dungeon untuk menstabilkan rift.",
        status: this.riftStatus,
        progress: this.riftKills,
        target: RIFT_TARGET_KILLS,
      },
      {
        id: "boss" as const,
        title: "Misi 3: Jantung Kegelapan",
        description: "Masuk dungeon dan kalahkan Shadow Warden.",
        status: this.bossStatus,
        progress: this.bossKills,
        target: BOSS_TARGET_KILLS,
      },
    ];

    const activeQuest = entries.find((quest) => quest.status === "active");

    return {
      activeTitle: activeQuest?.title ?? "Tidak ada quest aktif",
      entries,
    };
  }

  exportState(): {
    forestStatus: QuestStatus;
    forestKills: number;
    riftStatus: QuestStatus;
    riftKills: number;
    bossStatus: QuestStatus;
    bossKills: number;
  } {
    return {
      forestStatus: this.forestStatus,
      forestKills: this.forestKills,
      riftStatus: this.riftStatus,
      riftKills: this.riftKills,
      bossStatus: this.bossStatus,
      bossKills: this.bossKills,
    };
  }

  importState(state: {
    forestStatus?: QuestStatus;
    forestKills?: number;
    riftStatus?: QuestStatus;
    riftKills?: number;
    bossStatus?: QuestStatus;
    bossKills?: number;
  }): void {
    this.forestStatus = state.forestStatus ?? "not_started";
    this.forestKills = Phaser.Math.Clamp(state.forestKills ?? 0, 0, FOREST_TARGET_KILLS);
    this.bossStatus = state.bossStatus ?? "not_started";
    this.bossKills = Phaser.Math.Clamp(state.bossKills ?? 0, 0, BOSS_TARGET_KILLS);

    if (state.riftStatus) {
      this.riftStatus = state.riftStatus;
      this.riftKills = Phaser.Math.Clamp(state.riftKills ?? 0, 0, RIFT_TARGET_KILLS);
      return;
    }

    // Backward compatibility for old saves before rift quest existed.
    if (this.bossStatus === "active") {
      this.riftStatus = "active";
      this.riftKills = 0;
      return;
    }
    if (this.bossStatus === "completed") {
      this.riftStatus = "completed";
      this.riftKills = RIFT_TARGET_KILLS;
      return;
    }
    if (this.bossStatus === "rewarded") {
      this.riftStatus = "rewarded";
      this.riftKills = RIFT_TARGET_KILLS;
      return;
    }

    this.riftStatus = "not_started";
    this.riftKills = 0;
  }
}
