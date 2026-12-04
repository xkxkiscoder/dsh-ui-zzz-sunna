# AGENTS.md

给 AI 编码助手的速查。人类读者：用法见 [README.md](README.md)，实现细节见
[DEVELOPING.md](DEVELOPING.md)。

## 协作约定

**禁止私自提交和推送。** 改文件、构建、测试、验证都可以照常做，但 `git add`、
`git commit`、`git push`、`git tag`，以及任何会触发 CI 的操作，都必须等仓库所有者
明确要求之后再执行。做完改动就停下来汇报：改了什么、动了哪几个文件、验证结果如何。
不要替仓库所有者决定什么时候入库。

## 项目

dsh 客户端的外观插件，作为组合包（bundle）被 Loader 加载，分两半：

| 半 | 入口 | 跑在哪 | 职责 |
| --- | --- | --- | --- |
| node | `src/index.ts` | dsh 主进程 | 把 `assets/` 挂成一条 http 路由 |
| client | `src/client/index.ts` | 浏览器 | token 覆盖层、样式表、图层元素、画板、启动动画 |

共享契约在 `src/paths.ts`：路由前缀 + 扩展名白名单，两半都从这里取，避免各自写一份而漂移。

## 改动的标准流程

```sh
npm run build     # 必须：prepare 已改为 prepack，本地 install 不再自动构建
```

然后：

- **只改了 `src/client/`** —— HMR 会自动重载页面，不用重启；
- **改了 `src/index.ts` 或 `src/paths.ts`** —— **必须重启 dsh**。这两处的代码只在启动时
  执行一次，热重载碰不到它们。

提交前跑 `npm run check`（测试 + 类型检查 + 构建）。

## 硬性约定

- 注释解释*为什么*，不复述代码在*做什么*。读完代码就能知道的事不要写进注释。
- 新增素材放 `assets/<用途>/<角色>/`（如 `backgrounds/sunna/`、`icons/airui/`、`videos/sunna/`），**同时**把扩展名加进 `src/paths.ts` 的 `ASSET_EXTENSIONS`。
- 改 `test/client.test.mjs` 的断言之前，先确认不是实现写错了。
- `tsconfig` 开了 `exactOptionalPropertyTypes`，可选属性要显式写 `| undefined`。

## 踩过的坑

**别往 profile 的 `cordis.patch.yml` 里手写 insert。**
本包自带的 `cordis.patch.yml` 已经声明了插件行，bundle 被选中时 Loader 会自动应用。
再补一条同 `id` 同 `name` 的条目，会让 `plugin-manager` 的 `removeBundle` 永远抛
`bundle-in-use` —— 它检查 Loader 里是否还有与 bundle 声明行同 id 同 name 的已激活条目，
而手写那条不受 bundles 增删影响。卸载流程是「从 `dsh.profile.bundles` 移除 → 卸载运行时
贡献 → `pnpm remove`」，第二步失败后面都不执行，包会一直留在 `dependencies` 里卸不掉。

**`webServer` 要用 `ctx.inject`，不要用 `ctx.get`。**
冷启动时 `ctx.get('webServer')` 可能返回 undefined，那样路由永远不会注册。症状极具
误导性：配色和画板都正常，只有图片 404，看起来像是素材坏了。

**CSS 自定义属性在声明它的元素上解析。**
把 `color-mix(...)` 发布到 `:root` 再在别处 `var()` 引用，混色按 `:root` 继承到的值算，
而不是引用处的值。需要按元素算就发布裸值，在目标元素自己的规则里组装。

**素材走 http 路由，不要内联 base64。**
换图只需替换 `assets/` 里的文件，不用碰 bundle。视频同理（`.mp4` 已在白名单里）。

**透明要按白名单做，不要按黑名单打补丁。**
壁纸是 `body::after` 的屏幕空间地面，放 `z-index: 0`，`#root` 抬到 `1`，功能界面（菜单、设置、
全局页面）靠自己的实底天然挡住它。需要透的是 shell 装饰层：包含 `[data-shell-overlay]` 的容器链、
frame 的所有直接子列（侧栏 / 中列 / 右列 / 底栏）、侧栏根层、composer 容器、会话根。**不要**
反过来逐个找“哪些菜单不该透”——永远会漏，而且新加的面板不会自动被覆盖。

**清背景要清 `background`，不是 `background-color`。**
`[data-composer-seat]` 的底是 `linear-gradient(...)` 遮罩，`scrollFade`、`sidebar-fill` 也都是
渐变。只改 `background-color` 会留下整条黑带；`background: transparent !important` 才清干净。

**CSS Modules 类名是 `_name_hash_line`，匹配子串注意大小写。**
侧栏底部的类叫 `_scrollFade_<hash>`，大写 `F`；原来那条 `span[class*="_fade"]` 匹配不到它，
所以交界处一直黑。匹配哈希类优先用 `[class*="scrollFade"]` 这种模块名，别猜大小写，也尽量
优先用 `data-*` 稳定钩子。

**侧栏立绘不要和底色共用 `background` 层。**
清侧栏底色会把立绘一起清掉；把人物放到侧栏根元素的 `::before`（负 z-index + `isolation: isolate`），
底色透明、人物仍在，透明度滑块也只淡化人物不影响文字。

**壁纸突然全黑，先找没去底的 shell 层。**
依次怀疑：frame 的外层 wrapper、`centerCol`（会话模式下没有 `[data-global-panel]`，旧选择器会漏）、
侧栏根层、composer seat、底栏内部容器。用 `npm run check` 之外，最好用真实生成的样式表在隔离
画布截图验证四块：侧栏、中列、底栏、浮层。

**模板字符串里的 CSS 注释不要用反引号。**
`skin.ts` 的样式是模板字符串拼的，注释里写 `` `_scrollFade` `` 会提前结束字符串，测试直接报
TS 语法错。要引用标识符就用普通引号或直接写名字。

## 发版

1. 改 `package.json` 的 `version`
2. 在 `CHANGELOG.md` **顶部**加一段 `## [x.y.z] - 日期`（CI 拿它当 Release 正文）
3. `git add -A && git commit -m "chore: release x.y.z" && git push`
4. `git tag vx.y.z && git push origin vx.y.z`

推 tag 后 GitHub Actions 会跑测试、构建、用 OIDC 发布到 npm，并从 CHANGELOG 取对应段落
建 Release。全程不需要 token 或 2FA。

`v0.1.0` 到 `v0.1.4` 已经发布过，不要移动这些 tag。
