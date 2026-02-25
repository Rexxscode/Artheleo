import Phaser from "phaser";

export interface MoveKeys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  private readonly moveKeys: MoveKeys;
  private readonly acceleration = 980;
  private readonly maxSpeed = 212;
  private readonly runFrameIntervalMs = 120;
  private readonly defaultAttackDurationMs = 280;

  private inputEnabled = true;
  private facingLeft = false;
  private attackStartedAt = 0;
  private attackAnimUntil = 0;
  private baseScale = 1;
  private readonly idleSeed = Math.random() * 1000;
  private shadow!: Phaser.GameObjects.Ellipse;
  private glow!: Phaser.GameObjects.Ellipse;
  private activeTextureKey = "player_idle";
  private readonly textureFallbackOrder = [
    "player_idle",
    "player_run_1",
    "player_run_2",
    "player_attack_1",
    "player_attack_2",
    "player_attack_3",
    "player",
  ];

  constructor(scene: Phaser.Scene, x: number, y: number, moveKeys: MoveKeys) {
    super(scene, x, y, "player_idle");

    this.moveKeys = moveKeys;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.configureVisual();
    this.setDepth(5);
    this.createVisualFx();
    this.setCollideWorldBounds(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setMaxVelocity(this.maxSpeed, this.maxSpeed);
    body.setDrag(1300, 1300);
    body.setSize(24, 28, true);
  }

  update(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.scene.time.now;

    if (!this.inputEnabled) {
      body.setAcceleration(0, 0);
      body.setVelocity(0, 0);
      this.applyCurrentAnimation(now, false);
      this.updateVisualFx(now, false);
      return;
    }

    let vx = 0;
    let vy = 0;

    if (this.moveKeys.A.isDown) {
      vx -= 1;
    }
    if (this.moveKeys.D.isDown) {
      vx += 1;
    }
    if (this.moveKeys.W.isDown) {
      vy -= 1;
    }
    if (this.moveKeys.S.isDown) {
      vy += 1;
    }

    if (vx === 0 && vy === 0) {
      body.setAcceleration(0, 0);
      this.applyCurrentAnimation(now, false);
      this.updateVisualFx(now, false);
      return;
    }

    const length = Math.hypot(vx, vy);
    const normalizedX = vx / length;
    const normalizedY = vy / length;

    body.setAcceleration(
      normalizedX * this.acceleration,
      normalizedY * this.acceleration,
    );

    if (vx < 0) {
      this.facingLeft = true;
    } else if (vx > 0) {
      this.facingLeft = false;
    }

    this.applyCurrentAnimation(now, true);
    this.updateVisualFx(now, true);
  }

  playAttackAnimation(durationMs = this.defaultAttackDurationMs): void {
    const now = this.scene.time.now;
    this.attackStartedAt = now;
    this.attackAnimUntil = Math.max(this.attackAnimUntil, now + durationMs);
    this.applyCurrentAnimation(now, false);
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setAcceleration(0, 0);
      body.setVelocity(0, 0);
    }
  }

  private configureVisual(): void {
    this.setOrigin(0.5, 0.82);
    this.setPlayerTexture("player_idle");
    const targetHeight = 76;
    const safeHeight = Math.max(1, this.height);
    const scale = targetHeight / safeHeight;
    this.baseScale = scale;
    this.setScale(scale);
  }

  private createVisualFx(): void {
    this.shadow = this.scene.add
      .ellipse(this.x, this.y + 22, 32, 11, 0x020617, 0.34)
      .setDepth(4);
    this.glow = this.scene.add
      .ellipse(this.x, this.y + 4, 42, 48, 0x67e8f9, 0.14)
      .setDepth(4);
    this.glow.setBlendMode(Phaser.BlendModes.SCREEN);
  }

  private applyCurrentAnimation(now: number, isMoving: boolean): void {
    this.setFlipX(this.facingLeft);

    if (now < this.attackAnimUntil) {
      const duration = Math.max(1, this.attackAnimUntil - this.attackStartedAt);
      const progress = Phaser.Math.Clamp((now - this.attackStartedAt) / duration, 0, 1);
      if (progress < 0.34) {
        this.setPlayerTexture("player_attack_1");
      } else if (progress < 0.67) {
        this.setPlayerTexture("player_attack_2");
      } else {
        this.setPlayerTexture("player_attack_3");
      }
      return;
    }

    if (!isMoving) {
      this.setPlayerTexture("player_idle");
      return;
    }

    const runIndex = Math.floor(now / this.runFrameIntervalMs) % 2;
    this.setPlayerTexture(runIndex === 0 ? "player_run_1" : "player_run_2");
  }

  private updateVisualFx(now: number, isMoving: boolean): void {
    const shouldIdlePulse = !isMoving && now >= this.attackAnimUntil;
    const pulse = shouldIdlePulse ? Math.sin((now + this.idleSeed) / 220) : 0;
    const stretch = 1 + pulse * 0.018;
    const squeeze = 1 - pulse * 0.012;
    this.setScale(this.baseScale * stretch, this.baseScale * squeeze);
    this.setAngle(pulse * 1.2);

    this.shadow.setPosition(this.x, this.y + 22);
    this.shadow.setScale(1 - pulse * 0.06, 1);
    this.glow.setPosition(this.x + (this.facingLeft ? -2 : 2), this.y + 4);
    this.glow.setAlpha(isMoving ? 0.13 : 0.17 + Math.abs(pulse) * 0.04);
  }

  override destroy(fromScene?: boolean): void {
    this.shadow?.destroy();
    this.glow?.destroy();
    super.destroy(fromScene);
  }

  private setPlayerTexture(key: string): void {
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
}
