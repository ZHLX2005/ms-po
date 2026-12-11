// 曲目库页（#/music-practice）：一屏看到所有练习谱，点开一首就是完整的练习页。
//
// 这一页只管「有哪些谱子、练到哪了」——谱面、跟手、循环、速度都在练习页里，
// 所以这里没有任何「切换谱子」的控件：换曲只有一条路，回列表再点另一首。
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import MusicModules from '../../../components/music-modules';
import type { PracticeScore } from '../../../../../modules/music-practice/schemas.js';
import { deleteScore, exportMusicXml, importMusicXml, saveScore } from '../api';
import { buildTimeline, measureIndexAt } from '../model';
import { loadPrefs } from '../storage';

type Props = {
  scores: PracticeScore[];
  storedIds: string[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
};

const SAMPLE = `{
  "title": "茉莉花",
  "key": "C",
  "timeSig": [4, 4],
  "bpm": 84,
  "measures": [
    [{ "degree": 3, "len": 1 }, { "degree": 3, "len": 0.5 }, { "degree": 5, "len": 0.5 }, { "degree": 6, "len": 1 }, { "degree": 1, "len": 1, "octave": 1 }],
    [{ "degree": 1, "len": 1, "octave": 1 }, { "degree": 6, "len": 1 }, { "degree": 5, "len": 2 }]
  ]
}`;

export default function PracticeLibrary({ scores, storedIds, loading, error, refresh }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  /** 正在编辑的谱 id（编辑 = 把它的 JSON 载入导入面板，改完同 id 覆盖落盘） */
  const [editing, setEditing] = useState<string | null>(null);
  /** 待确认删除的谱 id：点一下变成「确认删除？」，再点才真删 */
  const [armedDel, setArmedDel] = useState<string | null>(null);

  const cards = useMemo(
    () =>
      scores.map((s, i) => {
        const id = s.id ?? s.title;
        const tl = buildTimeline(s);
        const prefs = loadPrefs(id, tl.totalBeats);
        const done = prefs.pos >= tl.totalBeats - 1e-6;
        return {
          id,
          index: i + 1,
          score: s,
          measures: tl.measures.length,
          // 与练习页头部「N 个音」同一口径：和弦里的每个音头都算（events 会把和弦合成一个事件）
          notes: tl.events.flatMap((e) => e.pitches).length,
          twoHand: (s.clef ?? 'treble') === 'grand',
          stored: storedIds.includes(id),
          progress: Math.min(1, prefs.pos / Math.max(tl.totalBeats, 1e-6)),
          at: done ? 0 : measureIndexAt(tl, prefs.pos) + 1,
          started: prefs.pos > 1e-6,
          done,
        };
      }),
    [scores, storedIds],
  );

  const submit = async () => {
    setMsg('');
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      setMsg(`不是合法 JSON：${(e as Error).message}`);
      return;
    }
    setBusy(true);
    try {
      const r = await saveScore(parsed);
      await refresh();
      setText('');
      setOpen(false);
      setEditing(null);
      setMsg(
        r.warnings?.length
          ? `已落盘，但要注意：${r.warnings.join('；')}`
          : editing
            ? '已更新，点开就是改后的样子'
            : '已落盘，点开就能练',
      );
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** 编辑：把这份谱的 JSON 载入导入面板，改完同 id 覆盖落盘。 */
  const startEdit = (s: PracticeScore) => {
    setEditing(s.id ?? s.title);
    setText(JSON.stringify(s, null, 2));
    setOpen(true);
    setMsg('');
    setArmedDel(null);
  };

  const cancelEdit = () => {
    setEditing(null);
    setText('');
    setOpen(false);
  };

  const remove = async (id: string) => {
    try {
      await deleteScore(id);
      await refresh();
      setArmedDel(null);
      setMsg('已删除');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  /** 认格式：XML 走 MusicXML 导入，其余按练习谱 JSON 落盘。 */
  const submitAuto = async () => {
    const head = text.trimStart().slice(0, 200);
    if (head.startsWith('<') || /<\?xml|<score-partwise|<score-timewise/i.test(head)) {
      await submitXml();
    } else {
      await submit();
    }
  };

  /** 导入 MusicXML：落盘成练习谱，并保留原始 XML（导出时原样吐回）。 */
  const submitXml = async () => {
    setMsg('');
    if (!text.trim()) return;
    setBusy(true);
    try {
      const r = await importMusicXml(text, { id: editing ?? undefined });
      await refresh();
      setText('');
      setOpen(false);
      setEditing(null);
      setMsg(
        r.warnings?.length
          ? `已导入 ${r.measures} 小节，但有要注意的：${r.warnings.join('；')}`
          : `已导入 ${r.title}（${r.measures} 小节 / ${r.notes} 个音）`,
      );
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** 导出 MusicXML：下载成文件，可直接拖进 MuseScore / Dorico / Sibelius。 */
  const downloadXml = async (id: string, title: string) => {
    try {
      const r = await exportMusicXml(id);
      const blob = new Blob([r.xml], { type: 'application/vnd.recordare.musicxml+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/[\\/:*?"<>|]/g, '_')}.musicxml`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg(`已导出 ${r.bytes} 字节 MusicXML${r.original ? '（原始文件）' : ''}`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="lab-page">
      <header className="idx-head">
        <div className="idx-top">
          <MusicModules active="practice" />
          <div className="idx-actions">
            <button type="button" className="q-btn" onClick={() => void refresh()} disabled={loading}>
              {loading ? '读取中…' : '刷新'}
            </button>
            <button type="button" className="q-btn primary" onClick={() => setOpen((v) => !v)}>
              {open ? '收起导入' : '＋ 导入'}
            </button>
            <Link className="inner-gear" to="/music-keys" state={{ from: '/music-practice' }} title="键盘与钢琴设置" aria-label="键盘与钢琴设置">
              ⚙
            </Link>
          </div>
        </div>

        <h1 className="idx-title">练习谱库</h1>
        <p className="idx-sub">
          点开一首就是完整的练习页：五线谱、进度、跟手、循环、速度都在那一页里。谱子由 agent 识别后落盘，也可以在这里粘贴 JSON。
        </p>

        {open ? (
          <div className="idx-import">
            <div className="pp-import-head">
              <b>{editing ? `编辑：${editing}` : '新建 / 导入练习谱'}</b>
              {editing ? (
                <button type="button" className="q-btn" onClick={cancelEdit}>
                  取消编辑
                </button>
              ) : null}
            </div>
            <p className="pp-import-hint">
              粘贴<strong>练习谱 JSON</strong>，或直接贴 <strong>MusicXML</strong>（识谱工具导出的那种）——会自动认格式。导入 MusicXML 会保留原始文件，导出时原样吐回。
            </p>
            <textarea className="pp-json" value={text} onChange={(e) => setText(e.target.value)} placeholder={SAMPLE} spellCheck={false} />
            <div className="pp-import-row">
              <button type="button" className="q-btn primary" onClick={() => void submitAuto()} disabled={busy || !text.trim()}>
                {busy ? '处理中…' : editing ? '保存修改' : '导入'}
              </button>
              <button type="button" className="q-btn" onClick={() => setText(SAMPLE)}>
                填示例
              </button>
            </div>
          </div>
        ) : null}
        {msg ? <p className="idx-msg">{msg}</p> : null}
        {error ? <p className="idx-msg err">{error}</p> : null}
      </header>

      <main className="idx-body">
        <div className="idx-grid">
          {cards.map((c) => (
            <article className="idx-card" key={c.id}>
              <Link className="idx-card-link" to={`/music-practice/${c.id}`}>
                <span className="idx-num">{String(c.index).padStart(2, '0')}</span>
                <b className="idx-card-title">{c.score.title}</b>
                {c.score.subtitle ? <span className="idx-card-sub">{c.score.subtitle}</span> : null}
                <span className="idx-card-meta">
                  <b>1 = {c.score.key}</b>
                  <b>{(c.score.timeSig ?? [4, 4]).join('/')}</b>
                  <b>♩ = {c.score.bpm ?? 90}</b>
                  <b>{c.measures} 小节</b>
                  <b>{c.notes} 个音</b>
                  {c.twoHand ? <b className="on">双手</b> : null}
                  {c.stored ? <b className="on">已落盘</b> : null}
                </span>
                <span className="idx-card-foot">
                  <span className="idx-progress">
                    <i style={{ width: `${Math.round(c.progress * 100)}%` }} />
                  </span>
                  <span>
                    {c.done ? '已练完一遍' : c.started ? `练到第 ${c.at} 小节` : '还没开始'}
                  </span>
                </span>
              </Link>
              <div className="idx-card-ops">
                <button
                  type="button"
                  className="idx-card-edit"
                  title="导出 MusicXML（可拖进 MuseScore / Dorico / Sibelius）"
                  aria-label={`导出 ${c.score.title} 为 MusicXML`}
                  onClick={() => void downloadXml(c.id, c.score.title)}
                >
                  ⤓
                </button>
                <button
                  type="button"
                  className="idx-card-edit"
                  title="编辑这份谱子"
                  aria-label={`编辑 ${c.score.title}`}
                  onClick={() => startEdit(c.score)}
                >
                  ✎
                </button>
                <button
                  type="button"
                  className={`idx-card-del${armedDel === c.id ? ' armed' : ''}`}
                  title={armedDel === c.id ? '再点一次就真的删掉' : '删除这份谱子'}
                  aria-label={`删除 ${c.score.title}`}
                  onClick={() => {
                    if (armedDel === c.id) void remove(c.id);
                    else setArmedDel(c.id);
                  }}
                >
                  {armedDel === c.id ? '确认删除？' : '✕'}
                </button>
              </div>
            </article>
          ))}
        </div>
        {!cards.length && !loading ? (
          <div className="idx-empty">还没有练习谱。把简谱截图发给 agent 落盘，或点右上角「＋ 导入练习谱」粘贴 JSON。</div>
        ) : null}
      </main>
    </div>
  );
}
