// 底部钢琴坞：可拖拽高度的舞台 + 音色/音量工具条 + 电脑键盘分发。
// 钢琴本身仍是纯展示组件；这里负责「面板尺寸」和「物理键 → MIDI」的边界。
import { useEffect, useMemo, useRef, useState } from 'react';
import Piano, { type MarkMap } from './Piano';
import { TIMBRES, type Timbre } from '../audio/synth';
import { noteName } from '../theory';
import { buildKeyMap, keyLabel } from '../settings/keyboard';
import type { KeyboardConfig } from '../types';

const HEIGHT_KEY = 'ms-po.pianoHeight.v1';
const MIN_H = 190;
const DEFAULT_H = 300;

/** 用物理键位（event.code）取字符：Shift 把 ',' 变成 '<' 时仍能命中同一个邻键。 */
function keyOfEvent(e: KeyboardEvent): string {
  const code = e.code;
  if (code === 'Space') return 'Space';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  if (code === 'Semicolon') return ';';
  if (code === 'Quote') return "'";
  if (code === 'Slash') return '/';
  if (code === 'Backslash') return '\\';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  if (code === 'Minus') return '-';
  if (code === 'Equal') return '=';
  return e.key.length === 1 ? e.key.toLowerCase() : e.key;
}

function maxHeight(): number {
  if (typeof window === 'undefined') return 520;
  return Math.max(260, Math.round(window.innerHeight * 0.56));
}

function readHeight(): number {
  if (typeof window === 'undefined') return DEFAULT_H;
  try {
    const raw = Number(localStorage.getItem(HEIGHT_KEY));
    if (Number.isFinite(raw) && raw > 0) return Math.min(maxHeight(), Math.max(MIN_H, raw));
  } catch {
    /* ignore */
  }
  return Math.min(maxHeight(), Math.max(DEFAULT_H, Math.round(window.innerHeight * 0.34)));
}

export type PianoDockProps = {
  marks: MarkMap;
  pressed: Set<number>;
  onDown: (midi: number) => void;
  onUp: (midi: number) => void;
  keyboard: KeyboardConfig;
  timbre: Timbre;
  setTimbre: (t: Timbre) => void;
  volume: number;
  setVolume: (v: number) => void;
};

export default function PianoDock({
  marks,
  pressed,
  onDown,
  onUp,
  keyboard,
  timbre,
  setTimbre,
  volume,
  setVolume,
}: PianoDockProps) {
  const [height, setHeight] = useState(readHeight);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ y: 0, h: 0 });
  const active = useRef(new Map<string, number>());
  const callbacks = useRef({ onDown, onUp });
  callbacks.current = { onDown, onUp };

  const keyMap = useMemo(() => buildKeyMap(keyboard), [keyboard]);

  useEffect(() => {
    try {
      localStorage.setItem(HEIGHT_KEY, String(height));
    } catch {
      /* ignore */
    }
  }, [height]);

  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      const h = drag.current.h + (drag.current.y - e.clientY);
      setHeight(Math.min(maxHeight(), Math.max(MIN_H, h)));
    };
    const up = () => setDragging(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.userSelect = 'none';
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.userSelect = '';
    };
  }, [dragging]);

  useEffect(() => {
    const isTyping = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    };
    const releaseAll = () => {
      for (const midi of active.current.values()) callbacks.current.onUp(midi);
      active.current.clear();
    };
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target)) return;
      const key = keyOfEvent(e);
      let midi = keyMap.get(key);
      if (midi === undefined) return;
      if (keyboard.shiftUp && e.shiftKey) midi = Math.min(108, midi + 1);
      e.preventDefault();
      if (active.current.has(key)) return;
      active.current.set(key, midi);
      callbacks.current.onDown(midi);
    };
    const up = (e: KeyboardEvent) => {
      const key = keyOfEvent(e);
      const midi = active.current.get(key);
      if (midi === undefined) return;
      active.current.delete(key);
      callbacks.current.onUp(midi);
    };
    const blur = () => releaseAll();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [keyMap, keyboard.shiftUp]);

  const base = noteName(keyboard.baseMidi);

  return (
    <section className="piano-dock" style={{ height }}>
      <div
        className="piano-grip"
        role="separator"
        aria-orientation="horizontal"
        aria-label="拖动调整钢琴高度"
        onPointerDown={(e) => {
          e.preventDefault();
          drag.current = { y: e.clientY, h: height };
          setDragging(true);
        }}
      >
        <i />
        <span>拖动调整钢琴高度</span>
      </div>

      <div className="piano-tools">
        <div className="pt-left">
          <span className="pt-kicker">KEYBOARD</span>
          <span className="pt-text">
            {base} 起 · 主行 {keyboard.keys.map((k) => keyLabel(k)).join(' ')}
          </span>
          <span className="pt-sep" />
          <span className="pt-text dim">
            邻键 {noteName(keyboard.baseMidi - 1)} → {keyLabel(keyboard.neighborLow)}，{noteName(keyboard.baseMidi + 1)} →{' '}
            {keyLabel(keyboard.neighborHigh)}
          </span>
        </div>
        <div className="pt-right">
          {keyboard.shiftUp && <span className="pt-badge">Shift + 键 = 上一键</span>}
          <label className="pt-vol">
            <span>VOL</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </label>
          <select className="pt-select" value={timbre.id} onChange={(e) => {
            const next = TIMBRES.find((t) => t.id === e.target.value);
            if (next) setTimbre(next);
          }}>
            {TIMBRES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      </div>

      <div className="piano-fill">
        <Piano marks={marks} pressed={pressed} onDown={onDown} onUp={onUp} />
      </div>
      {dragging && <div className="piano-dock-dragging" aria-hidden />}
    </section>
  );
}
