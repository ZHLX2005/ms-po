// 知识问答模块（Q&A）：一题一页的乐理讲解，讲解文案可被 agent 用 CLI 直接改。
import { ModuleBase } from '../../runtime/types/module.js';
import { zodActionsOf } from '../../runtime/action-decorator.js';
import type { ZodBoundAction } from '../../runtime/action-decorator.js';
import { container } from '../../runtime/container.js';
import type { Container } from '../../runtime/container.js';
import { ACTIONS } from './actions/_manifest.generated.js';

export class MusicQnaModule extends ModuleBase {
  override readonly id = 'musicqna';
  override readonly title = '乐理问答';
  override readonly order = 5;

  override readonly actions!: ZodBoundAction[];

  constructor(c: Container = container) {
    super();
    this.actions = ACTIONS.flatMap((Cls) => zodActionsOf(c.create(Cls)));
  }
}

export const musicQnaModule = new MusicQnaModule();
