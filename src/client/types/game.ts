export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";
export type ItemType = "weapon" | "armor" | "consumable";
export type QuestStatus = "not_started" | "active" | "completed" | "rewarded";

export interface Item {
  id: string;
  name: string;
  type: ItemType;
  rarity: Rarity;
  description?: string;
  attackBonus?: number;
  defenseBonus?: number;
  healAmount?: number;
}

export interface StatsSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  exp: number;
  expToNext: number;
  attack: number;
  defense: number;
}

export interface InventorySnapshot {
  rows: number;
  cols: number;
  items: Array<Item | null>;
  equipped: {
    weapon: Item | null;
    armor: Item | null;
  };
}

export interface QuestEntrySnapshot {
  id: "forest" | "rift" | "boss";
  title: string;
  description: string;
  status: QuestStatus;
  progress: number;
  target: number;
}

export interface QuestSnapshot {
  activeTitle: string;
  entries: QuestEntrySnapshot[];
}

export interface QuestReward {
  exp: number;
  item: Item;
}

export interface SkillSnapshot {
  name: string;
  key: string;
  cooldownMs: number;
  remainingMs: number;
}

export interface WorldSnapshot {
  worldWidth: number;
  worldHeight: number;
  playerX: number;
  playerY: number;
  captainX: number;
  captainY: number;
  portalActive: boolean;
  villagePortalX: number;
  villagePortalY: number;
  dungeonPortalX: number;
  dungeonPortalY: number;
  enemyPositions: Array<{ x: number; y: number }>;
  bossAlive: boolean;
  bossX: number;
  bossY: number;
}

export interface UiPayload {
  stats: StatsSnapshot;
  inventory: InventorySnapshot;
  quest: QuestSnapshot;
  skill: SkillSnapshot;
  world: WorldSnapshot;
  message: string;
}
