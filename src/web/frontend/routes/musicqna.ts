// 知识问答：/musicqna 是问题库，/musicqna/<slug> 是「一题一页」，
// /musicqna/cookbook 是手册；/musicqna/settings 兼容跳到内层页 /music-keys。
// 全屏壳（只留舞台），底部钢琴由页面自己管高度。
import { definePage } from './contract.js';

export default definePage({
  path: '/musicqna/:slug?',
  nav: { label: '知识问答', order: 5 },
  layout: 'full',
  page: () => import('../pages/musicqna/index.js'),
});
