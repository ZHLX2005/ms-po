// 面板共用的小 UI 与接口：所有模块都拿到同一套「钢琴投影」能力。
import type { ReactNode } from 'react';
import type { MarkMap } from './components/Piano';
import type { Timbre } from './audio/synth';

export interface PanelApi {
  /** 把标记投到钢琴键面（每次状态变就调；卸载时传空对象） */
  setMarks: (marks: MarkMap) => void;
  /** 注册「钢琴被按下」的处理器（答题、取样用；卸载时传 null） */
  setKeyHandler: (fn: ((midi: number) => void) | null) => void;
  /** 出声（自动管理按下态与松手） */
  playNote: (midi: number, opts?: { velocity?: number; ms?: number }) => void;
  /** 立即停某个音 */
  stopNote: (midi: number) => void;
  /** 节拍器「哒」（accent = 小节第一拍） */
  tick: (accent?: boolean) => void;
  pressed: Set<number>;
  /** 最近一次按下的键（音色 / 频谱模块用） */
  lastNote: number | null;
  timbre: Timbre;
  content: Record<string, string>;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}

export function Side({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  return (
    <aside className="side">
      {kicker ? <div className="kicker">{kicker}</div> : null}
      <h2>{title}</h2>
      {children}
    </aside>
  );
}

export function Stage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`stage ${className}`}>{children}</div>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <div className="field-label">
        <span>{label}</span>
        {hint ? <em>{hint}</em> : null}
      </div>
      {children}
    </div>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="chips">{children}</div>;
}

export function Chip({
  on,
  onClick,
  title,
  children,
}: {
  on?: boolean;
  onClick: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}`} onClick={onClick} title={title}>
      {children}
    </button>
  );
}

export function Stat({ k, v, sub }: { k: string; v: ReactNode; sub?: string }) {
  return (
    <div className="stat">
      <div className="stat-k">{k}</div>
      <div className="stat-v">{v}</div>
      {sub ? <div className="stat-s">{sub}</div> : null}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="note">{children}</p>;
}

export function Scroll({ children }: { children: ReactNode }) {
  return <div className="scroll">{children}</div>;
}

export const PC_BUTTONS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
