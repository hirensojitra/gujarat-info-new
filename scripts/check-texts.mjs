// Every English text shown through the `t` pipe or `i18n.t()` must have a Gujarati and a Hindi one,
// with the same {values}. Run: node scripts/check-texts.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src/app/', import.meta.url).pathname;
const files = readdirSync(root, { recursive: true })
  .filter((f) => /\.(html|ts)$/.test(f) && !/\.spec\.ts$|common\/i18n\/(texts|i18n\.service)/.test(f))
  .map((f) => [f, readFileSync(join(root, f), 'utf8').replaceAll('&quot;', '"')]);

const read = (q) => q.slice(1, -1).replace(/\\\\n|\\n/g, '\n').replace(/\\(.)/g, '$1');
const STRING = String.raw`('(?:[^'\\\n]|\\.)*')`;
const used = new Map();
const use = (text, file) => used.set(text, file);
for (const [file, source] of files) {
  for (const m of source.matchAll(new RegExp(STRING + String.raw`\s*\)?\s*\|\s*t\b`, 'g'))) use(read(m[1]), file);
  for (const m of source.matchAll(/i18n\.t\(([^;]*)/g)) for (const s of m[1].matchAll(new RegExp(STRING, 'g'))) if (/[A-Z{]/.test(s[1])) use(read(s[1]), file);
}
// Texts kept in lists and shown through the pipe later.
const lists = [
  [/admin-menu\.ts$/, /label: ('[^']+')/g],
  [/dashboard-stats\.service\.ts$/, /, ('\{n\}[^']+')/g],
  [/poster-category\.helper\.ts$/, /: ('[A-Z][^']+')/g],
  [/(stop-contact|data-deletion-instructions)\.component\.ts$/, /('[A-Z][^']+\.')/g],
  [/module\/(latest|poster|about-us|privacy-policy|data-deletion-instructions|stop-contact|authentication(-action)?)\/.*(routing\.)?module\.ts$/, /(?:title|description): ('(?:[^'\\]|\\.)+')/g],
];
for (const [file, source] of files) for (const [name, pattern] of lists) if (name.test(file)) for (const m of source.matchAll(pattern)) use(read(m[1]), file);

let problems = 0;
const say = (text) => (problems++, console.log(text));
const values = (text) => [...new Set(text.match(/\{\w+\}/g) || [])].sort().join();
for (const lang of ['gu', 'hi']) {
  const source = readFileSync(join(root, `common/i18n/texts.${lang}.ts`), 'utf8');
  const texts = new Map([...source.matchAll(new RegExp(`^  ${STRING}: ${STRING},$`, 'gm'))].map((m) => [read(m[1]), read(m[2])]));
  for (const [text, file] of used) {
    if (!texts.has(text)) say(`${lang}: missing ${JSON.stringify(text)} (${file})`);
    else if (values(text) !== values(texts.get(text))) say(`${lang}: different values in ${JSON.stringify(text)}`);
  }
  if (process.argv.includes('--unused')) for (const text of texts.keys()) if (!used.has(text)) console.log(`${lang}: not used ${JSON.stringify(text)}`);
}
console.log(problems ? `${problems} problems` : `${used.size} texts, all in Gujarati and Hindi`);
process.exit(problems ? 1 : 0);
