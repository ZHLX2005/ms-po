// 记谱类型（共享）：谱号 / 时值 / 临时记号 / 调号，以及谱面与演练规格。
// 知识问答的谱面舞台与跟手练习的练习谱渲染共用这一份——两边的「五线谱怎么写」必须同源。
export type Clef = 'treble' | 'bass';

/** 音符时值：决定符干与符尾怎么画，不影响音高。 */
export type NoteValue = 'whole' | 'half' | 'quarter' | 'eighth';

/** 临时记号：只影响谱面写法，实际音高仍由 midi 决定。 */
export type Accidental = '♯' | '♭' | '♮';

/** 调号：谱号后面那串固定的升号 / 降号。 */
export type KeySignature = {
  type: 'sharp' | 'flat';
  /** 1–7 个 */
  count: number;
};

export type StaffSpec = {
  /** treble / bass / grand：grand 表示大谱表两行并排画 */
  clef: Clef | 'grand';
  /** 调号：画在谱号之后，并让同名音不再重复写临时记号 */
  keySig?: KeySignature;
  /** 拍号：上数 / 下数，画在谱号（和调号）之后 */
  timeSig?: [number, number];
  /** 小节线：在这些「槽位」的右边画一条竖线（4 个四分音符的一小节就填 4） */
  barlines?: number[];
  /** 把每条线、每个间都标成可点的按钮（快速点击映射） */
  guides?: boolean;
  /** 覆盖谱面下方的默认说明（大谱表 / 点谱试听） */
  legend?: string;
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
