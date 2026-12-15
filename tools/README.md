# 命令行工具 stc

`stc` 有三个命令：`init` 把 STC 装进项目，`check` 按 STC 的规则和词表检查中文文字，`update` 更新命令行、全局 skill 和项目里的 skill。运行时不依赖第三方包，需要 Node.js 18 以上版本。

## 生成网页入口

维护规则后，运行 `npm run build:web` 更新根目录的 `WEB.md`。生成源为 `snippets/web-onboarding.md`、`SKILL.md`、`rules/` 和 `dictionary/`。

`npm run check:web` 检查网页入口是否与源文件一致，发现差异时返回 1。`npm test` 包含这项检查。npm 发布和 skill 打包前会重新生成网页入口；中英文 README 与网页入口一同进入发布包。

## 安装

安装命令行工具，再在项目根目录运行：

```bash
npm install -g @daimonia/stc@latest
stc init
```

也可以临时运行最新版：

```bash
npx --yes @daimonia/stc@latest init
```

`npx` 后面必须写完整的包名 `@daimonia/stc`。

单独 skill 的安装入口见 [README](../README.md#单独安装-skill)。该路径使用同一套规则、词表和检查脚本。

只装 skill 时，按实际安装路径运行：

```bash
node <skill目录>/tools/cli.mjs check <文件>
node <skill目录>/tools/cli.mjs init --dir <skill目录> --defaults
```

第二条命令在项目根目录执行，并保留原技能位置。启用默认规则以用户已有授权为准。

## 更新

在已安装 STC 的项目根目录运行：

```bash
stc update
```

`update` 按顺序处理三处：

1. 全局安装的命令：npm 上有新版本时，运行 `npm install -g @daimonia/stc@<新版本>`，再由新版本完成后两步。用 npx 或项目内安装运行时，不更新全局命令，并提示改用 `npx --yes @daimonia/stc@latest update`。查不到 npm 上的版本时，按当前版本继续。
2. 全局 skill：`~/.agents/skills/stc`、`~/.claude/skills/stc`、`~/.codex/skills/stc`、`~/.hermes/skills/stc`。文件与当前版本不同时，先在同一位置写好新目录，再把旧目录移到 `~/.stc-backups/stc-<旧版本>-<时间>/`。旧目录里不属于 STC 的文件会复制到新目录。链接、不是 STC 的目录和版本更新的目录不改动。
3. 当前项目：按 AGENTS.md 或 CLAUDE.md 里 STC 段落记录的路径刷新 skill，沿用 `--dir` 的目录和已启用的默认规则。

| 选项 | 作用 |
|---|---|
| `--check` | 只核对版本，不修改。有需要更新的内容时返回 1 |
| `--dry-run` | 列出要做的修改，不写入 |
| `--skills <目录>` | 另外更新一个 skill 目录，可重复使用 |
| `--no-cli` | 不更新全局命令 |

每个项目须分别运行。用 `npx skills` 安装的 skill，按原方式更新。给 agent 的更新提示词见 [README](../README.md#更新版本)。

0.2.2 起停用聊天 Stop 补审。旧安装的迁移方法见 [hook 升级说明](hooks/README.md)。

## init

在项目根目录运行。`init` 安装 skill、规则、词表和离线命令，并写入按需使用入口。

用户确认默认使用后，运行：

```bash
stc init --defaults
```

STC 配置写在项目的 AGENTS.md 和 CLAUDE.md 中。两个文件都不存在时，新建 AGENTS.md；CLAUDE.md 用 `@AGENTS.md` 引用 AGENTS.md 时，只写 AGENTS.md。

配置位于 `<!-- stc:start -->` 与 `<!-- stc:end -->` 之间。再次安装只更新这一段。已启用的默认规则会保留，包括旧版安装。

| 选项 | 作用 |
|---|---|
| `--defaults` | 设置为当前项目的默认输出规则 |
| `--dir <目录>` | skill 安装位置，默认 `.claude/skills/stc` |
| `--dry-run` | 列出计划改动，不写入 |

安装后按 [`Onboarding for Agents`](../ONBOARDING.md) 引导用户：建议默认使用，并建议体验一次文档审阅。用户可以指定材料，也可以授权 agent 挑选一份。

## check

```bash
stc check README.md docs/
stc check src/pages/Settings.tsx
stc check src/locales/zh-CN.json --profile for-web-dev
stc check AGENTS.md --profile for-instruction-writing
echo "本周我们进行了大量优化。" | stc check --profile for-document
```

| 选项 | 作用 |
|---|---|
| `--profile <场景>` | 指定场景：`for-chat`、`for-document`、`for-web-dev`、`for-instruction-writing` |
| `--format text` | 可读报告，按原句列出问题、原因和改法；默认格式 |
| `--format markdown` | Markdown 报告，可保存到用户指定的文件 |
| `--json` | 结构化问题，含位置、原句、原因和改法；保留原有字段 |
| `--max-errors <n>` | 错误超过 n 个时返回退出码 1，默认 0 |
| `--no-warnings` | 只显示错误 |
| `--anti-echo` | 未复核的 G20 疑点会使检查返回 1 |
| `--review-decisions <文件>` | 读取与原文绑定的保留理由，与 `--anti-echo` 一起用 |

给目录时，逐层检查其中的 Markdown、文本、JSON 和代码文件。以“.”开头的目录和 `node_modules`、`dist`、`build` 等目录会跳过。

不指定场景时，按文件判断：AGENTS.md、CLAUDE.md、SKILL.md 用 for instruction writing；代码文件（`.ts`、`.tsx`、`.js`、`.jsx`、`.vue`、`.html` 等）用 for web dev，只检查字符串和 JSX 里的文字；其余文件用 for document。

JSON 文件只检查字符串值，字段名和文件格式保持原样。JSON 默认按文档检查；界面翻译文件必须指定 `--profile for-web-dev`。格式无效时，命令返回 2，先修复 JSON 格式再审阅文字。

### 报告怎么读

报告先给需修改项与待确认项的数量，再按原句分组。每条问题包含触发文字、原因和改法，规则编号用于查阅依据。待确认项必须结合上下文判断。

`check` 只读取用户指定的材料。目录中的符号链接不继续展开。缺少的事实影响理解或操作时，建议用“【待补：具体事实】”标明缺项。

用户确定材料和报告位置后，可以运行：

```bash
stc check 指定文档.md --format markdown > 审查报告.md
```

### Anti-Echo 复核

机器检查将括号补充、交付自证、制作取舍、来历和界面标签列为疑点。普通否定句、配置缺项和状态差异不因否定词单独触发复核。

`for-document` 和 `for-instruction-writing` 场景另外检查写进正文的来历：

| 类型 | 命中的写法 |
|---|---|
| 谁在哪天定的 | “（负责人 2026-03-02 定）”“（来源：李明 2026-03-02，……）”“2026-03-02 拍板” |
| 起因和经过 | “起因：……”“事故经过：……”“版本沿革：……” |
| 哪天、从哪一版改的 | “2026-03-02 起改为……”“v51 起”“v0.2 新增” |
| 以前怎样 | “原先……现在改成……” |

命中后按 G20 处理：来历移到决策记录、变更记录或提交说明，正文只留现在的内容。日期影响读者现在怎么做的，保留并记录理由。下面这些写法不命中：

- 生效日、截止日和统计时间，例如“起生效”“3 月 2 日前确认”“数据截至”。
- 还没到的日期，例如“将于 2099-01-31 由新接口取代”。
- 版本要求，例如“v2.1 起支持批量导入”。
- 资料出处，例如“（来源：新华社 2025-11-01）”。机构名按结尾的“部、局、社、公司、咨询”这类字判断。

文件本身就是记录的不查。按文件名判断：名字里有 `decisions`、`changelog`、`backlog`、“变更记录”“纪要”“复盘”“日志”这类词，或以 `history`、`minutes`、`retro` 这类词结尾，以及 `daily_log/` 目录和直接放在 `logs/` 下的文件。`AGENTS.md`、`README.md` 照常查。文件里标题为“变更记录”“更新日志”“修订记录”的一节也不查。

`--json` 里这类疑点带 `"kind": "history"`，脚本可以只拦这一类。

`for-web-dev` 场景另外检查四类界面回声，对应 W9 的“收进提示”和“删掉”两档：

| 类型 | 命中的写法 |
|---|---|
| 区块标题下复述标题的说明 | 标题“团队成员”，紧接着写“查看和管理团队成员” |
| 操作提示 | “点击任意一行可以查看明细”“点任一环节进去”“可拖动排序”“左右滑动查看更多” |
| 指位置的话 | “上面”“下面”“右边”“右上角”“点击这里”“在这里可以……” |
| 写给内部的话 | “当前页面仅用于展示功能布局”“仅供演示”“示意图”“设计意图”“制作说明” |

命中后按 W9 定档：每次都要看的，留在界面上并记录保留理由；解释这一块是什么、怎么读的，收进提示；复述标题、控件或位置的，删掉。

复述标题的检查读取 HTML、Markdown 和 JSX（`.tsx`、`.jsx`），比较标题和紧接着的第一段说明里两个字一组的词。说明包含标题 60% 以上的词，且这些词占说明文字的 30% 以上时命中。标题里的英文词只计入总数。

说明里有数字时，按读数处理，不命中。说明里有“没有、无法、不含、仅、失败、风险、权限、必须”这类词时，按空状态、报错或限制处理，不命中。超过 80 字的段落按正文处理。

JSX 按下面的方式配对标题和说明：

- 标题是 `h1` 至 `h6`，或名称以 `Title`、`Heading` 结尾的组件，如 `CardTitle`、`DialogPrimitive.Title`。说明是紧跟其后的 `p`、`div`，或名称以 `Description`、`Subtitle` 结尾的组件。两者之间只允许空白和 `{/* 注释 */}`。
- 同一个组件上的 `title`（或 `heading`）属性和 `description`（`subtitle`、`desc`）属性也配对。`hint` 属性不配对：`hint` 多是信息图标里的文字，已经收进提示。
- 文字取自 JSX 文本，以及只含一个中文字符串的 `{ }`，如 `{t('团队成员', 'Team')}`。含变量、模板插值或多个中文字符串的文字不查。
- 读取器是 `tools/check/src/jsx.mjs`。读取器不运行代码，也不完整解析代码，读不懂的区域直接跳过。

其他代码文件里的字符串和 JSON 没有可读的标题层级，Vue、Svelte、Astro 模板也不读。这些文件不查复述标题，其余三类照常检查。换一种说法、用词与标题重合不够的复述，仍由 Agent 按 W9 审阅。

疑点必须结合完整原句和用户问题判断。机器规则未匹配到的多余解释，仍由 Agent 按 G20 审阅。普通聊天按 C8 在回复前自查；检查命令用于明确选定的材料。

交付检查使用：

```bash
stc check 指定文档.md --anti-echo --json
```

报告的 `antiEcho.pending` 包含待复核的原文、位置和 `id`。Agent 必须结合读者与用途判断。无用说明直接删掉，再运行检查。必要边界可以保留，并将具体理由写进复核文件：

```json
{
  "version": 1,
  "decisions": [
    {
      "id": "从当前报告复制完整的 id",
      "decision": "keep",
      "reason": "报价单必须说明税费范围，避免客户按含税价格判断。"
    }
  ]
}
```

```bash
stc check 指定文档.md --anti-echo --review-decisions 审阅决定.json
```

保留理由与文件路径、完整文件校验值、位置、原文和触发文字绑定。文件改动后须重新核对，旧记录不会豁免新文字。复核文件留在开发或审稿资料中。

普通检查保留原有的错误与警告分类。加 `--anti-echo` 后，即使使用 `--no-warnings` 或放宽错误数量，未复核的 G20 疑点仍会返回 1。返回 0 表示通过机器检查及已有记录核对，内容是否必要仍须由 Agent 按 G20、W9 审阅。

项目已有内容提取脚本时，可从 `tools/check/src/anti-echo.mjs` 导入 `reviewAntiEcho(files, decisions)`。`files` 中每项包含 `path`、`issues` 和原文件的 SHA-256 `contentHash`；每条问题须提供原文 `context`。函数返回 `pending` 和 `accepted`，CI 须在 `pending` 非空时失败。

### 语体检查（G23）

语体词表 [`dictionary/register.yaml`](../dictionary/register.yaml) 收了常见的口语词、俚语和比喻说法，例如“多少钱”“买”“底子”。正式文档和对客材料里出现这些词时，检查命令标为待确认。

| 场景和文件 | 检查的类别 |
|---|---|
| for document | 口语、俚语、比喻 |
| for web dev 的 HTML、Markdown 和纯文本：对客方案、分享页、官网正文 | 口语、俚语、比喻 |
| for web dev 的脚本代码和 JSON：界面上的按钮、提示和报错 | 俚语、比喻 |
| for chat、for instruction writing | 不检查 |

- 命中的词不计入需修改项，不影响退出码，`--anti-echo` 也不阻止通过。`--json` 里记为 `rule: "G23"`、`level: "warning"`，计入 `warnings`。
- 同一行内引号里的原话不检查。引号包括 `“”` `‘’` `「」` `『』` 和英文双引号。检查命令分不清引用和强调，用引号强调的口语词和比喻说法要靠审阅找出。
- 含这些字的标准词不检查，例如“购买”“买方”“洗钱”“钱塘区”。例外写在词条的 `except` 字段。
- 同一处命中几个词条时，只报最长的词，例如“多少钱”不再单独报“钱”。

范围按文件类型判断，有两处判断不了：

- HTML 页面里的按钮和提示，也按正文检查。界面按钮里的口语可以保留。
- 对客正文写在 TSX、Vue 这类代码里时，口语词不检查。这类文件要检查两遍：用默认场景查人称和界面规则，再加 `--profile for-document` 查语体。

误报的处理见[词表说明](../dictionary/README.md#误报怎么处理)。

### 检查什么

| 编号 | 检查 | 级别 |
|---|---|---|
| G3 至 G7 | 词表里的不推荐写法 | 错误；“部分、优化、实现、相关”这类要看上下文的词是警告 |
| G12 | 一句超过 40 个字 | 警告 |
| G17 | 直角引号 | 错误 |
| G19 | 中文与英文、数字之间没有空格 | 警告 |
| G20 | 排除说明、自证、文档和规则文件里的来历，以及界面中的制作标签、复述标题的说明、操作提示、指位置的话、写给内部的话 | 待复核；`--anti-echo` 阻止未处理项通过 |
| G23 | 正式文档和对客材料里的口语词、俚语和比喻说法，见上文“语体检查” | 待确认 |
| C3 | 对话里的感叹号 | 错误 |
| D1 | 文档里的“他、她、它” | 错误 |
| W1 | 界面中的“你们、他们、她们、它们、咱们、大家、他、她、它” | 错误 |
| W2 | 引号外的“我的 / my”；“你”和“您”混用 | 前者为需修改；后者为待确认 |
| W10 | 同一处界面同时出现“我 / 我的”和“你 / 你的 / 您”，或 my 和 your | 需修改 |
| I1 | 规则文件里的非标准强度词 | 错误 |
| I2 | “必须”与“尽量、避免”这类词连用 | 错误 |

W10 按文字所在位置分组：

- HTML 取标题及同一父元素内后续的兄弟元素。遇到下一标题或独立区域时分组。
- 无标题的卡片和弹窗按容器分组。嵌套的 `section`、`article`、`dialog` 等区域单独检查。
- Markdown 取标题及其后的段落，遇到下一标题时分组。

普通聊天不执行 W2、W10。

W2、W10 保留带引号的用户原话。HTML 的 `q`、`blockquote` 同样按引用处理；脚本、样式、代码示例和标签属性不参与这两项检查。

以下内容不检查：

- 引号“”‘’里的文字：视为引用或提到某个词，不查词表和代词
- 代码块、行内代码、链接地址、代码注释
- Markdown 里含“✗”的行（STC 文档里的反例）
- 注释 `stc-disable-next-line` 下面的那一行

检查命令只查机器能判断的项。“一句只讲一件事”“先写结论”这类规则，仍要靠写的人或 agent 自己检查。

### 更新提醒

`stc check` 发现有新版本时，在报告开头提示新旧版本号、发布说明链接和更新命令。命令不会自己更新，是否更新由用户决定。

```text
STC 有新版本：0.6.0，当前是 0.5.0。
发布说明：https://github.com/daimonia-ai/STC-Simplified-Technical-Chinese/releases/tag/v0.6.0
是否更新由用户决定。更新命令：npx --yes @daimonia/stc@latest update
更新会替换全局命令和个人目录里的 skill，旧目录备份在 ~/.stc-backups/。
```

提示的位置跟着报告格式走：

| 报告格式 | 提示的位置 |
|---|---|
| 默认的文字报告 | 汇总行之后，在具体问题之前 |
| `--json` | 第一个字段 `update`，含 `current`、`latest`、`notes`、`command`、`message` |
| `--format markdown` | 终端的 stderr，保存下来的报告文件保持干净 |

只有 `check` 显示提示。提示不改变检查结果和退出码。

提示来自缓存文件 `~/.cache/stc/update-check.json`。设置了 `XDG_CACHE_HOME` 时，缓存文件在 `$XDG_CACHE_HOME/stc/` 下。这台机器上的所有 STC 副本共用一份缓存，各自和自己的版本比较。

- 缓存超过 24 小时，或上次查询失败超过 1 小时，命令在后台运行 `npm view @daimonia/stc version`，不等结果。
- 网络慢或不通时，检查不会变慢，也不会报错，只是没有提示。
- 第一次检查没有提示，后台查完后的检查才有。
- 命令只向 npm 注册表请求最新版本号，不上传文件内容。npm 的注册表和代理设置照常生效。

关闭提示：设置环境变量 `STC_UPDATE_CHECK=0` 或 `NO_UPDATE_NOTIFIER=1`。源码检出目录（有 `.git`）默认关闭，设置 `STC_UPDATE_CHECK=1` 可以打开。

Agent 看到提示后的处理写在 `SKILL.md`：转告用户，用户同意前不运行更新命令。没有运行 `check` 的用法（只读规则文本、网页链接）不会有提示。加入这个功能之前的版本也没有，需要先手动更新一次，见[更新版本](../README.md#更新版本)。

## 开发

在仓库根目录运行：

```bash
npm install          # 只装生成数据用的 yaml 解析包
npm run build:data   # 从 dictionary/*.yaml 生成 tools/check/data/*.json
npm test
```

改了 `dictionary/` 里的词表后，必须重新运行 `npm run build:data`。
