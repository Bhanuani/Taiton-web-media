import fs from 'node:fs';
import path from 'node:path';

const PROJECT_DIR = path.resolve(import.meta.dirname, '..');
const assets = fs.readdirSync(path.join(PROJECT_DIR, 'dist', 'assets'));
const workerAsset = assets.find((f) => f.includes('catalogIndex.worker') && f.endsWith('.js'));
if (!workerAsset) {
  throw new Error('Expected catalogIndex.worker bundle in dist/assets');
}
console.log('WORKER_BUNDLE:', workerAsset, fs.statSync(path.join(PROJECT_DIR, 'dist', 'assets', workerAsset)).size, 'bytes');

// Mirror the worker inverted-index algorithm to measure scaling across 1k, 10k, 50k items
function normalizeCompact(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function runScaleBenchmark(count) {
  const categories = ['Glass Door Fittings', 'Shower Enclosures', 'Door Control Hardware', 'Hinges', 'Railing', 'TAVIC'];
  const products = new Array(count);
  for (let i = 0; i < count; i++) {
    const code = `TPF-${100 + i}`;
    const cat = categories[i % categories.length];
    products[i] = {
      id: `p-${i}`,
      categoryId: `c-${i % categories.length}`,
      productCode: code,
      title: `${code} Architectural ${cat} Fitting`,
      description: `Precision 316L stainless and anodized extrusion series #${i}`,
      catName: cat,
    };
  }

  const t0 = performance.now();
  const entries = new Array(count);
  const tokenPosting = new Map();
  for (let i = 0; i < count; i++) {
    const p = products[i];
    const haystack = `${p.productCode} ${p.title} ${p.description} ${p.catName}`.toLowerCase();
    entries[i] = {
      id: p.id,
      codeLower: p.productCode.toLowerCase(),
      codeCompact: normalizeCompact(p.productCode),
      haystack,
    };
    const tokens = haystack.split(/[^a-z0-9]+/);
    const seen = new Set();
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (tok.length < 2 || seen.has(tok)) continue;
      seen.add(tok);
      let arr = tokenPosting.get(tok);
      if (!arr) {
        arr = [];
        tokenPosting.set(tok, arr);
      }
      arr.push(i);
    }
  }
  const indexBuildMs = +(performance.now() - t0).toFixed(2);

  const queries = [`TPF-${100 + Math.floor(count * 0.75)}`, 'anodized extrusion', '316l stainless', 'tpf999'];
  const queryTimes = [];
  let lastHits = 0;
  for (const q of queries) {
    const qStart = performance.now();
    const qLower = q.toLowerCase();
    const qCompact = normalizeCompact(q);
    const qTokens = qLower.split(/\s+/).filter(Boolean);
    let cand = null;
    if (qTokens[0].length >= 4 && tokenPosting.has(qTokens[0])) {
      const p = tokenPosting.get(qTokens[0]);
      if (p.length < entries.length * 0.4) cand = p;
    }
    const n = cand ? cand.length : entries.length;
    const scored = [];
    for (let k = 0; k < n; k++) {
      const item = entries[cand ? cand[k] : k];
      let score = 0;
      if (qCompact.length >= 2 && item.codeCompact === qCompact) score = 1000;
      else if (qCompact.length >= 2 && item.codeCompact.startsWith(qCompact)) score = 700;
      else if (item.codeLower.includes(qLower) || (qCompact.length >= 3 && item.codeCompact.includes(qCompact))) score = 500;
      else if (item.haystack.includes(qLower)) score = 300;
      else if (qTokens.length > 1 && qTokens.every((t) => item.haystack.includes(t))) score = 200;
      if (score > 0) scored.push({ id: item.id, score });
    }
    scored.sort((a, b) => b.score - a.score);
    queryTimes.push(+(performance.now() - qStart).toFixed(3));
    lastHits = scored.length;
  }

  return {
    count,
    indexBuildMs,
    avgQueryMs: +(queryTimes.reduce((a, b) => a + b, 0) / queryTimes.length).toFixed(3),
    maxQueryMs: Math.max(...queryTimes),
    sampleLastHits: lastHits,
  };
}

const results = [1000, 10000, 50000].map(runScaleBenchmark);
console.log('SCALE_BENCHMARK:', JSON.stringify(results));
