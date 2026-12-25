import { PREVIEW, SITE } from '../lib/content';
const live = `User-agent: *\nAllow: /\n\n# AI search and assistant crawlers are welcome\n${['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'].map((b) => `User-agent: ${b}`).join('\n')}\nAllow: /\n\nSitemap: ${SITE}/sitemap-index.xml\n`;
export const GET = () => new Response(PREVIEW ? 'User-agent: *\nDisallow: /\n' : live);
