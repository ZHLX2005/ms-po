// 跟手练习页的 action 调用收口：全部走生成的 apiclient（music-practice.score.*）。
// 后端只做「关键存储」：谱子的读 / 写 / 删，练习进度、速度、循环都留在前端。
import { api } from '../../api/client';
import { createApiClient, type Transport } from '../../api/client.generated';
import type { PracticeScore } from '../../../../modules/music-practice/schemas.js';

const request: Transport['request'] = (method, path, body) => api(path, { method, body });
const client = createApiClient({ request });

export type ScoreListResult = { scores: PracticeScore[]; storedIds: string[] };

export async function listScores(): Promise<ScoreListResult> {
  const r = await client.list();
  return { scores: r.scores, storedIds: r.storedIds };
}

export async function saveScore(score: unknown) {
  return client.save({ score });
}

export async function deleteScore(id: string) {
  return client.delete({ id });
}

/** 导入 MusicXML 为练习谱（落盘 + 保留原始 XML）。 */
export async function importMusicXml(xml: string, opts?: { id?: string; title?: string; source?: string }) {
  return client.importXml({ xml, ...opts });
}

/** 导出练习谱为 MusicXML 4.0。 */
export async function exportMusicXml(id: string) {
  return client.exportXml({ id });
}
