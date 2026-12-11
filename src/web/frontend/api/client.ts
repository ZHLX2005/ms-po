// API 客户端：全部面板操作走 /api，与 CLI 共享同一份 action 声明。
//
// 响应包约定 { ok: true, data } / { ok: false, error, code }。
// 失败时抛 ApiError 并带上 .code —— 调用方可据此区分「业务冲突」与「参数错误」，
// 而不是像改造前那样只能对错误文案做字符串匹配。
const DEFAULT_TIMEOUT_MS = 30000;

// 令牌放 localStorage：刷新页面不用重新输口令；退出登录只清这一项。
// 键名带应用前缀，同域下若还有别的面板不会互相踩。
const TOKEN_KEY = 'ms-po.token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* 隐私模式下写不进去就退化成「本次会话有效」，不阻断登录 */
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* 同上 */
  }
}

/** 令牌失效时广播：登录门监听它，把界面切回口令框。 */
export const UNAUTHORIZED_EVENT = 'ms-po:unauthorized';

export interface ApiOptions {
  method?: string;
  body?: unknown;
  timeoutMs?: number;
}

export class ApiError extends Error {
  code?: string;
  details?: unknown;
  constructor(message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || DEFAULT_TIMEOUT_MS);

  try {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers['x-ms-po-token'] = token;
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers: Object.keys(headers).length ? headers : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: ctrl.signal,
    });
    let json: { ok?: boolean; error?: string; code?: string; details?: unknown; data?: T };
    try {
      json = await res.json();
    } catch {
      throw new ApiError(`HTTP ${res.status}`);
    }
    if (!json.ok) {
      // 401 一律当「票过期了」处理：清掉本地令牌 + 广播，登录门接管
      if (res.status === 401 || json.code === 'UNAUTHORIZED') {
        clearToken();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      const err = new ApiError(json.error || '请求失败');
      err.code = json.code;
      err.details = json.details;
      throw err;
    }
    return json.data as T;
  } catch (e) {
    // AbortError 的原生文案是「The operation was aborted」，对用户没有意义
    if (e instanceof ApiError) throw e;
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new ApiError('请求超时（本地服务无响应）');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
