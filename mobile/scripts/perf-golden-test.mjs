import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';

const PROJECT_DIR = path.resolve(import.meta.dirname, '..');
const VITE_BIN = path.join(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PREVIEW_PORT = 4175;
let nextCdpPort = 9260;

const BASELINE_DIR = path.join(PROJECT_DIR, 'tests', 'perf-goldens', 'baseline');
const ACTUAL_DIR = path.join(PROJECT_DIR, 'tests', 'perf-goldens', 'actual');
const DEFAULT_MAX_DIFF_PCT = Number(process.env.GOLDEN_MAX_DIFF_PCT || '0.1');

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
          if (method === 'getAuthState') {
            return {
              hasToken: !!vaultRaw,
              sessionJson: vaultRaw,
              hasAuthenticatedBefore: true,
              rememberMe: true,
              rememberedIdentifier: 'perf-audit@taiton.example',
              keystoreBacked: true,
            };
          }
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

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idatChunks = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 4;
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * channels;
  const out = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const srcOff = y * (stride + 1);
    const dstOff = y * stride;
    const filter = raw[srcOff];
    for (let x = 0; x < stride; x++) {
      const val = raw[srcOff + 1 + x];
      const left = x >= channels ? out[dstOff + x - channels] : 0;
      const up = y > 0 ? out[dstOff - stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? out[dstOff - stride + x - channels] : 0;
      let recon = val;
      if (filter === 1) recon = (val + left) & 0xff;
      else if (filter === 2) recon = (val + up) & 0xff;
      else if (filter === 3) recon = (val + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(left, up, upLeft)) & 0xff;
      out[dstOff + x] = recon;
    }
  }
  return { width, height, channels, data: out };
}

function diffPngFiles(basePath, actualPath) {
  const a = decodePng(basePath);
  const b = decodePng(actualPath);
  if (a.width !== b.width || a.height !== b.height) {
    return { diffPct: 100, reason: `size mismatch ${a.width}x${a.height} vs ${b.width}x${b.height}` };
  }
  const totalPixels = a.width * a.height;
  let diffPixels = 0;
  for (let i = 0; i < totalPixels; i++) {
    const ia = i * a.channels;
    const ib = i * b.channels;
    const dr = Math.abs(a.data[ia] - b.data[ib]);
    const dg = Math.abs(a.data[ia + 1] - b.data[ib + 1]);
    const db = Math.abs(a.data[ia + 2] - b.data[ib + 2]);
    if (dr + dg + db > 24) diffPixels += 1;
  }
  return { diffPct: Number(((diffPixels / totalPixels) * 100).toFixed(3)), diffPixels, totalPixels };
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

async function runViewportCapture(baseUrl, viewport, seededAuth, tierLowQuery, outDir, valmoraOnly = false) {
  const cdpPort = nextCdpPort++;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), `taiton-gold-${viewport.label}-`));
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
      `--window-size=${viewport.width},${viewport.height}`,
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
    if (!target) throw new Error(`Chrome target missing on port ${cdpPort}`);

    const cdp = new CDPClient(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: viewport.dpr,
      mobile: true,
      screenWidth: viewport.width,
      screenHeight: viewport.height,
    });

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
        ${buildCapacitorAndroidStub(seededAuth ? authPayload : '')}
        ${seededAuth ? `
          try {
            Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
            window.localStorage.setItem('sb-qcjhuhnxklmsuvtqyvfq-auth-token', ${JSON.stringify(authPayload)});
            window.localStorage.setItem('taiton_customer_returning_v1', 'true');
          } catch {}
        ` : ''}
        window.__CONSOLE_ERRORS__ = [];
        const origErr = console.error;
        console.error = (...args) => {
          window.__CONSOLE_ERRORS__.push(args.map(String).join(' '));
          origErr.apply(console, args);
        };
      `,
    });

    const navUrl = tierLowQuery ? `${baseUrl}?tier=low` : baseUrl;
    await cdp.send('Page.navigate', { url: navUrl });
    if (!seededAuth) {
      await wait(2000);
    } else {
      for (let t = 0; t < 40; t++) {
        const homeSettled = await cdp.evalExpr(`
          !document.querySelector('[data-testid="taiton-splash-transition"]') &&
          !!document.querySelector('#gallery-intro') &&
          !!document.querySelector('[data-testid="mobile-bottom-nav"]')
        `).catch(() => false);
        if (homeSettled) break;
        await wait(250);
      }
      await wait(1400);
    }

    const shot = async (name) => {
      // Deterministically pause infinite CSS shimmers/aurora only during the frame snapshot
      await cdp.evalExpr(`
        (async () => {
          let st = document.getElementById('__golden_freeze_style');
          if (!st) {
            st = document.createElement('style');
            st.id = '__golden_freeze_style';
            document.head.appendChild(st);
          }
          st.textContent = '*:not([data-vscroll-slot]):not([data-vscroll-entry]), *::before, *::after { animation-play-state: paused !important; }';
          const vids = Array.from(document.querySelectorAll('video'));
          await Promise.all(vids.map(v => new Promise(res => {
            try {
              v.pause();
              if (Math.abs(v.currentTime - 0.25) < 0.02 && v.readyState >= 2) return res();
              const done = () => { v.removeEventListener('seeked', done); res(); };
              v.addEventListener('seeked', done, { once: true });
              v.currentTime = 0.25;
              setTimeout(done, 450);
            } catch { res(); }
          })));
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        })()
      `);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      await cdp.evalExpr(`document.getElementById('__golden_freeze_style')?.remove()`);
      const file = path.join(outDir, `${viewport.label}_${name}.png`);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      return { key: `${viewport.label}_${name}`, file };
    };

    const captured = [];
    const smoke = {};

    if (!seededAuth) {
      smoke.loginRendered = await cdp.evalExpr(`!!document.querySelector('[data-testid="taiton-login-screen"]')`);
      captured.push(await shot('login'));
    } else if (valmoraOnly) {
      await cdp.evalExpr(`window.__TAITON_AUTH__?.previewReveal(true)`);
      await wait(1200);
      for (const frac of [0, 0.25, 0.5, 0.75, 0.88]) {
        await cdp.evalExpr(`window.__TAITON_VALMORA__?.setScrollFraction(${frac})`);
        await wait(240);
        captured.push(await shot(`valmora_f${String(frac).replace('.', '_')}`));
      }
      smoke.valmoraPhaseAt88 = await cdp.evalExpr(`window.__TAITON_VALMORA__?.getState?.() || null`);
    } else {
      captured.push(await shot('home_top'));

      await cdp.evalExpr(`document.querySelector('#gallery-intro')?.scrollIntoView({ behavior: 'instant', block: 'start' })`);
      await wait(650);
      captured.push(await shot('home_gallery'));

      await cdp.evalExpr(`window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.56), behavior: 'instant' })`);
      await wait(650);
      captured.push(await shot('home_catalog_rows'));

      smoke.shopTabOpened = await cdp.evalExpr(`
        (() => {
          window.scrollTo({ top: 0, behavior: 'instant' });
          const btn = Array.from(document.querySelectorAll('[data-testid="mobile-bottom-nav"] button'))
            .find(b => (b.textContent || '').trim().toLowerCase() === 'shop');
          if (btn) { btn.click(); return true; }
          return false;
        })()
      `);
      await wait(1100);
      captured.push(await shot('shop_feed'));

      smoke.productOpened = await cdp.evalExpr(`
        (() => {
          const shopRoot = document.querySelector('[data-testid="shop-discovery-screen"]') || document.body;
          const card = shopRoot.querySelector('article.taiton-crystal-card');
          if (card) { card.click(); return true; }
          return false;
        })()
      `);
      for (let t = 0; t < 40; t++) {
        const settled = await cdp.evalExpr(`
          !!document.querySelector('[data-testid="product-detail-hero-box"]') &&
          Array.from(document.querySelectorAll('canvas')).every(c => {
            const st = getComputedStyle(c);
            return st.opacity === '0' || st.display === 'none' || c.width === 0;
          })
        `).catch(() => false);
        if (settled) break;
        await wait(250);
      }
      await wait(1600);
      captured.push(await shot('product_detail'));

      smoke.bucketAddedAndOpened = await cdp.evalExpr(`
        (async () => {
          const addBtn = Array.from(document.querySelectorAll('button')).find(b => /add to bucket/i.test(b.textContent || ''));
          if (addBtn) addBtn.click();
          await new Promise(r => setTimeout(r, 350));
          const bucketBtn = document.querySelector('[data-testid="detail-bucket-button"]');
          if (bucketBtn) { bucketBtn.click(); return true; }
          return false;
        })()
      `);
      await wait(850);
      captured.push(await shot('bucket_screen'));

      await cdp.evalExpr(`document.querySelector('button[aria-label="Back from Bucket"]')?.click()`);
      await wait(450);
      await cdp.evalExpr(`document.querySelector('[data-testid="detail-back-button"]')?.click()`);
      await wait(600);
      smoke.profileOpened = await cdp.evalExpr(`
        (() => {
          const btn = Array.from(document.querySelectorAll('[data-testid="mobile-bottom-nav"] button'))
            .find(b => (b.textContent || '').trim().toLowerCase() === 'profile');
          if (btn) { btn.click(); return true; }
          return false;
        })()
      `);
      await wait(700);
      captured.push(await shot('profile_screen'));

      await cdp.evalExpr(`document.querySelector('button[aria-label="Back from Profile"]')?.click()`);
      await wait(550);
      smoke.contactOpened = await cdp.evalExpr(`
        (() => {
          const btn = Array.from(document.querySelectorAll('[data-testid="mobile-bottom-nav"] button'))
            .find(b => /contact/i.test(b.textContent || ''));
          if (btn) { btn.click(); return true; }
          return false;
        })()
      `);
      await wait(700);
      captured.push(await shot('contact_us'));

      await cdp.evalExpr(`window.__TAITON_AUTH__?.previewReveal(true)`);
      await wait(2400);
      for (const frac of [0, 0.25, 0.5, 0.75, 0.88]) {
        await cdp.evalExpr(`window.__TAITON_VALMORA__?.setScrollFraction(${frac})`);
        await wait(260);
        captured.push(await shot(`valmora_f${String(frac).replace('.', '_')}`));
      }
      smoke.valmoraPhaseAt88 = await cdp.evalExpr(`window.__TAITON_VALMORA__?.getState?.() || null`);
    }

    const errors = await cdp.evalExpr(`window.__CONSOLE_ERRORS__ || []`);
    cdp.close();
    return { captured, smoke, consoleErrors: errors };
  } finally {
    killPidTree(chrome.pid);
    await wait(250);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  const updateBaseline = process.argv.includes('--update-baseline');
  const tierLow = process.argv.includes('--tier-low');
  const valmoraOnly = process.argv.includes('--valmora-only');
  const outSub = updateBaseline
    ? BASELINE_DIR
    : tierLow
      ? path.join(ACTUAL_DIR, 'tier-low')
      : ACTUAL_DIR;

  fs.rmSync(outSub, { recursive: true, force: true });
  fs.mkdirSync(outSub, { recursive: true });

  const baseUrl = detectPreviewBaseUrl();
  const preview = spawn(process.execPath, [VITE_BIN, 'preview', '--port', String(PREVIEW_PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: PROJECT_DIR,
    stdio: 'ignore',
  });
  try {
    await waitForHttp(baseUrl, 20000);
    const viewports = [
      { label: '392x850', width: 392, height: 850, dpr: 2.75 },
      { label: '360x800', width: 360, height: 800, dpr: 2 },
    ];
    let failures = 0;
    const report = [];
    for (const vp of viewports) {
      const r1 = valmoraOnly
        ? { captured: [], smoke: {}, consoleErrors: [] }
        : await runViewportCapture(baseUrl, vp, false, tierLow, outSub, false);
      const r2 = await runViewportCapture(baseUrl, vp, true, tierLow, outSub, valmoraOnly);
      if (updateBaseline) {
        console.log(`UPDATED_BASELINE ${vp.label}: ${r1.captured.length + r2.captured.length} files`);
      } else {
        for (const item of [...r1.captured, ...r2.captured]) {
          const baselineFile = path.join(BASELINE_DIR, path.basename(item.file));
          if (!fs.existsSync(baselineFile)) {
            report.push({ key: item.key, status: 'MISSING_BASELINE' });
            failures += 1;
            continue;
          }
          const diff = diffPngFiles(baselineFile, item.file);
          const pass = diff.diffPct <= DEFAULT_MAX_DIFF_PCT;
          if (!pass) failures += 1;
          report.push({ key: item.key, diffPct: diff.diffPct, pass });
          console.log(`${pass ? 'PASS' : 'FAIL'} ${item.key} diff=${diff.diffPct}%`);
        }
      }
      console.log(`SMOKE ${vp.label}:`, JSON.stringify({ ...r1.smoke, ...r2.smoke, errs: r1.consoleErrors.length + r2.consoleErrors.length }));
    }
    if (!updateBaseline) {
      console.log(`GOLDEN_SUMMARY total=${report.length} failures=${failures} threshold=${DEFAULT_MAX_DIFF_PCT}%`);
      if (failures > 0) process.exitCode = 1;
    }
  } finally {
    killPidTree(preview.pid);
    process.exit(process.exitCode || 0);
  }
}

main().catch((e) => {
  console.error('GOLDEN_TEST_FAILED:', e);
  process.exit(1);
});
