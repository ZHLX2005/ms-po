// 电脑键盘 ↔ 钢琴键的绑定：配置持久化在 localStorage，面板与设置页共用。
// 默认 C4 = z，12 个半音 z s x d c v g b h n j m，与旧工作台一致。
import type { KeyboardConfig } from '../types';

const STORAGE_KEY = 'ms-po.keyboard.v1';
export const KEY_ROW = ['z', 's', 'x', 'd', 'c', 'v', 'g', 'b', 'h', 'n', 'j', 'm'];

export const DEFAULT_KEYBOARD: KeyboardConfig = {
  baseMidi: 60,
  keys: [...KEY_ROW],
  neighborLow: ',',
  neighborHigh: '.',
  shiftUp: true,
};

export function normalizeKey(raw: string): string {
  if (raw === ' ') return 'Space';
  if (raw.length === 1) return raw.toLowerCase();
  return raw;
}

export function keyLabel(key: string): string {
  if (!key) return '未绑定';
  if (key === 'Space') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key;
}

export function isBindableKey(raw: string): boolean {
  if (raw === ' ') return true;
  if (raw.length !== 1) return false;
  return raw !== 'Shift';
}

export function loadKeyboard(): KeyboardConfig {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return { ...DEFAULT_KEYBOARD, keys: [...KEY_ROW] };
    const parsed = JSON.parse(text) as Partial<KeyboardConfig>;
    const keys = Array.isArray(parsed.keys) ? parsed.keys.slice(0, 12) : [];
    const filled = KEY_ROW.map((k, i) => (typeof keys[i] === 'string' ? keys[i]! : k));
    return {
      baseMidi: typeof parsed.baseMidi === 'number' ? clampBase(parsed.baseMidi) : 60,
      keys: filled,
      neighborLow: typeof parsed.neighborLow === 'string' ? parsed.neighborLow : ',',
      neighborHigh: typeof parsed.neighborHigh === 'string' ? parsed.neighborHigh : '.',
      shiftUp: parsed.shiftUp !== false,
    };
  } catch {
    return { ...DEFAULT_KEYBOARD, keys: [...KEY_ROW] };
  }
}

export function saveKeyboard(config: KeyboardConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    /* 隐私模式等场景下的静默降级 */
  }
}

export function clampBase(midi: number): number {
  return Math.max(36, Math.min(84, Math.round(midi)));
}

/** 物理键 → MIDI。主行 12 个半音 + 两个邻键。 */
export function buildKeyMap(config: KeyboardConfig): Map<string, number> {
  const map = new Map<string, number>();
  config.keys.forEach((key, i) => {
    if (key) map.set(key, config.baseMidi + i);
  });
  if (config.neighborLow) map.set(config.neighborLow, config.baseMidi - 1);
  if (config.neighborHigh) map.set(config.neighborHigh, config.baseMidi + 1);
  return map;
}
