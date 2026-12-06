// 底部钢琴坞：可拖拽高度的舞台 + 音色/音量工具条 + 电脑键盘分发。
// 钢琴本身仍是纯展示组件；这里负责「面板尺寸」和「物理键 → MIDI」的边界。
import { useEffect, useMemo, useRef, useState } from 'react';
import Piano, { type MarkMap } from '.';
import { TIMBRES, type Timbre } from './synth';
import { noteName } from '../theory/theory';
import { buildKeyMap, keyLabel } from './keyboard';
import {
  LANE_MAX,
  LANE_MIN,
  dockHeightForLane,
  laneHeightAfterDrag,
  laneRoom,
} from './lane';
import type { KeyboardConfig } from './types';

const HEIGHT_KEY = 'ms-po.pianoHeight.v1';
const LANE_OPEN_KEY = 'ms-po.fallOpen.v1';
const LANE_H_KEY = 'ms-po.fallHeight.v1';
const MIN_H = 190;
const DEFAULT_H = 300;
/** 轨道（下落音符）高度：默认 132，拽线可调；琴键至少留 KEYS_MIN，太挤就自动收起轨道。 */
const LANE_DEFAULT = 132;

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

/** 下落音符轨道开关的持久化偏好（练习页把它搬到侧栏后也要读同一个键）。 */
export function readLaneOpenPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(LANE_OPEN_KEY) !== '0';
  } catch {
    return true;
  }
}

function readLaneH(): number {
  if (typeof window === 'undefined') return LANE_DEFAULT;
  try {
    const raw = Number(localStorage.getItem(LANE_H_KEY));
    if (Number.isFinite(raw) && raw > 0) return Math.min(LANE_MAX, Math.max(LANE_MIN, raw));
  } catch {
    /* ignore */
  }
  return LANE_DEFAULT;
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
  /** 是否展示键位说明。练习页用真琴练，不看键位——默认藏起来，键位只在 /music-keys 里讲。 */
  showKeys?: boolean;
  /** 这个模块是否往轨道槽里 portal 内容（跟手练习的下落音符）。是才给「开关 + 比例拽线」。 */
  lane?: boolean;
  /** 不渲染坞内的工具条（音色 / 音量 / 下落音符）——练习页把这些控件搬到了侧栏。 */
  hideTools?: boolean;
  /** 受控的下落音符开关；不传则用坞自己的状态。 */
  laneOpen?: boolean;
  onLaneOpenChange?: (open: boolean) => void;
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
  showKeys = true,
  lane = false,
  hideTools = false,
  laneOpen: laneOpenProp,
  onLaneOpenChange,
}: PianoDockProps) {
  const [height, setHeight] = useState(readHeight);
  const [dragging, setDragging] = useState(false);
  const [laneOpenOwn, setLaneOpenOwn] = useState(readLaneOpenPref);
  const laneOpen = laneOpenProp ?? laneOpenOwn;
  const setLaneOpenValue = (v: boolean) => {
    if (laneOpenProp === undefined) setLaneOpenOwn(v);
    onLaneOpenChange?.(v);
  };
  const [laneH, setLaneH] = useState(readLaneH);
  const [splitting, setSplitting] = useState(false);
  const drag = useRef({ y: 0, h: 0 });
  const split = useRef({ y: 0, h: 0 });
  const active = useRef(new Map<string, number>());
  const callbacks = useRef({ onDown, onUp });
  callbacks.current = { onDown, onUp };

  const keyMap = useMemo(() => buildKeyMap(keyboard), [keyboard]);

  // 轨道高度先受「琴键至少留 KEYS_MIN」约束；坞太矮就整条收起（偏好仍留着，拖高就回来）
  const room = laneRoom(height);
  const laneShown = lane && laneOpen && room >= LANE_MIN;
  const lanePx = Math.min(laneH, Math.max(LANE_MIN, room));

  useEffect(() => {
    try {
      localStorage.setItem(HEIGHT_KEY, String(height));
    } catch {
      /* ignore */
    }
  }, [height]);

  useEffect(() => {
    try {
      localStorage.setItem(LANE_OPEN_KEY, laneOpen ? '1' : '0');
      localStorage.setItem(LANE_H_KEY, String(laneH));
    } catch {
      /* ignore */
    }
  }, [laneOpen, laneH]);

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
    if (!splitting) return;
    const move = (e: PointerEvent) => {
      // 拽线在**轨道与琴键之间**：拽线往下走，轨道的下沿跟着往下走，轨道就变高；
      // 往上拽轨道变矮。方向必须跟手一致——之前写反了（往下拽轨道反而缩短）。
      // 轨道要空间时琴键有 KEYS_MIN 下限，撞到上限就把钢琴坞一起拉高，
      // 否则往下拖会「顶住不动」，手感像失灵。
      const next = laneHeightAfterDrag(split.current.h, e.clientY - split.current.y);
      setLaneH(next);
      const need = dockHeightForLane(next);
      setHeight((cur) => (need > cur ? Math.min(maxHeight(), need) : cur));
    };
    const up = () => setSplitting(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.userSelect = 'none';
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.userSelect = '';
    };
  }, [splitting]);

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

      {hideTools ? null : (
      <div className={`piano-tools${showKeys ? '' : ' piano-tools--right'}`}>
        {showKeys ? (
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
        ) : null}
        <div className="pt-right">
          {showKeys && keyboard.shiftUp && <span className="pt-badge">Shift + 键 = 上一键</span>}
          {lane ? (
            <button
              type="button"
              className={`pt-lane${laneShown ? ' on' : ''}`}
              aria-pressed={laneShown}
              title="下落音符轨道：关掉后钢琴上方不占高度"
              onClick={() => setLaneOpenValue(!laneOpen)}
            >
              下落音符
            </button>
          ) : null}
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
      )}

      {/* 模块可以往这个槽里 portal 一条「与琴键对齐」的轨道（跟手练习的下落音符）。
          空槽不占高度（CSS :empty），所以不用的模块完全零影响；
          声明了 lane 的模块还能关掉它、或用轨道与琴键之间的拽线改轨道高度。
          顺序要紧：轨道 → 拽线 → 琴键。拽线的下沿就是轨道的下沿，
          往下拽线 = 轨道变高（跟手势一致）。 */}
      <div
        id="piano-overlay-slot"
        className="piano-overlay"
        style={lane ? (laneShown ? { height: lanePx } : { display: 'none' }) : undefined}
      />

      {laneShown ? (
        <div
          className="piano-split"
          role="separator"
          aria-orientation="horizontal"
          aria-label="拖动调整下落音符轨道的高度"
          onPointerDown={(e) => {
            e.preventDefault();
            split.current = { y: e.clientY, h: lanePx };
            setSplitting(true);
          }}
        >
          <i />
          <span>拖动调整轨道高度</span>
          <button
            type="button"
            className="piano-split-close"
            title="关闭下落音符"
            aria-label="关闭下落音符"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setLaneOpenValue(false)}
          >
            ✕
          </button>
        </div>
      ) : null}

      <div className="piano-fill">
        <Piano marks={marks} pressed={pressed} onDown={onDown} onUp={onUp} />
      </div>
      {(dragging || splitting) && <div className="piano-dock-dragging" aria-hidden />}
    </section>
  );
}
