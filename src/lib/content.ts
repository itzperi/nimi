import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import sections from '../data/sections.json';
import facts from '../data/firebot-facts.json';
import ctas from '../data/ctas.json';

export type Section = keyof typeof sections;
export type Page = CollectionEntry<'guides'>;
export const SECTIONS = Object.keys(sections) as Section[];
/** Preview builds show everything and are noindex. Production builds show live pages only. */
export const PREVIEW = import.meta.env.PUBLIC_RELEASE !== 'production';
export const SITE = 'https://seo.firebot.co.uk';

let cache: Promise<{ section: Section; entry: Page; url: string }[]> | undefined;
export const allPages = () =>
  (cache ??= (async () => {
    const out: { section: Section; entry: Page; url: string }[] = [];
    for (const s of [...SECTIONS, 'research' as Section]) {
      const items = (await getCollection(s as 'guides', (e) => PREVIEW || e.data.status === 'live')) as Page[];
      for (const entry of items) out.push({ section: s, entry, url: `/${s}/${entry.id}/` });
    }
    return out;
  })());

const staticUrls = ['/', '/newsletter/'];
export async function isPublished(url: string) {
  const clean = url.split('#')[0];
  if (staticUrls.includes(clean)) return true;
  const pages = await allPages();
  if (pages.some((p) => p.url === clean)) return true;
  return SECTIONS.some((s) => clean === `/${s}/` && pages.some((p) => p.section === s));
}

export async function pageByUrl(url: string) {
  return (await allPages()).find((p) => p.url === url);
}

export function wwwLink(key: keyof typeof facts.links | string, campaign = 'hub', content = 'site') {
  const l = (facts.links as Record<string, { planned: string; planned_ready: boolean; current: string }>)[key];
  const base = l ? (l.planned_ready ? l.planned : l.current) : key;
  const u = new URL(base);
  u.searchParams.set('utm_source', 'seo-hub');
  u.searchParams.set('utm_medium', 'referral');
  u.searchParams.set('utm_campaign', campaign);
  u.searchParams.set('utm_content', content);
  return u.toString();
}

/** Adds hub UTMs to links to Firebot AI's own site; leaves every other URL alone. */
export const tagOwn = (href: string, campaign?: string, content?: string) => (/^https:\/\/([a-z]+\.)?firebot\.co\.uk/.test(href) ? wwwLink(href, campaign, content) : href);

export async function resolveCta(key: string, cluster: string, slug: string) {
  const c = (ctas as Record<string, any>)[key];
  if (c.link) return { key, text: c.text as string, pitch: c.pitch as string, href: wwwLink(c.link, cluster, slug), event: c.event as string };
  if (!(await isPublished(c.to))) return null;
  return { key, text: c.text as string, pitch: c.pitch as string, href: c.to as string, event: '' };
}

export const slugOf = (url: string) => url.replace(/^\/|\/$/g, '').split('/').pop() || 'home';
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const human = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const author = (id: string) => getEntry('authors', id);
