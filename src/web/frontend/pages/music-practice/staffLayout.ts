// 练习谱五线谱的排版与分组（纯函数，可单测）：系统分行、小节盒、事件 x、连梁分组与梁线几何。
// 渲染在 components/PracticeStaff.tsx + staffParts.tsx；这里只算数。
import type { Clef } from '../../components/theory/types';
import { measureIndexAt, type PracticeEventView, type PracticeItem, type PracticeTimeline } from './model';

export const W = 1000;
export const HEAD_W = 112;
export const RIGHT_PAD = 16;
export const INSET = 18;
export const MIN_GAP = 16;
export const LINE_GAP = 12;
export const HALF = LINE_GAP / 2;
export const STAFF_TOP = 44;
export const STAFF_STEP = 92;
export const PER_SYSTEM = 4;
/** 一小节至少这么宽（SVG 单位 ≈ CSS px），再窄就换行——宽屏一行能排更多小节，谱面就不用那么高。 */
export const MIN_MEASURE_W = 168;
export const MAX_PER_SYSTEM = 8;
const STEM = 30;
const MIN_STEM = 30;
const SECOND_BEAM = 7;
const STEM_OFF = 6.6;

export type Box = { index: number; x: number; w: number; start: number; beats: number };
export type Slot = { e: PracticeEventView; x: number };
export type SystemBox = { index: number; top: number; boxes: Box[]; slots: Slot[] };
export type Layout = {
  systems: SystemBox[];
  height: number;
  staves: number;
  sysH: number;
  /** 谱面总宽（SVG 单位）。1 单位 ≈ 1 CSS px，所以宽屏不会把音符放大、只会多排几小节。 */
  width: number;
  /** 每行几个小节：窄屏 4，宽屏最多 8。 */
  perSystem: number;
  /** 谱表左端 x（大谱表要给连谱号让位） */
  left: number;
  /** 行首（谱号 + 调号 + 拍号）占的宽度，调号越多越宽 */
  headW: number;
  /** 拍号 x */
  tsX: number;
};

/** 行首宽度：谱号 + 调号（每个升降号 11px）+ 拍号；大谱表再给连谱号让 14px。 */
export function headWidth(tl: PracticeTimeline, staves: number): number {
  const n = tl.key.keySig?.count ?? 0;
  return HEAD_W + (staves === 2 ? 14 : 0) + Math.max(0, n - 4) * 11;
}

/** 一小节里最密的发声点数：十六分密集的谱子，一小节要更宽，否则符头会挤成一团。 */
export function onsetsPerMeasure(tl: PracticeTimeline): number {
  let densest = 0;
  for (const m of tl.measures) {
    const beats = new Set(m.events.filter((e) => !e.rest).map((e) => Math.round(e.beat * 8)));
    densest = Math.max(densest, beats.size);
  }
  return densest;
}

/** 这个宽度下一行能排几个小节：先按最密小节的发声点数定最小节宽，再取整到 2–8。 */
export function perSystemFor(tl: PracticeTimeline, width: number): number {
  const staves = tl.clef === 'grand' ? 2 : 1;
  const minW = Math.max(MIN_MEASURE_W, onsetsPerMeasure(tl) * MIN_GAP + 28);
  const fit = Math.floor((width - headWidth(tl, staves) - RIGHT_PAD) / minW);
  let p = Math.min(MAX_PER_SYSTEM, Math.max(2, fit));
  const n = tl.measures.length;
  while (p > 2 && n % p === 1) p--;
  return p;
}

/** 整首谱子分行：每行按宽度排 4–8 小节，行内按拍定位；十六分挤在一起时往右让。 */
export function buildLayout(tl: PracticeTimeline, opts?: { width?: number; perSystem?: number }): Layout {
  // 窄屏不再硬挤：谱面按至少 760 单位排版，容器更窄就整体缩小（同 PDF），
  // 否则十六分密集的谱子会把音符挤出小节线外。
  const width = Math.max(760, opts?.width && opts.width > 320 ? opts.width : W);
  const staves = tl.clef === 'grand' ? 2 : 1;
  const sysH = STAFF_TOP + (staves - 1) * STAFF_STEP + 4 * LINE_GAP + 52;
  const left = staves === 2 ? 20 : 6;
  const headW = headWidth(tl, staves);
  const perSystem = opts?.perSystem ?? (opts?.width ? perSystemFor(tl, width) : PER_SYSTEM);
  const systems: SystemBox[] = [];
  for (let s = 0; s * perSystem < tl.measures.length; s++) {
    const group = tl.measures.slice(s * perSystem, (s + 1) * perSystem);
    const w = (width - headW - RIGHT_PAD) / group.length;
    const top = s * sysH + 4;
    const boxes: Box[] = group.map((m, i) => ({ index: m.index, x: headW + i * w, w, start: m.start, beats: m.beats }));
    const slots: Slot[] = [];
    for (const b of boxes) {
      const inner = b.w - INSET * 2;
      let prev = -Infinity;
      for (const e of tl.measures[b.index]!.events) {
        let x = b.x + INSET + (e.beatInMeasure / b.beats) * inner;
        if (x - prev < MIN_GAP) x = prev + MIN_GAP;
        prev = x;
        slots.push({ e, x });
      }
    }
    systems.push({ index: s, top, boxes, slots });
  }
  return { systems, height: systems.length * sysH + 12, staves, sysH, width, perSystem, left, headW, tsX: headW - 24 };
}

export function topLineY(sysTop: number, staff: number): number {
  return sysTop + STAFF_TOP + staff * STAFF_STEP;
}

/** 某个谱号在某一行里的底线 y。 */
export function bottomLineY(sysTop: number, staff: number): number {
  return topLineY(sysTop, staff) + 4 * LINE_GAP;
}

export function yOfStep(sysTop: number, staff: number, step: number): number {
  return bottomLineY(sysTop, staff) - step * HALF;
}

export function cursorX(layout: Layout, tl: PracticeTimeline, pos: number): { sys: SystemBox; x: number } | null {
  const mi = measureIndexAt(tl, pos);
  for (const sys of layout.systems) {
    const box = sys.boxes.find((b) => b.index === mi);
    if (!box) continue;
    const t = Math.min(1, Math.max(0, (pos - box.start) / box.beats));
    return { sys, x: box.x + INSET + t * (box.w - INSET * 2) };
  }
  return null;
}

/** 谱面上点到的位置（SVG 坐标）：属于第几行 / 第几小节 / 第几拍。 */
export type StaffHit = { system: number; measure: number; beat: number };

/**
 * 谱面任意位置命中：点击谱子上任何一处（音符、空隙、行尾空白）都能换算成拍位置。
 *
 * 横向按小节盒换算，**不吸附到符头**——用户要的是「点哪跳哪」，
 * 吸附到最近的音反而会让点在两个音之间时跳到意料之外的位置。
 * 纵向先找点中的那一行；点在整首谱的上下留白里就取最近的一行，
 * 这样在行间距 / 行末空白处点一下也不会没反应。
 */
export function hitTestStaff(layout: Layout, x: number, y: number): StaffHit | null {
  const { systems } = layout;
  if (!systems.length) return null;
  let sys = systems.find((s) => y >= s.top && y < s.top + layout.sysH);
  if (!sys) sys = y < systems[0]!.top ? systems[0]! : systems[systems.length - 1]!;
  return hitTestSystem(sys, x);
}

/** 单行模式只画了一行：不必再按 y 找行，直接把 x 换算到这一行里的拍位置。 */
export function hitTestSystem(sys: SystemBox, x: number): StaffHit {
  const boxes = sys.boxes;
  if (!boxes.length) return { system: sys.index, measure: 0, beat: 0 };

  const first = boxes[0]!;
  const last = boxes[boxes.length - 1]!;
  // 行首（谱号 / 调号区）与行尾空白：算作第一小节开头 / 最后一小节结尾
  if (x <= first.x) return { system: sys.index, measure: first.index, beat: first.start };
  if (x >= last.x + last.w) return { system: sys.index, measure: last.index, beat: last.start + last.beats };

  const box = boxes.find((b) => x >= b.x && x < b.x + b.w) ?? last;
  const inner = Math.max(1e-6, box.w - INSET * 2);
  const t = Math.min(1, Math.max(0, (x - box.x - INSET) / inner));
  return { system: sys.index, measure: box.index, beat: box.start + t * box.beats };
}

/** 某个谱号画在第几行（0 = 上行，1 = 下行）。单谱表时永远在 0。 */
export function staffOfClef(tl: PracticeTimeline, clef: Clef): number {
  if (tl.clef !== 'grand') return 0;
  return clef === 'bass' ? 1 : 0;
}

/** 第几行用哪个谱号。 */
export function clefOfStaff(tl: PracticeTimeline, staff: number): Clef {
  if (tl.clef !== 'grand') return tl.clef;
  return staff === 0 ? 'treble' : 'bass';
}

/** 加线：低于底线 / 高于顶线的偶数步。 */
export function ledgerSteps(step: number): number[] {
  const out: number[] = [];
  for (let s = -2; s >= step; s -= 2) out.push(s);
  for (let s = 10; s <= step; s += 2) out.push(s);
  return out;
}

/** 一个事件里「同一只手」的一组音，落到具体某一行的谱表上。 */
export type Glyph = { slot: Slot; item: PracticeItem; staff: number; x: number };

export function collectGlyphs(sys: SystemBox, tl: PracticeTimeline, staves: number): Glyph[] {
  const out: Glyph[] = [];
  for (const slot of sys.slots) {
    for (const item of slot.e.items) out.push({ slot, item, staff: Math.min(staves - 1, staffOfClef(tl, item.clef)), x: slot.x });
  }
  return out;
}

export type BeamGroup = { staff: number; glyphs: Glyph[]; stemDown: boolean };

/**
 * 连梁分组：同一小节、同一拍、同一行、同一只手里连续的八分 / 十六分（至少 2 个）连成一组。
 * 成熟谱子里八分几乎都是连梁的，不分组会满屏符尾。
 */
export function beamGroups(glyphs: Glyph[]): BeamGroup[] {
  const buckets = new Map<string, Glyph[]>();
  for (const g of glyphs) {
    const it = g.item;
    if (it.rest || (it.value !== 'eighth' && it.value !== 'sixteenth')) continue;
    const beat = Math.floor(g.slot.e.beatInMeasure + 1e-6);
    const key = `${g.slot.e.measure}|${g.staff}|${it.hand}|${beat}`;
    const arr = buckets.get(key);
    if (arr) arr.push(g);
    else buckets.set(key, [g]);
  }
  const out: BeamGroup[] = [];
  for (const arr of buckets.values()) {
    if (arr.length < 2) continue;
    const sorted = [...arr].sort((a, b) => a.x - b.x);
    const steps = sorted.flatMap((g) => g.item.pitches.map((p) => p.step));
    const avg = steps.reduce((s, v) => s + v, 0) / Math.max(1, steps.length);
    out.push({ staff: sorted[0]!.staff, glyphs: sorted, stemDown: avg >= 4 });
  }
  return out;
}

export type BeamGeom = {
  stemDown: boolean;
  /** 每个符干：从符头到梁 */
  stems: { x: number; y0: number; y1: number }[];
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** 第二条梁（十六分）：孤立的十六分只画一小段 */
  seconds: { x1: number; y1: number; x2: number; y2: number }[];
};

/** 符头 y：符干朝下时取最高音，朝上时取最低音。 */
export function headY(g: Glyph, sysTop: number, stemDown: boolean): number {
  const steps = g.item.pitches.map((p) => p.step);
  const top = Math.max(...steps);
  const bottom = Math.min(...steps);
  return yOfStep(sysTop, g.staff, stemDown ? top : bottom);
}

/** 符干 x（朝下在左、朝上在右）。 */
export function stemX(x: number, stemDown: boolean): number {
  return x + (stemDown ? -STEM_OFF : STEM_OFF);
}

/** 一组连梁的梁线几何：梁跟着首尾音走，再整体推开到每个符干都够长。 */
export function beamGeom(group: BeamGroup, sysTop: number): BeamGeom {
  const { glyphs, stemDown } = group;
  const heads = glyphs.map((g) => headY(g, sysTop, stemDown));
  const ideal = heads.map((h) => (stemDown ? h + STEM : h - STEM));
  const x0 = glyphs[0]!.x;
  const x1 = glyphs[glyphs.length - 1]!.x;
  const span = Math.max(1, x1 - x0);
  // 梁的斜率要收着走：完全跟着首尾音会画出大斜杠（谱面看着很乱）。
  // 真谱的梁最多斜一个多线距，这里按跨度封顶，再靠 shift 把每个符干撑够长。
  const rawDelta = ideal[ideal.length - 1]! - ideal[0]!;
  const maxDelta = span * 0.18;
  const delta = Math.max(-maxDelta, Math.min(maxDelta, rawDelta));
  const raw = (x: number) => ideal[0]! + (delta * (x - x0)) / span;
  let shift = 0;
  glyphs.forEach((g, i) => {
    const need = stemDown ? raw(g.x) - heads[i]! : heads[i]! - raw(g.x);
    if (need < MIN_STEM) shift = Math.max(shift, MIN_STEM - need);
  });
  const dir = stemDown ? 1 : -1;
  const yAt = (x: number) => raw(x) + dir * shift;
  const stems = glyphs.map((g, i) => ({ x: stemX(g.x, stemDown), y0: heads[i]!, y1: yAt(g.x) }));

  const seconds: BeamGeom['seconds'] = [];
  let run: Glyph[] = [];
  const flush = () => {
    if (!run.length) return;
    const first = run[0]!;
    const last = run[run.length - 1]!;
    const y2 = (x: number) => yAt(x) - dir * SECOND_BEAM;
    if (run.length === 1) {
      const prev = glyphs[glyphs.indexOf(first) - 1];
      const xa = prev ? (prev.x + first.x) / 2 : first.x - 10;
      seconds.push({ x1: stemX(xa, stemDown), y1: y2(xa), x2: stemX(first.x, stemDown), y2: y2(first.x) });
    } else {
      seconds.push({ x1: stemX(first.x, stemDown), y1: y2(first.x), x2: stemX(last.x, stemDown), y2: y2(last.x) });
    }
    run = [];
  };
  glyphs.forEach((g, i) => {
    if (g.item.value === 'sixteenth') run.push(g);
    else flush();
    if (i === glyphs.length - 1) flush();
  });

  return { stemDown, stems, from: { x: stemX(x0, stemDown), y: yAt(x0) }, to: { x: stemX(x1, stemDown), y: yAt(x1) }, seconds };
}

/** 延音线几何：从一个符头连到另一个符头（朝上 / 朝下由符干方向决定）。 */
export function tiePath(x1: number, x2: number, y: number, dir: 1 | -1): string {
  const mid = (x1 + x2) / 2;
  const depth = Math.min(11, Math.max(5, (x2 - x1) * 0.16)) * dir;
  return `M ${x1} ${y} Q ${mid} ${y + depth} ${x2} ${y}`;
}
