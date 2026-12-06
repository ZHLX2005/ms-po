// 练习偏好：进度 / 速度 / 循环 / 模式，按谱子 id 记在 localStorage。
// 「当前在哪一页」不存这里（那是路由的事），这里只存「这首练到哪了」。
export type LoopMode = 'off' | 'phrase' | 'ab';
export type FollowMode = 'listen' | 'follow';
/** 谱面显示模式：整谱（缩进一屏）/ 单行（放大当前行）。 */
export type StaffView = 'fit' | 'line';

export type PracticePrefs = {
  /** 绝对拍位置 */
  pos: number;
  /** 速度倍率 0.5–1.5 */
  rate: number;
  loop: LoopMode;
  /** 自定义循环区间（拍） */
  loopA: number;
  loopB: number;
  /** A/B 设到哪一步（只设一个点时不再伪造区间） */
  loopMark?: 'none' | 'a' | 'b' | 'both';
  mode: FollowMode;
  metronome: boolean;
  /** 谱面显示模式 */
  view: StaffView;
};

const KEY = 'ms-po.practice.v1';

export const DEFAULT_PREFS: PracticePrefs = {
  pos: 0,
  rate: 1,
  loop: 'off',
  loopA: 0,
  loopB: 0,
  loopMark: 'none',
  mode: 'listen',
  metronome: false,
  view: 'fit',
};

type Store = Record<string, Partial<PracticePrefs>>;

function readAll(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

export function loadPrefs(id: string, totalBeats: number): PracticePrefs {
  const raw = readAll()[id] ?? {};
  const p: PracticePrefs = { ...DEFAULT_PREFS, ...raw };
  p.pos = clamp(p.pos, 0, Math.max(0, totalBeats));
  p.rate = clamp(p.rate, 0.5, 1.5);
  p.loopA = clamp(p.loopA, 0, Math.max(0, totalBeats));
  p.loopB = clamp(p.loopB, 0, Math.max(0, totalBeats));
  if (p.view !== 'fit' && p.view !== 'line') p.view = 'fit';
  // 旧存档没有 loopMark：有跨度就当两点齐全，否则视为没设过
  if (!p.loopMark) p.loopMark = p.loopB - p.loopA > 1e-6 ? 'both' : 'none';
  if (p.loopB <= p.loopA && p.loopMark === 'both') p.loopMark = 'none';
  if (p.loop === 'ab' && p.loopMark !== 'both') p.loop = 'off';
  return p;
}

export function savePrefs(id: string, prefs: PracticePrefs): void {
  try {
    const all = readAll();
    all[id] = prefs;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* localStorage 不可用就算了：练习不该因为存不了进度而不能练 */
  }
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}
