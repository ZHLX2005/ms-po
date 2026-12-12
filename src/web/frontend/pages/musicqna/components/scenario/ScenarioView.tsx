// 场景题编排：按数据里的 blocks 顺序，把内置组件串成一页知识点。
//
// 这里没有「题目类型」分支的增长点：新增一种块 = 在 ScenarioBlock 加一个 kind +
// 在这里挂一个预设组件；新增一个知识点 = 只改数据。
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { renderDoc } from '../../docs/markdown';
import { findQuestion } from '../../questions/registry';
import { markMapOfRow, type KeyRow } from '../../../../components/theory/keytable';
import type { StageApi, QuestionSpec, ScenarioBlock } from '../../types';
import KeySigStage from '../stage/KeySigStage';
import StaffMap from '../stage/StaffMap';
import CompareStage from '../stage/CompareStage';
import ScoreRoll from '../stage/ScoreRoll';
import ClefStage from './ClefStage';
import KeyRecognitionStage from './KeyRecognitionStage';
import KeyQuiz from './KeyQuiz';
import TransposeStage from './TransposeStage';
import FifthsStage from './FifthsStage';
import SemitoneLadder from './SemitoneLadder';
import ScoreAnatomy from './ScoreAnatomy';

function ProseBlock({ md, onPlayNote }: { md: string; onPlayNote: (midi: number) => void }) {
  const html = useMemo(() => renderDoc(md), [md]);
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const note = (event.target as HTMLElement).closest<HTMLElement>('[data-midi]');
    if (!note) return;
    const midi = Number(note.dataset.midi);
    if (Number.isFinite(midi)) onPlayNote(midi);
  };
  return <div className="sc-prose" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

function LinksBlock({ items }: { items: { slug: string; note?: string }[] }) {
  return (
    <div className="sc-links">
      {items.map((item) => (
        <Link className="sc-link" key={item.slug} to={`/musicqna/${item.slug}`}>
          <b>{item.note ?? item.slug}</b>
          <span>{item.slug}</span>
        </Link>
      ))}
    </div>
  );
}

function Missing({ slug }: { slug: string }) {
  return <p className="sc-missing">找不到要引用的单题：{slug}</p>;
}

/** 小测默认不挂载：避免它在页面底部就把钢琴批注清空、把按键回调抢走。 */
function QuizBlock({
  api,
  rounds,
  onOpen,
  onClose,
}: {
  api: StageApi;
  rounds?: number;
  onOpen?: () => void;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div className="sc-practice">
        <button
          type="button"
          className="q-btn primary"
          onClick={() => {
            setOpen(true);
            onOpen?.();
          }}
        >
          开始练习 · {rounds ?? 5} 题
        </button>
        <span>打开后钢琴交给小测：只给谱号和调号，点出主音。</span>
      </div>
    );
  }
  return (
    <div className="sc-practice-open">
      <KeyQuiz api={api} rounds={rounds} />
      <button
        type="button"
        className="q-btn sc-practice-close"
        onClick={() => {
          setOpen(false);
          onClose?.();
        }}
      >
        收起练习
      </button>
    </div>
  );
}

function BlockBody({
  block,
  api,
  locked,
  onKeyRow,
  onQuizOpen,
  onQuizClose,
}: {
  block: ScenarioBlock;
  api: StageApi;
  locked: boolean;
  onKeyRow: (row: KeyRow) => void;
  onQuizOpen: () => void;
  onQuizClose: () => void;
}): ReactNode {
  switch (block.kind) {
    case 'prose':
      return <ProseBlock md={block.md} onPlayNote={(midi) => api.playNote(midi, { ms: 800 })} />;
    case 'keySig':
      return <KeySigStage api={api} onRowChange={onKeyRow} locked={locked} />;
    case 'keyRecognition':
      return <KeyRecognitionStage api={api} locked={locked} />;
    case 'clef':
      return <ClefStage api={api} terms={block.terms} locked={locked} />;
    case 'staffRead':
      return <StaffMap onPick={(midi) => api.playNote(midi, { ms: 900 })} activeMidi={null} locked={locked} />;
    case 'transpose':
      return <TransposeStage api={api} mode={block.mode} locked={locked} />;
    case 'fifths':
      return <FifthsStage api={api} locked={locked} />;
    case 'semitones':
      return <SemitoneLadder api={api} locked={locked} />;
    case 'scoreAnatomy':
      return <ScoreAnatomy api={api} locked={locked} />;
    case 'keyQuiz':
      return <QuizBlock api={api} rounds={block.rounds} onOpen={onQuizOpen} onClose={onQuizClose} />;
    case 'roll': {
      const question = findQuestion(block.slug);
      return question ? <ScoreRoll question={question} current={-1} /> : <Missing slug={block.slug} />;
    }
    case 'compare': {
      const question = findQuestion(block.slug);
      return question?.compare ? <CompareStage question={question} current={-1} /> : <Missing slug={block.slug} />;
    }
    case 'links':
      return <LinksBlock items={block.items} />;
    default: {
      // 新增 ScenarioBlock.kind 却忘了挂组件时，这里会在类型检查阶段报错
      const neverBlock: never = block;
      return <Missing slug={String((neverBlock as { slug?: string }).slug ?? '未知块')} />;
    }
  }
}

export default function ScenarioView({ question, api }: { question: QuestionSpec; api: StageApi }) {
  const blocks = question.scenario?.blocks ?? [];
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  /** 小测进行中：锁住上方调号条 / 谱号卡，钢琴只归小测 */
  const [quizOpen, setQuizOpen] = useState(false);
  /** 调号块当前选中的调；小测收起时用它恢复七个音级批注 */
  const [keyRow, setKeyRow] = useState<KeyRow | null>(null);

  const restorePiano = () => {
    api.setMarks(keyRow ? markMapOfRow(keyRow) : {});
  };

  // 滚动时高亮当前区块的索引，长页面里始终知道自己在哪一段
  useEffect(() => {
    const host = root.current;
    if (!host || typeof IntersectionObserver === 'undefined') return undefined;
    const sections = [...host.querySelectorAll<HTMLElement>('.sc-block')];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(Number((visible.target as HTMLElement).dataset.index));
      },
      { rootMargin: '-18% 0px -62% 0px', threshold: [0, 0.2, 0.5] },
    );
    sections.forEach((section) => io.observe(section));
    return () => io.disconnect();
  }, [blocks.length]);

  const jump = (index: number) => {
    root.current?.querySelector(`#sc-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="sc-view" data-scenario={question.slug} ref={root}>
      <nav className="sc-nav" aria-label="知识点区块">
        {blocks.map((block, i) => (
          <button type="button" key={`${block.kind}-${i}`} className={i === active ? 'on' : ''} onClick={() => jump(i)}>
            <i>{String(i + 1).padStart(2, '0')}</i>
            {block.title}
          </button>
        ))}
      </nav>

      {blocks.map((block, i) => (
        <section className="sc-block" id={`sc-${i}`} data-index={i} key={`${block.kind}-${i}`}>
          <header className="sc-head">
            <span>{block.kicker}</span>
            <h2>{block.title}</h2>
          </header>
          <BlockBody
            block={block}
            api={api}
            locked={quizOpen}
            onKeyRow={setKeyRow}
            onQuizOpen={() => setQuizOpen(true)}
            onQuizClose={() => {
              setQuizOpen(false);
              restorePiano();
            }}
          />
        </section>
      ))}
    </div>
  );
}