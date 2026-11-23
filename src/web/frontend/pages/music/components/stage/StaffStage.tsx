// 谱号对照：同一个 C4，在高音谱表是「下加一线」，在低音谱表是「上加一线」。
// 两套谱号不是两个音，而是两套坐标：谱号决定五线谱的每条线代表谁。
import type { Side } from '../../types';

type Props = { activeSide?: Side };

function Staff({ clef, active }: { clef: 'treble' | 'bass'; active: boolean }) {
  const treble = clef === 'treble';
  const lines = [45, 65, 85, 105, 125];
  const noteY = treble ? 145 : 25;
  const ledgerY = noteY;
  const stemY = treble ? noteY - 52 : noteY + 52;
  return (
    <div className={`staff-card${active ? ' on' : ''}`}>
      <div className="staff-card-head">
        <b>{treble ? '高音谱号' : '低音谱号'}</b>
        <span>{treble ? 'G clef · 常用于右手' : 'F clef · 常用于左手'}</span>
      </div>
      <svg className="staff-svg" viewBox="0 0 360 180" role="img" aria-label={`${treble ? '高音' : '低音'}谱号上的中央 C`}>
        {lines.map((y) => <line key={y} x1="24" x2="336" y1={y} y2={y} className="staff-line" />)}
        <text x="30" y={treble ? 106 : 100} className="staff-clef">{treble ? '𝄞' : '𝄢'}</text>
        <line x1={216} x2={258} y1={ledgerY} y2={ledgerY} className="staff-ledger" />
        <ellipse cx="237" cy={noteY} rx="9" ry="6" transform={`rotate(-18 237 ${noteY})`} className="staff-note" />
        <line x1="246" x2="246" y1={noteY} y2={stemY} className="staff-stem" />
        <text x="268" y={noteY + 4} className="staff-note-label">C4 · 中央 C</text>
        <text x="268" y={noteY + 20} className="staff-note-sub">{treble ? '下加一线' : '上加一线'}</text>
      </svg>
      <div className="staff-note-line">
        {treble ? '五线谱的底线是 E4；向下一条加线才是 C4。' : '五线谱的顶线是 A3；向上一条加线才是 C4。'}
      </div>
    </div>
  );
}

export default function StaffStage({ activeSide }: Props) {
  return (
    <div className="staff-stage">
      <Staff clef="treble" active={activeSide !== 'B'} />
      <Staff clef="bass" active={activeSide === 'B'} />
    </div>
  );
}
