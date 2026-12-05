// 键盘与钢琴设置：/music-keys —— 很内层的一页，不进导航。
// 两个音乐模块都只留一个极小的 ⚙ 指到这里；键位怎么绑，只在这一页里讲。
import { definePage } from './contract.js';

export default definePage({
  path: '/music-keys',
  layout: 'full',
  page: () => import('../pages/music-keys/index.js'),
});
