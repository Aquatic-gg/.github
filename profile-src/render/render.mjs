// Takes the pictures the page is made of: renders of the voxel sea on the homepage of our website, saved in `profile-src/pictures`.
// They are committed, so this is only needed again when a picture should change. It needs a local checkout of the website with its
// packages installed (three, rolldown, sharp, puppeteer-core) and Chrome:
//   node profile-src/render/render.mjs --site <website checkout>/frontend [--out folder] [--only hero,turtle] [--chrome path]
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const { values: options } = parseArgs({
  options: {
    site: { type: 'string' },
    source: { type: 'string' },
    out: { type: 'string', default: join(here, '../pictures') },
    only: { type: 'string', default: '' },
    chrome: { type: 'string', default: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
  },
});
if (!options.site) throw new Error('Say where the website is: --site <checkout>/frontend');
const site = resolve(options.site);
const dive = join(resolve(options.source ?? site), 'src/scripts/dive');
const need = createRequire(join(site, 'package.json'));
const { rolldown } = await import(pathToFileURL(need.resolve('rolldown')).href);
const sharp = need('sharp');
const puppeteer = need('puppeteer-core');

const bundle = await rolldown({
  input: join(here, 'shots.ts'),
  tsconfig: false,
  resolve: { alias: { three: join(site, 'node_modules/three') } },
  plugins: [{
    name: 'website',
    resolveId(id, importer) {
      if (id.startsWith('site/')) return join(dive, `${id.slice(5)}.ts`);
      if (id.endsWith('?url')) return `\0${resolve(dirname(importer), id.slice(0, -4))}?url`;
      return null;
    },
    async load(id) {
      if (!id.startsWith('\0') || !id.endsWith('?url')) return null;
      const file = await readFile(id.slice(1, -4));
      return `export default 'data:image/webp;base64,${file.toString('base64')}';`;
    },
  }],
});
const { output } = await bundle.generate({ format: 'iife', name: 'stage', codeSplitting: false });

const browser = await puppeteer.launch({
  executablePath: options.chrome,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--no-first-run'],
  protocolTimeout: 300_000,
});
try {
  const page = await browser.newPage();
  page.on('console', (message) => console.log(`[page] ${message.text()}`));
  page.on('pageerror', (error) => console.error(`[page] ${error.message ?? error}`));
  await page.goto('about:blank');
  await page.addScriptTag({ content: output[0].code });
  const names = await page.evaluate(async () => {
    await window.ready;
    return Object.keys(window.shots);
  });
  const only = options.only.split(',').filter(Boolean);
  await mkdir(options.out, { recursive: true });
  const list = join(options.out, 'pictures.json');
  const book = existsSync(list) ? JSON.parse(await readFile(list, 'utf8')) : {};
  for (const name of names.filter((each) => !only.length || only.some((wanted) => each === wanted || (wanted.endsWith('*') && each.startsWith(wanted.slice(0, -1)))))) {
    const { pieces, motion = {}, quality, kind } = await page.evaluate((shot) => window.shots[shot](), name);
    for (const [piece, taken] of Object.entries(pieces)) book[`${name}-${piece}`] = await save(`${name}-${piece}`, [taken].flat(), quality, kind, motion[piece]);
  }
  await writeFile(list, `{\n${Object.keys(book).sort().filter((key) => book[key]).map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(book[key])}`).join(',\n')}\n}\n`);
} finally {
  await browser.close();
}

/** Saves the frames of a picture side by side, each cut to the part any of them uses, and returns where they belong on the page. */
async function save(name, frames, quality, kind, motion) {
  const { width, height, ratio, left, top } = frames[0];
  let sheet = frames.map((frame) => Buffer.from(frame.data, 'base64'));
  let box = { left: 0, top: 0, width, height };
  if (kind === 'light') sheet.forEach(veil);
  if (kind) {
    box = used(sheet, width, height);
    if (box.width < 1) {
      console.log(`${name}: nothing to see, left out`);
      return undefined;
    }
    sheet = await Promise.all(sheet.map((data) => sharp(data, { raw: { width, height, channels: 4 } }).extract(box).raw().toBuffer()));
  }
  const picture = sharp({ create: { width: box.width * sheet.length, height: box.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }, limitInputPixels: false })
    .composite(sheet.map((data, i) => ({ input: data, raw: { width: box.width, height: box.height, channels: 4 }, left: i * box.width, top: 0 })));
  // The composition has to be finished before the alpha channel can go.
  const { data, info } = await picture.raw().toBuffer({ resolveWithObject: true });
  const flat = sharp(data, { raw: info });
  const { size } = await (kind ? flat : flat.removeAlpha()).webp({ quality, alphaQuality: kind === 'light' ? 30 : 90, effort: 6, smartSubsample: true }).toFile(join(options.out, `${name}.webp`));
  console.log(`${name}: ${sheet.length} x ${box.width}x${box.height}, ${(size / 1000).toFixed(1)} kB`);
  const round = (value) => Number(value.toFixed(4));
  return {
    x: round(left + box.left / ratio), y: round(top + box.top / ratio), width: round(box.width / ratio), height: round(box.height / ratio),
    ...(sheet.length > 1 && { frames: sheet.length }), ...(motion && { motion: motion.map((matrix) => matrix.map(round)) }),
  };
}

/** Light on a black ground becomes light on a transparent one: the brighter, the less one sees through it. */
function veil(data) {
  for (let i = 0; i < data.length; i += 4) {
    const power = Math.max(data[i], data[i + 1], data[i + 2]);
    for (let c = 0; c < 3; c++) data[i + c] = power && Math.round((data[i + c] * 255) / power);
    data[i + 3] = power;
  }
}

/** The part of the frames where at least one of them is not empty. */
function used(all, width, height) {
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (const data of all) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] < 8) continue;
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }
  return { left, top, width: right - left, height: bottom - top };
}
