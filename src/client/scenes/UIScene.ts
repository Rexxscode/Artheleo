import Phaser from "phaser";
import {
  INVENTORY_ICON_BY_ITEM_NAME,
  INVENTORY_ICON_FALLBACK_KEY,
} from "@/src/client/config/assetRegistry";
import { WorldScene } from "@/src/client/scenes/WorldScene";
import { RARITY_COLORS } from "@/src/client/systems/InventorySystem";
import type { InventorySnapshot, Item, UiPayload } from "@/src/client/types/game";

interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const INVENTORY_ROWS = 4;
const INVENTORY_COLS = 5;

export class UIScene extends Phaser.Scene {
  private worldScene!: WorldScene;

  private hudBg!: Phaser.GameObjects.Graphics;
  private questBg!: Phaser.GameObjects.Graphics;
  private minimapBg!: Phaser.GameObjects.Graphics;
  private messageBg!: Phaser.GameObjects.Rectangle;

  private hpLabel!: Phaser.GameObjects.Text;
  private staminaLabel!: Phaser.GameObjects.Text;
  private expLabel!: Phaser.GameObjects.Text;
  private statLine!: Phaser.GameObjects.Text;
  private skillText!: Phaser.GameObjects.Text;

  private hpBarBg!: Phaser.GameObjects.Rectangle;
  private hpBarFill!: Phaser.GameObjects.Rectangle;
  private staminaBarBg!: Phaser.GameObjects.Rectangle;
  private staminaBarFill!: Phaser.GameObjects.Rectangle;
  private expBarBg!: Phaser.GameObjects.Rectangle;
  private expBarFill!: Phaser.GameObjects.Rectangle;

  private questTitleText!: Phaser.GameObjects.Text;
  private questLinesText!: Phaser.GameObjects.Text;

  private minimapTitle!: Phaser.GameObjects.Text;
  private minimapGraphics!: Phaser.GameObjects.Graphics;

  private messageText!: Phaser.GameObjects.Text;

  private inventoryPanel!: Phaser.GameObjects.Container;
  private inventoryBg!: Phaser.GameObjects.Graphics;
  private inventoryDetailsBg!: Phaser.GameObjects.Graphics;
  private inventoryTitle!: Phaser.GameObjects.Text;
  private inventoryLegendTexts: Phaser.GameObjects.Text[] = [];
  private inventorySlots: Phaser.GameObjects.Rectangle[] = [];
  private inventorySlotIcons: Phaser.GameObjects.Image[] = [];
  private inventorySlotTexts: Phaser.GameObjects.Text[] = [];
  private equipmentText!: Phaser.GameObjects.Text;
  private inventoryStatsText!: Phaser.GameObjects.Text;
  private inventoryHelpText!: Phaser.GameObjects.Text;
  private itemDetailText!: Phaser.GameObjects.Text;

  private inventoryVisible = false;
  private inventoryKey!: Phaser.Input.Keyboard.Key;

  private lastPayload: UiPayload | null = null;

  private hpBarMaxWidth = 100;
  private staminaBarMaxWidth = 100;
  private expBarMaxWidth = 100;
  private minimapInner: RectBounds = { x: 0, y: 0, width: 1, height: 1 };

  constructor() {
    super("UIScene");
  }

  create(): void {
    this.worldScene = this.scene.get("WorldScene") as WorldScene;
    this.worldScene.events.on("ui-update", this.onUiUpdate, this);

    this.createHudObjects();
    this.createMiniMapObjects();
    this.createMessageObjects();
    this.createInventoryPanel();

    if (!this.input.keyboard) {
      throw new Error("Keyboard input tidak tersedia pada UI.");
    }
    this.inventoryKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.I);

    this.scale.on("resize", this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.worldScene.events.off("ui-update", this.onUiUpdate, this);
      this.scale.off("resize", this.onResize, this);
    });

    this.layoutUi();
    this.worldScene.requestUiSync();
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.inventoryKey)) {
      this.inventoryVisible = !this.inventoryVisible;
      this.inventoryPanel.setVisible(this.inventoryVisible);
      if (this.inventoryVisible) {
        this.worldScene.requestUiSync();
      }
    }
  }

  private createHudObjects(): void {
    this.hudBg = this.add.graphics().setDepth(19).setScrollFactor(0);
    this.questBg = this.add.graphics().setDepth(19).setScrollFactor(0);

    this.hpLabel = this.add
      .text(0, 0, "HP", { fontSize: "13px", color: "#fca5a5", fontStyle: "bold" })
      .setDepth(20)
      .setScrollFactor(0);
    this.staminaLabel = this.add
      .text(0, 0, "Stamina", {
        fontSize: "13px",
        color: "#86efac",
        fontStyle: "bold",
      })
      .setDepth(20)
      .setScrollFactor(0);
    this.expLabel = this.add
      .text(0, 0, "EXP", { fontSize: "13px", color: "#93c5fd", fontStyle: "bold" })
      .setDepth(20)
      .setScrollFactor(0);

    this.hpBarBg = this.add
      .rectangle(0, 0, 10, 10, 0x1f2937, 1)
      .setOrigin(0, 0)
      .setDepth(20)
      .setScrollFactor(0);
    this.hpBarFill = this.add
      .rectangle(0, 0, 10, 10, 0xef4444, 1)
      .setOrigin(0, 0)
      .setDepth(21)
      .setScrollFactor(0);

    this.staminaBarBg = this.add
      .rectangle(0, 0, 10, 10, 0x1f2937, 1)
      .setOrigin(0, 0)
      .setDepth(20)
      .setScrollFactor(0);
    this.staminaBarFill = this.add
      .rectangle(0, 0, 10, 10, 0x22c55e, 1)
      .setOrigin(0, 0)
      .setDepth(21)
      .setScrollFactor(0);

    this.expBarBg = this.add
      .rectangle(0, 0, 10, 10, 0x1f2937, 1)
      .setOrigin(0, 0)
      .setDepth(20)
      .setScrollFactor(0);
    this.expBarFill = this.add
      .rectangle(0, 0, 10, 10, 0x3b82f6, 1)
      .setOrigin(0, 0)
      .setDepth(21)
      .setScrollFactor(0);

    this.statLine = this.add
      .text(0, 0, "", { fontSize: "12px", color: "#e2e8f0" })
      .setDepth(20)
      .setScrollFactor(0);
    this.skillText = this.add
      .text(0, 0, "", { fontSize: "12px", color: "#67e8f9", fontStyle: "bold" })
      .setDepth(20)
      .setScrollFactor(0);

    this.questTitleText = this.add
      .text(0, 0, "", { fontSize: "15px", color: "#fef3c7", fontStyle: "bold" })
      .setDepth(20)
      .setScrollFactor(0);
    this.questLinesText = this.add
      .text(0, 0, "", { fontSize: "12px", color: "#f8fafc" })
      .setDepth(20)
      .setScrollFactor(0);
  }

  private createMiniMapObjects(): void {
    this.minimapBg = this.add.graphics().setDepth(19).setScrollFactor(0);
    this.minimapTitle = this.add
      .text(0, 0, "Mini Map", {
        fontSize: "13px",
        color: "#dbeafe",
        fontStyle: "bold",
      })
      .setDepth(20)
      .setScrollFactor(0);
    this.minimapGraphics = this.add.graphics().setDepth(21).setScrollFactor(0);
  }

  private createMessageObjects(): void {
    this.messageBg = this.add
      .rectangle(0, 0, 10, 10, 0x0f172a, 0.8)
      .setOrigin(0, 0)
      .setDepth(20)
      .setScrollFactor(0);
    this.messageBg.setStrokeStyle(1, 0x64748b);

    this.messageText = this.add
      .text(0, 0, "", {
        fontSize: "14px",
        color: "#e2e8f0",
      })
      .setDepth(20)
      .setScrollFactor(0);
  }

  private createInventoryPanel(): void {
    this.inventoryPanel = this.add.container(0, 0).setDepth(60).setScrollFactor(0);
    this.inventoryPanel.setVisible(false);

    this.inventoryBg = this.add.graphics();
    this.inventoryDetailsBg = this.add.graphics();
    this.inventoryTitle = this.add.text(0, 0, "Inventory 4x5 - Artheleo", {
      fontSize: "19px",
      color: "#e2e8f0",
      fontStyle: "bold",
    });

    this.inventoryPanel.add(this.inventoryBg);
    this.inventoryPanel.add(this.inventoryTitle);

    const rarityLegend = [
      { label: "Common", color: RARITY_COLORS.Common },
      { label: "Rare", color: RARITY_COLORS.Rare },
      { label: "Epic", color: RARITY_COLORS.Epic },
      { label: "Legendary", color: RARITY_COLORS.Legendary },
    ];

    rarityLegend.forEach((entry) => {
      const legend = this.add.text(0, 0, entry.label, {
        fontSize: "14px",
        color: Phaser.Display.Color.IntegerToColor(entry.color).rgba,
        fontStyle: "bold",
      });
      this.inventoryLegendTexts.push(legend);
      this.inventoryPanel.add(legend);
    });

    for (let row = 0; row < INVENTORY_ROWS; row += 1) {
      for (let col = 0; col < INVENTORY_COLS; col += 1) {
        const slotIndex = row * INVENTORY_COLS + col;

        const slot = this.add
          .rectangle(0, 0, 60, 60, 0x111827, 0.95)
          .setOrigin(0, 0)
          .setStrokeStyle(2, 0x374151)
          .setInteractive({ useHandCursor: true });

        slot.on("pointerdown", () => {
          this.worldScene.interactInventorySlot(slotIndex);
        });

        slot.on("pointerover", () => {
          const item = this.lastPayload?.inventory.items[slotIndex];
          this.itemDetailText.setText(
            item
              ? `${item.name}\n${item.rarity} ${item.type}\nATK +${item.attackBonus ?? 0} | DEF +${item.defenseBonus ?? 0} | HEAL +${item.healAmount ?? 0}\n${item.description ?? ""}`
              : "Slot kosong",
          );
        });

        slot.on("pointerout", () => {
          this.itemDetailText.setText("Hover item untuk detail.");
        });

        const slotText = this.add.text(0, 0, "-", {
          fontSize: "10px",
          color: "#9ca3af",
          fontStyle: "bold",
        });
        const slotIcon = this.add
          .image(0, 0, INVENTORY_ICON_FALLBACK_KEY)
          .setOrigin(0.5, 0.5)
          .setVisible(false);

        this.inventorySlots.push(slot);
        this.inventorySlotIcons.push(slotIcon);
        this.inventorySlotTexts.push(slotText);
        this.inventoryPanel.add(slot);
        this.inventoryPanel.add(slotIcon);
        this.inventoryPanel.add(slotText);
      }
    }

    this.equipmentText = this.add.text(0, 0, "", {
      fontSize: "14px",
      color: "#e2e8f0",
    });
    this.inventoryStatsText = this.add.text(0, 0, "", {
      fontSize: "14px",
      color: "#93c5fd",
    });
    this.itemDetailText = this.add.text(0, 0, "Hover item untuk detail.", {
      fontSize: "13px",
      color: "#f8fafc",
    });
    this.inventoryHelpText = this.add.text(
      0,
      0,
      "Klik slot: equip weapon/armor atau consume potion",
      {
        fontSize: "13px",
        color: "#cbd5e1",
      },
    );

    this.inventoryPanel.add(this.inventoryDetailsBg);
    this.inventoryPanel.add(this.equipmentText);
    this.inventoryPanel.add(this.inventoryStatsText);
    this.inventoryPanel.add(this.itemDetailText);
    this.inventoryPanel.add(this.inventoryHelpText);
  }

  private onResize(): void {
    this.layoutUi();
    if (this.lastPayload) {
      this.refreshHud(this.lastPayload);
      this.refreshInventory(this.lastPayload.inventory, this.lastPayload);
      this.messageText.setText(this.lastPayload.message);
      this.drawMiniMap(this.lastPayload);
    }
  }

  private layoutUi(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;
    const margin = Phaser.Math.Clamp(Math.round(Math.min(vw, vh) * 0.02), 8, 24);

    const topY = margin;
    const hudW = Phaser.Math.Clamp(Math.round(vw * 0.3), 260, 360);
    const hudH = 164;

    let miniW = Phaser.Math.Clamp(Math.round(vw * 0.22), 190, 260);
    const miniH = 164;

    let hudX = margin;
    let miniX = vw - margin - miniW;
    let questX = hudX + hudW + margin;
    let questY = topY;
    let questW = miniX - margin - questX;
    let questH = 126;

    if (questW < 260) {
      miniW = Phaser.Math.Clamp(Math.round(vw * 0.3), 170, 230);
      miniX = vw - margin - miniW;

      const rowBottom = topY + Math.max(hudH, miniH);
      questX = margin;
      questY = rowBottom + margin;
      questW = vw - margin * 2;
    }

    const msgH = Phaser.Math.Clamp(Math.round(vh * 0.12), 64, 92);
    const msgY = vh - margin - msgH;

    if (questY + questH > msgY - margin) {
      questH = Math.max(72, msgY - margin - questY);
    }

    this.layoutHudPanel(hudX, topY, hudW, hudH);
    this.layoutQuestPanel(questX, questY, Math.max(260, questW), questH);
    this.layoutMinimapPanel(miniX, topY, miniW, miniH);
    this.layoutMessagePanel(margin, msgY, vw - margin * 2, msgH);
    this.layoutInventoryPanel(vw, vh);
  }

  private layoutHudPanel(x: number, y: number, width: number, height: number): void {
    this.hudBg.clear();
    this.hudBg.fillGradientStyle(0x0b1220, 0x0f766e, 0x0369a1, 0x0b1220, 0.82);
    this.hudBg.fillRoundedRect(x, y, width, height, 10);
    this.hudBg.lineStyle(1, 0x67e8f9, 0.85);
    this.hudBg.strokeRoundedRect(x, y, width, height, 10);

    const innerX = x + 14;
    const barY0 = y + 34;
    const labelGap = 30;
    const barHeight = 12;

    this.hpLabel.setPosition(innerX, y + 12);
    this.staminaLabel.setPosition(innerX, y + 12 + labelGap);
    this.expLabel.setPosition(innerX, y + 12 + labelGap * 2);

    this.hpBarMaxWidth = Math.max(80, width - 28);
    this.staminaBarMaxWidth = this.hpBarMaxWidth;
    this.expBarMaxWidth = this.hpBarMaxWidth;

    this.hpBarBg.setPosition(innerX, barY0).setDisplaySize(this.hpBarMaxWidth, barHeight);
    this.hpBarFill
      .setPosition(innerX, barY0)
      .setDisplaySize(Math.max(1, this.hpBarFill.displayWidth), barHeight);

    this.staminaBarBg
      .setPosition(innerX, barY0 + labelGap)
      .setDisplaySize(this.staminaBarMaxWidth, barHeight);
    this.staminaBarFill
      .setPosition(innerX, barY0 + labelGap)
      .setDisplaySize(Math.max(1, this.staminaBarFill.displayWidth), barHeight);

    this.expBarBg
      .setPosition(innerX, barY0 + labelGap * 2)
      .setDisplaySize(this.expBarMaxWidth, barHeight);
    this.expBarFill
      .setPosition(innerX, barY0 + labelGap * 2)
      .setDisplaySize(Math.max(1, this.expBarFill.displayWidth), barHeight);

    this.statLine.setPosition(innerX, y + height - 44);
    this.skillText
      .setPosition(innerX, y + height - 24)
      .setWordWrapWidth(width - 26, true);
  }

  private layoutQuestPanel(x: number, y: number, width: number, height: number): void {
    this.questBg.clear();
    this.questBg.fillGradientStyle(0x0b1220, 0x374151, 0x1f2937, 0x0b1220, 0.84);
    this.questBg.fillRoundedRect(x, y, width, height, 10);
    this.questBg.lineStyle(1, 0x7dd3fc, 0.8);
    this.questBg.strokeRoundedRect(x, y, width, height, 10);

    this.questTitleText.setPosition(x + 14, y + 10);
    this.questLinesText
      .setPosition(x + 14, y + 34)
      .setWordWrapWidth(width - 28, true)
      .setLineSpacing(2);
  }

  private layoutMinimapPanel(x: number, y: number, width: number, height: number): void {
    this.minimapBg.clear();
    this.minimapBg.fillGradientStyle(0x0b1220, 0x0f172a, 0x155e75, 0x0b1220, 0.86);
    this.minimapBg.fillRoundedRect(x, y, width, height, 10);
    this.minimapBg.lineStyle(1, 0x67e8f9, 0.82);
    this.minimapBg.strokeRoundedRect(x, y, width, height, 10);

    this.minimapTitle.setPosition(x + 10, y + 6);

    this.minimapInner = {
      x: x + 10,
      y: y + 28,
      width: Math.max(20, width - 20),
      height: Math.max(20, height - 38),
    };
  }

  private layoutMessagePanel(x: number, y: number, width: number, height: number): void {
    this.messageBg.setPosition(x, y).setSize(width, height);
    this.messageBg.setFillStyle(0x0f172a, 0.86);
    this.messageBg.setStrokeStyle(1, 0x38bdf8, 0.7);
    this.messageText
      .setPosition(x + 12, y + 10)
      .setWordWrapWidth(width - 24, true);
  }

  private layoutInventoryPanel(vw: number, vh: number): void {
    const panelW = Phaser.Math.Clamp(Math.round(vw * 0.9), 460, 1120);
    const panelH = Phaser.Math.Clamp(Math.round(vh * 0.9), 360, 760);
    const panelX = Math.round((vw - panelW) / 2);
    const panelY = Math.round((vh - panelH) / 2);

    this.inventoryPanel.setPosition(panelX, panelY);

    this.inventoryBg.clear();
    this.inventoryBg.fillGradientStyle(0x0b1120, 0x0f766e, 0x155e75, 0x0b1020, 0.96);
    this.inventoryBg.fillRoundedRect(0, 0, panelW, panelH, 14);
    this.inventoryBg.lineStyle(2, 0x67e8f9, 0.9);
    this.inventoryBg.strokeRoundedRect(0, 0, panelW, panelH, 14);

    const padding = 18;
    this.inventoryTitle.setPosition(padding, 10);

    const legendSpacing = Math.floor((panelW - padding * 2) / 4);
    this.inventoryLegendTexts.forEach((legend, idx) => {
      legend.setPosition(padding + idx * legendSpacing, 42);
    });

    const compact = panelW < 820;
    const gap = compact ? 6 : 8;
    const gridTop = 74;

    let gridX = padding;
    const gridW = compact ? panelW - padding * 2 : Math.floor(panelW * 0.55) - padding;
    const gridH = compact ? Math.floor(panelH * 0.46) : panelH - gridTop - padding;

    const slotSize = Phaser.Math.Clamp(
      Math.floor(
        Math.min(
          (gridW - gap * (INVENTORY_COLS - 1)) / INVENTORY_COLS,
          (gridH - gap * (INVENTORY_ROWS - 1)) / INVENTORY_ROWS,
        ),
      ),
      40,
      96,
    );

    const actualGridW = slotSize * INVENTORY_COLS + gap * (INVENTORY_COLS - 1);
    const actualGridH = slotSize * INVENTORY_ROWS + gap * (INVENTORY_ROWS - 1);

    if (compact) {
      gridX = Math.floor((panelW - actualGridW) / 2);
    }

    const gridY = gridTop;

    let detailX: number;
    let detailY: number;
    let detailW: number;
    let detailH: number;

    if (compact) {
      detailX = padding;
      detailY = gridY + actualGridH + 14;
      detailW = panelW - padding * 2;
      detailH = panelH - detailY - padding;
    } else {
      detailX = gridX + actualGridW + 18;
      detailY = gridTop;
      detailW = panelW - detailX - padding;
      detailH = panelH - detailY - padding;
    }

    this.inventoryDetailsBg.clear();
    this.inventoryDetailsBg.fillGradientStyle(0x0f172a, 0x1e293b, 0x334155, 0x0f172a, 0.95);
    this.inventoryDetailsBg.fillRoundedRect(detailX, detailY, detailW, detailH, 10);
    this.inventoryDetailsBg.lineStyle(1, 0x475569, 1);
    this.inventoryDetailsBg.strokeRoundedRect(detailX, detailY, detailW, detailH, 10);

    this.equipmentText
      .setPosition(detailX + 12, detailY + 10)
      .setWordWrapWidth(detailW - 24, true);
    this.inventoryStatsText
      .setPosition(detailX + 12, detailY + 74)
      .setWordWrapWidth(detailW - 24, true);
    this.itemDetailText
      .setPosition(detailX + 12, detailY + 144)
      .setWordWrapWidth(detailW - 24, true);
    this.inventoryHelpText
      .setPosition(detailX + 12, detailY + detailH - 42)
      .setWordWrapWidth(detailW - 24, true);

    const fontSize = Phaser.Math.Clamp(Math.round(slotSize * 0.18), 10, 15);

    this.inventorySlots.forEach((slot, index) => {
      const row = Math.floor(index / INVENTORY_COLS);
      const col = index % INVENTORY_COLS;
      const x = gridX + col * (slotSize + gap);
      const y = gridY + row * (slotSize + gap);
      slot.setPosition(x, y).setSize(slotSize, slotSize);

      const icon = this.inventorySlotIcons[index];
      icon
        .setPosition(x + slotSize / 2, y + slotSize / 2 - 4)
        .setDisplaySize(slotSize * 0.68, slotSize * 0.68);

      const label = this.inventorySlotTexts[index];
      label
        .setPosition(x + 4, y + slotSize - 3)
        .setFontSize(Phaser.Math.Clamp(Math.round(fontSize * 0.9), 9, 13))
        .setWordWrapWidth(slotSize - 8, true)
        .setOrigin(0, 1);
    });
  }

  private onUiUpdate(payload: UiPayload): void {
    this.lastPayload = payload;
    this.refreshHud(payload);
    this.messageText.setText(payload.message);
    this.refreshInventory(payload.inventory, payload);
    this.drawMiniMap(payload);
  }

  private refreshHud(payload: UiPayload): void {
    const hpRatio = Phaser.Math.Clamp(payload.stats.hp / Math.max(1, payload.stats.maxHp), 0, 1);
    const staminaRatio = Phaser.Math.Clamp(
      payload.stats.stamina / Math.max(1, payload.stats.maxStamina),
      0,
      1,
    );
    const expRatio = Phaser.Math.Clamp(payload.stats.exp / Math.max(1, payload.stats.expToNext), 0, 1);

    this.hpBarFill.setDisplaySize(Math.max(1, this.hpBarMaxWidth * hpRatio), this.hpBarFill.displayHeight);
    this.staminaBarFill.setDisplaySize(
      Math.max(1, this.staminaBarMaxWidth * staminaRatio),
      this.staminaBarFill.displayHeight,
    );
    this.expBarFill.setDisplaySize(Math.max(1, this.expBarMaxWidth * expRatio), this.expBarFill.displayHeight);

    this.hpLabel.setText(`HP ${payload.stats.hp}/${payload.stats.maxHp}`);
    this.staminaLabel.setText(`Stamina ${payload.stats.stamina}/${payload.stats.maxStamina}`);
    this.expLabel.setText(`EXP ${payload.stats.exp}/${payload.stats.expToNext}`);
    this.statLine.setText(
      `LV ${payload.stats.level} | ATK ${payload.stats.attack} | DEF ${payload.stats.defense}`,
    );

    this.questTitleText.setText(`Quest Aktif: ${payload.quest.activeTitle}`);
    const lines = payload.quest.entries.map((entry) => {
      const statusText =
        entry.status === "not_started"
          ? "Belum"
          : entry.status === "active"
            ? "Aktif"
            : entry.status === "completed"
              ? "Selesai"
              : "Reward";
      return `[${statusText}] ${entry.title} (${entry.progress}/${entry.target})`;
    });
    this.questLinesText.setText(lines.join("\n"));

    const cd = Math.ceil(payload.skill.remainingMs / 1000);
    const cdText = payload.skill.remainingMs > 0 ? `${cd}s` : "READY";
    this.skillText.setText(`${payload.skill.name} [${payload.skill.key}] - Cooldown: ${cdText}`);
  }

  private refreshInventory(inventory: InventorySnapshot, payload: UiPayload): void {
    inventory.items.forEach((item, index) => {
      const slot = this.inventorySlots[index];
      const icon = this.inventorySlotIcons[index];
      const label = this.inventorySlotTexts[index];

      if (!item) {
        slot.setStrokeStyle(2, 0x374151);
        icon.setVisible(false);
        label.setColor("#9ca3af");
        label.setText("-");
        return;
      }

      const color = RARITY_COLORS[item.rarity];
      slot.setStrokeStyle(2, color);

      const iconTexture = this.resolveInventoryIconTexture(item);
      icon.setTexture(iconTexture);
      icon.setVisible(true);
      icon.setTint(0xffffff);

      const isWeaponEquipped = inventory.equipped.weapon?.id === item.id;
      const isArmorEquipped = inventory.equipped.armor?.id === item.id;
      const equippedTag = isWeaponEquipped ? " [W]" : isArmorEquipped ? " [A]" : "";

      label.setColor(Phaser.Display.Color.IntegerToColor(color).rgba);
      label.setText(equippedTag.trim() || item.rarity.slice(0, 1));
    });

    const equippedWeapon = inventory.equipped.weapon
      ? `${inventory.equipped.weapon.name} (+${inventory.equipped.weapon.attackBonus ?? 0} ATK)`
      : "-";
    const equippedArmor = inventory.equipped.armor
      ? `${inventory.equipped.armor.name} (+${inventory.equipped.armor.defenseBonus ?? 0} DEF)`
      : "-";

    this.equipmentText.setText(`Equipped Weapon: ${equippedWeapon}\nEquipped Armor: ${equippedArmor}`);
    this.inventoryStatsText.setText(
      `Stat Saat Ini\nATK ${payload.stats.attack} | DEF ${payload.stats.defense}\nHP ${payload.stats.hp}/${payload.stats.maxHp}\nStamina ${payload.stats.stamina}/${payload.stats.maxStamina}`,
    );
  }

  private resolveInventoryIconTexture(item: Item): string {
    const mapped = INVENTORY_ICON_BY_ITEM_NAME[item.name];
    if (mapped && this.textures.exists(mapped)) {
      return mapped;
    }

    if (this.textures.exists(INVENTORY_ICON_FALLBACK_KEY)) {
      return INVENTORY_ICON_FALLBACK_KEY;
    }

    return "__MISSING";
  }

  private drawMiniMap(payload: UiPayload): void {
    const mapX = this.minimapInner.x;
    const mapY = this.minimapInner.y;
    const mapWidth = this.minimapInner.width;
    const mapHeight = this.minimapInner.height;

    if (mapWidth <= 0 || mapHeight <= 0) {
      return;
    }

    const toMini = (x: number, y: number): { x: number; y: number } => ({
      x: mapX + (x / payload.world.worldWidth) * mapWidth,
      y: mapY + (y / payload.world.worldHeight) * mapHeight,
    });

    this.minimapGraphics.clear();
    this.minimapGraphics.fillStyle(0x111827, 0.92);
    this.minimapGraphics.fillRect(mapX, mapY, mapWidth, mapHeight);
    this.minimapGraphics.lineStyle(1, 0x334155, 1);
    this.minimapGraphics.strokeRect(mapX, mapY, mapWidth, mapHeight);

    const captain = toMini(payload.world.captainX, payload.world.captainY);
    this.minimapGraphics.fillStyle(0x60a5fa, 1);
    this.minimapGraphics.fillCircle(captain.x, captain.y, 3);

    payload.world.enemyPositions.slice(0, 60).forEach((enemy) => {
      const dot = toMini(enemy.x, enemy.y);
      this.minimapGraphics.fillStyle(0xf97316, 0.95);
      this.minimapGraphics.fillCircle(dot.x, dot.y, 2);
    });

    if (payload.world.bossAlive) {
      const boss = toMini(payload.world.bossX, payload.world.bossY);
      this.minimapGraphics.fillStyle(0xe879f9, 1);
      this.minimapGraphics.fillCircle(boss.x, boss.y, 4);
    }

    if (payload.world.portalActive) {
      const portalVillage = toMini(payload.world.villagePortalX, payload.world.villagePortalY);
      const portalDungeon = toMini(payload.world.dungeonPortalX, payload.world.dungeonPortalY);
      this.minimapGraphics.fillStyle(0x22d3ee, 1);
      this.minimapGraphics.fillCircle(portalVillage.x, portalVillage.y, 3);
      this.minimapGraphics.fillCircle(portalDungeon.x, portalDungeon.y, 3);
    }

    const player = toMini(payload.world.playerX, payload.world.playerY);
    this.minimapGraphics.fillStyle(0xfacc15, 1);
    this.minimapGraphics.fillCircle(player.x, player.y, 3);
  }
}









