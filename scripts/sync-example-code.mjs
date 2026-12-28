#!/usr/bin/env node
/**
 * Regenerates src/data/example-code.json: the source shown in the "Code" tab of each
 * interactive example embed.
 *
 * Source of the example files, in order:
 *   1. SDK_EXAMPLES_DIR=/path/to/sdk-examples   (local checkout)
 *   2. https://raw.githubusercontent.com/Hartren/sdk-examples/<ref>/<path>
 *      (add GITHUB_TOKEN to the environment if the repository is not publicly readable)
 * If a file cannot be read, the previously committed snapshot entry is kept.
 *
 * Usage: npm run sync-example-code
 * Env:   SDK_EXAMPLES_DIR, SDK_EXAMPLES_REF (default "main"), GITHUB_TOKEN
 */
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = path.resolve(here, '../src/data/example-code.json');
const repo = 'Hartren/sdk-examples';
const ref = process.env.SDK_EXAMPLES_REF || 'main';
const localDir = process.env.SDK_EXAMPLES_DIR;

/**
 * Key integration files per demo id. "lines" optionally keeps a 1-based inclusive range,
 * used to drop CLI runners and mock servers that are only there to run the demo.
 */
const MANIFEST = {
  'inline-react': {
    folder: 'inline-react',
    files: [
      {path: 'src/demos/InlineReactDemo.tsx'},
      {path: 'inline-react/src/inlineHost.ts'},
    ],
  },
  iframe: {
    folder: 'iframe',
    files: [{path: 'iframe/src/frameHost.ts'}, {path: 'iframe/src/tokenExchange.ts'}],
  },
  'web-component': {
    folder: 'web-component',
    files: [
      {path: 'web-component/index.html'},
      {path: 'web-component/hartren-reporting-element.js'},
    ],
  },
  headless: {
    folder: 'headless-host',
    files: [
      {path: 'headless-host/src/inlineGenerate.ts'},
      {path: 'headless-host/src/headlessAssistantWidget.ts'},
    ],
  },
  'server-derive': {
    folder: 'server-only-derive',
    files: [{path: 'server-only-derive/src/derive.ts', lines: [1, 99]}],
  },
  ohif: {
    folder: 'ohif',
    files: [{path: 'ohif/config/hartren.js'}],
  },
  'template-builder': {
    folder: 'src/template',
    files: [{path: 'src/template/templateApi.ts'}],
  },
  fhircast: {
    folder: 'src/fhircast',
    files: [{path: 'src/fhircast/fhircastApi.ts'}],
  },
  'hl7-orders': {
    folder: 'src/hl7',
    files: [{path: 'src/hl7/hl7Model.ts', lines: [138, 241]}, {path: 'src/hl7/ordersApi.ts'}],
  },
  assistant: {
    folder: 'src/assistant',
    files: [{path: 'src/assistant/assistantApi.ts'}],
  },
  'document-export': {
    folder: 'src/document',
    files: [
      {path: 'src/document/documentModel.ts', lines: [97, 228]},
      {path: 'src/document/documentApi.ts'},
    ],
  },
  'dicom-sr-export': {
    folder: 'src/dicomSr',
    files: [{path: 'src/dicomSr/dicomSrApi.ts'}],
  },
  'dicom-sr-import': {
    folder: 'src/dicomSr',
    files: [
      {path: 'src/demos/DicomSrImportDemo.tsx', lines: [64, 135]},
      {path: 'src/dicomSr/dicomSrParser.ts', lines: [910, 926]},
    ],
  },
  'dicom-sr-finding-links': {
    folder: 'src/dicomSr',
    files: [
      {path: 'src/dicomSr/dicomSrModel.ts', lines: [216, 231]},
      {path: 'src/demos/DicomSrFindingLinksDemo.tsx', lines: [56, 109]},
    ],
  },
};

const LANGUAGES = {
  '.ts': 'ts',
  '.tsx': 'tsx',
  '.js': 'js',
  '.mjs': 'js',
  '.html': 'html',
  '.css': 'css',
  '.json': 'json',
};

function languageFor(file) {
  return LANGUAGES[path.extname(file)] || 'text';
}

async function readSource(file) {
  if (localDir) {
    return readFile(path.join(localDir, file), 'utf8');
  }
  const headers = {Accept: 'text/plain'};
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  }
  const url = 'https://raw.githubusercontent.com/' + repo + '/' + ref + '/' + file;
  const res = await fetch(url, {headers, signal: AbortSignal.timeout(15000)});
  if (!res.ok) {
    throw new Error('HTTP ' + res.status + ' for ' + url);
  }
  return res.text();
}

function sliceLines(text, range) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  if (!range) return lines.join('\n');
  return lines.slice(range[0] - 1, range[1]).join('\n');
}

async function main() {
  let previous = {};
  if (existsSync(outFile)) {
    previous = JSON.parse(await readFile(outFile, 'utf8')).examples || {};
  }
  const examples = {};
  let failures = 0;
  for (const [id, spec] of Object.entries(MANIFEST)) {
    const files = [];
    for (const f of spec.files) {
      try {
        const raw = await readSource(f.path);
        files.push({
          path: f.path,
          name: path.basename(f.path),
          language: languageFor(f.path),
          url: 'https://github.com/' + repo + '/blob/' + ref + '/' + f.path,
          code: sliceLines(raw, f.lines),
        });
      } catch (err) {
        failures++;
        const fallback = (previous[id]?.files || []).find((p) => p.path === f.path);
        console.warn('sync-example-code: ' + f.path + ': ' + err.message + (fallback ? ' (kept snapshot)' : ''));
        if (fallback) files.push(fallback);
      }
    }
    examples[id] = {
      sourceUrl: 'https://github.com/' + repo + '/tree/' + ref + '/' + spec.folder,
      files,
    };
  }
  const missing = Object.entries(examples).filter(([, e]) => e.files.length === 0).map(([id]) => id);
  if (missing.length) {
    console.error('sync-example-code: no source for ' + missing.join(', '));
    process.exit(1);
  }
  await mkdir(path.dirname(outFile), {recursive: true});
  const output = {
    repository: 'https://github.com/' + repo,
    ref,
    examples,
  };
  await writeFile(outFile, JSON.stringify(output, null, 2) + '\n');
  console.log('sync-example-code: wrote ' + path.relative(process.cwd(), outFile) + (failures ? ' (' + failures + ' fallbacks)' : ''));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
