// node scripts/build.mjs preview|production
import { spawnSync } from 'node:child_process';
const mode = process.argv[2] === 'production' ? 'production' : 'preview';
const run = (...a) => { const r = spawnSync(process.execPath, a, { stdio: 'inherit', env: { ...process.env, PUBLIC_RELEASE: mode, ASTRO_TELEMETRY_DISABLED: '1' } }); if (r.status) process.exit(r.status); };
run('scripts/og.mjs');
run('node_modules/astro/astro.js', 'build');
run('scripts/gate.mjs', mode);
