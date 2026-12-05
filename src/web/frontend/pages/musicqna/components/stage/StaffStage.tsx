// 谱面舞台：把问题里的音符原样画到五线谱上，并支持点谱 → 点琴。
// 高音 / 低音 / 大谱表都只是同一份 notes 的不同坐标，不再有写死的 C4。
import { noteName } from '../../../../components/theory/theory';
import { accidentalInKey } from '../../../../components/theory/staff';
import type { QuestionSpec, StaffSpec } from '../../types';
import StaffSVG, { type StaffNoteView } from './StaffSVG';

type Props = {
  question: QuestionSpec;
  current: number;
  onPick?: (midi: number) => void;
};

function collectNotes(q: QuestionSpec, current: number, clef: 'treble' | 'bass'): StaffNoteView[] {
  const quizNote = q.quiz?.staff;
  if (quizNote) {
    return [{ midi: quizNote.midi, active: true, slot: 0, label: noteName(quizNote.midi) }];
  }
  const out: StaffNoteView[] = [];
  const keySig = q.staff?.keySig;
  q.steps.forEach((step, i) => {
    // 大谱表里可以指定这一步只画在某一行；不写就是两行都画（中央 C）。
    if (step.staffClef && step.staffClef !== clef) return;
    const active = i === current;
    if (step.rest) {
      out.push({ midi: -1, rest: step.rest, active, slot: i });
      return;
    }
    step.notes.forEach((n) => {
      out.push({
        midi: n.midi,
        step: n.staffStep,
        value: step.staffValue,
        dotted: step.dotted,
        accidental: step.accidental ?? accidentalInKey(n.midi, keySig),
        active,
        slot: i,
        label: n.label ?? noteName(n.midi),
      });
    });
    step.ghosts?.forEach((midi) => {
      out.push({ midi, ghost: true, slot: i, label: noteName(midi) });
    });
  });
  return out;
}

function ClefCard({ clef, notes, staff, onPick, activeMidi }: {
  clef: 'treble' | 'bass';
  notes: StaffNoteView[];
  staff?: StaffSpec;
  onPick?: (midi: number) => void;
  activeMidi?: number | null;
}) {
  return (
    <div className="staff-card on">
      <div className="staff-card-head">
        <b>{clef === 'treble' ? '高音谱号' : '低音谱号'}</b>
        <span>{clef === 'treble' ? 'G clef · 底线 E4' : 'F clef · 底线 G2'}</span>
      </div>
      <StaffSVG
        clef={clef}
        notes={notes}
        onPick={onPick}
        activeMidi={activeMidi}
        keySig={staff?.keySig}
        timeSig={staff?.timeSig}
        barlines={staff?.barlines}
      />
    </div>
  );
}

export default function StaffStage({ question, current, onPick }: Props) {
  const staff = question.staff;
  const clef = staff?.clef ?? 'treble';
  const stepLabelText = question.steps[current]?.label;
  const isGrand = clef === 'grand';
  const singleClef = clef === 'bass' ? 'bass' : 'treble';
  const singleNotes = collectNotes(question, current, singleClef);
  const trebleNotes = isGrand ? collectNotes(question, current, 'treble') : singleNotes;
  const bassNotes = isGrand ? collectNotes(question, current, 'bass') : singleNotes;
  const hasRest = question.steps.some((s) => Boolean(s.rest));
  const footNote = hasRest ? '休止符不发声，但和音符一样占拍子' : '谱面跟着步骤走，点音符可在钢琴上试听';

  return (
    <>
      {isGrand ? (
        <p className="staff-legend lead">
          {staff?.legend ?? '大谱表：两行谱共用同一组音；中央 C 在高音谱表的下加一线、低音谱表的上加一线。'}
          {stepLabelText ? ` · 当前：${stepLabelText}` : ''}
        </p>
      ) : null}
      <div className={`staff-stage${isGrand ? ' grand' : ''}`}>
        {isGrand ? (
          <div className="staff-grand">
            <ClefCard clef="treble" notes={trebleNotes} staff={staff} onPick={onPick} />
            <ClefCard clef="bass" notes={bassNotes} staff={staff} onPick={onPick} />
          </div>
        ) : (
          <ClefCard clef={clef} notes={trebleNotes} staff={staff} onPick={onPick} />
        )}
        {!isGrand ? (
          <p className="staff-legend">
            {footNote}
            {stepLabelText ? ` · 当前：${stepLabelText}` : ''}
          </p>
        ) : null}
      </div>
    </>
  );
}

