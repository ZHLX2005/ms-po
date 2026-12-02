// Cookbook：一张纯文本速查页，把「键盘、五线谱、题库、CLI、排查」压成一页。
// 不是教程章节，而是随手可查的配方；所有音名都可以点一下直接在钢琴上试听。
import { useRef, type ReactNode } from 'react';
import { noteName } from '../theory';
import { midiOfStep, stepLabel } from '../staff';
import type { StageApi } from '../types';

const KEY_ROWS = [
  ['z', 'C'], ['s', 'C♯'], ['x', 'D'], ['d', 'D♯'], ['c', 'E'], ['v', 'F'],
  ['g', 'F♯'], ['b', 'G'], ['h', 'G♯'], ['n', 'A'], ['j', 'A♯'], ['m', 'B'],
] as const;

const SNIPPET = `{
  slug: 'my-new-question',
  prompt: '为什么属七和弦要解决到主和弦？',
  tags: ['和弦', '调性'],
  visual: 'roll',
  intro: '三全音的张力需要一个落点。',
  steps: [
    { label: 'G7', notes: [{ midi: 55, role: 'R' }, { midi: 59, role: '3' },
      { midi: 62, role: '5' }, { midi: 65, role: '♭7' }], duration: 900 },
    { label: 'C', notes: [{ midi: 48, role: 'R' }, { midi: 52, role: '3' },
      { midi: 55, role: '5' }], duration: 900 },
  ],
  facts: ['B 与 F 的三全音向内 / 向外解决。'],
}`;

function NoteChip({ midi, api }: { midi: number; api: StageApi }) {
  return (
    <button type="button" className="cb-note" onClick={() => api.playNote(midi, { ms: 800 })} title={`试听 ${noteName(midi)}`}>
      {noteName(midi)}
    </button>
  );
}

function Section({ id, title, kicker, children }: { id: string; title: string; kicker: string; children: ReactNode }) {
  return (
    <section className="cb-block" id={`cb-${id}`}>
      <div className="cb-block-head">
        <span className="cb-kicker">{kicker}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function CookbookPage({ api }: { api: StageApi }) {
  const root = useRef<HTMLDivElement>(null);
  const jump = (id: string) => root.current?.querySelector(`#cb-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="cookbook" ref={root}>
      <div className="cb-head">
        <h1>Cookbook · 乐理工作台速查</h1>
        <p>一页纸的配方：怎么弹、怎么看谱、怎么加题、怎么排错。所有音名都可以点。</p>
        <div className="cb-jumps">
          {[
            ['keys', '键盘'],
            ['staff', '五线谱'],
            ['add', '加题'],
            ['cli', 'CLI'],
            ['debug', '排查'],
          ].map(([id, label]) => (
            <button type="button" key={id} onClick={() => jump(id)}>{label}</button>
          ))}
        </div>
      </div>

      <Section id="keys" title="键盘与钢琴" kicker="01 · 三分钟上手">
        <p>
          主行 12 个键对应一个八度，从 <NoteChip midi={60} api={api} /> 开始：<kbd>z</kbd> <kbd>s</kbd> <kbd>x</kbd>{' '}
          <kbd>d</kbd> <kbd>c</kbd> <kbd>v</kbd> <kbd>g</kbd> <kbd>b</kbd> <kbd>h</kbd> <kbd>n</kbd> <kbd>j</kbd>{' '}
          <kbd>m</kbd>。按住 <kbd>Shift</kbd> 再按同一个键，得到它上方最近的键（黑键优先）。
        </p>
        <div className="cb-keyrow">
          {KEY_ROWS.map(([k, name]) => (
            <span key={k}><kbd>{k.toUpperCase()}</kbd><em>{name}</em></span>
          ))}
        </div>
        <ul className="cb-list">
          <li>邻键 <kbd>,</kbd> 是 B3，<kbd>.</kbd> 是 C♯4；设置页可以改基音、12 个映射和两个邻键。</li>
          <li>钢琴上方的拖拽线可以改高度，范围 190px–56vh，刷新后保留。</li>
          <li>鼠标 / 触摸可以直接滑奏；窗口失焦会自动松开所有按下的键。</li>
          <li>输入框聚焦时不会抢键；<kbd>Ctrl</kbd> / <kbd>Cmd</kbd> / <kbd>Alt</kbd> 组合键也会让路。</li>
        </ul>
      </Section>

      <Section id="staff" title="五线谱速查" kicker="02 · 线间 ↔ 琴键">
        <p>同一个「第几线 / 第几间」，在两套谱号里是完全不同的音。下表按谱面从上到下排列，点音名即可试听。</p>
        <div className="cb-table-wrap">
          <table className="cb-table">
            <thead>
              <tr><th>位置</th><th>高音谱表（G clef）</th><th>低音谱表（F clef）</th></tr>
            </thead>
            <tbody>
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2].map((step) => {
                const treble = midiOfStep(step, 'treble');
                const bass = midiOfStep(step, 'bass');
                return (
                  <tr key={step} className={step % 2 === 0 ? 'is-line' : ''}>
                    <td>{stepLabel(step)}</td>
                    <td><NoteChip midi={treble} api={api} /></td>
                    <td><NoteChip midi={bass} api={api} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ul className="cb-list">
          <li>高音谱表五线：E4 G4 B4 D5 F5；四间：F4 A4 C5 E5。</li>
          <li>低音谱表五线：G2 B2 D3 F3 A3；四间：A2 C3 E3 G3。</li>
          <li>加线是坐标的延长：下加一线 = C4（高音）/ C4（低音为上加一线）。</li>
          <li>调号写在谱号后面，决定哪些线间要升 / 降；临时记号只管当前小节。</li>
        </ul>
        <p className="cb-aside">练习路径：先做「高音谱表随机出题」，稳定 80% 后再混高低音谱号。</p>
      </Section>

      <Section id="add" title="新增一道题" kicker="03 · 数据驱动">
        <p>
          题目只是数据：写一份 <code>QuestionSpec</code>，在 <code>questions/registry.ts</code> 登记，页面、搜索、标签过滤和深链会自动带上它。
        </p>
        <pre className="cb-code"><code>{SNIPPET}</code></pre>
        <ul className="cb-list">
          <li><code>visual</code> 可选 <code>roll / compare / grid / explain / wave / staff / staffMap / staffDrill</code>。</li>
          <li>谱面题加 <code>staff: {'{ clef: \'treble\' | \'bass\' | \'grand\' }'}</code>；随机听写加 <code>drill</code>。</li>
          <li>等音写法用 <code>staffStep</code> 指定线间位置，<code>accidental</code> 指定 ♯ / ♭。</li>
          <li>所有答案最终都投影到钢琴：<code>notes[].midi</code> 是唯一必填的音高。</li>
        </ul>
      </Section>

      <Section id="cli" title="CLI 与端口" kicker="04 · 一条命令">
        <pre className="cb-code"><code>{`npx ms-po serve          # 默认 7654，自动开浏览器
npx ms-po serve --port 7660 --no-open
npx ms-po health --json  # 自检
npx ms-po routes --json  # 命令表（CLI ↔ HTTP）
npx ms-po help music     # 模块级帮助`}</code></pre>
        <ul className="cb-list">
          <li>端口被占时会自动顺延；<code>serve</code> 只复用「本项目」的面板，不会误连别的服务。</li>
          <li>开发期：<code>npm run dev</code>，Vite 在 7655 代理到 7654。</li>
          <li>每个面板按钮都有对应命令，agent 可加 <code>--json</code> 读取结构化结果。</li>
        </ul>
      </Section>

      <Section id="debug" title="排查清单" kicker="05 · 没声音 / 没高亮">
        <ul className="cb-list">
          <li><b>没有声音</b>：浏览器要求先有一次用户手势；点一下页面或钢琴再播放。</li>
          <li><b>键盘不响</b>：检查焦点是否在输入框；设置页确认基音与 12 个映射没有重复。</li>
          <li><b>谱面和琴键对不上</b>：先看谱号；低音谱表一线是 G2，不是 E4。</li>
          <li><b>高度不保存</b>：隐私模式下 localStorage 会被禁用，属正常降级。</li>
          <li><b>深链 404</b>：<code>#/music/&lt;slug&gt;</code> 的 slug 必须存在于题库，未知 slug 会回退第一题。</li>
        </ul>
        <p className="cb-aside">改完题库记得 <code>npm test</code>：lint、类型、构建、smoke 与单测一起过。</p>
      </Section>
    </div>
  );
}
