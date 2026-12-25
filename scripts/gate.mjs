// Quality gate. Preview: reports. Production: any failure stops the build.
import { existsSync, readFileSync } from 'node:fs';
import { pages, walk } from './lib.mjs';
const prod = process.argv[2] === 'production', fails = [], warns = [];
const bad = (p, m) => fails.push(`${p}: ${m}`), warn = (p, m) => warns.push(`${p}: ${m}`);
const facts = JSON.parse(readFileSync('src/data/firebot-facts.json', 'utf8'));
const words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const stem = (w) => w.replace(/s$/, '');
const has = (text, kw) => { const t = new Set(words(text).split(' ').map(stem)); return words(kw).split(' ').filter((w) => !['is', 'for', 'the', 'a'].includes(w)).every((w) => t.has(stem(w))); };
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const text = (h) => decode(h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

const all = pages(), shown = all.filter((p) => !prod || p.data.status === 'live'), urls = new Set(shown.map((p) => p.url));
if (prod && !shown.length) bad('site', 'no page has status: live');
const html = new Map(walk('dist').filter((f) => f.endsWith('.html')).map((f) => { const p = '/' + f.replace(/\\/g, '/').replace(/^dist\//, '').replace(/index\.html$/, ''); return [p === '/404.html' ? '/404/' : p, readFileSync(f, 'utf8')]; }));
const maps = walk('dist').filter((f) => /sitemap-.*\.xml$/.test(f)).map((f) => readFileSync(f, 'utf8')).join(''), llms = readFileSync('dist/llms.txt', 'utf8');
const inbound = new Map();

for (const [url, h] of html) {
  const main = h.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
  const out = new Set();
  for (const [, href] of h.matchAll(/<a[^>]*\shref="([^"]+)"/g)) {
    if (!href.startsWith('/') && !href.startsWith('#')) { if (/^https:.*firebot\.co\.uk/.test(href) && !href.includes('utm_source=seo-hub')) bad(url, `untagged www link ${href}`); continue; }
    if (href.startsWith('#')) { if (!h.includes(`id="${href.slice(1)}"`)) bad(url, `missing anchor ${href}`); continue; }
    if (href.startsWith('/downloads/')) { if (!existsSync('dist' + href)) bad(url, `missing file ${href}`); continue; }
    if (!html.has(href.split('#')[0])) bad(url, `broken link ${href}`);
  }
  for (const [, href] of main.matchAll(/<a[^>]*\shref="(\/[^"#]+)"/g)) if (urls.has(href) && href !== url) out.add(href);
  for (const o of out) (inbound.get(o) ?? inbound.set(o, new Set()).get(o)).add(url);
  for (const [img] of h.matchAll(/<img[^>]*>/g)) { if (!/ alt="[^"]+"/.test(img)) bad(url, 'image without alt text'); if (/src="https?:/.test(img)) bad(url, 'image hosted elsewhere'); }
  if ((h.match(/<h1[ >]/g) ?? []).length !== 1) bad(url, 'needs exactly one h1');
  if (/<script[^>]+src="https:\/\/www\.googletagmanager/.test(h)) bad(url, 'analytics loads before consent');
  const og = h.match(/og:image" content="https:\/\/seo\.firebot\.co\.uk([^"]+)"/)?.[1];
  if (!og || !existsSync('dist' + og)) bad(url, `missing social image ${og}`);
  const t = text(h).replace(/firebot\.(co\.uk|ai)/gi, '').replace(/FIREBOT Technologies Ltd/g, '');
  const lone = t.match(/.{0,30}\bfirebot\b(?! AI).{0,20}/i); if (lone) bad(url, `brand written without AI: "${lone[0]}"`);
  if (/[\u2014]/.test(t)) warn(url, 'em dash in copy');
  if (prod && t.includes('[CONFIRM')) bad(url, '[CONFIRM] left in page');
  const lds = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  if (!lds.length && !['/404/', '/newsletter/'].includes(url)) bad(url, 'no JSON-LD');
  for (const n of lds.flatMap((l) => l['@graph'])) if (n['@type'] === 'FAQPage') for (const q of n.mainEntity) if (!text(main).includes(q.name) || !text(main).includes(q.acceptedAnswer.text)) bad(url, `FAQ schema differs from page: ${q.name}`);
  if (prod && h.includes('<form class="lead"') && url !== '/404/' && !/data-endpoint="https:/.test(h)) bad(url, 'lead form has no CRM endpoint (PUBLIC_LEAD_ENDPOINT)');
}
for (const p of shown) {
  const d = p.data, h = html.get(p.url);
  if (!h) { bad(p.url, 'not built'); continue; }
  for (const [k, v] of [['title', d.title], ['h1', d.h1], ['answer', d.answer]]) if (!has(v, d.primary_keyword)) bad(p.url, `primary keyword missing from ${k}`);
  if (d.description.length < 110) warn(p.url, `short description (${d.description.length})`);
  const o = new Set([...h.match(/<main[\s\S]*?<\/main>/)[0].matchAll(/<a[^>]*\shref="(\/[^"#]+)"/g)].map((m) => m[1]).filter((u) => urls.has(u) && u !== p.url));
  if (o.size < 2) bad(p.url, `only ${o.size} internal links out`);
  if ((inbound.get(p.url)?.size ?? 0) < 2) bad(p.url, `only ${inbound.get(p.url)?.size ?? 0} internal links in`);
  if (!maps.includes(`${p.url}</loc>`)) bad(p.url, 'not in sitemap'); if (!llms.includes(p.url)) bad(p.url, 'not in llms.txt');
  if (['vendors', 'compliance'].includes(p.section) && !d.applies_to) bad(p.url, 'no version stated');
  if (p.section === 'compare' && (Date.now() - new Date(d.updated)) / 864e5 > 90) bad(p.url, 'comparison older than 90 days');
  if (!d.sources?.length) bad(p.url, 'no sources');
  for (const u of d.related) if (!all.some((x) => x.url === u)) bad(p.url, `related page does not exist: ${u}`);
  if (prod) for (const a of [d.author, d.reviewed_by]) if (!JSON.parse(readFileSync(`src/content/authors/${a}.json`, 'utf8')).confirmed) bad(p.url, `author or reviewer not confirmed: ${a}`);
}
for (const [k, l] of Object.entries(facts.links)) if (!l.planned_ready) warn('facts', `${k} still points to ${l.current} because ${l.planned} does not exist yet`);
console.log(`\nQuality gate (${prod ? 'production' : 'preview'}): ${html.size} pages, ${shown.length} articles, ${fails.length} failures, ${warns.length} warnings`);
fails.forEach((f) => console.log('  FAIL', f)); warns.forEach((f) => console.log('  warn', f));
if (fails.length) process.exit(1);
