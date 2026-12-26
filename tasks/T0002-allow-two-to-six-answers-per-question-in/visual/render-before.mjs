// Renders the verbatim before.txt terminal output to a PNG, because the old code shows no screen for the mixed quiz.
// Usage: node render-before.mjs <playwright-core-dir>
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [playwrightDir] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(playwrightDir, 'package.json'))('playwright-core');
const text = await readFile(path.join(here, 'before.txt'), 'utf8');
const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = `<html><body style="margin:0;background:#0c0c0c;color:#cccccc;font:16px Consolas,monospace">
<div style="padding:8px 16px;background:#333;color:#fff">Terminal: quiz serve on commit 60e2b77 with visual/mixed-quiz.md (before)</div>
<pre style="margin:0;padding:16px;white-space:pre-wrap">${escaped}</pre></body></html>`;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 520 } });
await page.setContent(html);
await page.screenshot({ path: path.join(here, 'before-serve-mixed-quiz.png'), fullPage: true });
await browser.close();
console.log('Wrote before-serve-mixed-quiz.png');
