// 乐理工作台外壳：左侧问题库 + 中间问题页 + 底部可调高度的 88 键钢琴。
// 没有品牌栏/标题栏：进入页面第一行就是问题；所有概念都从同一台琴上长出。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QuestionList from './components/QuestionList';
import QuestionView from './components/QuestionView';
import PianoDock from './components/PianoDock';
import CookbookPage from './components/CookbookPage';
import type { MarkMap } from './components/Piano';
import KeyboardSettings from './settings/KeyboardSettings';
import { DEFAULT_KEYBOARD, loadKeyboard, saveKeyboard } from './settings/keyboard';
import { COOKBOOK_SLUG, QUESTIONS, QUESTION_TAGS, SETTINGS_SLUG, defaultQuestion, findQuestion } from './questions/registry';
import { DEFAULT_TIMBRE, synth, type Timbre } from './audio/synth';
import type { KeyboardConfig, StageApi } from './types';
import './style.css';

export default function MusicPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const question = findQuestion(slug) ?? defaultQuestion();
  const settings = slug === SETTINGS_SLUG;
  const cookbook = slug === COOKBOOK_SLUG;
  const [keyboard, setKeyboard] = useState<KeyboardConfig>(() => loadKeyboard());
  const [marks, setMarks] = useState<MarkMap>({});
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [timbre, setTimbre] = useState<Timbre>(DEFAULT_TIMBRE);
  const [volume, setVolume] = useState(0.55);
  const [lastNote, setLastNote] = useState<number | null>(null);
  const keyHandler = useRef<((midi: number) => void) | null>(null);

  useEffect(() => {
    if (!slug) navigate(`/music/${defaultQuestion().slug}`, { replace: true });
  }, [slug, navigate]);

  useEffect(() => {
    if (slug && slug !== SETTINGS_SLUG && slug !== COOKBOOK_SLUG && !findQuestion(slug)) {
      navigate(`/music/${defaultQuestion().slug}`, { replace: true });
    }
  }, [slug, navigate]);

  useEffect(() => {
    synth.stopAll();
    setPressed(new Set());
    setLastNote(null);
    setMarks({});
    if (settings) document.title = '键盘绑定 · ms-po';
    else if (cookbook) document.title = 'Cookbook · ms-po';
    else document.title = `${question.prompt} · ms-po`;
  }, [question.slug, settings, cookbook, question.prompt]);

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

  const down = useCallback((midi: number) => {
    synth.play(midi, timbre, 0.95);
    setLastNote(midi);
    setPressed((cur) => new Set(cur).add(midi));
    keyHandler.current?.(midi);
  }, [timbre]);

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

  const updateKeyboard = (next: KeyboardConfig) => {
    setKeyboard(next);
    saveKeyboard(next);
  };

  return (
    <div className="lab-page">
      <main className="lab-main">
        <QuestionList
          questions={QUESTIONS}
          activeSlug={settings || cookbook ? '' : question.slug}
          tags={QUESTION_TAGS}
          settingsActive={settings}
          cookbookActive={cookbook}
          onSelect={(next) => navigate(`/music/${next}`)}
          onSettings={() => navigate(`/music/${SETTINGS_SLUG}`)}
          onCookbook={() => navigate(`/music/${COOKBOOK_SLUG}`)}
        />
        <section className="lab-work">
          {settings ? (
            <KeyboardSettings
              config={keyboard}
              onChange={updateKeyboard}
              onReset={() => updateKeyboard({ ...DEFAULT_KEYBOARD, keys: [...DEFAULT_KEYBOARD.keys] })}
            />
          ) : cookbook ? (
            <CookbookPage api={stageApi} />
          ) : (
            <QuestionView question={question} api={stageApi} />
          )}
        </section>
      </main>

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
    </div>
  );
}
