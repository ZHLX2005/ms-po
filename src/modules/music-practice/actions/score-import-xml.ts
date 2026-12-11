// music-practice.score.import-xml —— 把标准 MusicXML 导进谱库，变成可跟手练习的谱子。
//
// 这是「原生 MusicXML」的入口：识谱工具（NoteLens 等）吐出的 MusicXML 直接进 ms-po，
// 不用再手工改简谱级数。转换规则见 musicxml.ts。
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { badInput } from '../../../core/errors/index.js';
import { musicPracticeScoreImportXmlInput } from '../schemas.js';
import { musicXmlToScore } from '../musicxml.js';
import { MUSIC_SCORES_KEY, repairZeroLengths, scoreIdOf, scoreWarnings, storedScores } from '../scores-store.js';

async function readXmlInput(ctx: z.output<typeof musicPracticeScoreImportXmlInput>): Promise<string> {
  if (ctx.xml) return ctx.xml;
  if (ctx.file) {
    let text: string;
    try {
      text = await readFile(ctx.file, 'utf8');
    } catch (e) {
      throw badInput(`读不到 MusicXML 文件 ${ctx.file}：${(e as Error).message}`);
    }
    return text;
  }
  throw badInput('需要 --file <musicxml 文件> 或 xml 字段');
}

export class ScoreImportXmlAction extends ActionBase {
  @action({
    id: 'music-practice.score.import-xml',
    cli: ['score', 'import-xml'],
    http: ['POST', '/api/music-practice/scores/import-xml'],
    summary: '导入 MusicXML 为练习谱（--file <musicxml> 或 xml 字段），同 id 覆盖',
    input: musicPracticeScoreImportXmlInput,
    render: (r) =>
      `已导入 ${r.title}（${r.measures} 小节 / ${r.notes} 个音）` +
      (r.warnings.length ? `\n警告：\n${r.warnings.map((w: string) => '  - ' + w).join('\n')}` : ''),
  })
  async importXml(ctx: z.output<typeof musicPracticeScoreImportXmlInput>) {
    const raw = await readXmlInput(ctx);
    let imported;
    try {
      imported = await musicXmlToScore(raw, {
        id: ctx.id,
        title: ctx.title,
        source: ctx.source ?? 'MusicXML 导入',
        note: '由 MusicXML 导入；原始 MusicXML 已随谱保留，导出时原样吐回。',
      });
    } catch (e) {
      throw badInput(`MusicXML 解析失败：${(e as Error).message}`);
    }
    const score = imported.score;
    score.id = ctx.id ?? score.id ?? scoreIdOf(score.title);
    // 原始 MusicXML 一起存：导出时才能原样吐回，保真度最高
    score.musicxml = raw;
    const warnings = [...imported.warnings, ...scoreWarnings(score)];
    // 识谱会把附点 / 和弦读成 0 时值：先修好再存，否则存进去也会被当坏条目跳过
    const fixed = repairZeroLengths(score);
    if (fixed) warnings.push(`补了 ${fixed} 处 0 时值的音（识谱误读），按同组最大时值写入`);
    const store = this.deps.get('store');
    await store.mutate((s) => {
      const rest = storedScores(s).filter((x) => x.id !== score.id);
      s[MUSIC_SCORES_KEY] = [...rest, score];
    });
    const noteCount = score.measures.reduce(
      (sum, m) =>
        sum +
        (Array.isArray(m)
          ? m.flatMap((e) => (Array.isArray(e) ? e : [e])).filter((n) => n.degree > 0).length
          : 'notes' in m
            ? m.notes.flatMap((e) => (Array.isArray(e) ? e : [e])).filter((n) => n.degree > 0).length
            : [...m.R, ...m.L].flatMap((e) => (Array.isArray(e) ? e : [e])).filter((n) => n.degree > 0).length),
      0,
    );
    return {
      id: score.id,
      title: score.title,
      key: score.key,
      measures: score.measures.length,
      notes: noteCount,
      warnings,
      status: 'ok' as const,
    };
  }
}
