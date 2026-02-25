import Phaser from "phaser";
import {
  INVENTORY_ICON_BY_ITEM_NAME,
  INVENTORY_ICON_FALLBACK_KEY,
  PORTAL_TEXTURE_KEYS,
} from "@/src/client/config/assetRegistry";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload(): void {
    this.load.image("village_ground", "/assets/tilesets/ground/village_ground.png");
    this.load.image("forest_ground", "/assets/tilesets/ground/forest_ground.png");
    this.load.image("dungeon_ground", "/assets/tilesets/ground/dungeon_ground.png");
    this.load.image("props_village_house", "/assets/tilesets/props/village/house.png");
    this.load.image("props_village_fences", "/assets/tilesets/props/village/fences.png");
    this.load.image("props_forest_trees", "/assets/tilesets/props/forest/trees.png");
    this.load.image("props_forest_rock", "/assets/tilesets/props/forest/rock.png");
    this.load.image(
      "props_dungeons_stone_pillars",
      "/assets/tilesets/props/dungeon/stone_pillars.png",
    );
    this.load.image(
      "props_dungeons_rituals",
      "/assets/tilesets/props/dungeon/rituals.png",
    );
    this.load.image(PORTAL_TEXTURE_KEYS.village, "/assets/portals/icons/village_portal.png");
    this.load.image(PORTAL_TEXTURE_KEYS.dungeon, "/assets/portals/icons/dungeon_portal.png");

    Array.from(new Set(Object.values(INVENTORY_ICON_BY_ITEM_NAME))).forEach((textureKey) => {
      const fileName = textureKey.replace(/^inv_/, "");
      this.load.image(textureKey, `/assets/inventory/icons/${fileName}.png`);
    });

    this.load.image(
      "player_idle",
      "/assets/sprites/players/knight/player_knights_idle.png",
    );
    this.load.image(
      "player_run_1",
      "/assets/sprites/players/knight/player_knights_run1.png",
    );
    this.load.image(
      "player_run_2",
      "/assets/sprites/players/knight/player_knights_run2.png",
    );
    this.load.image(
      "player_attack_1",
      "/assets/sprites/players/knight/player_knights_attack1.png",
    );
    this.load.image(
      "player_attack_2",
      "/assets/sprites/players/knight/player_knights_attack2.png",
    );
    this.load.image(
      "player_attack_3",
      "/assets/sprites/players/knight/player_knights_attack3.png",
    );

    this.load.image(
      "captain_idle",
      "/assets/sprites/npcs/captain/npc_captain_idle.png",
    );

    this.load.image(
      "enemy_shadow_idle",
      "/assets/sprites/enemies/shadowling/enemy_shadowling_idle.png",
    );
    this.load.image(
      "enemy_shadow_attack_1",
      "/assets/sprites/enemies/shadowling/enemy_shadowling_attack1.png",
    );
    this.load.image(
      "enemy_shadow_attack_2",
      "/assets/sprites/enemies/shadowling/enemy_shadowling_attack2.png",
    );
    this.load.image(
      "enemy_shadow_attack_3",
      "/assets/sprites/enemies/shadowling/enemy_shadowling_attack3.png",
    );
    this.load.image(
      "enemy_shadow_attack_4",
      "/assets/sprites/enemies/shadowling/enemy_shadowling_attack4.png",
    );

    this.load.image(
      "enemy_elite_idle",
      "/assets/sprites/enemies/elite/enemy_elite_idle.png",
    );
    this.load.image(
      "enemy_elite_walk_1",
      "/assets/sprites/enemies/elite/enemy_elite_walk1.png",
    );
    this.load.image(
      "enemy_elite_walk_2",
      "/assets/sprites/enemies/elite/enemy_elite_walk2.png",
    );
    this.load.image(
      "enemy_elite_walk_3",
      "/assets/sprites/enemies/elite/enemy_elite_walk3.png",
    );
    this.load.image(
      "enemy_elite_attack_1",
      "/assets/sprites/enemies/elite/enemy_elite_attack1.png",
    );
    this.load.image(
      "enemy_elite_attack_2",
      "/assets/sprites/enemies/elite/enemy_elite_attack2.png",
    );
    this.load.image(
      "enemy_elite_attack_3",
      "/assets/sprites/enemies/elite/enemy_elite_attack3.png",
    );
    this.load.image(
      "enemy_elite_attack_4",
      "/assets/sprites/enemies/elite/enemy_elite_attack4.png",
    );

    this.load.image(
      "boss_idle",
      "/assets/sprites/bosses/shadow_warden/boss_shadow_warden_idle.png",
    );
    this.load.image(
      "boss_walk_1",
      "/assets/sprites/bosses/shadow_warden/boss_shadow_warden_walk1.png",
    );
    this.load.image(
      "boss_walk_2",
      "/assets/sprites/bosses/shadow_warden/boss_shadow_warden_walk2.png",
    );
    this.load.image(
      "boss_attack_combo_1",
      "/assets/sprites/bosses/shadow_warden/boss_shadow_warden_attack_combo1.png",
    );
    this.load.image(
      "boss_attack_combo_2",
      "/assets/sprites/bosses/shadow_warden/boss_shadow_warden_attack_combo2.png",
    );
    this.load.image(
      "boss_attack_heavy",
      "/assets/sprites/bosses/shadow_warden/boss_shadow_warden_heavy_slam.png",
    );
  }

  create(): void {
    this.ensurePlayerTextures();
    this.ensureCaptainTextures();
    this.ensureShadowlingTextures();
    this.ensureEliteTextures();
    this.ensureBossTextures();

    this.createTexture("enemy", 0x7f1d1d, 22, 22);
    this.createTexture("captain", 0x1d4ed8, 22, 28);
    this.createTexture("boss", 0x831843, 32, 36);
    this.createTexture(PORTAL_TEXTURE_KEYS.village, 0x22d3ee, 38, 54);
    this.createTexture(PORTAL_TEXTURE_KEYS.dungeon, 0xa855f7, 38, 54);
    this.createTexture(INVENTORY_ICON_FALLBACK_KEY, 0x64748b, 54, 54);
    this.createTexture("spark", 0xf8fafc, 5, 5);

    this.scene.start("LobbyScene");
  }

  private createTexture(
    key: string,
    color: number,
    width: number,
    height: number,
  ): void {
    if (this.textures.exists(key)) {
      return;
    }
    const graphics = this.make.graphics();
    graphics.fillStyle(color, 1);
    graphics.fillRoundedRect(0, 0, width, height, 5);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  }

  private ensurePlayerTextures(): void {
    if (!this.textures.exists("player_idle")) {
      this.createTexture("player_idle", 0xfacc15, 56, 72);
    }
    if (!this.textures.exists("player_run_1")) {
      this.createTexture("player_run_1", 0xfde047, 56, 72);
    }
    if (!this.textures.exists("player_run_2")) {
      this.createTexture("player_run_2", 0xf59e0b, 56, 72);
    }
    if (!this.textures.exists("player_attack_1")) {
      this.createTexture("player_attack_1", 0xfb923c, 58, 72);
    }
    if (!this.textures.exists("player_attack_2")) {
      this.createTexture("player_attack_2", 0xf97316, 60, 72);
    }
    if (!this.textures.exists("player_attack_3")) {
      this.createTexture("player_attack_3", 0xea580c, 60, 72);
    }
  }

  private ensureCaptainTextures(): void {
    if (!this.textures.exists("captain_idle")) {
      this.createTexture("captain_idle", 0x1d4ed8, 56, 72);
    }
  }

  private ensureShadowlingTextures(): void {
    if (!this.textures.exists("enemy_shadow_idle")) {
      this.createTexture("enemy_shadow_idle", 0x7f1d1d, 56, 62);
    }
    if (!this.textures.exists("enemy_shadow_attack_1")) {
      this.createTexture("enemy_shadow_attack_1", 0x991b1b, 56, 62);
    }
    if (!this.textures.exists("enemy_shadow_attack_2")) {
      this.createTexture("enemy_shadow_attack_2", 0xb91c1c, 56, 62);
    }
    if (!this.textures.exists("enemy_shadow_attack_3")) {
      this.createTexture("enemy_shadow_attack_3", 0xdc2626, 58, 62);
    }
    if (!this.textures.exists("enemy_shadow_attack_4")) {
      this.createTexture("enemy_shadow_attack_4", 0xef4444, 58, 62);
    }
  }

  private ensureEliteTextures(): void {
    if (!this.textures.exists("enemy_elite_idle")) {
      this.createTexture("enemy_elite_idle", 0x9f1239, 56, 66);
    }
    if (!this.textures.exists("enemy_elite_walk_1")) {
      this.createTexture("enemy_elite_walk_1", 0xbe123c, 56, 66);
    }
    if (!this.textures.exists("enemy_elite_walk_2")) {
      this.createTexture("enemy_elite_walk_2", 0xe11d48, 56, 66);
    }
    if (!this.textures.exists("enemy_elite_walk_3")) {
      this.createTexture("enemy_elite_walk_3", 0xfb7185, 56, 66);
    }
    if (!this.textures.exists("enemy_elite_attack_1")) {
      this.createTexture("enemy_elite_attack_1", 0x991b1b, 56, 66);
    }
    if (!this.textures.exists("enemy_elite_attack_2")) {
      this.createTexture("enemy_elite_attack_2", 0xb91c1c, 58, 66);
    }
    if (!this.textures.exists("enemy_elite_attack_3")) {
      this.createTexture("enemy_elite_attack_3", 0xdc2626, 58, 66);
    }
    if (!this.textures.exists("enemy_elite_attack_4")) {
      this.createTexture("enemy_elite_attack_4", 0xef4444, 60, 66);
    }
  }

  private ensureBossTextures(): void {
    if (!this.textures.exists("boss_idle")) {
      this.createTexture("boss_idle", 0x831843, 72, 96);
    }
    if (!this.textures.exists("boss_walk_1")) {
      this.createTexture("boss_walk_1", 0x9d174d, 72, 96);
    }
    if (!this.textures.exists("boss_walk_2")) {
      this.createTexture("boss_walk_2", 0xbe185d, 74, 96);
    }
    if (!this.textures.exists("boss_attack_combo_1")) {
      this.createTexture("boss_attack_combo_1", 0xdb2777, 76, 98);
    }
    if (!this.textures.exists("boss_attack_combo_2")) {
      this.createTexture("boss_attack_combo_2", 0xec4899, 76, 98);
    }
    if (!this.textures.exists("boss_attack_heavy")) {
      this.createTexture("boss_attack_heavy", 0xf472b6, 80, 100);
    }
  }
}
