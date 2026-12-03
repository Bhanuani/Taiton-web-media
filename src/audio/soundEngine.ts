/**
 * Procedural Web Audio architectural soundscape engine.
 * Strictly user-initiated (never autoplayed). Synthesizes a subtle
 * dark ambient drone, filtered air texture, and crystalline metallic
 * harmonic cues on scene checkpoints and hover interactions.
 */
class ArchitecturalSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private isPlaying = false;
  private lastSceneIndex = -1;

  public toggle(): boolean {
    if (this.isPlaying) {
      this.mute();
      return false;
    }
    this.unmute();
    return true;
  }

  public getEnabled(): boolean {
    return this.isPlaying;
  }

  private ensureContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 210;
    this.filterNode.Q.value = 1.4;
    this.filterNode.connect(this.masterGain);

    // Subtle fifth interval architectural sub-drone (A1 + E2)
    this.droneOscA = this.ctx.createOscillator();
    this.droneOscA.type = 'sine';
    this.droneOscA.frequency.value = 55;

    this.droneOscB = this.ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.value = 82.41;

    const droneGainA = this.ctx.createGain();
    droneGainA.gain.value = 0.22;
    const droneGainB = this.ctx.createGain();
    droneGainB.gain.value = 0.07;

    this.droneOscA.connect(droneGainA);
    droneGainA.connect(this.filterNode);
    this.droneOscB.connect(droneGainB);
    droneGainB.connect(this.filterNode);

    this.droneOscA.start();
    this.droneOscB.start();
  }

  public unmute(): void {
    this.ensureContext();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.16, now + 0.9);
    this.isPlaying = true;
    this.playHarmonicPing(440, 0.08, 1.4);
  }

  public mute(): void {
    if (!this.ctx || !this.masterGain) {
      this.isPlaying = false;
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    this.isPlaying = false;
  }

  public updateScrollMood(progress: number, sceneIndex: number): void {
    if (!this.isPlaying || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const targetFreq = 160 + Math.sin(progress * Math.PI) * 180;
    this.filterNode.frequency.setTargetAtTime(targetFreq, now, 0.25);

    if (sceneIndex !== this.lastSceneIndex) {
      this.lastSceneIndex = sceneIndex;
      const scale = [220, 277.18, 329.63, 440, 554.37, 659.25, 880];
      const freq = scale[(sceneIndex - 1) % scale.length];
      this.playHarmonicPing(freq, 0.055, 1.8);
    }
  }

  public playHoverCue(): void {
    if (!this.isPlaying) return;
    this.playHarmonicPing(659.25, 0.035, 0.45);
  }

  public playSelectCue(): void {
    if (!this.isPlaying) return;
    this.playHarmonicPing(554.37, 0.06, 0.85);
  }

  private playHarmonicPing(freq: number, peakGain: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  public dispose(): void {
    if (this.droneOscA) {
      try {
        this.droneOscA.stop();
      } catch {
        // ignore if already stopped
      }
      this.droneOscA.disconnect();
    }
    if (this.droneOscB) {
      try {
        this.droneOscB.stop();
      } catch {
        // ignore if already stopped
      }
      this.droneOscB.disconnect();
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.isPlaying = false;
  }
}

export const soundEngine = new ArchitecturalSoundEngine();
