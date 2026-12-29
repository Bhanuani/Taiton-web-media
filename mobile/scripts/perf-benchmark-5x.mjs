import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_DIR = path.resolve(import.meta.dirname, '..');
const VITE_BIN = path.join(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PREVIEW_PORT = 4176;
let nextCdpPort = 9280;
const RUNS_PER_FLOW = Number(process.env.PERF_RUNS || '5');

function detectPreviewBaseUrl() {
  const html = fs.readFileSync(path.join(PROJECT_DIR, 'dist', 'index.html'), 'utf8');
  return html.includes('/Taiton-web-media/')
    ? `http://127.0.0.1:${PREVIEW_PORT}/Taiton-web-media/`
    : `http://127.0.0.1:${PREVIEW_PORT}/`;
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {}
    await wait(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function killPidTree(pid) {
  if (!pid) return;
  try { execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' }); } catch {}
}

function medianStats(values) {
  const clean = values.filter((v) => typeof v === 'number' && !Number.isNaN(v)).sort((a, b) => a - b);
  if (!clean.length) return { median: 0, min: 0, max: 0 };
  const mid = Math.floor(clean.length / 2);
  const med = clean.length % 2 === 1 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
  return {
    median: Number(med.toFixed(2)),
    min: Number(clean[0].toFixed(2)),
    max: Number(clean[clean.length - 1].toFixed(2)),
  };
}

function makeDummyJwt(expSec) {
  const b64u = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({
    sub: 'perf-audit-user-01',
    email: 'perf-audit@taiton.example',
    role: 'authenticated',
    aud: 'authenticated',
    exp: expSec,
    iat: Math.floor(Date.now() / 1000),
  })}.perf_signature`;
}

function buildCapacitorAndroidStub(authTokenJson) {
  const vaultJson = JSON.stringify({
    kind: 'taiton_sb_vault_v1',
    kv: { 'sb-qcjhuhnxklmsuvtqyvfq-auth-token': authTokenJson },
  });
  return `
    (() => {
      window.CapacitorCustomPlatform = { name: 'android' };
      const cap = (window.Capacitor = window.Capacitor || {});
      cap.PluginHeaders = [
        { name: 'TaitonAuth', methods: [{ name: 'getAuthState', rtype: 'promise' }, { name: 'saveSession', rtype: 'promise' }, { name: 'clearSession', rtype: 'promise' }] },
        { name: 'App', methods: [{ name: 'getLaunchUrl', rtype: 'promise' }, { name: 'addListener', rtype: 'promise' }, { name: 'exitApp', rtype: 'promise' }] },
        { name: 'SplashScreen', methods: [{ name: 'hide', rtype: 'promise' }] },
        { name: 'StatusBar', methods: [{ name: 'setStyle', rtype: 'promise' }] },
      ];
      let vaultRaw = ${JSON.stringify(vaultJson)};
      cap.nativePromise = async (plugin, method, options) => {
        if (plugin === 'TaitonAuth') {
          if (method === 'getAuthState') return { hasToken: !!vaultRaw, sessionJson: vaultRaw, hasAuthenticatedBefore: true, rememberMe: true, rememberedIdentifier: 'perf-audit@taiton.example', keystoreBacked: true };
          if (method === 'saveSession') { vaultRaw = options?.sessionJson || vaultRaw; return { saved: true, keystoreBacked: true }; }
          if (method === 'clearSession') { vaultRaw = ''; return { cleared: true, hasAuthenticatedBefore: true }; }
        }
        if (plugin === 'App' && method === 'getLaunchUrl') return { url: null };
        return {};
      };
      cap.nativeCallback = () => 'cb-0';
      cap.addListener = () => ({ remove: async () => {} });
    })();
  `;
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function runSingleTrial(baseUrl, tierConfig) {
  const cdpPort = nextCdpPort++;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), `taiton-5x-${tierConfig.id}-`));
  const chrome = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      '--headless=new',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
      '--autoplay-policy=no-user-gesture-required',
      `--window-size=${tierConfig.width},${tierConfig.height}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    let target = null;
    for (let i = 0; i < 40; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        const json = await r.json();
        const page = json.find((t) => t.type === 'page');
        if (page) { target = page; break; }
      } catch {}
      await wait(120);
    }
    if (!target) throw new Error('Chrome CDP target did not open');

    const cdp = new CDPClient(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: tierConfig.width,
      height: tierConfig.height,
      deviceScaleFactor: tierConfig.dpr,
      mobile: true,
      screenWidth: tierConfig.width,
      screenHeight: tierConfig.height,
    });
    if (tierConfig.cpuRate > 1) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: tierConfig.cpuRate });
    }

    const expSec = Math.floor(Date.now() / 1000) + 86400;
    const authPayload = JSON.stringify({
      access_token: makeDummyJwt(expSec),
      token_type: 'bearer',
      expires_in: 86400,
      expires_at: expSec,
      refresh_token: 'perf-audit-refresh-token',
      user: {
        id: 'perf-audit-user-01',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'perf-audit@taiton.example',
        phone: '+919999999999',
        user_metadata: { full_name: 'TAITON Audit User' },
        app_metadata: { provider: 'email' },
      },
    });

    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        (() => {
          try {
            Object.defineProperty(navigator, 'deviceMemory', { get: () => ${tierConfig.deviceMemoryGb}, configurable: true });
            Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => ${tierConfig.cores}, configurable: true });
            Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
            window.localStorage.setItem('sb-qcjhuhnxklmsuvtqyvfq-auth-token', ${JSON.stringify(authPayload)});
            window.localStorage.setItem('taiton_customer_returning_v1', 'true');
          } catch {}
          ${buildCapacitorAndroidStub(authPayload)}
          window.__PERF_HARNESS__ = {
            longTasks: [],
            rafSamples: [],
            collectingRaf: false,
            startRaf() {
              this.rafSamples = [];
              this.collectingRaf = true;
              let last = performance.now();
              const tick = (now) => {
                this.rafSamples.push(now - last);
                last = now;
                if (this.collectingRaf) requestAnimationFrame(tick);
              };
              requestAnimationFrame(tick);
            },
            stopRaf() {
              this.collectingRaf = false;
              const s = this.rafSamples.slice(1);
              if (!s.length) return { count: 0, avgFps: 0, p95Ms: 0, maxMs: 0, over17msPct: 0 };
              const sorted = [...s].sort((a, b) => a - b);
              const avgMs = s.reduce((a, b) => a + b, 0) / s.length;
              const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
              const over17 = s.filter((v) => v > 16.7).length;
              return {
                count: s.length,
                avgFps: Number((1000 / avgMs).toFixed(1)),
                p95Ms: Number(p95Ms.toFixed(2)),
                maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
                over17msPct: Number(((over17 / s.length) * 100).toFixed(1)),
              };
            },
            drainLongTasks() {
              const copy = [...this.longTasks];
              this.longTasks = [];
              return {
                count: copy.length,
                totalMs: Number(copy.reduce((a, b) => a + b, 0).toFixed(1)),
                maxMs: copy.length ? Number(Math.max(...copy).toFixed(1)) : 0,
              };
            }
          };
          try {
            const obs = new PerformanceObserver((list) => {
              for (const e of list.getEntries()) window.__PERF_HARNESS__.longTasks.push(e.duration);
            });
            obs.observe({ entryTypes: ['longtask'] });
          } catch {}
        })();
      `,
    });

    await cdp.send('Page.navigate', { url: baseUrl });
    await wait(3800);

    const mMap = (list) => Object.fromEntries(list.metrics.map((m) => [m.name, Number(m.value.toFixed(3))]));
    const bootM = mMap(await cdp.send('Performance.getMetrics'));
    const boot = await cdp.evalExpr(`
      (() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const paints = Object.fromEntries(performance.getEntriesByType('paint').map(p => [p.name, Number(p.startTime.toFixed(1))]));
        const lt = window.__PERF_HARNESS__.drainLongTasks();
        return {
          fcpMs: paints['first-contentful-paint'] ?? null,
          loadMs: nav ? Number(nav.loadEventEnd.toFixed(1)) : null,
          ltCount: lt.count,
          ltTotalMs: lt.totalMs,
          ltMaxMs: lt.maxMs,
          nodes: ${bootM.Nodes ?? 0},
          jsHeapMB: Number(((${bootM.JSHeapUsedSize ?? 0}) / (1024 * 1024)).toFixed(2)),
        };
      })()
    `);

    async function measureFlow(actionJs, tailWaitMs = 300) {
      await cdp.evalExpr(`window.__PERF_HARNESS__.drainLongTasks(); window.__PERF_HARNESS__.startRaf();`);
      const beforeM = mMap(await cdp.send('Performance.getMetrics'));
      if (actionJs) await cdp.evalExpr(actionJs);
      await wait(tailWaitMs);
      const afterM = mMap(await cdp.send('Performance.getMetrics'));
      const stats = await cdp.evalExpr(`({
        raf: window.__PERF_HARNESS__.stopRaf(),
        lt: window.__PERF_HARNESS__.drainLongTasks(),
      })`);
      return {
        avgFps: stats.raf.avgFps,
        p95Ms: stats.raf.p95Ms,
        maxMs: stats.raf.maxMs,
        over17msPct: stats.raf.over17msPct,
        ltCount: stats.lt.count,
        ltTotalMs: stats.lt.totalMs,
        ltMaxMs: stats.lt.maxMs,
        recalcStyleMs: Number(((afterM.RecalcStyleDuration - beforeM.RecalcStyleDuration) * 1000).toFixed(1)),
        layoutMs: Number(((afterM.LayoutDuration - beforeM.LayoutDuration) * 1000).toFixed(1)),
        scriptMs: Number(((afterM.ScriptDuration - beforeM.ScriptDuration) * 1000).toFixed(1)),
        nodesEnd: afterM.Nodes,
        jsHeapMB: Number((afterM.JSHeapUsedSize / (1024 * 1024)).toFixed(2)),
      };
    }

    const homeScroll = await measureFlow(`
      (async () => {
        const scroller = document.scrollingElement || document.documentElement;
        const maxY = Math.max(1200, scroller.scrollHeight - window.innerHeight);
        for (let step = 0; step <= 12; step++) {
          window.scrollTo({ top: Math.round((maxY * step) / 12), behavior: 'auto' });
          await new Promise(r => setTimeout(r, 85));
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      })()
    `, 300);

    const tabSwitches = await measureFlow(`
      (async () => {
        const clickNav = (txt) => {
          const btn = Array.from(document.querySelectorAll('[data-testid="mobile-bottom-nav"] button'))
            .find(b => (b.textContent || '').trim().toLowerCase().includes(txt.toLowerCase()));
          if (btn) btn.click();
        };
        clickNav('Shop');
        await new Promise(r => setTimeout(r, 850));
        clickNav('Profile');
        await new Promise(r => setTimeout(r, 650));
        document.querySelector('button[aria-label="Back from Profile"]')?.click();
        await new Promise(r => setTimeout(r, 450));
        clickNav('Home');
        await new Promise(r => setTimeout(r, 650));
      })()
    `, 250);

    const productDetail = await measureFlow(`
      (async () => {
        const clickNav = (txt) => {
          const btn = Array.from(document.querySelectorAll('[data-testid="mobile-bottom-nav"] button'))
            .find(b => (b.textContent || '').trim().toLowerCase() === txt.toLowerCase());
          if (btn) btn.click();
        };
        clickNav('Shop');
        await new Promise(r => setTimeout(r, 850));
        const shopRoot = document.querySelector('[data-testid="shop-discovery-screen"]') || document.body;
        shopRoot.querySelector('article.taiton-crystal-card')?.click();
        await new Promise(r => setTimeout(r, 1500));
        document.querySelector('[data-testid="detail-back-button"]')?.click();
        await new Promise(r => setTimeout(r, 450));
        clickNav('Home');
        await new Promise(r => setTimeout(r, 450));
      })()
    `, 250);

    const valmoraReveal = await measureFlow(`
      (async () => {
        window.__TAITON_AUTH__?.previewReveal(true);
        await new Promise(r => setTimeout(r, 1800));
        for (const f of [0.25, 0.5, 0.75, 0.88]) {
          window.__TAITON_VALMORA__?.setScrollFraction(f);
          await new Promise(r => setTimeout(r, 120));
        }
      })()
    `, 250);

    cdp.close();
    return { boot, homeScroll, tabSwitches, productDetail, valmoraReveal };
  } finally {
    killPidTree(chrome.pid);
    await wait(250);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

function summarizeTrials(trials, flowKey) {
  const keys = Object.keys(trials[0][flowKey]);
  const summary = {};
  for (const k of keys) {
    summary[k] = medianStats(trials.map((t) => t[flowKey][k]));
  }
  return summary;
}

async function main() {
  const outArg = process.argv.find((a) => a.startsWith('--out='))?.split('=')[1] || 'PERF_MEDIAN_LATEST.json';
  const outPath = path.isAbsolute(outArg) ? outArg : path.join(PROJECT_DIR, outArg);
  const onlyTier4x = process.argv.includes('--4x-only');

  const baseUrl = detectPreviewBaseUrl();
  const preview = spawn(process.execPath, [VITE_BIN, 'preview', '--port', String(PREVIEW_PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: PROJECT_DIR,
    stdio: 'ignore',
  });
  try {
    await waitForHttp(baseUrl, 20000);
    const tiers = onlyTier4x
      ? [{ id: '4x_low_end_720p', label: '4x CPU Low-End Android Gate (720x1600, 2GB)', width: 360, height: 800, dpr: 2, cpuRate: 4, deviceMemoryGb: 2, cores: 4 }]
      : [
          { id: '1x_mobile_ref', label: '1x CPU Mobile Reference (392x850)', width: 392, height: 850, dpr: 2.75, cpuRate: 1, deviceMemoryGb: 8, cores: 8 },
          { id: '4x_low_end_720p', label: '4x CPU Low-End Android Gate (720x1600, 2GB)', width: 360, height: 800, dpr: 2, cpuRate: 4, deviceMemoryGb: 2, cores: 4 },
        ];
    const results = [];
    for (const tier of tiers) {
      const trials = [];
      for (let i = 0; i < RUNS_PER_FLOW; i++) {
        console.log(`[${tier.id}] trial ${i + 1}/${RUNS_PER_FLOW}...`);
        trials.push(await runSingleTrial(baseUrl, tier));
      }
      results.push({
        tier,
        runs: RUNS_PER_FLOW,
        medianSummary: {
          boot: summarizeTrials(trials, 'boot'),
          homeScroll: summarizeTrials(trials, 'homeScroll'),
          tabSwitches: summarizeTrials(trials, 'tabSwitches'),
          productDetail: summarizeTrials(trials, 'productDetail'),
          valmoraReveal: summarizeTrials(trials, 'valmoraReveal'),
        },
        trials,
      });
    }
    const payload = {
      generatedAt: new Date().toISOString(),
      environment: 'Headless Chromium CDP (Android Capacitor stub + offline JWT, SwiftShader WebGL, median of 5 runs)',
      results,
    };
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
    console.log('BENCHMARK_5X_OK ->', outPath);
  } finally {
    killPidTree(preview.pid);
    process.exit(0);
  }
}

main().catch((e) => {
  console.error('BENCHMARK_5X_FAILED:', e);
  process.exit(1);
});
