// 跟手练习模块：练习谱（AI 识别简谱截图后的结构化数据）由 agent 用 CLI 落盘，
// web 面板按 API 读出来练。后端只做「关键存储」，练习体验全在前端。
import { ModuleBase } from '../../runtime/types/module.js';
import { zodActionsOf } from '../../runtime/action-decorator.js';
import type { ZodBoundAction } from '../../runtime/action-decorator.js';
import { container } from '../../runtime/container.js';
import type { Container } from '../../runtime/container.js';
import { ACTIONS } from './actions/_manifest.generated.js';

export class MusicPracticeModule extends ModuleBase {
  override readonly id = 'music-practice';
  override readonly title = '跟手练习';
  override readonly order = 6;

  override readonly actions!: ZodBoundAction[];

  constructor(c: Container = container) {
    super();
    this.actions = ACTIONS.flatMap((Cls) => zodActionsOf(c.create(Cls)));
  }
}

export const musicPracticeModule = new MusicPracticeModule();
