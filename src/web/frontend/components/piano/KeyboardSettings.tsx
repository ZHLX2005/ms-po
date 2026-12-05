// 设置页：把 12 个半音、C4 的上下邻键和 Shift 取上一键都交回用户手里。
// 输入的按键会立即保存到 localStorage；底部钢琴就是实时测试器。
import { useState } from 'react';
import { noteName } from '../theory/theory';
import type { KeyboardConfig } from './types';
import { keyLabel, isBindableKey, normalizeKey, DEFAULT_KEYBOARD, KEY_ROW } from './keyboard';

type KeyCaptureProps = { value: string; onChange: (key: string) => void; label: string };

function KeyCapture({ value, onChange, label }: KeyCaptureProps) {
  const [hot, setHot] = useState(false);
  return (
    <input
      className={`keycap-input${hot ? ' hot' : ''}`}
      readOnly
      value={keyLabel(value)}
      aria-label={label}
      placeholder="按一个键"
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      onKeyDown={(e) => {
        e.preventDefault();
        if (!isBindableKey(e.key)) return;
        onChange(normalizeKey(e.key));
        setHot(false);
        (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export default function KeyboardSettings({
  config,
  onChange,
  onReset,
}: {
  config: KeyboardConfig;
  onChange: (next: KeyboardConfig) => void;
  onReset: () => void;
}) {
  const base = noteName(config.baseMidi);
  const low = noteName(config.baseMidi - 1);
  const high = noteName(config.baseMidi + 1);

  const setKey = (index: number, key: string) => {
    const keys = [...config.keys];
    keys[index] = key;
    onChange({ ...config, keys });
  };

  return (
    <div className="settings-view">
      <h1 className="settings-h1">怎样把 C4 的上下邻键和整排琴键绑到键盘上？</h1>
      <p className="settings-hint">点任意键位输入框，按下你想绑的键；所有绑定立即生效。底部钢琴可以直接试。</p>

      <section className="settings-block">
        <div className="settings-title">
          <b>01 · 基音与 12 半音</b>
          <span>当前 {base}：主行从 {keyLabel(config.keys[0] ?? '')} 到 {keyLabel(config.keys[11] ?? '')}</span>
        </div>
        <div className="base-row">
          <span>基音</span>
          {[48, 60, 72].map((midi) => (
            <button
              type="button"
              key={midi}
              className={`q-tag${config.baseMidi === midi ? ' on' : ''}`}
              onClick={() => onChange({ ...config, baseMidi: midi })}
            >
              {noteName(midi)}
            </button>
          ))}
          <em>基音决定主行的 12 个半音落在哪里；默认 C4 = 中央 C。</em>
        </div>
        <div className="key-grid">
          {KEY_ROW.map((_, i) => {
            const midi = config.baseMidi + i;
            return (
              <div className="key-row" key={i}>
                <span className="key-note">
                  {noteName(midi)}
                  <em>{i === 0 ? '根音' : `+${i} 半音`}</em>
                </span>
                <KeyCapture value={config.keys[i] ?? ''} label={`${noteName(midi)} 绑定`} onChange={(k) => setKey(i, k)} />
              </div>
            );
          })}
        </div>
      </section>

      <section className="settings-block">
        <div className="settings-title">
          <b>02 · C4 的上下邻键</b>
          <span>{low} / {high} 单独开两个快捷入口</span>
        </div>
        <div className="neighbor-grid">
          <div className="neighbor-card">
            <span className="neighbor-note">{low}</span>
            <span className="neighbor-role">下方邻键 · 比 {base} 低 1 个半音</span>
            <KeyCapture value={config.neighborLow} label={`${low} 绑定`} onChange={(k) => onChange({ ...config, neighborLow: k })} />
          </div>
          <div className="neighbor-card">
            <span className="neighbor-note">{high}</span>
            <span className="neighbor-role">上方邻键 · 比 {base} 高 1 个半音</span>
            <KeyCapture value={config.neighborHigh} label={`${high} 绑定`} onChange={(k) => onChange({ ...config, neighborHigh: k })} />
          </div>
        </div>
        <p className="settings-note">
          这两个键不参与 12 行主映射，直接触发 {low} / {high}。默认是逗号与句号，适合右手食指/中指。
        </p>
      </section>

      <section className="settings-block">
        <div className="settings-title">
          <b>03 · Shift 取上一键</b>
          <span>黑键优先，无黑键则白键</span>
        </div>
        <label className="switch-row">
          <input
            type="checkbox"
            checked={config.shiftUp}
            onChange={(e) => onChange({ ...config, shiftUp: e.target.checked })}
          />
          <span>按住 Shift 再按任意映射键，触发它上方紧邻的键（+1 半音）</span>
        </label>
        <div className="shift-examples">
          <span>C4 + Shift → C♯4（黑键）</span>
          <span>E4 + Shift → F4（白键）</span>
          <span>B4 + Shift → C5（白键）</span>
        </div>
      </section>

      <div className="settings-actions">
        <button type="button" className="q-btn" onClick={onReset}>恢复默认（C4 / z…m / , .）</button>
        <span className="settings-saved">修改会自动保存到本机 localStorage</span>
      </div>
    </div>
  );
}

export { DEFAULT_KEYBOARD };
