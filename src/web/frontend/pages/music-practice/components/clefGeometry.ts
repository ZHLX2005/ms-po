// 低音谱号（F clef）的几何：纯计算，不碰 DOM。
//
// 为什么不用 Unicode 字符画 𝄢：F clef 的锚点是「**两个点夹住的那条线**」——低音谱表第四线 = F3。
// 字符字形没法把内部特征（那两个点）对齐到某条谱线，字形度量还随字体加载状态变
// （同一字符在页面 SVG 里 61px 高、在 data URL SVG 里只有 29px），所以「画在第几线」根本不可控。
// 改成自己算坐标：锚点就是第四线本身，与字体无关。
//
// 坐标约定：x = 谱号左缘，y = **第四线的 y**，u = 一条谱线的间距。
export type FClefGeometry = {
  /** 圆头（跨在第四线上的大圆） */
  headCx: number;
  headCy: number;
  headR: number;
  /** 两个点的 x（同一个 x，上下对称） */
  dotX: number;
  /** 两个点的 y：第四线上下各 0.52u */
  dotYTop: number;
  dotYBottom: number;
  dotR: number;
  /** 尾线：从圆头右上出发向上收窄的贝塞尔 */
  tailPath: string;
};

export function fClefGeometry(x: number, yFourthLine: number, u: number): FClefGeometry {
  const headR = 0.45 * u;
  const dotR = 0.13 * u;
  return {
    headCx: x + 0.46 * u,
    headCy: yFourthLine - 0.26 * u,
    headR,
    dotX: x + 1.22 * u,
    dotYTop: yFourthLine - 0.52 * u,
    dotYBottom: yFourthLine + 0.52 * u,
    dotR,
    tailPath:
      `M ${x + 0.82 * u} ${yFourthLine - 0.62 * u} ` +
      `C ${x + 1.22 * u} ${yFourthLine - 1.05 * u} ${x + 1.3 * u} ${yFourthLine - 1.75 * u} ${x + 0.98 * u} ${yFourthLine - 2.28 * u} ` +
      `C ${x + 0.85 * u} ${yFourthLine - 2.52 * u} ${x + 0.74 * u} ${yFourthLine - 2.76 * u} ${x + 0.76 * u} ${yFourthLine - 2.94 * u}`,
  };
}
