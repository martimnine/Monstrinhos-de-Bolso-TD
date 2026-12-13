export type HitEffectiveness = 'super' | 'resist' | 'normal';

interface AudioEnvelopeOptions {
  freqStart: number;
  freqEnd: number;
  duration: number;
  type?: OscillatorType;
  gainLevel?: number;
  delay?: number;
  filterFreq?: number;
  slideMode?: 'exp' | 'linear';
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private customUrls = new Map<string, string>();
  private customBuffers = new Map<string, AudioBuffer>();
  private loadingBuffers = new Set<string>();
  private lastAlertTime = 0;
  private lastBossAlertTime = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const handleUnlock = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', handleUnlock, { passive: true });
      window.addEventListener('touchstart', handleUnlock, { passive: true });
      window.addEventListener('keydown', handleUnlock, { passive: true });
    }
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    const ctx = this.getOrCreateContext(true);
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  private getOrCreateContext(allowDuringMute = false): AudioContext | null {
    if ((this.muted && !allowDuringMute) || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(14, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime);
      compressor.connect(master);
      master.connect(this.ctx.destination);
      this.masterGain = master;
      this.masterBusInput = compressor;
    }

    if (this.ctx.state === 'suspended' && this.unlocked) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private masterBusInput: AudioNode | null = null;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.72,
        this.ctx.currentTime,
        0.02,
      );
    }
    if (!muted) {
      this.unlock();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Registers an optional external audio file (.mp3/.ogg/.wav) for a given event
   * or Pokémon key (e.g. 'place', 'evolve', 'attack_pikachu', 'attack_Fogo').
   * Automatically falls back to retro Web Audio synthesis if not set or unavailable.
   */
  public registerCustomAudio(key: string, url: string) {
    this.customUrls.set(key, url);
    this.customBuffers.delete(key);
  }

  public clearCustomAudio(key: string) {
    this.customUrls.delete(key);
    this.customBuffers.delete(key);
  }

  private tryPlayCustom(keys: string[], volume = 0.45): boolean {
    if (this.muted) return false;
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterBusInput) return false;

    for (const key of keys) {
      const cached = this.customBuffers.get(key);
      if (cached) {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = cached;
        gain.gain.setValueAtTime(volume, ctx.currentTime);
        src.connect(gain);
        gain.connect(this.masterBusInput);
        src.start();
        return true;
      }

      const url = this.customUrls.get(key);
      if (url && !this.loadingBuffers.has(key)) {
        this.loadingBuffers.add(key);
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject()))
          .then((arr) => ctx.decodeAudioData(arr))
          .then((decoded) => {
            this.customBuffers.set(key, decoded);
          })
          .catch(() => {
            // Keep Web Audio synth fallback silently
          })
          .finally(() => {
            this.loadingBuffers.delete(key);
          });
      }
    }
    return false;
  }

  private playTone({
    freqStart,
    freqEnd,
    duration,
    type = 'square',
    gainLevel = 0.06,
    delay = 0,
    filterFreq,
    slideMode = 'exp',
  }: AudioEnvelopeOptions) {
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterBusInput) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), now);
    if (slideMode === 'linear') {
      osc.frequency.linearRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    } else {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(25, freqEnd),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.masterBusInput);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private playNoiseBurst(
    duration: number,
    cutoffFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    gainLevel = 0.05,
    delay = 0,
  ) {
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterBusInput) return;

    const sampleCount = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoffFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterBusInput);
    src.start(now);
    src.stop(now + duration + 0.015);
  }

  // Crisp retro Pokémon menu command blip
  public playTap() {
    this.unlock();
    if (this.tryPlayCustom(['tap'])) return;
    this.playTone({
      freqStart: 780,
      freqEnd: 1040,
      duration: 0.045,
      type: 'square',
      gainLevel: 0.036,
      filterFreq: 3200,
    });
  }

  // Ascending bright two-note confirm on unit placement
  public playPlace() {
    this.unlock();
    if (this.tryPlayCustom(['place'])) return;
    this.playTone({
      freqStart: 523.25,
      freqEnd: 523.25,
      duration: 0.06,
      type: 'square',
      gainLevel: 0.048,
      filterFreq: 3400,
    });
    this.playTone({
      freqStart: 783.99,
      freqEnd: 1046.5,
      duration: 0.1,
      type: 'square',
      gainLevel: 0.052,
      delay: 0.055,
      filterFreq: 3600,
    });
  }

  // Short low blip when recalling or deselecting a Pokémon
  public playRecall() {
    this.unlock();
    if (this.tryPlayCustom(['recall'])) return;
    this.playTone({
      freqStart: 420,
      freqEnd: 210,
      duration: 0.085,
      type: 'triangle',
      gainLevel: 0.06,
    });
  }

  public playError() {
    this.unlock();
    if (this.tryPlayCustom(['error'])) return;
    this.playTone({
      freqStart: 195,
      freqEnd: 155,
      duration: 0.08,
      type: 'square',
      gainLevel: 0.045,
      filterFreq: 950,
    });
    this.playTone({
      freqStart: 165,
      freqEnd: 120,
      duration: 0.1,
      type: 'square',
      gainLevel: 0.045,
      delay: 0.085,
      filterFreq: 900,
    });
  }

  // Basic attack varied by elemental type
  public playShot(elementOrKind = 'Fera', characterId?: string) {
    const customKeys = characterId
      ? [`attack_${characterId}`, `attack_${elementOrKind}`]
      : [`attack_${elementOrKind}`];
    if (this.tryPlayCustom(customKeys, 0.35)) return;

    const jitter = 0.94 + Math.random() * 0.12;
    const el = elementOrKind.toLowerCase();

    if (el.includes('fogo')) {
      this.playNoiseBurst(0.08, 1250 * jitter, 'bandpass', 0.048);
      this.playTone({
        freqStart: 420 * jitter,
        freqEnd: 190 * jitter,
        duration: 0.085,
        type: 'sawtooth',
        gainLevel: 0.036,
        filterFreq: 1800,
      });
    } else if (el.includes('elétrico') || el.includes('eletrico')) {
      this.playTone({
        freqStart: 1180 * jitter,
        freqEnd: 620 * jitter,
        duration: 0.045,
        type: 'square',
        gainLevel: 0.038,
        filterFreq: 3800,
      });
      this.playTone({
        freqStart: 960 * jitter,
        freqEnd: 1420 * jitter,
        duration: 0.055,
        type: 'square',
        gainLevel: 0.035,
        delay: 0.038,
        filterFreq: 4000,
      });
    } else if (el.includes('água') || el.includes('agua')) {
      this.playTone({
        freqStart: 420 * jitter,
        freqEnd: 790 * jitter,
        duration: 0.095,
        type: 'sine',
        gainLevel: 0.055,
      });
    } else if (el.includes('planta') || el === 'seed') {
      this.playTone({
        freqStart: 540 * jitter,
        freqEnd: 810 * jitter,
        duration: 0.06,
        type: 'triangle',
        gainLevel: 0.055,
      });
    } else if (el.includes('místico') || el.includes('mistico') || el === 'plasma') {
      this.playTone({
        freqStart: 660 * jitter,
        freqEnd: 990 * jitter,
        duration: 0.085,
        type: 'sine',
        gainLevel: 0.048,
      });
      this.playTone({
        freqStart: 880 * jitter,
        freqEnd: 660 * jitter,
        duration: 0.075,
        type: 'triangle',
        gainLevel: 0.032,
        delay: 0.03,
      });
    } else if (el.includes('combate') || el === 'slash') {
      this.playNoiseBurst(0.05, 900, 'highpass', 0.04);
      this.playTone({
        freqStart: 310 * jitter,
        freqEnd: 110 * jitter,
        duration: 0.07,
        type: 'sawtooth',
        gainLevel: 0.042,
        filterFreq: 1400,
      });
    } else if (el.includes('aço') || el.includes('aco')) {
      this.playTone({
        freqStart: 840 * jitter,
        freqEnd: 460 * jitter,
        duration: 0.075,
        type: 'triangle',
        gainLevel: 0.05,
      });
    } else {
      this.playTone({
        freqStart: 620 * jitter,
        freqEnd: 340 * jitter,
        duration: 0.075,
        type: 'triangle',
        gainLevel: 0.048,
      });
    }
  }

  // Signature sweeping retro special attack
  public playSpecial(elementOrKind = 'Místico', characterId?: string) {
    const customKeys = characterId
      ? [`special_${characterId}`, `special_${elementOrKind}`]
      : [`special_${elementOrKind}`];
    if (this.tryPlayCustom(customKeys, 0.45)) return;

    const el = elementOrKind.toLowerCase();
    if (el.includes('fogo')) {
      this.playNoiseBurst(0.18, 1100, 'bandpass', 0.06);
      this.playTone({
        freqStart: 280,
        freqEnd: 640,
        duration: 0.18,
        type: 'sawtooth',
        gainLevel: 0.05,
        filterFreq: 2100,
      });
    } else if (el.includes('elétrico') || el.includes('eletrico')) {
      [880, 1175, 1480, 1760].forEach((freq, idx) => {
        this.playTone({
          freqStart: freq,
          freqEnd: freq * 1.05,
          duration: 0.055,
          type: 'square',
          gainLevel: 0.04,
          delay: idx * 0.036,
          filterFreq: 4200,
        });
      });
    } else if (el.includes('água') || el.includes('agua')) {
      this.playTone({
        freqStart: 360,
        freqEnd: 920,
        duration: 0.16,
        type: 'sine',
        gainLevel: 0.065,
      });
      this.playTone({
        freqStart: 520,
        freqEnd: 1080,
        duration: 0.16,
        type: 'triangle',
        gainLevel: 0.05,
        delay: 0.06,
      });
    } else {
      this.playTone({
        freqStart: 440,
        freqEnd: 880,
        duration: 0.14,
        type: 'square',
        gainLevel: 0.045,
        filterFreq: 3000,
      });
      this.playTone({
        freqStart: 659,
        freqEnd: 1318,
        duration: 0.18,
        type: 'triangle',
        gainLevel: 0.05,
        delay: 0.065,
      });
    }
  }

  // Super effective bright arpeggio vs. resisted muffled hit vs. normal hit
  public playHit(effectiveness: HitEffectiveness = 'normal') {
    if (this.tryPlayCustom([`hit_${effectiveness}`, 'hit'], 0.35)) return;
    const jitter = 0.94 + Math.random() * 0.12;

    if (effectiveness === 'super') {
      [987.77, 1318.5, 1567.98].forEach((n, idx) => {
        this.playTone({
          freqStart: n * jitter,
          freqEnd: n * 1.03 * jitter,
          duration: 0.055,
          type: 'square',
          gainLevel: 0.036,
          delay: idx * 0.032,
          filterFreq: 3800,
        });
      });
    } else if (effectiveness === 'resist') {
      this.playTone({
        freqStart: 145 * jitter,
        freqEnd: 68,
        duration: 0.075,
        type: 'triangle',
        gainLevel: 0.042,
        filterFreq: 380,
      });
    } else {
      this.playTone({
        freqStart: 220 * jitter,
        freqEnd: 95,
        duration: 0.06,
        type: 'square',
        gainLevel: 0.03,
        filterFreq: 1100,
      });
    }
  }

  public playFaint() {
    if (this.tryPlayCustom(['faint'])) return;
    this.playTone({
      freqStart: 360,
      freqEnd: 92,
      duration: 0.25,
      type: 'sawtooth',
      gainLevel: 0.048,
      filterFreq: 1350,
    });
  }

  // Joyful ascending level-up / star-evolution fanfare
  public playEvolve() {
    this.unlock();
    if (this.tryPlayCustom(['evolve'])) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone({
        freqStart: n,
        freqEnd: n * 1.01,
        duration: i === notes.length - 1 ? 0.24 : 0.095,
        type: i === notes.length - 1 ? 'triangle' : 'square',
        gainLevel: 0.05,
        delay: i * 0.085,
        filterFreq: 3600,
      });
    });
  }

  // Rhythmic Pokéball wobble pulses + capture fanfare or escape buzz
  public playCaptureAttempt(success: boolean) {
    this.unlock();
    if (
      this.tryPlayCustom([success ? 'capture_success' : 'capture_fail'])
    ) {
      return;
    }

    // 2 quick rhythmic wobble pulses
    [0, 0.14].forEach((delay, idx) => {
      this.playTone({
        freqStart: 320 + idx * 45,
        freqEnd: 480 + idx * 55,
        duration: 0.07,
        type: 'triangle',
        gainLevel: 0.055,
        delay,
      });
    });

    if (success) {
      const fanfare = [587.33, 739.99, 880, 1174.66];
      fanfare.forEach((n, i) => {
        this.playTone({
          freqStart: n,
          freqEnd: n * 1.02,
          duration: i === fanfare.length - 1 ? 0.26 : 0.09,
          type: 'square',
          gainLevel: 0.048,
          delay: 0.28 + i * 0.085,
          filterFreq: 3800,
        });
      });
    } else {
      this.playTone({
        freqStart: 240,
        freqEnd: 110,
        duration: 0.18,
        type: 'sawtooth',
        gainLevel: 0.05,
        delay: 0.28,
        filterFreq: 900,
      });
    }
  }

  public playCapture() {
    this.playCaptureAttempt(true);
  }

  public playWaveStart() {
    this.unlock();
    if (this.tryPlayCustom(['wave_start'])) return;
    this.playTone({
      freqStart: 293.66,
      freqEnd: 440,
      duration: 0.13,
      type: 'square',
      gainLevel: 0.045,
      filterFreq: 2600,
    });
    this.playTone({
      freqStart: 440,
      freqEnd: 587.33,
      duration: 0.18,
      type: 'triangle',
      gainLevel: 0.06,
      delay: 0.11,
    });
  }

  public playBossAlert() {
    this.unlock();
    const nowMs = performance.now();
    if (nowMs - this.lastBossAlertTime < 1200) return;
    this.lastBossAlertTime = nowMs;

    if (this.tryPlayCustom(['boss_alert'])) return;
    this.playTone({
      freqStart: 130.81,
      freqEnd: 98,
      duration: 0.19,
      type: 'sawtooth',
      gainLevel: 0.065,
      filterFreq: 680,
    });
    this.playTone({
      freqStart: 146.83,
      freqEnd: 92,
      duration: 0.26,
      type: 'sawtooth',
      gainLevel: 0.065,
      delay: 0.21,
      filterFreq: 650,
    });
  }

  public playDamageBase() {
    const nowMs = performance.now();
    if (nowMs - this.lastAlertTime < 450) return;
    this.lastAlertTime = nowMs;

    if (this.tryPlayCustom(['damage_base'])) return;
    this.playTone({
      freqStart: 175,
      freqEnd: 68,
      duration: 0.22,
      type: 'sawtooth',
      gainLevel: 0.065,
      filterFreq: 750,
    });
  }

  public playVictory() {
    this.unlock();
    if (this.tryPlayCustom(['victory'])) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this.playTone({
        freqStart: n,
        freqEnd: n * 1.01,
        duration: i === notes.length - 1 ? 0.32 : 0.14,
        type: 'triangle',
        gainLevel: 0.065,
        delay: i * 0.11,
      });
    });
  }
}

export const soundEngine = new SoundEngine();
