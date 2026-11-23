// music.content.get —— 读工作台的讲解文案（默认值 + store 里的覆盖层）。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { musicContentGetInput } from '../schemas.js';
import { MUSIC_CONTENT_DEFAULTS, MUSIC_CONTENT_KEYS } from '../content-defaults.js';

export class ContentGetAction extends ActionBase {
  @action({
    id: 'music.content.get',
    cli: ['content', 'get'],
    http: ['GET', '/api/music/content'],
    summary: '读取乐理工作台的讲解文案（默认值 + CLI 改过的覆盖层）',
    input: musicContentGetInput,
  })
  async get(_ctx: z.output<typeof musicContentGetInput>) {
    const store = this.deps.get('store');
    const s = await store.load();
    const overrides = (s.musicContent && typeof s.musicContent === 'object' ? s.musicContent : {}) as Record<string, unknown>;
    const content: Record<string, string> = { ...MUSIC_CONTENT_DEFAULTS };
    for (const [k, v] of Object.entries(overrides)) {
      if (typeof v === 'string' && v.trim()) content[k] = v;
    }
    return { content, keys: MUSIC_CONTENT_KEYS, count: MUSIC_CONTENT_KEYS.length };
  }
}
