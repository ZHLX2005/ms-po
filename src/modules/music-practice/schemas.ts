// music-practice 域契约：跟手练习的练习谱（读 / 写 / 删）。
// CLI 与 HTTP 共用同一份输入校验。
//
// 练习谱的 JSON 就是「AI 识别简谱截图之后落盘的结构化数据」——所以契约要同时满足
// 两边：AI 写起来不容易错（按小节、按简谱级数，不做音高算术），页面渲染起来够用
// （五线谱坐标由前端 model 从级数推出来，见 pages/music-practice/model.ts）。
import { z } from 'zod';

/** 一个音（或休止）：用简谱级数描述，不写 MIDI —— 截图里能直接读到的就是这些。 */
export const practiceNoteSchema = z.object({
  /** 简谱级数 1–7；0 = 休止符 */
  degree: z.number().int().min(0).max(7),
  /** 临时记号：-1 降 / 0 不写 / +1 升（相对调内音级） */
  accidental: z.number().int().min(-1).max(1).optional(),
  /** 八度：0 = 中音区（简谱不加点），+1 高八度，-1 低八度。
   *  下限放到 -5：真实钢琴谱的左手最低能到 A0（八度 -4），-3 装不下。 */
  octave: z.number().int().min(-5).max(3).optional(),
  /** 时值，以四分音符为 1 拍：4 全 / 2 二分 / 1 四分 / 0.5 八分 / 0.25 十六分 */
  len: z.number().positive().max(16),
  /** 指法 1–5 */
  finger: z.number().int().min(1).max(5).optional(),
  /** 声部：R 右手 / L 左手 */
  hand: z.enum(['R', 'L']).optional(),
  /** 延音线：连到下一个同音高（成熟谱子里大量出现） */
  tie: z.boolean().optional(),
  /** 重音记号 > */
  accent: z.boolean().optional(),
  /** 歌词或唱名标注 */
  lyric: z.string().max(40).optional(),
});

/** 一个事件：单音 / 休止，或同时发声的和弦（数组）。 */
export const practiceEventSchema = z.union([practiceNoteSchema, z.array(practiceNoteSchema).min(1).max(6)]);

/**
 * 一小节，三种写法：
 *   1. 事件数组                      —— 单声部（最常见，截图直接读）
 *   2. { notes, beats }              —— 需要声明弱起 / 不完整小节
 *   3. { R, L, beats?, marks? }      —— 双手谱：两个声部各自独立走时值（右手八分、左手二分…）
 * R / L 里的时值各自累加，页面按「同一拍上的音合成一个事件」对齐——这样才能画成熟谱子。
 */
export const practiceMeasureSchema = z.union([
  z.array(practiceEventSchema).min(1),
  z.object({
    notes: z.array(practiceEventSchema).min(1),
    /** 这一小节实际有多少拍（缺省按拍号算） */
    beats: z.number().positive().max(32).optional(),
    /** 这一小节下方的记号：力度 / 踏板等，如 ["mf"]、["f", "Ped."] */
    marks: z.array(z.string().min(1).max(12)).max(6).optional(),
  }),
  z.object({
    /** 右手声部 */
    R: z.array(practiceEventSchema).min(1),
    /** 左手声部 */
    L: z.array(practiceEventSchema).min(1),
    beats: z.number().positive().max(32).optional(),
    marks: z.array(z.string().min(1).max(12)).max(6).optional(),
  }),
]);

export const practicePhraseSchema = z.object({
  name: z.string().min(1).max(24),
  /** 小节序号区间 [from, to)，from 含、to 不含 */
  from: z.number().int().min(0),
  to: z.number().int().min(1),
});

export const practiceScoreSchema = z.object({
  /** 稳定 id（存进 store 的键）；缺省时由标题生成 */
  id: z.string().min(1).max(60).regex(/^[a-z0-9][a-z0-9_-]*$/i, 'id 只能含字母 / 数字 / - / _').optional(),
  title: z.string().min(1).max(60),
  subtitle: z.string().max(120).optional(),
  /** 来源说明（如「简谱截图整理」） */
  source: z.string().max(120).optional(),
  /** 调：主音字母 + 可选升降 + 可选 m（自然小调），如 C / G / F / Bb / Am */
  key: z.string().min(1).max(4),
  /** 拍号 [上, 下]，缺省 4/4 */
  timeSig: z.tuple([z.number().int().min(1).max(12), z.number().int().min(1).max(16)]).optional(),
  /** 速度：四分音符 BPM，缺省 90 */
  bpm: z.number().int().min(20).max(240).optional(),
  /** 谱号，缺省 treble */
  clef: z.enum(['treble', 'bass', 'grand']).optional(),
  /** 逐小节事件 */
  measures: z.array(practiceMeasureSchema).min(1).max(400),
  /** 分句；缺省每 2 小节一句 */
  phrases: z.array(practicePhraseSchema).max(200).optional(),
  /** 备注（给练习者看的一句话） */
  note: z.string().max(400).optional(),
  /** 原始 MusicXML（导入时保留）：导出时原样吐回，保真度最高 */
  musicxml: z.string().max(4_000_000).optional(),
});

export type PracticeNote = z.output<typeof practiceNoteSchema>;
export type PracticeEvent = z.output<typeof practiceEventSchema>;
export type PracticeMeasure = z.output<typeof practiceMeasureSchema>;
export type PracticeScore = z.output<typeof practiceScoreSchema>;

export const musicPracticeScoreListInput = z.object({});

export const musicPracticeScoreSaveInput = z.object({
  /** 从 JSON 文件读（agent 落盘的主路径，避免命令行里塞大段 JSON） */
  file: z.string().min(1).optional(),
  /** 直接给 JSON（HTTP body / 小段数据） */
  score: z.unknown().optional(),
});

export const musicPracticeScoreDeleteInput = z.object({
  id: z.string().min(1, 'id 不能为空'),
});

export const musicPracticeScoreImportXmlInput = z.object({
  /** MusicXML 文本（HTTP body 直接传这个） */
  xml: z.string().min(1).optional(),
  /** 从文件读（CLI 主路径，避免命令行里塞大段 XML） */
  file: z.string().min(1).optional(),
  /** 落盘用的稳定 id；缺省由标题生成 */
  id: z.string().min(1).max(60).optional(),
  /** 覆盖标题 */
  title: z.string().min(1).max(60).optional(),
  /** 来源说明 */
  source: z.string().max(120).optional(),
});

export const musicPracticeScoreExportXmlInput = z.object({
  id: z.string().min(1, 'id 不能为空'),
});
