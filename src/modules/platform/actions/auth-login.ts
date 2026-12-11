// platform.auth.login —— 用访问口令换令牌（面板登录页 / curl / agent 共用一条）。
//
// access: 'public' —— 登录本身当然不能要令牌，否则第一个请求永远过不去。
// 令牌放 `authorization: Bearer …` 或 `x-ms-po-token` 都认（见 runtime/middleware.ts）。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { platformAuthLoginInput } from '../schemas.js';
import { authGuard } from '../auth-guard.js';

export class AuthLoginAction extends ActionBase {
  @action({
    id: 'platform.auth.login',
    cli: ['auth', 'login'],
    http: ['POST', '/api/auth/login'],
    access: 'public',
    summary: '用 serve 启动时设置的密码换一个令牌（后续请求带 authorization: Bearer <token>）',
    input: platformAuthLoginInput,
    render: (r: { token: string; ttlDays: number }) => `令牌（${r.ttlDays} 天有效）：\n${r.token}`,
  })
  async login(ctx: z.output<typeof platformAuthLoginInput>) {
    const issued = await authGuard.login(ctx.password);
    return { token: issued.token, expiresAt: issued.expiresAt, ttlDays: authGuard.ttlDays };
  }
}
