# seo.firebot.co.uk

The Firebot AI guides hub. Astro, MDX and static output.

## Run it

```
npm install
npm run dev            # write pages with live reload
npm run preview:build  # review copy: every page, noindex, yellow banner
npm run build          # production: only pages with status: live
```

Every build runs the quality gate in `scripts/gate.mjs`. In production, any failure stops the build. Right now production is blocked on purpose: no page is `live`, no reviewer is confirmed, and the forms have no CRM endpoint.

To review the site, run `npm run preview:build`, then `npx astro preview`. `dist/` already holds a review copy built on 25 December 2026. Without installing anything, `python -m http.server 4321 -d dist` shows it at http://localhost:4321.

## Settings

Set these in the host's environment variables. See `.env.example`.

| Name | What it does | If it is empty |
|---|---|---|
| `PUBLIC_GA4_ID` | GA4 ID, the same property as www | No analytics load |
| `PUBLIC_LEAD_ENDPOINT` | HTTPS address that receives form leads as JSON and writes them to the CRM | Production build fails |

The endpoint must allow cross-origin POST from `https://seo.firebot.co.uk`. It should reject bots and rate-limit, because anyone can call it. It receives: `form, asset, email, first_name, company, newsletter_opt_in, page_url, cluster, funnel_stage, utm, first_page, pages_viewed, clusters_read, visited_compare, visited_compliance, submitted_at`. The browsing fields are empty unless the visitor accepted analytics.

The endpoint (or CRM) also has to send the file link by email and run the newsletter double opt-in. The site does neither. Once the file email works, add "A copy is on its way by email" back to `src/components/LeadForm.astro`.

## Take a page live

1. Resolve everything listed under `needs:` in the page, then empty the list.
2. Add real people in `src/content/authors/` with `confirmed: true`, and use their file names as `author` and `reviewed_by`. They must be two different people who agreed in writing.
3. Set `status: live` and run `npm run build`.

You can launch in batches. Links to pages that are not live show as plain text, so nothing breaks.

## Where things are

- `src/content/` pages, one folder per section. The rules for each field are in `src/content.config.ts`.
- `src/data/firebot-facts.json` every fact about Firebot AI, with its source. When a planned www page (demo, pilot, trust, privacy, about) exists, set its `planned_ready` to `true` and every link moves over.
- `src/data/templates/` content of the four templates. After editing, run `python scripts/downloads.py` (needs openpyxl and python-docx) to rebuild the files in `public/downloads/`.
- `scripts/og.mjs` draws social images. After changing an H1, run `npm run og -- --force`.
- `docs/` confirmations, email drafts, launch pack, prompt panel and the scale plan. Working notes, kept out of this repository.

The download files are at public addresses. The form is a request, not a lock.
