// 谱库读取：曲目库页与单曲目练习页共用同一份列表。
// 后端只存谱子（music-practice.score.*）；进度 / 速度 / 循环都在前端（见 storage.ts）。
import { useCallback, useEffect, useState } from 'react';
import type { PracticeScore } from '../../../../modules/music-practice/schemas.js';
import { listScores } from './api';

export type ScoreStore = {
  scores: PracticeScore[];
  /** 真正落盘在 store 里的 id（内置示例不在其中，所以不能删） */
  storedIds: string[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
};

export function useScores(): ScoreStore {
  const [scores, setScores] = useState<PracticeScore[]>([]);
  const [storedIds, setStoredIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const r = await listScores();
      setScores(r.scores);
      setStoredIds(r.storedIds);
      setError('');
    } catch (e) {
      setError(`读不到练习谱：${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { scores, storedIds, loading, error, refresh };
}
