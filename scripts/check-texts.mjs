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
const use = (text, file) => /\p{L}/u.test(text) && used.set(text, file);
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

// Pages that are fully translated: here no English may be left outside the pipe, and every sentence
// in the code (messages, choices in lists, errors) must have a translation.
const DONE = /^module\/(track|canvas-generator|settings|all-users|user-img|view|post-management|img-upload)\/|^common\/(controllers|directives\/pagination|component\/confirmation-modal|services\/two-step)/;
const NOT_TEXT = /^(Content-Type|Noto Sans|Nirmala|Data$|Contacts $|Error loading |Escape$|Arrow(Left|Right)$|Sample Image$|No states$|PostNew Logo$|District$|—$|\{name\},)|^(Text|Circle|Ellipse|Line|Image) 1$|^(Rect|Sample Text|Placeholder Text)$/; // the last ones are saved in posters
for (const [file, source] of files.filter(([name]) => DONE.test(name) && !name.endsWith('indian-states.ts'))) {
  if (file.endsWith('.ts')) {
    const code = source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$|(new Error|console\.\w+)\([^)]*/gm, '');
    for (const m of code.matchAll(new RegExp(STRING, 'g'))) if (/^'[A-Z]( |[a-z])|\{n\} [a-z]/.test(m[1]) && !NOT_TEXT.test(read(m[1]))) use(read(m[1]), file);
    continue;
  }
  const page = source.replace(/<!--[\s\S]*?-->|<(mat-icon|style)\b[\s\S]*?<\/\1>/g, '');
  for (const m of page.matchAll(new RegExp(STRING, 'g'))) if (/^'([A-Z]( |[a-z])|\{\w+\}|"\{)/.test(m[1]) && !NOT_TEXT.test(read(m[1]))) use(read(m[1]), file);
  for (const m of page.matchAll(/\s(placeholder|aria-label|title|matTooltip|alt|label)="([^"]*[A-Za-z]{2}[^"]*)"/g)) say(`not translated: ${m[1]}="${m[2]}" (${file})`);
  for (const m of page.matchAll(/\{\{((?:(?!\}\}).)*)\}\}/gs)) if (/'[A-Z]( |[a-z])/.test(m[1]) && !/\| t\b/.test(m[1])) say(`not translated: ${m[0]} (${file})`);
  const words = page.replace(/<(?:"[^"]*"|'[^']*'|[^>"'])*>/g, '\n').replace(/\{\{[\s\S]*?\}\}/g, '').replace(/@(if|for|else if|else|switch|case|default|empty)\b.*\{|@let.*;/g, '');
  for (const line of words.split('\n')) if (/[A-Za-z]{2}/.test(line)) say(`not translated: ${line.trim()} (${file})`);
}
// The choices of a contact's status, shown on those pages.
for (const [file, source] of files) if (/services\/track\.service\.ts$/.test(file)) for (const m of source.matchAll(/label: ('[^']+')/g)) use(read(m[1]), file);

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
