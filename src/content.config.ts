import { defineCollection } from 'astro:content';
import { z } from 'astro:schema';
import { glob } from 'astro/loaders';
import ctas from './data/ctas.json';

const words = (s: string) => s.trim().split(/\s+/).length;
const ctaKey = z.enum(Object.keys(ctas) as [string, ...string[]]);
const day = z.coerce.date();

const page = z
  .object({
    title: z.string().max(60, 'title must be 60 characters or fewer'),
    h1: z.string(),
    description: z.string().max(155, 'description must be 155 characters or fewer'),
    primary_keyword: z.string(),
    secondary_keywords: z.array(z.string()).default([]),
    cluster: z.string(),
    funnel_stage: z.enum(['tofu', 'mofu', 'bofu']),
    answer: z.string().refine((s) => words(s) >= 40 && words(s) <= 60, (s) => ({ message: `answer must be 40 to 60 words, found ${words(s)}` })),
    author: z.string(),
    reviewed_by: z.string(),
    published: day,
    updated: day,
    sources: z.array(z.object({ title: z.string(), url: z.string().url(), date_read: day })).default([]),
    www_link: z.string().url(),
    cta_primary: ctaKey,
    cta_secondary: ctaKey,
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    related: z.array(z.string()).default([]),
    applies_to: z.string().optional(),
    summary: z.string(),
    asset: z.string().optional(),
    needs: z.array(z.string()).default([]),
    status: z.enum(['draft', 'review', 'approved', 'live']),
  })
  .superRefine((d, ctx) => {
    if (d.status !== 'live') return;
    if (JSON.stringify(d).includes('[CONFIRM')) ctx.addIssue({ code: 'custom', message: 'a live page cannot contain [CONFIRM' });
    if (d.needs.length) ctx.addIssue({ code: 'custom', message: `a live page cannot have open needs: ${d.needs.join('; ')}` });
    if (d.author === d.reviewed_by) ctx.addIssue({ code: 'custom', message: 'author and reviewer must be different people' });
  });

const coll = (name: string) =>
  defineCollection({ loader: glob({ pattern: '**/*.mdx', base: `./src/content/${name}` }), schema: page });

const authors = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/authors' }),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    years: z.number().nullable(),
    linkedin: z.string().url().nullable(),
    bio: z.string(),
    confirmed: z.boolean(),
  }),
});

export const collections = {
  learn: coll('learn'), guides: coll('guides'), templates: coll('templates'), compliance: coll('compliance'),
  compare: coll('compare'), vendors: coll('vendors'), glossary: coll('glossary'), research: coll('research'), authors,
};
