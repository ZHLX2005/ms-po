// 乐理工作台：/music 默认进第一题；/music/<slug> 是「一题一页」；/music/settings 是键盘设置。
// 全屏壳（只留舞台），底部钢琴由页面自己管高度。
import { definePage } from './contract.js';

export default definePage({
  path: '/music/:slug?',
  nav: { label: '钢琴工作台', order: 5 },
  layout: 'full',
  page: () => import('../pages/music/index.js'),
});
