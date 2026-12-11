// Cookbook：站点由 VitePress 构建（docs/ 下是 Markdown 与配置），面板这边只负责“嵌进来”。
//
// 为什么用 iframe 而不是把文档塞回 React：文档站有自己的侧栏、搜索、本页目录与主题切换，
// 那是一整个成品；用 iframe 就把它当成一张页面，面板不必为它维护第二套渲染器。
// 深链仍然是 `#/musicqna/cookbook?doc=<id>`，站内翻页会同步回这个参数（刷新后停在原页）。
import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

/** 第一篇：参数缺省或非法时落到它。 */
const FIRST = 'keys';

/** 开发期文档站跑在 VitePress 自己的 dev server（npm run docs:dev，5173）。 */
const BASE = import.meta.env.DEV ? 'http://127.0.0.1:5173/' : '/cookbook/';

export default function CookbookPage() {
  const [params, setParams] = useSearchParams();
  const frame = useRef<HTMLIFrameElement>(null);
  const doc = (params.get('doc') || FIRST).replace(/[^\w-]/g, '') || FIRST;

  // 站内翻页 → 把地址栏的 ?doc= 跟上，刷新/分享才停在当前这页。
  // 两条路：初次加载读 iframe 的 pathname；SPA 翻页不触发 load，由主题 postMessage 报过来。
  const applyPath = useCallback(
    (path: string) => {
      const id = path.replace(/^\/cookbook\//, '').replace(/\.html$/, '');
      if (id && id !== doc && /^[\w-]+$/.test(id)) setParams({ doc: id }, { replace: true });
    },
    [doc, setParams],
  );

  const sync = useCallback(() => {
    try {
      applyPath(frame.current?.contentWindow?.location.pathname || '');
    } catch {
      /* 跨源（docs:dev）：不同步，不影响阅读 */
    }
  }, [applyPath]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { source?: string; path?: string } | null;
      if (data?.source === 'ms-po-cookbook' && typeof data.path === 'string') applyPath(data.path);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [applyPath]);

  return <iframe ref={frame} className="cb-frame" src={`${BASE}${doc}.html`} title="ms-po 速查手册" onLoad={sync} />;
}
