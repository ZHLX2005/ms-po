// 练习谱的存储形状与校验辅助（Node 侧）。
// 三条 action（list / save / delete）共用这里，读写都只认 store 里的 `musicScores` 数组：
//   - 读：默认值 + store 覆盖层（同 id 以 store 为准），坏条目直接跳过而不是让整页崩；
//   - 写：先 zod 校验（契约在 schemas.ts），再算一遍「时值是否对得上拍号」这类
//     只能靠语义判断的问题，作为 warnings 返回——AI 落盘的数据宁可提示也不要拒收。
import { newId, type StoreState } from '../../core/store.js';
import { PRACTICE_SCORE_DEFAULTS } from './scores-default.js';
import { practiceScoreSchema, type PracticeEvent, type PracticeScore } from './schemas.js';

export const MUSIC_SCORES_KEY = 'musicScores';
/**
 * 被删掉的谱 id。内置示例也走这条路：删掉就不再出现，
 * 直到有人用同一个 id 重新落盘（save 会把它从这张表里拿掉）。
 */
export const MUSIC_SCORES_REMOVED_KEY = 'musicScoresRemoved';

/** store 里用户 / agent 落盘的练习谱（坏条目跳过）。 */
export function storedScores(state: StoreState): PracticeScore[] {
  const raw = state[MUSIC_SCORES_KEY];
  if (!Array.isArray(raw)) return [];
  const out: PracticeScore[] = [];
  for (const item of raw) {
    const parsed = practiceScoreSchema.safeParse(item);
    if (parsed.success && parsed.data.id) out.push(parsed.data);
  }
  return out;
}

/** 被删掉的谱 id（内置示例删掉后就不再回来）。 */
export function removedScoreIds(state: StoreState): string[] {
  const raw = state[MUSIC_SCORES_REMOVED_KEY];
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === 'string');
}

/** 默认值打底、store 覆盖同 id、store 独有的追加在后面；被删过的不再出现。 */
export function mergedScores(state: StoreState): PracticeScore[] {
  const removed = new Set(removedScoreIds(state));
  const stored = storedScores(state).filter((s) => !removed.has(s.id!));
  const byId = new Map(stored.map((s) => [s.id!, s]));
  const out: PracticeScore[] = PRACTICE_SCORE_DEFAULTS.map((d) => byId.get(d.id!) ?? d).filter((d) => !removed.has(d.id!));
  const known = new Set(PRACTICE_SCORE_DEFAULTS.map((d) => d.id!));
  for (const s of stored) if (!known.has(s.id!)) out.push(s);
  return out;
}

/**
 * 把 0 时值的音修好，返回修了几个。
 * 识谱偶尔把附点 / 和弦里的音读成 `len: 0`，这种谱 zod 过不了、`storedScores` 会当坏条目跳过，
 * 于是「已落盘」但 list 里看不见。落盘前补成同组最大时值，比事后捞数据省事。
 */
export function repairZeroLengths(score: PracticeScore): number {
  let fixed = 0;
  const fixEvent = (e: PracticeEvent): PracticeEvent => {
    if (Array.isArray(e)) {
      const max = Math.max(...e.map((n) => n.len), 0.25);
      if (e.every((n) => n.len > 0)) return e;
      fixed += 1;
      return e.map((n) => (n.len > 0 ? n : { ...n, len: max }));
    }
    if (e.len > 0) return e;
    fixed += 1;
    return { ...e, len: 1 };
  };
  score.measures = score.measures.map((m) => {
    if (Array.isArray(m)) return m.map(fixEvent);
    if ('notes' in m) return { ...m, notes: m.notes.map(fixEvent) };
    return { ...m, R: m.R.map(fixEvent), L: m.L.map(fixEvent) };
  });
  return fixed;
}

/** 一小节应该有多少拍（以四分音符为 1 拍）：6/8 → 3 拍。 */
export function beatsPerMeasure(score: PracticeScore): number {
  const [num, den] = score.timeSig ?? [4, 4];
  return num * (4 / den);
}

/** 事件时值：和弦取第一个音的时值。 */
export function eventLen(event: PracticeEvent): number {
  return Array.isArray(event) ? event[0]!.len : event.len;
}

/** 事件里的音符列表（单音 → 自身；和弦 → 全部）。 */
export function eventNotes(event: PracticeEvent) {
  return Array.isArray(event) ? event : [event];
}

export function measureEvents(measure: PracticeScore['measures'][number]): PracticeEvent[] {
  return measureVoices(measure).flat();
}

/**
 * 一小节里的声部：单声部 → [notes]；双手谱 → [R, L]。
 * 双手谱的两个声部各自累加时值，语义体检也要分开算。
 */
export function measureVoices(measure: PracticeScore['measures'][number]): PracticeEvent[][] {
  if (Array.isArray(measure)) return [measure];
  if ('notes' in measure) return [measure.notes];
  return [measure.R, measure.L];
}

/** 双手谱的声部名（单声部返回空数组，调用方就不用加「右手 / 左手」字样）。 */
function voiceNames(measure: PracticeScore['measures'][number]): string[] {
  if (Array.isArray(measure) || 'notes' in measure) return [];
  return ['右手', '左手'];
}

export function measureBeats(measure: PracticeScore['measures'][number]): number | undefined {
  return Array.isArray(measure) ? undefined : measure.beats;
}

/** 语义层体检：返回人读的问题清单（空数组 = 干净）。 */
export function scoreWarnings(score: PracticeScore): string[] {
  const warnings: string[] = [];
  const expected = beatsPerMeasure(score);
  score.measures.forEach((measure, i) => {
    const declared = measureBeats(measure) ?? expected;
    const names = voiceNames(measure);
    measureVoices(measure).forEach((events, v) => {
      const who = `第 ${i + 1} 小节${names[v] ? names[v] : ''}`;
      const total = events.reduce((sum, e) => sum + eventLen(e), 0);
      if (Math.abs(total - declared) > 1e-6) {
        warnings.push(`${who}时值合计 ${round(total)} 拍，应为 ${round(declared)} 拍`);
      }
      events.forEach((e, j) => {
        if (!Array.isArray(e)) return;
        const lens = new Set(e.map((x) => x.len));
        if (lens.size > 1) warnings.push(`${who}第 ${j + 1} 个和弦里各音时值不一致`);
      });
    });
  });
  (score.phrases ?? []).forEach((p, i) => {
    if (p.to > score.measures.length || p.from >= p.to) {
      warnings.push(`分句「${p.name}」的小节区间 [${p.from}, ${p.to}) 超出范围（共 ${score.measures.length} 小节）`);
    }
    if (i > 0 && p.from < score.phrases![i - 1]!.to) warnings.push(`分句「${p.name}」与上一句区间重叠`);
  });
  return warnings;
}

function round(n: number): string {
  return String(Math.round(n * 1000) / 1000);
}

/** 标题 → 稳定 id；纯中文标题落不出 slug 时用生成 id。 */
export function scoreIdOf(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || newId('score');
}

/** 练习谱里一共多少个发声音符（面板列表与 CLI 回显用）。 */
export function noteCount(score: PracticeScore): number {
  return score.measures.reduce(
    (sum, m) => sum + measureEvents(m).reduce((s, e) => s + eventNotes(e).filter((x) => x.degree > 0).length, 0),
    0,
  );
}
