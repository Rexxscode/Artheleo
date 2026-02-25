import Phaser from "phaser";
import { Player } from "@/src/client/entities/Player";

export class Boss extends Phaser.Physics.Arcade.Sprite {
  hp = 240;
  readonly maxHp = 240;
  readonly attackPower = 16;
  private readonly speed = 68;
  private readonly attackDurationMs = 360;
  private readonly walkFrameIntervalMs = 160;

  private facingLeft = false;
  private baseScale = 1;
  private readonly idleSeed = Math.random() * 1000;
  private shadow!: Phaser.GameObjects.Ellipse;
  private glow!: Phaser.GameObjects.Ellipse;
  private attackStartedAt = 0;
  private attackAnimUntil = 0;
  private activeTextureKey = "__UNSET__";
  private readonly textureFallbackOrder = [
    "boss_idle",
    "boss_walk_1",
    "boss_walk_2",
    "boss_attack_combo_1",
    "boss_attack_combo_2",
    "boss_attack_heavy",
    "boss",
  ];

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "boss_idle");

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.configureVisual();
    this.setDepth(6);
    this.createVisualFx();
    this.setCollideWorldBounds(true);
  }

  updateAi(target: Player): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.scene.time.now;
    if (!this.active) {
      body.setVelocity(0, 0);
      this.applyCurrentAnimation(now, false);
      this.updateVisualFx(now, false, false);
      return;
    }

    const distance = Phaser.Math.Distance.Between(
      this.x,
      this.y,
      target.x,
      target.y,
    );

    if (distance > 430) {
      body.setVelocity(0, 0);
      this.applyCurrentAnimation(now, false);
      this.updateVisualFx(now, false, false);
      return;
    }

    const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    const moveSpeed = distance < 62 ? 0 : distance < 120 ? this.speed * 0.45 : this.speed;
    body.setVelocity(
      Phaser.Math.Linear(body.velocity.x, Math.cos(angle) * moveSpeed, 0.2),
      Phaser.Math.Linear(body.velocity.y, Math.sin(angle) * moveSpeed, 0.2),
    );

    this.facingLeft = target.x < this.x;
    if (distance < 110 && now >= this.attackAnimUntil) {
      this.attackStartedAt = now;
      this.attackAnimUntil = now + this.attackDurationMs;
    }

    const moving = moveSpeed > 0;
    const attacking = now < this.attackAnimUntil;
    this.applyCurrentAnimation(now, moving);
    this.updateVisualFx(now, moving, attacking);
  }

  takeDamage(amount: number): boolean {
    this.hp = Math.max(0, this.hp - Math.max(1, Math.floor(amount)));
    this.setTint(0xf472b6);
    this.scene.time.delayedCall(120, () => {
      if (this.active) {
        this.clearTint();
      }
    });
    return this.hp <= 0;
  }

  getState(): { x: number; y: number; hp: number } {
    return {
      x: this.x,
      y: this.y,
      hp: this.hp,
    };
  }

  private configureVisual(): void {
    this.setOrigin(0.5, 0.82);
    this.setBossTexture("boss_idle");

    const targetHeight = 108;
    const scale = targetHeight / Math.max(1, this.height);
    this.baseScale = scale;
    this.setScale(scale);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(28, 34, true);
  }

  private createVisualFx(): void {
    this.shadow = this.scene.add
      .ellipse(this.x, this.y + 28, 42, 13, 0x020617, 0.36)
      .setDepth(5);
    this.glow = this.scene.add
      .ellipse(this.x, this.y + 8, 66, 74, 0xe879f9, 0.14)
      .setDepth(5);
    this.glow.setBlendMode(Phaser.BlendModes.SCREEN);
  }

  private applyCurrentAnimation(now: number, isMoving: boolean): void {
    this.setFlipX(this.facingLeft);

    if (now < this.attackAnimUntil) {
      const duration = Math.max(1, this.attackAnimUntil - this.attackStartedAt);
      const progress = Phaser.Math.Clamp((now - this.attackStartedAt) / duration, 0, 1);

      if (progress < 0.34) {
        this.setBossTexture("boss_attack_combo_1");
      } else if (progress < 0.68) {
        this.setBossTexture("boss_attack_combo_2");
      } else {
        this.setBossTexture("boss_attack_heavy");
      }
      return;
    }

    if (!isMoving) {
      this.setBossTexture("boss_idle");
      return;
    }

    const walkFrame = Math.floor(now / this.walkFrameIntervalMs) % 2;
    this.setBossTexture(walkFrame === 0 ? "boss_walk_1" : "boss_walk_2");
  }

  private updateVisualFx(now: number, isMoving: boolean, isAttacking: boolean): void {
    const shouldPulse = !isMoving && !isAttacking;
    const pulse = shouldPulse ? Math.sin((now + this.idleSeed) / 240) : 0;
    this.setScale(this.baseScale * (1 + pulse * 0.015), this.baseScale * (1 - pulse * 0.011));
    this.setAngle(pulse * 1.1);

    this.shadow.setPosition(this.x, this.y + 28);
    this.shadow.setScale(1 - pulse * 0.05, 1);
    this.glow.setPosition(this.x, this.y + 8);
    this.glow.setAlpha(isAttacking ? 0.2 : 0.14 + Math.abs(pulse) * 0.04);
  }

  private setBossTexture(key: string): void {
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

    for (const fallbackKey of this.textureFallbackOrder) {
      if (textureManager.exists(fallbackKey)) {
        return fallbackKey;
      }
    }

    return "__MISSING";
  }

  override destroy(fromScene?: boolean): void {
    this.shadow?.destroy();
    this.glow?.destroy();
    super.destroy(fromScene);
  }
}
