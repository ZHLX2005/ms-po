// 内层页的顶栏：一条「‹ 返回上一层」+ 可选的标题与基础信息 + 一个极小的设置入口。
//
// 垂直分层之后，每个内层页都是完整的一屏，页面上不再有「切换条目」的侧栏；
// 唯一留在顶上的导航就是「回上一层」。键盘与钢琴设置是更内层的一页，
// 这里只给一个不显眼的 ⚙，不解释、不展开。
//
// 标题与基础信息也放在这一行（而不是另起一块页头）：这一屏的高度要留给谱面，
// 顶栏是唯一「本来就横着」的位置；窄屏时 flex-wrap 让它们折到第二行。
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

type Props = {
  /** 上一层页面的路径 */
  backTo: string;
  /** 返回链接上的字 */
  backLabel: string;
  /** 键盘与钢琴设置页（/music-keys）从哪儿来——它靠这个回到上一层 */
  keysFrom?: string;
  /** 标题（放在顶栏里，不另起页头） */
  title?: string;
  /** 基础信息小字（调号 / 拍号 / 速度 / 小节数 …） */
  meta?: string[];
  /** 悬浮在标题上的补充内容（鼠标停在标题上才展开） */
  panel?: ReactNode;
  /** 顶栏右侧的操作区（显示模式 / 面板开关 …）；不传就什么都不渲染 */
  actions?: ReactNode;
};

export default function InnerTop({ backTo, backLabel, keysFrom, title, meta, panel, actions }: Props) {
  return (
    <div className="inner-top">
      <Link className="inner-back" to={backTo}>
        ‹ {backLabel}
      </Link>
      {title ? (
        <span className="inner-titlewrap" tabIndex={0}>
          <span className="inner-title">{title}</span>
          {panel ? (
            <div className="inner-panel" role="tooltip">
              {panel}
            </div>
          ) : null}
        </span>
      ) : null}
      {meta && meta.length ? (
        <span className="inner-meta">
          {meta.map((m, i) => (
            <span key={m}>
              {i > 0 ? <i>·</i> : null}
              {m}
            </span>
          ))}
        </span>
      ) : null}
      {actions ? <div className="inner-actions">{actions}</div> : null}
      {keysFrom ? (
        <Link className="inner-gear" to="/music-keys" state={{ from: keysFrom }} title="键盘与钢琴设置" aria-label="键盘与钢琴设置">
          ⚙
        </Link>
      ) : null}
    </div>
  );
}
