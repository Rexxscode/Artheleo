import Phaser from "phaser";
import { Player } from "@/src/client/entities/Player";

interface EnemyConfig {
  hp?: number;
  attackPower?: number;
  speed?: number;
  tint?: number;
  kind?: "normal" | "elite";
}

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  hp: number;
  readonly maxHp: number;
  readonly attackPower: number;
  private readonly speed: number;
  readonly kind: "normal" | "elite";
  private facingLeft = false;
  private baseScale = 1;
  private readonly idleSeed = Math.random() * 1000;
  private shadow!: Phaser.GameObjects.Ellipse;
  private glow!: Phaser.GameObjects.Ellipse;
  private activeTextureKey = "__UNSET__";
  private readonly shadowFallbackOrder = [
    "enemy_shadow_idle",
    "enemy_shadow_attack_1",
    "enemy_shadow_attack_2",
    "enemy_shadow_attack_3",
    "enemy_shadow_attack_4",
    "enemy",
  ];
  private readonly eliteFallbackOrder = [
    "enemy_elite_idle",
    "enemy_elite_walk_1",
    "enemy_elite_walk_2",
    "enemy_elite_walk_3",
    "enemy_elite_attack_1",
    "enemy_elite_attack_2",
    "enemy_elite_attack_3",
    "enemy_elite_attack_4",
    "enemy_shadow_idle",
    "enemy",
  ];

  constructor(scene: Phaser.Scene, x: number, y: number, config?: EnemyConfig) {
    const kind = config?.kind ?? "normal";
    const initialTexture = kind === "elite" ? "enemy_elite_idle" : "enemy_shadow_idle";
    super(scene, x, y, initialTexture);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.hp = config?.hp ?? 30;
    this.maxHp = this.hp;
    this.attackPower = config?.attackPower ?? 7;
    this.speed = config?.speed ?? 52;
    this.kind = kind;
    if (config?.tint) {
      this.setTint(config.tint);
    }

    this.configureVisual();
    this.setDepth(4);
    this.createVisualFx();
    this.setCollideWorldBounds(true);
  }

  updateAi(target: Player): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.scene.time.now;
    if (!this.active) {
      body.setVelocity(0, 0);
      this.updateVisualFx(now, false, false);
      return;
    }

    const distance = Phaser.Math.Distance.Between(
      this.x,
      this.y,
      target.x,
      target.y,
    );

    if (distance > 260) {
      body.setVelocity(0, 0);
      this.applyCurrentAnimation(false, false);
      this.updateVisualFx(now, false, false);
      return;
    }

    const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    const velocityLerp = 0.16;
    const targetVx = Math.cos(angle) * this.speed;
    const targetVy = Math.sin(angle) * this.speed;
    body.setVelocity(
      Phaser.Math.Linear(body.velocity.x, targetVx, velocityLerp),
      Phaser.Math.Linear(body.velocity.y, targetVy, velocityLerp),
    );

    this.facingLeft = target.x < this.x;
    const attacking = distance < 82;
    this.applyCurrentAnimation(attacking, true);
    this.updateVisualFx(now, true, attacking);
  }

  takeDamage(amount: number): boolean {
    this.hp = Math.max(0, this.hp - Math.max(1, Math.floor(amount)));
    this.setTint(0xfca5a5);
    this.scene.time.delayedCall(100, () => {
      if (this.active) {
        this.clearTint();
      }
    });
    return this.hp <= 0;
  }

  getState(): {
    x: number;
    y: number;
    hp: number;
    attackPower: number;
    speed: number;
    kind: "normal" | "elite";
  } {
    return {
      x: this.x,
      y: this.y,
      hp: this.hp,
      attackPower: this.attackPower,
      speed: this.speed,
      kind: this.kind,
    };
  }

  private configureVisual(): void {
    this.setOrigin(0.5, 0.82);
    this.setEnemyTexture(this.kind === "elite" ? "enemy_elite_idle" : "enemy_shadow_idle");

    const targetHeight = this.kind === "elite" ? 74 : 62;
    const scale = targetHeight / Math.max(1, this.height);
    this.baseScale = scale;
    this.setScale(scale);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(22, 26, true);
  }

  private createVisualFx(): void {
    this.shadow = this.scene.add
      .ellipse(this.x, this.y + 19, this.kind === "elite" ? 28 : 24, 9, 0x020617, 0.3)
      .setDepth(3);

    const glowColor = this.kind === "elite" ? 0xfb7185 : 0xf59e0b;
    const glowAlpha = this.kind === "elite" ? 0.13 : 0.1;
    this.glow = this.scene.add
      .ellipse(this.x, this.y + 4, this.kind === "elite" ? 38 : 30, this.kind === "elite" ? 46 : 38, glowColor, glowAlpha)
      .setDepth(3);
    this.glow.setBlendMode(Phaser.BlendModes.SCREEN);
  }

  private applyCurrentAnimation(isAttacking: boolean, isMoving: boolean): void {
    this.setFlipX(this.facingLeft);

    if (this.kind === "elite") {
      if (isAttacking) {
        const attackFrame = (Math.floor(this.scene.time.now / 96) % 4) + 1;
        this.setEnemyTexture(`enemy_elite_attack_${attackFrame}`);
        return;
      }

      if (isMoving) {
        const walkFrame = (Math.floor(this.scene.time.now / 130) % 3) + 1;
        this.setEnemyTexture(`enemy_elite_walk_${walkFrame}`);
        return;
      }

      this.setEnemyTexture("enemy_elite_idle");
      return;
    }

    if (!isAttacking) {
      this.setEnemyTexture("enemy_shadow_idle");
      return;
    }

    const shadowFrame = (Math.floor(this.scene.time.now / 105) % 4) + 1;
    this.setEnemyTexture(`enemy_shadow_attack_${shadowFrame}`);
  }

  private updateVisualFx(now: number, isMoving: boolean, isAttacking: boolean): void {
    const shouldPulse = !isMoving && !isAttacking;
    const pulse = shouldPulse ? Math.sin((now + this.idleSeed) / 260) : 0;
    this.setScale(this.baseScale * (1 + pulse * 0.014), this.baseScale * (1 - pulse * 0.01));
    this.setAngle(pulse * (this.kind === "elite" ? 1.2 : 0.8));

    this.shadow.setPosition(this.x, this.y + 19);
    this.shadow.setScale(1 - pulse * 0.04, 1);
    this.glow.setPosition(this.x, this.y + 4);
    this.glow.setAlpha(isAttacking ? 0.16 : this.kind === "elite" ? 0.13 : 0.1);
  }

  private setEnemyTexture(key: string): void {
    const resolvedKey = this.resolveTextureKey(key);
    if (this.activeTextureKey === resolvedKey) {
      return;
    }
    this.activeTextureKey = resolvedKey;
    this.setTexture(resolvedKey);
  }

  private resolveTextureKey(requestedKey: string): string {
    const textureManager = this.scene.textures;
    if (textureManager.exists(requestedKey)) {
      return requestedKey;
    }

    for (const fallbackKey of this.getFallbackOrder()) {
      if (textureManager.exists(fallbackKey)) {
        return fallbackKey;
      }
    }

    return "__MISSING";
  }

  private getFallbackOrder(): string[] {
    return this.kind === "elite"
      ? this.eliteFallbackOrder
      : this.shadowFallbackOrder;
  }

  override destroy(fromScene?: boolean): void {
    this.shadow?.destroy();
    this.glow?.destroy();
    super.destroy(fromScene);
  }
}
