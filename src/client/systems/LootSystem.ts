import { customAlphabet } from "nanoid";
import type { Item, Rarity } from "@/src/client/types/game";

const nano = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 10);

function nextId(prefix: string): string {
  return `${prefix}-${nano()}`;
}

type LootTemplate = Omit<Item, "id">;

const LOOT_POOL: LootTemplate[] = [
  {
    name: "Pisau Rekrut",
    type: "weapon",
    rarity: "Common",
    attackBonus: 2,
  },
  {
    name: "Chainmail Usang",
    type: "armor",
    rarity: "Common",
    defenseBonus: 2,
  },
  {
    name: "Ramuan Minor",
    type: "consumable",
    rarity: "Common",
    healAmount: 25,
    description: "Memulihkan 25 HP.",
  },
  {
    name: "Pedang Ranger",
    type: "weapon",
    rarity: "Rare",
    attackBonus: 4,
  },
  {
    name: "Armor Penjaga Hutan",
    type: "armor",
    rarity: "Rare",
    defenseBonus: 4,
  },
  {
    name: "Ramuan Menengah",
    type: "consumable",
    rarity: "Rare",
    healAmount: 45,
    description: "Memulihkan 45 HP.",
  },
  {
    name: "Blade of Dawn",
    type: "weapon",
    rarity: "Epic",
    attackBonus: 7,
  },
  {
    name: "Aegis of Valtherion",
    type: "armor",
    rarity: "Epic",
    defenseBonus: 7,
  },
  {
    name: "Elixir Cahaya",
    type: "consumable",
    rarity: "Epic",
    healAmount: 70,
    description: "Memulihkan 70 HP.",
  },
  {
    name: "Sunbreak Excalis",
    type: "weapon",
    rarity: "Legendary",
    attackBonus: 11,
  },
  {
    name: "Ambrosia Kerajaan",
    type: "consumable",
    rarity: "Legendary",
    healAmount: 100,
    description: "Memulihkan seluruh vitalitas tempur.",
  },
  {
    name: "Royal Bulwark",
    type: "armor",
    rarity: "Legendary",
    defenseBonus: 11,
  },
];

function pickRarity(): Rarity {
  const roll = Math.random() * 100;
  if (roll <= 52) {
    return "Common";
  }
  if (roll <= 82) {
    return "Rare";
  }
  if (roll <= 96) {
    return "Epic";
  }
  return "Legendary";
}

export function rollLoot(): Item {
  const rarity = pickRarity();
  const candidates = LOOT_POOL.filter((item) => item.rarity === rarity);
  const selected = candidates[Math.floor(Math.random() * candidates.length)];
  return {
    ...selected,
    id: nextId("loot"),
  };
}

export function createStarterItems(): Item[] {
  return [
    {
      id: nextId("starter"),
      name: "Pedang Latihan Valtherion",
      type: "weapon",
      rarity: "Common",
      attackBonus: 3,
      description: "Pedang awal untuk kesatria muda.",
    },
    {
      id: nextId("starter"),
      name: "Armor Kulit Pemula",
      type: "armor",
      rarity: "Common",
      defenseBonus: 2,
      description: "Armor ringan untuk misi perbatasan.",
    },
    {
      id: nextId("starter"),
      name: "Ramuan Awal",
      type: "consumable",
      rarity: "Common",
      healAmount: 30,
      description: "Bekal dari markas penjaga.",
    },
  ];
}

export function createQuestRewardItem(): Item {
  return {
    id: nextId("quest"),
    name: "Pedang Kapten Penjaga",
    type: "weapon",
    rarity: "Rare",
    attackBonus: 5,
    description: "Hadiah resmi dari Kapten Pengawal.",
  };
}

export function createBossRewardItem(): Item {
  return {
    id: nextId("quest"),
    name: "Armor Cahaya Valtherion",
    type: "armor",
    rarity: "Legendary",
    defenseBonus: 12,
    description: "Armor suci peninggalan dinasti raja.",
  };
}
