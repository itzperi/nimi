import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://seo.firebot.co.uk',
  trailingSlash: 'always',
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'always' },
  markdown: { syntaxHighlight: false, smartypants: false },
  integrations: [mdx()],
  devToolbar: { enabled: false },
});
