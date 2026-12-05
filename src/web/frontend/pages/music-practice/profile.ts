// 谱面档案：把时间轴算成「一份谱子该有的标准信息」。
//
// 这一层只做**算**，不做排版：页面按它给出的条目渲染，单元测试直接测它。
// 每个数字都从时间轴推导——换一份谱子，档案跟着变，页面上不写死任何常量。
//
// 两组信息：
//   basics —— 顶部一行小字的基础信息（调号 / 拍号 / 速度 / 谱号 / 小节 / 音数 / 声部 / 来源）
//   facts  —— 谱面档案，一条一项（调号构成 / 调式 / 时长 / 时值构成 / 音域 / 记号 …）
import type { Hand, PracticeTimeline, PracticeValue } from './model';

export type Fact = { label: string; value: string };

export type ScoreProfile = {
  basics: string[];
  facts: Fact[];
};

/** 时值的规范叫法（谱面术语，不用「全 / 二 / 四」这种缩写）。 */
const VALUE_NAME: Record<PracticeValue, string> = {
  whole: '全音符',
  half: '二分',
  quarter: '四分',
  eighth: '八分',
  sixteenth: '十六分',
};

/** 值的排列顺序：从长到短，跟读谱习惯一致。 */
const VALUE_ORDER: PracticeValue[] = ['whole', 'half', 'quarter', 'eighth', 'sixteenth'];

const CLEF_NAME = {
  treble: '高音谱表',
  bass: '低音谱表',
  grand: '大谱表',
} as const;

const HAND_NAME: Record<Hand, string> = { R: '右手', L: '左手' };

/** 力度记号（谱面上的 mf / f / p …）与踏板分开统计。 */
const DYNAMIC_RE = /^(ppp|pp|p|mp|mf|f|ff|fff|sf|sfz|fp|nf|n|rfz|rf)$/i;

function isPedal(mark: string): boolean {
  return /^ped/i.test(mark.trim());
}

function isDynamic(mark: string): boolean {
  return DYNAMIC_RE.test(mark.trim());
}

/** 秒 → m:ss（谱面时长用分秒读）。 */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** 调式与调号构成（升 / 降几个号）。 */
export function keyFacts(tl: PracticeTimeline): Fact[] {
  const sig = tl.key.keySig;
  const out: Fact[] = [];
  if (sig) out.push({ label: '调号', value: `${sig.count} 个${sig.type === 'flat' ? '降' : '升'}号` });
  else out.push({ label: '调号', value: '无升降' });
  out.push({ label: '调式', value: tl.key.minor ? '小调' : '大调' });
  return out;
}

/** 每只手的音数与音域（最低音 – 最高音）。音名直接取谱面算好的那个，
 *  这样降调里显示的是降号而不是等音的升号（Eb 大调的低音不能写成 D#）。 */
export function rangeFacts(tl: PracticeTimeline): Fact[] {
  const byHand = new Map<Hand, { midi: number; name: string }[]>();
  for (const e of tl.events) {
    for (const p of e.pitches) {
      const arr = byHand.get(p.hand);
      if (arr) arr.push({ midi: p.midi, name: p.name });
      else byHand.set(p.hand, [{ midi: p.midi, name: p.name }]);
    }
  }
  const out: Fact[] = [];
  for (const hand of ['R', 'L'] as const) {
    const list = byHand.get(hand);
    if (!list || !list.length) continue;
    const lo = list.reduce((a, b) => (b.midi < a.midi ? b : a));
    const hi = list.reduce((a, b) => (b.midi > a.midi ? b : a));
    out.push({
      label: `${HAND_NAME[hand]}音域`,
      value: lo.midi === hi.midi ? lo.name : `${lo.name} – ${hi.name}`,
    });
  }
  return out;
}

/** 时值构成：每种音符各多少个（附点单列）。 */
export function valueMixFacts(tl: PracticeTimeline): Fact[] {
  const counts = new Map<PracticeValue, number>();
  let dotted = 0;
  for (const e of tl.events) {
    for (const it of e.items) {
      if (it.rest) continue;
      counts.set(it.value, (counts.get(it.value) ?? 0) + 1);
      if (it.dotted) dotted += 1;
    }
  }
  const parts = VALUE_ORDER.filter((v) => counts.get(v)).map((v) => `${VALUE_NAME[v]} ${counts.get(v)}`);
  if (dotted) parts.push(`附点 ${dotted}`);
  return parts.length ? [{ label: '时值构成', value: parts.join(' · ') }] : [];
}

/** 谱面上的记号：力度、踏板、延音线、重音、临时记号、指法、歌词。 */
export function markFacts(tl: PracticeTimeline): Fact[] {
  const marks = tl.measures.flatMap((m) => m.marks ?? []);
  const dynamics = [...new Set(marks.filter(isDynamic))];
  const pedals = [...new Set(marks.filter(isPedal))];
  let ties = 0;
  let accents = 0;
  let accidentals = 0;
  let fingers = 0;
  let lyrics = 0;
  for (const e of tl.events) {
    for (const it of e.items) {
      if (it.tie) ties += 1;
      if (it.accent) accents += 1;
      if (it.lyric) lyrics += 1;
      for (const p of it.pitches) {
        if (p.accidental) accidentals += 1;
        if (p.finger) fingers += 1;
      }
    }
  }
  const out: Fact[] = [];
  if (dynamics.length) out.push({ label: '力度', value: dynamics.join(' · ') });
  if (pedals.length) out.push({ label: '踏板', value: pedals.join(' · ') });
  if (ties) out.push({ label: '延音线', value: `${ties} 条` });
  if (accents) out.push({ label: '重音', value: `${accents} 个` });
  if (accidentals) out.push({ label: '临时记号', value: `${accidentals} 个` });
  if (fingers) out.push({ label: '指法', value: `${fingers} 处` });
  if (lyrics) out.push({ label: '歌词', value: `${lyrics} 处` });
  return out;
}

/** 谱面档案：所有条目都是算出来的，没有一个是写死的。 */
export function describeScore(tl: PracticeTimeline): ScoreProfile {
  const notes = tl.events.flatMap((e) => e.pitches);
  const rests = tl.events.filter((e) => e.rest).length;
  const hands = new Set<Hand>(tl.events.flatMap((e) => e.items.map((i) => i.hand)));
  const handLabel =
    hands.size === 2 ? '双手谱' : hands.size === 1 ? `${HAND_NAME[[...hands][0]!]}单声部` : '无声部';

  const basics = [
    `1 = ${tl.key.raw}`,
    `${tl.timeSig[0]}/${tl.timeSig[1]}`,
    `♩ = ${tl.bpm}`,
    CLEF_NAME[tl.clef],
    `${tl.measures.length} 小节`,
    `${notes.length} 个音`,
    handLabel,
  ];
  if (tl.score.source) basics.push(tl.score.source);

  // facts 只放 basics 里没有的——拍号 / 速度 / 谱号 / 小节 / 音数 / 声部已经在最头部那行，
  // 这里不再重复；档案补的是「读谱时真正会问、而标签栏答不上来」的那部分。
  const facts: Fact[] = [
    ...keyFacts(tl),
    { label: '每小节', value: `${tl.beatsPerMeasure} 拍` },
    { label: '总时长', value: formatDuration((tl.totalBeats * 60) / tl.bpm) },
    { label: '节奏点', value: `${tl.events.length} 个` },
    ...(rests ? [{ label: '休止', value: `${rests} 处` }] : []),
    ...rangeFacts(tl),
    ...valueMixFacts(tl),
    ...markFacts(tl),
    { label: '乐句', value: `${tl.phrases.length} 句` },
  ];

  return { basics, facts };
}
