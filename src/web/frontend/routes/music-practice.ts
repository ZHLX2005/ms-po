// 跟手练习：/music-practice 是曲目库，/music-practice/<id> 是那一首的练习页。
// 全屏壳；练习体验全在前端，后端只存谱子。
import { definePage } from './contract.js';

export default definePage({
  path: '/music-practice/:scoreId?',
  nav: { label: '跟手练习', order: 6 },
  layout: 'full',
  page: () => import('../pages/music-practice/index.js'),
});
