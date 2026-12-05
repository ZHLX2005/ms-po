// 钢琴舞台的共享契约：模块（页面）只通过 StageApi 操作钢琴，练习数据不直接碰 DOM 或音频。
import type { MarkMap } from './index';
import type { Timbre } from './synth';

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
