import type { InventorySnapshot, Item, Rarity } from "@/src/client/types/game";

export const RARITY_COLORS: Record<Rarity, number> = {
  Common: 0x9ca3af,
  Rare: 0x3b82f6,
  Epic: 0xa855f7,
  Legendary: 0xf59e0b,
};

export class InventorySystem {
  readonly rows: number;
  readonly cols: number;
  readonly capacity: number;

  private items: Array<Item | null>;
  private equipped: {
    weapon: Item | null;
    armor: Item | null;
  };

  constructor(rows = 4, cols = 5) {
    this.rows = rows;
    this.cols = cols;
    this.capacity = rows * cols;
    this.items = Array(this.capacity).fill(null);
    this.equipped = {
      weapon: null,
      armor: null,
    };
  }

  addItem(item: Item): boolean {
    const slotIndex = this.items.findIndex((slot) => slot === null);
    if (slotIndex === -1) {
      return false;
    }

    this.items[slotIndex] = item;
    return true;
  }

  getItem(index: number): Item | null {
    return this.items[index] ?? null;
  }

  interactWithSlot(
    index: number,
  ): {
    success: boolean;
    reason?: string;
    item?: Item;
    action?: "equip_weapon" | "equip_armor" | "consume";
    healAmount?: number;
  } {
    if (index < 0 || index >= this.capacity) {
      return { success: false, reason: "Slot tidak valid." };
    }

    const item = this.items[index];
    if (!item) {
      return { success: false, reason: "Slot kosong." };
    }

    if (item.type === "weapon") {
      this.equipped.weapon = item;
      return { success: true, item, action: "equip_weapon" };
    }

    if (item.type === "armor") {
      this.equipped.armor = item;
      return { success: true, item, action: "equip_armor" };
    }

    const healAmount = item.healAmount ?? 0;
    if (item.type === "consumable" && healAmount > 0) {
      this.items[index] = null;
      return { success: true, item, action: "consume", healAmount };
    }

    return { success: false, reason: `${item.name} tidak bisa digunakan.` };
  }

  useFirstConsumable(): { success: boolean; healAmount?: number; item?: Item } {
    const slotIndex = this.items.findIndex(
      (item) => item?.type === "consumable" && (item.healAmount ?? 0) > 0,
    );
    if (slotIndex === -1) {
      return { success: false };
    }

    const item = this.items[slotIndex];
    if (!item) {
      return { success: false };
    }

    this.items[slotIndex] = null;
    return {
      success: true,
      healAmount: item.healAmount ?? 0,
      item,
    };
  }

  getConsumableCount(): number {
    return this.items.filter((item) => item?.type === "consumable").length;
  }

  exportState(): {
    rows: number;
    cols: number;
    items: Array<Item | null>;
    equippedWeaponId: string | null;
    equippedArmorId: string | null;
  } {
    return {
      rows: this.rows,
      cols: this.cols,
      items: this.items.map((item) => (item ? { ...item } : null)),
      equippedWeaponId: this.equipped.weapon?.id ?? null,
      equippedArmorId: this.equipped.armor?.id ?? null,
    };
  }

  importState(state: {
    items: Array<Item | null>;
    equippedWeaponId: string | null;
    equippedArmorId: string | null;
  }): void {
    const nextItems = Array(this.capacity).fill(null) as Array<Item | null>;
    for (let i = 0; i < this.capacity; i += 1) {
      const item = state.items[i];
      nextItems[i] = item ? { ...item } : null;
    }
    this.items = nextItems;
    this.equipped.weapon =
      this.items.find((item) => item?.id === state.equippedWeaponId) ?? null;
    this.equipped.armor =
      this.items.find((item) => item?.id === state.equippedArmorId) ?? null;
  }

  getEquipmentBonuses(): { attack: number; defense: number } {
    return {
      attack: this.equipped.weapon?.attackBonus ?? 0,
      defense: this.equipped.armor?.defenseBonus ?? 0,
    };
  }

  getSnapshot(): InventorySnapshot {
    return {
      rows: this.rows,
      cols: this.cols,
      items: this.items.map((item) => (item ? { ...item } : null)),
      equipped: {
        weapon: this.equipped.weapon ? { ...this.equipped.weapon } : null,
        armor: this.equipped.armor ? { ...this.equipped.armor } : null,
      },
    };
  }
}
