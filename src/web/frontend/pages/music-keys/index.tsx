// 键盘与钢琴设置：很内层的一页（#/music-keys）。
//
// 只有真的想用电脑键盘弹琴的人才会走到这里；练习页默认不展示任何键位信息，
// 钢琴坞上的键位说明也在那一页关掉了。底部钢琴在这一页是「实时测试器」：
// 每个绑定的键都标在琴键上，按一下就知道改没改对。
import { useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import InnerTop from '../../components/inner-top';
import PianoDock from '../../components/piano/PianoDock';
import KeyboardSettings from '../../components/piano/KeyboardSettings';
import { DEFAULT_KEYBOARD, buildKeyMap, keyLabel, loadKeyboard, saveKeyboard } from '../../components/piano/keyboard';
import { DEFAULT_TIMBRE, synth, type Timbre } from '../../components/piano/synth';
import { noteName } from '../../components/theory/theory';
import type { MarkMap } from '../../components/piano';
import type { KeyboardConfig } from '../../components/piano/types';
import '../../assets/music-stage.css';

export default function MusicKeysPage() {
  const location = useLocation();
  const raw = (location.state as { from?: string } | null)?.from;
  const from = raw && raw.startsWith('/') ? raw : '/music-practice';

  const [keyboard, setKeyboard] = useState<KeyboardConfig>(() => loadKeyboard());
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [timbre, setTimbre] = useState<Timbre>(DEFAULT_TIMBRE);
  const [volume, setVolume] = useState(0.55);

  // 绑了键的音高亮在琴键上：这一页的钢琴是设置页的一部分，不是舞台
  const marks = useMemo<MarkMap>(() => {
    const m: MarkMap = {};
    for (const [key, midi] of buildKeyMap(keyboard)) {
      m[midi] = { label: keyLabel(key), sub: noteName(midi), tone: 'tone', dot: true };
    }
    return m;
  }, [keyboard]);

  const update = useCallback((next: KeyboardConfig) => {
    setKeyboard(next);
    saveKeyboard(next);
  }, []);

  const down = useCallback(
    (midi: number) => {
      synth.play(midi, timbre, 0.95);
      setPressed((cur) => new Set(cur).add(midi));
    },
    [timbre],
  );

  const up = useCallback((midi: number) => {
    synth.stop(midi);
    setPressed((cur) => {
      const next = new Set(cur);
      next.delete(midi);
      return next;
    });
  }, []);

  return (
    <div className="lab-page">
      <InnerTop backTo={from} backLabel="返回" />

      <main className="lab-main">
        <section className="lab-work">
          <KeyboardSettings
            config={keyboard}
            onChange={update}
            onReset={() => update({ ...DEFAULT_KEYBOARD, keys: [...DEFAULT_KEYBOARD.keys] })}
          />
        </section>
      </main>

      <PianoDock
        marks={marks}
        pressed={pressed}
        onDown={down}
        onUp={up}
        keyboard={keyboard}
        timbre={timbre}
        setTimbre={setTimbre}
        volume={volume}
        setVolume={(v) => {
          setVolume(v);
          synth.setVolume(v);
        }}
      />
    </div>
  );
}
