// 谱号概念块：高音谱号（G clef）与低音谱号（F clef）各自圈住 / 夹住一条线。
// 两张小谱面都可以点音名试听，下面用一张表把常见谱号概念一次说完。
import { noteName } from '../../../../components/theory/theory';
import { stepOf } from '../../../../components/theory/staff';
import type { StageApi } from '../../types';
import StaffSVG from '../stage/StaffSVG';

type Term = { term: string; desc: string };

const DEFAULT_TERMS: Term[] = [
  { term: '高音谱号（G clef）', desc: '螺旋中心圈住第二线，这条线是 G4——所以叫 G 谱号。' },
  { term: '低音谱号（F clef）', desc: '两个点夹住第四线，这条线是 F3——所以叫 F 谱号。' },
  { term: '中音谱号（C clef）', desc: '尖端指向第三线，这条线是 C4；中提琴常用。' },
  { term: '大谱表（grand staff）', desc: '高音 + 低音两行用大括号连起来，钢琴谱的标准写法。' },
  { term: '加线（ledger line）', desc: '超出五线时临时补的短线；中央 C 就在高音谱表的下加一线上。' },
];

export default function ClefStage({ api, terms = DEFAULT_TERMS, locked = false }: { api: StageApi; terms?: Term[]; locked?: boolean }) {
  // 不覆盖钢琴上的初始批注（场景里由调号地图铺好）；点谱面音名时才把这一对概念点亮。
  const pick = (midi: number) => {
    api.playNote(midi, { ms: 900 });
    api.setMarks({
      [midi]: {
        tone: 'root',
        dot: true,
        label: noteName(midi),
        sub: midi === 67 ? '高音谱号圈住的线' : '低音谱号夹住的线',
      },
    });
  };

  return (
    <div className={`clef-stage${locked ? ' locked' : ''}`}>
      <div className="clef-cards">
        <div className="clef-card">
          <div className="clef-card-head">
            <b>高音谱号 · G clef</b>
            <span>圈住第二线 = G4</span>
          </div>
          <StaffSVG
            clef="treble"
            notes={[{ midi: 67, step: stepOf(67, 'treble'), label: 'G4' }]}
            onPick={locked ? undefined : pick}
          />
          <p className="clef-card-foot">第二线 = G4 · 五个线音 E4 G4 B4 D5 F5</p>
        </div>
        <div className="clef-card">
          <div className="clef-card-head">
            <b>低音谱号 · F clef</b>
            <span>夹住第四线 = F3</span>
          </div>
          <StaffSVG
            clef="bass"
            notes={[{ midi: 53, step: stepOf(53, 'bass'), label: 'F3' }]}
            onPick={locked ? undefined : pick}
          />
          <p className="clef-card-foot">第四线 = F3 · 五个线音 G2 B2 D3 F3 A3</p>
        </div>
      </div>

      <table className="clef-terms">
        <thead>
          <tr><th>概念</th><th>一句话</th></tr>
        </thead>
        <tbody>
          {terms.map((term) => (
            <tr key={term.term}>
              <td><b>{term.term}</b></td>
              <td>{term.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="clef-hint">点谱面上的音符，可以在钢琴上听见它：{noteName(67)} 与 {noteName(53)}。</p>
    </div>
  );
}