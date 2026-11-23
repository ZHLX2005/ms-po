// 工作台共享类型：钢琴舞台 API、问题演示步骤、键盘配置。
// 页面层只通过这里的 StageApi 操作钢琴，问题数据不直接碰 DOM 或音频。
import type { MarkMap } from './components/Piano';
import type { Timbre } from './audio/synth';

export type NoteOptions = { ms?: number; velocity?: number; timbre?: Timbre };

export type StageApi = {
  setMarks: (marks: MarkMap) => void;
  setKeyHandler: (fn: ((midi: number) => void) | null) => void;
  playNote: (midi: number, opts?: NoteOptions) => void;
  tick: (accent?: boolean) => void;
  pressed: Set<number>;
  lastNote: number | null;
};

export type KeyboardConfig = {
  /** 12 个半音映射的起始 MIDI，默认 C4 = 60 */
  baseMidi: number;
  /** 12 个物理键，从 base 的半音 0 到 11 */
  keys: string[];
  /** base 下方邻键（默认 B3） */
  neighborLow: string;
  /** base 上方邻键（默认 C♯4） */
  neighborHigh: string;
  /** Shift + 任意映射键 → 上方半音（黑键优先，无黑键则白键） */
  shiftUp: boolean;
};

export type QTag = '音阶' | '和弦' | '音程' | '节奏' | '调性' | '音色' | '对比' | '验证' | '基础';
export type QVisual = 'roll' | 'compare' | 'grid' | 'explain' | 'wave' | 'staff';
export type Side = 'A' | 'B';

export type DemoNote = {
  midi: number;
  /** R / 3 / 5 / ♭3 ... 钢琴键上会显示 */
  role?: string;
  tone?: 'root' | 'tone' | 'guide' | 'accent' | 'dim';
  label?: string;
};

export type DemoStep = {
  label: string;
  detail?: string;
  notes: DemoNote[];
  /** 这一步持续多少毫秒（默认 650） */
  duration?: number;
  /** 对比题里的 A / B 侧 */
  side?: Side;
  /** 节奏题的格子序号 */
  beat?: number;
  /** 这一步用哪个音色覆盖全局音色 */
  timbreId?: string;
};

export type CompareSide = {
  title: string;
  subtitle?: string;
  notes: DemoNote[];
  lines: string[];
};

export type GridSpec = {
  cells: number;
  hits: number[];
  caption?: string;
};

export type QuizSpec = {
  /** 点琴键，pc 对了就算答对 */
  expectedPc: number;
  success: string;
  fail: string;
};

export type QuestionSpec = {
  slug: string;
  prompt: string;
  hint?: string;
  tags: QTag[];
  visual: QVisual;
  intro: string;
  steps: DemoStep[];
  compare?: [CompareSide, CompareSide];
  grid?: GridSpec;
  quiz?: QuizSpec;
  facts: string[];
};
