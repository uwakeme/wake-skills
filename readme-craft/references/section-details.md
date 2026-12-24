# README 章节语法细节与徽章规则（Step 5 配套）

> 何时读：readme-craft 执行 **Step 5 撰写 README** 时按需回查本文件（配合 `templates.md`、`gfm-syntax.md`、`humanizer-rules.md`）。

## back-to-top 链接规则

**back-to-top 链接只加在"长"大节末尾，不是每节都加**（逐节都挂是视觉噪音，实测反馈）：

```markdown
<p align="right">(<a href="#readme-top">back to top</a>)</p>
```

- **加**：`##` 大节一屏放不下时——正文 ≥ 15 行、含多个 `###` 子节、或有大表格 / 长代码块，读者才真需要一键回顶部
- **不加**：
  - License / Contact / Authors / Contributing / Acknowledgments 这类收尾小节——离文档底部只有几行
  - 连续的短节——宁可整组都没有，也不要每节一个
  - 文档末尾（最后一节 / 底部引用区之后）——不要再补一个居中的 back-to-top
- 拿不准就不加：少一个没人察觉，多一个就是噪音

---

## Alerts、折叠区与引用式徽章写法

**Alerts 规范**（GFM）：

```markdown
> [!NOTE]
> 提示信息

> [!TIP]
> 技巧

> [!IMPORTANT]
> 重要

> [!WARNING]
> 警告

> [!CAUTION]
> 严重警告
```

按实际需要选用，不要无脑堆 5 个。

**折叠区**（长内容用 `<details>`）：

```markdown
<details>
<summary>点击展开</summary>

内容……
</details>
```

**徽章**（只列有真实来源的；shields.io 格式）：

```markdown
[![Contributors][contributors-shield]][contributors-url]
[![License][license-shield]][license-url]
[![Version][version-shield]][version-url]
```

底部统一：

```markdown
[contributors-shield]: https://img.shields.io/github/contributors/<user>/<repo>.svg?style=for-the-badge
[contributors-url]: https://github.com/<user>/<repo>/graphs/contributors
```

---

**version 徽章取值判定**（按顺序命中第一个就停，来源：Step 1 的 git 检测 + Step 1.6）：

1. GitHub 仓库且有 tag → **动态徽章**，发布新版本后自动更新，不会过期：

   ```markdown
   [version-shield]: https://img.shields.io/github/v/release/<user>/<repo>.svg?style=for-the-badge
   [version-url]: https://github.com/<user>/<repo>/releases
   ```

2. 非 GitHub 托管、用户跳过创建 tag、或无 tag 但 manifest 有 version → **静态徽章**（值写死在 URL 里，注意发布新版本后要手动更新）：

   ```markdown
   [version-shield]: https://img.shields.io/badge/version-1.2.3-blue?style=for-the-badge
   ```

3. 两者都不可得 → 不写 version 徽章
