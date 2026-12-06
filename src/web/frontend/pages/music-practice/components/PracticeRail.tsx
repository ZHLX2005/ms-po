// 练习页右侧的现场面板：把「现在在哪 / 练得怎样 / 分句与循环 / 谱面档案」并成一列。
//
// 它和谱面、控制条读的是同一份引擎状态——所以在谱上点一下、拖动进度条、
// 按 A/B，这一列的数字与高亮会同时跟着变（区域之间是联动的，不是四张互不相干的卡片）。
import { CircleOff, Flag, Repeat, Repeat1, X } from 'lucide-react';
import { TIMBRES, type Timbre } from '../../../components/piano/synth';
import { eventIndexAt, measureIndexAt, measureRangeLabel, positionOf, type PracticeTimeline } from '../model';
import type { LoopMark, LoopRange } from '../loop';
import type { ScoreProfile } from '../profile';
import type { FollowMode, LoopMode } from '../storage';

type Props = {
  tl: PracticeTimeline;
  profile: ScoreProfile | null;
  pos: number;
  playing: boolean;
  mode: FollowMode;
  loop: LoopMode;
  loopA: number;
  loopB: number;
  loopMark: LoopMark;
  loopRange: LoopRange | null;
  hits: number;
  misses: number;
  loops: number;
  onSeek: (beat: number) => void;
  onPhrase: (index: number) => void;
  onLoop: (m: LoopMode) => void;
  onAnchor: (which: 'a' | 'b') => void;
  onClearAB: () => void;
  timbre: Timbre;
  setTimbre: (t: Timbre) => void;
  volume: number;
  setVolume: (v: number) => void;
  laneOpen: boolean;
  onLaneToggle: () => void;
};

function names(tl: PracticeTimeline, eventIndex: number): string {
  const e = tl.events[eventIndex];
  if (!e || e.rest || !e.pitches.length) return '休止';
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of e.pitches) {
    const key = `${p.name}${p.hand}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p.name);
  }
  return out.join(' · ');
}

export default function PracticeRail(p: Props) {
  const { tl, pos } = p;
  const at = positionOf(tl, pos);
  const cur = eventIndexAt(tl, pos);
  const progress = Math.round((pos / Math.max(tl.totalBeats, 1e-6)) * 100);
  const abSpan = p.loopMark === 'both' ? Math.max(0, p.loopB - p.loopA) : 0;
  const phrase = tl.phrases[at.phrase];

  return (
    <aside className="rail" aria-label="练习现场">
      <section className="rail-sec">
        <h2 className="rail-h">现在</h2>
        <div className="rail-now">
          <span className="rail-measure">
            第 <b>{at.measure + 1}</b> 小节
          </span>
          <span className="rail-beat">第 {at.beatInMeasure} 拍</span>
        </div>
        <div className="rail-progress" title={`全曲 ${progress}%`}>
          <i style={{ width: `${progress}%` }} />
        </div>
        <dl className="rail-notes">
          <div>
            <dt>当前</dt>
            <dd>{names(tl, cur)}</dd>
          </div>
          <div>
            <dt>下一音</dt>
            <dd className="dim">{names(tl, cur + 1)}</dd>
          </div>
          <div>
            <dt>分句</dt>
            <dd>{phrase?.name ?? '—'}</dd>
          </div>
        </dl>
        <div className="rail-stats">
          <span>
            进度 <b>{progress}%</b>
          </span>
          <span>
            音 <b>{Math.max(0, at.event) + 1}</b>/{tl.events.length}
          </span>
          {p.mode === 'follow' ? (
            <>
              <span>
                对 <b>{p.hits}</b>
              </span>
              <span>
                错 <b>{p.misses}</b>
              </span>
            </>
          ) : null}
          {p.loops ? <span>循环 <b>{p.loops}</b> 次</span> : null}
        </div>
      </section>

      <section className="rail-sec">
        <h2 className="rail-h">钢琴</h2>
        <div className="rail-piano">
          <label className="rail-piano-row">
            <span>音色</span>
            <select
              className="rail-select"
              value={p.timbre.id}
              onChange={(e) => {
                const next = TIMBRES.find((t) => t.id === e.target.value);
                if (next) p.setTimbre(next);
              }}
              aria-label="钢琴音色"
            >
              {TIMBRES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="rail-piano-row">
            <span>音量</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={p.volume}
              onChange={(e) => p.setVolume(Number(e.target.value))}
              aria-label="钢琴音量"
            />
            <b>{Math.round(p.volume * 100)}</b>
          </label>
          <button
            type="button"
            className={`rail-switch${p.laneOpen ? ' on' : ''}`}
            onClick={p.onLaneToggle}
            aria-pressed={p.laneOpen}
            title="下落音符轨道：关掉后钢琴上方不占高度"
          >
            <span className="rail-switch-dot" />
            下落音符
            <em>{p.laneOpen ? '开' : '关'}</em>
          </button>
        </div>
      </section>

      <section className="rail-sec">
        <h2 className="rail-h">
          分句 <em>{tl.phrases.length}</em>
        </h2>
        <div className="rail-phrases">
          {tl.phrases.map((ph) => (
            <button
              key={ph.index}
              type="button"
              className={`rail-phrase${ph.index === at.phrase ? ' on' : ''}`}
              onClick={() => p.onPhrase(ph.index)}
              title={`跳到第 ${ph.from + 1} 小节`}
            >
              <span>{ph.name}</span>
              <small>
                {ph.from + 1}–{ph.to} 小节
              </small>
            </button>
          ))}
        </div>
      </section>

      <section className="rail-sec">
        <h2 className="rail-h">
          循环 <em>{p.playing ? '进行中' : '待命'}</em>
        </h2>
        <div className="rail-seg" role="group" aria-label="循环模式">
          <button type="button" className={p.loop === 'off' ? 'on' : ''} onClick={() => p.onLoop('off')}>
            <CircleOff size={14} /> 不循环
          </button>
          <button type="button" className={p.loop === 'phrase' ? 'on' : ''} onClick={() => p.onLoop('phrase')} title="弹到句尾回到句首">
            <Repeat size={14} /> 本句
          </button>
          <button type="button" className={p.loop === 'ab' ? 'on' : ''} onClick={() => p.onLoop('ab')} title="在 A 与 B 之间反复">
            <Repeat1 size={14} /> A–B
          </button>
        </div>

        {p.loop === 'ab' ? (
          <div className="rail-ab">
            <div className="rail-ab-row">
              <span className="rail-ab-tag a">A</span>
              <span className="rail-ab-val">{p.loopMark === 'a' || p.loopMark === 'both' ? `第 ${measureIndexAt(tl, p.loopA) + 1} 小节` : '未设'}</span>
              <button type="button" className="rail-mini" onClick={() => p.onAnchor('a')} title="把当前位置记为 A（[ 键）">
                <Flag size={12} /> 设为 A
              </button>
            </div>
            <div className="rail-ab-row">
              <span className="rail-ab-tag b">B</span>
              <span className="rail-ab-val">{p.loopMark === 'b' || p.loopMark === 'both' ? `第 ${measureIndexAt(tl, p.loopB) + 1} 小节` : '未设'}</span>
              <button type="button" className="rail-mini" onClick={() => p.onAnchor('b')} title="把当前位置记为 B（] 键）">
                <Flag size={12} /> 设为 B
              </button>
            </div>
            {p.loopMark === 'both' ? (
              <p className="rail-loopnow">
                区间 <b>{measureRangeLabel(tl, p.loopA, p.loopB)}</b> · {abSpan.toFixed(0)} 拍
                <button type="button" className="rail-mini" onClick={p.onClearAB}>
                  <X size={12} /> 清除
                </button>
              </p>
            ) : (
              <p className="rail-hint">
                {p.loopMark === 'none'
                  ? '两个落点都设过之后才开始循环；A、B 不分先后，落点会吸到最近的音符上。'
                  : `${p.loopMark === 'a' ? '已设 A' : '已设 B'}，把位置挪开至少一拍再设另一个落点。`}
              </p>
            )}
          </div>
        ) : p.loop === 'phrase' && phrase ? (
          <p className="rail-hint">
            当前句 <b>{phrase.name}</b>（第 {phrase.from + 1}–{phrase.to} 小节）会一直重复，直到你换句或关掉循环。
          </p>
        ) : (
          <p className="rail-hint">循环关着：播放会一路走到曲尾停住。开启本句或 A–B 后，越过终点自动回到起点。</p>
        )}

        {p.loopRange && p.loop === 'phrase' ? (
          <p className="rail-loopnow">区间 {measureRangeLabel(tl, p.loopRange.a, p.loopRange.b)}</p>
        ) : null}
      </section>

      <section className="rail-sec rail-facts">
        <h2 className="rail-h">谱面档案</h2>
        {tl.score.subtitle ? <p className="rail-sub">{tl.score.subtitle}</p> : null}
        <dl>
          {(p.profile?.facts ?? []).map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
        {tl.score.note ? <p className="rail-note">{tl.score.note}</p> : null}
      </section>
    </aside>
  );
}