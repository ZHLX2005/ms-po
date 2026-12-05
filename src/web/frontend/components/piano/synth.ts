// 音频层：零依赖的 Web Audio 合成器。
// 一个音 = 若干正弦谐波按「音色」权重叠加，再套一条快速衰减包络——足够讲清
// 频率 / 谐波 / 音色 / 包络，也能当钢琴弹。
import { freqOf } from '../theory/theory';

export type Timbre = {
  id: string;
  name: string;
  desc: string;
  /** 谐波 1..8 的相对振幅 */
  partials: number[];
  attack: number;
  decay: number;
  release: number;
};

const P = (arr: number[]): number[] => [...arr, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 8);

export const TIMBRES: Timbre[] = [
  { id: 'piano', name: '钢琴（加法近似）', desc: '奇偶谐波都弱衰减，接近钢琴的宽频谱。', partials: P([1, 0.55, 0.38, 0.24, 0.16, 0.1, 0.07, 0.05]), attack: 0.006, decay: 0.24, release: 0.14 },
  { id: 'sine', name: '纯正弦', desc: '只有基频，音色最「干净」，用来听频率本身。', partials: P([1]), attack: 0.01, decay: 0.3, release: 0.16 },
  { id: 'triangle', name: '三角波', desc: '奇次谐波按 1/n² 衰减，柔和。', partials: P([1, 0, 1 / 9, 0, 1 / 25, 0, 1 / 49, 0]), attack: 0.008, decay: 0.26, release: 0.14 },
  { id: 'square', name: '方波', desc: '奇次谐波按 1/n 衰减，明亮、带簧片感。', partials: P([1, 0, 1 / 3, 0, 1 / 5, 0, 1 / 7, 0]), attack: 0.006, decay: 0.22, release: 0.12 },
  { id: 'saw', name: '锯齿波', desc: '所有谐波 1/n，频谱最密，弦乐/合成器底色。', partials: P([1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8]), attack: 0.006, decay: 0.2, release: 0.12 },
  { id: 'organ', name: '风琴', desc: '少量偶次谐波，管风琴的「空灵」。', partials: P([1, 0, 0.5, 0, 0.3, 0, 0, 0]), attack: 0.05, decay: 0.1, release: 0.25 },
  { id: 'bell', name: '钟 / 金属', desc: '高频谐波突出，非整数感的金属音。', partials: P([1, 0.2, 0.6, 0.15, 0.45, 0.1, 0.35, 0.08]), attack: 0.004, decay: 0.5, release: 0.3 },
];

export const DEFAULT_TIMBRE = TIMBRES[0]!;

type Voice = { gain: GainNode; oscs: OscillatorNode[]; startedAt: number };

export class SynthEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private voices = new Map<number, Voice>();
  private volume = 0.55;

  /** 必须在用户手势里调用一次（浏览器自动播放策略）。 */
  ensure(): AudioContext {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = this.volume;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.75;
    master.connect(analyser);
    analyser.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.analyser = analyser;
    return ctx;
  }

  resume(): void {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  getVolume(): number {
    return this.volume;
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  get waveformSize(): number {
    return this.analyser ? this.analyser.fftSize : 2048;
  }

  isReady(): boolean {
    return !!this.ctx;
  }

  play(midi: number, timbre: Timbre = DEFAULT_TIMBRE, velocity = 0.9): void {
    const ctx = this.ensure();
    this.resume();
    this.stop(midi, true);
    const now = ctx.currentTime;
    const base = freqOf(midi);
    const noteGain = ctx.createGain();
    const parts = timbre.partials.slice(0, 8);
    const total = parts.reduce((s, p) => s + Math.abs(p), 0) || 1;
    const peak = (velocity * 0.55) / Math.max(1, Math.sqrt(total));
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + timbre.attack);
    noteGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.18), now + timbre.attack + timbre.decay);
    noteGain.connect(this.master as GainNode);

    const oscs: OscillatorNode[] = [];
    parts.forEach((amp, i) => {
      if (!amp) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * (i + 1);
      const g = ctx.createGain();
      g.gain.value = amp;
      osc.connect(g);
      g.connect(noteGain);
      osc.start(now);
      osc.stop(now + 12);
      oscs.push(osc);
    });
    this.voices.set(midi, { gain: noteGain, oscs, startedAt: now });
  }

  /** 松开按键：短释放；已经自然衰减完的音再松也无害。 */
  stop(midi: number, immediate = false): void {
    const ctx = this.ctx;
    const v = this.voices.get(midi);
    if (!ctx || !v) return;
    const now = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), now);
    v.gain.gain.exponentialRampToValueAtTime(0.0001, now + (immediate ? 0.02 : 0.12));
    const at = now + 0.16;
    v.oscs.forEach((o) => {
      try {
        o.stop(at);
      } catch {
        /* 已停止 */
      }
    });
    this.voices.delete(midi);
  }

  stopAll(): void {
    [...this.voices.keys()].forEach((m) => this.stop(m));
  }

  /** 演示 / 节拍器用的短音：自动松手。 */
  blip(midi: number, timbre: Timbre = DEFAULT_TIMBRE, ms = 380, velocity = 0.9): void {
    this.play(midi, timbre, velocity);
    window.setTimeout(() => this.stop(midi), ms);
  }

  /** 节拍器「哒」：不占用钢琴音高，独立噪声式短音。 */
  tick(accent = false): void {
    const ctx = this.ensure();
    this.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = accent ? 1046 : 660;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.1, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.master as GainNode);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const synth = new SynthEngine();
