// 乐理工作台：全屏页。上面是模块（视角），下面永远是一台 88 键钢琴。
// 数据双源：讲解文案走 /api/music/content（CLI 可改），乐理定义走本地 theory.ts（确定、可测）。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Piano, { type MarkMap } from './components/Piano';
import ScalesPanel from './panels/ScalesPanel';
import ChordsPanel from './panels/ChordsPanel';
import IntervalsPanel from './panels/IntervalsPanel';
import RhythmPanel from './panels/RhythmPanel';
import KeysPanel from './panels/KeysPanel';
import TimbrePanel from './panels/TimbrePanel';
import QuizPanel from './panels/QuizPanel';
import type { PanelApi } from './ui';
import { synth, DEFAULT_TIMBRE, TIMBRES, type Timbre } from './audio/synth';
import { noteName, freqOf } from './theory';
import { api } from '../../api/client.js';
import './style.css';

const DEFAULT_CONTENT: Record<string, string> = {
  'site.subtitle': '一台 88 键钢琴，七种乐理视角：音阶、和弦、音程、节奏、调性、音色、验证。',
};

type ModuleId = 'scales' | 'chords' | 'intervals' | 'rhythm' | 'keys' | 'timbre' | 'quiz';

const MODULES: { id: ModuleId; n: string; name: string; en: string }[] = [
  { id: 'scales', n: '01', name: '音阶', en: 'SCALES' },
  { id: 'chords', n: '02', name: '和弦', en: 'CHORDS' },
  { id: 'intervals', n: '03', name: '音程', en: 'INTERVALS' },
  { id: 'rhythm', n: '04', name: '节奏', en: 'RHYTHM' },
  { id: 'keys', n: '05', name: '调性', en: 'KEYS' },
  { id: 'timbre', n: '06', name: '音色', en: 'TIMBRE' },
  { id: 'quiz', n: '07', name: '验证', en: 'CHECK' },
];

export default function MusicPage() {
  const [search, setSearch] = useSearchParams();
  const raw = search.get('m') ?? 'scales';
  const mod = (MODULES.some((m) => m.id === raw) ? raw : 'scales') as ModuleId;
  const [marks, setMarks] = useState<MarkMap>({});
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [timbre, setTimbre] = useState<Timbre>(DEFAULT_TIMBRE);
  const [lastNote, setLastNote] = useState<number | null>(null);
  const [baseOctave, setBaseOctave] = useState(3);
  const [volume, setVolume] = useState(0.55);
  const [content, setContent] = useState<Record<string, string>>(DEFAULT_CONTENT);
  const keyHandler = useRef<((midi: number) => void) | null>(null);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api<{ content: Record<string, string> }>('/api/music/content')
        .then((r) => {
          if (!stop) setContent({ ...DEFAULT_CONTENT, ...r.content });
        })
        .catch(() => {
          if (!stop) setContent((cur) => ({ ...DEFAULT_CONTENT, ...cur }));
        });
    load();
    const timer = window.setInterval(load, 8000); // CLI 改了文案，面板最多 8s 跟上
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);

  const playNote = useCallback(
    (midi: number, opts?: { velocity?: number; ms?: number }) => {
      synth.play(midi, timbre, opts?.velocity ?? 0.9);
      setLastNote(midi);
      setPressed((cur) => new Set(cur).add(midi));
      window.setTimeout(() => {
        synth.stop(midi);
        setPressed((cur) => {
          const next = new Set(cur);
          next.delete(midi);
          return next;
        });
      }, opts?.ms ?? 500);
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

  const panelApi: PanelApi = useMemo(
    () => ({
      setMarks,
      setKeyHandler: (fn) => {
        keyHandler.current = fn;
      },
      playNote,
      stopNote: (midi) => synth.stop(midi),
      tick: (accent) => synth.tick(accent),
      pressed,
      lastNote,
      timbre,
      content,
    }),
    [content, lastNote, playNote, pressed, timbre],
  );

  const switchModule = (id: ModuleId) => {
    synth.stopAll();
    setPressed(new Set());
    setSearch({ m: id }, { replace: true });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= MODULES.length) switchModule(MODULES[n - 1]!.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="music-page">
      <header className="mp-head">
        <div className="mp-brand">
          <div className="mp-logo">♪</div>
          <div>
            <div className="mp-name">MUSIC · PIANO</div>
            <div className="mp-sub">{content['site.subtitle']}</div>
          </div>
        </div>
        <nav className="mp-tabs">
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mp-tab${mod === m.id ? ' on' : ''}`}
              onClick={() => switchModule(m.id)}
            >
              <span className="mp-tab-n">{m.n}</span>
              <span className="mp-tab-name">{m.name}</span>
              <span className="mp-tab-en">{m.en}</span>
            </button>
          ))}
        </nav>
        <div className="mp-readout">
          <div className="mp-note">{lastNote !== null ? noteName(lastNote) : '—'}</div>
          <div className="mp-freq">{lastNote !== null ? `${freqOf(lastNote).toFixed(1)} Hz` : '按一个键'}</div>
        </div>
      </header>

      <main className="mp-main">
        {mod === 'scales' && <ScalesPanel api={panelApi} />}
        {mod === 'chords' && <ChordsPanel api={panelApi} />}
        {mod === 'intervals' && <IntervalsPanel api={panelApi} />}
        {mod === 'rhythm' && <RhythmPanel api={panelApi} />}
        {mod === 'keys' && <KeysPanel api={panelApi} />}
        {mod === 'timbre' && <TimbrePanel api={panelApi} timbre={timbre} setTimbre={setTimbre} />}
        {mod === 'quiz' && <QuizPanel api={panelApi} />}
      </main>

      <section className="mp-bottom">
        <div className="mp-toolbar">
          <div className="mp-tb-left">
            <span className="mp-kicker">INSTRUMENT</span>
            <span className="mp-hint">z s x d c v g b h n j m = {baseOctave} 八度 12 半音</span>
          </div>
          <div className="mp-tb-right">
            <div className="mp-oct">
              <button type="button" className="mini-wide" onClick={() => setBaseOctave((o) => Math.max(0, o - 1))}>－8ve</button>
              <b>{baseOctave}</b>
              <button type="button" className="mini-wide" onClick={() => setBaseOctave((o) => Math.min(7, o + 1))}>＋8ve</button>
            </div>
            <select
              className="mp-select"
              value={timbre.id}
              onChange={(e) => {
                const t = TIMBRES.find((x) => x.id === e.target.value);
                if (t) setTimbre(t);
              }}
            >
              {TIMBRES.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <label className="mp-vol">
              <span>VOL</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  synth.setVolume(v);
                }}
              />
            </label>
            <span className="mp-hint dim">{content['footer.hint']}</span>
          </div>
        </div>
        <Piano marks={marks} pressed={pressed} onDown={down} onUp={up} baseOctave={baseOctave} />
      </section>
    </div>
  );
}
