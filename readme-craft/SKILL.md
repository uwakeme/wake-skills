---
name: readme-craft
description: |
  生成标准化、语气人性化、功能多样化、符合 GFM 规范的 README.md。
  骨架借鉴 Best-README-Template（顶图、shields、目录、back-to-top、底部引用区），
  表达借鉴 README（GFM 全特性：Alerts、diff、折叠、居中、徽章等），
  并可读取项目根目录的 AGENTS.md / CLAUDE.md 作为补充上下文。
  web-app / tutorial 类项目还能自动拍下界面的真实截图（驱动浏览器实际渲染），
  出多张候选交用户挑，选中的落进 assets/screenshots/ 并嵌入 README。

  触发："生成 README"、"写一份 README"、"补项目文档"、"readme 怎么写"、
  "我的项目需要一个 README"、"新项目初始化 README"、"完善项目说明"、
  "生成项目截图"、"README 里放界面截图"、"给项目拍截图"。

  不要在以下情况使用：
  - 需要同时维护 CLAUDE.md（AI 上下文）+ README.md（人类阅读）双层 → 用 human-ai-docs（如已安装；没有就分开维护两个文件）
  - 需要 Rails 命令级细节（bin/dev、bin/rails、Kamal 部署）→ 用 readme（如已安装；没有就按 Rails 惯例手写）
  - 写的是 CHANGELOG / CONTRIBUTING / LICENSE 等单文件 → 直接写，不需要 skill
  - 只要一张 README 顶部 banner / hero 图 → 用 readme-banner（如已安装）
risk: safe
source: "self-authored"
---

# readme-craft

把项目本身作为主要信源，再借 AGENTS.md / CLAUDE.md 补一层"作者意图"，输出一份一眼看上去"专业、像人写的、规范"的 README.md。

---

## 设计原则（贯穿整个 procedure）

| 原则 | 含义 | 反例 |
| --- | --- | --- |
| **标准化** | 固定章节顺序、固定徽章格式、back-to-top 只在长大节末尾、底部统一 reference-style 引用 | 每个 README 章节顺序都不同；徽章有的用 shield 有的用别家；每个 section 结尾都挂 back-to-top |
| **人性化** | 开头用读者视角切入，保留项目个性，避免学究腔 | "This project is a comprehensive, enterprise-grade solution that leverages cutting-edge..." |
| **多样化** | 从可选章节池里按项目实际需要挑，不要 10 份 README 长一个样 | 任何项目都硬塞 Demo / Architecture / Roadmap / FAQ |
| **规范** | GFM 兼容、代码块带语言、表格列对齐、shields.io badge 用真实值 | `npm i` 不写语言；徽章写 `YOUR-USERNAME` 占位没替换 |

风格基线：**像一份好的开源项目 README，不是像一篇论文或营销页。**

---

## Inputs to collect

按需读取，不需要全部问用户：

- **项目路径**：默认当前工作目录
- **项目类型**：library / cli / web-app / api / tutorial / other
  - 优先从 manifest 自动推断（见 Step 1），推断不出再问
- **目标语言**：multi-select，**English 必选且默认勾选**（详见 Step 1.5）
  - 跳过询问的情形：用户明确说"不要问"、给具体语言列表、或选已有的 README 文件作为唯一源
- **是否覆盖已有 README**：默认备份后全量重写（`README.md.bak`）
  - 用户明确说"增量"才做局部更新
- **README banner**：默认自动生成，不问（能力检测与降级见 Step 4.5）
  - 用户说"不要 banner"、或现有 README 已引用可用的 banner / logo 图时跳过
- **界面截图**：默认仅 web-app / tutorial 自动拍（web-app 的 Screenshots 章节、tutorial 的 Steps 配图）
  - 用户说"不要截图" → 跳过
  - 其它项目类型 → 跳过，不问
  - 候选多张时交用户挑（见 Step 4.6）

---

## Procedure


### Step 1 — 扫描项目结构

读取根目录列表和关键 manifest，确定 name、version、description、scripts、dependencies、license。

| 类型 | 关键文件 |
| --- | --- |
| Node | `package.json`、`pnpm-lock.yaml`、`yarn.lock`、`package-lock.json` |
| Python | `pyproject.toml`、`requirements.txt`、`setup.py`、`Pipfile` |
| Go | `go.mod` |
| Rust | `Cargo.toml` |
| Java/Kotlin | `pom.xml`、`build.gradle`、`build.gradle.kts` |
| Ruby | `Gemfile` |
| PHP | `composer.json` |
| .NET | `*.csproj`、`*.sln` |

> 这是必做步骤——不读 manifest 就在 README 里写技术栈，几乎一定会猜错。

**顺带收集 git 元信息**（只读命令，不做任何修改）：

```bash
git rev-parse --is-inside-work-tree   # 是否 git 仓库（命令失败再退回检查 .git 目录是否存在）
git describe --tags --abbrev=0        # 最新 tag（没有任何 tag 时非零退出）
git remote get-url origin             # remote URL，从中提取 <user>/<repo>
```

- `<user>/<repo>` 是后续所有 GitHub 徽章和链接的原料：`git@github.com:user/repo.git` 和 `https://github.com/user/repo.git` 都取 `user/repo`；其余 host（GitLab、自建等）记为"非 GitHub"
- 这三项结果在 Step 1.6（tag 检查）和 Step 5（徽章行）都会用到

### Step 1.5 — 选择 README 语言（默认必走；细则见 `references/i18n.md` §8）

**用 `ask_user` 多选询问**（没有该工具时在回复里列选项问一次，选项与完整结果处理规则见 `references/i18n.md` §8，写 README 前先读该节）。规则：
1. Others 自定义语言归一为 BCP-47（`中文`→`zh-CN` 等）；第一个语言写 `README.md`，其余写 `README.<bcp47>.md`
2. **默认路径 English 必选且排第一**（用户没勾选也强制加入）；**用户明确指定语言时完全按用户的来**（"只要中文"就不强加 English）
3. 用户说"不要问 / 按英文来 / 按上次的选择"时跳过询问直接用默认或上次值
4. 所有版本都要可独立阅读，不能靠"见 README.md"兜底（末尾"其他语言"导航清单除外，见 `references/i18n.md` §6）

### Step 1.6 — git tag 检查（无 tag 时询问）

依据 Step 1 的 git 检测结果分支：

| 情况 | 动作 |
| --- | --- |
| 非 git 仓库 | 跳过本步，不打扰用户 |
| 已有 tag | 记录最新 tag 值（供 Step 5 徽章用），跳过本步 |
| 是 git 仓库但没有任何 tag | **询问用户是否创建**（见下） |

**询问**（优先用 `ask_user` 工具，环境没有该工具时在回复里列出选项问一次）：

```yaml
question: "项目还没有 git tag，要创建一个吗？（有了 tag，version 徽章和 Releases 页才有内容）"
options:
  - 创建 tag（推荐）
  - 跳过
```

- **创建**：tag 名建议 `v<Step 1 读到的 manifest version>`（如 `v1.2.3`）；manifest 没有 version 字段就让用户输入版本号。执行：

  ```bash
  git tag -a v1.2.3 -m "Release v1.2.3"
  ```

  **绝不自动 push**——只创建本地 tag，在 Step 7 报告里提醒用户推送命令
- **跳过**：version 徽章走 Step 5 的降级路径，不追问

### Step 2 — 读取 AI 上下文（可选，但强烈建议）

如果根目录存在下列任一文件，**先读再写**：

- `AGENTS.md` / `CLAUDE.md`（agents.md 规范）
- `.cursorrules` / `CONVENTIONS.md` / `STYLE.md`
- `.github/copilot-instructions.md`

从这些文件提取：
- 项目目标、目标用户、核心价值主张
- 作者倾向的措辞风格（正式/轻松/极简）
- 是否有特别强调的章节（如性能、安全、兼容性）

**注意**：这些是给 AI 看的指令文件，**不要原样照抄**进 README。把"事实"提取出来，用"人类能读懂的话"重写。涉及密钥、token、内部约定等敏感或非公开信息，必须丢弃。

### Step 3 — 检测部署 / 运行方式

按以下顺序探测，每命中一个就记录：

| 文件 | 含义 |
| --- | --- |
| `Dockerfile` / `docker-compose.yml` / `compose.yaml` | Docker |
| `vercel.json` / `netlify.toml` / `fly.toml` / `render.yaml` / `railway.json` | 平台部署 |
| `Procfile` | Heroku / Heroku-like |
| `k8s/` / `helm/` | Kubernetes |
| `terraform/` | IaC |
| `package.json` 的 `scripts.dev` / `scripts.start` | 直接运行 |
| 都没有 | 通用引导（Quick Start 段落手写命令） |

### Step 4 — 决定模板风格

根据 Step 1 推断的项目类型选骨架（详见 `references/templates.md`）：

| 项目类型 | 核心章节 | 突出章节 |
| --- | --- | --- |
| library / SDK | About / Features / Built With / Installation / Usage / API / License | **API** 必写 |
| CLI | About / Demo / Installation / Usage / Commands / License | **Commands 表格** + 建议配 Demo |
| web-app | About / Screenshots / Features / Tech Stack / Quick Start / Deploy / License | **Screenshots** 强烈建议 |
| API 服务 | About / Features / Endpoints / Auth / Quick Start / License | **Endpoints 表格** + Auth 必写 |
| tutorial / learning | About / What you'll learn / Prerequisites / Steps / FAQ / License | **Steps** 配截图 |
| other | About / Getting Started / Usage / License | 极简版 |

> 选错模板类型是最常见的失败原因——把 CLI 的 README 写成 web-app 风格会导致全篇违和。

### Step 4.5 — README banner（能力检测，默认生成；细则必读 `references/banner.md`）

**只在执行生成时读 `references/banner.md`**（布局、配色、GitHub 渲染硬约束、路径 A/B 流程与嵌入代码全在里面）。主流程只定这几条：
- 路径 A（手写 SVG 到 `assets/banner.svg`）**永远可行，默认走 A 且不问用户**；B（生图工具出位图）只在用户主动要求位图 / 复杂视觉时用。用户说"不要 banner"或现有 README 已引用可用 banner / logo 图时跳过
- 环境有生图工具但用户没提仍走 A，报告里提一句"可以用生图工具重出位图风格"
- 输入复用前序步骤不新增提问：项目名 ← manifest `name`，技术栈标签 ← 核心 2–4 个依赖，风格 ← 项目类型映射
- **多语言共用一张 banner**，图内文字语言中立（项目名 + 技术栈），tagline 不进多语言图；嵌入时 `div align="center"` 包 `<img>` 并**保留 `# 项目名` H1**
- banner 失败（推不出项目名、SVG 超重、用户反悔）直接跳过或降级，**不阻塞 README 主流程**

### Step 4.6 — 界面截图（仅 web-app / tutorial，失败不阻塞；流程必读 `references/screenshots.md`）

**只在 Step 4 判定为 web-app 或 tutorial 时执行**；其它类型直接跳过，不问、不报告。执行截图前**必读 `references/screenshots.md`**（dev server、能力阶梯、候选集、SPA 等待与平台命令细则全在里面）。

> ⚠️ 与 Step 4.5 相反：banner **默认直接生成不问**；截图**默认出多张候选、等用户挑**。用户说"不要截图"直接跳过。

关键约束：能力阶梯取第一条命中（内置浏览器固定 1280×720；**移动端只能用无头 Chrome** 拍任意尺寸）；已在跑的服务直接用且不关掉，自己起的 server 起不来就跳过、结束时**只关自己起的**；默认 4 张候选（首页桌面/移动 + 子页面 1–2）逐张交付交用户挑，未选中不落盘，选中的语义命名落 `assets/screenshots/`。截图失败不影响 README 其余部分。

### Step 5 — 撰写 README（细则回查 references）

按 Best-README-Template 标准化结构产出。每个 section 写法见 `references/templates.md`，GFM 语法见 `references/gfm-syntax.md`，反 AI 味硬规则见 `references/humanizer-rules.md`；**back-to-top 具体阈值、Alerts 与 `<details>` 代码块、shields 引用式定义、version 徽章三级判定完整 URL 模板见 `references/section-details.md`（写徽章与 back-to-top 前必读）**。

**必须按顺序包含的 section**（缺一个都不算合格）：
1. **Banner（如有）+ Title + Tagline**（居中 `<div align="center">`；有 banner 时 H1 仍保留）
2. **Shields 徽章行**（build / version / license / stars，按真实能填的填）
3. **Table of Contents**（`<details>` 折叠；全文 < 200 行可省略）
4. **About / 项目简介**（2-3 句：这是啥、给谁用、解决啥问题）
5. **Getting Started**（Prerequisites + Installation + 第一次 Run）
6. **Usage**（最小可运行示例）
7. **License**
8. **底部 reference-style 引用区**（shields、logo、社交链接的 `[name]: url` 定义）

**按项目类型挑可选池（不全要）**：Features / Screenshots / Demo / Built With / Tech Stack、Architecture（复杂项目）、API / Commands / Endpoints、Configuration（表格）、Tests / Deployment / Roadmap、Contributing / Contact / Authors / Acknowledgments、FAQ（高频踩坑）。其中 **Screenshots** 仅 Step 4.6 拍到图时写，放 About 后 Features 前（不留占位符；单张居中 `<img width="100%">`、多张表格对齐、alt 写清哪一页）。

**每节通用要求**：层级统一（`#` 一次、`##` 大节、`###` 子节）、读者视角第二人称、避免 10 份 README 一个样、GFM 兼容链接有效。

**三条最容易写错的细则（完整代码块在 `references/section-details.md`）**：
- **back-to-top 只加长节末尾**（正文 ≥ 15 行、多子节或长代码/表格）；收尾小节（License / Contact / Authors / Contributing / Acknowledgments）、连续短节与文档末尾都不加；拿不准不加
- **Alerts** 只用五种 GFM 类型（NOTE / TIP / IMPORTANT / WARNING / CAUTION），按需要选用不无脑堆 5 个；长内容用 `<details>` + `<summary>` 折叠
- **version 徽章三级取值**：GitHub 有 tag → 动态 `github/v/release`；非 GitHub、跳过 tag 或 manifest 有 version → 静态 `badge/version-...`（提醒手动更新）；都没有 → 不写

### Step 6 — 自检

写完后过一遍：

- [ ] 没有 `[example](example.com)` / `YOUR-USERNAME` / `TBD` / `待补充` 这类占位符残留
- [ ] 章节顺序符合 Step 5 的"必须包含"列表
- [ ] 所有徽章 URL 指向真实资源（不可获得的删掉或留 TODO 注释）
- [ ] 代码块都有语言标识（` ```bash ` / ` ```ts ` / ` ```python ` 等）
- [ ] 表格列对齐、列数一致
- [ ] 文档 > 200 行时，TOC 存在
- [ ] back-to-top 没有逐节堆：只在大节末尾，License / Authors / Contact 等收尾小节和文档末尾都没有
- [ ] 没有任何空 section（"## License" 后面必须有内容）
- [ ] 中英混排时两边都通顺
- [ ] 有 banner 时：文件真实存在于 `assets/`、README 引用路径正确、`<title>` 不是空话
- [ ] 有截图时：`assets/screenshots/` 下的文件真实存在、README 引用路径与实际文件名完全一致（大小写也要一致）
- [ ] 有截图时：没有空白图 / 加载态截图混进去（拍到加载态就重拍或弃用）

### Step 7 — 写入并报告

按 `langs` 顺序循环写入每个语言版本：

1. **第一个语言**（默认是 English，见 Step 1.5；用户明确指定唯一语言时按用户要求）→ 写入 `<project-root>/README.md`
2. **后续每个语言** → 写入 `<project-root>/README.<bcp47>.md`（如 `README.zh-CN.md`、`README.ja.md`）
3. 已有同名文件 → 先备份为 `<file>.bak` 再覆盖；若 `.bak` 已存在，改用带时间戳的 `<file>.<YYYYMMDD-HHMMSS>.bak`，**绝不覆盖旧备份**（更早的备份才是用户的原始文件）
4. 输出报告：`已生成 N 份 README（语言: en, zh-CN, ja），主 README: README.md（M 行）`；生成过 banner 追加：`banner: assets/banner.svg（X KB，路径 A）`；Step 4.6 产出了截图时追加：`截图：assets/screenshots/ 下 N 张（<文件名列表>）`；Step 1.6 创建过 tag 时追加一句：`已创建本地 tag v1.2.3（未推送，推送请执行 git push origin v1.2.3）`

**翻译原则**（多语言版本必须遵守，详见 `references/i18n.md`）：
- ✅ 翻译：所有自然语言段落、bullet、Alert 文字、表格描述、代码注释
- ⚠️ 章节标题：默认**不翻译标题 key**（i18n.md §4 方案 A，如中英版都用 `## Features`）；用户明确要求"完全本地化观感"时才整篇翻译标题（方案 B）
- ❌ 不翻译：shields 徽章 URL、Markdown 链接、命令/路径/文件名、ASCII 树、技术术语、banner 图（所有语言共用一张，图内文字语言中立）
- ⚠️ 代码块内的注释视上下文可翻译，但**标识符本身绝对不翻译**

---

## Output contract

- 写入 `<project-root>/README.md`（主 README，第一个语言）+ `<project-root>/README.<bcp47>.md` ×（N-1）
- 文档长度 200–600 行/语言（视项目复杂度）
- 包含 Best-README-Template 风格：徽章、TOC、back-to-top（只在大节末尾，不逐节堆）、底部引用区
- banner：默认生成 `assets/banner.svg` 并在主 README 顶部引用；跳过时在报告里说明原因（无名字来源 / 用户拒绝 / 已有现成图）
- 截图（仅 web-app / tutorial）：默认拍候选交用户挑，选中的落 `assets/screenshots/`；拍不到就跳过，不阻塞 README
- 每个 section 都有实际内容；不允许出现"待补充"、"TBD"、占位用户名
- 遵循 GFM 规范（表格、代码块、Alerts、折叠、diff 都能正确渲染）
- 多语言版本结构对齐（章节顺序、section 标题一致），便于读者对照

---

## Failure handling

**完整 25 行异常与降级处理表见 `references/edge-cases.md`（遇到失败、降级或用户反悔时先查该表）**。最常踩的几条红线：已有 README ≥ 50 行先备份再覆盖（`.bak` 冲突用时间戳名）；git tag 只本地创建绝不自动 push；AGENTS.md / CLAUDE.md 敏感信息绝不照抄；**用户中途取消 banner 或截图时，只删除本次任务新建且确认归属的文件**，已有或归属不明的只移除 README 引用、不擅自删文件；截图含隐私或登录/验证码时不落盘、不代填凭据。

---

## Examples

四种典型输入与产出（中英双版 library、中文改写、中英日三版、不要 banner）见 `references/edge-cases.md` 的「Examples」节。

---

## 与相邻 skill 的边界

| 想要…… | 用什么 |
| --- | --- |
| 标准化、人性化、多样化的 README | **readme-craft**（这个 skill） |
| CLAUDE.md（AI 上下文）+ README.md（人类阅读）双层维护 | `human-ai-docs`（如已安装） |
| Rails 命令级细节（bin/dev、Kamal、credentials） | `readme`（如已安装） |
| 只给现有 README 单独出 banner / 要多候选对比 / 图像 AI 出图 | `readme-banner`（如已安装；readme-craft 内置的是单张 SVG 的默认路径） |

---

## Windows (win32) platform notes

流程型 skill：扫描文件、读 manifest、写 README 全用 Read / Write / Glob / Grep 工具。shell 仅用于 git：Step 1 的只读检测（`rev-parse` / `describe` / `remote`）和 Step 1.6 经用户确认的 `git tag` 创建——命令本身跨平台，Git Bash / PowerShell 通用，无需适配。banner 的 A 路径（手写 SVG）同样只用 Write 写文本文件，无平台差异；可选的 `npx svgo` 压缩和 B 路径的生图工具属于外部能力，不可用时按 Step 4.5 降级跳过。
Step 4.6 的截图步骤会用到 shell（后台起 dev server、无头 Chrome 截图、拷文件），命令与可执行文件路径依赖平台，不能承诺跨平台一致。`references/screenshots.md` 里的 PowerShell、`Copy-Item` 和 Windows Chrome / Edge 路径仅是 Windows 示例；其他平台要改用对应 shell 的拷贝命令，以及本机 Chrome / Chromium / Edge 的实际可执行文件路径和路径写法。浏览器截图动作本身不用 shell。
