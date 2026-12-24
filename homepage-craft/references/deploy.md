# GitHub Pages 部署完整流程（Step 7 配套）

> 何时读：homepage-craft 执行 **Step 7（部署到 GitHub Pages）时必须先读本文件**，按里面的询问模板、策略 A / B 流程与降级分支执行。

### Step 7 — 部署到 GitHub Pages（可选，先问后动手）

部署是外向操作（推代码、改仓库设置），**必须先询问**；只有用户在需求里明确说了"部署"、"发布上线"才免询问直接走。

**前置条件检测**（按顺序查，决定询问时给哪些选项）：

| 条件 | 检测方式 | 不满足时 |
| --- | --- | --- |
| 产物在 `docs/index.html` | Step 6 的实际输出位置 | 输出在 `homepage/`（docs 被文档框架占用）或远程模式 → 自动部署不适用，只给手动指引 |
| git 仓库且 remote 是 GitHub | Step 1 的 `git remote get-url origin` 提取出 `<user>/<repo>` | 非 git / 非 GitHub → 跳过自动部署；GitLab 等提示对应平台的 Pages 手动步骤 |
| `gh` CLI 已安装且已登录 | `gh auth status`（退出码非 0 即不满足） | 降级为"只 commit + push"，Pages 开关给网页操作路径 |

**询问 1 — 部署意向**（优先用 `ask_user` 工具，环境没有该工具时在回复里列出选项问一次）：

```yaml
question: "主页已生成，要部署到 GitHub Pages 吗？"
options:
  - 自动部署（commit + push + 开启 Pages，推荐）
  - 只 commit + push（Pages 我自己在网页上开）
  - 不部署（文件我自己处理）
# gh 不可用时第一个选项换成"只 commit + push"，并说明原因
```

**询问 2 — 发布策略**（仅在选择部署后问；两种都合法，把取舍说给用户听，不替用户拍板）：

```yaml
question: "主页放哪里发布？两种策略各有适用场景。"
options:
  - 随 main 分支 + /docs 目录（推荐）
  - 独立 gh-pages 分支（main 只留源码）
```

一句话取舍（询问时附上）：**没有构建步骤、希望主页随仓库内容同 commit 同步**选前者；**要求 main 纯净只放源码、或将来打算上 CI 自动生成主页**选后者。

**策略 A 流程（main + /docs）**：

1. **commit**：只 `git add` 本次生成的文件（逐个列出 `docs/index.html`、`docs/assets/` 下实际拷贝的图片）——**绝不 `git add -A` / `git add .`**，用户工作区里其他未完成的改动不属于这次提交。提交说明风格跟随目标仓库已有提交（如 `docs: add project homepage`）
2. **push**：`git push origin <当前分支>`——绝不 `--force`、绝不自动 pull/rebase；被拒（落后远端、分支保护）就停下报告原因，由用户决定怎么处理
3. Pages 源 = `<当前分支>` + `/docs`（开启方式见下方"开启 Pages"）

**策略 B 流程（独立 gh-pages 分支）**：

发布拷贝进独立 gh-pages 分支，**全程用 git worktree 在临时目录操作，绝不切换用户工作区的分支**：

1. 本地 `docs/index.html` 保留为**预览副本**（不提交进 main，报告里说明它的角色）
2. **先检测远端 gh-pages，再决定检出还是建孤立分支**；本地分支状态不能代替远端检测：

   ```bash
   git ls-remote --exit-code --heads origin gh-pages
   # 退出码 0：远端已有 gh-pages；2：远端确实没有；其他错误：停下报告，不能当作不存在
   ```

   - 远端已有 → 先 fetch，再检出：

     ```bash
     # 用普通 fetch：显式 refspec（gh-pages:refs/remotes/origin/gh-pages）在远端分支被重写后
     # 会因非快进被拒；普通 fetch 走默认 refspec，会强制更新 origin/gh-pages 跟踪引用
     git fetch origin gh-pages
     # 本地已有 gh-pages：git worktree add .pages-tmp gh-pages
     # 本地没有 gh-pages：git worktree add -b gh-pages .pages-tmp origin/gh-pages
     ```

   - 远端没有 → 建孤立分支；若本地已有同名分支，停下询问，不擅自重建：

     ```bash
     git worktree add --detach .pages-tmp HEAD
     git -C .pages-tmp switch --orphan gh-pages
     ```

3. 把 `docs/index.html` 拷为 `.pages-tmp/index.html`（分支根目录），图片拷到 `.pages-tmp/assets/`；孤立分支首次提交时 worktree 里残留的旧文件都是未跟踪状态，**只 add 拷贝进去的文件**
4. 在 worktree 内 commit（如 `docs: publish project homepage`）→ `git push origin gh-pages`——绝不 `--force`；分支已存在且落后远端被拒时停下报告
5. `git worktree remove --force .pages-tmp`
6. Pages 源 = `gh-pages` + `/`

**开启 Pages**（两策略通用，gh api，先查再动，保证幂等）：

```bash
gh api repos/<user>/<repo>/pages        # 200 = 已开启；404 = 未开启
gh api repos/<user>/<repo>/pages -X POST -f 'source[branch]=<分支>' -f 'source[path]=<路径>'
# 策略 A：<分支>=当前分支，<路径>=/docs；策略 B：<分支>=gh-pages，<路径>=/
```

- 未开启（404）→ POST 创建
- 已开启且源与本次策略一致 → 无需操作，push 完等构建即可
- 已开启但**源不同**（包括 A/B 策略互切）→ **停下来问用户**——切换源会顶掉现有站点，不能替用户决定

**等构建与报告**（两策略通用）：`gh api repos/<user>/<repo>/pages/builds/latest --jq .status` 约 15 秒轮询一次、最多 2 分钟；超时未 built 先给 URL 注明"构建中"。报告含公开 URL、构建状态、commit hash、**所用发布策略**；仓库已有自定义域名的沿用，不碰域名设置。

**公开 URL 以 Pages API 返回的 `html_url` 为准**（`gh api repos/<user>/<repo>/pages --jq .html_url`），别自己拼 `https://<user>.github.io/<repo>/`——账号级或仓库级自定义域名（例如 `https://www.uwakeme.top/<repo>/`）都和它不一致，拼出来的地址打不开。这个地址同时是 Step 8 回填要用的地址。

**降级分支**：

- 用户选"只 commit + push"或 gh 不可用 → 按所选策略执行 commit/push 部分，附网页开启路径：`Settings → Pages → Build and deployment → Source: Deploy from a branch → <分支> + <路径>`（策略 B 还需先在本地完成 worktree 推送，或说明手工步骤）
- 连 push 条件都不满足（无 remote、无写权限）→ 停在 commit，报告手动步骤
- 用户选"不部署" → 什么都不做，报告里给建议的提交说明
- 策略 B 下 worktree 创建失败（磁盘 / 权限）→ 停下报告失败原因并询问用户如何处理；不得静默回退策略 A

---

## 部署相关 Failure handling

| 情况 | 处理 |
| --- | --- |
| 同意部署但 `gh` 未安装 / 未登录 | 降级为"只 commit + push"，附网页开启 Pages 的步骤，提示 `gh auth login` 可解锁全自动 |
| push 被拒（落后远端 / 分支保护） | 停下报告原因，不 force push、不自动 pull rebase，由用户处理 |
| 仓库已有 Pages 且源不同 | 询问后再决定，绝不静默切换（会顶掉现有站点）；A/B 策略互切同此处理 |
| 策略 B 的远端 gh-pages 检测失败（网络 / 权限等，并非明确不存在） | 停下报告，不把检测失败当作远端无分支，也不擅自新建孤立分支 |
| 策略 B 下 worktree 创建失败（磁盘 / 权限） | 停下报告失败原因并询问用户如何处理；不得静默回退策略 A |
| 策略 B 下 gh-pages 已存在且落后远端、push 被拒 | 停下报告，不 force push；提示用户先同步该分支 |
| remote 不是 GitHub（GitLab / 自建） | 跳过自动部署，给对应平台的 Pages 手动指引 |
| 产物不在 `docs/`（框架占用 / 远程模式） | 自动部署不适用，报告说明手动发布方式 |
| 工作区有用户未提交的其他改动 | 只 add 本次生成文件，绝不 `git add -A` / `git add .`；改动原样留在工作区 |
| Pages 构建超时（> 2 分钟） | 先给 URL 注明"构建中"，不反复重试刷 API |

---

## 部署相关 Examples

**输入**：主页生成后用户选择"自动部署"；remote 是 GitHub，`gh` 已登录，仓库没开过 Pages

**操作**：`git add docs/index.html docs/assets/`（逐个列出，不带工作区其他改动）→ commit（`docs: add project homepage`，风格随仓库）→ push 当前分支 → `gh api` GET pages 得 404 → POST 开启（当前分支 + /docs）→ 轮询构建至 built

**输出**：报告 `https://<user>.github.io/<repo>/` 已上线 + commit hash + 构建状态

**输入**：主页生成后用户选择"自动部署"，但仓库已有一个从 gh-pages 分支发布的 Jekyll 站

**操作**：commit + push 照常 → GET pages 发现源是 `gh-pages` + `/` → **停下询问**是否切换（切换会顶掉现有站点）→ 用户说"别动" → 只报告 push 完成，Pages 保持原样

**输出**：新主页已在仓库 `docs/` 里（随 push 上远端），现有站点不受影响；报告说明原委

**输入**：用户选择自动部署，并在询问 2 里选"独立 gh-pages 分支"，理由是要保持 main 只放源码

**操作**：`git ls-remote --exit-code --heads origin gh-pages` 检测远端 → 远端不存在且本地无同名分支时，`git worktree add --detach .pages-tmp HEAD` → worktree 内 `switch --orphan gh-pages` → 拷贝 `docs/index.html` 为分支根 `index.html` → 只 add 该文件 → commit + push origin gh-pages → `worktree remove --force` → gh api 开启 Pages（gh-pages + /）→ 轮询构建。若远端已有 gh-pages，则先 fetch 再检出现有分支，不建孤立分支

**输出**：站点源为 gh-pages 分支；main 未新增任何页面文件，本地 `docs/index.html` 保留为预览副本（报告注明）；公开 URL 照常给出

**输入**：用户选择策略 B，但临时 worktree 因磁盘或权限问题创建失败

**操作**：停下报告失败原因并询问用户如何处理，不静默改成策略 A
