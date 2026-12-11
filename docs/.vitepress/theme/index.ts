// VitePress 主题扩展：<Note> 组件 + 把站内路由变化告诉父窗口（面板用它同步 ?doc=）。
//
// 为什么要 postMessage：VitePress 是 SPA，站内翻页走 history.pushState，iframe 不会触发 load，
// 父页面监听不到。主题里挂在 router.onAfterRouteChanged 上主动报一声最省事。
import DefaultTheme from 'vitepress/theme';
import Note from './Note.vue';
import './style.css';

export default {
  extends: DefaultTheme,
  enhanceApp({
    app,
    router,
  }: {
    app: { component: (name: string, comp: unknown) => void };
    router: { onAfterRouteChanged?: (to: string) => void };
  }) {
    app.component('Note', Note);
    router.onAfterRouteChanged = (to: string) => {
      // 只在被嵌进面板时才有 parent !== self；独立打开文档站时什么也不做
      if (typeof window === 'undefined' || window.parent === window) return;
      window.parent.postMessage({ source: 'ms-po-cookbook', path: to }, window.location.origin);
    };
  },
};
