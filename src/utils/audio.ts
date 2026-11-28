// Web Audio API Retro Chiptune & SFX Engine

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private isMusicMuted: boolean = false;
  private isSfxMuted: boolean = false;
  private isPlayingBgm: boolean = false;
  private bgmInterval: any = null;
  private currentTempo: number = 130;
  private dangerLevel: number = 0; // 0-1, increases intensity of music

  constructor() {
    // Lazy init audio context on user interaction
  }

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setMusicMuted(muted: boolean) {
    this.isMusicMuted = muted;
    if (muted) {
      this.stopBgm();
    } else {
      if (this.isPlayingBgm) {
        this.startBgm();
      }
    }
  }

  public setSfxMuted(muted: boolean) {
    this.isSfxMuted = muted;
  }

  public toggleMusic(): boolean {
    this.setMusicMuted(!this.isMusicMuted);
    return this.isMusicMuted;
  }

  public toggleSfx(): boolean {
    this.setSfxMuted(!this.isSfxMuted);
    return this.isSfxMuted;
  }

  public playJump() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.15);
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {
      console.error(e);
    }
  }

  public playCollectHammer() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880]; // A major arpeggio
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        
        gain.gain.setValueAtTime(0.2, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.01, now + (idx + 1) * 0.06);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(now + idx * 0.06);
        osc.stop(now + (idx + 1) * 0.06);
      });
    } catch (e) {
      console.error(e);
    }
  }

  public playSmash() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      // Create noise buffer for explosion
      const bufferSize = this.ctx.sampleRate * 0.2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.2);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(this.ctx.currentTime);

      // Add a sub punch
      const osc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.15);
      
      subGain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      subGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

      osc.connect(subGain);
      subGain.connect(this.ctx.destination);

      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.15);
    } catch (e) {
      console.error(e);
    }
  }

  public playBarrelSpawn() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.12);
      
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {
      console.error(e);
    }
  }

  public playHit() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(60, now + 0.25);
      
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch (e) {
      console.error(e);
    }
  }

  public playScore() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(987.77, now); // B5
      osc.frequency.setValueAtTime(1318.51, now + 0.08); // E6
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch (e) {
      console.error(e);
    }
  }

  public playRescue() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      // Victory fanfare
      const melody = [
        { f: 523.25, t: 0.15 }, // C5
        { f: 659.25, t: 0.15 }, // E5
        { f: 783.99, t: 0.15 }, // G5
        { f: 1046.50, t: 0.35 }  // C6
      ];

      let timeOffset = 0;
      melody.forEach((note) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(note.f, now + timeOffset);
        
        gain.gain.setValueAtTime(0.2, now + timeOffset);
        gain.gain.exponentialRampToValueAtTime(0.01, now + timeOffset + note.t);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + note.t);
        timeOffset += note.t + 0.02;
      });
    } catch (e) {
      console.error(e);
    }
  }

  public playGameOver() {
    if (this.isSfxMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const melody = [
        { f: 400, t: 0.2 },
        { f: 360, t: 0.2 },
        { f: 320, t: 0.2 },
        { f: 280, t: 0.5 }
      ];

      let timeOffset = 0;
      melody.forEach((note) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(note.f, now + timeOffset);
        
        gain.gain.setValueAtTime(0.25, now + timeOffset);
        gain.gain.exponentialRampToValueAtTime(0.01, now + timeOffset + note.t);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);

        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + note.t);
        timeOffset += note.t + 0.02;
      });
    } catch (e) {
      console.error(e);
    }
  }

  // Chiptune background music loop - accepts dynamic tempo per level
  public startBgm(tempo: number = 130, danger: number = 0) {
    this.isPlayingBgm = true;
    this.currentTempo = tempo;
    this.dangerLevel = Math.max(0, Math.min(1, danger));
    if (this.isMusicMuted) return;
    this.init();

    this.stopBgm();

    // Dynamic sequences based on danger level and tempo
    let bassSequence: number[] = [130.81, 164.81, 196.00, 164.81, 130.81, 196.00, 220.00, 196.00];
    let melodySequence: number[] = [523.25, 659.25, 783.99, 659.25, 523.25, 783.99, 880.00, 783.99];

    // Danger-based variation
    if (this.dangerLevel > 0.6) {
      // High danger = more aggressive, lower bass, higher melody
      bassSequence = [82.41, 98, 123.47, 146.83, 174.61, 196];
      melodySequence = [659.25, 783.99, 987.77, 1318.51, 1567.98, 1975.53];
    } else if (this.dangerLevel > 0.35) {
      // Medium danger = neon style
      bassSequence = [110, 138.59, 164.81, 196, 220, 261.63, 329.63, 392];
      melodySequence = [659.25, 783.99, 987.77, 1318.51, 1567.98, 1975.53];
    }

    let step = 0;
    const beatInterval = (60 / this.currentTempo / 2) * 1000;

    this.bgmInterval = setInterval(() => {
      if (!this.ctx || this.isMusicMuted || !this.isPlayingBgm) return;

      try {
        const now = this.ctx.currentTime;
        const bassFreq = bassSequence[step % bassSequence.length];
        const melodyFreq = melodySequence[step % melodySequence.length];

        // === BASS LAYER (always present) ===
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        const bassFilter = this.ctx.createBiquadFilter();
        bassOsc.type = 'sawtooth';
        bassOsc.frequency.setValueAtTime(bassFreq, now);
        bassFilter.type = 'lowpass';
        bassFilter.frequency.setValueAtTime(420 + this.dangerLevel * 380, now);

        bassGain.gain.setValueAtTime(0.09 * (0.7 + this.dangerLevel * 0.3), now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        bassOsc.connect(bassFilter);
        bassFilter.connect(bassGain);
        bassGain.connect(this.ctx.destination);
        bassOsc.start(now);
        bassOsc.stop(now + 0.28);

        // === MELODY LAYER (arpeggio) ===
        if (step % 2 === 0) {
          const melodyOsc = this.ctx.createOscillator();
          const melodyGain = this.ctx.createGain();
          melodyOsc.type = this.dangerLevel > 0.6 ? 'square' : 'triangle';
          melodyOsc.frequency.setValueAtTime(melodyFreq * (1 + this.dangerLevel * 0.3), now);

          melodyGain.gain.setValueAtTime(0.07 + this.dangerLevel * 0.08, now);
          melodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

          melodyOsc.connect(melodyGain);
          melodyGain.connect(this.ctx.destination);
          melodyOsc.start(now);
          melodyOsc.stop(now + 0.16);
        }

        // === DRUM / PERCUSSION LAYER ===
        const beat = step % 8;
        if (beat === 0 || beat === 4) {
          // Kick
          const kickOsc = this.ctx.createOscillator();
          const kickGain = this.ctx.createGain();
          kickOsc.type = 'sine';
          kickOsc.frequency.setValueAtTime(110 - this.dangerLevel * 30, now);
          kickOsc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
          kickGain.gain.setValueAtTime(0.25 + this.dangerLevel * 0.15, now);
          kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          kickOsc.connect(kickGain);
          kickGain.connect(this.ctx.destination);
          kickOsc.start(now);
          kickOsc.stop(now + 0.18);
        }

        if (beat === 2 || beat === 6) {
          // Snare / Noise
          const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.1, this.ctx.sampleRate);
          const noiseData = noiseBuffer.getChannelData(0);
          for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

          const noise = this.ctx.createBufferSource();
          noise.buffer = noiseBuffer;
          const noiseFilter = this.ctx.createBiquadFilter();
          noiseFilter.type = 'highpass';
          noiseFilter.frequency.setValueAtTime(800 + this.dangerLevel * 1200, now);
          const noiseGain = this.ctx.createGain();
          noiseGain.gain.setValueAtTime(0.13 * (0.8 + this.dangerLevel), now);
          noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

          noise.connect(noiseFilter);
          noiseFilter.connect(noiseGain);
          noiseGain.connect(this.ctx.destination);
          noise.start(now);
        }

        // === HIGH ARCADE SYNTH LAYER (more intense at high danger) ===
        if (this.dangerLevel > 0.4 && step % 3 === 0) {
          const highOsc = this.ctx.createOscillator();
          const highGain = this.ctx.createGain();
          highOsc.type = 'triangle';
          highOsc.frequency.setValueAtTime(melodyFreq * 2.5, now);

          highGain.gain.setValueAtTime(0.035 * this.dangerLevel, now);
          highGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

          highOsc.connect(highGain);
          highGain.connect(this.ctx.destination);
          highOsc.start(now);
          highOsc.stop(now + 0.12);
        }

        step++;
      } catch (e) {
        console.error('Audio error:', e);
      }
    }, beatInterval);
  }

  public stopBgm() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }

  public stopAll() {
    this.stopBgm();
    this.isPlayingBgm = false;
  }
}

export const audioEngine = new RetroAudioEngine();
