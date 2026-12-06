// music-practice.score.export-xml —— 把练习谱导出成标准 MusicXML 4.0。
//
// 导出的东西能直接拖进 MuseScore / Dorico / Sibelius / Cubase。
// 谱子若带着原始 MusicXML（导入时保留的），就原样吐回——那是保真度最高的一份；
// 没有原始文件时（比如 agent 手写的简谱谱），就从练习谱结构生成一份等价的。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { musicPracticeScoreExportXmlInput } from '../schemas.js';
import { ensureTempoInXml, scoreToMusicXml } from '../musicxml.js';
import { mergedScores, storedScores } from '../scores-store.js';

export class ScoreExportXmlAction extends ActionBase {
  @action({
    id: 'music-practice.score.export-xml',
    cli: ['score', 'export-xml'],
    http: ['GET', '/api/music-practice/scores/export-xml'],
    summary: '导出练习谱为 MusicXML 4.0（--id <id>；带原始 MusicXML 的谱原样吐回）',
    args: ['id'],
    input: musicPracticeScoreExportXmlInput,
    render: (r) => `已导出 ${r.title}（${r.bytes} 字节 MusicXML${r.original ? '，原始文件' : '，由练习谱生成'}）`,
  })
  async exportXml(ctx: z.output<typeof musicPracticeScoreExportXmlInput>) {
    const id = ctx.id.trim();
    const store = this.deps.get('store');
    const state = await store.load();
    const score =
      storedScores(state).find((s) => s.id === id) ?? mergedScores(state).find((s) => (s.id ?? s.title) === id);
    if (!score) throw new Error(`没有找到 ${id}（谱库里没有这一首）`);
    const original = typeof score.musicxml === 'string' && score.musicxml.trim() ? score.musicxml : null;
    // 原始 MusicXML 常常不带速度（识谱时没读到，♩= 是后来手工补进谱库的）：
    // 原样吐回会把速度丢掉，所以在这里按谱库的 bpm 补一条速度标记。
    const xml = ensureTempoInXml(original ?? (await scoreToMusicXml(score)), score.bpm);
    return {
      id: score.id ?? id,
      title: score.title,
      bytes: xml.length,
      original: !!original,
      xml,
    };
  }
}
