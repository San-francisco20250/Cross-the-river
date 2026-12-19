// Pure Web Audio API procedural sound engine for wooden bridge creaks,
// footsteps, river flow, suspense chimes, bridge collapse, and celebration.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;
  private masterGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private riverSource: AudioBufferSourceNode | null = null;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private suspenseInterval: number | null = null;
  private initialized: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('save10lives_sound');
      if (saved === 'off') {
        this.enabled = false;
      }
    } catch {
      // ignore storage errors
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      localStorage.setItem('save10lives_sound', next ? 'on' : 'off');
    } catch {
      // ignore
    }
    if (!next) {
      this.stopVoice();
    }
    if (!this.ctx || !this.masterGain) {
      if (next) this.unlock();
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.linearRampToValueAtTime(next ? 0.85 : 0.0001, now + 0.12);
    if (next && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.85 : 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.initialized) {
      this.initialized = true;
      this.startAmbientRiver();
      this.startGentleSuspenseLoop();
    }
  }

  public stopVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.activeVoiceSource = null;
    }
    if (this.ctx && this.riverGain) {
      const now = this.ctx.currentTime;
      this.riverGain.gain.cancelScheduledValues(now);
      this.riverGain.gain.linearRampToValueAtTime(0.11, now + 0.2);
    }
  }

  public async playVoiceWavBase64(base64Wav: string, onEnded?: () => void): Promise<void> {
    this.unlock();
    if (!this.ctx || !this.masterGain) {
      throw new Error('AudioContext is not available in this browser.');
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.stopVoice();

    // Decode base64 WAV to ArrayBuffer
    const binary = atob(base64Wav);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const audioBuffer = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
    const source = this.ctx.createBufferSource();
    source.buffer = audioBuffer;

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.value = 1.25;

    source.connect(voiceGain);
    // Connect directly to destination so voice stays audible when user explicitly taps "Hear Wishes",
    // or respect masterGain if triggered automatically.
    voiceGain.connect(this.ctx.destination);

    // Duck river sound while characters speak so wishes are crystal clear
    if (this.riverGain) {
      const now = this.ctx.currentTime;
      this.riverGain.gain.cancelScheduledValues(now);
      this.riverGain.gain.linearRampToValueAtTime(0.025, now + 0.15);
    }

    this.activeVoiceSource = source;
    source.onended = () => {
      if (this.activeVoiceSource === source) {
        this.activeVoiceSource = null;
        if (this.ctx && this.riverGain) {
          const now = this.ctx.currentTime;
          this.riverGain.gain.cancelScheduledValues(now);
          this.riverGain.gain.linearRampToValueAtTime(0.11, now + 0.3);
        }
      }
      onEnded?.();
    };

    source.start(0);
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft brown/pinkish noise for natural water/wood feel
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    return buffer;
  }

  private startAmbientRiver(): void {
    if (!this.ctx || !this.masterGain || this.riverSource) return;
    const buffer = this.createNoiseBuffer(3.5);
    if (!buffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 460;
    filter.Q.value = 0.55;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.11;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.riverSource = src;
    this.riverGain = gain;
  }

  private startGentleSuspenseLoop(): void {
    if (this.suspenseInterval !== null) return;
    const notes = [220, 261.63, 246.94, 196.0, 220, 293.66, 261.63, 196.0];
    let step = 0;
    this.suspenseInterval = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
        return;
      }
      const freq = notes[step % notes.length];
      step++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.55);
    }, 1850);
  }

  public playSelect(selected: boolean): void {
    this.unlock();
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    if (selected) {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.07);
    } else {
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.07);
    }
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playReset(): void {
    this.unlock();
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [360, 280].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.08, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.08);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.09);
    });
  }

  public playFootstep(intensity = 0.5): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 115 + Math.random() * 35;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.065);

    gain.gain.setValueAtTime(0.06 + intensity * 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Load ratio: 0.3 = mild creak, 0.9 = strained creak, >1.0 = dangerous groan
  public playCreak(loadRatio: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const duration = 0.28 + Math.min(0.45, loadRatio * 0.25);

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    const startFreq = loadRatio > 0.85 ? 92 + Math.random() * 40 : 140 + Math.random() * 30;
    const endFreq = startFreq * (0.72 + Math.random() * 0.2);

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.linearRampToValueAtTime(startFreq * 1.12, now + duration * 0.4);
    osc.frequency.linearRampToValueAtTime(endFreq, now + duration);

    filter.type = 'bandpass';
    filter.frequency.value = 340 + loadRatio * 260;
    filter.Q.value = 4.5;

    const vol = Math.min(0.22, 0.045 + loadRatio * 0.13);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playRopeStrain(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(245, now + 0.35);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBridgeCrackAndSplash(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 1. Sharp timber snap
    const snapBuf = this.createNoiseBuffer(0.35);
    if (snapBuf) {
      const snapSrc = this.ctx.createBufferSource();
      snapSrc.buffer = snapBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 650;
      const snapGain = this.ctx.createGain();
      snapGain.gain.setValueAtTime(0.45, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      snapSrc.connect(hp);
      hp.connect(snapGain);
      snapGain.connect(this.masterGain);
      snapSrc.start(now);
    }

    // 2. Low timber break thud
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sawtooth';
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.32);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.36);

    // 3. Water splash delayed by ~550ms as characters hit the river
    const splashDelay = 0.52;
    const splashBuf = this.createNoiseBuffer(1.2);
    if (splashBuf) {
      const splashSrc = this.ctx.createBufferSource();
      splashSrc.buffer = splashBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now + splashDelay);
      bp.frequency.exponentialRampToValueAtTime(320, now + splashDelay + 0.9);
      bp.Q.value = 0.7;

      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now + splashDelay);
      sGain.gain.linearRampToValueAtTime(0.38, now + splashDelay + 0.06);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + splashDelay + 1.05);

      splashSrc.connect(bp);
      bp.connect(sGain);
      sGain.connect(this.masterGain);
      splashSrc.start(now + splashDelay);
    }
  }

  public playSafeCrossing(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const chord = [392.0, 493.88, 587.33, 783.99]; // G major warm chime
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  public playVictoryFanfare(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const melody = [392.0, 493.88, 587.33, 659.25, 783.99, 987.77];
    melody.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }
}

export const soundEngine = new SoundEngine();
