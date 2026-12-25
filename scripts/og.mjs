// One 1200x630 social image per page, drawn from its H1. Skips images that already exist unless --force.
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { pages } from './lib.mjs';
const sections = JSON.parse(readFileSync('src/data/sections.json', 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const wrap = (t, n) => t.split(' ').reduce((l, w) => { const i = l.length - 1; if ((l[i] + ' ' + w).trim().length > n) l.push(w); else l[i] = (l[i] + ' ' + w).trim(); return l; }, ['']);
mkdirSync('public/og', { recursive: true });
const logo = await sharp('public/images/firebot-ai-logo.png').toBuffer();
const jobs = [['home', 'Firewall change management guides', 'Guides'], ...Object.entries(sections).map(([k, s]) => [`hub-${k}`, s.h1, s.name]), ...pages().map((p) => [p.id.replace(/\//g, '-'), p.data.h1, sections[p.section]?.name ?? 'Research'])];
for (const [name, text, label] of jobs) {
  const out = `public/og/${name}.png`;
  if (existsSync(out) && !process.argv.includes('--force')) continue;
  const lines = wrap(text, 27), size = lines.length > 3 ? 58 : 68;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#17181b"/><rect y="618" width="1200" height="12" fill="#ff7a00"/><g font-family="Manrope,Segoe UI,Arial,sans-serif" font-weight="700">${lines.map((l, i) => `<text x="80" y="${250 + i * size * 1.2}" font-size="${size}" fill="#fff">${esc(l)}</text>`).join('')}<text x="1120" y="122" text-anchor="end" font-size="30" fill="#ff9a40">${esc(label)}</text></g></svg>`;
  await sharp(Buffer.from(svg)).composite([{ input: logo, left: 72, top: 62 }]).png({ palette: true, quality: 80 }).toFile(out);
}
