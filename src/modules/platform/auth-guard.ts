// 访问口令与令牌（Node 侧）：serve 启动时给一个密码，面板先换 token 再调接口。
//
// 三个决定：
//   1. **无状态令牌**：`ms1.<到期毫秒>.<HMAC>`。服务端只存一把进程内随机密钥，
//      重启即全部失效（对单人面板是优点：重启等于「踢掉所有已登录设备」）。
//   2. **常量时间比对**：密码与签名都用 timingSafeEqual 比摘要，不用 ===，
//      免得按字符差异泄漏时序。
//   3. **失败退避**：连续错密码先慢后拒（60 秒内 8 次封顶），
//      公网裸奔的口令框必须挡一下暴力枚举。
import { createHmac, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { blocked, unauthorized } from '../../core/errors/index.js';

const TOKEN_PREFIX = 'ms1';
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 天
const MAX_FAILS = 8;
const FAIL_WINDOW_MS = 60 * 1000;
const FAIL_DELAY_MS = 400;

const digest = (s: string): Buffer => createHash('sha256').update(s, 'utf8').digest();

export interface IssuedToken {
  token: string;
  expiresAt: number;
  ttlMs: number;
}

export class AuthGuard {
  private password = '';
  private secret = randomBytes(32);
  private ttlMs = DEFAULT_TTL_MS;
  private fails: number[] = [];
  /** 当前请求带的令牌：action 拿不到 req，用 ALS 让它能自报「我已经登录了」 */
  private readonly ctx = new AsyncLocalStorage<{ token: string | null }>();

  /** 启动时调用；空密码 = 不启用鉴权（默认只绑回环时的形态）。 */
  configure(password: string | undefined, ttlMs = DEFAULT_TTL_MS): void {
    this.password = (password ?? '').trim();
    this.ttlMs = ttlMs;
    this.secret = randomBytes(32);
    this.fails = [];
  }

  get required(): boolean {
    return this.password.length > 0;
  }

  get ttlDays(): number {
    return Math.round(this.ttlMs / (24 * 60 * 60 * 1000));
  }

  runWithToken<T>(token: string | null, fn: () => T): T {
    return this.ctx.run({ token }, fn);
  }

  currentToken(): string | null {
    return this.ctx.getStore()?.token ?? null;
  }

  /** 校验密码并签发令牌；错密码抛 401，太频繁抛 409。 */
  async login(candidate: string): Promise<IssuedToken> {
    if (!this.required) throw unauthorized('这台面板没有设置密码（启动时加 --password 才有登录）');
    this.guardRate();
    if (!this.equal(candidate, this.password)) {
      this.fails.push(Date.now());
      await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
      throw unauthorized('密码不对');
    }
    this.fails = [];
    return this.issue();
  }

  issue(): IssuedToken {
    const expiresAt = Date.now() + this.ttlMs;
    const body = `${TOKEN_PREFIX}.${expiresAt}`;
    const sig = createHmac('sha256', this.secret).update(body).digest('base64url');
    return { token: `${body}.${sig}`, expiresAt, ttlMs: this.ttlMs };
  }

  /** 令牌是否有效（签名对得上、没过期）。 */
  verify(token: string | null | undefined): boolean {
    if (!this.required || !token) return false;
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return false;
    const [, expRaw, sig] = parts as [string, string, string];
    const exp = Number(expRaw);
    if (!Number.isFinite(exp) || exp <= Date.now()) return false;
    const expect = createHmac('sha256', this.secret).update(`${TOKEN_PREFIX}.${expRaw}`).digest('base64url');
    return this.equal(sig, expect);
  }

  /** 当前请求是否已登录（供 auth.state 用）。 */
  get authedNow(): boolean {
    return !this.required || this.verify(this.currentToken());
  }

  private guardRate(): void {
    const now = Date.now();
    this.fails = this.fails.filter((t) => now - t < FAIL_WINDOW_MS);
    if (this.fails.length >= MAX_FAILS) throw blocked('密码错误次数太多，等一分钟再试');
  }

  private equal(a: string, b: string): boolean {
    const da = digest(a);
    const db = digest(b);
    return timingSafeEqual(da, db) && a.length === b.length;
  }
}

/** 全进程唯一守卫：serve 配置它，api 路由器与 auth 中间件读它。 */
export const authGuard = new AuthGuard();
