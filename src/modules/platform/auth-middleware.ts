// 鉴权中间件：HTTP 请求进入 action 前的第一道闸。
//
// 只在 serve 给了密码时生效——本机默认（127.0.0.1、没配密码）保持零摩擦，
// 面板还是点开就用。`access: 'public'` 的 action（登录、状态探测、健康检查）放行，
// 这样登录页本身不需要令牌。
import type { ActionMiddleware } from '../../runtime/middleware.js';
import { unauthorized } from '../../core/errors/index.js';
import { authGuard } from './auth-guard.js';

export const authMiddleware: ActionMiddleware = {
  id: 'platform.auth',
  async handle(call, next) {
    if (!authGuard.required) return next();
    if (call.action.access === 'public') return next();
    if (authGuard.verify(call.token)) return next();
    throw unauthorized('需要登录：先在面板输入访问口令');
  },
};
