// capture-emberfall-r2.mjs — ambil 4 screenshot ronde 3 Emberfall (1280x800).
// Sama seperti capture-emberfall.mjs, tapi output ke screenshots-r3/ (screenshot
// ronde 1 di screenshots/ TIDAK ditimpa) + shot ke-4 menu crafting.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const REPO = '/home/hatch/workspace/makefun-agent/bounties/best-survival-game-20261130-2200/repo';
const SHOTS = `${REPO}/screenshots-r3`;
const PROF = '/home/hatch/workspace/makefun-agent/shot/chrome-prof';
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(PROF, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/opt/hatch/bin/hatch-chromium-sandbox',
  pipe: true,
  headless: true,
  userDataDir: PROF,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--allow-file-access-from-files', '--window-size=1280,800'],
  defaultViewport: { width: 1280, height: 800 },
});

const jobs = [
  ['r3-1-day.jpg', '?shot=day&seed=20261201'],
  ['r3-2-night.jpg', '?shot=night&seed=20261201'],
  ['r3-3-build.jpg', '?shot=build&seed=20261201'],
  ['r3-4-craft.jpg', '?shot=craft&seed=20261201'],
];

for (const [name, query] of jobs) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.message));
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(`file://${REPO}/game/index.html${query}`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 1200));
  const ok = await page.evaluate(() => !!window.__emberfall);
  console.log(name, 'game running:', ok);
  await page.screenshot({ path: `${SHOTS}/${name}`, type: 'jpeg', quality: 88 });
  console.log('saved', name, fs.statSync(`${SHOTS}/${name}`).size, 'bytes');
  await page.close();
}

await browser.close();
console.log('done');
