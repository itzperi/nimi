import facts from '../data/firebot-facts.json';
import sections from '../data/sections.json';
import { SITE, iso, author, type Page, type Section } from './content';

const org = { '@type': 'Organization', '@id': facts.org_id, name: facts.brand, legalName: facts.legal_name, url: facts.www, logo: facts.logo };
const website = { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: `${facts.brand} guides`, publisher: { '@id': facts.org_id }, inLanguage: 'en-GB' };

export type Crumb = { name: string; url: string };
const crumbs = (items: Crumb[], url: string) => ({
  '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`,
  itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.url })),
});
const faqNode = (faq: { q: string; a: string }[], url: string) => ({
  '@type': 'FAQPage', '@id': `${url}#faq`,
  mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
const graph = (...nodes: object[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, website, ...nodes] }).replace(/</g, '\\u003c');

/** Only confirmed people become Person nodes; otherwise the organisation is named. */
async function person(id: string) {
  const a = await author(id);
  if (!a?.data.confirmed) return { '@id': facts.org_id };
  return { '@type': 'Person', '@id': `${SITE}/authors/${id}/#person`, name: a.data.name, jobTitle: a.data.role, url: `${SITE}/authors/${id}/`, worksFor: { '@id': facts.org_id }, ...(a.data.linkedin && { sameAs: [a.data.linkedin] }) };
}

export async function pageSchema(section: Section, entry: Page, path: string, trail: Crumb[]) {
  const url = SITE + path, d = entry.data;
  const nodes: object[] = [crumbs(trail, url)];
  const base = {
    '@id': `${url}#main`, url, inLanguage: 'en-GB', isPartOf: { '@id': `${SITE}/#website` }, publisher: { '@id': facts.org_id },
  };
  if (section === 'glossary') {
    nodes.push({ '@type': 'DefinedTerm', '@id': `${url}#main`, url, name: d.primary_keyword.replace(/^./, (c) => c.toUpperCase()), description: d.answer, inDefinedTermSet: { '@type': 'DefinedTermSet', '@id': `${SITE}/glossary/#set`, name: sections.glossary.h1, url: `${SITE}/glossary/` } });
  } else {
    const type = section === 'compare' || (section as string) === 'research' ? 'Article' : 'TechArticle';
    nodes.push({ '@type': type, ...base, headline: d.h1, description: d.description, image: `${SITE}/og/${section}-${entry.id.replace(/\//g, '-')}.png`, datePublished: iso(d.published), dateModified: iso(d.updated), author: await person(d.author), mainEntityOfPage: url, ...(d.sources.length && { citation: d.sources.map((s) => s.url) }) });
  }
  if (d.faq.length) nodes.push(faqNode(d.faq, url));
  return graph(...nodes);
}
export const hubSchema = (path: string, name: string, description: string, trail: Crumb[], items: { url: string; name: string }[]) =>
  graph(crumbs(trail, SITE + path), { '@type': 'CollectionPage', '@id': `${SITE + path}#main`, url: SITE + path, name, description, isPartOf: { '@id': `${SITE}/#website` }, mainEntity: { '@type': 'ItemList', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + x.url, name: x.name })) } });
export const authorSchema = async (id: string, trail: Crumb[]) => graph(crumbs(trail, `${SITE}/authors/${id}/`), { '@type': 'ProfilePage', url: `${SITE}/authors/${id}/`, mainEntity: await person(id) });
