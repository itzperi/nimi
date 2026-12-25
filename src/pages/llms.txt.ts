import sections from '../data/sections.json';
import facts from '../data/firebot-facts.json';
import { allPages, SECTIONS, SITE } from '../lib/content';
export const GET = async () => {
  const pages = await allPages();
  const out = [`# ${facts.brand} guides`, `> ${facts.one_line} This site teaches firewall change management; the product site is ${facts.www}.`, ''];
  for (const s of SECTIONS) {
    const mine = pages.filter((p) => p.section === s);
    if (!mine.length) continue;
    out.push(`## ${sections[s].name}`, `- [${sections[s].h1}](${SITE}/${s}/): ${sections[s].description}`, ...mine.map((p) => `- [${p.entry.data.h1}](${SITE}${p.url}): ${p.entry.data.summary}`), '');
  }
  return new Response(out.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
