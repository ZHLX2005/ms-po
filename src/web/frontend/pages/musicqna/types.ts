// 知识问答页的类型门面。
//
// 记谱（谱号 / 时值 / 调号 / 谱面规格）与钢琴舞台（StageApi / 键盘配置）是两个模块共用的，
// 真相在 components/theory 与 components/piano；这里只做再导出，题目自己的类型在本文件定义。
import type {
  Accidental,
  Clef,
  NoteValue,
  StaffDrillSpec,
  StaffSpec,
} from '../../components/theory/types';

export type { NoteOptions, StageApi, KeyboardConfig } from '../../components/piano/types';
export type {
  Clef,
  NoteValue,
  Accidental,
  KeySignature,
  StaffSpec,
  StaffDrillSpec,
} from '../../components/theory/types';

export type QTag = '音阶' | '和弦' | '音程' | '节奏' | '调性' | '音色' | '对比' | '验证' | '基础' | '五线谱';
export type QVisual = 'roll' | 'compare' | 'grid' | 'explain' | 'wave' | 'staff' | 'staffMap' | 'staffDrill' | 'keySig';
export type Side = 'A' | 'B';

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
  /** 附点：时值增加一半，画在符头右边 */
  dotted?: boolean;
  /** 这一步是休止符（不发声），值决定画哪种休止 */
  rest?: NoteValue;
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
