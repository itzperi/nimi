import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const yaml = createRequire(req.resolve('astro/package.json'))('js-yaml');
export const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
export const pages = () => walk('src/content').filter((f) => f.endsWith('.mdx')).map((f) => {
  const raw = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const [, fm, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const id = f.replace(/\\/g, '/').replace('src/content/', '').replace('.mdx', '');
  return { file: f, id, url: `/${id}/`, section: id.split('/')[0], data: yaml.load(fm), body };
});
