// action 中间件：HTTP 通道在「入参校验通过、执行 action」之间跑一条责任链。
//
// 为什么放在这里而不是塞进 ApiRouter：鉴权、限流、审计这类横切关注点一旦写进路由循环，
// 就会变成「每个 if 一个特例」；而 action 层又拿不到 req（action 只有 zod 入参）。
// 中间件正好卡在两者之间——能看请求（headers / path），也能看即将执行的 action 声明
// （id、access 标记），但不污染任何 action 的签名。
//
// 约定：
//   - 中间件只作用于 HTTP 通道。CLI 是同一台机器上的本机调用，鉴权没有意义，
//     而且 `ms-po score list` 会连带失效（运维脚本全断）。
//   - 顺序按 use() 注册顺序执行，异常直接冒泡成 NxError（router 统一映射状态码）。
//   - action 声明 `access: 'public'` 即跳过鉴权类中间件，不需要在白名单里加路径字符串。
import type { IncomingMessage } from 'node:http';
import type { ZodBoundAction } from './action-decorator.js';

export interface ActionCall {
  channel: 'http';
  /** 即将执行的 action 声明 */
  action: ZodBoundAction;
  /** 解析后的 zod 入参 */
  input: unknown;
  method: string;
  path: string;
  headers: IncomingMessage['headers'];
  /** 请求方带来的令牌（Authorization: Bearer 或 x-ms-po-token），没有就是 null */
  token: string | null;
}

export type Next = () => Promise<unknown>;

export interface ActionMiddleware {
  id: string;
  handle(call: ActionCall, next: Next): Promise<unknown>;
}

/** 责任链：把 N 个中间件折成一层套一层的函数（最后一个 next 是 action 本身）。 */
export class MiddlewareStack {
  private readonly list: ActionMiddleware[] = [];

  use(mw: ActionMiddleware): this {
    this.list.push(mw);
    return this;
  }

  get ids(): string[] {
    return this.list.map((m) => m.id);
  }

  run(call: ActionCall, terminal: Next): Promise<unknown> {
    let next: Next = terminal;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const mw = this.list[i]!;
      const downstream = next;
      next = () => mw.handle(call, downstream);
    }
    return next();
  }
}

/** 从请求头取令牌：Bearer 优先，其次 x-ms-po-token（面板前端用后者，省得和代理打架）。 */
export function tokenOf(headers: IncomingMessage['headers']): string | null {
  const auth = headers.authorization;
  if (typeof auth === 'string' && /^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, '').trim() || null;
  const own = headers['x-ms-po-token'];
  const raw = Array.isArray(own) ? own[0] : own;
  return raw && raw.trim() ? raw.trim() : null;
}
