#!/usr/bin/env node
/**
 * Build Excalidraw image elements for LaTeX formulas.
 *
 * Output is a fragment: image `elements`, the (empty) top-level `files` map,
 * and the `## Embedded Files` lines. The LaTeX source is persisted in the
 * Embedded Files section, which is what the Obsidian Excalidraw plugin reads
 * when a formula is re-rendered or edited.
 *
 * Usage:
 *   node scripts/build-latex-element.mjs --input formulas.json
 *   echo '{"formulas":[{"latex":"E=mc^2","x":100,"y":100}]}' | node scripts/build-latex-element.mjs
 *   node scripts/build-latex-element.mjs --latex "E=mc^2" --x 100 --y 100 --font-size 32
 */

import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { errorMessage, renderLatex } from './latex-render.mjs';

function parseArgs(argv) {
  const args = { formulas: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      if (i >= argv.length) {
        throw new Error(`Missing value for ${arg}`);
      }
      return argv[i];
    };
    switch (arg) {
      case '--latex':
        args.formulas.push({ latex: next() });
        break;
      case '--x': {
        const value = Number(next());
        if (!args.formulas.length) args.formulas.push({});
        args.formulas.at(-1).x = value;
        break;
      }
      case '--y': {
        const value = Number(next());
        if (!args.formulas.length) args.formulas.push({});
        args.formulas.at(-1).y = value;
        break;
      }
      case '--font-size': {
        const value = Number(next());
        if (!args.formulas.length) args.formulas.push({});
        args.formulas.at(-1).fontSize = value;
        break;
      }
      case '--center': {
        if (!args.formulas.length) args.formulas.push({});
        args.formulas.at(-1).center = true;
        break;
      }
      case '--input':
        args.input = next();
        break;
      case '--preamble':
        args.preamble = next();
        break;
      case '--preamble-file':
        args.preamble = readFileSync(next(), 'utf8');
        break;
      case '--out':
        args.out = next();
        break;
      case '--index-start':
        args.indexStart = Number(next());
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function readStdin() {
  return new Promise((resolvePromise, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => (data += chunk));
    process.stdin.on('end', () => resolvePromise(data));
    process.stdin.on('error', reject);
  });
}

function newElementId() {
  return randomBytes(10).toString('hex');
}

function boxedImageElement({
  id,
  x,
  y,
  width,
  height,
  index,
  fileId,
  latex,
}) {
  const now = Date.now();
  return {
    id,
    type: 'image',
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width,
    height,
    angle: 0,
    strokeColor: 'transparent',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index,
    roundness: null,
    seed: randomInt(1, 2_000_000_000),
    version: 1,
    versionNonce: randomInt(1, 2_000_000_000),
    isDeleted: false,
    boundElements: [],
    updated: now,
    created: now,
    link: null,
    locked: false,
    fileId,
    status: 'saved',
    scale: [1, 1],
    crop: null,
    customData: { latex },
  };
}

function normalizeFormula(formula, index, fallbackIndex) {
  const latex =
    typeof formula.latex === 'string' ? formula.latex.trim() : '';
  const x = Number(formula.x ?? 0);
  const y = Number(formula.y ?? 0);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error('x and y must be finite numbers');
  }
  return {
    id: formula.id ?? `latex-${newElementId()}`,
    latex,
    x,
    y,
    fontSize: formula.fontSize ?? 32,
    index: formula.index ?? `a${fallbackIndex + index}`,
    center: formula.center === true,
    preamble: formula.preamble,
  };
}

export function buildLatexElements(spec, options = {}) {
  const formulas = Array.isArray(spec) ? spec : (spec?.formulas ?? []);
  const preamble = options.preamble ?? spec?.preamble ?? null;
  const indexStart = Number(options.indexStart ?? spec?.indexStart ?? 1);
  const elements = [];
  const embeddedFiles = [];
  const errors = [];

  formulas.forEach((raw, position) => {
    let formula;
    try {
      formula = normalizeFormula(raw ?? {}, position, indexStart);
      if (!formula.latex) {
        throw new Error('LaTeX source is empty');
      }
      const rendered = renderLatex(formula.latex, {
        fontSize: formula.fontSize,
        preamble: formula.preamble ?? preamble,
      });
      const x = formula.center
        ? formula.x - rendered.width / 2
        : formula.x;
      const y = formula.center
        ? formula.y - rendered.height / 2
        : formula.y;

      elements.push(
        boxedImageElement({
          id: formula.id,
          x,
          y,
          width: rendered.width,
          height: rendered.height,
          index: formula.index,
          fileId: rendered.fileId,
          latex: formula.latex,
        }),
      );
      embeddedFiles.push({
        fileId: rendered.fileId,
        latex: formula.latex,
        line: `${rendered.fileId}: ${'$$'}${formula.latex}${'$$'}`,
      });
    } catch (error) {
      errors.push({
        id: formula?.id ?? raw?.id ?? `formula-${position + 1}`,
        latex: formula?.latex ?? raw?.latex ?? null,
        error: errorMessage(error),
      });
    }
  });

  const embeddedFilesSection =
    embeddedFiles.length > 0
      ? `## Embedded Files\n\n${embeddedFiles
          .map((entry) => `${entry.line}\n`)
          .join('\n')}`
      : '';

  return {
    ok: errors.length === 0,
    elements,
    files: {},
    embeddedFiles,
    embeddedFilesSection,
    errors,
  };
}

async function main() {
  const cli = parseArgs(process.argv.slice(2));
  if (cli.help) {
    console.log(`Usage:
  node scripts/build-latex-element.mjs --latex "E=mc^2" --x 100 --y 100 --font-size 32
  node scripts/build-latex-element.mjs --input formulas.json [--out result.json]

Spec:
  {
    "preamble": null,
    "indexStart": 1,
    "formulas": [
      { "id": "euler", "latex": "e^{i\\\\pi}+1=0", "x": 400, "y": 200,
        "fontSize": 32, "index": "a1", "center": true }
    ]
  }

x/y are the top-left corner by default. Set "center": true to treat them as
the formula's center point.`);
    return;
  }

  let spec = { formulas: cli.formulas, preamble: cli.preamble };
  if (cli.input) {
    spec = JSON.parse(readFileSync(cli.input, 'utf8'));
  } else if (!process.stdin.isTTY) {
    const raw = (await readStdin()).trim();
    if (raw) {
      spec = JSON.parse(raw);
    }
  }

  const result = buildLatexElements(spec, {
    preamble: cli.preamble,
    indexStart: cli.indexStart,
  });
  const output = JSON.stringify(result, null, 2);
  if (cli.out) {
    writeFileSync(cli.out, `${output}\n`, 'utf8');
  } else {
    console.log(output);
  }
  if (!result.ok) {
    process.exitCode = 1;
  }
}

const invokedDirectly =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  main().catch((error) => {
    console.error(
      JSON.stringify(
        { ok: false, error: errorMessage(error) },
        null,
        2,
      ),
    );
    process.exitCode = 1;
  });
}
