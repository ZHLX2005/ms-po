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

export type QTag = '音阶' | '和弦' | '音程' | '节奏' | '调性' | '音色' | '对比' | '验证' | '基础' | '五线谱';
export type QVisual = 'roll' | 'compare' | 'grid' | 'explain' | 'wave' | 'staff' | 'staffMap' | 'staffDrill';
export type Side = 'A' | 'B';

/** 谱号：高音（G clef）/ 低音（F clef）。 */
export type Clef = 'treble' | 'bass';
/** 音符时值：决定符干与符尾怎么画，不影响音高。 */
export type NoteValue = 'whole' | 'half' | 'quarter' | 'eighth';
/** 临时记号：只影响谱面写法，实际音高仍由 midi 决定。 */
export type Accidental = '♯' | '♭' | '♮';

export type StaffSpec = {
  /** treble / bass / grand：grand 表示大谱表两行并排画 */
  clef: Clef | 'grand';
  /** 把每条线、每个间都标成可点的按钮（快速点击映射） */
  guides?: boolean;
};

export type StaffDrillSpec = {
  clef: Clef | 'both';
  /** 出题音域（MIDI，含端点） */
  lowMidi: number;
  highMidi: number;
  /** 一排多少题；0 / 不填 = 无限 */
  rounds?: number;
  /** 只出白键（默认 true），关掉后会混入黑键 */
  naturalsOnly?: boolean;
};

export type DemoNote = {
  midi: number;
  /** R / 3 / 5 / ♭3 ... 钢琴键上会显示 */
  role?: string;
  tone?: 'root' | 'tone' | 'guide' | 'accent' | 'dim';
  label?: string;
  /** 谱面位置覆盖：等音（F♯ / G♭）需要指定写在哪条线 / 间上 */
  staffStep?: number;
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
  /** 谱面上这一步写成什么时值（默认四分音符） */
  staffValue?: NoteValue;
  /** 谱面上给这一步加什么临时记号（只改画法，不改音高） */
  accidental?: Accidental;
  /** 谱面里额外要显示的音（不发声，只作参照，比如调号里的 F♯） */
  ghosts?: number[];
  /** 大谱表里这一步画在哪一行；不写表示两行都画（中央 C 就是这种） */
  staffClef?: 'treble' | 'bass';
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
  /** 题面直接在五线谱上给出一个音，而不是只给文字 */
  staff?: { clef: Clef; midi: number };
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
  /** 谱面舞台用哪套谱号 */
  staff?: StaffSpec;
  /** 随机出题的谱面演练 */
  drill?: StaffDrillSpec;
  facts: string[];
};
