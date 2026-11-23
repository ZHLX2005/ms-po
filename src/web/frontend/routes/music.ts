// 乐理工作台：全屏页（自带品牌栏与底部 88 键钢琴），不进默认侧栏壳。
import { definePage } from './contract.js';

export default definePage({
  path: '/music',
  nav: { label: '钢琴工作台', order: 5 },
  layout: 'full',
  page: () => import('../pages/music/index.js'),
});
