import Phaser from "phaser";
import { PORTAL_TEXTURE_KEYS } from "@/src/client/config/assetRegistry";
import { Boss } from "@/src/client/entities/Boss";
import { Enemy } from "@/src/client/entities/Enemy";
import { Player, type MoveKeys } from "@/src/client/entities/Player";
import { AudioSystem } from "@/src/client/systems/AudioSystem";
import { InventorySystem } from "@/src/client/systems/InventorySystem";
import {
  createStarterItems,
  rollLoot,
} from "@/src/client/systems/LootSystem";
import { PlayerStatsSystem } from "@/src/client/systems/PlayerStatsSystem";
import { QuestSystem } from "@/src/client/systems/QuestSystem";
import {
  loadGameState,
  saveGameState,
  type GameSaveState,
} from "@/src/client/systems/SaveSystem";
import type { UiPayload } from "@/src/client/types/game";

const WORLD_WIDTH = 3400;
const WORLD_HEIGHT = 1600;
const DUNGEON_GATE_X = 2310;
const SKILL_COOLDOWN = 7000;
const SKILL_STAMINA_COST = 30;
const BASIC_ATTACK_COOLDOWN = 260;
const AUTOSAVE_INTERVAL_MS = 12000;
const UI_SYNC_INTERVAL_MS = 100;

interface WorldSceneData {
  loadSave?: boolean;
}

interface EnemyHpBar {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  fill: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  visibleUntil: number;
}

export class WorldScene extends Phaser.Scene {
  private player!: Player;
  private captain!: Phaser.Physics.Arcade.Sprite;
  private captainShadow!: Phaser.GameObjects.Ellipse;
  private captainGlow!: Phaser.GameObjects.Ellipse;
  private captainNameTag!: Phaser.GameObjects.Text;
  private enemies!: Phaser.Physics.Arcade.Group;
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private boss: Boss | null = null;
  private forestGate: Phaser.GameObjects.Rectangle | null = null;
  private dungeonBarrier: Phaser.GameObjects.Rectangle | null = null;
  private forestFenceVisual: Phaser.GameObjects.Image | null = null;
  private dungeonFenceVisual: Phaser.GameObjects.Image | null = null;
  private villagePortal!: Phaser.Physics.Arcade.Sprite;
  private dungeonPortal!: Phaser.Physics.Arcade.Sprite;
  private villagePortalGlow!: Phaser.GameObjects.Ellipse;
  private dungeonPortalGlow!: Phaser.GameObjects.Ellipse;
  private portalActive = false;
  private dungeonWaveSpawned = false;
  private enemyHpBars = new Map<Enemy | Boss, EnemyHpBar>();

  private moveKeys!: MoveKeys;
  private attackKey!: Phaser.Input.Keyboard.Key;
  private skillKey!: Phaser.Input.Keyboard.Key;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private quickPotionKey!: Phaser.Input.Keyboard.Key;
  private manualSaveKey!: Phaser.Input.Keyboard.Key;

  private stats = new PlayerStatsSystem();
  private inventory = new InventorySystem(4, 5);
  private quest = new QuestSystem();
  private audioSystem = new AudioSystem();

  private uiMessage =
    "Seorang kesatria muda Valtherion tiba di desa perbatasan. Temui Kapten Pengawal (E).";
  private enemyContactCooldownUntil = 0;
  private attackCooldownUntil = 0;
  private skillCooldownUntil = 0;
  private staminaRegenBuffer = 0;
  private uiSyncBuffer = 0;
  private dialogueActive = false;
  private autoSaveEvent: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super("WorldScene");
  }

  create(data?: WorldSceneData): void {
    this.audioSystem.init();
    this.audioSystem.resume();

    this.createMap();
    this.createInput();
    this.createPlayer();
    this.createCaptain();
    this.createEnemies();
    this.configureCamera();
    this.configurePhysics();
    this.seedStarterItems();

    if (data?.loadSave) {
      const loaded = this.loadProgress();
      if (!loaded) {
        this.startIntroCutscene();
      }
    } else {
      this.startIntroCutscene();
    }

    this.refreshEquipmentBonuses(false);
    this.emitUiUpdate();

    this.autoSaveEvent = this.time.addEvent({
      delay: AUTOSAVE_INTERVAL_MS,
      loop: true,
      callback: () => {
        this.saveProgress(false);
      },
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.autoSaveEvent?.destroy();
      this.autoSaveEvent = null;
      this.enemyHpBars.forEach((bar) => {
        bar.container.destroy();
      });
      this.enemyHpBars.clear();
    });
  }

  update(_time: number, delta: number): void {
    this.player.update();
    this.regenStamina(delta);

    (this.enemies.getChildren() as Enemy[]).forEach((enemy) => {
      enemy.updateAi(this.player);
    });
    this.boss?.updateAi(this.player);
    this.updateEnemyHpBars();

    if (this.dialogueActive) {
      this.syncUi(delta);
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      this.handleInteraction();
    }

    if (Phaser.Input.Keyboard.JustDown(this.attackKey)) {
      this.handleAttack();
    }

    if (Phaser.Input.Keyboard.JustDown(this.skillKey)) {
      this.handleSkill();
    }

    if (Phaser.Input.Keyboard.JustDown(this.quickPotionKey)) {
      this.handleQuickPotion();
    }

    if (Phaser.Input.Keyboard.JustDown(this.manualSaveKey)) {
      this.saveProgress(true);
    }

    this.syncUi(delta);
  }

  public interactInventorySlot(index: number): void {
    if (this.dialogueActive) {
      return;
    }

    const result = this.inventory.interactWithSlot(index);
    if (!result.success) {
      this.setMessage(result.reason ?? "Item tidak dapat di-equip.");
      return;
    }

    if (result.action === "consume") {
      this.stats.heal(result.healAmount ?? 0);
      this.audioSystem.play("portal");
      this.setMessage(`${result.item?.name} digunakan. HP dipulihkan.`);
      return;
    }

    this.refreshEquipmentBonuses(false);
    this.setMessage(`${result.item?.name} berhasil di-equip.`);
  }

  public requestUiSync(): void {
    this.emitUiUpdate();
  }

  private createInput(): void {
    if (!this.input.keyboard) {
      throw new Error("Keyboard input tidak tersedia.");
    }

    this.moveKeys = this.input.keyboard.addKeys("W,A,S,D") as MoveKeys;
    this.attackKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.SPACE,
    );
    this.skillKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
    this.interactKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.E,
    );
    this.quickPotionKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.F,
    );
    this.manualSaveKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.K,
    );
  }

  private createMap(): void {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    this.addGroundRegion(450, WORLD_HEIGHT / 2, 900, WORLD_HEIGHT, "village_ground", 0xf8fafc);
    this.addGroundRegion(1550, WORLD_HEIGHT / 2, 1300, WORLD_HEIGHT, "forest_ground", 0xf0fdf4);
    this.addGroundRegion(2860, WORLD_HEIGHT / 2, 1080, WORLD_HEIGHT, "dungeon_ground", 0xf5f3ff);

    this.addPropSprite(300, 360, "props_village_house", 0.25, 2, -4, 0.93);
    this.addPropSprite(590, 370, "props_village_house", 0.22, 2, 3, 0.9);
    this.addPropSprite(430, 1000, "props_village_house", 0.24, 2, -2, 0.92);
    this.addPropSprite(760, 800, "props_village_fences", 0.17, 2, 90, 0.88);

    this.addPropSprite(1210, 350, "props_forest_trees", 0.25, 2, 0, 0.9);
    this.addPropSprite(1560, 710, "props_forest_trees", 0.23, 2, 0, 0.88);
    this.addPropSprite(1840, 900, "props_forest_trees", 0.24, 2, 0, 0.88);
    this.addPropSprite(1320, 1020, "props_forest_rock", 0.3, 2, 0, 0.9);
    this.addPropSprite(1790, 540, "props_forest_rock", 0.28, 2, 0, 0.9);

    this.addPropSprite(2760, 520, "props_dungeons_stone_pillars", 0.33, 2, 0, 0.9);
    this.addPropSprite(3120, 790, "props_dungeons_stone_pillars", 0.3, 2, 0, 0.88);
    this.addPropSprite(2960, 1010, "props_dungeons_rituals", 0.31, 2, 0, 0.9);
    this.addPropSprite(3270, 610, "props_dungeons_rituals", 0.28, 2, 0, 0.9);

    this.add.text(140, 130, "Desa Perbatasan Valtherion", {
      color: "#f3f4f6",
      fontSize: "22px",
      fontStyle: "bold",
    }).setDepth(4);
    this.add.text(1260, 130, "Hutan Terlarang", {
      color: "#fecaca",
      fontSize: "22px",
      fontStyle: "bold",
    }).setDepth(4);
    this.add.text(2640, 130, "Dungeon Ebon Rift", {
      color: "#f5d0fe",
      fontSize: "22px",
      fontStyle: "bold",
    }).setDepth(4);

    this.walls = this.physics.add.staticGroup();

    this.addWall(WORLD_WIDTH / 2, 5, WORLD_WIDTH, 10, 0x0f172a, 0);
    this.addWall(WORLD_WIDTH / 2, WORLD_HEIGHT - 5, WORLD_WIDTH, 10, 0x0f172a, 0);
    this.addWall(5, WORLD_HEIGHT / 2, 10, WORLD_HEIGHT, 0x0f172a, 0);
    this.addWall(WORLD_WIDTH - 5, WORLD_HEIGHT / 2, 10, WORLD_HEIGHT, 0x0f172a, 0);

    this.addWall(340, 500, 170, 120, 0x5f4a3f);
    this.addWall(560, 710, 150, 100, 0x5f4a3f);
    this.addWall(250, 860, 190, 120, 0x5f4a3f);

    this.addWall(1280, 440, 90, 90, 0x0f2d1f);
    this.addWall(1470, 620, 120, 120, 0x0f2d1f);
    this.addWall(1670, 860, 110, 130, 0x0f2d1f);
    this.addWall(1850, 470, 90, 110, 0x0f2d1f);
    this.addWall(2890, 510, 210, 130, 0x31184d);
    this.addWall(3140, 760, 180, 160, 0x31184d);
    this.addWall(2870, 1010, 230, 120, 0x31184d);

    this.forestGate = this.addWall(930, WORLD_HEIGHT / 2, 36, WORLD_HEIGHT, 0x8b5e34, 0);
    this.dungeonBarrier = this.addWall(2310, WORLD_HEIGHT / 2, 34, WORLD_HEIGHT, 0x5b214d, 0);

    this.forestFenceVisual = this.addPropSprite(
      930,
      WORLD_HEIGHT / 2,
      "props_village_fences",
      0.24,
      3,
      90,
      0.95,
    );
    this.dungeonFenceVisual = this.addPropSprite(
      2310,
      WORLD_HEIGHT / 2,
      "props_village_fences",
      0.21,
      3,
      90,
      0.95,
    );

    this.villagePortal = this.physics.add.sprite(450, 255, PORTAL_TEXTURE_KEYS.village);
    this.villagePortal.setVisible(false);
    this.villagePortal.setAlpha(0.88);
    this.villagePortal.setDepth(5);
    this.villagePortal.setScale(48 / Math.max(1, this.villagePortal.height));
    (this.villagePortal.body as Phaser.Physics.Arcade.Body).moves = false;
    this.villagePortalGlow = this.add
      .ellipse(this.villagePortal.x, this.villagePortal.y + 2, 58, 66, 0x22d3ee, 0.2)
      .setDepth(4)
      .setVisible(false);
    this.villagePortalGlow.setBlendMode(Phaser.BlendModes.SCREEN);

    this.dungeonPortal = this.physics.add.sprite(2930, 780, PORTAL_TEXTURE_KEYS.dungeon);
    this.dungeonPortal.setVisible(false);
    this.dungeonPortal.setAlpha(0.88);
    this.dungeonPortal.setDepth(5);
    this.dungeonPortal.setScale(48 / Math.max(1, this.dungeonPortal.height));
    (this.dungeonPortal.body as Phaser.Physics.Arcade.Body).moves = false;
    this.dungeonPortalGlow = this.add
      .ellipse(this.dungeonPortal.x, this.dungeonPortal.y + 2, 58, 66, 0x22d3ee, 0.2)
      .setDepth(4)
      .setVisible(false);
    this.dungeonPortalGlow.setBlendMode(Phaser.BlendModes.SCREEN);

    this.tweens.add({
      targets: [this.villagePortal, this.dungeonPortal],
      scaleX: 1.09,
      scaleY: 1.09,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
    this.tweens.add({
      targets: [this.villagePortalGlow, this.dungeonPortalGlow],
      scaleX: 1.08,
      scaleY: 1.08,
      alpha: 0.32,
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  private addGroundRegion(
    x: number,
    y: number,
    width: number,
    height: number,
    textureKey: string,
    tint: number,
  ): Phaser.GameObjects.TileSprite {
    return this.add
      .tileSprite(x, y, width, height, textureKey)
      .setDepth(0)
      .setTint(tint);
  }

  private addPropSprite(
    x: number,
    y: number,
    textureKey: string,
    scale: number,
    depth: number,
    angle = 0,
    alpha = 1,
  ): Phaser.GameObjects.Image {
    return this.add
      .image(x, y, textureKey)
      .setDepth(depth)
      .setScale(scale)
      .setAngle(angle)
      .setAlpha(alpha);
  }

  private addWall(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
    alpha = 0,
  ): Phaser.GameObjects.Rectangle {
    const wall = this.add.rectangle(x, y, width, height, color, alpha);
    this.physics.add.existing(wall, true);
    this.walls.add(wall);
    return wall;
  }

  private createPlayer(): void {
    this.player = new Player(this, 210, 240, this.moveKeys);
  }

  private createCaptain(): void {
    this.captain = this.physics.add.sprite(290, 250, "captain_idle");
    this.captain.setOrigin(0.5, 0.82);
    this.captain.setScale(70 / Math.max(1, this.captain.height));
    this.captain.setDepth(5);
    const body = this.captain.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.moves = false;
    body.setSize(22, 28, true);

    this.captainShadow = this.add
      .ellipse(this.captain.x, this.captain.y + 21, 30, 10, 0x020617, 0.34)
      .setDepth(4);
    this.captainGlow = this.add
      .ellipse(this.captain.x, this.captain.y + 4, 38, 44, 0x93c5fd, 0.12)
      .setDepth(4);
    this.captainGlow.setBlendMode(Phaser.BlendModes.SCREEN);

    this.captainNameTag = this.add.text(214, 198, "Kapten Pengawal", {
      color: "#bfdbfe",
      fontSize: "14px",
      fontStyle: "bold",
    });

    this.tweens.add({
      targets: [this.captain, this.captainGlow, this.captainNameTag],
      y: "-=2.5",
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
    this.tweens.add({
      targets: this.captainShadow,
      scaleX: 0.92,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  private createEnemies(): void {
    this.enemies = this.physics.add.group();
    const spawnPoints: Array<{ x: number; y: number }> = [
      { x: 1320, y: 320 },
      { x: 1510, y: 520 },
      { x: 1710, y: 780 },
      { x: 1830, y: 620 },
      { x: 1980, y: 930 },
      { x: 1420, y: 880 },
      { x: 1620, y: 360 },
      { x: 1760, y: 1040 },
      { x: 1940, y: 440 },
      { x: 2060, y: 760 },
      { x: 1360, y: 660 },
      { x: 1580, y: 970 },
      { x: 1860, y: 350 },
      { x: 2140, y: 890 },
    ];

    spawnPoints.forEach((point) => {
      this.spawnEnemy({
        x: point.x,
        y: point.y,
        hp: 32,
        attackPower: 7,
        speed: 52,
        kind: "normal",
      });
    });
  }

  private spawnDungeonWave(): void {
    if (this.dungeonWaveSpawned) {
      return;
    }
    this.dungeonWaveSpawned = true;

    const shadowPoints: Array<{ x: number; y: number }> = [
      { x: 2640, y: 520 },
      { x: 2780, y: 900 },
      { x: 2900, y: 1120 },
      { x: 3040, y: 430 },
      { x: 3240, y: 780 },
      { x: 2680, y: 760 },
      { x: 2860, y: 980 },
      { x: 3150, y: 500 },
    ];

    shadowPoints.forEach((point) => {
      this.spawnEnemy({
        hp: 42,
        attackPower: 9,
        speed: 58,
        kind: "normal",
        x: point.x,
        y: point.y,
      });
    });

    const elitePoints: Array<{ x: number; y: number }> = [
      { x: 2720, y: 620 },
      { x: 3010, y: 580 },
      { x: 3180, y: 930 },
      { x: 2860, y: 760 },
      { x: 3120, y: 1080 },
      { x: 2970, y: 850 },
      { x: 3270, y: 980 },
    ];

    elitePoints.forEach((point) => {
      this.spawnEnemy({
        hp: 60,
        attackPower: 11,
        speed: 64,
        kind: "elite",
        x: point.x,
        y: point.y,
      });
    });

    this.spawnBoss(3060, 790, 240);
  }

  private configureCamera(): void {
    const mainCamera = this.cameras.main;
    mainCamera.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    mainCamera.startFollow(this.player, true, 0.08, 0.08);
    mainCamera.setZoom(1.15);
    mainCamera.setRoundPixels(true);
    mainCamera.setDeadzone(110, 80);
  }

  private configurePhysics(): void {
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.enemies, this.walls);

    this.physics.add.overlap(
      this.player,
      this.enemies,
      (_player, enemyObj) => {
        const enemy = enemyObj as Enemy;
        this.onPlayerHitByEnemy(enemy);
      },
      undefined,
      this,
    );
  }

  private seedStarterItems(): void {
    createStarterItems().forEach((item) => {
      this.inventory.addItem(item);
    });
  }

  private refreshEquipmentBonuses(emitUpdate = true): void {
    const bonuses = this.inventory.getEquipmentBonuses();
    this.stats.setEquipmentBonuses(bonuses.attack, bonuses.defense);
    if (emitUpdate) {
      this.emitUiUpdate();
    }
  }

  private handleInteraction(): void {
    const distanceToCaptain = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.captain.x,
      this.captain.y,
    );

    const distanceToVillagePortal = this.portalActive
      ? Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          this.villagePortal.x,
          this.villagePortal.y,
        )
      : Number.POSITIVE_INFINITY;
    const distanceToDungeonPortal = this.portalActive
      ? Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          this.dungeonPortal.x,
          this.dungeonPortal.y,
        )
      : Number.POSITIVE_INFINITY;

    if (distanceToVillagePortal <= 90) {
      this.player.setPosition(this.dungeonPortal.x + 40, this.dungeonPortal.y);
      this.audioSystem.play("portal");
      this.flashFx(this.player.x, this.player.y, 0x22d3ee);
      this.setMessage("Portal aktif. Kamu memasuki Dungeon Ebon Rift.");
      return;
    }

    if (distanceToDungeonPortal <= 90) {
      this.player.setPosition(this.villagePortal.x + 40, this.villagePortal.y + 18);
      this.audioSystem.play("portal");
      this.flashFx(this.player.x, this.player.y, 0x22d3ee);
      this.setMessage("Kamu kembali ke desa melalui portal.");
      return;
    }

    if (distanceToCaptain > 100) {
      this.setMessage("Tidak ada interaksi di dekatmu.");
      return;
    }

    const forestStatus = this.quest.getForestStatus();
    const riftStatus = this.quest.getRiftStatus();
    const bossStatus = this.quest.getBossStatus();
    if (forestStatus === "not_started") {
      this.playDialogue(
        [
          "Kapten: Kesatria muda, desa perbatasan dalam bahaya.",
          "Kapten: Lima makhluk kegelapan muncul di Hutan Terlarang.",
          "Kapten: Kalahkan mereka, lalu kembali untuk laporan.",
        ],
        () => {
          this.quest.startForestQuest();
          this.openForestGate();
          this.audioSystem.play("quest");
          this.setMessage(
            "Misi dimulai! Kalahkan 5 makhluk kegelapan di Hutan Terlarang.",
          );
        },
      );
      return;
    }

    if (forestStatus === "active") {
      this.setMessage(
        "Kapten: Lanjutkan misi pertama di Hutan Terlarang.",
      );
      return;
    }

    if (forestStatus === "completed") {
      this.playDialogue(
        [
          "Kapten: Kerjamu luar biasa, hutan kembali aman.",
          "Kapten: Namun ancaman utama ada di Dungeon Ebon Rift.",
          "Kapten: Bersihkan makhluk rift dan kalahkan Shadow Warden.",
        ],
        () => {
          const reward = this.quest.claimForestReward();
          if (!reward) {
            this.setMessage("Kapten: Data misi belum sinkron.");
            return;
          }

          const result = this.stats.addExp(reward.exp);
          this.inventory.addItem(reward.item);
          this.enablePortal();
          this.quest.startBossQuest();
          this.quest.startRiftQuest();
          this.spawnDungeonWave();
          this.audioSystem.play("quest");

          let message =
            `Reward diterima: ${reward.item.name}, +${reward.exp} EXP. ` +
            "Portal dungeon aktif. Objektif baru: bersihkan Ebon Rift dan kalahkan Shadow Warden.";
          if (result.levelsGained > 0) {
            message += ` Naik level +${result.levelsGained}.`;
          }
          this.setMessage(message);
        },
      );
      return;
    }

    if (bossStatus === "active" || riftStatus === "active") {
      if (bossStatus === "active" && riftStatus === "active") {
        this.setMessage(
          "Kapten: Selesaikan pembersihan Ebon Rift, lalu jatuhkan Shadow Warden.",
        );
        return;
      }
      if (bossStatus === "active") {
        this.setMessage("Kapten: Kalahkan Shadow Warden di Ebon Rift.");
        return;
      }
      this.setMessage("Kapten: Sapu bersih makhluk yang tersisa di Ebon Rift.");
      return;
    }

    if (bossStatus === "completed") {
      if (riftStatus !== "completed" && riftStatus !== "rewarded") {
        this.setMessage(
          "Kapten: Shadow Warden hampir selesai, tapi Ebon Rift belum bersih. Habisi semua sisanya.",
        );
        return;
      }

      this.playDialogue(
        [
          "Kapten: Kamu menumbangkan Shadow Warden...",
          "Kapten: Kerajaan Valtherion terselamatkan berkatmu.",
          "Kapten: Terimalah kehormatan tertinggi dari penjaga kerajaan.",
        ],
        () => {
          const reward = this.quest.claimBossReward();
          if (!reward) {
            this.setMessage("Kapten: Lengkapi semua target misi Ebon Rift terlebih dahulu.");
            return;
          }

          const result = this.stats.addExp(reward.exp);
          this.inventory.addItem(reward.item);
          this.audioSystem.play("quest");
          let message = `Reward akhir: ${reward.item.name} dan +${reward.exp} EXP.`;
          if (result.levelsGained > 0) {
            message += ` Naik level +${result.levelsGained}.`;
          }
          this.setMessage(message);
        },
      );
      return;
    }

    if (bossStatus === "rewarded" && riftStatus === "rewarded") {
      this.setMessage("Kapten: Semua misi selesai. Valtherion berutang padamu.");
      return;
    }

    this.setMessage("Kapten: Jaga perbatasan. Ancaman belum benar-benar lenyap.");
  }

  private enablePortal(): void {
    this.portalActive = true;
    this.villagePortal.setVisible(true);
    this.dungeonPortal.setVisible(true);
    this.villagePortalGlow.setVisible(true);
    this.dungeonPortalGlow.setVisible(true);
    this.openDungeonBarrier();
    this.flashFx(this.villagePortal.x, this.villagePortal.y, 0x22d3ee);
    this.flashFx(this.dungeonPortal.x, this.dungeonPortal.y, 0x22d3ee);
  }

  private openForestGate(): void {
    if (!this.forestGate) {
      return;
    }

    this.walls.remove(this.forestGate);
    this.forestGate.destroy();
    this.forestGate = null;
    this.fadeOutFenceVisual("forest");
  }

  private openDungeonBarrier(): void {
    if (!this.dungeonBarrier) {
      return;
    }
    this.walls.remove(this.dungeonBarrier);
    this.dungeonBarrier.destroy();
    this.dungeonBarrier = null;
    this.fadeOutFenceVisual("dungeon");
  }

  private fadeOutFenceVisual(type: "forest" | "dungeon"): void {
    const fence = type === "forest" ? this.forestFenceVisual : this.dungeonFenceVisual;
    if (!fence) {
      return;
    }

    this.tweens.add({
      targets: fence,
      alpha: 0,
      scaleX: fence.scaleX * 1.04,
      scaleY: fence.scaleY * 1.04,
      duration: 220,
      onComplete: () => {
        fence.destroy();
      },
    });

    if (type === "forest") {
      this.forestFenceVisual = null;
    } else {
      this.dungeonFenceVisual = null;
    }
  }

  private handleAttack(): void {
    if (this.time.now < this.attackCooldownUntil) {
      return;
    }
    this.attackCooldownUntil = this.time.now + BASIC_ATTACK_COOLDOWN;
    this.player.playAttackAnimation(240);
    this.shakeCamera(90, 0.0022);

    const attackRange = 78;
    const damage = this.stats.getSnapshot().attack;
    this.audioSystem.play("attack");
    const result = this.hitNearestTarget(attackRange, damage);
    if (!result.hit) {
      this.setMessage("Serangan meleset. Dekati target untuk menyerang.");
      return;
    }
    this.shakeCamera(110, 0.003);
    this.setMessage(result.message);
  }

  private handleSkill(): void {
    if (this.time.now < this.skillCooldownUntil) {
      const left = Math.ceil((this.skillCooldownUntil - this.time.now) / 1000);
      this.setMessage(`Skill belum siap. Cooldown ${left} detik.`);
      return;
    }
    if (!this.stats.spendStamina(SKILL_STAMINA_COST)) {
      this.setMessage("Stamina tidak cukup untuk Whirlwind Slash.");
      return;
    }

    this.skillCooldownUntil = this.time.now + SKILL_COOLDOWN;
    this.player.playAttackAnimation(420);
    const aoeRange = 148;
    const skillDamage = Math.round(this.stats.getSnapshot().attack * 1.65);
    this.audioSystem.play("skill");
    this.radialSkillFx(this.player.x, this.player.y);

    let kills = 0;
    let hitCount = 0;

    (this.enemies.getChildren() as Enemy[]).forEach((enemy) => {
      if (!enemy.active) {
        return;
      }
      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        enemy.x,
        enemy.y,
      );
      if (distance > aoeRange) {
        return;
      }
      hitCount += 1;
      const dead = enemy.takeDamage(skillDamage);
      this.showEnemyHpBar(enemy);
      if (dead) {
        kills += 1;
        this.handleEnemyDefeat(enemy, false);
      }
    });

    if (this.boss?.active) {
      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.boss.x,
        this.boss.y,
      );
      if (distance <= aoeRange) {
        hitCount += 1;
        const bossDead = this.boss.takeDamage(skillDamage);
        this.showEnemyHpBar(this.boss);
        if (bossDead) {
          this.handleBossDefeat(this.boss);
          this.boss = null;
          kills += 1;
        }
      }
    }

    this.shakeCamera(180, 0.0045);
    if (hitCount === 0) {
      this.setMessage("Whirlwind Slash dilepas, tapi tidak mengenai target.");
      return;
    }

    this.setMessage(
      `Whirlwind Slash aktif! ${hitCount} target terkena, ${kills} target tumbang.`,
    );
  }

  private handleQuickPotion(): void {
    const consumed = this.inventory.useFirstConsumable();
    if (!consumed.success) {
      this.setMessage("Tidak ada potion di inventory. Loot atau buka inventory.");
      return;
    }

    this.stats.heal(consumed.healAmount ?? 0);
    this.audioSystem.play("portal");
    this.setMessage(
      `${consumed.item?.name} digunakan via hotkey. HP +${consumed.healAmount ?? 0}.`,
    );
  }

  private hitNearestTarget(
    attackRange: number,
    damage: number,
  ): { hit: boolean; message: string } {
    let nearestEnemy: Enemy | null = null;
    let nearestEnemyDistance = Number.POSITIVE_INFINITY;

    (this.enemies.getChildren() as Enemy[]).forEach((enemy) => {
      if (!enemy.active) {
        return;
      }
      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        enemy.x,
        enemy.y,
      );
      if (distance > attackRange) {
        return;
      }
      if (distance < nearestEnemyDistance) {
        nearestEnemy = enemy;
        nearestEnemyDistance = distance;
      }
    });

    let bossInRange = false;
    let bossDistance = Number.POSITIVE_INFINITY;
    if (this.boss?.active) {
      bossDistance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.boss.x,
        this.boss.y,
      );
      bossInRange = bossDistance <= attackRange;
    }

    if (!nearestEnemy && !bossInRange) {
      return { hit: false, message: "Tidak ada target." };
    }

    if (bossInRange && this.boss && (!nearestEnemy || bossDistance < nearestEnemyDistance)) {
      const bossDead = this.boss.takeDamage(damage);
      this.showEnemyHpBar(this.boss);
      if (!bossDead) {
        return {
          hit: true,
          message: `Serangan menghantam Shadow Warden. Damage ${damage}.`,
        };
      }

      const resultMessage = this.handleBossDefeat(this.boss);
      this.boss = null;
      return {
        hit: true,
        message: resultMessage,
      };
    }

    if (nearestEnemy !== null) {
      const enemyTarget = nearestEnemy as Enemy;
      const dead = enemyTarget.takeDamage(damage);
      this.showEnemyHpBar(enemyTarget);
      if (!dead) {
        return { hit: true, message: `Serangan mengenai target. Damage ${damage}.` };
      }
      return {
        hit: true,
        message: this.handleEnemyDefeat(enemyTarget, true),
      };
    }

    return { hit: false, message: "Tidak ada target." };
  }

  private handleEnemyDefeat(enemy: Enemy, withMessage = false): string {
    this.hideEnemyHpBar(enemy);
    this.enemies.remove(enemy, true, true);
    const gainedExp = enemy.kind === "elite" ? 60 : 35;
    let nextMessage = `Makhluk kegelapan dikalahkan! +${gainedExp} EXP.`;
    this.flashFx(enemy.x, enemy.y, enemy.kind === "elite" ? 0xfb7185 : 0xf59e0b);

    const killExpResult = this.stats.addExp(gainedExp);
    if (killExpResult.levelsGained > 0) {
      nextMessage += ` Naik level +${killExpResult.levelsGained}.`;
    }

    const dropItem = rollLoot();
    if (this.inventory.addItem(dropItem)) {
      nextMessage += ` Drop: ${dropItem.name} (${dropItem.rarity}).`;
    } else {
      nextMessage += " Inventory penuh, drop terlewat.";
    }

    const isDungeonKill = enemy.x >= DUNGEON_GATE_X;
    const progressed = isDungeonKill
      ? this.quest.registerRiftKill()
      : this.quest.registerForestKill();

    if (!isDungeonKill && progressed && this.quest.getForestStatus() === "completed") {
      nextMessage += " Quest pertama selesai. Lapor ke Kapten.";
      this.audioSystem.play("quest");
    }
    if (isDungeonKill && progressed && this.quest.getRiftStatus() === "completed") {
      nextMessage += " Pembersihan Ebon Rift selesai. Kalahkan Shadow Warden lalu lapor Kapten.";
      this.audioSystem.play("quest");
    }

    this.emitUiUpdate();

    if (withMessage) {
      return nextMessage;
    }
    return nextMessage;
  }

  private handleBossDefeat(boss: Boss): string {
    this.hideEnemyHpBar(boss);
    boss.destroy();
    const expResult = this.stats.addExp(320);
    this.quest.registerBossKill();
    const dropItem = rollLoot();
    let message = "Shadow Warden tumbang! +320 EXP.";

    if (this.inventory.addItem(dropItem)) {
      message += ` Drop: ${dropItem.name} (${dropItem.rarity}).`;
    }
    if (expResult.levelsGained > 0) {
      message += ` Naik level +${expResult.levelsGained}.`;
    }
    this.audioSystem.play("boss");
    this.flashFx(boss.x, boss.y, 0xe879f9);
    this.shakeCamera(1200, 0.01);
    if (this.quest.getRiftStatus() === "completed" || this.quest.getRiftStatus() === "rewarded") {
      message += " Kembalilah ke Kapten untuk menerima hadiah akhir.";
    } else {
      message += " Sisa makhluk Ebon Rift masih ada. Bersihkan dulu sebelum klaim hadiah akhir.";
    }
    this.emitUiUpdate();
    return message;
  }

  private onPlayerHitByEnemy(enemy: Enemy): void {
    if (this.time.now < this.enemyContactCooldownUntil) {
      return;
    }
    this.enemyContactCooldownUntil = this.time.now + 700;

    const damage = Math.max(
      1,
      Math.round(enemy.attackPower - this.stats.getSnapshot().defense * 0.35),
    );
    this.stats.takeDamage(damage);
    this.audioSystem.play("hit");
    this.flashFx(this.player.x, this.player.y, 0xef4444);
    this.shakeCamera(150, 0.0032);

    if (!this.stats.isAlive()) {
      this.stats.restoreResources();
      this.player.setPosition(210, 240);
      this.setMessage("Kamu tumbang dan dievakuasi kembali ke desa.");
      return;
    }

    this.setMessage(`Kamu terkena serangan musuh! HP -${damage}.`);
  }

  private onPlayerHitByBoss(): void {
    if (this.time.now < this.enemyContactCooldownUntil) {
      return;
    }
    this.enemyContactCooldownUntil = this.time.now + 850;

    const damage = Math.max(
      4,
      Math.round((this.boss?.attackPower ?? 0) - this.stats.getSnapshot().defense * 0.25),
    );
    this.stats.takeDamage(damage);
    this.audioSystem.play("hit");
    this.flashFx(this.player.x, this.player.y, 0xfb7185);
    this.shakeCamera(240, 0.0048);

    if (!this.stats.isAlive()) {
      this.stats.restoreResources();
      this.player.setPosition(210, 240);
      this.setMessage("Shadow Warden mengalahkanmu. Kamu mundur kembali ke desa.");
      return;
    }

    this.setMessage(`Serangan boss menghantammu! HP -${damage}.`);
  }

  private regenStamina(delta: number): void {
    this.staminaRegenBuffer += delta;
    if (this.staminaRegenBuffer < 350) {
      return;
    }
    this.staminaRegenBuffer = 0;
    this.stats.regenStamina(2);
  }

  private shakeCamera(duration: number, intensity: number): void {
    this.cameras.main.shake(duration, intensity);
  }

  private setMessage(message: string): void {
    this.uiMessage = message;
    this.emitUiUpdate();
  }

  private syncUi(delta: number): void {
    this.uiSyncBuffer += delta;
    if (this.uiSyncBuffer < UI_SYNC_INTERVAL_MS) {
      return;
    }
    this.uiSyncBuffer = 0;
    this.emitUiUpdate();
  }

  private spawnEnemy(state: {
    x: number;
    y: number;
    hp: number;
    attackPower: number;
    speed: number;
    kind: "normal" | "elite";
  }): Enemy {
    const enemy = new Enemy(this, state.x, state.y, {
      hp: state.hp,
      attackPower: state.attackPower,
      speed: state.speed,
      kind: state.kind,
    });
    this.enemies.add(enemy);
    return enemy;
  }

  private spawnBoss(x: number, y: number, hp: number): void {
    this.boss = new Boss(this, x, y);
    this.boss.hp = Phaser.Math.Clamp(Math.floor(hp), 1, this.boss.maxHp);
    this.physics.add.collider(this.boss, this.walls);
    this.physics.add.overlap(
      this.player,
      this.boss,
      () => {
        this.onPlayerHitByBoss();
      },
      undefined,
      this,
    );
  }

  private clearEnemiesAndBoss(): void {
    (this.enemies.getChildren() as Enemy[]).forEach((enemy) => {
      this.hideEnemyHpBar(enemy);
    });
    this.enemies.clear(true, true);
    if (this.boss) {
      this.hideEnemyHpBar(this.boss);
      this.boss.destroy();
      this.boss = null;
    }
  }

  private saveProgress(manual: boolean): void {
    const payload: GameSaveState = {
      version: 2,
      savedAt: new Date().toISOString(),
      player: { x: this.player.x, y: this.player.y },
      stats: this.stats.exportState(),
      inventory: this.inventory.exportState(),
      quests: this.quest.exportState(),
      world: {
        portalActive: this.portalActive,
        dungeonWaveSpawned: this.dungeonWaveSpawned,
        enemies: (this.enemies.getChildren() as Enemy[]).map((enemy) =>
          enemy.getState(),
        ),
        boss: this.boss?.active ? this.boss.getState() : null,
      },
    };
    saveGameState(payload);
    if (manual) {
      this.audioSystem.play("quest");
      this.setMessage("Progress tersimpan. Gunakan menu Lobby untuk Continue.");
    }
  }

  private loadProgress(): boolean {
    const save = loadGameState();
    if (!save) {
      this.setMessage("Save tidak ditemukan. Dunia baru dimulai.");
      return false;
    }

    this.stats.importState(save.stats);
    this.inventory.importState(save.inventory);
    this.quest.importState(save.quests);
    this.refreshEquipmentBonuses(false);

    this.player.setPosition(save.player.x, save.player.y);
    this.clearEnemiesAndBoss();

    save.world.enemies.forEach((enemy) => {
      this.spawnEnemy(enemy);
    });

    this.dungeonWaveSpawned = save.world.dungeonWaveSpawned;
    if (save.world.boss) {
      this.spawnBoss(save.world.boss.x, save.world.boss.y, save.world.boss.hp);
      this.dungeonWaveSpawned = true;
    }

    if (save.world.portalActive) {
      this.enablePortal();
    }

    this.audioSystem.play("portal");
    this.setMessage("Save berhasil dimuat. Petualangan dilanjutkan.");
    return true;
  }

  private startIntroCutscene(): void {
    this.dialogueActive = true;
    this.player.setInputEnabled(false);
    this.cameras.main.stopFollow();
    this.cameras.main.pan(290, 250, 1400, "Sine.easeInOut");

    this.time.delayedCall(200, () => {
      this.setMessage("Perbatasan Valtherion diselimuti ketegangan...");
    });
    this.time.delayedCall(1750, () => {
      this.cameras.main.pan(1430, 600, 1400, "Sine.easeInOut");
      this.setMessage("Makhluk kegelapan bergerak dari Hutan Terlarang.");
    });
    this.time.delayedCall(3400, () => {
      this.cameras.main.pan(this.player.x, this.player.y, 1100, "Sine.easeInOut");
      this.setMessage("Temui Kapten Pengawal dan mulai misimu.");
    });
    this.time.delayedCall(4700, () => {
      this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
      this.player.setInputEnabled(true);
      this.dialogueActive = false;
    });
  }

  private playDialogue(lines: string[], onComplete: () => void): void {
    if (this.dialogueActive) {
      return;
    }

    this.dialogueActive = true;
    this.player.setInputEnabled(false);
    lines.forEach((line, index) => {
      this.time.delayedCall(index * 1500, () => {
        this.setMessage(line);
      });
    });

    this.time.delayedCall(lines.length * 1500 + 120, () => {
      this.dialogueActive = false;
      this.player.setInputEnabled(true);
      onComplete();
    });
  }

  private flashFx(x: number, y: number, color: number): void {
    const ring = this.add.circle(x, y, 8, color, 0.7);
    ring.setDepth(20);
    this.tweens.add({
      targets: ring,
      radius: 32,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });
  }

  private radialSkillFx(x: number, y: number): void {
    const wave = this.add.circle(x, y, 14, 0x8b5cf6, 0.28);
    wave.setDepth(19);
    this.tweens.add({
      targets: wave,
      radius: 156,
      alpha: 0,
      duration: 300,
      onComplete: () => wave.destroy(),
    });
  }

  private showEnemyHpBar(target: Enemy | Boss): void {
    if (!target.active) {
      return;
    }

    let bar = this.enemyHpBars.get(target);
    if (!bar) {
      const bg = this.add
        .rectangle(0, 0, 72, 9, 0x0b1120, 0.9)
        .setOrigin(0.5, 0.5)
        .setStrokeStyle(1, 0x64748b, 0.95);
      const fill = this.add
        .rectangle(-35, 0, 66, 5, 0xef4444, 1)
        .setOrigin(0, 0.5);
      const text = this.add.text(0, -12, "", {
        fontSize: "10px",
        color: "#e2e8f0",
        fontStyle: "bold",
      });
      text.setOrigin(0.5, 1);

      const container = this.add.container(target.x, target.y, [bg, fill, text]).setDepth(16);
      bar = {
        container,
        bg,
        fill,
        text,
        visibleUntil: 0,
      };
      this.enemyHpBars.set(target, bar);
    }

    const maxHp = Math.max(1, target.maxHp);
    const ratio = Phaser.Math.Clamp(target.hp / maxHp, 0, 1);
    bar.fill.setSize(Math.max(1, Math.round(66 * ratio)), 5);
    bar.text.setText(`${target.hp}/${maxHp}`);
    bar.visibleUntil = this.time.now + 1400;
    bar.container.setVisible(true);
    this.positionEnemyHpBar(target, bar);
  }

  private hideEnemyHpBar(target: Enemy | Boss): void {
    const bar = this.enemyHpBars.get(target);
    if (!bar) {
      return;
    }

    bar.container.destroy();
    this.enemyHpBars.delete(target);
  }

  private updateEnemyHpBars(): void {
    const now = this.time.now;
    this.enemyHpBars.forEach((bar, target) => {
      if (!target.active) {
        bar.container.destroy();
        this.enemyHpBars.delete(target);
        return;
      }

      if (now > bar.visibleUntil) {
        bar.container.setVisible(false);
        return;
      }

      bar.container.setVisible(true);
      this.positionEnemyHpBar(target, bar);
    });
  }

  private positionEnemyHpBar(target: Enemy | Boss, bar: EnemyHpBar): void {
    const yOffset = Math.max(30, target.displayHeight * 0.96);
    bar.container.setPosition(target.x, target.y - yOffset);
  }

  private emitUiUpdate(): void {
    const questSnapshot = this.quest.getSnapshot();
    const payload: UiPayload = {
      stats: this.stats.getSnapshot(),
      inventory: this.inventory.getSnapshot(),
      quest: questSnapshot,
      skill: {
        name: "Whirlwind Slash",
        key: "Q",
        cooldownMs: SKILL_COOLDOWN,
        remainingMs: Math.max(0, Math.ceil(this.skillCooldownUntil - this.time.now)),
      },
      world: {
        worldWidth: WORLD_WIDTH,
        worldHeight: WORLD_HEIGHT,
        playerX: this.player?.x ?? 0,
        playerY: this.player?.y ?? 0,
        captainX: this.captain?.x ?? 0,
        captainY: this.captain?.y ?? 0,
        portalActive: this.portalActive,
        villagePortalX: this.villagePortal?.x ?? 0,
        villagePortalY: this.villagePortal?.y ?? 0,
        dungeonPortalX: this.dungeonPortal?.x ?? 0,
        dungeonPortalY: this.dungeonPortal?.y ?? 0,
        enemyPositions: (this.enemies?.getChildren() as Enemy[] | undefined)?.map(
          (enemy) => ({
            x: enemy.x,
            y: enemy.y,
          }),
        ) ?? [],
        bossAlive: Boolean(this.boss?.active),
        bossX: this.boss?.x ?? 0,
        bossY: this.boss?.y ?? 0,
      },
      message: this.uiMessage,
    };

    this.events.emit("ui-update", payload);
  }
}
