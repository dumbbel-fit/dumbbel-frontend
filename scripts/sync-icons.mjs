// Copies only the Lucide icons referenced in src/ into public/icons (the design system loads /icons/<name>.svg).
import { readdirSync, readFileSync, mkdirSync, copyFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'node_modules/lucide-static/icons';
const OUT = 'public/icons';
const all = new Set(readdirSync(SRC).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)));
const used = new Set();
const walk = (d) => readdirSync(d).forEach((f) => {
  const p = join(d, f);
  if (statSync(p).isDirectory()) return walk(p);
  if (!/\.(jsx?|tsx?)$/.test(f)) return;
  for (const m of readFileSync(p, 'utf8').matchAll(/['"]([a-z0-9]+(?:-[a-z0-9]+)*)['"]/g)) if (all.has(m[1])) used.add(m[1]);
});
walk('src');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
used.forEach((n) => copyFileSync(join(SRC, n + '.svg'), join(OUT, n + '.svg')));
console.log(`icons: ${used.size} copied to ${OUT}`);
