// musicqna.content.set —— 按 key 改一条讲解文案，落进 JSON store（原子写，函数抛错不落盘）。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { musicqnaContentSetInput } from '../schemas.js';
import { MUSIC_CONTENT_KEYS } from '../content-defaults.js';
import { badInput } from '../../../core/errors/index.js';

export class ContentSetAction extends ActionBase {
  @action({
    id: 'musicqna.content.set',
    cli: ['content', 'set'],
    http: ['POST', '/api/musicqna/content'],
    summary: '改一条讲解文案（--key scales.intro --text "…"）',
    input: musicqnaContentSetInput,
    render: (r) => `已写入 ${r.key}（${r.length} 字）`,
  })
  async set(ctx: z.output<typeof musicqnaContentSetInput>) {
    const key = ctx.key.trim();
    if (!MUSIC_CONTENT_KEYS.includes(key)) {
      throw badInput(`未知的文案键：${key}。可用：${MUSIC_CONTENT_KEYS.join(', ')}`);
    }
    const text = ctx.text.trim();
    if (!text) throw badInput('text 不能为空');
    const store = this.deps.get('store');
    await store.mutate((s) => {
      const cur = (s.musicContent && typeof s.musicContent === 'object' ? s.musicContent : {}) as Record<string, string>;
      s.musicContent = { ...cur, [key]: text };
    });
    return { key, length: text.length, status: 'ok' as const };
  }
}
