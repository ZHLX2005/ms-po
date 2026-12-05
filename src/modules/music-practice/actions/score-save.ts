// music-practice.score.save —— 落盘一份练习谱（AI 识别简谱截图后的结构化 JSON）。
// 两种入参：--file 读 JSON 文件（agent 主路径），--score 直接给 JSON（HTTP / 小段数据）。
// 校验分两层：zod 管形状（schemas.ts），scoreWarnings 管语义（时值对不对得上拍号）。
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { badInput } from '../../../core/errors/index.js';
import { musicPracticeScoreSaveInput, practiceScoreSchema, type PracticeScore } from '../schemas.js';
import { MUSIC_SCORES_KEY, MUSIC_SCORES_REMOVED_KEY, noteCount, removedScoreIds, scoreIdOf, scoreWarnings, storedScores } from '../scores-store.js';

async function readScoreInput(ctx: z.output<typeof musicPracticeScoreSaveInput>): Promise<unknown> {
  if (ctx.file) {
    let text: string;
    try {
      text = await readFile(ctx.file, 'utf8');
    } catch (e) {
      throw badInput(`读不到练习谱文件 ${ctx.file}：${(e as Error).message}`);
    }
    try {
      return JSON.parse(text);
    } catch (e) {
      throw badInput(`${ctx.file} 不是合法 JSON：${(e as Error).message}`);
    }
  }
  if (ctx.score !== undefined) return ctx.score;
  throw badInput('需要 --file <json 文件> 或 --score <json>');
}

export class ScoreSaveAction extends ActionBase {
  @action({
    id: 'music-practice.score.save',
    cli: ['score', 'save'],
    http: ['POST', '/api/music-practice/scores'],
    summary: '落盘一份练习谱（--file 谱子.json 或 --score "{…}"），同 id 覆盖',
    input: musicPracticeScoreSaveInput,
    render: (r) =>
      `已保存 ${r.id}（${r.title}，${r.measures} 小节 / ${r.notes} 个音）` +
      (r.warnings.length ? `\n警告：\n${r.warnings.map((w: string) => '  - ' + w).join('\n')}` : ''),
  })
  async save(ctx: z.output<typeof musicPracticeScoreSaveInput>) {
    const raw = await readScoreInput(ctx);
    const parsed = practiceScoreSchema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.') || '(根)'} ${i.message}`).join('；');
      throw badInput(`练习谱不合法：${issues}`);
    }
    const score: PracticeScore = { ...parsed.data, id: parsed.data.id ?? scoreIdOf(parsed.data.title) };
    const warnings = scoreWarnings(score);
    const store = this.deps.get('store');
    await store.mutate((s) => {
      const rest = storedScores(s).filter((x) => x.id !== score.id);
      s[MUSIC_SCORES_KEY] = [...rest, score];
      // 落盘同 id = 恢复：之前删掉的（内置示例）重新出现
      s[MUSIC_SCORES_REMOVED_KEY] = removedScoreIds(s).filter((x) => x !== score.id);
    });
    return {
      id: score.id!,
      title: score.title,
      measures: score.measures.length,
      notes: noteCount(score),
      warnings,
      status: 'ok' as const,
    };
  }
}
