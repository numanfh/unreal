// Checks every puzzle in public/puzzles before a build: 10 images, 5 real + 5 AI,
// every image file exists, every real photo has a credit, and index.json matches.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../public/', import.meta.url).pathname;
const dir = join(root, 'puzzles');
const errors = [];

const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f));
const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
const dates = files.map((f) => f.slice(0, 10)).sort();

if (JSON.stringify([...index.dates].sort()) !== JSON.stringify(dates)) {
  errors.push(`index.json lists ${JSON.stringify(index.dates)} but files exist for ${JSON.stringify(dates)}`);
}

for (const f of files) {
  const p = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const where = `puzzles/${f}`;
  if (p.date !== f.slice(0, 10)) errors.push(`${where}: date field "${p.date}" doesn't match file name`);
  if (!Array.isArray(p.images) || p.images.length !== 10) errors.push(`${where}: needs exactly 10 images`);
  const ai = p.images.filter((i) => i.ai === true).length;
  const real = p.images.filter((i) => i.ai === false).length;
  if (ai !== 5 || real !== 5) errors.push(`${where}: needs 5 real and 5 AI images (has ${real} real, ${ai} AI)`);
  p.images.forEach((img, k) => {
    if (typeof img.note !== 'string' || !img.note) errors.push(`${where} #${k + 1}: missing note`);
    if (img.ai === false && !img.credit) errors.push(`${where} #${k + 1}: real photo needs a credit`);
    if (/(^|\/)(real|ai|fake)[^/]*$/i.test(img.src)) errors.push(`${where} #${k + 1}: file name gives the answer away`);
    if (img.src.startsWith('/') && !existsSync(join(root, img.src))) errors.push(`${where} #${k + 1}: ${img.src} not found`);
  });
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ ${files.length} puzzle(s) valid`);
