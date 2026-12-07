// Cookbook：一张纯文本速查页，把「键盘、五线谱、题库、CLI、排查」压成一页。
// 不是教程章节，而是随手可查的配方；所有音名都可以点一下直接在钢琴上试听。
import { useRef, type ReactNode } from 'react';
import { noteName } from '../../../components/theory/theory';
import { midiOfStep, stepLabel } from '../../../components/theory/staff';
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

const SCORE_SNIPPET = `{
  id: 'my-etude',
  title: '我的练习曲',
  key: 'Eb',
  timeSig: [4, 4],
  bpm: 76,
  clef: 'grand',                       // 双手大谱表
  measures: [
    {
      R: [{ degree: 3, len: 0.25 }, { degree: 4, len: 0.25 },
          { degree: 5, len: 3.5, tie: true }],
      L: [{ degree: 1, len: 4 }],
      marks: ['mf'],
    },
    { R: [{ degree: 5, len: 4, accent: true }], L: [{ degree: 1, len: 2 }, { degree: 5, len: 2 }] },
  ],
  phrases: [{ name: '第 1 句', from: 0, to: 2 }],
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
            ['score', '练习谱'],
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
          <li>邻键 <kbd>,</kbd> 是 B3，<kbd>.</kbd> 是 C♯4；<code>#/music-keys</code> 可以改基音、12 个映射和两个邻键。</li>
          <li>键盘只是备用通道：有真琴就直接弹，程序照样识别；键位 UI 沉在 <code>#/music-keys</code>（右上角 ⚙ 进入）。</li>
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
        <p className="cb-aside">读谱五步：</p>
        <ol className="cb-list">
          <li><b>看谱号</b>：定底线是谁——高音谱表 E4，低音谱表 G2。</li>
          <li><b>数位置</b>：线—间—线—间，每步一个自然音；加线只是坐标的延长。</li>
          <li><b>看调号</b>：升号 F C G D A E B，降号反过来；调号里的音整行生效。</li>
          <li><b>看拍号</b>：上数每小节几拍，下数几分音符为一拍。</li>
          <li><b>看附点 / 休止</b>：附点把原时值再加一半；休止符占拍子，但不发声。</li>
        </ol>
        <p className="cb-aside">练习路径：先做「高音谱表随机出题」，稳定 80% 后再混高低音谱号。</p>
      </Section>

      <Section id="add" title="新增一道题" kicker="03 · 数据驱动">
        <p>
          题目只是数据：写一份 <code>QuestionSpec</code>，在 <code>questions/registry.ts</code> 登记，页面、搜索、标签过滤和深链会自动带上它。
        </p>
        <pre className="cb-code"><code>{SNIPPET}</code></pre>
        <ul className="cb-list">
          <li><code>visual</code> 可选 <code>roll / compare / grid / explain / wave / staff / staffMap / staffDrill / keySig</code>；<code>keySig</code> 是调号地图（15 个调号 + 七个音级 + 钢琴批注），不需要 <code>steps</code>。</li>
          <li>谱面题加 <code>staff: {'{ clef: \'treble\' | \'bass\' | \'grand\' }'}</code>；随机听写加 <code>drill</code>。</li>
          <li>等音写法用 <code>staffStep</code> 指定线间位置，<code>accidental</code> 指定 ♯ / ♭。</li>
          <li>所有答案最终都投影到钢琴：<code>notes[].midi</code> 是唯一必填的音高。</li>
        </ul>
      </Section>

      <Section id="score" title="加一份练习谱" kicker="04 · 跟手练习">
        <p>
          跟手练习的谱子也是数据：agent 用 <code>score save --file</code> 落盘，或在曲目库页右上角「＋ 导入练习谱」粘贴 JSON 落盘。
          落盘后进 <code>#/music-practice</code> 点卡片开练，或直接 <code>#/music-practice/&lt;id&gt;</code>。
        </p>
        <pre className="cb-code"><code>{SCORE_SNIPPET}</code></pre>
        <ul className="cb-list">
          <li>一个音：<code>degree</code> 简谱级数（<code>0</code> = 休止）、<code>len</code> 时值（四分 = 1）、
            <code>accidental</code> 临时记号、<code>octave</code> 八度、<code>finger</code> 指法。</li>
          <li>成熟谱子的记号：<code>tie: true</code> 延音线（连到下一个同音高）、<code>accent: true</code> 重音 <code>&gt;</code>、
            小节里 <code>marks: ['mf']</code> / <code>['f', 'Ped.']</code> 力度与踏板。</li>
          <li><b>双手谱</b>：<code>clef: 'grand'</code> + 小节写成 <code>{'{ R, L }'}</code>——两个声部各自累加时值，
            页面按「同一拍」自动对齐；八分 / 十六分按拍自动连梁。</li>
          <li>时值对不上拍号不会拒绝落盘，只会在返回值里给 <code>warnings</code>（按右手 / 左手分别提示）。</li>
        </ul>
      </Section>

      <Section id="cli" title="CLI 与端口" kicker="05 · 一条命令">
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

      <Section id="debug" title="排查清单" kicker="06 · 没声音 / 没高亮">
        <ul className="cb-list">
          <li><b>没有声音</b>：浏览器要求先有一次用户手势；点一下页面或钢琴再播放。</li>
          <li><b>键盘不响</b>：检查焦点是否在输入框；<code>#/music-keys</code> 里确认基音与 12 个映射没有重复。</li>
          <li><b>谱面和琴键对不上</b>：先看谱号；低音谱表一线是 G2，不是 E4。</li>
          <li><b>高度不保存</b>：隐私模式下 localStorage 会被禁用，属正常降级。</li>
          <li><b>深链 404</b>：<code>#/musicqna/&lt;slug&gt;</code> 的 slug 必须存在于题库，未知 slug 会回到问题库。</li>
        </ul>
        <p className="cb-aside">改完题库记得 <code>npm test</code>：lint、类型、构建、smoke 与单测一起过。</p>
      </Section>
    </div>
  );
}
