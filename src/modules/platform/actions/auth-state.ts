// platform.auth.state —— 登录页用它回答两个问题：这台面板要不要登录、我现在的票还作不作数。
//
// access: 'public'：要登录时也必须是匿名可问的，否则前端连「该不该弹登录框」都不知道。
import { z } from 'zod';
import { action } from '../../../runtime/action-decorator.js';
import { ActionBase } from '../../../runtime/action-base.js';
import { platformAuthStateInput } from '../schemas.js';
import { authGuard } from '../auth-guard.js';

export class AuthStateAction extends ActionBase {
  @action({
    id: 'platform.auth.state',
    cli: ['auth', 'state'],
    http: ['GET', '/api/auth/state'],
    access: 'public',
    summary: '查看面板是否需要登录、当前令牌是否有效',
    input: platformAuthStateInput,
    render: (r: { required: boolean; authed: boolean }) =>
      r.required ? (r.authed ? '需要登录：已登录' : '需要登录：未登录') : '不需要登录（未设置密码）',
  })
  async state(_ctx: z.output<typeof platformAuthStateInput>) {
    return { required: authGuard.required, authed: authGuard.authedNow, ttlDays: authGuard.ttlDays };
  }
}
