// AUTO-GENERATED —— 由 scripts/gen-api-client.mjs（src/runtime/codegen.ts）生成，勿手改。
//
// 类型来自 zod schema（import type，zod 运行时不进浏览器包）；运行时校验在服务端
// （runtime/zod-bridge.ts，CLI 与 HTTP 共用同一份 schema）。传输层是手写的那一半：
// 调 createApiClient 时传入 api/client.ts 的 api() 即可。
// 重新生成：pnpm gen:api。新鲜度由 tests/unit/api-client.test.mjs 对账。

import type { z } from 'zod';
import type {
  homeGreetInput,
  settingSetInput,
} from '../../../modules/home/schemas.js';
import type {
  musicPracticeScoreDeleteInput,
  musicPracticeScoreExportXmlInput,
  musicPracticeScoreImportXmlInput,
  musicPracticeScoreSaveInput,
} from '../../../modules/music-practice/schemas.js';
import type {
  musicqnaContentSetInput,
} from '../../../modules/musicqna/schemas.js';
import type {
  platformAuthLoginInput,
} from '../../../modules/platform/schemas.js';
import type {
  skillGetInput,
  skillInstallInput,
} from '../../../modules/skill/schemas.js';
import type {
  BootstrapAction,
  GetSettingsAction,
  GreetAction,
  HealthAction,
  RoutesAction,
  SetSettingsAction,
} from '../../../modules/home/actions/_manifest.generated.js';
import type {
  ScoreDeleteAction,
  ScoreExportXmlAction,
  ScoreImportXmlAction,
  ScoreListAction,
  ScoreSaveAction,
} from '../../../modules/music-practice/actions/_manifest.generated.js';
import type {
  ContentGetAction,
  ContentSetAction,
} from '../../../modules/musicqna/actions/_manifest.generated.js';
import type {
  AuthLoginAction,
  AuthStateAction,
} from '../../../modules/platform/actions/_manifest.generated.js';
import type {
  InstallAction,
  SkillGetAction,
  SkillGroupsAction,
  SkillListAction,
} from '../../../modules/skill/actions/_manifest.generated.js';

/** 传输层契约（手写的那一半）：返回 data（错误信封由 api() 拆好，失败即 throw）。 */
export interface Transport {
  request(method: string, path: string, body?: unknown): Promise<unknown>;
}

export interface ApiClient {
/** 用 serve 启动时设置的密码换一个令牌（后续请求带 authorization: Bearer <token>） */
  login(input: z.input<typeof platformAuthLoginInput>): Promise<Awaited<ReturnType<InstanceType<typeof AuthLoginAction>['login']>>>;
/** 查看面板是否需要登录、当前令牌是否有效 */
  state(): Promise<Awaited<ReturnType<InstanceType<typeof AuthStateAction>['state']>>>;
/** 一次取齐面板启动所需的全部上下文 */
  bootstrap(): Promise<Awaited<ReturnType<InstanceType<typeof BootstrapAction>['bootstrap']>>>;
/** 读取全部设置（含头部导航分组 / 隐藏 / 平铺顺序） */
  get(): Promise<Awaited<ReturnType<InstanceType<typeof GetSettingsAction>['getSettings']>>>;
/** 打个招呼（演示动作：问候次数累计进本机存储） */
  greet(input: z.input<typeof homeGreetInput>): Promise<Awaited<ReturnType<InstanceType<typeof GreetAction>['greet']>>>;
/** 自检：存储目录是否可写 */
  health(): Promise<Awaited<ReturnType<InstanceType<typeof HealthAction>['health']>>>;
/** 列出 CLI 命令与 HTTP 路由的对照表 */
  routes(): Promise<Awaited<ReturnType<InstanceType<typeof RoutesAction>['routes']>>>;
/** 修改设置（PATCH 语义：只改传入的项） */
  set(input?: z.input<typeof settingSetInput>): Promise<Awaited<ReturnType<InstanceType<typeof SetSettingsAction>['setSettings']>>>;
/** 读取知识问答的讲解文案（默认值 + CLI 改过的覆盖层） */
  contentGet(): Promise<Awaited<ReturnType<InstanceType<typeof ContentGetAction>['get']>>>;
/** 改一条讲解文案（--key scales.intro --text "…"） */
  contentSet(input: z.input<typeof musicqnaContentSetInput>): Promise<Awaited<ReturnType<InstanceType<typeof ContentSetAction>['set']>>>;
/** 删除一份练习谱（<id>；内置示例删掉后不再出现，重新落盘可恢复） */
  delete(input: z.input<typeof musicPracticeScoreDeleteInput>): Promise<Awaited<ReturnType<InstanceType<typeof ScoreDeleteAction>['remove']>>>;
/** 导出练习谱为 MusicXML 4.0（--id <id>；带原始 MusicXML 的谱原样吐回） */
  exportXml(input: z.input<typeof musicPracticeScoreExportXmlInput>): Promise<Awaited<ReturnType<InstanceType<typeof ScoreExportXmlAction>['exportXml']>>>;
/** 导入 MusicXML 为练习谱（--file <musicxml> 或 xml 字段），同 id 覆盖 */
  importXml(input?: z.input<typeof musicPracticeScoreImportXmlInput>): Promise<Awaited<ReturnType<InstanceType<typeof ScoreImportXmlAction>['importXml']>>>;
/** 列出练习谱（内置示例 + 已落盘的），用于跟手练习 */
  list(): Promise<Awaited<ReturnType<InstanceType<typeof ScoreListAction>['list']>>>;
/** 落盘一份练习谱（--file 谱子.json 或 --score "{…}"），同 id 覆盖 */
  save(input?: z.input<typeof musicPracticeScoreSaveInput>): Promise<Awaited<ReturnType<InstanceType<typeof ScoreSaveAction>['save']>>>;
/** 导出 skill 文档（并幂等安装） */
  skillGet(input?: z.input<typeof skillGetInput>): Promise<Awaited<ReturnType<InstanceType<typeof SkillGetAction>['get']>>>;
/** 列出每个 group 含哪些 skill */
  groups(): Promise<Awaited<ReturnType<InstanceType<typeof SkillGroupsAction>['groups']>>>;
/** 安装 skill、整组 skill 或全部 skill */
  install(input?: z.input<typeof skillInstallInput>): Promise<Awaited<ReturnType<InstanceType<typeof InstallAction>['install']>>>;
/** 列出可装的 skill 与 group */
  skillList(): Promise<Awaited<ReturnType<InstanceType<typeof SkillListAction>['list']>>>;
}

export function createApiClient(transport: Transport): ApiClient {
  return {
    // action: platform.auth.login
    async login(input: z.input<typeof platformAuthLoginInput>) {
      const inp = input ?? ({} as z.input<typeof platformAuthLoginInput>);
      const path = `/api/auth/login`;
      const body = { "password": inp["password"] };
      return (await transport.request("POST", path, body)) as Awaited<ReturnType<InstanceType<typeof AuthLoginAction>['login']>>;
    },
    // action: platform.auth.state
    async state() {
      const path = `/api/auth/state`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof AuthStateAction>['state']>>;
    },
    // action: home.bootstrap
    async bootstrap() {
      const path = `/api/bootstrap`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof BootstrapAction>['bootstrap']>>;
    },
    // action: setting.get
    async get() {
      const path = `/api/settings`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof GetSettingsAction>['getSettings']>>;
    },
    // action: home.greet
    async greet(input: z.input<typeof homeGreetInput>) {
      const inp = input ?? ({} as z.input<typeof homeGreetInput>);
      const path = `/api/greet`;
      const body = { "name": inp["name"], "loud": inp["loud"] };
      return (await transport.request("POST", path, body)) as Awaited<ReturnType<InstanceType<typeof GreetAction>['greet']>>;
    },
    // action: home.health
    async health() {
      const path = `/api/health`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof HealthAction>['health']>>;
    },
    // action: home.routes
    async routes() {
      const path = `/api/routes`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof RoutesAction>['routes']>>;
    },
    // action: setting.set
    async set(input?: z.input<typeof settingSetInput>) {
      const inp = input ?? ({} as z.input<typeof settingSetInput>);
      const path = `/api/settings`;
      const body = { "key": inp["key"], "value": inp["value"], "set": inp["set"], "dry-run": inp["dry-run"] };
      return (await transport.request("PATCH", path, body)) as Awaited<ReturnType<InstanceType<typeof SetSettingsAction>['setSettings']>>;
    },
    // action: musicqna.content.get
    async contentGet() {
      const path = `/api/musicqna/content`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof ContentGetAction>['get']>>;
    },
    // action: musicqna.content.set
    async contentSet(input: z.input<typeof musicqnaContentSetInput>) {
      const inp = input ?? ({} as z.input<typeof musicqnaContentSetInput>);
      const path = `/api/musicqna/content`;
      const body = { "key": inp["key"], "text": inp["text"] };
      return (await transport.request("POST", path, body)) as Awaited<ReturnType<InstanceType<typeof ContentSetAction>['set']>>;
    },
    // action: music-practice.score.delete
    async delete(input: z.input<typeof musicPracticeScoreDeleteInput>) {
      const inp = input ?? ({} as z.input<typeof musicPracticeScoreDeleteInput>);
      const path = `/api/music-practice/scores`;
      const body = { "id": inp["id"] };
      return (await transport.request("DELETE", path, body)) as Awaited<ReturnType<InstanceType<typeof ScoreDeleteAction>['remove']>>;
    },
    // action: music-practice.score.export-xml
    async exportXml(input: z.input<typeof musicPracticeScoreExportXmlInput>) {
      const inp = input ?? ({} as z.input<typeof musicPracticeScoreExportXmlInput>);
      let path = `/api/music-practice/scores/export-xml`;
      const q = new URLSearchParams();
      if (inp["id"] !== undefined) q.set("id", String(inp["id"]));
      const query = q.toString();
      if (query) path += (path.includes('?')) ? '&' + query : '?' + query;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof ScoreExportXmlAction>['exportXml']>>;
    },
    // action: music-practice.score.import-xml
    async importXml(input?: z.input<typeof musicPracticeScoreImportXmlInput>) {
      const inp = input ?? ({} as z.input<typeof musicPracticeScoreImportXmlInput>);
      const path = `/api/music-practice/scores/import-xml`;
      const body = { "xml": inp["xml"], "file": inp["file"], "id": inp["id"], "title": inp["title"], "source": inp["source"] };
      return (await transport.request("POST", path, body)) as Awaited<ReturnType<InstanceType<typeof ScoreImportXmlAction>['importXml']>>;
    },
    // action: music-practice.score.list
    async list() {
      const path = `/api/music-practice/scores`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof ScoreListAction>['list']>>;
    },
    // action: music-practice.score.save
    async save(input?: z.input<typeof musicPracticeScoreSaveInput>) {
      const inp = input ?? ({} as z.input<typeof musicPracticeScoreSaveInput>);
      const path = `/api/music-practice/scores`;
      const body = { "file": inp["file"], "score": inp["score"] };
      return (await transport.request("POST", path, body)) as Awaited<ReturnType<InstanceType<typeof ScoreSaveAction>['save']>>;
    },
    // action: skill.get
    async skillGet(input?: z.input<typeof skillGetInput>) {
      const inp = input ?? ({} as z.input<typeof skillGetInput>);
      let path = `/api/skill-content`;
      const q = new URLSearchParams();
      if (inp["name"] !== undefined) q.set("name", String(inp["name"]));
      if (inp["ref"] !== undefined) q.set("ref", String(inp["ref"]));
      if (inp["to"] !== undefined) q.set("to", String(inp["to"]));
      if (inp["force"] !== undefined) q.set("force", String(inp["force"]));
      const query = q.toString();
      if (query) path += (path.includes('?')) ? '&' + query : '?' + query;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof SkillGetAction>['get']>>;
    },
    // action: skill.groups
    async groups() {
      const path = `/api/skill-groups`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof SkillGroupsAction>['groups']>>;
    },
    // action: skill.install
    async install(input?: z.input<typeof skillInstallInput>) {
      const inp = input ?? ({} as z.input<typeof skillInstallInput>);
      const path = `/api/skill-install`;
      const body = { "name": inp["name"], "all": inp["all"], "group": inp["group"], "to": inp["to"], "force": inp["force"] };
      return (await transport.request("POST", path, body)) as Awaited<ReturnType<InstanceType<typeof InstallAction>['install']>>;
    },
    // action: skill.list
    async skillList() {
      const path = `/api/skills`;
      return (await transport.request("GET", path)) as Awaited<ReturnType<InstanceType<typeof SkillListAction>['list']>>;
    },
  };
}
