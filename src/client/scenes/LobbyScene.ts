import Phaser from "phaser";
import { AudioSystem } from "@/src/client/systems/AudioSystem";
import { clearSaveData, hasSaveData } from "@/src/client/systems/SaveSystem";

interface LobbyOrb {
  circle: Phaser.GameObjects.Arc;
  xFactor: number;
  yFactor: number;
  sizeFactor: number;
  baseAlpha: number;
  drift: number;
}

interface LobbyButton {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  keyBg: Phaser.GameObjects.Rectangle;
  keyText: Phaser.GameObjects.Text;
  action: () => void;
  enabled: boolean;
}

interface LobbyMascot {
  sprite: Phaser.GameObjects.Image;
  xFactor: number;
  yFactor: number;
  sizeFactor: number;
  baseAlpha: number;
}

export class LobbyScene extends Phaser.Scene {
  private readonly audioSystem = new AudioSystem();
  private continueAvailable = false;

  private bgGraphics!: Phaser.GameObjects.Graphics;
  private accentGraphics!: Phaser.GameObjects.Graphics;
  private panelGraphics!: Phaser.GameObjects.Graphics;
  private dividerGraphics!: Phaser.GameObjects.Graphics;
  private panelShadow!: Phaser.GameObjects.Rectangle;
  private hintBg!: Phaser.GameObjects.Rectangle;
  private bottomShade!: Phaser.GameObjects.Rectangle;
  private orbs: LobbyOrb[] = [];
  private mascots: LobbyMascot[] = [];

  private titleShadow!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private splashText!: Phaser.GameObjects.Text;
  private sectionText!: Phaser.GameObjects.Text;
  private saveStatusText!: Phaser.GameObjects.Text;
  private statusBadge!: Phaser.GameObjects.Text;
  private keyHintText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private footerText!: Phaser.GameObjects.Text;

  private menuButtons: LobbyButton[] = [];

  constructor() {
    super("LobbyScene");
  }

  create(): void {
    this.audioSystem.init();
    this.audioSystem.resume();
    this.continueAvailable = hasSaveData();

    this.createBackground();
    this.createMascots();
    this.createTexts();
    this.createMenu();
    this.refreshContinueButton();
    this.updateSaveStatusText();
    this.setupKeyboard();

    this.scale.on("resize", this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.onResize, this);
      if (this.input.keyboard) {
        this.input.keyboard.off("keydown", this.onKeyDown, this);
      }
    });

    this.layoutScene();
  }

  private createBackground(): void {
    this.bgGraphics = this.add.graphics();
    this.accentGraphics = this.add.graphics();
    this.panelGraphics = this.add.graphics();
    this.dividerGraphics = this.add.graphics();
    this.panelShadow = this.add
      .rectangle(0, 0, 10, 10, 0x020617, 0.4)
      .setOrigin(0.5, 0.5);
    this.hintBg = this.add
      .rectangle(0, 0, 10, 10, 0x0b1220, 0.62)
      .setOrigin(0.5, 0.5)
      .setStrokeStyle(1, 0x334155, 0.9);
    this.bottomShade = this.add
      .rectangle(0, 0, 10, 10, 0x070d14, 0.56)
      .setOrigin(0.5, 0.5);

    const orbConfig = [
      { x: 0.1, y: 0.22, size: 0.1, color: 0x67e8f9, alpha: 0.14, drift: 18 },
      { x: 0.24, y: 0.62, size: 0.08, color: 0xf97316, alpha: 0.12, drift: 22 },
      { x: 0.46, y: 0.2, size: 0.08, color: 0x22d3ee, alpha: 0.13, drift: 14 },
      { x: 0.58, y: 0.56, size: 0.1, color: 0xfacc15, alpha: 0.11, drift: 20 },
      { x: 0.76, y: 0.2, size: 0.08, color: 0x38bdf8, alpha: 0.14, drift: 16 },
      { x: 0.9, y: 0.46, size: 0.08, color: 0xf59e0b, alpha: 0.1, drift: 24 },
      { x: 0.52, y: 0.34, size: 0.06, color: 0x99f6e4, alpha: 0.12, drift: 18 },
    ];

    orbConfig.forEach((cfg, index) => {
      const orb = this.add.circle(0, 0, 40, cfg.color, cfg.alpha);
      orb.setBlendMode(Phaser.BlendModes.SCREEN);
      this.orbs.push({
        circle: orb,
        xFactor: cfg.x,
        yFactor: cfg.y,
        sizeFactor: cfg.size,
        baseAlpha: cfg.alpha,
        drift: cfg.drift,
      });

      this.tweens.add({
        targets: orb,
        y: `+=${cfg.drift}`,
        alpha: cfg.alpha * 0.5,
        yoyo: true,
        duration: 2100 + index * 260,
        repeat: -1,
        ease: "Sine.inOut",
      });
    });
  }

  private createMascots(): void {
    this.createMascot("player_idle", 0.16, 0.74, 0.92, 0xfff3c4);
    this.createMascot("captain_idle", 0.84, 0.74, 0.9, 0xdbeafe);
    this.createMascot("boss_idle", 0.5, 0.82, 0.74, 0xffedd5);
  }

  private createMascot(
    key: string,
    xFactor: number,
    yFactor: number,
    sizeFactor: number,
    tint: number,
  ): void {
    if (!this.textures.exists(key)) {
      return;
    }

    const sprite = this.add.image(0, 0, key).setDepth(5).setAlpha(0.82).setTint(tint);
    this.mascots.push({
      sprite,
      xFactor,
      yFactor,
      sizeFactor,
      baseAlpha: 0.82,
    });

    this.tweens.add({
      targets: sprite,
      y: "+=8",
      duration: 1800 + this.mascots.length * 220,
      repeat: -1,
      yoyo: true,
      ease: "Sine.inOut",
    });
  }

  private createTexts(): void {
    this.titleShadow = this.add.text(0, 0, "ARTHELEO", {
      fontSize: "74px",
      color: "#0b111d",
      fontStyle: "bold",
      fontFamily: "Palatino Linotype",
    });
    this.titleShadow.setOrigin(0.5);

    this.titleText = this.add.text(0, 0, "ARTHELEO", {
      fontSize: "74px",
      color: "#fef3c7",
      fontStyle: "bold",
      fontFamily: "Palatino Linotype",
    });
    this.titleText.setOrigin(0.5);

    this.subtitleText = this.add.text(0, 0, "Chronicles of Valtherion", {
      fontSize: "22px",
      color: "#bfdbfe",
      fontStyle: "bold",
      fontFamily: "Georgia",
    });
    this.subtitleText.setOrigin(0.5);

    this.splashText = this.add.text(0, 0, "Season: Shadow Warden", {
      fontSize: "22px",
      color: "#fde68a",
      fontStyle: "bold",
      fontFamily: "Verdana",
    });
    this.splashText.setOrigin(0.5);
    this.splashText.setAngle(-10);

    this.sectionText = this.add.text(0, 0, "PILIH PERJALANAN", {
      fontSize: "17px",
      color: "#7dd3fc",
      fontStyle: "bold",
      fontFamily: "Verdana",
    });
    this.sectionText.setOrigin(0.5);

    this.saveStatusText = this.add.text(0, 0, "", {
      fontSize: "14px",
      color: "#86efac",
      fontStyle: "bold",
      fontFamily: "Verdana",
    });
    this.saveStatusText.setOrigin(0, 0.5);

    this.statusBadge = this.add.text(0, 0, "LOBBY", {
      fontSize: "11px",
      color: "#0b1120",
      backgroundColor: "#67e8f9",
      fontStyle: "bold",
      fontFamily: "Verdana",
      padding: { left: 8, right: 8, top: 4, bottom: 4 },
    });
    this.statusBadge.setOrigin(0, 0.5);

    this.keyHintText = this.add.text(0, 0, "Shortcut: [N] Baru  [C] Continue  [R] Hapus", {
      fontSize: "13px",
      color: "#93c5fd",
      align: "center",
      fontFamily: "Verdana",
    });
    this.keyHintText.setOrigin(0.5);

    this.infoText = this.add.text(0, 0, "Pilih menu untuk memulai petualangan.", {
      fontSize: "16px",
      color: "#e2e8f0",
      align: "center",
      fontFamily: "Verdana",
    });
    this.infoText.setOrigin(0.5);

    this.footerText = this.add.text(
      0,
      0,
      "WASD gerak | SPACE attack | Q skill | F potion | E interaksi | I inventory",
      {
        fontSize: "13px",
        color: "#bae6fd",
        align: "center",
        fontFamily: "Verdana",
      },
    );
    this.footerText.setOrigin(0.5);

    this.tweens.add({
      targets: this.titleText,
      scale: 1.024,
      duration: 2200,
      repeat: -1,
      yoyo: true,
      ease: "Sine.inOut",
    });

    this.tweens.add({
      targets: this.splashText,
      scale: 1.06,
      duration: 580,
      repeat: -1,
      yoyo: true,
      ease: "Sine.inOut",
    });
  }

  private createMenu(): void {
    this.menuButtons.push(
      this.createButton("Mainkan Dunia Baru", "N", () => {
        this.audioSystem.play("quest");
        this.startGame(false);
      }),
    );

    this.menuButtons.push(
      this.createButton("Lanjutkan Petualangan", "C", () => {
        if (!this.continueAvailable) {
          this.infoText.setText("Belum ada save data untuk dilanjutkan.");
          this.audioSystem.play("hit");
          return;
        }

        this.audioSystem.play("quest");
        this.startGame(true);
      }),
    );

    this.menuButtons.push(
      this.createButton("Hapus Save", "R", () => {
        if (!this.continueAvailable) {
          this.infoText.setText("Tidak ada save data untuk dihapus.");
          this.audioSystem.play("hit");
          return;
        }

        clearSaveData();
        this.continueAvailable = false;
        this.infoText.setText("Save data telah dihapus.");
        this.audioSystem.play("portal");
        this.refreshContinueButton();
        this.updateSaveStatusText();
      }),
    );
  }

  private createButton(label: string, hotkey: string, action: () => void): LobbyButton {
    const container = this.add.container(0, 0).setDepth(20);
    const bg = this.add
      .rectangle(0, 0, 330, 46, 0x0f172a, 0.92)
      .setStrokeStyle(2, 0x64748b)
      .setInteractive({ useHandCursor: true });

    const text = this.add.text(0, -1, label, {
      fontSize: "18px",
      color: "#e2e8f0",
      fontStyle: "bold",
      fontFamily: "Verdana",
    });
    text.setOrigin(0, 0.5);

    const keyBg = this.add
      .rectangle(0, 0, 42, 26, 0x1f2937, 0.95)
      .setStrokeStyle(1, 0x64748b)
      .setOrigin(0.5);

    const keyText = this.add.text(0, 0, hotkey, {
      fontSize: "14px",
      color: "#f8fafc",
      fontStyle: "bold",
      fontFamily: "Verdana",
    });
    keyText.setOrigin(0.5);

    const button: LobbyButton = {
      container,
      bg,
      text,
      keyBg,
      keyText,
      action,
      enabled: true,
    };

    bg.on("pointerover", () => {
      if (!button.enabled) {
        return;
      }
      this.applyButtonStyle(button, true);
      this.audioSystem.play("attack");
    });

    bg.on("pointerout", () => {
      this.applyButtonStyle(button);
    });

    bg.on("pointerdown", () => {
      if (!button.enabled) {
        return;
      }

      this.tweens.add({
        targets: button.container,
        scaleX: 0.98,
        scaleY: 0.98,
        duration: 65,
        yoyo: true,
      });

      action();
    });

    container.add([bg, text, keyBg, keyText]);
    this.applyButtonStyle(button);
    return button;
  }

  private refreshContinueButton(): void {
    const continueButton = this.menuButtons[1];
    if (!continueButton) {
      return;
    }

    continueButton.enabled = this.continueAvailable;
    this.applyButtonStyle(continueButton);
  }

  private updateSaveStatusText(): void {
    if (this.continueAvailable) {
      this.saveStatusText.setText("Save Status: tersedia");
      this.saveStatusText.setColor("#86efac");
      return;
    }

    this.saveStatusText.setText("Save Status: belum ada data");
    this.saveStatusText.setColor("#fca5a5");
  }

  private applyButtonStyle(button: LobbyButton, hover = false): void {
    if (!button.enabled) {
      button.bg.setFillStyle(0x111827, 0.44);
      button.bg.setStrokeStyle(2, 0x334155, 0.8);
      button.text.setColor("#94a3b8");
      button.keyBg.setFillStyle(0x0f172a, 0.8);
      button.keyBg.setStrokeStyle(1, 0x475569, 0.8);
      button.keyText.setColor("#94a3b8");
      button.container.alpha = 0.74;
      return;
    }

    if (hover) {
      button.bg.setFillStyle(0x1d4ed8, 0.96);
      button.bg.setStrokeStyle(2, 0xfef3c7, 1);
      button.text.setColor("#fef9c3");
      button.keyBg.setFillStyle(0x0c4a6e, 1);
      button.keyBg.setStrokeStyle(1, 0xfde68a, 1);
      button.keyText.setColor("#fef3c7");
      button.container.alpha = 1;
      return;
    }

    button.bg.setFillStyle(0x0f172a, 0.92);
    button.bg.setStrokeStyle(2, 0x64748b, 0.96);
    button.text.setColor("#e2e8f0");
    button.keyBg.setFillStyle(0x1f2937, 0.94);
    button.keyBg.setStrokeStyle(1, 0x64748b, 1);
    button.keyText.setColor("#f8fafc");
    button.container.alpha = 1;
  }

  private setupKeyboard(): void {
    if (!this.input.keyboard) {
      return;
    }

    this.input.keyboard.on("keydown", this.onKeyDown, this);
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.repeat) {
      return;
    }

    switch (event.code) {
      case "KeyN":
        this.triggerButton(0);
        event.preventDefault();
        break;
      case "KeyC":
        this.triggerButton(1);
        event.preventDefault();
        break;
      case "KeyR":
        this.triggerButton(2);
        event.preventDefault();
        break;
      default:
        break;
    }
  }

  private triggerButton(index: number): void {
    const button = this.menuButtons[index];
    if (!button) {
      return;
    }

    if (!button.enabled) {
      if (index === 1) {
        this.infoText.setText("Belum ada save data untuk dilanjutkan.");
      }
      this.audioSystem.play("hit");
      return;
    }

    this.tweens.add({
      targets: button.container,
      scaleX: 0.985,
      scaleY: 0.985,
      duration: 65,
      yoyo: true,
    });

    button.action();
  }

  private onResize(): void {
    this.layoutScene();
  }

  private layoutScene(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;

    this.bgGraphics.clear();
    this.bgGraphics.fillGradientStyle(0x081018, 0x1e3a3f, 0x31462c, 0x060b10, 1);
    this.bgGraphics.fillRect(0, 0, vw, vh);
    this.bgGraphics.fillStyle(0x0f172a, 0.24);
    this.bgGraphics.fillRect(0, 0, vw, Phaser.Math.Clamp(Math.round(vh * 0.18), 64, 180));
    this.accentGraphics.clear();
    this.accentGraphics.lineStyle(2, 0x155e75, 0.4);
    this.accentGraphics.lineBetween(26, 0, 26, vh);
    this.accentGraphics.lineBetween(vw - 26, 0, vw - 26, vh);
    this.accentGraphics.lineStyle(1, 0x67e8f9, 0.22);
    this.accentGraphics.lineBetween(44, 0, 44, vh);
    this.accentGraphics.lineBetween(vw - 44, 0, vw - 44, vh);

    const shadeHeight = Phaser.Math.Clamp(Math.round(vh * 0.28), 120, 220);
    this.bottomShade.setPosition(vw / 2, vh - shadeHeight / 2).setSize(vw, shadeHeight);

    const unit = Math.min(vw, vh);
    this.orbs.forEach((orb) => {
      orb.circle.setPosition(vw * orb.xFactor, vh * orb.yFactor);
      orb.circle.setRadius(Phaser.Math.Clamp(Math.round(unit * orb.sizeFactor), 26, 88));
      orb.circle.setAlpha(orb.baseAlpha);
    });

    const titleFontSize = Phaser.Math.Clamp(Math.round(vw * 0.105), 52, 96);
    const subtitleFontSize = Phaser.Math.Clamp(Math.round(vw * 0.028), 17, 28);
    const splashFontSize = Phaser.Math.Clamp(Math.round(vw * 0.02), 14, 24);
    const titleY = Phaser.Math.Clamp(Math.round(vh * 0.13), 66, 140);

    this.titleShadow.setPosition(vw / 2 + 3, titleY + 7).setFontSize(titleFontSize);
    this.titleText.setPosition(vw / 2, titleY).setFontSize(titleFontSize);
    this.subtitleText
      .setPosition(vw / 2, titleY + Math.round(titleFontSize * 0.72))
      .setFontSize(subtitleFontSize);

    const panelWidth = Phaser.Math.Clamp(Math.round(vw * 0.58), 286, 660);
    const panelHeight = Phaser.Math.Clamp(Math.round(vh * 0.46), 260, 380);
    const panelX = Math.round((vw - panelWidth) / 2);

    const minPanelY = titleY + Math.round(titleFontSize * 0.98);
    const maxPanelY = vh - panelHeight - 74;
    const panelY =
      maxPanelY <= minPanelY
        ? minPanelY
        : Phaser.Math.Clamp(Math.round(vh * 0.34), minPanelY, maxPanelY);

    this.panelShadow
      .setPosition(vw / 2 + 4, panelY + panelHeight / 2 + 8)
      .setSize(panelWidth + 8, panelHeight + 10);

    this.panelGraphics.clear();
    this.panelGraphics.fillGradientStyle(0x0b1220, 0x1f2937, 0x0b2a2e, 0x0b1220, 0.92);
    this.panelGraphics.fillRoundedRect(panelX, panelY, panelWidth, panelHeight, 14);
    this.panelGraphics.lineStyle(2, 0x67e8f9, 0.86);
    this.panelGraphics.strokeRoundedRect(panelX, panelY, panelWidth, panelHeight, 14);

    const dividerY = panelY + 76;
    this.dividerGraphics.clear();
    this.dividerGraphics.lineStyle(1, 0x334155, 1);
    this.dividerGraphics.lineBetween(panelX + 18, dividerY, panelX + panelWidth - 18, dividerY);

    this.sectionText
      .setPosition(vw / 2, panelY + 24)
      .setFontSize(Phaser.Math.Clamp(Math.round(vh * 0.027), 14, 20));

    this.saveStatusText
      .setPosition(panelX + 24, panelY + 54)
      .setFontSize(Phaser.Math.Clamp(Math.round(vh * 0.022), 12, 16));
    this.statusBadge
      .setPosition(panelX + panelWidth - 88, panelY + 24)
      .setFontSize(Phaser.Math.Clamp(Math.round(vh * 0.015), 10, 12));

    this.splashText.setPosition(panelX + panelWidth - 112, panelY + 52).setFontSize(splashFontSize);

    const buttonWidth = Phaser.Math.Clamp(Math.round(panelWidth * 0.88), 240, 560);
    const buttonHeight = Phaser.Math.Clamp(Math.round(panelHeight * 0.15), 40, 56);
    const buttonGap = buttonHeight + 14;
    const buttonSetHeight =
      buttonHeight * this.menuButtons.length + buttonGap * (this.menuButtons.length - 1);
    const menuTop = panelY + Phaser.Math.Clamp(Math.round((panelHeight - buttonSetHeight) * 0.52), 88, 152);

    this.menuButtons.forEach((button, index) => {
      button.container.setPosition(vw / 2, menuTop + index * buttonGap);
      button.bg.setSize(buttonWidth, buttonHeight);

      const sidePad = Phaser.Math.Clamp(Math.round(buttonWidth * 0.045), 14, 26);
      const keyBadgeW = Phaser.Math.Clamp(Math.round(buttonHeight * 0.95), 36, 52);
      const keyBadgeH = Phaser.Math.Clamp(Math.round(buttonHeight * 0.58), 24, 34);

      button.text
        .setPosition(-buttonWidth / 2 + sidePad, 0)
        .setFontSize(Phaser.Math.Clamp(Math.round(buttonHeight * 0.42), 16, 22))
        .setWordWrapWidth(buttonWidth - keyBadgeW - sidePad * 2 - 14, true);

      button.keyBg
        .setPosition(buttonWidth / 2 - sidePad - keyBadgeW / 2, 0)
        .setSize(keyBadgeW, keyBadgeH);
      button.keyText
        .setPosition(button.keyBg.x, 0)
        .setFontSize(Phaser.Math.Clamp(Math.round(buttonHeight * 0.34), 12, 16));

      this.applyButtonStyle(button);
    });

    this.infoText
      .setPosition(vw / 2, panelY + panelHeight - 56)
      .setWordWrapWidth(panelWidth - 34, true)
      .setFontSize(Phaser.Math.Clamp(Math.round(vh * 0.024), 13, 17));

    this.hintBg
      .setPosition(vw / 2, panelY + panelHeight - 28)
      .setSize(panelWidth - 22, 36);
    this.keyHintText
      .setPosition(vw / 2, panelY + panelHeight - 26)
      .setWordWrapWidth(panelWidth - 34, true)
      .setFontSize(Phaser.Math.Clamp(Math.round(vh * 0.02), 11, 14));

    this.mascots.forEach((mascot, index) => {
      const scale = Phaser.Math.Clamp((unit / 760) * mascot.sizeFactor, 0.55, 1.26);
      mascot.sprite.setPosition(vw * mascot.xFactor, vh * mascot.yFactor).setScale(scale);

      if (vw < 700 && index > 0) {
        mascot.sprite.setAlpha(0.2);
      } else if (vw < 900 && index === 2) {
        mascot.sprite.setAlpha(0.42);
      } else {
        mascot.sprite.setAlpha(mascot.baseAlpha);
      }
    });

    if (vw < 580) {
      this.splashText.setVisible(false);
    } else {
      this.splashText.setVisible(true);
    }

    this.footerText
      .setPosition(vw / 2, vh - 24)
      .setWordWrapWidth(vw - 24, true)
      .setFontSize(Phaser.Math.Clamp(Math.round(vh * 0.022), 11, 14));
  }

  private startGame(loadSave: boolean): void {
    this.scene.stop("UIScene");
    this.scene.start("WorldScene", { loadSave });
    this.scene.launch("UIScene");
  }
}
