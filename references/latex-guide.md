# LaTeX 数学公式指南

本技能把数学公式渲染为 **Excalidraw image 元素**，并把 LaTeX 源码写入 `.excalidraw.md` 的 `## Embedded Files` 段。这样公式既能显示，也能在 Obsidian 中随时手动编辑。

## 依赖

- Obsidian 插件：[Excalidraw](https://github.com/zsviczian/obsidian-excalidraw-plugin)
- 公式渲染：[Excalidraw Extras](https://github.com/zsviczian/obsidian-excalidraw-extras)，并开启 **MathJax-to-SVG**
- 本技能的构建脚本需要 Node.js 和 `mathjax-full`（首次使用执行一次 `npm install`）

没有 Excalidraw Extras 时，公式图片不会在 Obsidian 中重新渲染；本技能的脚本虽然能生成文件，但用户打开后看不到公式。

## 脚本用法

所有命令在技能根目录（包含 `SKILL.md` 的目录）执行。

```bash
# 首次使用
npm install --no-audit --no-fund

# 方式一：从 spec 文件构建
node scripts/build-latex-element.mjs --input formulas.json --out result.json

# 方式二：单个公式
node scripts/build-latex-element.mjs \
  --latex "e^{i\pi}+1=0" --x 400 --y 200 --font-size 32 --center

# 只校验 / 只看尺寸
node scripts/latex-render.mjs --input formulas.json
```

### Spec 格式

```json
{
  "preamble": null,
  "indexStart": 10,
  "formulas": [
    {
      "id": "eq-euler",
      "latex": "e^{i\\pi}+1=0",
      "x": 400,
      "y": 180,
      "fontSize": 32,
      "index": "a10",
      "center": true
    }
  ]
}
```

- `latex`：纯公式内容，**不要**包含 `$` 或 `$$`。
- `x` / `y`：默认是元素左上角；`center: true` 时表示公式中心点。
- `fontSize`：画布像素字号。建议标题 40、正文 32、注释 24。
- `index`：Excalidraw 的排序索引；省略时脚本从 `indexStart` 自动生成 `a10`、`a11`…
- `preamble`：可选的宏定义（例如 `\newcommand{\R}{\mathbb{R}}`），不要放 `\usepackage`。
  **注意**：它只用于生成时的校验和测尺寸；Obsidian 打开公式时使用的是插件设置里的 LaTeX preamble 文件。两边必须保持一致，否则公式在 Obsidian 中会重新渲染失败。能不用自定义宏就不用。

### 输出

```json
{
  "ok": true,
  "elements": [ /* image 元素，直接合并进 Drawing JSON 的 elements */ ],
  "files": {},
  "embeddedFiles": [ /* fileId + latex */ ],
  "embeddedFilesSection": "## Embedded Files\n\n...",
  "errors": []
}
```

- `elements`：追加到 `.excalidraw.md` 的 Drawing JSON。
- `embeddedFilesSection`：插入到 `## Text Elements` 之后、`%%` 之前。
- `files`：保持 `{}`，不要手写 SVG dataURL。
- `errors` 非空时 `ok` 为 `false`，必须修正 LaTeX 后再生成，不能带着错误写入文件。

## 最终文件结构

```markdown
---
excalidraw-plugin: parsed
tags: [excalidraw]
---

==⚠ Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠== ...

# Excalidraw Data

## Text Elements

## Embedded Files

c831b1a4c4ba9652d594afb192f7751f5948faf8: $$e^{i\pi}+1=0$$

%%

## Drawing

```json
{
  "type": "excalidraw",
  "version": 2,
  "source": "https://github.com/zsviczian/obsidian-excalidraw-plugin",
  "elements": [ /* 包含 image 公式元素 */ ],
  "appState": { "gridSize": null, "viewBackgroundColor": "#ffffff" },
  "files": {}
}
```
%%
```

没有公式时，完全省略 `## Embedded Files` 段。

## 写作规范

### 可以做

- 分数、根号、上下标、极限、导数、积分、级数
- 矩阵、行列式、向量、方程组：`pmatrix`、`bmatrix`、`cases`、`aligned`
- 多行推导：`\begin{aligned} ... \end{aligned}`
- 化学式：`\ce{H2O}`（已启用 mhchem）
- 间距：`\,`、`\;`、`\quad`、`\qquad`
- 颜色：`\color{...}` 可以使用，但默认黑色最协调

### 不要做

- 不要在 `latex` 里写 `$` 或 `$$`。
- 不要把中文写进公式。`\text{}` 在 MathJax 字体下对中文支持不稳定；中文说明请用独立的 text 元素。
- 不要用公式代替普通文字。公式只用于数学表达。
- 不要在一条公式里塞完整推导。长推导拆成多个公式元素，逐步排列。
- 不要依赖未注册的宏；脚本会直接报错。

### 布局建议

- 推导图：每个步骤一个公式元素，纵向或横向排列，用箭头连接。
- 公式 + 中文说明：公式用 image 元素，说明用 text 元素，二者基线对齐。
- 同一张图里公式字号保持一致；标题公式可以大一号。
- 使用 `center: true` 让公式在栏位中居中。
- 需要并排对齐时，可读取渲染结果里的 `baseline`（从元素顶部到基线的距离）来对齐。

## 手动编辑

生成后，公式仍可编辑：

1. **插件原生编辑**：在 Excalidraw 视图中选中公式图片 → 更多选项 → Edit LaTeX（具体菜单名随插件版本变化）。
2. **ExcaliMath 脚本**：安装 `ExcaliMath` 社区脚本后，选中公式图片，侧边栏会自动载入 LaTeX 源码。

两种方式读取的都是 `## Embedded Files` 中的源码，因此：

- `## Embedded Files` 段不能省略或写错。
- image 元素的 `fileId` 必须与 Embedded Files 行中的 ID 完全一致。
- `customData.latex` 也要保留，用于复制粘贴等场景。

## 常见问题

| 现象 | 原因 | 处理 |
|---|---|---|
| 打开后公式不显示 | 未安装/未启用 Extras，或未开启 MathJax-to-SVG | 安装并启用 Extras，开启对应设置 |
| 公式能显示但无法编辑 | 缺少 `## Embedded Files` 行，或 fileId 不一致 | 重新用构建脚本生成，不要手写 fileId |
| 脚本报 `MissingCloseBrace` 等错误 | LaTeX 语法不完整 | 修正括号、环境闭合后再生成 |
| 公式被拉伸变形 | 手改了 width/height | 用脚本输出的尺寸；需要改大小用 `fontSize` |
| 中文显示成方块 | 中文写在公式里 | 把中文移到 text 元素 |
| 生成时正常，Obsidian 中报红 | 使用了自定义宏，但插件 preamble 中没有定义 | 去掉自定义宏，或在插件 LaTeX preamble 设置中加入相同定义 |
| 文件打开较慢 | 公式较多，需要逐个 MathJax 渲染 | 正常现象；可减少单文件公式数量 |

## MathJax 支持的宏包

与 Excalidraw Extras 保持一致：base、action、ams、amscd、bbox、boldsymbol、braket、bussproofs、cancel、cases、centernot、color、colortbl、empheq、enclose、extpfeil、gensymb、html、mathtools、mhchem、newcommand、physics、setoptions、tagformat、textcomp、textmacros、upgreek、unicode、verb 等。
