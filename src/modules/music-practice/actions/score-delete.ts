// music-practice.score.delete —— 删掉一份练习谱。
// 内置示例也能删：删掉后它不再出现在谱库里，直到有人用同一个 id 重新落盘。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { musicPracticeScoreDeleteInput } from '../schemas.js';
import { PRACTICE_SCORE_DEFAULT_IDS } from '../scores-default.js';
import { MUSIC_SCORES_KEY, MUSIC_SCORES_REMOVED_KEY, removedScoreIds, storedScores } from '../scores-store.js';

export class ScoreDeleteAction extends ActionBase {
  @action({
    id: 'music-practice.score.delete',
    cli: ['score', 'delete'],
    http: ['DELETE', '/api/music-practice/scores'],
    summary: '删除一份练习谱（<id>；内置示例删掉后不再出现，重新落盘可恢复）',
    args: ['id'],
    input: musicPracticeScoreDeleteInput,
    render: (r) => (r.status === 'ok' ? `已删除 ${r.id}` : `没有找到 ${r.id}`),
  })
  async remove(ctx: z.output<typeof musicPracticeScoreDeleteInput>) {
    const id = ctx.id.trim();
    const store = this.deps.get('store');
    const before = storedScores(await store.load());
    const wasStored = before.some((s) => s.id === id);
    const isDefault = PRACTICE_SCORE_DEFAULT_IDS.includes(id);
    if (!wasStored && !isDefault) {
      return { id, status: 'missing' as const, wasDefault: false };
    }
    await store.mutate((s) => {
      s[MUSIC_SCORES_KEY] = storedScores(s).filter((x) => x.id !== id);
      if (isDefault) {
        // 内置示例：记进「已删」表，不再随默认值回来
        s[MUSIC_SCORES_REMOVED_KEY] = [...removedScoreIds(s).filter((x) => x !== id), id];
      } else {
        s[MUSIC_SCORES_REMOVED_KEY] = removedScoreIds(s).filter((x) => x !== id);
      }
    });
    return { id, status: 'ok' as const, wasDefault: isDefault };
  }
}
