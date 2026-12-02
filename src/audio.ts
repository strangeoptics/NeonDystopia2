import { RangedWeaponKind, TacticalToolKind, TileKind, WeaponCutStyle } from './types';
import { B1_Z, B2_Z, B3_Z, B4_Z, GROUND_Z } from './world/tiles';

const AUDIO_MUTED_KEY = 'neondystopia_audio_muted';

export type FootstepSurface = 'water' | 'asphalt' | 'metal' | 'indoor';

export interface AmbienceMix {
  rainGain: number;
  rainCutoffHz: number;
  reactorGain: number;
  reactorCutoffHz: number;
  synthPadGain: number;
}

/**
 * Classifies a tile into an acoustic footstep surface.
 */
export function classifyFootstepSurface(tileKind: TileKind, indoor: boolean): FootstepSurface {
  if (tileKind === 'water' || tileKind === 'hazard_acid' || tileKind === 'hazard_shock') return 'water';
  if (tileKind === 'stairs_up' || tileKind === 'stairs_down' || tileKind === 'manhole' || tileKind === 'hazard_steam') return 'metal';
  if (tileKind === 'asphalt' || tileKind === 'sidewalk' || tileKind === 'landing') return 'asphalt';
  return indoor ? 'indoor' : 'asphalt';
}

/**
 * Computes target continuous ambience levels based on player elevation, indoor status,
 * rain toggle, and mute state. Pure function for deterministic mixing and unit testing.
 */
export function computeAmbienceMix(
  z: number,
  indoor: boolean,
  rainEnabled: boolean,
  muted: boolean
): AmbienceMix {
  if (muted) {
    return {
      rainGain: 0,
      rainCutoffHz: 800,
      reactorGain: 0,
      reactorCutoffHz: 100,
      synthPadGain: 0,
    };
  }

  const isSurface = z >= GROUND_Z;

  // Rain bed: crisp outdoors, muffled indoors, silent underground
  const rainGain = !rainEnabled || !isSurface ? 0 : indoor ? 0.045 : 0.13;
  const rainCutoffHz = indoor ? 620 : 2800;

  // Deep underground bio-reactor & machinery drone
  let reactorGain = 0;
  let reactorCutoffHz = 100;
  if (z === B4_Z) {
    reactorGain = 0.24;
    reactorCutoffHz = 185;
  } else if (z === B3_Z) {
    reactorGain = 0.09;
    reactorCutoffHz = 120;
  } else if (z === B2_Z) {
    reactorGain = 0.04;
    reactorCutoffHz = 95;
  } else if (z === B1_Z) {
    reactorGain = 0.035;
    reactorCutoffHz = 110;
  }

  // Subtle dark cyberpunk synthwave pad on the surface / skybridges
  const synthPadGain = isSurface ? (indoor ? 0.016 : 0.026) : z === B1_Z ? 0.01 : 0;

  return {
    rainGain,
    rainCutoffHz,
    reactorGain,
    reactorCutoffHz,
    synthPadGain,
  };
}

/**
 * Zero-dependency procedural Web Audio synthesizer for NeonDystopia.
 * Generates continuous ambience (neon rain, B4 bio-reactor hum, dark synth pad)
 * and one-shot cyberpunk SFX (footsteps, blade/blunt combat, cash register sales, doors, etc.).
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Shared pre-generated noise buffers
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  // Continuous ambience nodes
  private rainGainNode: GainNode | null = null;
  private rainFilterNode: BiquadFilterNode | null = null;
  private reactorGainNode: GainNode | null = null;
  private reactorFilterNode: BiquadFilterNode | null = null;
  private synthPadGainNode: GainNode | null = null;

  private _muted: boolean;
  private lastMixKey = '';
  private lastStepTime = 0;

  constructor() {
    this._muted = this.loadMutedPreference();
  }

  public get enabled(): boolean {
    return !this._muted;
  }

  public get muted(): boolean {
    return this._muted;
  }

  private loadMutedPreference(): boolean {
    try {
      return window.localStorage.getItem(AUDIO_MUTED_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveMutedPreference(muted: boolean): void {
    try {
      window.localStorage.setItem(AUDIO_MUTED_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  /**
   * Lazily initializes or resumes the AudioContext on the first user gesture.
   */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.setupGraph(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public toggleMute(): boolean {
    this._muted = !this._muted;
    this.saveMutedPreference(this._muted);
    this.lastMixKey = '';

    if (!this._muted) {
      this.unlock();
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this._muted ? 0 : 0.78, now, 0.04);
    }

    if (!this._muted) {
      this.playUiToggle();
    }
    return this.enabled;
  }

  private setupGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this._muted ? 0 : 0.78;
    this.masterGain.connect(ctx.destination);

    this.whiteNoiseBuf = this.createWhiteNoiseBuffer(ctx, 1.5);
    this.pinkNoiseBuf = this.createPinkNoiseBuffer(ctx, 3.0);

    // 1. Continuous Rain Ambience (looping pink noise -> highpass -> lowpass -> gain)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.pinkNoiseBuf;
    rainSrc.loop = true;

    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 320;

    this.rainFilterNode = ctx.createBiquadFilter();
    this.rainFilterNode.type = 'lowpass';
    this.rainFilterNode.frequency.value = 2400;
    this.rainFilterNode.Q.value = 0.6;

    this.rainGainNode = ctx.createGain();
    this.rainGainNode.gain.value = 0;

    rainSrc.connect(rainHp);
    rainHp.connect(this.rainFilterNode);
    this.rainFilterNode.connect(this.rainGainNode);
    this.rainGainNode.connect(this.masterGain);
    rainSrc.start();

    // 2. Continuous B4 Bio-Reactor Hum (detuned low oscillators + slow breathing LFO)
    const reactorOscA = ctx.createOscillator();
    reactorOscA.type = 'sine';
    reactorOscA.frequency.value = 55; // A1

    const reactorOscB = ctx.createOscillator();
    reactorOscB.type = 'triangle';
    reactorOscB.frequency.value = 56.35; // Slow 1.35 Hz hypnotic beating
    const reactorOscBGain = ctx.createGain();
    reactorOscBGain.gain.value = 0.45;

    const reactorSub = ctx.createOscillator();
    reactorSub.type = 'sine';
    reactorSub.frequency.value = 27.5; // Deep A0 sub-rumble
    const reactorSubGain = ctx.createGain();
    reactorSubGain.gain.value = 0.55;

    this.reactorFilterNode = ctx.createBiquadFilter();
    this.reactorFilterNode.type = 'lowpass';
    this.reactorFilterNode.frequency.value = 140;
    this.reactorFilterNode.Q.value = 3.0;

    // Slow LFO modulating reactor filter cutoff
    const reactorLfo = ctx.createOscillator();
    reactorLfo.type = 'sine';
    reactorLfo.frequency.value = 0.21;
    const reactorLfoGain = ctx.createGain();
    reactorLfoGain.gain.value = 26;
    reactorLfo.connect(reactorLfoGain);
    reactorLfoGain.connect(this.reactorFilterNode.frequency);

    this.reactorGainNode = ctx.createGain();
    this.reactorGainNode.gain.value = 0;

    reactorOscA.connect(this.reactorFilterNode);
    reactorOscB.connect(reactorOscBGain);
    reactorOscBGain.connect(this.reactorFilterNode);
    reactorSub.connect(reactorSubGain);
    reactorSubGain.connect(this.reactorFilterNode);

    this.reactorFilterNode.connect(this.reactorGainNode);
    this.reactorGainNode.connect(this.masterGain);

    reactorOscA.start();
    reactorOscB.start();
    reactorSub.start();
    reactorLfo.start();

    // 3. Subtle Synthwave Night Pad (warm dark minor fifth drone on surface)
    const padOsc1 = ctx.createOscillator();
    padOsc1.type = 'sawtooth';
    padOsc1.frequency.value = 110; // A2

    const padOsc2 = ctx.createOscillator();
    padOsc2.type = 'triangle';
    padOsc2.frequency.value = 164.81; // E3 (fifth)
    const padOsc2Gain = ctx.createGain();
    padOsc2Gain.gain.value = 0.6;

    const padOsc3 = ctx.createOscillator();
    padOsc3.type = 'sine';
    padOsc3.frequency.value = 261.63; // C4 (minor third)
    const padOsc3Gain = ctx.createGain();
    padOsc3Gain.gain.value = 0.28;

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 380;
    padFilter.Q.value = 1.4;

    const padLfo = ctx.createOscillator();
    padLfo.type = 'sine';
    padLfo.frequency.value = 0.08;
    const padLfoGain = ctx.createGain();
    padLfoGain.gain.value = 95;
    padLfo.connect(padLfoGain);
    padLfoGain.connect(padFilter.frequency);

    this.synthPadGainNode = ctx.createGain();
    this.synthPadGainNode.gain.value = 0;

    padOsc1.connect(padFilter);
    padOsc2.connect(padOsc2Gain);
    padOsc2Gain.connect(padFilter);
    padOsc3.connect(padOsc3Gain);
    padOsc3Gain.connect(padFilter);

    padFilter.connect(this.synthPadGainNode);
    this.synthPadGainNode.connect(this.masterGain);

    padOsc1.start();
    padOsc2.start();
    padOsc3.start();
    padLfo.start();
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Paul Kellet's pink noise filter approximation
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buf;
  }

  /**
   * Smoothly adjusts continuous rain, reactor hum, and synth pad levels.
   * Safe to call every frame; only schedules Web Audio ramps when the state changes.
   */
  public updateAmbience(z: number, indoor: boolean, rainEnabled: boolean): void {
    if (!this.ctx || !this.rainGainNode || !this.rainFilterNode || !this.reactorGainNode || !this.reactorFilterNode || !this.synthPadGainNode) {
      return;
    }

    const key = `${z}|${indoor ? 1 : 0}|${rainEnabled ? 1 : 0}|${this._muted ? 1 : 0}`;
    if (key === this.lastMixKey) return;
    this.lastMixKey = key;

    const mix = computeAmbienceMix(z, indoor, rainEnabled, this._muted);
    const now = this.ctx.currentTime;

    this.rainGainNode.gain.setTargetAtTime(mix.rainGain, now, 0.28);
    this.rainFilterNode.frequency.setTargetAtTime(mix.rainCutoffHz, now, 0.25);
    this.reactorGainNode.gain.setTargetAtTime(mix.reactorGain, now, 0.35);
    this.reactorFilterNode.frequency.setTargetAtTime(mix.reactorCutoffHz, now, 0.35);
    this.synthPadGainNode.gain.setTargetAtTime(mix.synthPadGain, now, 0.4);
  }

  private canPlaySfx(): boolean {
    return Boolean(this.ctx && this.masterGain && !this._muted && this.ctx.state === 'running');
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainPeak: number,
    q = 1.0,
    usePink = false
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const buf = usePink ? this.pinkNoiseBuf : this.whiteNoiseBuf;
    if (!buf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    // Start at a random offset in the noise buffer so repeated SFX sound organic
    const maxOffset = Math.max(0, buf.duration - duration - 0.05);
    const offset = Math.random() * maxOffset;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(startTime, offset, duration + 0.02);
  }

  private playTone(
    startTime: number,
    duration: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    gainPeak: number
  ): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.008, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /**
   * Footstep SFX tailored to tile surface (asphalt grit, wet water splash, metal grate, soft indoor).
   */
  public playFootstep(tileKind: TileKind, indoor: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < 0.06) return;
    this.lastStepTime = now;

    const surface = classifyFootstepSurface(tileKind, indoor);
    const jitter = 0.9 + Math.random() * 0.2;

    if (surface === 'water') {
      // Wet splash + resonant bubble droplet
      this.playNoiseBurst(now, 0.14, 'bandpass', 650 * jitter, 1950 * jitter, 0.16, 1.8, false);
      this.playTone(now + 0.02, 0.08, 'sine', 340 * jitter, 760 * jitter, 0.075);
    } else if (surface === 'metal') {
      // Hollow metallic grate step
      this.playNoiseBurst(now, 0.07, 'bandpass', 1800 * jitter, 1100 * jitter, 0.1, 2.5);
      this.playTone(now, 0.08, 'triangle', 420 * jitter, 210 * jitter, 0.07);
    } else if (surface === 'indoor') {
      // Soft muted indoor step
      this.playNoiseBurst(now, 0.055, 'lowpass', 720 * jitter, 340 * jitter, 0.065, 0.9, true);
      this.playTone(now, 0.045, 'sine', 95 * jitter, 55 * jitter, 0.045);
    } else {
      // Crisp wet-asphalt / concrete heel tap
      this.playNoiseBurst(now, 0.06, 'bandpass', 1750 * jitter, 980 * jitter, 0.095, 1.2);
      this.playTone(now, 0.05, 'sine', 120 * jitter, 58 * jitter, 0.07);
    }
  }

  /**
   * Melee hit SFX: metallic blade slash (with thermal sizzle for thermal katanas) or heavy blunt thud.
   */
  public playAttackHit(cutStyle: WeaponCutStyle | undefined, killed: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    if (!cutStyle || cutStyle === 'blunt') {
      // Heavy blunt thud
      this.playTone(now, 0.13, 'sawtooth', 145 * jitter, 42, 0.18);
      this.playNoiseBurst(now, 0.09, 'lowpass', 900 * jitter, 240, 0.16, 1.0);
    } else {
      // Sharp blade slash: air swoosh + metallic steel ring
      this.playNoiseBurst(now, 0.11, 'bandpass', 3400 * jitter, 1100 * jitter, 0.2, 1.8);
      this.playTone(now, 0.12, 'triangle', 1950 * jitter, 920 * jitter, 0.11);
      this.playTone(now + 0.01, 0.14, 'sine', 2820 * jitter, 1480 * jitter, 0.075);

      if (cutStyle === 'thermal') {
        // Searing plasma/thermal hiss
        this.playNoiseBurst(now + 0.03, 0.18, 'highpass', 4200, 2600, 0.12, 1.2);
      }
    }

    if (killed) {
      // Crisp cyber-flatline / harvest confirmation sweep
      this.playTone(now + 0.09, 0.18, 'triangle', 520, 140, 0.11);
      this.playTone(now + 0.13, 0.16, 'sine', 780, 1040, 0.07);
    }
  }

  /**
   * Player hit or flatline EKG tone.
   */
  public playPlayerHurt(flatlined: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;

    this.playTone(now, 0.15, 'sawtooth', 190, 68, 0.18);
    this.playNoiseBurst(now, 0.1, 'lowpass', 700, 180, 0.14);

    if (flatlined) {
      // Classic cyberpunk flatline monitor tone
      this.playTone(now + 0.12, 0.9, 'sine', 880, 880, 0.12);
      this.playTone(now + 0.2, 0.8, 'triangle', 220, 55, 0.14);
    }
  }

  /**
   * Futuristic cash-register "cha-ching!" for restaurant meat sales & contracts.
   */
  public playSale(contractCompleted: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Mechanical cash-drawer click
    this.playNoiseBurst(now, 0.045, 'highpass', 2200, 3600, 0.13, 1.5);
    // Bright dual-harmonic register bell ("cha-ching")
    this.playTone(now + 0.04, 0.18, 'triangle', 1046.5, 1046.5, 0.13); // C6
    this.playTone(now + 0.09, 0.34, 'sine', 1567.98, 1567.98, 0.15); // G6
    this.playTone(now + 0.09, 0.28, 'triangle', 2093.0, 2093.0, 0.09); // C7 shimmer

    if (contractCompleted) {
      // Synthwave bonus chord flourish
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]; // C5 E5 G5 C6 E6
      notes.forEach((freq, idx) => {
        this.playTone(now + 0.18 + idx * 0.055, 0.36, 'triangle', freq, freq, 0.085);
      });
    }
  }

  /**
   * Sleek cyber-terminal transaction beep for Ripperdoc shop purchases.
   */
  public playPurchase(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(now, 0.09, 'triangle', 880, 880, 0.11);
    this.playTone(now + 0.07, 0.18, 'sine', 1318.5, 1318.5, 0.12);
  }

  /**
   * Pneumatic hiss for doors & capsule hatches.
   */
  public playDoorOpen(kind: 'door' | 'hatch'): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const startFreq = kind === 'hatch' ? 1600 : 1200;
    this.playNoiseBurst(now, 0.18, 'bandpass', startFreq, 420, 0.11, 2.2);
    this.playTone(now, 0.07, 'square', 180, 110, 0.045);
  }

  /**
   * Quick 3-step ascending or descending cadence when climbing stairs or manholes.
   */
  public playStairs(dir: 'up' | 'down'): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = dir === 'up' ? [260, 340, 440] : [420, 320, 220];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.065;
      this.playTone(t, 0.07, 'triangle', f, f * 0.85, 0.08);
      this.playNoiseBurst(t, 0.045, 'bandpass', 1500, 900, 0.06, 2.0);
    });
  }

  /**
   * Crisp retro synth pickup chime.
   */
  public playPickup(isCurrency: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (isCurrency) {
      this.playTone(now, 0.08, 'sine', 987.77, 987.77, 0.1); // B5
      this.playTone(now + 0.06, 0.16, 'sine', 1318.5, 1318.5, 0.11); // E6
    } else {
      this.playTone(now, 0.1, 'triangle', 587.33, 880, 0.09);
    }
  }

  /**
   * Nano-stim heal or weapon/armor equip click.
   */
  public playUseItem(isHeal: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (isHeal) {
      // Auto-injector hiss + warm ascending synth
      this.playNoiseBurst(now, 0.12, 'highpass', 2800, 1400, 0.08);
      this.playTone(now + 0.04, 0.16, 'sine', 440, 659.25, 0.09);
      this.playTone(now + 0.12, 0.2, 'triangle', 659.25, 880, 0.08);
    } else {
      // Crisp metallic equip latch
      this.playTone(now, 0.06, 'triangle', 320, 520, 0.08);
      this.playNoiseBurst(now + 0.02, 0.04, 'bandpass', 2200, 1600, 0.07, 2.0);
    }
  }

  /**
   * Tiny subtle UI click for toggles (FOV, Rain, Audio).
   */
  public playUiToggle(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(now, 0.045, 'triangle', 740, 920, 0.06);
  }

  /**
   * Ranged weapon shot SFX: electric taser arc zap or pneumatic harpoon launch.
   */
  public playRangedShot(kind: RangedWeaponKind): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (kind === 'taser') {
      this.playTone(now, 0.14, 'sawtooth', 1480, 260, 0.14);
      this.playNoiseBurst(now, 0.12, 'bandpass', 3800, 1400, 0.16, 2.2);
      this.playTone(now + 0.04, 0.09, 'square', 920, 420, 0.08);
    } else {
      // Pneumatic harpoon net-gun thwip + cable zip
      this.playNoiseBurst(now, 0.14, 'bandpass', 2200, 620, 0.18, 1.5);
      this.playTone(now, 0.12, 'triangle', 320, 95, 0.15);
      this.playTone(now + 0.03, 0.16, 'sine', 680, 1240, 0.07);
    }
  }

  /**
   * Tactical grenade/capsule detonation SFX (EMP, Flashbang, Cryo).
   */
  public playTacticalBlast(kind: TacticalToolKind): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (kind === 'emp') {
      // Deep electromagnetic bass drop + high voltage static
      this.playTone(now, 0.34, 'sawtooth', 260, 38, 0.2);
      this.playTone(now + 0.02, 0.28, 'sine', 120, 32, 0.22);
      this.playNoiseBurst(now, 0.26, 'bandpass', 4200, 650, 0.16, 2.0);
    } else if (kind === 'flashbang') {
      // Sharp concussion bang + brief ringing shimmer
      this.playNoiseBurst(now, 0.22, 'highpass', 1800, 600, 0.24, 0.9);
      this.playTone(now, 0.12, 'sawtooth', 480, 75, 0.18);
      this.playTone(now + 0.05, 0.35, 'sine', 3200, 2850, 0.06);
    } else {
      // Cryo-capsule crystalline shatter + pressurized liquid-nitrogen hiss
      this.playNoiseBurst(now, 0.32, 'highpass', 4800, 1900, 0.16, 1.4);
      this.playTone(now, 0.14, 'triangle', 2400, 1180, 0.12);
      this.playTone(now + 0.04, 0.2, 'sine', 3100, 1650, 0.09);
    }
  }

  /**
   * Environmental hazard damage SFX (acid sizzle, live voltage shock, scalding steam hiss).
   */
  public playHazardTick(kind: 'acid' | 'shock' | 'steam'): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (kind === 'acid') {
      this.playNoiseBurst(now, 0.2, 'highpass', 3600, 1800, 0.14, 1.4);
      this.playTone(now + 0.02, 0.14, 'sine', 520, 260, 0.06);
    } else if (kind === 'shock') {
      this.playTone(now, 0.14, 'sawtooth', 1240, 240, 0.15);
      this.playNoiseBurst(now, 0.11, 'bandpass', 4200, 1600, 0.15, 2.4);
    } else {
      this.playNoiseBurst(now, 0.28, 'bandpass', 2400, 950, 0.18, 0.9);
      this.playTone(now, 0.15, 'triangle', 240, 90, 0.09);
    }
  }
}
