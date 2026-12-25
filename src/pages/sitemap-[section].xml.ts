import { allPages, iso, SECTIONS, SITE } from '../lib/content';
const latest = (p: any[]) => iso(new Date(Math.max(...p.map((x) => +x.entry.data.updated))));
export async function getStaticPaths() {
  const pages = await allPages();
  const have = [...SECTIONS, 'research'].filter((s) => pages.some((p) => p.section === s));
  return [...have.map((section) => ({ params: { section } })), { params: { section: 'index' } }, { params: { section: 'core' } }];
}
export const GET = async ({ params }: any) => {
  const pages = await allPages(), xml = '<?xml version="1.0" encoding="UTF-8"?>\n', ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  const row = (tag: string, loc: string, mod?: string) => `<${tag}><loc>${SITE}${loc}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</${tag}>`;
  const mine = pages.filter((p) => p.section === params.section);
  let body;
  if (params.section === 'index') {
    const have = [...SECTIONS, 'research'].filter((s) => pages.some((p) => p.section === s));
    body = `<sitemapindex ${ns}>${row('sitemap', '/sitemap-core.xml')}${have.map((s) => row('sitemap', `/sitemap-${s}.xml`, latest(pages.filter((p) => p.section === s)))).join('')}</sitemapindex>`;
  } else if (params.section === 'core') body = `<urlset ${ns}>${row('url', '/', pages.length ? latest(pages) : undefined)}${row('url', '/newsletter/')}</urlset>`;
  else body = `<urlset ${ns}>${row('url', `/${params.section}/`, latest(mine))}${mine.map((p) => row('url', p.url, iso(p.entry.data.updated))).join('')}</urlset>`;
  return new Response(xml + body, { headers: { 'Content-Type': 'application/xml' } });
};
