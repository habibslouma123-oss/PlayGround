#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
run_timed() { /usr/bin/time -p "$@"; }
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the screenshot output directory}"
run_timed mkdir -p "$CAPTURE_DIR"
run_timed node <<'NODE'
const { createRequire } = require('node:module');
const { join } = require('node:path');
const { mkdirSync } = require('node:fs');
const runtime = join(process.env.HOME || '', '.local/share/omgithub-playwright');
const requireFromRuntime = createRequire(join(runtime, 'package.json'));
const started = Date.now();
const report = (label, begin) => console.log(`timing ${label}: ${((Date.now() - begin) / 1000).toFixed(3)}s`);
const fail = (message, code = 1) => { const error = new Error(message); error.exitCode = code; throw error; };
let browser;
let exitCode = 0;
(async () => {
  const url = process.env.CAPTURE_URL;
  const output = process.env.CAPTURE_DIR;
  let parsed;
  try { parsed = new URL(url); } catch { fail(`Invalid CAPTURE_URL: ${url}`); }
  if (!['http:', 'https:'].includes(parsed.protocol)) fail('CAPTURE_URL must use HTTP or HTTPS.');
  mkdirSync(output, { recursive: true });
  let chromium;
  try { ({ chromium } = requireFromRuntime('playwright')); }
  catch (error) { fail(`Playwright is unavailable: ${error.message}`); }

  let begin = Date.now();
  let launchConfig = {};
  try {
    launchConfig = JSON.parse(require('node:fs').readFileSync(join(process.env.HOME || '', '.local/share/omgithub-playwright/linux.json'), 'utf8')).browser.launchOptions;
  } catch {}
  try {
    browser = await chromium.launch({ ...launchConfig, headless: true, timeout: 30000 });
  } catch (error) { fail(`Browser launch failed: ${error.message}`, 75); }
  report('browser launch', begin);

  for (const view of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 }
  ]) {
    const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1, isMobile: view.name === 'mobile' });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    begin = Date.now();
    let response;
    try { response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }); }
    catch (error) { fail(`Temporary navigation failure for ${url}: ${error.message}`, 75); }
    report(`navigation ${view.name}`, begin);
    if (!response) fail('Navigation completed without a main document response.', 75);
    if (!response.ok()) {
      const status = response.status();
      fail(`Preview returned HTTP ${status} for ${url}`, status === 408 || status === 429 || status >= 500 ? 75 : 1);
    }

    begin = Date.now();
    try {
      await page.waitForFunction(() => {
        const app = document.querySelector('main.app');
        const canvas = document.querySelector('canvas');
        const rect = canvas?.getBoundingClientRect();
        return document.readyState === 'complete' && !!app && !!canvas && rect?.width > 0 && rect?.height > 0 && !!document.querySelector('#shoot');
      }, null, { timeout: 15000 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    } catch (error) { fail(`Page loaded but the game did not render correctly: ${error.message}`); }
    if (pageErrors.length) fail(`JavaScript error while rendering: ${pageErrors.join('; ')}`);
    report(`render readiness ${view.name}`, begin);

    begin = Date.now();
    try {
      const cdp = await context.newCDPSession(page);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      require('node:fs').writeFileSync(join(output, `final-${view.name}.png`), Buffer.from(shot.data, 'base64'));
    } catch (error) { fail(`Browser failed to capture ${view.name}: ${error.message}`, 75); }
    report(`screenshot ${view.name}`, begin);
    await context.close();
  }
})().catch(error => {
  console.error(error.stack || error);
  exitCode = error.exitCode || 1;
}).finally(async () => {
  if (browser) {
    const begin = Date.now();
    try { await browser.close(); }
    catch (error) { console.error(`Could not close capture browser: ${error.message}`); exitCode ||= 75; }
    report('browser close', begin);
  }
  report('total capture', started);
  process.exitCode = exitCode;
});
NODE
