---
name: homepage-craft
description: |
  为开源项目生成优美的主页：扫描仓库（manifest、README、截图、git 元信息），
  产出一个可直接发布到 GitHub Pages 的单文件 HTML landing page（docs/index.html）。
  自动探测并编排已安装的设计类 skill（frontend-design / ui-ux-pro-max / superdesign）
  提升视觉质量——ui-ux-pro-max 出设计系统，frontend-design 管实现美感；
  一个都没装时退回内置设计基线（references/design-baseline.md），不阻塞主流程。
  生成后可选自动部署到 GitHub Pages（commit + push + gh 开启 Pages），先询问再动手；
  发布策略由用户决定：随 main 分支 + /docs 同提交同步，或隔离到独立 gh-pages 分支。
  部署成功后可选把公开地址回填进项目——README 挂一行链接、仓库 Website 字段填地址，
  两项分开让用户勾选，同样先问再做。

  触发："给项目生成主页"、"做一个 landing page"、"生成项目官网"、"GitHub Pages 首页"、
  "project homepage"、"把 README 变成网页"、"开源项目展示页"、"给我的库做个介绍页"、
  "把主页部署上线"（配合已生成的主页）、"主页地址加到 README"、"设置仓库 Website"。

  不要在以下情况使用：
  - 要写 / 改 README.md 本身（Markdown 文档，不是网页）→ 用 readme-craft（如已安装）；本 skill 只负责往 README 回填一行主页链接
  - 只要一张 README 顶部 banner 图 → 用 readme-banner（如已安装）
  - 通用前端开发或任意 UI 设计（不是"仓库 → 主页"这条流水线）→ 直接用 frontend-design 等设计 skill
  - 项目已有 VitePress / Docusaurus / MkDocs 文档站，且用户想往文档站里加页 → 按该框架惯例写
risk: safe
source: "self-authored"
---

# homepage-craft

把一个开源仓库变成一页拿得出手的主页：素材全部来自仓库本身（README、manifest、截图、git 元信息），产物是一个单文件 HTML，双击能开、推到 GitHub Pages 就能发布。视觉质量优先借力环境里已装的设计类 skill，本 skill 负责的是"仓库 → 内容 → 页面"这条流水线和发布可用性。

---

## 设计原则（贯穿整个 procedure）

| 原则 | 含义 | 反例 |
| --- | --- | --- |
| **内容真实** | 页面上一切事实（功能、数字、链接、截图）都来自仓库素材，拿不到的就不写 | 编造 "10k+ users"、放 stock 占位图、写仓库里不存在的功能 |
| **单文件零构建** | 一个 `index.html` 装下全部 CSS/JS，无 npm、无构建步骤，file:// 直接打开 | 产物需要 `npm install && build` 才能看 |
| **美感有出处** | 设计决策来自 companion skill 或内置基线，并在报告里说明用了哪条路径 | 不声明来源地随手套一个紫色渐变模板 |
| **发布即可用** | OG meta、favicon、JSON-LD、相对路径全配齐，推到 GitHub Pages 就是完成态 | 分享出去没有社交预览卡片；图片路径出了 docs/ 就 404 |

风格基线：**像一个头部开源项目的官网，不是像模板市场的 demo 页。**

---

## Inputs to collect

按需读取，不需要全部问用户：

- **项目路径**：默认当前工作目录；用户给 GitHub URL 时走远程模式（见 Step 2）
- **输出位置**：默认 `<project-root>/docs/index.html`（GitHub Pages 的 /docs 源约定）；`docs/` 被文档框架占用时改用 `homepage/index.html`（见 Failure handling）
- **页面语言**：默认跟随主 README 的语言，不问；用户指定了其他语言按用户的来
- **风格偏好**（可选）：用户主动说了（"暗色"、"极简"）就记录；没说且有 companion 设计 skill 时交给它决定；两者都没有时，从基线三方向里按项目类型选，不追问（见 Step 3）
- **部署意向**：不预设、不提前问——Step 7 生成完毕后再询问；用户一开始就明确说"部署到 GitHub Pages"的，Step 7 免询问直接走
- **发布策略**：同样在 Step 7 与部署意向一起问（A：main + /docs；B：独立 gh-pages 分支），不预设默认偏好；用户在需求里指定了（"走 gh-pages"、"别动 main"）就跳过询问
- **地址回填意向**：也不提前问——Step 8 拿到公开地址后一次性问（README 挂链接 / 仓库 Website 字段 / 两项都做 / 都不做），让用户自己勾选

---

## Procedure

### Step 1 — 扫描项目，收集素材

读取根目录列表和关键 manifest，确定 name、version、description、license、homepage/repository 字段。manifest 类型对照表与 readme-craft 一致（package.json / pyproject.toml / go.mod / Cargo.toml / pom.xml / Gemfile / composer.json / *.csproj）。

**git 元信息**（只读命令）：

```bash
git rev-parse --is-inside-work-tree   # 是否 git 仓库
git remote get-url origin             # 提取 <user>/<repo>，供仓库链接和 star 数用
git describe --tags --abbrev=0        # 最新 tag（供 version 展示）
```

**视觉素材扫描**（按优先级找，命中即记录路径）：

| 素材 | 常见位置 |
| --- | --- |
| logo / favicon | `logo.*`、`assets/`、`docs/`、`.github/`、`public/` |
| 截图 / demo GIF | README 里引用的图片、`docs/images/`、`screenshots/`、`.github/assets/` |
| 已有主页 | `index.html`、`docs/index.html`、`_config.yml`（Jekyll）、`docusaurus.config.*`、`mkdocs.yml` |

- README 里引用的图片**一定真实存在才可用**——引用前先验证文件在磁盘上（远程图片验证 URL 可达）
- 发现已有文档站配置（VitePress / Docusaurus / MkDocs / Jekyll）→ 记录下来，Step 6 决定输出位置时要避让

> 这是必做步骤——不读仓库就在主页上写功能介绍，几乎一定会编造。

### Step 2 — 提取页面内容

从 README + manifest + git 信息整理一份**内容清单**，页面上只允许出现清单里的东西：

| 内容项 | 来源 | 缺失时 |
| --- | --- | --- |
| 项目名 | manifest `name` → 目录名 | 问用户，不猜 |
| tagline | manifest `description` → README 首段 | 从 README 提炼一句，不编营销话术 |
| 核心功能 3–6 条 | README 的 Features 章节 | 从 Usage / API 章节归纳 |
| 安装命令 | README Installation / Quick Start | 按包管理器和 manifest 推断，标注"推断值" |
| 最小用法示例 | README Usage 代码块 | 没有就不放代码区，不手写伪示例 |
| 截图 ≤ 4 张 | Step 1 扫到的真实图片 | 全没有 → 纯 CSS/SVG hero，绝不放占位图 |
| 链接组 | repo、文档站、demo、包注册表（npm/PyPI/crates）、Releases | 只放真实存在的 |
| 数字（stars/version/license） | git tag、GitHub API、manifest | 拿不到就不展示，不留 `xxx` 占位 |

**语言**：跟随主 README（多语言 README 时跟随第一个/默认那个）。README 是中文就出中文页，英文就出英文页——主页和 README 语言打架是最常见的违和感来源。

**措辞**：把 README 的事实重写成页面语言（短句、动词开头、面向访客），但不添加 README 里没有的承诺。AI 上下文文件（AGENTS.md / CLAUDE.md）可以参考作者语气，敏感信息一律丢弃。

**远程模式**（用户给的是 GitHub URL 而非本地路径）：

1. 拉 `https://raw.githubusercontent.com/<user>/<repo>/HEAD/README.md`（失败依次试 main / master）
2. 拉 `https://api.github.com/repos/<user>/<repo>`（stars、license、topics、homepage 字段；未认证限流失败就跳过，相应内容不展示）
3. 图片一律用 raw.githubusercontent 绝对 URL（本地没有文件可拷）
4. 产物写到当前目录 `<repo>-homepage/index.html`，报告里说明"可整体拷入目标仓库 docs/ 发布"

### Step 3 — 设计系统：探测并编排 companion skill

这是视觉质量的关键一步。检查**本 session 的可用 skill 列表**（系统会注入 available skills；名字可能带插件命名空间前缀，如 `frontend-design:frontend-design`，按去掉前缀后的基础名匹配）：

| companion skill | 职责 | 命中后动作 |
| --- | --- | --- |
| **ui-ux-pro-max** | 出设计系统：风格、配色、字体搭配、landing 版式模式 | 用 Skill 工具加载，按它的流程为"开源项目主页"生成设计系统建议，把结果作为 Step 4 的 tokens 输入 |
| **frontend-design** | 管实现美感：写 HTML/CSS 时的美学决策与工艺标准 | 写页面前用 Skill 工具加载，Step 4 全程遵循其指导 |
| **superdesign** | 整页设计判断 | 同 frontend-design 的用法 |
| **都没装** | 内置基线兜底 | 读 `references/design-baseline.md`，按项目类型选风格方向 |

**组合规则**：

- ui-ux-pro-max 和 frontend-design **同时命中就同时用**——前者决定"长什么样"（design tokens + 章节建议），后者管"怎么写得好看"（实现时的排版、层次、细节工艺），职责不冲突
- 同类多个命中（frontend-design 和 superdesign 都装了）取一个即可，优先 frontend-design
- 环境没有 Skill 工具时，退回按常见安装路径直接读它的 SKILL.md 并遵循（`~/.agents/skills/`、`~/.claude/skills/`、`~/.mavis/skills/`、插件缓存目录）
- companion skill 加载失败或执行报错 → 降级到内置基线，报告里说明原因，**不阻塞主流程**

**记录美感来源**（companion 名称 + 它给的关键决策，或基线方向 A/B/C），Step 6 报告要用。

### Step 4 — 生成单文件 HTML

按 Step 3 的设计系统和 Step 2 的内容清单写页面。章节选择、HTML 骨架、必备 meta、复制按钮等具体规范见 **`references/page-anatomy.md`**；走内置基线时的风格方向和反模板化规则见 **`references/design-baseline.md`**。

硬约束（无论美感来源是哪条路径都适用）：

- 单文件：CSS 内联 `<style>`，JS 只允许少量原生脚本（复制按钮、平滑滚动、滚动渐显），无框架无构建
- 外部依赖最多一项：Google Fonts（必须带系统字体 fallback，断网时页面不塌）
- 响应式：375px / 768px / 1440px 三档不破版；图片 `max-width: 100%`
- `<head>` 配齐：title、description、OG + Twitter card、内联 SVG favicon（data URI）、JSON-LD（SoftwareApplication）
- 安装命令区块带一键复制按钮
- 动效克制：只用 CSS transition，尊重 `prefers-reduced-motion`；不写视差滚动、粒子背景这类重 JS 效果
- 图片路径：拷进 `docs/assets/` 用相对路径，或用 raw.githubusercontent 绝对 URL——GitHub Pages 从 docs/ 发布时 `../assets/x.png` 是 404

> 页面好不好，七成在"少即是多"：章节宁少勿滥，每屏一个视觉重点。companion skill 给的建议和硬约束冲突时，以硬约束为准（它们是发布可用性的底线）。

### Step 5 — 视觉自检

**有浏览器工具**（browser-use / web-gui-tester 等，检查本 session 可用工具）：

1. 打开页面截图：浏览器工具不支持 `file://` 时（应用内浏览器普遍如此），先起 `python -m http.server -d docs 8000`，打开 `http://127.0.0.1:8000/`
2. 检查：hero 区完整、无横向滚动条、图片全部加载、复制按钮点击生效、无占位文本残留
3. 把视口缩到手机宽度（约 390px）再截一张，确认不破版；横向溢出常见元凶是 grid/flex 子元素的 `min-width: auto` 被 nowrap 内容撑开——给该子元素补 `min-width: 0`、轨道用 `minmax(0, 1fr)`
4. fullPage 拼接截图在 sticky 头部、平滑滚动下易出伪影（分段重复、内容缺失——是捕获问题不是页面问题）；存疑时改用滚动锚点逐段截视口图核对
5. 发现问题回 Step 4 修，修完复检

**无浏览器工具**：按 `references/page-anatomy.md` 末尾的自检清单逐项过——grep 占位符残留（`TODO`、`xxx`、`YOUR-`、`lorem`）、核对引用的资源路径真实存在、检查标签配对。

### Step 6 — 写入并报告

1. **输出位置**：默认 `<project-root>/docs/index.html`；`docs/` 被文档框架占用（Step 1 检出 mkdocs.yml / docusaurus.config.* 等且 docs/ 是其内容目录）→ 写 `homepage/index.html` 并在报告里说明
2. **防覆盖守卫（先查再写，优先于备份）**：写入前若目标 `docs/index.html` 已存在，先 Read / Grep 检查是否属于**由构建脚本或数据流水线托管的主页**——命中以下任一信号即视为托管主页：
   - 含数据注入锚点或内联数据块（如 `<!-- auto:data:begin -->`、`<!-- auto:meta`、`<script type="application/json" id="skill-data">`、`auto:hero` 类锚点注释）
   - 仓库已有专门生成该主页的构建脚本（如 `scripts/build-site-data.mjs` 或 `package.json` 的 build 脚本声明写入 `docs/index.html`）
   **命中时立即停止整页重写覆盖**——整页替换会毁掉锚点、内联数据与后续 build 能力，让仓库漂移检查 / pre-commit 失效。此时向用户说明发现的数据流水线并询问：① 只在该主页现有结构上按需求做局部增量修改（不重生成整页，改完跑仓库的 build / check 保持生成物同步）；② 用户明确确认废弃现有数据流水线，才允许走下方备份后覆盖。未获用户明确选择前不动文件
3. 已有同名文件（未命中托管守卫，或用户已确认放弃托管覆盖）→ 先备份到**发布目录之外**：`<project-root>/.homepage-backup/<文件名>.<YYYYMMDD-HHMMSS>.bak`（`docs/` 会被 GitHub Pages 整目录发布，备份留在里面等于把旧主页一起公开）；备份目录不提交，同名备份已存在就换时间戳，绝不覆盖旧备份
4. 页面引用的本地图片拷贝到 `docs/assets/`（与 index.html 同级），README 原引用不动
5. 输出报告：

   ```
   已生成主页: docs/index.html（X KB + assets/ N 张图）
   美感来源: <companion skill 名称及关键决策 | 内置基线方向 B（清爽编辑风）>
   章节: Hero / Features / Quick Start / Screenshots / Footer
   本地预览: python -m http.server -d docs 8000
   ```

6. **不静默 commit / push**——随即进入 Step 7 询问部署意向；用户拒绝部署时，在报告里补一句建议的提交说明和手动发布路径（GitHub → Settings → Pages → Source 选 /docs）

### Step 7 — 部署到 GitHub Pages（可选，先问后动手；必读 `references/deploy.md`）

**执行本步（含只 commit + push 的降级路径）前必须先读 `references/deploy.md`**，里面有完整两步询问 YAML、策略 A / B 命令脚本、worktree 细节、gh api 与降级分支。

硬约束摘要：
- **先问后动手**：只有用户一开始就明确说"部署 / 发布上线"才免询问；`gh` 未登录降级为"只 commit + push"
- **前置条件**：产物在 `docs/index.html`、remote 是 GitHub、`gh auth status` 通过，三者决定给哪些自动选项
- **发布策略用户选**：A 随当前分支 + `/docs` 同提交；B 独立 `gh-pages` 分支（用 `git worktree` 临时目录操作，先 `git ls-remote --exit-code --heads origin gh-pages` 检测远端——检测报错不能当作不存在，worktree 失败停下询问、绝不静默改走 A）
- commit 逐个 `git add` 本次生成文件，绝不 `git add -A` / `git add .`；push 绝不 `--force`，被拒停下报告；Pages 源不同（含 A/B 互切）停下问用户
- **公开 URL 以 Pages API 的 `html_url` 为准**（`gh api repos/<user>/<repo>/pages --jq .html_url`），不自己拼 `github.io` 地址（自定义域名下会打不开）；这个地址同时给 Step 8 用

### Step 8 — 回填主页地址（可选，先问后动手；必读 `references/backfill.md`）

**执行本步前必须先读 `references/backfill.md`**，里面有询问 YAML、README 插入位置优先级、徽章/链接格式与 Website 字段命令细节。

核心规则：
- **拿准地址**：用 Step 7 的 Pages `html_url`（用户自己部署的用用户地址）；拿不到或远程模式 → 跳过并说明
- **一次问完四项**：两项都做（推荐，理由说给用户听）/ 只 README 挂链接 / 只设 Website / 都不做
- **回填 A（README）**：优先插 H1 下徽章行末尾，否则 H1 下方；行末带 `<!-- homepage-craft:homepage -->` 不可见标记，重跑原地替换不插第二行；单独一次 commit 只 add 该 README 文件，push 被拒停下报告
- **回填 B（仓库 Website）**：先 `gh api` 读现值——空就设、相同不动、**已有别的值停下问用户绝不覆盖**；设完回读验证相等；gh 不可用时给 About 区齿轮 → Website 的网页路径（不在 Settings 页）

---

## Output contract

- 写入已有主页前先过 Step 6 防覆盖守卫：检出数据锚点或构建脚本托管时停止整页重写、询问用户做增量或确认废弃流水线
- 单文件 `docs/index.html`（远程模式为 `<repo>-homepage/index.html`），HTML 本体 ≤ 200KB，超出需在报告说明原因
- file:// 双击可开，推上 GitHub Pages（/docs 源）即发布完成态，无需任何构建
- OG / Twitter meta、favicon、JSON-LD 齐全；分享出去有社交预览卡片
- 页面内容 100% 来自仓库真实素材；拿不到的数据不展示、不留占位
- 375px / 768px / 1440px 三档响应式不破版
- 报告注明美感来源（哪个 companion skill 或哪条基线方向）
- 部署成功后按用户勾选回填地址：README 挂一行链接（带 `<!-- homepage-craft:homepage -->` 标记，重跑原地更新不重复插）、仓库 Website 字段填同一地址；两项都先问再做，Website 字段已有别的地址时停下问用户而不是覆盖
- 选择部署时：commit 只含本次生成的文件，push 成功后按用户所选发布策略开启 Pages（A：页面随 `docs/` 进当前分支提交；B：发布拷贝在 gh-pages 分支根，本地 `docs/index.html` 仅作预览、不进 main 提交），并报告公开 URL；任何一步失败都停在原地说明原因——绝不 force push、绝不静默切换已有的 Pages 源、绝不动用户没让动的仓库设置

---

## Failure handling

| 情况 | 处理 |
| --- | --- |
| 推断不出项目名（无 manifest、目录名无意义） | 问用户，不猜 |
| 无 README 且无 manifest | 请用户给一句话介绍 + 安装方式，只出最小可行版（hero + quick start + 链接） |
| 非 git 仓库 | 跳过 stars / repo 链接 / tag，相关区块不展示 |
| 一张截图都没有 | 纯 CSS/SVG 构成 hero 视觉，绝不放 stock 图或占位图 |
| README 引用的图片文件实际不存在 | 该图不上页面；报告里列出失效引用 |
| `docs/` 被文档框架占用 | 写 `homepage/index.html`，报告说明发布方式改为对应框架或根目录 |
| 已有 `docs/index.html` | 先过 Step 6 防覆盖守卫：命中数据锚点 / 构建脚本托管时停止整页覆盖、询问增量改或确认废弃；普通主页备份到 `.homepage-backup/` 后覆盖（时间戳规则同 Step 6） |
| companion skill 命中但加载 / 执行失败 | 降级内置基线，报告说明，不追问不阻塞 |
| 远程模式 raw README 拉取失败 | 依次试 main / master 分支；都失败请用户粘贴 README |
| GitHub API 限流（未认证 60 次/时） | 跳过 stars 等动态数字，页面只放静态可得内容 |
| 用户要"多页官网 / Next.js 版主页" | 超出本 skill 边界：说明单文件定位，建议直接用 frontend-design 做通用前端开发 |
| 页面 HTML 超 200KB | 先查是否误把大图 base64 内联——图片改为文件引用；仍超则精简章节并说明 |
| 部署（Step 7）相关异常 | 查 `references/deploy.md`「部署相关 Failure handling」表（gh 降级、push 被拒、Pages 源不同、策略 B 远端检测/worktree/push 失败、Pages 超时等），绝不 force push / 静默改策略 |
| 回填（Step 8）相关异常 | 查 `references/backfill.md`「回填相关 Failure handling」表（拿不到地址、无 README、已有同地址、Website 已有别的值、gh 不可用/403） |

---

## Examples

三个页面生成示例（companion 编排、远程模式、指定极简风格）见 `references/page-anatomy.md` 末尾「附：三个生成示例」；部署、策略 B worktree 隔离、Pages 源冲突、worktree 失败与地址回填示例见 `references/deploy.md` 与 `references/backfill.md` 末尾。

---

## 与相邻 skill 的边界

| 想要…… | 用什么 |
| --- | --- |
| 仓库 → 单文件主页 / GitHub Pages landing page | **homepage-craft**（这个 skill） |
| 把已部署的主页地址回填进 README / 设仓库 Website 字段 | **homepage-craft**（这个 skill，Step 8） |
| 标准化、人性化的 README.md（Markdown） | `readme-craft`（如已安装） |
| 只出 README 顶部 banner 图 | `readme-banner`（如已安装） |
| 通用 UI / 前端开发，不是"仓库 → 主页"流水线 | `frontend-design` / `ui-ux-pro-max` / `superdesign` 直接使用 |
| 往已有 VitePress / Docusaurus 文档站里加页面 | 按对应框架惯例写，不用本 skill |

---

## Windows (win32) platform notes

流程型 skill：扫描、读取、写 HTML、拷贝图片全用 Read / Write / Glob / Grep 工具，无平台差异。shell 用于 git 只读检测、可选的本地预览（`python -m http.server -d docs 8000`，python 不可用时提示用户直接双击 index.html）和 Step 7 的可选部署（`git add/commit/push`、`git worktree` 与 `gh api`，均为跨平台命令，Git Bash / PowerShell 通用；gh 未安装时按 Step 7 降级）。浏览器自检用 `file:///D:/...` 形式的绝对 URL（正斜杠）。拷贝图片到 `docs/assets/` 属于文件操作，用工具完成，不依赖 shell 命令。
