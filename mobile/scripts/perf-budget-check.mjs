import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PROJECT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(PROJECT_DIR, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');

function fail(msg) {
  console.error(`BUDGET_FAIL: ${msg}`);
  process.exitCode = 1;
}

function gzipBytes(filePath) {
  const buf = fs.readFileSync(filePath);
  return zlib.gzipSync(buf).length;
}

if (!fs.existsSync(ASSETS_DIR)) {
  throw new Error('dist/assets missing — run npm run build:android first');
}

const files = fs.readdirSync(ASSETS_DIR);
const indexJs = files.find((f) => /^index-.*\.js$/.test(f));
const indexCss = files.find((f) => /^index-.*\.css$/.test(f));
const workerJs = files.find((f) => f.includes('catalogIndex.worker') && f.endsWith('.js'));

if (!indexJs) fail('Missing index-*.js entry bundle');
if (!indexCss) fail('Missing index-*.css bundle');
if (!workerJs) fail('Missing catalogIndex.worker-*.js bundle');

if (indexJs) {
  const gz = gzipBytes(path.join(ASSETS_DIR, indexJs));
  console.log(`CHECK indexJs=${indexJs} gzipBytes=${gz} (limit 81920)`);
  if (gz > 81920) fail(`indexJs gzip ${gz} > 81920`);
}

if (indexCss) {
  const gz = gzipBytes(path.join(ASSETS_DIR, indexCss));
  console.log(`CHECK indexCss=${indexCss} gzipBytes=${gz} (limit 35840)`);
  if (gz > 35840) fail(`indexCss gzip ${gz} > 35840`);
  const cssText = fs.readFileSync(path.join(ASSETS_DIR, indexCss), 'utf8');
  if (/@keyframes\s+taitonJourneyPulse\{[^}]*box-shadow/.test(cssText)) {
    fail('index.css contains infinite box-shadow keyframe animation on taitonJourneyPulse');
  }
}

const html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
for (const forbidden of ['vendor-three', 'vendor-r3f', 'catalog-data']) {
  if (html.includes(forbidden)) {
    fail(`dist/index.html eagerly modulePreloads ${forbidden}`);
  }
}

for (const f of files.filter((x) => x.endsWith('.js'))) {
  const txt = fs.readFileSync(path.join(ASSETS_DIR, f), 'utf8');
  if (txt.includes('taiton_perf_hud') || txt.includes('initDevPerfMonitor')) {
    fail(`DEV perf monitor leaked into production chunk ${f}`);
  }
}

if (!process.exitCode) {
  console.log('PERF_BUDGET_PASS: All bundle, modulePreload, worker, CSS, and DEV-strip gates passed.');
}
