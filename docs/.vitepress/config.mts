// VitePress 文档站配置：**导航与侧栏全部来自 config / sidebar.json**，正文只认 docs/*.md。
//
// 站点作为面板的子路径发布（base: '/cookbook/'），构建产物由 scripts/copy-docs.mjs
// 拷进 dist/web/public/cookbook，Node 面板的静态服务直接就能吐出来。
import { defineConfig } from 'vitepress';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sidebar = JSON.parse(
  readFileSync(fileURLToPath(new URL('../sidebar.json', import.meta.url)), 'utf8'),
);

export default defineConfig({
  base: '/cookbook/',
  lang: 'zh-CN',
  title: 'ms-po 速查手册',
  description: '钢琴、五线谱、调号与练习的速查手册',
  cleanUrls: false,
  lastUpdated: false,
  appearance: true,
  head: [['link', { rel: 'icon', href: '/cookbook/favicon.svg' }]],
  markdown: {
    lineNumbers: true,
  },
  themeConfig: {
    logo: '/logo.svg',
    outline: { level: [2, 3], label: '本页目录' },
    nav: [
      { text: '速查手册', link: '/' },
      { text: '问答面板', link: '/#/musicqna', target: '_blank', rel: 'noreferrer' },
    ],
    sidebar,
    search: { provider: 'local' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    darkModeSwitchLabel: '主题',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    lastUpdatedText: '最后更新',
  },
});
