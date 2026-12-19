import type { VoiceId } from '../core/types.ts';

export type MusicMode =
  | 'title'
  | 'ruins_calm'
  | 'ruins_infected'
  | 'ruins_genocide'
  | 'battle'
  | 'boss'
  | 'ending';

export type SfxId =
  | 'select'
  | 'move'
  | 'slash'
  | 'hit'
  | 'graze'
  | 'heal'
  | 'save'
  | 'pulse'
  | 'purify'
  | 'awakening'
  | 'mutate'
  | 'minute_surge'
  | 'spare'
  | 'spike';

interface ToneOptions {
  freq: number;
  freqEnd?: number;
  type: OscillatorType;
  duration: number;
  attack?: number;
  gain: number;
  detune?: number;
  delay?: number;
  lowpass?: number;
}

interface SequenceSpec {
  stepSec: number;
  length: number;
  lead: ReadonlyArray<number | null>;
  harmony?: ReadonlyArray<number | null>;
  bass?: ReadonlyArray<number | null>;
  perc?: ReadonlyArray<'k' | 's' | 'h' | null>;
}

const SEQUENCES: Record<MusicMode, SequenceSpec> = {
  // 6/8 warm minor music-box lullaby (D minor -> Bb -> C -> A7)
  title: {
    stepSec: 0.27,
    length: 24,
    lead: [
      69, null, 74, 72, 69, null,
      65, null, 69, 67, 65, null,
      64, null, 67, 72, 71, 69,
      67, null, 64, 61, 62, null,
    ],
    harmony: [
      62, 65, 69, 65, 62, 65,
      58, 62, 65, 62, 58, 62,
      60, 64, 67, 64, 60, 64,
      57, 61, 64, 67, 64, 61,
    ],
    bass: [
      50, null, null, null, null, null,
      46, null, null, null, null, null,
      48, null, null, null, null, null,
      45, null, null, null, null, null,
    ],
  },

  // Gentle warm Ruins cadence (A minor 6/8 tender arpeggio + melody)
  ruins_calm: {
    stepSec: 0.24,
    length: 24,
    lead: [
      76, null, 72, 74, 76, null,
      79, null, 76, 74, 72, null,
      69, null, 72, 76, 74, 72,
      71, null, 69, 67, 69, null,
    ],
    harmony: [
      57, 64, 69, 64, 60, 64,
      53, 60, 65, 60, 57, 60,
      60, 64, 67, 64, 60, 64,
      55, 59, 62, 64, 62, 59,
    ],
    bass: [
      45, null, null, 52, null, null,
      41, null, null, 48, null, null,
      48, null, null, 55, null, null,
      43, null, null, 47, null, null,
    ],
  },

  // Tense detuned cello pulse + sparse glassy Determination chimes
  ruins_infected: {
    stepSec: 0.28,
    length: 16,
    lead: [
      null, null, 75, null, null, null, 74, null,
      null, 79, null, null, null, null, 71, null,
    ],
    harmony: [
      57, null, null, 58, 57, null, null, null,
      55, null, null, 56, 55, null, 52, null,
    ],
    bass: [
      40, null, 40, null, 41, null, 40, null,
      38, null, 38, null, 39, null, 36, null,
    ],
  },

  // Haunting pitch-dropped hollow motif ("But Nobody Came" mood)
  ruins_genocide: {
    stepSec: 0.62,
    length: 16,
    lead: [
      57, null, null, null, 56, null, null, null,
      53, null, null, null, 52, null, null, null,
    ],
    harmony: [
      null, null, 63, null, null, null, null, null,
      null, null, 60, null, null, null, 58, null,
    ],
    bass: [
      33, null, null, null, null, null, null, null,
      32, null, null, null, null, null, null, null,
    ],
  },

  // Energetic Undertale-style battle chiptune
  battle: {
    stepSec: 0.13,
    length: 32,
    lead: [
      69, null, 72, 76, 79, null, 76, 74,
      72, null, 74, 76, 72, null, 69, null,
      65, null, 69, 72, 74, null, 72, 69,
      67, 71, 74, null, 76, null, 71, null,
    ],
    harmony: [
      57, 64, 60, 64, 57, 64, 60, 64,
      55, 62, 59, 62, 55, 62, 59, 62,
      53, 60, 57, 60, 53, 60, 57, 60,
      52, 59, 56, 59, 52, 59, 56, 59,
    ],
    bass: [
      45, null, 45, 57, 45, null, 48, 52,
      43, null, 43, 55, 43, null, 47, 50,
      41, null, 41, 53, 41, null, 45, 48,
      40, null, 40, 52, 40, 43, 44, 47,
    ],
    perc: [
      'k', null, 'h', null, 's', null, 'h', null,
      'k', null, 'h', 'k', 's', null, 'h', null,
      'k', null, 'h', null, 's', null, 'h', null,
      'k', 'h', 's', null, 'k', null, 's', 'h',
    ],
  },

  // Dramatic Ruins Boss motif (heartfelt & urgent)
  boss: {
    stepSec: 0.12,
    length: 32,
    lead: [
      74, 74, 77, 81, 79, null, 77, 76,
      74, null, 72, 74, 76, null, 69, null,
      70, 70, 74, 77, 79, null, 81, 79,
      77, 76, 74, 73, 74, null, 81, null,
    ],
    harmony: [
      62, 65, 69, 65, 62, 65, 69, 65,
      60, 64, 67, 64, 60, 64, 67, 64,
      58, 62, 65, 62, 58, 62, 65, 62,
      57, 61, 64, 67, 69, 64, 61, 57,
    ],
    bass: [
      38, 50, 38, 50, 38, 50, 41, 45,
      36, 48, 36, 48, 36, 48, 40, 43,
      34, 46, 34, 46, 34, 46, 38, 41,
      33, 45, 33, 45, 33, 37, 40, 45,
    ],
    perc: [
      'k', 'h', 'k', 'h', 's', 'h', 'k', 'h',
      'k', 'h', 's', 'h', 'k', 'k', 's', 'h',
      'k', 'h', 'k', 'h', 's', 'h', 'k', 'h',
      'k', 's', 'k', 's', 'k', 'h', 's', 's',
    ],
  },

  // Serene resolving chord progression (Fmaj7 -> Cmaj7 -> G6 -> C)
  ending: {
    stepSec: 0.36,
    length: 24,
    lead: [
      72, null, 76, 79, 81, null,
      79, null, 76, 74, 72, null,
      74, null, 76, 79, 76, null,
      72, null, null, 76, 72, null,
    ],
    harmony: [
      60, 64, 65, 69, 65, 64,
      60, 64, 67, 71, 67, 64,
      59, 62, 67, 71, 67, 62,
      60, 64, 67, 72, 67, 64,
    ],
    bass: [
      41, null, null, 48, null, null,
      48, null, null, 55, null, null,
      43, null, null, 50, null, null,
      48, null, null, 52, null, null,
    ],
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private reverbGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientWindFilter: BiquadFilterNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private currentMode: MusicMode | null = null;
  private stepIndex = 0;
  private stepAccumulator = 0;
  private lastVoiceBlipTime = 0;

  public unlock(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.musicFilter = this.ctx.createBiquadFilter();
        this.sfxGain = this.ctx.createGain();

        this.masterGain.gain.value = this.muted ? 0 : 0.5;
        this.musicGain.gain.value = 0.27;
        this.sfxGain.gain.value = 0.58;

        // Warm master low-pass on music bus so tones feel rich, never dry or harsh
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 3200;
        this.musicFilter.Q.value = 0.65;

        this.musicGain.connect(this.musicFilter);
        this.musicFilter.connect(this.masterGain);

        // Subtle stone-cavern stereo/dual-tap echo send for resonant Ruins warmth
        const delayA = this.ctx.createDelay(0.5);
        const delayB = this.ctx.createDelay(0.5);
        const fbGain = this.ctx.createGain();
        const echoFilter = this.ctx.createBiquadFilter();
        this.reverbGain = this.ctx.createGain();

        delayA.delayTime.value = 0.19;
        delayB.delayTime.value = 0.31;
        fbGain.gain.value = 0.22;
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = 1450;
        this.reverbGain.gain.value = 0.2;

        this.musicFilter.connect(delayA);
        delayA.connect(echoFilter);
        echoFilter.connect(delayB);
        delayB.connect(fbGain);
        fbGain.connect(delayA);
        echoFilter.connect(this.reverbGain);
        delayB.connect(this.reverbGain);
        this.reverbGain.connect(this.masterGain);

        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        this.setupCavernAmbience(this.ctx);
        if (this.currentMode) {
          this.applyModeAmbience(this.currentMode);
        }
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Headless or blocked autoplay environment — fail silently
        });
      }
    } catch {
      // Gracefully disable audio in unsupported/headless runtimes
      this.ctx = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.5, now, 0.025);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateMusic(mode: MusicMode, dt: number): void {
    if (mode !== this.currentMode) {
      this.currentMode = mode;
      this.stepIndex = 0;
      this.stepAccumulator = 0;
      this.applyModeAmbience(mode);
    }

    if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') {
      return;
    }

    const clampedDt = Math.min(Math.max(dt, 0), 0.12);
    const spec = SEQUENCES[mode];
    this.stepAccumulator += clampedDt;

    // Limit catch-up to 2 steps max per frame
    let stepsPlayed = 0;
    while (this.stepAccumulator >= spec.stepSec && stepsPlayed < 2) {
      this.stepAccumulator -= spec.stepSec;
      this.triggerMusicStep(mode, spec, this.stepIndex);
      this.stepIndex = (this.stepIndex + 1) % spec.length;
      stepsPlayed++;
    }
  }

  private setupCavernAmbience(ctx: AudioContext): void {
    if (!this.masterGain || !this.noiseBuffer) return;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.0001;
    this.ambientGain.connect(this.masterGain);

    // 1. Soft breathing underground cavern wind bed (2.5s seamless pink-smoothed noise)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.createWindNoiseBuffer(ctx);
    windSrc.loop = true;

    this.ambientWindFilter = ctx.createBiquadFilter();
    this.ambientWindFilter.type = 'bandpass';
    this.ambientWindFilter.frequency.value = 260;
    this.ambientWindFilter.Q.value = 1.65;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.24;

    const windLfo = ctx.createOscillator();
    const windLfoDepth = ctx.createGain();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.085;
    windLfoDepth.gain.value = 72;
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(this.ambientWindFilter.frequency);

    windSrc.connect(this.ambientWindFilter);
    this.ambientWindFilter.connect(windGain);
    windGain.connect(this.ambientGain);

    // 2. Warm deep stone drone (root + subtle fifth, filtered gently)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 190;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.28;

    this.droneOscA = ctx.createOscillator();
    this.droneOscA.type = 'sine';
    this.droneOscA.frequency.value = 55; // A1

    this.droneOscB = ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.value = 82.41; // E2
    this.droneOscB.detune.value = -5;

    this.droneOscA.connect(droneFilter);
    this.droneOscB.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambientGain);

    windSrc.start();
    windLfo.start();
    this.droneOscA.start();
    this.droneOscB.start();
  }

  private applyModeAmbience(mode: MusicMode): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const profile: Record<
      MusicMode,
      {
        cutoff: number;
        reverb: number;
        ambient: number;
        windFreq: number;
        droneA: number;
        droneB: number;
      }
    > = {
      title: { cutoff: 3100, reverb: 0.24, ambient: 0.14, windFreq: 260, droneA: 73.42, droneB: 110.0 },
      ruins_calm: { cutoff: 3250, reverb: 0.23, ambient: 0.15, windFreq: 270, droneA: 55.0, droneB: 82.41 },
      ruins_infected: { cutoff: 2050, reverb: 0.28, ambient: 0.2, windFreq: 215, droneA: 51.91, droneB: 77.78 },
      ruins_genocide: { cutoff: 1380, reverb: 0.34, ambient: 0.24, windFreq: 185, droneA: 46.25, droneB: 65.41 },
      battle: { cutoff: 4200, reverb: 0.08, ambient: 0.025, windFreq: 310, droneA: 55.0, droneB: 82.41 },
      boss: { cutoff: 4500, reverb: 0.11, ambient: 0.03, windFreq: 320, droneA: 58.27, droneB: 87.31 },
      ending: { cutoff: 3400, reverb: 0.28, ambient: 0.13, windFreq: 290, droneA: 65.41, droneB: 98.0 },
    };

    const p = profile[mode];
    if (this.musicFilter) {
      this.musicFilter.frequency.setTargetAtTime(p.cutoff, now, 0.35);
    }
    if (this.reverbGain) {
      this.reverbGain.gain.setTargetAtTime(p.reverb, now, 0.35);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(p.ambient, now, 0.45);
    }
    if (this.ambientWindFilter) {
      this.ambientWindFilter.frequency.setTargetAtTime(p.windFreq, now, 0.5);
    }
    if (this.droneOscA) {
      this.droneOscA.frequency.setTargetAtTime(p.droneA, now, 0.5);
    }
    if (this.droneOscB) {
      this.droneOscB.frequency.setTargetAtTime(p.droneB, now, 0.5);
    }
  }

  public playVoiceBlip(voice: VoiceId): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastVoiceBlipTime < 0.036) return;
    this.lastVoiceBlipTime = now;

    const jitter = (Math.random() - 0.5) * 18;
    switch (voice) {
      case 'toriel':
        this.playTone(this.sfxGain, {
          freq: 224 + jitter * 0.6,
          freqEnd: 205 + jitter * 0.4,
          type: 'triangle',
          duration: 0.068,
          attack: 0.008,
          gain: 0.24,
          lowpass: 920,
        });
        break;
      case 'flowey':
        this.playTone(this.sfxGain, {
          freq: 690 + jitter * 2.2,
          freqEnd: 790 + jitter * 2.0,
          type: 'square',
          duration: 0.045,
          attack: 0.003,
          gain: 0.13,
          lowpass: 2400,
        });
        break;
      case 'napstablook':
        this.playTone(this.sfxGain, {
          freq: 336 + jitter * 0.7,
          freqEnd: 282 + jitter * 0.5,
          type: 'sine',
          duration: 0.095,
          attack: 0.015,
          gain: 0.16,
        });
        break;
      case 'froggit':
        this.playTone(this.sfxGain, {
          freq: 192 + jitter,
          freqEnd: 256 + jitter,
          type: 'triangle',
          duration: 0.055,
          attack: 0.004,
          gain: 0.22,
        });
        this.playTone(this.sfxGain, {
          freq: 252 + jitter,
          freqEnd: 174,
          type: 'square',
          duration: 0.036,
          attack: 0.003,
          gain: 0.07,
          delay: 0.025,
          lowpass: 780,
        });
        break;
      case 'spider':
        this.playTone(this.sfxGain, {
          freq: 960 + jitter * 3.0,
          freqEnd: 1120,
          type: 'triangle',
          duration: 0.032,
          attack: 0.002,
          gain: 0.16,
        });
        break;
      case 'amalgam':
        this.playTone(this.sfxGain, {
          freq: 168 + jitter * 1.4,
          freqEnd: 142,
          type: 'sawtooth',
          duration: 0.082,
          attack: 0.006,
          gain: 0.12,
          lowpass: 620,
        });
        this.playTone(this.sfxGain, {
          freq: 185 + jitter * 1.8,
          freqEnd: 162,
          type: 'sine',
          duration: 0.082,
          attack: 0.006,
          gain: 0.14,
          detune: 19,
        });
        break;
      case 'narrator':
      default:
        this.playTone(this.sfxGain, {
          freq: 438 + jitter * 0.5,
          type: 'square',
          duration: 0.04,
          attack: 0.003,
          gain: 0.11,
          lowpass: 1550,
        });
        break;
    }
  }

  public playSfx(sfx: SfxId): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const dest = this.sfxGain;

    switch (sfx) {
      case 'select':
        this.playTone(dest, { freq: 523.25, type: 'square', duration: 0.055, gain: 0.14, lowpass: 2200 });
        this.playTone(dest, {
          freq: 783.99,
          type: 'square',
          duration: 0.08,
          gain: 0.14,
          delay: 0.048,
          lowpass: 2400,
        });
        break;

      case 'move':
        this.playTone(dest, {
          freq: 365,
          freqEnd: 410,
          type: 'triangle',
          duration: 0.038,
          gain: 0.13,
        });
        break;

      case 'slash':
        this.playTone(dest, {
          freq: 920,
          freqEnd: 130,
          type: 'sawtooth',
          duration: 0.17,
          attack: 0.003,
          gain: 0.22,
          lowpass: 2800,
        });
        this.playNoise(dest, 0.14, 0.24, 1850, 'bandpass', 0.01);
        break;

      case 'hit':
        this.playTone(dest, {
          freq: 165,
          freqEnd: 46,
          type: 'sawtooth',
          duration: 0.18,
          attack: 0.003,
          gain: 0.3,
          lowpass: 650,
        });
        this.playNoise(dest, 0.11, 0.24, 420, 'lowpass');
        break;

      case 'graze':
        this.playTone(dest, {
          freq: 1318,
          freqEnd: 1760,
          type: 'sine',
          duration: 0.055,
          attack: 0.002,
          gain: 0.14,
        });
        break;

      case 'heal': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          this.playTone(dest, {
            freq,
            type: 'triangle',
            duration: 0.14,
            attack: 0.006,
            gain: 0.18,
            delay: i * 0.052,
          });
        });
        break;
      }

      case 'save': {
        const notes = [659.25, 830.61, 987.77, 1318.51];
        notes.forEach((freq, i) => {
          this.playTone(dest, {
            freq,
            type: 'sine',
            duration: 0.24,
            attack: 0.008,
            gain: 0.17,
            delay: i * 0.068,
          });
          this.playTone(dest, {
            freq: freq * 0.5,
            type: 'triangle',
            duration: 0.22,
            attack: 0.01,
            gain: 0.1,
            delay: i * 0.068,
          });
        });
        break;
      }

      case 'pulse':
        this.playTone(dest, {
          freq: 118,
          freqEnd: 52,
          type: 'sine',
          duration: 0.34,
          attack: 0.005,
          gain: 0.32,
        });
        this.playTone(dest, {
          freq: 330,
          freqEnd: 660,
          type: 'triangle',
          duration: 0.26,
          attack: 0.008,
          gain: 0.2,
          delay: 0.02,
        });
        this.playNoise(dest, 0.18, 0.12, 950, 'bandpass', 0.015);
        break;

      case 'purify': {
        const chord = [698.46, 880, 1046.5, 1318.51, 1567.98];
        chord.forEach((freq, i) => {
          this.playTone(dest, {
            freq,
            type: 'sine',
            duration: 0.32,
            attack: 0.012,
            gain: 0.14,
            delay: i * 0.042,
          });
        });
        break;
      }

      case 'awakening': {
        this.playTone(dest, {
          freq: 92.5,
          freqEnd: 55,
          type: 'sawtooth',
          duration: 0.58,
          attack: 0.01,
          gain: 0.24,
          lowpass: 520,
        });
        const fanfare = [440, 554.37, 659.25, 880, 1108.73];
        fanfare.forEach((freq, i) => {
          this.playTone(dest, {
            freq,
            type: 'triangle',
            duration: 0.42,
            attack: 0.012,
            gain: 0.16,
            delay: i * 0.055,
          });
          this.playTone(dest, {
            freq: freq * 1.004,
            type: 'sine',
            duration: 0.46,
            attack: 0.015,
            gain: 0.12,
            delay: i * 0.055,
          });
        });
        break;
      }

      case 'mutate':
        this.playTone(dest, {
          freq: 210,
          freqEnd: 82,
          type: 'sawtooth',
          duration: 0.34,
          attack: 0.008,
          gain: 0.22,
          lowpass: 720,
        });
        this.playTone(dest, {
          freq: 245,
          freqEnd: 310,
          type: 'square',
          duration: 0.22,
          attack: 0.01,
          gain: 0.11,
          detune: -28,
          delay: 0.06,
          lowpass: 900,
        });
        this.playNoise(dest, 0.24, 0.16, 620, 'bandpass', 0.04);
        break;

      case 'minute_surge': {
        const ascent = [440, 554.37, 659.25, 880, 1318.51];
        ascent.forEach((freq, i) => {
          this.playTone(dest, {
            freq,
            type: 'triangle',
            duration: 0.34,
            attack: 0.008,
            gain: 0.17,
            delay: i * 0.072,
          });
          this.playTone(dest, {
            freq: freq * 0.5,
            type: 'sine',
            duration: 0.38,
            attack: 0.01,
            gain: 0.12,
            delay: i * 0.072,
          });
        });
        break;
      }

      case 'spare': {
        const notes = [587.33, 739.99, 880, 1174.66];
        notes.forEach((freq, i) => {
          this.playTone(dest, {
            freq,
            type: 'sine',
            duration: 0.32,
            attack: 0.01,
            gain: 0.15,
            delay: i * 0.06,
          });
        });
        this.playNoise(dest, 0.22, 0.08, 2200, 'highpass', 0.04);
        break;
      }

      case 'spike':
        this.playTone(dest, {
          freq: 310,
          freqEnd: 145,
          type: 'square',
          duration: 0.11,
          attack: 0.002,
          gain: 0.18,
          lowpass: 1400,
        });
        this.playNoise(dest, 0.09, 0.2, 1650, 'bandpass', 0.015);
        break;
    }
  }

  private triggerMusicStep(mode: MusicMode, spec: SequenceSpec, step: number): void {
    if (!this.musicGain) return;
    const dest = this.musicGain;
    const leadNote = spec.lead[step] ?? null;
    const harmNote = spec.harmony?.[step] ?? null;
    const bassNote = spec.bass?.[step] ?? null;
    const perc = spec.perc?.[step] ?? null;

    if (mode === 'title' || mode === 'ruins_calm') {
      if (leadNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(leadNote),
          type: 'triangle',
          duration: spec.stepSec * 2.1,
          attack: 0.014,
          gain: mode === 'title' ? 0.21 : 0.24,
        });
        // Subtle music-box bell overtone
        this.playTone(dest, {
          freq: midiToFreq(leadNote + 12),
          type: 'sine',
          duration: spec.stepSec * 1.15,
          attack: 0.006,
          gain: 0.06,
        });
      }
      if (harmNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(harmNote),
          type: 'sine',
          duration: spec.stepSec * 1.45,
          attack: 0.012,
          gain: 0.11,
        });
      }
      if (bassNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(bassNote),
          type: 'triangle',
          duration: spec.stepSec * 3.2,
          attack: 0.02,
          gain: 0.17,
          lowpass: 420,
        });
      }
      return;
    }

    if (mode === 'ruins_infected') {
      if (leadNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(leadNote),
          type: 'sine',
          duration: spec.stepSec * 2.4,
          attack: 0.01,
          gain: 0.11,
          detune: 11,
        });
      }
      if (harmNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(harmNote),
          type: 'triangle',
          duration: spec.stepSec * 1.9,
          attack: 0.025,
          gain: 0.12,
          detune: -9,
          lowpass: 720,
        });
      }
      if (bassNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(bassNote),
          type: 'sawtooth',
          duration: spec.stepSec * 1.85,
          attack: 0.03,
          gain: 0.15,
          detune: -7,
          lowpass: 310,
        });
      }
      return;
    }

    if (mode === 'ruins_genocide') {
      if (leadNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(leadNote),
          freqEnd: midiToFreq(leadNote) * 0.985,
          type: 'sine',
          duration: spec.stepSec * 3.1,
          attack: 0.08,
          gain: 0.18,
          detune: -18,
        });
      }
      if (harmNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(harmNote),
          type: 'triangle',
          duration: spec.stepSec * 2.2,
          attack: 0.06,
          gain: 0.075,
          detune: -24,
          lowpass: 620,
        });
      }
      if (bassNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(bassNote),
          type: 'sine',
          duration: spec.stepSec * 5.2,
          attack: 0.14,
          gain: 0.2,
        });
      }
      return;
    }

    if (mode === 'battle' || mode === 'boss') {
      const isBoss = mode === 'boss';
      if (leadNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(leadNote),
          type: 'square',
          duration: spec.stepSec * 1.35,
          attack: 0.005,
          gain: isBoss ? 0.14 : 0.12,
          lowpass: isBoss ? 2500 : 2100,
        });
        if (isBoss) {
          this.playTone(dest, {
            freq: midiToFreq(leadNote - 12),
            type: 'triangle',
            duration: spec.stepSec * 1.4,
            attack: 0.008,
            gain: 0.1,
          });
        }
      }
      if (harmNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(harmNote),
          type: 'triangle',
          duration: spec.stepSec * 0.92,
          attack: 0.004,
          gain: 0.095,
        });
      }
      if (bassNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(bassNote),
          type: 'sawtooth',
          duration: spec.stepSec * 1.1,
          attack: 0.005,
          gain: isBoss ? 0.16 : 0.14,
          lowpass: 480,
        });
      }
      if (perc === 'k') {
        this.playTone(dest, {
          freq: 130,
          freqEnd: 46,
          type: 'sine',
          duration: 0.08,
          attack: 0.002,
          gain: 0.24,
        });
      } else if (perc === 's') {
        this.playNoise(dest, 0.065, 0.13, 1450, 'bandpass');
      } else if (perc === 'h') {
        this.playNoise(dest, 0.028, 0.06, 4800, 'highpass');
      }
      return;
    }

    if (mode === 'ending') {
      if (leadNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(leadNote),
          type: 'triangle',
          duration: spec.stepSec * 2.6,
          attack: 0.02,
          gain: 0.2,
        });
      }
      if (harmNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(harmNote),
          type: 'sine',
          duration: spec.stepSec * 2.2,
          attack: 0.03,
          gain: 0.12,
        });
      }
      if (bassNote !== null) {
        this.playTone(dest, {
          freq: midiToFreq(bassNote),
          type: 'sine',
          duration: spec.stepSec * 3.6,
          attack: 0.04,
          gain: 0.18,
        });
      }
    }
  }

  private playTone(dest: GainNode, opts: ToneOptions): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + (opts.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), now);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
    }
    if (opts.detune !== undefined) {
      osc.detune.setValueAtTime(opts.detune, now);
    }

    const attack = Math.min(opts.attack ?? 0.006, opts.duration * 0.45);
    const peak = Math.max(0.0002, opts.gain);
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(peak, now + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    if (opts.lowpass !== undefined) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.lowpass, now);
      osc.connect(filter);
      filter.connect(gainNode);
    } else {
      osc.connect(gainNode);
    }

    gainNode.connect(dest);
    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  }

  private playNoise(
    dest: GainNode,
    duration: number,
    gain: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(Math.max(0.0002, gain), now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(dest);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createWindNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 2.5));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 3.2;
    }
    // Gentle wrap crossfade at loop seam
    const fadeLen = Math.min(2048, Math.floor(length * 0.08));
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen;
      const idx = length - fadeLen + i;
      data[idx] = data[idx] * (1 - t) + data[i] * t;
    }
    return buffer;
  }
}
