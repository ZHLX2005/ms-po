// 快速点击映射：把五线谱的每条线、每个间都变成按钮，点一下就能听到并点亮钢琴键。
// 这是「谱面坐标 ↔ 琴键」的对照表，也是后面所有谱面练习的底稿。
import { useState } from 'react';
import { noteName } from '../../../../components/theory/theory';
import { midiOfStep, stepLabel } from '../../../../components/theory/staff';
import type { Clef } from '../../types';
import StaffSVG, { type StaffNoteView } from './StaffSVG';

const RANGES: Record<Clef, number[]> = {
  // 高音谱表从五线（F5）到下加一线（C4）；低音谱表从上加一线（C4）到一线（G2）。
  // 顺序按「谱面从上到下」，列表读起来和看谱方向一致。
  treble: [8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2],
  bass: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
};

function ClefMap({ clef, onPick, active, locked = false }: { clef: Clef; onPick: (midi: number) => void; active?: number | null; locked?: boolean }) {
  const rows = RANGES[clef].map((step) => ({ step, midi: midiOfStep(step, clef) }));
  // 谱面上只画「当前选中的那一个音」，其余位置交给整条可点的透明带：
  // 不用瞄准小圆点，点哪条线 / 哪个间就是哪个音。
  // 别的谱号选中的音不要跑到这张谱上（否则会画出一串悬空的加线）。
  const activeHere = active !== null && active !== undefined && rows.some((r) => r.midi === active) ? active : null;
  const notes: StaffNoteView[] = activeHere === null
    ? []
    : [{ midi: activeHere, active: true, value: 'whole', label: noteName(activeHere) }];

  const pick = (midi: number) => onPick(midi);

  return (
    <div className="staff-map-card">
      <div className="staff-card-head">
        <b>{clef === 'treble' ? '高音谱表' : '低音谱表'}</b>
        <span>{clef === 'treble' ? '下加一线 → 五线' : '一线 → 上加一线'}</span>
      </div>
      <StaffSVG
        clef={clef}
        notes={notes}
        onPick={locked ? undefined : pick}
        showLabels
        pickSteps={locked ? undefined : RANGES[clef]}
        onPickStep={locked ? undefined : (step) => pick(midiOfStep(step, clef))}
      />
      <div className="staff-map-rows">
        {rows.map(({ step, midi }) => (
          <button
            type="button"
            key={step}
            className={`staff-map-row${activeHere === midi ? ' on' : ''}${step % 2 === 0 ? ' is-line' : ''}`}
            disabled={locked}
            onClick={() => pick(midi)}
            title={`${stepLabel(step)} · ${noteName(midi)} · MIDI ${midi}`}
          >
            <span className="smr-pos">{stepLabel(step)}</span>
            <b>{noteName(midi)}</b>
            <span className="smr-midi">{midi}</span>
          </button>
        ))}
      </div>
      <p className="staff-map-hint">
        {activeHere !== null
          ? `已映射：${noteName(activeHere)} · MIDI ${activeHere} · 钢琴上已亮起`
          : '点谱面上的任意线 / 间，或点下面的位置'}
      </p>
    </div>
  );
}

export default function StaffMap({ onPick, activeMidi, locked = false }: { onPick: (midi: number) => void; activeMidi?: number | null; locked?: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const active = picked ?? activeMidi ?? null;
  const pick = (midi: number) => {
    setPicked(midi);
    onPick(midi);
  };

  return (
    <div className={`staff-stage grand${locked ? ' locked' : ''}`}>
      <div className="staff-grand">
        <div className="staff-map-grid">
          <ClefMap clef="treble" onPick={pick} active={active} locked={locked} />
          <ClefMap clef="bass" onPick={pick} active={active} locked={locked} />
        </div>
        <p className="staff-legend">线是「音级」，间也是「音级」：越往上音越高；跨出五线就用加线延长坐标纸。</p>
      </div>
    </div>
  );
}
