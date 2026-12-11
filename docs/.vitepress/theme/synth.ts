// 文档站的最小发声器：加法合成 + 指数衰减，够听出音高，不追求音色。
//
// 单独一份而不是复用应用里的合成器：文档站是独立构建的静态站，
// 不应该反过来依赖 src/web 的运行时（那会把整个 React 应用拖进来）。
let ctx: AudioContext | null = null;

const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** MIDI → 科学音高记号（60 → C4）。 */
export function noteName(midi: number): string {
  return SHARP[((midi % 12) + 12) % 12]! + (Math.floor(midi / 12) - 1);
}

export function playMidi(midi: number): void {
  if (typeof window === 'undefined') return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx ||= new AC();
  if (ctx.state === 'suspended') void ctx.resume();

  const freq = 440 * 2 ** ((midi - 69) / 12);
  const t0 = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
  gain.connect(ctx.destination);

  // 基频 + 两个泛音：三角波太闷、正弦太薄，这样接近电钢
  for (const [mul, amp] of [
    [1, 1],
    [2, 0.32],
    [3, 0.12],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = mul === 1 ? 'triangle' : 'sine';
    osc.frequency.value = freq * mul;
    const g = ctx.createGain();
    g.gain.value = amp;
    osc.connect(g).connect(gain);
    osc.start(t0);
    osc.stop(t0 + 1.15);
  }
}
