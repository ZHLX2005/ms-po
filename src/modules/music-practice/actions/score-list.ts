// music-practice.score.list —— 列出全部练习谱（内置默认值 + store 里的覆盖 / 新增）。
// 面板「跟手练习」左栏与 agent 落盘前查重都用它，所以 CLI 与 HTTP 都要有。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { musicPracticeScoreListInput, type PracticeScore } from '../schemas.js';
import { mergedScores, storedScores } from '../scores-store.js';

export class ScoreListAction extends ActionBase {
  @action({
    id: 'music-practice.score.list',
    cli: ['score', 'list'],
    http: ['GET', '/api/music-practice/scores'],
    summary: '列出练习谱（内置示例 + 已落盘的），用于跟手练习',
    input: musicPracticeScoreListInput,
    render: (r: { scores: PracticeScore[] }) =>
      r.scores.length
        ? r.scores.map((s) => `${s.id}\t${s.title}\t${s.key}\t${s.measures.length} 小节`).join('\n')
        : '（没有练习谱）',
  })
  async list(_ctx: z.output<typeof musicPracticeScoreListInput>) {
    const store = this.deps.get('store');
    const state = await store.load();
    const scores = mergedScores(state);
    return { scores, storedIds: storedScores(state).map((s) => s.id!), count: scores.length };
  }
}
