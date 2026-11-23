// music 域契约：讲解文案的读 / 改。CLI 与 HTTP 共用同一份输入校验。
import { z } from 'zod';

export const musicContentGetInput = z.object({});

export const musicContentSetInput = z.object({
  key: z.string().min(1, 'key 不能为空'),
  text: z.string().min(1, 'text 不能为空').max(2000, '单条文案最多 2000 字'),
});
