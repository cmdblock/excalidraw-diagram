# Excalidraw Diagram Skill

An [Agent Skill](https://agentskills.io) that generates **Obsidian-ready Excalidraw diagrams** from text content — including **editable LaTeX math formulas**.

[![skills.sh](https://img.shields.io/badge/skills.sh-excalidraw--diagram-0ea5e9?logo=vercel&logoColor=white)](https://www.skills.sh/cmdblock/excalidraw-diagram)

## What it does

Given text (notes, articles, math derivations), the skill:

1. Analyzes the content and picks the right diagram type (flowchart, mind map, architecture, sequence, math derivation, etc.)
2. Generates Excalidraw JSON with proper layout, colors and arrows
3. Renders LaTeX formulas as **editable** Excalidraw math image elements (via `mathjax-full`), so they stay editable in the Obsidian Excalidraw plugin
4. Outputs a single `.excalidraw.md` file with the correct frontmatter, warning banner, `## Text Elements`, optional `## Embedded Files`, and the `%%`-wrapped `## Drawing` JSON block

## Install

With the [skills CLI](https://skills.sh):

```bash
npx skills add cmdblock/excalidraw-diagram
```

Or copy this folder into your agent's skills directory (e.g. `~/.claude/skills/excalidraw-diagram`, or your OpenCode/Codex skill path).

### Requirements for the LaTeX helper scripts

```bash
npm install          # installs mathjax-full
```

- Node.js ≥ 18 (ESM `.mjs` scripts)
- `scripts/latex-render.mjs` — renders LaTeX → SVG/PNG data for Excalidraw image elements
- `scripts/build-latex-element.mjs` — builds the Excalidraw image element + `Embedded Files` entry

## Structure

```
excalidraw-diagram/
├── SKILL.md                      # Skill definition + workflow + schema rules
├── scripts/
│   ├── latex-render.mjs          # LaTeX → Excalidraw image element renderer
│   └── build-latex-element.mjs   # Element/embedded-file builder
├── references/
│   ├── latex-guide.md            # Editable LaTeX formula guide for Obsidian
│   └── excalidraw-schema.md      # Excalidraw JSON schema reference
└── package.json                  # mathjax-full dependency + npm scripts
```

## Usage

Invoke the skill from any agent that supports Agent Skills:

```
Using the excalidraw-diagram skill, turn the following notes into a diagram:
...
```

The skill saves output as a `.excalidraw.md` file. Open it in Obsidian with the Excalidraw plugin, then switch to Excalidraw view (More Options menu).

## License

MIT
