// 全屏壳：不画顶栏 / 侧栏，直接把路由页面铺满窗口。
// 给「本身就是完整界面」的页面用（钢琴工作台这类），页面自己管品牌与导航。
import { Outlet } from 'react-router-dom';

export default function FullShell() {
  return <Outlet />;
}
