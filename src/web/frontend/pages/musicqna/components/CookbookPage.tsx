// Cookbook：标准文档站。左侧多级目录树、中间正文、右侧本页目录。
//
// 正文全部来自 docs/cookbook.ts 的静态数据（Markdown + 少量本地记号），
// 选中页写进 URL 的 ?doc=，刷新 / 分享都能回到同一篇。
import { useSearchParams } from 'react-router-dom';
import DocLayout from './docs/DocLayout';
import { COOKBOOK_DOCS } from '../docs/cookbook';
import { flattenDocs } from '../docs/types';
import type { StageApi } from '../types';

const LEAVES = flattenDocs(COOKBOOK_DOCS);
const FIRST_ID = LEAVES[0]!.id;

export default function CookbookPage({ api }: { api: StageApi }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('doc');
  const activeId = LEAVES.some((leaf) => leaf.id === requested) ? requested! : FIRST_ID;

  const select = (id: string) => setParams({ doc: id });

  return (
    <div className="cookbook-docs">
      <DocLayout nodes={COOKBOOK_DOCS} activeId={activeId} onSelect={select} onPlayNote={(midi) => api.playNote(midi, { ms: 800 })} />
    </div>
  );
}