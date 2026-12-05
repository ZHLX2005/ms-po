// 下落音符轨道的高度计算：从纯函数开始，拖拽方向与上下限都在这里定死。
//
// 轨道在钢琴坞里的结构是「轨道 → 拽线 → 琴键」：拽线是轨道的**下沿**，
// 所以拽线往下走（dy > 0），轨道跟着往下长、高度变大——方向必须跟手一致。
// 之前这里写反了（往下拽轨道反而缩短），用户说「效果和手势相反」。
//
// 这一层不碰 DOM，单元测试直接测它。

/** 轨道最小 / 最大高度。 */
export const LANE_MIN = 56;
export const LANE_MAX = 420;
/** 琴键至少留这么高——轨道再高也不能把琴键压没。 */
export const KEYS_MIN = 118;
/** 坞里除「轨道 + 琴键」以外固定占掉的高度：顶部拽线 16 + 工具条 28。 */
export const CHROME = 44;
/** 轨道与琴键之间那条拽线本身占的高度。 */
export const SPLIT_H = 12;

/**
 * 拽线拖动 dy 像素后轨道该有多高。
 * 往下拽（dy > 0）轨道变高，往上拽变矮；结果夹在 LANE_MIN / LANE_MAX 之间。
 */
export function laneHeightAfterDrag(base: number, dy: number): number {
  return Math.min(LANE_MAX, Math.max(LANE_MIN, base + dy));
}

/** 当前坞高下，轨道最多能占多少（先给琴键留够 KEYS_MIN，剩下的才是轨道的）。 */
export function laneRoom(dockHeight: number): number {
  return dockHeight - CHROME - SPLIT_H - KEYS_MIN;
}

/** 轨道要长到 lane 时，钢琴坞至少得有多高（琴键留住 KEYS_MIN）。 */
export function dockHeightForLane(lane: number): number {
  return lane + CHROME + SPLIT_H + KEYS_MIN;
}
