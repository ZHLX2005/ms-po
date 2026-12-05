// 低音谱号（F clef）：用 SVG path 手绘，不用 Unicode 字符。
//
// 锚点与理由见 clefGeometry.ts：两个点必须夹住低音谱表第四线，字符字形做不到这件事。
// 这里只负责把算好的坐标画出来。
import { fClefGeometry } from './clefGeometry';

export function FClefPath({ x, y, u }: { x: number; y: number; u: number }) {
  const g = fClefGeometry(x, y, u);
  return (
    <g className="ps-clef-glyph" fill="var(--mp-ink)">
      {/* 尾线：从圆头右上出发，向上收窄 */}
      <path d={g.tailPath} fill="none" stroke="var(--mp-ink)" strokeWidth={0.15 * u} strokeLinecap="round" />
      {/* 圆头：跨在第四线上的大圆 */}
      <circle cx={g.headCx} cy={g.headCy} r={g.headR} />
      {/* 两个点：夹住第四线 */}
      <circle cx={g.dotX} cy={g.dotYTop} r={g.dotR} />
      <circle cx={g.dotX} cy={g.dotYBottom} r={g.dotR} />
    </g>
  );
}
