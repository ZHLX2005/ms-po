// 登录门：面板在最外层套一层「先问再开」。
//
// 它不接管路由，只回答一件事——这台面板现在要不要口令。三态：
//   checking  正在问 /api/auth/state（此时不画东西，避免闪一下内容）
//   locked    需要口令且还没有票：画口令页，其它什么都不挂载
//   open      不需要口令，或票有效：正常渲染整棵面板
//
// 令牌失效（401）由 api client 广播 ms-po:unauthorized，这里退回 locked，
// 所以「服务端重启 / 口令换了 / 票过期」都表现为一次性回到登录框，而不是一堆报错弹窗。
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, setToken, UNAUTHORIZED_EVENT } from '../api/client.js';

type Phase = 'checking' | 'locked' | 'open';

interface AuthState {
  required: boolean;
  authed: boolean;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    try {
      const s = await api<AuthState>('/api/auth/state');
      setPhase(s.required && !s.authed ? 'locked' : 'open');
    } catch {
      // 服务没起来 / 网络断了：放行到面板，让面板自己的错误提示说话
      setPhase('open');
    }
  }, []);

  useEffect(() => {
    void check();
    const back = () => setPhase('locked');
    window.addEventListener(UNAUTHORIZED_EVENT, back);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, back);
  }, [check]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !password.trim()) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<{ token: string }>('/api/auth/login', {
        method: 'POST',
        body: { password: password.trim() },
        timeoutMs: 15000,
      });
      setToken(r.token);
      setPassword('');
      setPhase('open');
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'checking') return <div className="ag-blank" />;
  if (phase === 'open') return <>{children}</>;

  return (
    <div className="ag-wrap">
      <form className="ag-card" onSubmit={submit}>
        <div className="ag-mark">ms-po</div>
        <div className="ag-staff" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} />
          ))}
        </div>
        <label className="ag-label" htmlFor="ag-pw">
          访问口令
        </label>
        <input
          id="ag-pw"
          className="ag-input"
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="启动日志里的那一串"
        />
        {error ? <p className="ag-error">{error}</p> : null}
        <button className="btn ag-submit" type="submit" disabled={busy || !password.trim()}>
          {busy ? '验证中…' : '进入面板'}
        </button>
        <p className="ag-hint">
          口令在服务端启动时指定：<code>serve --password …</code>；绑 0.0.0.0 且没给密码时会随机生成并打印。
        </p>
      </form>
    </div>
  );
}
