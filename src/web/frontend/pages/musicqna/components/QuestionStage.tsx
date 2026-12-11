// 单题页（#/musicqna/<slug>）：‹ 问题库 + 题目 + 钢琴，一题一页。
//
// 页面里没有「上一题 / 下一题」的切换条：这一屏只讲一件事。
// 所有概念都从同一台琴上长出，钢琴固定在底部；键盘设置在内层页 /music-keys。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import InnerTop from '../../../components/inner-top';
import PianoDock from '../../../components/piano/PianoDock';
import CookbookPage from './CookbookPage';
import QuestionView from './QuestionView';
import { loadKeyboard } from '../../../components/piano/keyboard';
import { DEFAULT_TIMBRE, synth, type Timbre } from '../../../components/piano/synth';
import type { MarkMap } from '../../../components/piano';
import type { QuestionSpec, StageApi } from '../types';

export default function QuestionStage({ question, cookbook }: { question?: QuestionSpec; cookbook: boolean }) {
  const { pathname } = useLocation();
  const [keyboard] = useState(() => loadKeyboard());
  const [marks, setMarks] = useState<MarkMap>({});
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [timbre, setTimbre] = useState<Timbre>(DEFAULT_TIMBRE);
  const [volume, setVolume] = useState(0.55);
  const [lastNote, setLastNote] = useState<number | null>(null);
  const keyHandler = useRef<((midi: number) => void) | null>(null);

  const title = cookbook ? 'Cookbook' : question?.prompt ?? '';

  useEffect(() => {
    synth.stopAll();
    setPressed(new Set());
    setLastNote(null);
    // 题目页的批注由 QuestionView / 舞台自己铺；这里再清一次会覆盖它们
    // （父级 effect 在子组件之后执行）。只有离开题目页时才需要清空钢琴。
    if (cookbook || !question) setMarks({});
    document.title = `${title} · ms-po`;
  }, [title, cookbook, question]);

  const playNote = useCallback(
    (midi: number, opts?: { ms?: number; velocity?: number; timbre?: Timbre }) => {
      synth.play(midi, opts?.timbre ?? timbre, opts?.velocity ?? 0.9);
      setLastNote(midi);
      setPressed((cur) => new Set(cur).add(midi));
      window.setTimeout(() => {
        synth.stop(midi);
        setPressed((cur) => {
          const next = new Set(cur);
          next.delete(midi);
          return next;
        });
      }, opts?.ms ?? 520);
    },
    [timbre],
  );

  const down = useCallback(
    (midi: number) => {
      synth.play(midi, timbre, 0.95);
      setLastNote(midi);
      setPressed((cur) => new Set(cur).add(midi));
      keyHandler.current?.(midi);
    },
    [timbre],
  );

  const up = useCallback((midi: number) => {
    synth.stop(midi);
    setPressed((cur) => {
      const next = new Set(cur);
      next.delete(midi);
      return next;
    });
  }, []);

  const stageApi: StageApi = useMemo(
    () => ({
      setMarks,
      setKeyHandler: (fn) => {
        keyHandler.current = fn;
      },
      playNote,
      tick: (accent) => synth.tick(accent),
      pressed,
      lastNote,
    }),
    [lastNote, playNote, pressed],
  );

  return (
    <div className="lab-page">
      <InnerTop backTo="/musicqna" backLabel="问题库" keysFrom={pathname} />

      {cookbook ? (
        // 手册是独立文档站（VitePress），整屏交给它——不是一题一页，也就不挂钢琴
        <main className="cb-main">
          <CookbookPage />
        </main>
      ) : (
        <main className="lab-main">
          <section className="lab-work">{question ? <QuestionView question={question} api={stageApi} /> : null}</section>
        </main>
      )}

      {cookbook ? null : (
        <PianoDock
          marks={marks}
          pressed={pressed}
          onDown={down}
          onUp={up}
          keyboard={keyboard}
          timbre={timbre}
          setTimbre={setTimbre}
          volume={volume}
          setVolume={(v) => {
            setVolume(v);
            synth.setVolume(v);
          }}
        />
      )}
    </div>
  );
}
