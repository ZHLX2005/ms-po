// 平台模块的入参契约。codegen 按模块分文件引 schema（modules/<域>/schemas.ts），
// 所以登录 / 状态这两个有 http 入口的 action 必须把 schema 放在这里，而不是写在 action 文件里。
import { z } from 'zod';

/** platform.auth.login 的入参：一句口令。 */
export const platformAuthLoginInput = z.object({
  password: z.string().min(1),
});

/** platform.auth.state 的入参：空（它只是探一下要不要登录）。 */
export const platformAuthStateInput = z.object({});
