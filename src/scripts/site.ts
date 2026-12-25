type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };
const w = window as W, d = document, ga = d.documentElement.dataset.ga || '', page = d.body.dataset;
const KEY = 'fb_consent';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
const allowed = () => read(KEY) === 'yes';

const track = (name: string, params: Record<string, unknown> = {}) => {
  if (allowed() && w.gtag) w.gtag('event', name, { page_cluster: page.cluster, funnel_stage: page.stage, ...params });
};

/* Nothing is requested from Google, and nothing is stored about the visit, until the visitor accepts. */
function startAnalytics() {
  const seen = JSON.parse(read('fb_seen') || '{"first":"","pages":[],"clusters":[]}');
  seen.first ||= location.pathname;
  if (!seen.pages.includes(location.pathname)) seen.pages.push(location.pathname);
  if (page.cluster && !seen.clusters.includes(page.cluster)) seen.clusters.push(page.cluster);
  write('fb_seen', JSON.stringify(seen));
  const q = new URLSearchParams(location.search);
  if (q.has('utm_source')) write('fb_utm', JSON.stringify(Object.fromEntries([...q].filter(([k]) => k.startsWith('utm_')))));
  if (!ga || w.gtag) return;
  w.dataLayer = [];
  w.gtag = function () { w.dataLayer!.push(arguments); };
  w.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  w.gtag('js', new Date());
  w.gtag('config', ga, { linker: { domains: ['www.firebot.co.uk', 'seo.firebot.co.uk', 'demo.firebot.co.uk'] } });
  const s = d.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${ga}`;
  d.head.append(s);
}

const bar = d.querySelector<HTMLElement>('.consent');
const choose = (v: 'yes' | 'no') => {
  const was = read(KEY); write(KEY, v); if (bar) bar.hidden = true;
  if (v === 'yes') return startAnalytics();
  try { localStorage.removeItem('fb_seen'); localStorage.removeItem('fb_utm'); } catch { /* storage blocked */ }
  if (was === 'yes') {
    for (const c of d.cookie.split(';')) { const n = c.split('=')[0].trim(); if (n.startsWith('_ga')) for (const dom of ['', '; domain=.firebot.co.uk']) d.cookie = `${n}=; Max-Age=0; path=/${dom}`; }
    location.reload();
  }
};
d.querySelector('[data-consent=yes]')?.addEventListener('click', () => choose('yes'));
d.querySelector('[data-consent=no]')?.addEventListener('click', () => choose('no'));
d.querySelector('[data-consent=open]')?.addEventListener('click', () => { if (bar) { bar.hidden = false; bar.querySelector('button')?.focus(); } });
if (allowed()) startAnalytics(); else if (!read(KEY) && bar) bar.hidden = false;

d.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-cta]');
  if (!a) return;
  track('cta_click', { cta_name: a.dataset.cta });
  if (a.dataset.event) track(a.dataset.event, { cta_name: a.dataset.cta });
});

for (const pre of d.querySelectorAll('pre')) {
  const text = pre.textContent!.trim(), b = d.createElement('button');
  b.className = 'copy'; b.type = 'button'; b.textContent = 'Copy';
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; track('copy_code'); } catch { b.textContent = 'Select and copy'; }
    setTimeout(() => (b.textContent = 'Copy'), 1800);
  });
  pre.append(b);
}

const sticky = d.querySelector<HTMLElement>('.sticky'), prompt = d.querySelector<HTMLElement>('.prompt');
for (const box of [sticky, prompt]) box?.querySelector('.x')?.addEventListener('click', () => { box.hidden = true; box.dataset.closed = '1'; });
let deep = false;
addEventListener('scroll', () => {
  if (deep || scrollY + innerHeight < d.documentElement.scrollHeight * 0.75) return;
  deep = true; track('scroll_75');
  if (prompt && innerWidth > 960 && (!bar || bar.hidden)) prompt.hidden = false;
}, { passive: true });

for (const form of d.querySelectorAll<HTMLFormElement>('form.lead')) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = form.querySelector<HTMLElement>('[role=status]')!, btn = form.querySelector<HTMLButtonElement>('button')!;
    const f = new FormData(form);
    if (f.get('website')) return;
    const url = form.dataset.endpoint;
    if (!url) { out.textContent = 'This form is not connected yet, so nothing was sent.'; return; }
    btn.disabled = true; out.textContent = 'Sending…';
    const seen = allowed() ? JSON.parse(read('fb_seen') || '{}') : {};
    const utm = allowed() ? JSON.parse(read('fb_utm') || '{}') : {};
    const body = {
      form: form.dataset.form, asset: form.dataset.asset || null, email: f.get('email'), first_name: f.get('first_name'), company: f.get('company'),
      newsletter_opt_in: form.dataset.form === 'newsletter' || f.get('newsletter') === 'on',
      page_url: location.origin + location.pathname, cluster: page.cluster, funnel_stage: page.stage, utm,
      first_page: seen.first || null, pages_viewed: seen.pages?.length ?? null, clusters_read: seen.clusters ?? null,
      visited_compare: seen.pages?.some((p: string) => p.startsWith('/compare/')) ?? null, visited_compliance: seen.pages?.some((p: string) => p.startsWith('/compliance/')) ?? null,
      submitted_at: new Date().toISOString(),
    };
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(String(r.status));
      track(form.dataset.form === 'newsletter' ? 'newsletter_signup' : 'lead_magnet_download', { asset: form.dataset.asset });
      const done = form.nextElementSibling as HTMLElement;
      form.hidden = true; done.hidden = false; done.focus();
    } catch { btn.disabled = false; out.textContent = 'That did not send. Please try again, or email info@firebot.co.uk.'; }
  });
}
const search = d.querySelector<HTMLInputElement>('#find');
search?.addEventListener('input', () => {
  const terms = search.value.toLowerCase().split(/\s+/);
  let hits = 0;
  for (const li of d.querySelectorAll<HTMLElement>('[data-find] li')) { li.hidden = !terms.every((t) => (li.textContent + li.querySelector('a')!.getAttribute('href')!).toLowerCase().includes(t));
    if (!li.hidden) hits++;
  }
  d.querySelector('#find-none')!.textContent = hits ? '' : 'No guide matches that. Try a shorter word.';
});
