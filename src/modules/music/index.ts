// 乐理工作台模块：讲解文案可被 agent 用 CLI 直接改，web 面板按 API 显示。
import { ModuleBase } from '../../runtime/types/module.js';
import { zodActionsOf } from '../../runtime/action-decorator.js';
import type { ZodBoundAction } from '../../runtime/action-decorator.js';
import { container } from '../../runtime/container.js';
import type { Container } from '../../runtime/container.js';
import { ACTIONS } from './actions/_manifest.generated.js';

export class MusicModule extends ModuleBase {
  override readonly id = 'music';
  override readonly title = '乐理工作台';
  override readonly order = 5;

  override readonly actions!: ZodBoundAction[];

  constructor(c: Container = container) {
    super();
    this.actions = ACTIONS.flatMap((Cls) => zodActionsOf(c.create(Cls)));
  }
}

export const musicModule = new MusicModule();
