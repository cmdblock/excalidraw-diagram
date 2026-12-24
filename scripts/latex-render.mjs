#!/usr/bin/env node
/**
 * Render LaTeX with MathJax and report the intrinsic geometry.
 *
 * The Obsidian Excalidraw plugin stores formulas as image elements and
 * re-renders them from `## Embedded Files` on load. This script uses the same
 * MathJax engine (3.2.2) and the same TeX packages as Excalidraw Extras, so
 * the measured aspect ratio matches what Obsidian will draw.
 */

import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';

// Register the same MathJax 3 TeX configurations used by Excalidraw Extras.
// Importing `AllPackages` pulls in the global loader, which can conflict with
// other MathJax instances; individual imports stay self-contained.
import 'mathjax-full/js/input/tex/base/BaseConfiguration.js';
import 'mathjax-full/js/input/tex/action/ActionConfiguration.js';
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js';
import 'mathjax-full/js/input/tex/amscd/AmsCdConfiguration.js';
import 'mathjax-full/js/input/tex/bbox/BboxConfiguration.js';
import 'mathjax-full/js/input/tex/boldsymbol/BoldsymbolConfiguration.js';
import 'mathjax-full/js/input/tex/braket/BraketConfiguration.js';
import 'mathjax-full/js/input/tex/bussproofs/BussproofsConfiguration.js';
import 'mathjax-full/js/input/tex/cancel/CancelConfiguration.js';
import 'mathjax-full/js/input/tex/cases/CasesConfiguration.js';
import 'mathjax-full/js/input/tex/centernot/CenternotConfiguration.js';
import 'mathjax-full/js/input/tex/color/ColorConfiguration.js';
import 'mathjax-full/js/input/tex/colorv2/ColorV2Configuration.js';
import 'mathjax-full/js/input/tex/colortbl/ColortblConfiguration.js';
import 'mathjax-full/js/input/tex/configmacros/ConfigMacrosConfiguration.js';
import 'mathjax-full/js/input/tex/empheq/EmpheqConfiguration.js';
import 'mathjax-full/js/input/tex/enclose/EncloseConfiguration.js';
import 'mathjax-full/js/input/tex/extpfeil/ExtpfeilConfiguration.js';
import 'mathjax-full/js/input/tex/gensymb/GensymbConfiguration.js';
import 'mathjax-full/js/input/tex/html/HtmlConfiguration.js';
import 'mathjax-full/js/input/tex/mathtools/MathtoolsConfiguration.js';
import 'mathjax-full/js/input/tex/mhchem/MhchemConfiguration.js';
import 'mathjax-full/js/input/tex/newcommand/NewcommandConfiguration.js';
import 'mathjax-full/js/input/tex/noerrors/NoErrorsConfiguration.js';
import 'mathjax-full/js/input/tex/noundefined/NoUndefinedConfiguration.js';
import 'mathjax-full/js/input/tex/physics/PhysicsConfiguration.js';
import 'mathjax-full/js/input/tex/setoptions/SetOptionsConfiguration.js';
import 'mathjax-full/js/input/tex/tagformat/TagFormatConfiguration.js';
import 'mathjax-full/js/input/tex/textcomp/TextcompConfiguration.js';
import 'mathjax-full/js/input/tex/textmacros/TextMacrosConfiguration.js';
import 'mathjax-full/js/input/tex/upgreek/UpgreekConfiguration.js';
import 'mathjax-full/js/input/tex/unicode/UnicodeConfiguration.js';
import 'mathjax-full/js/input/tex/verb/VerbConfiguration.js';

const ALL_PACKAGES = [
  'base',
  'action',
  'ams',
  'amscd',
  'bbox',
  'boldsymbol',
  'braket',
  'bussproofs',
  'cancel',
  'centernot',
  'color',
  'colortbl',
  'empheq',
  'enclose',
  'extpfeil',
  'gensymb',
  'html',
  'mathtools',
  'mhchem',
  'newcommand',
  'noerrors',
  'noundefined',
  'upgreek',
  'unicode',
  'verb',
  'configmacros',
  'tagformat',
  'textcomp',
  'textmacros',
];

// Strict mode removes the two packages that turn errors into visible output,
// so invalid LaTeX fails at generation time instead of producing a broken
// formula in the drawing.
const STRICT_PACKAGES = ALL_PACKAGES.filter(
  (name) => name !== 'noerrors' && name !== 'noundefined',
);

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

let html = null;

function getDocument() {
  if (html) {
    return html;
  }
  const input = new TeX({
    packages: STRICT_PACKAGES,
    maxBuffer: 50 * 1024,
    formatError: (_jax, error) => {
      throw error;
    },
  });
  const output = new SVG({ fontCache: 'local' });
  html = mathjax.document('', { InputJax: input, OutputJax: output });
  return html;
}

export function newFileId() {
  return randomBytes(20).toString('hex');
}

export function errorMessage(error) {
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object') {
    if (typeof error.message === 'string') {
      return error.id ? `${error.id}: ${error.message}` : error.message;
    }
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error);
}

function parseViewBox(svg) {
  const match = svg.match(/\bviewBox="([^"]+)"/);
  if (!match) {
    throw new Error('MathJax returned an SVG without a viewBox');
  }
  const parts = match[1].trim().split(/\s+/).map(Number);
  if (parts.length !== 4 || parts.some((value) => !Number.isFinite(value))) {
    throw new Error(`Unreadable SVG viewBox: ${match[1]}`);
  }
  const [minX, minY, unitsW, unitsH] = parts;
  if (unitsW <= 0 || unitsH <= 0) {
    throw new Error('MathJax returned an empty formula');
  }
  return { minX, minY, unitsW, unitsH };
}

/**
 * @param {string} latex
 * @param {{fontSize?: number, preamble?: string|null, includeSvg?: boolean}} [options]
 */
export function renderLatex(latex, options = {}) {
  const source = typeof latex === 'string' ? latex.trim() : '';
  if (!source) {
    throw new Error('LaTeX source is empty');
  }
  if (source.includes('$$')) {
    throw new Error('LaTeX source must not contain the $$ delimiter');
  }

  const fontSize = Number(options.fontSize ?? 32);
  if (!Number.isFinite(fontSize) || fontSize < 8 || fontSize > 256) {
    throw new Error('fontSize must be between 8 and 256');
  }

  const preamble =
    typeof options.preamble === 'string' && options.preamble.trim()
      ? options.preamble.trim()
      : null;
  const input = preamble ? `${preamble}\n${source}` : source;

  const node = getDocument().convert(input, { display: true });
  const svg = adaptor.innerHTML(node);
  const { minX, minY, unitsW, unitsH } = parseViewBox(svg);

  // Excalidraw Extras pads formulas narrower than 2ex to 3ex so the exported
  // SVG is never a sliver. Match that adjustment or the aspect ratio measured
  // here will differ from the one Obsidian re-renders later.
  const widthMatch = svg.match(/\bwidth="([\d.]+)ex"/);
  const widthEx = widthMatch ? Number(widthMatch[1]) : null;
  const hasWidthPadding = Number.isFinite(widthEx) && widthEx < 2;
  const effectiveUnitsW = hasWidthPadding
    ? unitsW * ((widthEx + 1) / widthEx)
    : unitsW;

  // MathJax SVG output uses 1000 internal units per em. Canvas pixels are
  // therefore `units / 1000 * fontSize`.
  const perEm = fontSize / 1000;
  const width = effectiveUnitsW * perEm;
  const height = unitsH * perEm;

  const result = {
    id: options.id ?? null,
    latex: source,
    fileId: options.fileId ?? newFileId(),
    fontSize,
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100,
    baseline: Math.round(-minY * perEm * 100) / 100,
    depth: Math.round((minY + unitsH) * perEm * 100) / 100,
    svgBytes: Buffer.byteLength(svg, 'utf8'),
  };
  if (options.includeSvg) {
    result.svg = svg;
  }
  return result;
}

function parseArgs(argv) {
  const args = { formulas: [], includeSvg: false, out: null };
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
      case '--font-size': {
        const size = Number(next());
        const last = args.formulas.at(-1);
        if (last) {
          last.fontSize = size;
        } else {
          args.fontSize = size;
        }
        break;
      }
      case '--preamble':
        args.preamble = next();
        break;
      case '--preamble-file':
        args.preamble = readFileSync(next(), 'utf8');
        break;
      case '--input':
        args.input = next();
        break;
      case '--out':
        args.out = next();
        break;
      case '--include-svg':
        args.includeSvg = true;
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
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => (data += chunk));
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });
}

function normalizeSpec(spec, cli) {
  let formulas;
  let preamble = cli.preamble ?? null;
  if (Array.isArray(spec)) {
    formulas = spec;
  } else if (spec && Array.isArray(spec.formulas)) {
    formulas = spec.formulas;
    preamble = spec.preamble ?? preamble;
  } else if (spec && typeof spec.latex === 'string') {
    formulas = [spec];
  } else {
    formulas = [];
  }
  return { formulas, preamble };
}

async function main() {
  const cli = parseArgs(process.argv.slice(2));
  if (cli.help) {
    console.log(`Usage:
  node scripts/latex-render.mjs --latex "E=mc^2" [--font-size 32]
  node scripts/latex-render.mjs --input formulas.json [--out result.json]
  echo '{"formulas":[...]}' | node scripts/latex-render.mjs

Spec: { "preamble": "...", "formulas": [{ "id", "latex", "fontSize", "fileId" }] }`);
    return;
  }

  let spec = {
    formulas: cli.formulas.map((formula) => ({
      fontSize: cli.fontSize,
      ...formula,
    })),
  };
  if (cli.input) {
    spec = JSON.parse(readFileSync(cli.input, 'utf8'));
  } else if (!process.stdin.isTTY) {
    const raw = (await readStdin()).trim();
    if (raw) {
      spec = JSON.parse(raw);
    }
  }

  const { formulas, preamble } = normalizeSpec(spec, cli);
  if (formulas.length === 0) {
    throw new Error('No LaTeX formula provided');
  }

  const results = [];
  let failed = false;
  formulas.forEach((formula, index) => {
    const id = formula.id ?? `formula-${index + 1}`;
    try {
      results.push({
        ok: true,
        ...renderLatex(formula.latex, {
          id,
          fileId: formula.fileId,
          fontSize: formula.fontSize,
          preamble: formula.preamble ?? preamble,
          includeSvg: cli.includeSvg || Boolean(formula.includeSvg),
        }),
      });
    } catch (error) {
      failed = true;
      results.push({
        ok: false,
        id,
        latex: formula.latex ?? null,
        error: errorMessage(error),
      });
      if (error?.stack && process.env.LATEX_RENDER_DEBUG) {
        console.error(error.stack);
      }
    }
  });

  const output = JSON.stringify({ ok: !failed, results }, null, 2);
  if (cli.out) {
    writeFileSync(cli.out, `${output}\n`, 'utf8');
  } else {
    console.log(output);
  }
  if (failed) {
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
