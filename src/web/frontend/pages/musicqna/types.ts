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

export type QTag =
  | '音阶'
  | '和弦'
  | '音程'
  | '节奏'
  | '调性'
  | '音色'
  | '对比'
  | '验证'
  | '基础'
  | '五线谱'
  | '场景';
export type QVisual =
  | 'roll'
  | 'compare'
  | 'grid'
  | 'explain'
  | 'wave'
  | 'staff'
  | 'staffMap'
  | 'staffDrill'
  | 'keySig'
  | 'scenario';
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

/**
 * 场景题的一个区块。kind 是**内置组件的枚举**，其余字段只是配置：
 * 以后加一个知识点 = 在数据里按顺序列块，组件不用改。
 */
export type ScenarioBlock =
  | { kind: 'prose'; kicker: string; title: string; md: string }
  | { kind: 'keySig'; kicker: string; title: string }
  | { kind: 'keyRecognition'; kicker: string; title: string }
  | { kind: 'clef'; kicker: string; title: string; terms?: { term: string; desc: string }[] }
  | { kind: 'staffRead'; kicker: string; title: string }
  | { kind: 'transpose'; kicker: string; title: string; mode?: 'melody' | 'cadence' }
  | { kind: 'fifths'; kicker: string; title: string }
  | { kind: 'semitones'; kicker: string; title: string }
  | { kind: 'scoreAnatomy'; kicker: string; title: string }
  | { kind: 'keyQuiz'; kicker: string; title: string; rounds?: number }
  | { kind: 'roll'; kicker: string; title: string; slug: string }
  | { kind: 'compare'; kicker: string; title: string; slug: string }
  | { kind: 'links'; kicker: string; title: string; items: { slug: string; note?: string }[] };

export type ScenarioSpec = {
  /** 场景页顶部的区块索引由 blocks 自动生成 */
  blocks: ScenarioBlock[];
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
  /** 组合式场景：内置块按顺序串成一页 */
  scenario?: ScenarioSpec;
  /** 这道单题被哪个场景吸收；列表页会把它收进「场景内单题」折叠区，深链仍然可用 */
  scenarioOf?: string;
  facts: string[];
};
