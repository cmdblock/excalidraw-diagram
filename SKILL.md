---
name: excalidraw-diagram
description: Generate Excalidraw diagrams from text content for Obsidian, including editable LaTeX math formulas. Use when user asks to create diagrams, flowcharts, mind maps, math formulas, derivations, or visual representations in Excalidraw format. Triggers on "Excalidraw", "画图", "流程图", "思维导图", "可视化", "数学公式", "LaTeX", "formula", "diagram".
metadata:
  version: 1.2.0
---

# Excalidraw Diagram Generator

Create Excalidraw diagrams from text content, outputting Obsidian-ready `.excalidraw.md` files.

## Workflow

1. Analyze content - identify concepts, relationships, hierarchy
2. Choose diagram type (see below)
3. Generate Excalidraw JSON
   - 若内容包含数学公式，先执行「Mathematical Formulas (LaTeX)」一节的脚本，取得 image 元素与 Embedded Files 内容
4. Generate Obsidian-ready `.excalidraw.md` file with Excalidraw frontmatter
5. If no save path is specified, save to the current working directory
6. Notify user with file path and confirm save successful

## Output Format

**严格按以下结构输出。唯一可变之处：有公式时插入 `## Embedded Files` 段；没有公式时省略该段。**

```markdown
---
excalidraw-plugin: parsed
tags: [excalidraw]
---

==⚠ Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠== You can decompress Drawing data with the command palette: 'Decompress current Excalidraw file'. For more info check in plugin settings under 'Saving'

# Excalidraw Data

## Text Elements

## Embedded Files

<fileId>: $$latex$$

%%

## Drawing

\`\`\`json
{JSON 完整数据}
\`\`\`
%%
```

**关键要点：**

- Frontmatter 必须包含 `tags: [excalidraw]`
- 警告信息必须完整
- JSON 必须被 `%%` 标记包围
- 没有公式时省略整个 `## Embedded Files` 段
- 不能使用 `excalidraw-plugin: parsed` 以外的其他 frontmatter 设置

## Diagram Types & Selection Guide

选择合适的图表形式，以提升理解力与视觉吸引力。

| 类型         | 英文         | 使用场景                         | 做法                               |
| ------------ | ------------ | -------------------------------- | ---------------------------------- |
| **流程图**   | Flowchart    | 步骤说明、工作流程、任务执行顺序 | 用箭头连接各步骤，清晰表达流程走向 |
| **思维导图** | Mind Map     | 概念发散、主题分类、灵感捕捉     | 以中心为核心向外发散，放射状结构   |
| **层级图**   | Hierarchy    | 组织结构、内容分级、系统拆解     | 自上而下或自左至右构建层级节点     |
| **关系图**   | Relationship | 要素之间的影响、依赖、互动       | 图形间用连线表示关联，箭头与说明   |
| **对比图**   | Comparison   | 两种以上方案或观点的对照分析     | 左右两栏或表格形式，标明比较维度   |
| **时间线图** | Timeline     | 事件发展、项目进度、模型演化     | 以时间为轴，标出关键时间点与事件   |
| **矩阵图**   | Matrix       | 双维度分类、任务优先级、定位     | 建立 X 与 Y 两个维度，坐标平面安置 |
| **自由布局** | Freeform     | 内容零散、灵感记录、初步信息收集 | 无需结构限制，自由放置图块与箭头   |
| **数学公式** | Formula      | 单个或少量复杂公式展示           | 用 LaTeX 渲染为 image 元素并保留源码 |
| **数学推导** | Derivation   | 多步推导、证明过程               | 每步一个公式元素，配文字与箭头     |

## Mathematical Formulas (LaTeX)

数学公式必须作为 **image 元素** 插入，并把 LaTeX 源码同时写入 `## Embedded Files`。只写 `customData.latex` 不足以让公式在 Obsidian 中手动编辑。

### 前置条件

- Obsidian 已安装 **Excalidraw** 和 **Excalidraw Extras**，且 Extras 中开启了 **MathJax-to-SVG**
- 本技能脚本依赖 Node.js 与 `mathjax-full`。首次使用先执行：

```bash
cd "$SKILL_DIR" && npm install --no-audit --no-fund
```

`$SKILL_DIR` 指本 `SKILL.md` 所在目录。若不确定路径，先用 Glob 定位 `SKILL.md`，其所在目录就是 `$SKILL_DIR`。如果 `$SKILL_DIR/node_modules/mathjax-full` 不存在，先执行上面的安装命令。

### 工作流

1. **提取公式**：把要展示的数学内容写成纯 LaTeX，去掉外层 `$` / `$$`。
2. **写临时 spec 文件**：用 Write 工具创建 JSON，避免在 shell 里转义反斜杠。建议放在当前工作目录，例如 `.excalidraw-latex-spec.json`。
3. **运行构建脚本**：

```bash
WORKDIR="$PWD"
cd "$SKILL_DIR" && node scripts/build-latex-element.mjs \
  --input "$WORKDIR/.excalidraw-latex-spec.json" \
  --out "$WORKDIR/.excalidraw-latex-result.json"
```

4. **检查结果**：`ok` 必须为 `true`，`errors` 必须为空。任何公式报错都先修正 LaTeX，不能带着错误写入最终文件。
5. **合并到画布**：
   - 把 `elements` 追加到 Drawing JSON 的 `elements`
   - 把 `embeddedFilesSection` 插入 `## Text Elements` 之后、`%%` 之前
   - JSON 顶层的 `files` 保持 `{}`
6. **清理**：删除临时的 spec 和 result 文件。

### Spec 示例

```json
{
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

- `latex` 中不能出现 `$` 或 `$$`
- `center: true` 表示 `x` / `y` 是公式中心点，否则是左上角
- 每个公式的 `fileId`、`width`、`height`、`customData` 由脚本生成，**不要手改**
- `index` 尽量全局唯一；省略时脚本会生成 `a10`、`a11`…，可能与图中其他元素冲突，建议显式传入

### 公式排版规则

- **豁免文本替换**：`"`→`『』`、`()`→`「」` 只适用于 text 元素；LaTeX 源码不得做任何替换
- **中文不进公式**：中文说明用独立的 text 元素，公式里只用符号和 `\text{}` 包裹的英文短语
- **字号**：标题公式 40px，正文公式 32px，注释公式 24px
- **长推导拆分**：每个推导步骤单独一个公式元素，用箭头连接，不要塞进一个 `aligned` 环境里
- **公式与文字配合**：公式用 image 元素，解释用 text 元素；并排时用脚本返回的 `baseline` 对齐
- **颜色**：公式默认黑色；不要给公式强行套用标题蓝等文本配色
- **自定义宏**：尽量避免。若使用 `preamble` 定义了新宏，Obsidian 插件设置里的 LaTeX preamble 文件也必须有相同定义，否则打开时无法重新渲染

### 手动编辑

生成后，用户在 Excalidraw 视图中选中公式图片即可通过插件原生 Edit LaTeX 或 ExcaliMath 脚本修改。源码来自 `## Embedded Files`，因此：

- `## Embedded Files` 行不能省略，`fileId` 必须与 image 元素一致
- `fileId` 由脚本生成（40 位十六进制），不要用元素 `id` 代替，也不要手动填写或改动

详细规范见 [references/latex-guide.md](references/latex-guide.md)。

## Design Rules

### Text & Format

- **所有文本元素必须使用** `fontFamily: 5`（Excalifont 手写字体）
- **文本中的双引号替换规则**：`"` 替换为 `『』`
- **文本中的圆括号替换规则**：`()` 替换为 `「」`
- **字体大小规则**：
  - 标题：24-28px
  - 副标题：18-20px
  - 正文/说明：14-16px
- **行高**：所有文本使用 `lineHeight: 1.25`
- **以上规则不适用于 LaTeX 公式**：公式是 MathJax 渲染出的 image 元素，源码不能做引号/括号替换，也不设置 `fontFamily`

### Layout & Design

- **画布范围**：建议所有元素在 0-1200 x 0-800 区域内
- **元素间距**：确保元素间距适当，整体布局美观
- **层次清晰**：使用不同颜色和形状区分不同层级的信息
- **图形元素**：适当使用矩形框、圆形、箭头等元素来组织信息

### Color Palette

- **标题颜色**：`#1e40af`（深蓝）
- **副标题/连接线**：`#3b82f6`（亮蓝）
- **正文文字**：`#374151`（灰色）
- **强调/重点**：`#f59e0b`（金色）
- **其他配色**：建议使用和谐的配色方案，避免过多颜色

参考：[references/excalidraw-schema.md](references/excalidraw-schema.md)

## JSON Structure

```json
{
  "type": "excalidraw",
  "version": 2,
  "source": "https://github.com/zsviczian/obsidian-excalidraw-plugin",
  "elements": [...],
  "appState": {
    "gridSize": null,
    "viewBackgroundColor": "#ffffff"
  },
  "files": {}
}
```

**公式说明**：数学公式的 SVG 不写入 `files`，由 Obsidian 打开时通过 Excalidraw Extras 重新渲染；`files` 保持 `{}`。

## Element Template

Each element requires these fields:

```json
{
  "id": "unique-id",
  "type": "rectangle",
  "x": 100,
  "y": 100,
  "width": 200,
  "height": 50,
  "angle": 0,
  "strokeColor": "#1e1e1e",
  "backgroundColor": "transparent",
  "fillStyle": "solid",
  "strokeWidth": 2,
  "strokeStyle": "solid",
  "roughness": 1,
  "opacity": 100,
  "groupIds": [],
  "frameId": null,
  "index": "a1",
  "roundness": { "type": 3 },
  "seed": 123456789,
  "version": 1,
  "versionNonce": 987654321,
  "isDeleted": false,
  "boundElements": [],
  "updated": 1751928342106,
  "link": null,
  "locked": false
}
```

Text elements add:

```json
{
  "text": "显示文本",
  "rawText": "显示文本",
  "fontSize": 20,
  "fontFamily": 5,
  "textAlign": "center",
  "verticalAlign": "middle",
  "containerId": null,
  "originalText": "显示文本",
  "autoResize": true,
  "lineHeight": 1.25
}
```

See [references/excalidraw-schema.md](references/excalidraw-schema.md) for all element types.

**image 元素（数学公式）**由 `scripts/build-latex-element.mjs` 生成，字段与矩形不同，不要套用上面的模板，也不要在生成后手改。

---

## Additional Technical Requirements

### Text Elements 处理

- `## Text Elements` 部分在 Markdown 中**必须留空**
- 没有公式时，直接接 `%%`；有公式时，在 `%%` 之前插入 `## Embedded Files` 段
- Obsidian ExcaliDraw 插件会根据 JSON 数据**自动填充文本元素**
- 不需要手动列出所有文本内容

### 坐标与布局

- **坐标系统**：左上角为原点 (0,0)
- **推荐范围**：所有元素在 0-1200 x 0-800 像素范围内
- **元素 ID**：每个元素需要唯一的 `id`（可以是字符串，如「title」「box1」等）
- **Index 字段**：建议使用字母数字 (a1, a2, a3...)

### Required Fields for All Elements

```json
{
  "id": "unique-identifier",
  "type": "rectangle|text|arrow|ellipse|diamond",
  "x": 100,
  "y": 100,
  "width": 200,
  "height": 50,
  "angle": 0,
  "strokeColor": "#color-hex",
  "backgroundColor": "transparent|#color-hex",
  "fillStyle": "solid",
  "strokeWidth": 2,
  "strokeStyle": "solid|dashed",
  "roughness": 1,
  "opacity": 100,
  "groupIds": [],
  "frameId": null,
  "index": "a1",
  "roundness": { "type": 3 },
  "seed": 123456789,
  "version": 1,
  "versionNonce": 987654321,
  "isDeleted": false,
  "boundElements": [],
  "updated": 1751928342106,
  "link": null,
  "locked": false
}
```

### Text-Specific Properties

文本元素 (type: "text") 需要额外属性：

```json
{
  "text": "显示文本",
  "rawText": "显示文本",
  "fontSize": 20,
  "fontFamily": 5,
  "textAlign": "center",
  "verticalAlign": "middle",
  "containerId": null,
  "originalText": "显示文本",
  "autoResize": true,
  "lineHeight": 1.25
}
```

### appState 配置

```json
"appState": {
  "gridSize": null,
  "viewBackgroundColor": "#ffffff"
}
```

### files 字段

```json
"files": {}
```

## Implementation Notes

### Auto-save & File Generation Workflow

当生成 Excalidraw 图表时，**必须自动执行以下步骤**：

#### 1. 选择合适的图表类型

- 根据用户提供的内容特性，参考上方 「Diagram Types & Selection Guide」 表
- 分析内容的核心诉求，选择最合适的可视化形式

#### 2. 生成有意义的文件名

- 格式：`[主题]-[类型].excalidraw.md`
- 例如：`内容创作流程-flowchart.excalidraw.md`、`Axton 商业模式-relationship.excalidraw.md`
- 优先使用中文以提高清晰度

#### 3. 使用 Write 工具自动保存文件

- **保存位置**：如果没有指定文件保存位置，则保存到当前工作目录（自动检测环境变量）-> `{current_directory}/[filename].excalidraw.md`
- 这样可以实现灵活迁移，无需硬编码路径

#### 4. 确保 Markdown 结构完全正确

**必须按以下格式生成**（有公式时插入 `## Embedded Files` 段，没有公式时省略该段）：

```markdown
---
excalidraw-plugin: parsed
tags: [excalidraw]
---

==⚠ Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠== You can decompress Drawing data with the command palette: 'Decompress current Excalidraw file'. For more info check in plugin settings under 'Saving'

# Excalidraw Data

## Text Elements

## Embedded Files

<fileId>: $$latex$$

%%

## Drawing

\`\`\`json
{完整的 JSON 数据}
\`\`\`
%%
```

#### 5. JSON 数据要求

- ✅ 包含完整的 Excalidraw JSON 结构
- ✅ 所有 text 元素使用 `fontFamily: 5`
- ✅ text 元素中的 `"` 替换为 `『』`，`()` 替换为 `「」`
- ✅ **LaTeX 公式源码不做上述替换**
- ✅ JSON 格式必须有效，通过语法检查
- ✅ 所有元素有唯一的 `id`
- ✅ 包含 `appState` 和 `files: {}` 字段
- ✅ 若有公式：image 元素与 `## Embedded Files` 的 `fileId` 一一对应，且构建脚本返回 `ok: true`

#### 6. 用户反馈与确认

向用户报告：

- ✅ 图表已生成
- 📍 精确的保存位置
- 📖 如何在 Obsidian 中查看
- 🎨 图表的设计选择说明（选择了什么类型的图表、为什么）
- 🧮 若有公式：说明公式已保留 LaTeX 源码，选中图片即可再次编辑；并提醒需要 Excalidraw Extras 才能渲染
- ❓ 是否需要调整或修改

### Example Output Message

```
✅ Excalidraw 图已自动生成！

📍 保存位置：
Axton_2026商业模式-relationship.excalidraw.md

🎨 图表选择说明：
我选择了「关系图」来表现三大产品线之间的转化关系，用箭头展示用户的升级路径，以及它们如何共同构成完整的商业闭环。

📖 使用方法：
1. 在 Obsidian 中打开此文件
2. 点击右上角「MORE OPTIONS」菜单
3. 选择「Switch to EXCALIDRAW VIEW」
4. 即可看到可视化的商业模式全景

需要调整吗？比如改变布局、添加更多细节或调整配色，直接告诉我！
```
