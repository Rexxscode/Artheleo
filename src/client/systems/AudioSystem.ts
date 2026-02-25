type ToneType = "attack" | "skill" | "hit" | "quest" | "portal" | "boss";

interface ToneConfig {
  frequency: number;
  duration: number;
  type: OscillatorType;
  gain: number;
}

const TONE_MAP: Record<ToneType, ToneConfig> = {
  attack: { frequency: 330, duration: 0.07, type: "square", gain: 0.025 },
  skill: { frequency: 220, duration: 0.2, type: "sawtooth", gain: 0.035 },
  hit: { frequency: 140, duration: 0.09, type: "triangle", gain: 0.03 },
  quest: { frequency: 520, duration: 0.18, type: "sine", gain: 0.03 },
  portal: { frequency: 420, duration: 0.22, type: "triangle", gain: 0.03 },
  boss: { frequency: 96, duration: 0.28, type: "sawtooth", gain: 0.04 },
};

export class AudioSystem {
  private context: AudioContext | null = null;
  private enabled = true;

  init(): void {
    if (typeof window === "undefined" || this.context) {
      return;
    }
    const Ctx = window.AudioContext || (window as typeof window & {
      webkitAudioContext?: typeof AudioContext;
    }).webkitAudioContext;
    if (!Ctx) {
      this.enabled = false;
      return;
    }
    this.context = new Ctx();
  }

  resume(): void {
    if (!this.context) {
      return;
    }
    if (this.context.state === "suspended") {
      void this.context.resume();
    }
  }

  play(type: ToneType): void {
    if (!this.enabled) {
      return;
    }
    if (!this.context) {
      this.init();
    }
    if (!this.context) {
      return;
    }

    const cfg = TONE_MAP[type];
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();

    osc.type = cfg.type;
    osc.frequency.setValueAtTime(cfg.frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(cfg.gain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + cfg.duration);

    osc.connect(gain);
    gain.connect(this.context.destination);

    osc.start(now);
    osc.stop(now + cfg.duration + 0.02);
  }
}

