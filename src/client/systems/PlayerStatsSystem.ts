import Phaser from "phaser";
import type { StatsSnapshot } from "@/src/client/types/game";

export interface PlayerStatsState {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  exp: number;
  expToNext: number;
  baseAttack: number;
  baseDefense: number;
  weaponBonus: number;
  armorBonus: number;
}

export class PlayerStatsSystem {
  private hp = 100;
  private maxHp = 100;
  private stamina = 100;
  private maxStamina = 100;
  private level = 1;
  private exp = 0;
  private expToNext = 100;

  private baseAttack = 10;
  private baseDefense = 5;
  private weaponBonus = 0;
  private armorBonus = 0;

  get attack(): number {
    return this.baseAttack + this.weaponBonus;
  }

  get defense(): number {
    return this.baseDefense + this.armorBonus;
  }

  setEquipmentBonuses(weaponBonus: number, armorBonus: number): void {
    this.weaponBonus = weaponBonus;
    this.armorBonus = armorBonus;
  }

  addExp(amount: number): { levelsGained: number } {
    this.exp += Math.max(0, Math.floor(amount));
    let levelsGained = 0;

    while (this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.level += 1;
      this.expToNext = Math.ceil(this.expToNext * 1.5);
      this.maxHp += 12;
      this.maxStamina = Math.min(160, this.maxStamina + 6);
      this.baseAttack += 2;
      this.baseDefense += 2;
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
      levelsGained += 1;
    }

    return { levelsGained };
  }

  takeDamage(amount: number): void {
    this.hp = Math.max(0, this.hp - Math.max(1, Math.floor(amount)));
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + Math.max(1, Math.floor(amount)));
  }

  restoreFullHp(): void {
    this.hp = this.maxHp;
  }

  restoreResources(): void {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
  }

  spendStamina(amount: number): boolean {
    const cost = Math.max(0, Math.floor(amount));
    if (this.stamina < cost) {
      return false;
    }
    this.stamina -= cost;
    return true;
  }

  regenStamina(amount: number): void {
    this.stamina = Math.min(
      this.maxStamina,
      this.stamina + Math.max(0, Math.floor(amount)),
    );
  }

  isAlive(): boolean {
    return this.hp > 0;
  }

  getSnapshot(): StatsSnapshot {
    return {
      hp: this.hp,
      maxHp: this.maxHp,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      level: this.level,
      exp: this.exp,
      expToNext: this.expToNext,
      attack: this.attack,
      defense: this.defense,
    };
  }

  exportState(): PlayerStatsState {
    return {
      hp: this.hp,
      maxHp: this.maxHp,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      level: this.level,
      exp: this.exp,
      expToNext: this.expToNext,
      baseAttack: this.baseAttack,
      baseDefense: this.baseDefense,
      weaponBonus: this.weaponBonus,
      armorBonus: this.armorBonus,
    };
  }

  importState(state: PlayerStatsState): void {
    this.maxHp = Math.max(1, Math.floor(state.maxHp));
    this.hp = Phaser.Math.Clamp(Math.floor(state.hp), 0, this.maxHp);
    this.maxStamina = Math.max(1, Math.floor(state.maxStamina));
    this.stamina = Phaser.Math.Clamp(Math.floor(state.stamina), 0, this.maxStamina);
    this.level = Math.max(1, Math.floor(state.level));
    this.exp = Math.max(0, Math.floor(state.exp));
    this.expToNext = Math.max(1, Math.floor(state.expToNext));
    this.baseAttack = Math.max(1, Math.floor(state.baseAttack));
    this.baseDefense = Math.max(0, Math.floor(state.baseDefense));
    this.weaponBonus = Math.max(0, Math.floor(state.weaponBonus));
    this.armorBonus = Math.max(0, Math.floor(state.armorBonus));
  }
}
