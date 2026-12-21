#!/usr/bin/env node
// Extra static checks for the React + TypeScript app, run after the compiler by `npm run lint`. No dependencies.
//  1. every relative import resolves to a file
//  2. every named import exists as an export of the module it comes from
//  3. every icon name used in JSX exists in Icon.tsx
//  4. API endpoint paths in services.ts start with "/" (the client adds /api/v1)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const problems = [];
const fail = (msg) => problems.push(msg);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(src);

/** Resolves a relative import the way the bundler does: exact file, then .ts/.tsx, then a folder index. */
function resolveImport(from, spec) {
  const base = resolve(dirname(from), spec);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) || null;
}
const text = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));

function exportsOf(file) {
  const code = text.get(file) || '';
  const names = new Set();
  let m;
  const re = /export\s+(?:async\s+)?(?:function\*?|const|let|class|interface|type|enum)\s+([A-Za-z0-9_$]+)/g;
  while ((m = re.exec(code))) names.add(m[1]);
  const list = /export\s*\{([^}]+)\}/g;
  while ((m = list.exec(code))) {
    m[1].split(',').forEach((part) => {
      const n = part.trim().split(/\s+as\s+/).pop();
      if (n) names.add(n);
    });
  }
  if (/export\s+default\b/.test(code)) names.add('default');
  return names;
}

// 1 + 2: imports
for (const [file, code] of text) {
  const re = /import\s+([^'"]*?)\s*from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]/g;
  let m;
  while ((m = re.exec(code))) {
    const spec = m[2] || m[3];
    const target = resolveImport(file, spec);
    const isCss = spec.endsWith('.css');
    if (!target) {
      fail(`${relative(root, file)}: import "${spec}" does not resolve`);
      continue;
    }
    if (isCss || !m[1]) continue;
    const clause = m[1].trim();
    const exported = exportsOf(target);
    const def = clause.match(/^([A-Za-z0-9_$]+)\s*(,|$)/);
    if (def && !exported.has('default')) fail(`${relative(root, file)}: "${spec}" has no default export`);
    const named = clause.match(/\{([^}]*)\}/);
    if (named) {
      named[1].split(',').map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]).filter(Boolean).forEach((n) => {
        if (!exported.has(n)) fail(`${relative(root, file)}: "${n}" is not exported by "${spec}"`);
      });
    }
  }
}

// 3: icons
const iconFile = join(src, 'components/Icon.tsx');
const iconSrc = (text.get(iconFile) || '').split('const PATHS = {')[1]?.split('} as const;')[0] || '';
const known = new Set([...iconSrc.matchAll(/^\s*'?([a-z][a-z0-9-]*)'?\s*:/gm)].map((m) => m[1]));
for (const [file, code] of text) {
  if (file === iconFile) continue;
  const used = [
    ...code.matchAll(/(?:<Icon\s+name|iconName|icon)\s*[=:]\s*\{?['"]([a-z][a-z0-9-]*)['"]/g),
  ].map((m) => m[1]);
  used.forEach((n) => { if (!known.has(n)) fail(`${relative(root, file)}: unknown icon "${n}"`); });
}

// 4: endpoints
const services = text.get(join(src, 'api/services.ts')) || '';
for (const m of services.matchAll(/api\.(?:get|post|put|patch|del)\(\s*[`'"]([^`'"]*)/g)) {
  if (!m[1].startsWith('/')) fail(`services.ts: endpoint "${m[1]}" must start with "/"`);
}

// 5: every xxxApi.method() call refers to a method that services.ts defines
const apiMethods = {};
for (const m of services.matchAll(/export const (\w+Api) = \{([\s\S]*?)\n\};/g)) {
  apiMethods[m[1]] = new Set([...m[2].matchAll(/^  (\w+):/gm)].map((x) => x[1]));
}
for (const [file, code] of text) {
  for (const m of code.matchAll(/\b(\w+Api)\.(\w+)\b/g)) {
    const methods = apiMethods[m[1]];
    if (!methods) fail(`${relative(root, file)}: unknown API object "${m[1]}"`);
    else if (!methods.has(m[2])) fail(`${relative(root, file)}: ${m[1]}.${m[2]} is not defined in services.ts`);
  }
}

if (problems.length) {
  console.error(`Frontend check failed (${problems.length}):\n - ${problems.join('\n - ')}`);
  process.exit(1);
}
console.log(`Frontend check passed (${files.length} files).`);
