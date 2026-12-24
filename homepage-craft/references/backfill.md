# 回填主页地址完整流程（Step 8 配套）

> 何时读：homepage-craft 执行 **Step 8（回填主页地址）时必须先读本文件**，按里面的询问模板、README 幂等插入规则与 Website 字段流程执行。

### Step 8 — 回填主页地址（可选，先问后动手）

主页部署完，地址只躺在 GitHub Pages 上：README 里没有入口，仓库首页 About 区也没有链接，别人看到仓库得自己拼 URL。回填就是把地址送到用户真正会看的地方。两项都是对外可见的仓库改动，所以**先问后动手**。

**拿准地址**：用 Step 7 拿到的 Pages `html_url`（见上）。用户自己部署在别处（Vercel / Netlify / 自建域名）就用用户给的地址。拿不到任何公开地址 → 跳过本步并说明"没有可回填的地址"；远程模式（产物在 `<repo>-homepage/`，不属于目标仓库）同样跳过。

**询问**（一次问完，不拆成两轮；优先用 `ask_user` 工具，环境没有该工具时在回复里列选项问一次）：

```yaml
question: "主页已上线：<url>。要不要把地址回填进项目？"
options:
  - 两项都做：README 挂链接 + 仓库 Website 字段（推荐）
  - 只在 README 挂链接
  - 只设仓库 Website 字段
  - 都不做
```

推荐"两项都做"的理由要说给用户听：README 链接给读文档的人，Website 字段给逛仓库的人，覆盖的是两种场景，而各自都只改一行 / 一个字段。

**回填 A — README 挂链接**：

- 目标文件：主 `README.md`（多语言仓库用主 README；用户指定了别的文件就按用户的）
- 仓库没有 README → 跳过这一项，报告"仓库没有 README，写 README 是 readme-craft 的活"
- 插入位置（按顺序找，命中即用）：
  1. 标题（H1）正下方的**徽章行**（连续含 `img.shields.io` / `badge` / `<img` 的行）→ 追加到徽章行末尾
  2. 否则插到 H1 正下方（空一行 + 链接行）
  3. 没有 H1 → 插到文件最开头
- 插入内容：
  - 有徽章行 → 追加同风格 shields 徽章：`<a href="<url>"><img src="https://img.shields.io/badge/Homepage-online-<color>?style=flat-square" alt="Homepage"></a>`（`<color>` 换成 shields 支持的颜色名，如 `brightgreen`；徽章文案用英文：shields 路径对非 ASCII 不稳，中文 README 里混一枚英文徽章是常态）
  - 无徽章行 → 插一行 Markdown 链接，文案跟随 README 主语言：中文 `[在线主页](<url>)`，英文 `[Homepage](<url>)`
- **幂等**：插入时在该行末尾加一个不可见的 HTML 注释 `<!-- homepage-craft:homepage -->`。重跑时先搜这个标记——命中就**原地替换那一行的地址**，绝不追加第二行；没有标记但正文里已经出现同一个 URL，同样算已加过，不重复插
- 提交：README 改动**单独一次 commit**（只 add 这一个 README 文件，绝不 `git add -A`），说明跟随仓库风格（如 `docs: link project homepage in README`），随后 push 当前分支；push 被拒就停下报告，改动原样留在工作区

**回填 B — 仓库 Website 字段**：

- 前置：gh 已登录、remote 是 GitHub（Step 7 已检测；gh 不可用就只给网页路径）
- 先读现值：`gh api repos/<user>/<repo> --jq .homepage`
  - 空 → 直接设
  - 与目标地址相同 → 不用动，报告"已经是这个地址"
  - **已有别的值 → 停下问用户**：这字段可能本来就指着应用自己的域名（和 Pages 无关），覆盖会顶掉用户已有的入口，不能替他决定
- 设值：`gh repo edit <user>/<repo> --homepage "<url>"`
- 回读验证：`gh api repos/<user>/<repo> --jq .homepage` 应等于目标地址
- gh 不可用 → 给网页路径：**仓库主页右侧 About 区的齿轮图标 → Edit repository details → Website 字段 → Save changes**（这个字段不在 Settings 页里，找错地方的人不少）
- 权限不足（403）→ 报告需要仓库写权限，让用户自己改

**报告**：两项分别写清做了什么、或为什么跳过；README 那一项额外说明插入位置与形态。

---

---

## 回填相关 Failure handling

| 情况 | 处理 |
| --- | --- |
| 拿不到公开地址（没部署且用户没给地址） | 跳过 Step 8，报告"没有可回填的地址" |
| 仓库没有 README | 跳过 README 回填，Website 字段照做 |
| README 里已经有同一地址 | 不重复插入，报告"已存在" |
| 仓库 Website 字段已有别的地址 | 停下问用户，不覆盖（那多半是用户自己应用的域名） |
| gh 不可用 / 权限不足（403） | 回填 B 降级为网页操作路径，只做 README 回填 |

---

## 回填相关 Example

**输入**：主页部署完成，Pages 返回 `html_url` = `https://www.uwakeme.top/foo/`（账号级自定义域名，不是 `<user>.github.io`）；用户在回填询问里选了"两项都做"

**操作**：地址取自 Pages API 的 `html_url`，不自己拼 → README 主文件 H1 下方有 shields 徽章行 → 行末追加一枚 Homepage 徽章并带 `<!-- homepage-craft:homepage -->` 标记 → 只 add 这一个 README 文件提交（`docs: link project homepage in README`）并 push → 读 `gh api repos/<user>/<repo> --jq .homepage` 得到空值 → `gh repo edit <user>/<repo> --homepage "<url>"` → 回读验证相等

**输出**：报告两项都完成；README 的插入位置是 H1 下方徽章行末尾，仓库 Website 字段回读等于目标地址

---
