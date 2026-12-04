# 开发说明

面向要改这个包的人。安装与使用见 [`README.md`](README.md)。

本包是仓外插件，两条 half、三条注入路径：

- **token 覆盖层**（client）—— 通过 `ctx.theme.overrideTokens()` 把一组 `--dsw-alias-*`
  变量叠加到当前生效的主题上。基础色板、用户选的 light/dark/system 偏好、字号全部不动；
  ui-theme 把覆盖层折进快照，ui-layout 的 presenter 应用到文档上。
- **资产路由**（node）—— 把本包 `assets/` 目录挂成一条 http 路由，供浏览器按 URL 取图。
  所以素材不内联，换图不用碰 base64。
- **定向样式表 + 图层元素**（client）—— 三处 token seam 够不到的表面：背景混合层、
  自由定位的全身立绘、Q 版挂件，以及浅色模式下右侧面板的发色底（该面板和会话列共用
  `--dsw-alias-bg-base`，没有独立槽位）。

三个图层槽位（立绘 / 背景 / 挂件）和"每层用哪套素材"都在
`src/client/slots.ts` 的 `LAYERS` 与 `THEMES` 里。右下角画板可以在运行时切换预设、单独调
每一层，不用重启也不用重新构建。

## 配色来源

配色取自《绝区零》千夏（Sunna）的立绘与角色页
（[wiki.biligame.com/zzz/千夏](https://wiki.biligame.com/zzz/%E5%8D%83%E5%A4%8F)），
不是任意选的一组好看颜色。映射关系：

| token | 角色依据 |
| --- | --- |
| `brand-primary` 青绿 `#08776F` / `#3FD0BC` | 薄荷绿发 + 头顶青绿翼形发饰，她的识别色 |
| `label-*`、`border-*` 冷薄荷灰 | 发色家族，而非中性灰 |
| `sidebar-fill` 极淡玫瑰色 | 粉色是她的舞台装束而非身份色，所以只做底色点缀，不当强调色 |
| `state-error` 红 `#C2364A` / `#F06A7C` | 领口红领结 |
| `state-success` 草绿 `#27752F` / `#4ECB6A` | 发的薄荷绿向草绿偏移，避免与 brand 混淆 |
| `state-warn` 金 `#975F06` / `#E9B43C` | 金色糖果与波点 |
| light 底 近白 | 白衬衫与背后白色天使翅膀 |
| dark 底 `#0C1514` | 发色压在阴影里 |

浅色模式是她的本体观感，深色模式是把同一套绿压在夜色里；两种模式下的 accent 全部通过
WCAG（见「本地校验」）。

## 立绘、挂件与右侧面板

这几处不在 token seam 里，由 `src/client/skin.ts` 生成的样式表加 `src/client/index.ts`
创建的元素处理。

**背景**（两个模式都有）：背景是 app 之下的一张屏幕空间地面，不是盖在整个 UI 上的色罩。
`body::after` 用 `pointer-events: none`、`z-index: 0`，立绘 `z-index: 1`，`#root` 在两者之上
（`z-index: 2`），所以输入框、卡片和菜单天然盖住立绘，立绘又盖住壁纸。**透明只给 shell 装饰层**：
凡是包含 `[data-shell-overlay]` 的容器链（frame 及其外层 wrapper），以及 frame 的所有直接子列
（左侧栏、中列、右列轨道、底栏）、侧栏根层、composer 容器（含它的渐变遮罩）和会话根，全部去掉
背景；侧栏底部那条 `scrollFade` 渐变直接隐藏。功能浮层、卡片不在白名单里。两种模式各取一个能在
自己底色上活下来的混合方式：浅色
`multiply`，深色 `screen`（在 `slots.ts` 的 `BACKGROUND_BLEND`）。

强度就是画板里那个"透明度"滑块本身：**100% 等于真正的不透明**，没有隐藏系数；默认 20%，
因为再往上它就从氛围变成跟正文抢注意力了。两种模式共用同一个强度值，差别只来自混合方式。

背景必须是 `body::after` 而不是一个 div：`mix-blend-mode` 只在与最近的堆叠上下文的背景之间
合成，包一层容器就会把它隔离成一张不合成的普通图。立绘和挂件是真实元素，因为它们不需要混合。

**左右立绘**：两个独立的 `position: fixed` 元素，互不影响，所以可以放在窗口任意位置。
画板分别写 `--dsz-left-*` / `--dsz-right-*` 的 `pos`（横向，0–100vw）与 `pos-y`（纵向，0–100vh）；
元素用 `translate(-50%, -100%)` 以底边中点为锚点。默认左 X=12%、右 X=88%，Y 都是 100%，
分别落在左下角和右下角。大小、透明度和深色图片也各走自己的变量。

**挂件**：`z-index: 10000`，可拖动，是唯一接收指针事件的表面。

**素材怎么到浏览器**：web shell 走本地 http 服务，页面里 `file://` 取不到，而
`overrideTokens` 只传 CSS 值、传不了资源。所以本包的 node half 注册一条 `prefix` 路由
`/dsh-ui-zzz-sunna/assets/`，服务包内 `assets/` 目录（`src/index.ts`，带扩展名白名单 +
路径穿越检查）。可用格式：`.webp` `.png` `.gif` `.jpg` `.jpeg` `.svg`；其他扩展名一律 404。

路由用 `ctx.inject(['webServer'], …)` 而不是一次性 `ctx.get('webServer')`：一次读取只在
webserver 恰好已经就绪时成立，冷启动时这一半可能先跑，于是路由永远不注册 —— 症状很有迷惑性，
颜色和画板都正常，只有图片 404。没有 webserver 的 profile 照样能装本包并拿到品牌色板，只是没有图层。

**右侧面板**（仅浅色模式）：该面板的盒子（`ui-sidebar-right` 的 `.panel`）读
`--dsw-alias-bg-base`，和背后的会话列是同一个 token，所以 alias seam 无法给它独立颜色。
打开时它会挂 `data-sidebar-right-open`，这是一个稳定钩子；在浅色模式下于该元素上重声明整组
token，让整个子树落到发色上：

| 变量 | 值 | 与底色的对比度 |
| --- | --- | --- |
| `--dsw-alias-bg-base` | `#73CAC0` 发色中间调 | — |
| `--dsw-alias-label-primary` | `#0B241F` | 8.5:1 |
| `--dsw-alias-label-secondary` | `#1F3E37` | 6.1:1 |
| `--dsw-alias-label-tertiary` | `#274941` | 5.2:1 |
| `--dsw-alias-label-caption` | `#274941` | 5.2:1 |
| `--dsw-alias-border-l4` | `#57B5A2` | 装饰细线 |

原调色板里的灰色在这块底色上是 2.5-3.7:1，必须一起压深，否则面板里的提示文字直接消失。
`border-l4` 也要换：面板盒子自己画左边框，不换会留一条中性灰的接缝。

## 主题与图层

外观分成两层概念，都在 `src/client/slots.ts`：

- **图层（`LAYERS`）** —— 结构：五个槽位各自的标签、大小范围、位置含义，以及主题没有覆盖时
  使用的基线几何。
- **主题（`THEMES`）** —— 一套素材：每个槽位画哪张图（浅色 / 深色各一），以及这套素材想要的
  起始大小、位置、透明度。

现有两个预设：`portrait`（立绘）与 `overlay`（背景）。两者共用 `LAYERS` 上同一套
立绘 / 壁纸 `variants`，预设只决定初始启用状态与默认选中项；画板里仍可自由开关、换素材、
调位置与大小。

**素材目录顶层按用途，二级按角色 / 阵营**：`backgrounds/`、`icons/`、`videos/`，下面再分
`sunna/`、`airui/`、`nangongyu/`、`wangxiang-tianshi/`。`THEMES`/`LAYERS` 里的 `file` 必须写全
`用途/角色/文件`；路由按相对路径服务，移动文件时只改 `slots.ts` 这一处。

右下角画板可以**运行时切换主题**，不需要重启、也不需要重新构建：素材本来就是以自定义属性
（`--dsz-<层>-image`）发布的，切换只是改写这些变量的值。每套主题的几何值在 `localStorage`
里各存一份，调坏一套不影响另一套。

### 新增一套主题

1. 把图放进 `assets/<用途>/<角色>/`（见上面的分组约定）。透明立绘**建议先裁掉画框空白**（见
   [`assets/SOURCES.md`](assets/SOURCES.md) 的处理方式一节）—— 侧栏按画框高度算大小，
   留白越多、同一个尺寸下人物越小；底部留白还会让脚底浮在列底之上，而悬浮量随尺寸变化，
   用一个百分比位置补不回来。
2. 在 `THEMES` 里追加一个 `ThemePack`：

```ts
{
  id: 'night',              // 唯一即可，画板拿它当存储键
  label: '夜色',             // 画板上的按钮文字
  layers: {
    left: {
      file: 'backgrounds/sunna/sunna-04-uniform.webp',
      // fileDark 省略 = 深浅共用这一张；设为 null = 只在深色模式下隐藏
      defaults: { visible: true, size: 68, position: 12, positionY: 100, opacity: 45 },
    },
    right: {
      file: 'backgrounds/sunna/sunna-01-casual.webp',
      defaults: { visible: false, size: 68, position: 88, positionY: 100, opacity: 45 },
    },
    background: {
      file: 'backgrounds/sunna/sunna-09-art.webp',
      // 同一构图的暗色版：浅色底要 multiply 的亮图，深色底要 screen 的暗图
      fileDark: 'backgrounds/sunna/sunna-08-art.webp',
      defaults: { visible: true, size: 110, position: 90, opacity: 45 },
    },
  },
}
```

3. 只写这套主题真正用到的层：没写的层没有素材（画板里显示"本主题无素材"），几何退回
   `LAYERS` 的基线值。`defaults` 同理，可以整块省略。
4. `npm run build`，然后重启 `dsh`。

`THEMES` 的第一项是默认主题：`skin.ts` 会把它烘成样式表里的兜底值，所以在画板还没挂载的
那一瞬间（或整个 profile 里没有画板时）画出来的也是它。

### 槽位与几何

| 层 id | 画板标签 | 大小范围 | 位置含义 | 落点 |
| --- | --- | --- | --- | --- |
| `left` | 左立绘 | 10–150 | 横向 / 纵向（0–100） | 自由 fixed 元素（默认左下） |
| `right` | 右立绘 | 10–150 | 横向 / 纵向（0–100） | 自由 fixed 元素（默认右下） |
| `background` | 背景 | 30–220 | 横向位置 | 屏幕空间混合层 `body::after` |
| `pet` | 挂件 | 40–220 | 边距（可拖动） | 右下角方图 |

层 id 同时是自定义属性的中缀：画板写
`--dsz-<id>-image|image-dark|size|pos|pos-y|opacity|dark-scale|dark-pos`，`skin.ts` 读它们。

`fileDark` 必须是**另一个文件**，不能靠 `scaleX(-1)`：立绘虽是独立元素，镜像仍会连同人物的
光影/配饰方向一起翻，素材层面直接提供左右两张更可控。

### 图层变体

一个图层可以列出一组 `variants`，画板就会在该层里显示一排小色块让人挑。**立绘和背景现在都是
图层级列表**，两个预设共用同一套候选：

```ts
{
  id: 'background',
  label: '背景',
  variants: [
    { file: 'backgrounds/sunna/portrait.webp', label: '默认立绘' },
    // 跟随明暗项：浅色 09、深色 08，色块用拼合图避免和「亮」撞脸
    { file: 'backgrounds/sunna/sunna-09-art.webp', fileDark: 'backgrounds/sunna/sunna-08-art.webp', swatch: 'icons/sunna/sunna-bg-auto.webp', label: '跟随明暗 · 浅 09 / 深 08' },
    // …
  ],
  defaults: { visible: true, size: 110, position: 90, opacity: 20 },
}
```

预设（`THEMES`）不再拥有自己的素材列表，只用 `defaults.variant` 指定打开时选哪一项：

```ts
{
  id: 'overlay',
  label: '背景',
  layers: {
    background: { file: 'backgrounds/sunna/sunna-09-art.webp', defaults: { variant: 1 } },
  },
}
```

同一个 `variants` 列表里换顺序时，记得同步各预设的 `defaults.variant`。如果某个选择只属于
一套素材，也可以把 `variants` 放回主题的层上（主题列表优先于图层列表），但当前的两个预设都
刻意共用列表。

几个要点：

- 有变体的层以选中的变体为准，`file` 只在"没列变体"时才用得上；
- **`swatch` 只影响色块显示**，选中后实际用哪张图仍由 `file`/`fileDark` 决定。想做"跟随明暗"
  的默认项就需要它：那张图在两种模式下不一样，一个缩略图表达不了，而直接借用其中一张又会和它
  自己的项撞脸；
- **一项一个色块**。若两项的色块相同（`swatch` 相同，或缺省时 `file` 相同），选中态就看不出来了，
  这条由测试守住；
- 一个"跟随明暗"的项**必须是独立的一项**。若让默认项同时兼任某张图的项，那么在深色底色下点它
  等于回到默认，永远只能得到暗色那张 —— 这正是"深色下切 08/09 没反应"的成因；
- `defaults.variant` 是默认下标（从 0 起），画板在那一项下面画个圆点；越界会被测试挡下；
- 主题的 `defaults` 是**合并**而非替换，所以只想挪默认下标时写 `defaults: { variant: 0 }` 即可，
  基线的大小、位置、透明度都不会丢。

### 版式开关

`ThemePack` 上还有一个可选字段，控制的是版式而不是素材：

- `flushSidebar: true` —— 侧栏不再画自己那层极淡的填充色，而是取内容区的颜色，两者之间用一条
  1px 的线分隔（背景预设用的就是这个）。背景本来就已经铺满整个页面时，再叠一层侧栏填充色会跟它打架。

## 改配色

所有颜色集中在 `src/client/tokens.ts` 的 `TOKENS`。每个 token 必须是 `{ light, dark }` 一对值，
裸字符串会被 `overrideTokens` 直接拒绝。

```ts
'--dsw-alias-brand-primary': { light: '#08776F', dark: '#3FD0BC' },
```

可用 token 名以 `ctx.theme.exportInspectTokens()` 为准。写错名字不会被拒绝，只是什么都不改变 ——
`test/client.test.mjs` 里的名字形状检查是唯一的防错网。

右侧面板的发色、标签梯度和边框在 `src/client/skin.ts` 的 `SKIN_PANEL_LIGHT`，底色与每个字色
一起改，`test/client.test.mjs` 会检查这一组的 WCAG。背景的 `mix-blend-mode` 和不透明度模板也在
同文件的 `buildSkinCss()`，数值来自 `slots.ts` 的 `BACKGROUND_BLEND`。

### 内容底色的透明度

对话里的代码块、行内代码和工具卡片（读文件 / 搜索 / 终端 / 差异 / JSON）画的是同一族别名 token
（`--dsw-alias-markdown-code-block`、`-banner`、`-inline-code`），所以画板里那一个滑块就管到了全部，
不需要按组件写选择器 —— 第一方改了哈希类名也不受影响。

覆盖值由 `tokens.ts` 的 `contentBlock()` 造出，形如
`color-mix(in srgb, var(--dsw-static-*) var(--dsz-content-bg, 100%), transparent)`。三条约束不能动：

- **只读 `--dsz-content-bg` 这个名字。** 画板把它写在 `:root`，token 值在 `body` 上读，两边拼错就是
  "滑块拖得动、画面不动"，而且不报任何错 —— 所以名字是 `slots.ts` 里的
  `CONTENT_BG_VARIABLE`，两边都从那里取。
- **底色引用 `--dsw-static-*`，不能引用 `--dsw-alias-markdown-*` 自己。** 主题 token 是被
  `ui-layout` 的 presenter 以**行内样式**落在 `body` 上的，而自定义属性在声明它的元素上自引用就是
  循环；循环等于 guaranteed-invalid，代码块会直接丢掉整块底色，而不是"停在原来的不透明上"。
  静态色板和这些别名都声明在 `body`，所以引用的解析位置和覆盖落点是同一个元素。
- **三个 token 要一起改。** 只动 `-code-block` 会让代码块半透明而标题栏照旧是不透明的一条。

`CONTENT_BG_DEFAULT`（100）同时是滑块初值和 CSS 兜底：画板从没挂载过的时候，内容段保持第一方
原本的样子。值在 `localStorage` 里全局一份、不按主题分，因为它是可读性设置而不是外观的一部分。

### 每条消息的底色

用户消息自带气泡，但 agent 正文是裸文字直接压在壁纸上，是唯一开箱读着费力的表面。画板里的
「消息背景」给**每条** agent 消息单独垫一层半透明圆角底，而不是给整列一刀切。

背景现在是 app 下面的地面，整个窗口的 shell 装饰层都透出来；每条消息的气泡就是盖在这张地面上的一层半透明
纱。浓度越低，壁纸透得越多；浓度越高，气泡越实。主题的 `--dsw-alias-label-primary` 在深色模式是
浅字色、浅色模式是深字色，天然与底色形成对比，所以两种模式都读得清。不需要测量、不需要遮罩、
不需要动任何层级，更不需要列"哪些菜单不能透明"的功能界面黑名单。

落点是每条 flow item 自己，选择器只认第一方的稳定属性：

```css
html[data-dsz-msg-bg] :is([data-chat-flow], [data-slot="conversation.chat.flow"])
  > :is([data-chat-flow-kind], [data-chat-group-key]):not([data-chat-flow-kind="user"])… {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) calc(var(--dsz-msg-tint, 12) * 1%), transparent);
  border-radius: calc(var(--dsz-msg-r, 12) * 1px);
  padding: 6px 10px;
}
```

- **只垫 agent 的行。** `user` / `steering` / `turn-trigger` 已有第一方自己的气泡或控件，排除掉，
  否则会套两层底；`[hidden]` 与 `:empty` 的座位不贡献任何东西，也排除。
- **浓度 `--dsz-msg-tint` 是百分比整数**（默认 12，范围 0–40），不是 0–1 的小数：它直接进
  `color-mix` 的百分比位。半透明是刻意的 —— 壁纸仍隐约透过气泡，而不是变成一块硬板。
- **圆角 `--dsz-msg-r`**（默认 12px）与浓度都由画板写在 `:root`，名字集中在 `slots.ts`
  （`MSG_TINT_VARIABLE` / `MSG_RADIUS_VARIABLE` / `MSG_BG_FLAG`），两边拼错就是"滑块拖得动、画面不动"。
- 开关与两个值全局一份、不按主题分（`msgBg` / `msgTint` / `msgRadius`），理由同内容底色：可读性设置。
  默认**开启**，因为裸 agent 正文开箱就读着费力。

## 本地校验

```sh
npm run test        # node:test：token 名形状、light/dark 成对性、WCAG 对比度、
                    # 样式表的模式门、面板字色对比度；主题 id 唯一、未知 id 回落到默认、
                    # 每套主题都有素材、素材文件真实存在且扩展名可服务、
                    # 变体的色块互不重复、默认下标在范围内、
                    # 内容底色确实是"被画板稀释的静态色"而不是自引用或写死色
npm run typecheck   # tsc --noEmit
npm run build       # tsc 出 lib/types 声明，tsdown 从 src/ 出 lib/index.js 与 lib/client.js
```

改完 `slots.ts`、`assets/` 或 `panel.ts` 后必须 `npm run build` 再重启。资产路由是 node half
注册的路由，走真实 http，可以用 curl 单独验证：

```sh
curl -sI http://127.0.0.1:<端口>/dsh-ui-zzz-sunna/assets/portrait.webp
```

## 已知限制

- **这是非官方的角色演绎配色。** 颜色按公开立绘取样并按角色设定映射，不是官方品牌色卡；
  二次创作展示没问题，不要当官方物料发布。
- **粉色只落在侧栏底色上。** 千夏的服装大面积是粉，但 ui-theme 的语义槽位里只有一个强调色
  （`brand-primary`），所以粉被压成一层很淡的表面色，不承载强调语义。要让粉成为真正的第二
  强调色，得改第一方新增槽位，不在本包范围内。
- **图层与资产路由耦合第一方结构。** `[data-sidebar-right-open]` 是 `ui-sidebar-right` 的
  属性名，`multiply`/`screen` 混合依赖 body 底色与 `#root` 的层级关系，资产路由依赖 `webServer` 服务的
  `prefix` 路由注册。立绘是独立 fixed 元素，不再依赖侧栏 DOM 形状。
  这些任一改动，对应效果会静默失效 —— 回来改本包，不要去改 shell。`test/client.test.mjs`
  只检查选择器字符串还在，验不了语义。
- **壁纸、立绘、界面三层顺序。** 背景地面 `z-index: 0`，左右立绘 `1`，`#root`（含输入框、卡片、
  菜单）`2`。所以输入框永远在立绘之上，立绘只在透明 shell 上露出来。挂件仍是 `10000`，可以拖到
  界面之上；`pointer-events` 全部关闭，不影响交互。
- **消息底色耦合 flow item 的结构。** 「消息背景」认的是 `[data-chat-flow]` /
  `[data-slot="conversation.chat.flow"]` 的直接子级上的 `data-chat-flow-kind` /
  `data-chat-group-key`。第一方若改这层座位结构或属性名，底色会静默失效 —— 回来改 `skin.ts`
  的那条选择器，不要去改 shell。
- **窄窗口下立绘会压住会话列。** 立绘盒子各占 `46vw`（写死在 `skin.ts` 的
  `.dsz-sunna-figure`），两侧加起来超过屏幕时就直接叠在中间内容上。想只留一侧就在画板里关掉
  另一层，或者改那个 `width`。
- **面板发色只有浅色模式。** 深色模式下面板保持原底色。深色底下的发色中间调会太亮，要做出对的
  深色版本得另取一套压暗的发色梯度。
- **画板本身没有国际化。** 标签是写死的中文，跟着包走。
- **首屏不会立刻是品牌色。** ui-theme 的 pre-plugin bootstrap 只写基础偏好与字号，品牌覆盖层
  要等本包的客户端 bundle 加载后才生效，所以浅底深底切换的瞬间会先闪一下未叠加的 token。
- **设置里没有开关。** 第三方覆盖层不产生可切换的 theme id，也不进 `ui-theme` 的持久化 schema，
  用户在 Settings 里仍然只能选 light/dark/system。本包的主题切换在右下角画板里，不经过 Settings。
- **token 名单不跟随升级。** `exportInspectTokens()` 的名单由 ui-theme 拥有，本包只按快照值使用；
  ui-theme 改名或新增 token 时本包不会自动感知，需要手动比对。
- **别往 profile 的 `cordis.patch.yml` 里手写 insert。** 本包自带的 `cordis.patch.yml` 已经声明了
  插件行，bundle 被选中时由 Loader 自动应用；`dsh plugin add` 只写 profile 的 `dependencies` 与
  `dsh.profile.bundles`，不碰 patch 层（全新 profile 里那文件是空的 `[]`）。再补一条同 `id` 同
  `name` 的条目，会让 `plugin-manager` 的 `removeBundle` 永远抛 `bundle-in-use`：它检查 Loader 里
  是否还有与 bundle 声明行同 id 同 name 的已激活条目，而手写的那条不受 bundles 增删影响。卸载流程
  是「从 `dsh.profile.bundles` 移除 → 卸载运行时贡献 → `pnpm remove`」，第二步失败后面都不执行，
  包会一直留在 `dependencies` 里卸不掉。
