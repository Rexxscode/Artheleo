import type { QuestStatus } from "@/src/client/types/game";
import type { Item } from "@/src/client/types/game";
import type { PlayerStatsState } from "@/src/client/systems/PlayerStatsSystem";

const SAVE_KEY = "artheleo_save_v2";

export interface EnemySaveState {
  x: number;
  y: number;
  hp: number;
  attackPower: number;
  speed: number;
  kind: "normal" | "elite";
}

export interface BossSaveState {
  x: number;
  y: number;
  hp: number;
}

export interface GameSaveState {
  version: 2;
  savedAt: string;
  player: {
    x: number;
    y: number;
  };
  stats: PlayerStatsState;
  inventory: {
    items: Array<Item | null>;
    equippedWeaponId: string | null;
    equippedArmorId: string | null;
  };
  quests: {
    forestStatus: QuestStatus;
    forestKills: number;
    riftStatus?: QuestStatus;
    riftKills?: number;
    bossStatus: QuestStatus;
    bossKills: number;
  };
  world: {
    portalActive: boolean;
    dungeonWaveSpawned: boolean;
    enemies: EnemySaveState[];
    boss: BossSaveState | null;
  };
}

export function saveGameState(payload: GameSaveState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // ignore write errors to keep gameplay uninterrupted
  }
}

export function loadGameState(): GameSaveState | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as GameSaveState;
    if (!parsed || parsed.version !== 2) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSaveData(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return Boolean(window.localStorage.getItem(SAVE_KEY));
}

export function clearSaveData(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(SAVE_KEY);
}
