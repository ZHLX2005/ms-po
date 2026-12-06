// 单曲目练习页（#/music-practice/<id>）：整屏分区 —— 谱面 / 现场面板 / 钢琴，控制条悬浮其上。
//
// 上一页是曲目库；这一页没有任何「换一首」的控件——换曲只有一条路：回曲目库再点开。
// 版式上不再有卡片：谱面直接铺在纸面上，右侧是一列信息，二者之间的分隔线可以拖；
// 控制条是可拖动、可收起、可整条隐藏的悬浮工具条——看不见它的时候，屏幕全是谱与琴。
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Group, Panel, Separator, useDefaultLayout, usePanelRef } from 'react-resizable-panels';
import { Eye, EyeOff, Maximize2, PanelRight, Rows3 } from 'lucide-react';
import InnerTop from '../../../components/inner-top';
import PianoDock, { readLaneOpenPref } from '../../../components/piano/PianoDock';
import { loadKeyboard } from '../../../components/piano/keyboard';
import { DEFAULT_TIMBRE, synth, type Timbre } from '../../../components/piano/synth';
import type { MarkMap } from '../../../components/piano';
import type { PracticeScore } from '../../../../../modules/music-practice/schemas.js';
import { buildTimeline } from '../model';
import { describeScore } from '../profile';
import type { StaffView } from '../storage';
import { usePracticeEngine, type EngineAudio } from '../usePracticeEngine';
import PracticeStaff from './PracticeStaff';
import PracticeRail from './PracticeRail';
import PracticeRoll, { OverlaySlot } from './PracticeRoll';
import FloatingTransport from './FloatingTransport';

type BarState = 'float' | 'pill' | 'hidden';
const BAR_KEY = 'ms-po.practice.bar.v1';
const PANEL_IDS = ['score', 'rail'];

function readBar(): BarState {
  try {
    const v = localStorage.getItem(BAR_KEY);
    return v === 'pill' || v === 'hidden' ? v : 'float';
  } catch {
    return 'float';
  }
}

export default function PracticeStage({ id, scores, loading }: { id: string; scores: PracticeScore[]; loading: boolean }) {
  const { pathname } = useLocation();
  const score = useMemo(() => scores.find((s) => (s.id ?? s.title) === id), [scores, id]);
  const tl = useMemo(() => (score ? buildTimeline(score) : null), [score]);
  // 谱面档案：把时间轴算成「这一份谱子该有的标准信息」，换谱子自动跟着变
  const profile = useMemo(() => (tl ? describeScore(tl) : null), [tl]);

  const [keyboard] = useState(() => loadKeyboard());
  const [marks, setMarks] = useState<MarkMap>({});
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [timbre, setTimbre] = useState<Timbre>(DEFAULT_TIMBRE);
  const [volume, setVolume] = useState(0.55);
  // 下落音符开关：控件在右侧「钢琴」栏里，钢琴坞自身不再占一条工具条
  const [laneOpen, setLaneOpen] = useState(readLaneOpenPref);

  // 音频边界：引擎只管「什么时候响」，怎么响（音色 / 高亮 / 松键）留在页面里
  const audioRef = useRef<EngineAudio>({
    playNote: () => {},
    tick: () => {},
    stopAll: () => {},
  });
  audioRef.current = {
    playNote: (midi, opts) => {
      synth.play(midi, timbre, opts?.velocity ?? 0.9);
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
    tick: (accent) => synth.tick(accent),
    stopAll: () => synth.stopAll(),
  };

  const engine = usePracticeEngine(tl, audioRef);
  const { prefs, playing, pos, currentEvent, loopRange } = engine;

  const [bar, setBar] = useState<BarState>(readBar);
  useEffect(() => {
    try {
      localStorage.setItem(BAR_KEY, bar);
    } catch {
      /* ignore */
    }
  }, [bar]);

  // 展开的控制条闲置 2.6 秒自动收成小胶囊：鼠标停在上面时不收，谱面与钢琴的视野优先。
  const idleTimer = useRef<number | null>(null);
  const holdBar = useCallback(() => {
    if (idleTimer.current) window.clearTimeout(idleTimer.current);
    idleTimer.current = null;
  }, []);
  const armBar = useCallback(() => {
    holdBar();
    if (bar !== 'float') return;
    idleTimer.current = window.setTimeout(() => {
      const barEl = document.querySelector('[data-testid="practice-toolbar"]');
      // 焦点还在工具条里（Tab / 读屏用户）就不收，别把正在操作的按钮卸载掉
      if (barEl && barEl.contains(document.activeElement)) {
        armBar();
        return;
      }
      setBar((b) => (b === 'float' ? 'pill' : b));
    }, 2600);
  }, [bar, holdBar]);
  useEffect(() => {
    armBar();
    return holdBar;
  }, [armBar, holdBar]);

  // 左右两栏的宽度记忆交给库：不用自己写 localStorage
  const layoutStore = typeof localStorage === 'undefined' ? undefined : localStorage;
  const saved = useDefaultLayout({ id: 'ms-po.practice.panels.v1', storage: layoutStore, panelIds: PANEL_IDS });
  const railRef = usePanelRef();
  const [railOpen, setRailOpen] = useState(true);
  const toggleRail = useCallback(() => {
    const r = railRef.current;
    if (!r) return;
    if (railOpen) r.collapse();
    else r.expand();
    setRailOpen(!railOpen);
  }, [railOpen, railRef]);

  // 钢琴批注：当前音高亮（带指法），下一个音淡化
  useEffect(() => {
    if (!tl) {
      setMarks({});
      return;
    }
    const m: MarkMap = {};
    for (const p of tl.events[currentEvent]?.pitches ?? []) {
      m[p.midi] = { label: p.finger ? String(p.finger) : p.name, sub: p.name, tone: 'root', dot: true };
    }
    for (const p of tl.events[currentEvent + 1]?.pitches ?? []) {
      if (!(p.midi in m)) m[p.midi] = { label: p.finger ? String(p.finger) : undefined, sub: p.name, tone: 'dim', dot: true };
    }
    setMarks(m);
  }, [tl, currentEvent]);

  // 播放控制快捷键（弹琴的键位由 PianoDock 处理；字母键避开默认钢琴键 z s x d c v …）
  // 处理函数读 ref 而不是直接闭包 engine：播放时 pos 每帧更新都会重渲染，
  // 写在依赖里等于每帧摘挂一次键盘监听。
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const eng = engineRef.current;
      const p = prefsRef.current;
      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (!e.repeat) eng.toggle();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          eng.step(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          eng.step(1);
          break;
        case 'Home':
          e.preventDefault();
          eng.restart();
          break;
        case 'KeyL':
          eng.setLoop(p.loop === 'off' ? 'phrase' : p.loop === 'phrase' ? 'ab' : 'off');
          break;
        case 'KeyO':
          eng.setView(p.view === 'fit' ? 'line' : 'fit');
          break;
        case 'KeyT':
          setBar((b) => (b === 'hidden' ? 'float' : 'hidden'));
          break;
        case 'BracketLeft':
          eng.setAnchor('a');
          break;
        case 'BracketRight':
          eng.setAnchor('b');
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const down = useCallback(
    (midi: number) => {
      synth.play(midi, timbre, 0.95);
      setPressed((cur) => new Set(cur).add(midi));
      engine.press(midi);
    },
    [timbre, engine],
  );

  const up = useCallback((midi: number) => {
    synth.stop(midi);
    setPressed((cur) => {
      const next = new Set(cur);
      next.delete(midi);
      return next;
    });
  }, []);

  if (!tl) {
    return (
      <div className="lab-page">
        <InnerTop backTo="/music-practice" backLabel="曲目库" />
        <main className="lab-main">
          <section className="lab-work">
            <div className="pp-empty">
              <b>{loading ? '读取中…' : '找不到这首谱子'}</b>
              <p>
                {loading
                  ? '谱库还在读。'
                  : '它可能已经被删掉，或者链接里的 id 写错了。回曲目库看看现在有哪些谱子。'}
              </p>
              <Link className="q-btn" to="/music-practice">
                回曲目库
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const viewBtn = (view: StaffView, icon: ReactNode, label: string) => (
    <button
      type="button"
      className={`practice-topbtn${prefs.view === view ? ' on' : ''}`}
      onClick={() => engine.setView(view)}
      title={label}
      aria-label={label}
      aria-pressed={prefs.view === view}
    >
      {icon}
    </button>
  );

  return (
    <div className="lab-page">
      <InnerTop
        backTo="/music-practice"
        backLabel="曲目库"
        keysFrom={pathname}
        title={tl.title}
        meta={profile?.basics}
        actions={
          <div className="practice-top-actions">
            <div className="practice-topseg" role="group" aria-label="显示模式">
              {viewBtn('fit', <Maximize2 size={14} />, '整谱：按宽度铺满，谱太长时纵向滚动（O 切换）')}
              {viewBtn('line', <Rows3 size={14} />, '单行：放大当前行（O 切换）')}
            </div>
            <button
              type="button"
              className={`practice-topbtn${railOpen ? ' on' : ''}`}
              onClick={toggleRail}
              title={railOpen ? '收起右侧面板' : '展开右侧面板'}
              aria-label="显示或隐藏右侧面板"
            >
              <PanelRight size={14} />
            </button>
            <button
              type="button"
              className={`practice-topbtn${bar !== 'hidden' ? ' on' : ''}`}
              onClick={() => setBar(bar === 'hidden' ? 'float' : 'hidden')}
              title="显示 / 隐藏控制条（T）"
              aria-label="显示或隐藏控制条"
            >
              {bar === 'hidden' ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        }
      />

      <main className="lab-main practice-main">
        <Group
          className="practice-ws"
          orientation="horizontal"
          defaultLayout={saved.defaultLayout}
          onLayoutChanged={saved.onLayoutChanged}
          resizeTargetMinimumSize={{ coarse: 18, fine: 8 }}
        >
          <Panel id="score" minSize="34" className="practice-panel practice-panel--score">
            <PracticeStaff
              tl={tl}
              pos={pos}
              currentEvent={currentEvent}
              loopRange={loopRange}
              ab={
                prefs.loop === 'ab'
                  ? {
                      a: prefs.loopMark === 'a' || prefs.loopMark === 'both' ? prefs.loopA : null,
                      b: prefs.loopMark === 'b' || prefs.loopMark === 'both' ? prefs.loopB : null,
                    }
                  : null
              }
              view={prefs.view}
              onSeek={engine.seek}
            />
          </Panel>
          <Separator className="practice-sep" aria-label="拖动调整谱面与信息栏的宽度" />
          <Panel
            id="rail"
            minSize="228px"
            defaultSize="288px"
            collapsible
            collapsedSize="0px"
            panelRef={railRef}
            className="practice-panel practice-panel--rail"
            onResize={(s) => setRailOpen(s.asPercentage > 1)}
          >
            <PracticeRail
              tl={tl}
              profile={profile}
              pos={pos}
              playing={playing}
              mode={prefs.mode}
              loop={prefs.loop}
              loopA={prefs.loopA}
              loopB={prefs.loopB}
              loopMark={prefs.loopMark ?? 'none'}
              loopRange={loopRange}
              hits={engine.hits}
              misses={engine.misses}
              loops={engine.loops}
              onSeek={engine.seek}
              onPhrase={(i) => {
                const ph = tl.phrases[i];
                if (ph) engine.seek(ph.start);
              }}
              onLoop={engine.setLoop}
              onAnchor={engine.setAnchor}
              onClearAB={engine.clearAB}
              timbre={timbre}
              setTimbre={setTimbre}
              volume={volume}
              setVolume={(v) => {
                setVolume(v);
                synth.setVolume(v);
              }}
              laneOpen={laneOpen}
              onLaneToggle={() => setLaneOpen((v) => !v)}
            />
          </Panel>
        </Group>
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
        showKeys={false}
        lane
        hideTools
        laneOpen={laneOpen}
        onLaneOpenChange={setLaneOpen}
      />

      {bar !== 'hidden' ? (
        <FloatingTransport
          tl={tl}
          pos={pos}
          playing={playing}
          mode={prefs.mode}
          loop={prefs.loop}
          loopA={prefs.loopA}
          loopB={prefs.loopB}
          loopMark={prefs.loopMark ?? 'none'}
          rate={prefs.rate}
          metronome={prefs.metronome}
          view={prefs.view}
          hits={engine.hits}
          misses={engine.misses}
          loops={engine.loops}
          loopRange={loopRange}
          collapsed={bar === 'pill'}
          onPlayPause={engine.toggle}
          onRestart={engine.restart}
          onStep={engine.step}
          onSeek={engine.seek}
          onMode={engine.setMode}
          onLoop={engine.setLoop}
          onAnchor={engine.setAnchor}
          onClearAB={engine.clearAB}
          onRate={engine.setRate}
          onMetronome={engine.setMetronome}
          onView={engine.setView}
          onCollapse={() => setBar(bar === 'pill' ? 'float' : 'pill')}
          onHide={() => setBar('hidden')}
          onEngage={holdBar}
          onIdle={armBar}
        />
      ) : (
        <button type="button" className="practice-bar-ghost" onClick={() => setBar('float')} title="显示控制条（T）">
          <Eye size={14} /> 控制条
        </button>
      )}

      <OverlaySlot>
        <PracticeRoll tl={tl} pos={pos} currentEvent={currentEvent} />
      </OverlaySlot>
    </div>
  );
}