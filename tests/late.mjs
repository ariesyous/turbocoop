// Opens the game in a browser whose shaders are ready late, as on a real graphics card, and counts empty pictures.
// Then once more in a browser without 3D graphics, which has to be told so instead of getting an empty page.
// node tests/late.mjs [address] [milliseconds ...], with Playwright installed. Fails if anybody is missing.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url = 'http://localhost:5173/', ...late] = process.argv.slice(2), browser = await chromium.launch();

async function visit(ms) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((ms) => {
    const gl = WebGL2RenderingContext.prototype, ask = gl.getProgramParameter, ext = gl.getExtension, DONE = 0x91b1, since = new WeakMap();
    gl.getExtension = function (n) { return ext.call(this, n) ?? (n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: DONE } : null); };
    gl.getProgramParameter = function (p, what) { if (what !== DONE) return ask.call(this, p, what); if (!since.has(p)) since.set(p, performance.now()); return performance.now() - since.get(p) >= ms; };
  }, ms);
  const start = Date.now(); await page.goto(url); await page.waitForSelector('.title', { timeout: 60000 }); const took = Date.now() - start;
  const empty = await page.evaluate(async () => {
    const css = getComputedStyle(document.documentElement).getPropertyValue('--sheet'), img = new Image(); img.src = /url\("?([^")]+)/.exec(css)[1]; await img.decode();
    const c = document.createElement('canvas'), n = 12, px = img.width / n; c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const none = []; for (let i = 0; i < n * (img.height / px); i++) if (!g.getImageData((i % n) * px, Math.floor(i / n) * px, px, px).data.some((v, q) => q % 4 === 3 && v)) none.push(i);
    // The last row is not full, so what is empty at the very end is only spare room.
    const all = n * (img.height / px); let end = all - 1; while (end > all - n && none.at(-1) === end) { none.pop(); end--; } return { none: none.length, of: end + 1 };
  });
  console.log(`ready after ${ms} ms: ${empty.none} of ${empty.of} pictures empty, title up in ${took} ms${errors.length ? `, errors: ${errors.join(' | ').slice(0, 300)}` : ''}`);
  await page.close(); return empty.none || errors.length;
}
async function without() {
  const flat = await chromium.launch({ args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] }), page = await flat.newPage({ viewport: { width: 1366, height: 768 } });
  await page.goto(url); const text = await page.waitForSelector('.trouble', { timeout: 15000 }).then((q) => q.innerText(), () => '');
  console.log(`without 3D graphics: ${text ? `says "${text.split('\n').at(-1).slice(0, 150)}"` : 'AN EMPTY PAGE'}`); await flat.close(); return !text.includes('WebGL');
}
let bad = await without() ? 1 : 0; for (const ms of late.length ? late.map(Number) : [0, 40, 250, 1000]) if (await visit(ms)) bad++;
await browser.close(); process.exit(bad ? 1 : 0);
