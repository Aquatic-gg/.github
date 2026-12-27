// The pictures of the page from the sky to the bottom of the sea. Each function draws one file for one layout.
import { brand, hero, people, plugins, source, waves } from './content.mjs';
import { bubbles, flipbook, gold, image, inline, pane, picture, puppet, read, round, shot, Sheet, swimmer } from './draw.mjs';
import { balance, line, lines, width, wrap } from './letters.mjs';
import { sharp } from './modules.mjs';

const WHITE = '#ffffff';
const FOAM = '#b2fcfe';
const SOFT = '#dbe8f3';
const INK = '#061c3c';
const TURTLE = ['handFar', 'armFar', 'handNear', 'armNear', 'legFar', 'legNear', 'tail', 'body', 'head'];
const WHALE = ['flipperFar', 'flukes', 'tailEnd', 'tailMiddle', 'tailStart', 'mouth', 'body', 'head', 'flipperNear'];
const CRAB = ['legs', 'body', 'eyes', 'arm0', 'hand0', 'arm1', 'hand1'];

/** Pixel art is enlarged by whole pixels here; what the browser does to fit it into the page is then no longer visible. */
async function pixels(file, by) {
  const art = sharp(read(`images/${file}.png`));
  const { width: across, height } = await art.metadata();
  return inline(await art.resize(across * by, height * by, { kernel: 'nearest' }).png({ palette: true, effort: 10 }).toBuffer(), 'png');
}
const photo = async (file, size) => inline(await sharp(read(`images/${file}.webp`)).resize(size, size).webp({ quality: 82 }).toBuffer(), 'webp');

/** A window into the page with the water behind it. */
async function open(water, { left = 0, top, width: across = water.width, height }, clip = '') {
  const sheet = new Sheet({ left, top, width: across, height });
  sheet.add(await water.cut({ left, top, width: across, height }, clip));
  return sheet;
}

/** The shadow of the pixel letters is one of their own pixels away: a ninth of the size. */
const headline = (sheet, text, { size, ...more }) => line(sheet, text, { face: 'mono', fill: WHITE, shadow: { by: size / 9, colour: INK }, size, ...more });

function heading(sheet, words, { title, text }) {
  headline(sheet, words.title, title);
  line(sheet, words.text, { fill: SOFT, ...text });
}

export async function top(water, layout, kind) {
  const { hero: at, brim, corner } = layout;
  const end = at.top + at.height;
  const sheet = new Sheet({ top: at.top, height: at.height, width: layout.width });
  const c = corner;
  const right = layout.width;
  const clip = sheet.define('c', (id) => `<clipPath id="${id}"><path d="M${4 * c} ${brim}H${right - 4 * c}v${c}h${2 * c}v${c}h${c}v${2 * c}h${c}V${end + 9}H0V${brim + 4 * c}h${c}v${-2 * c}h${c}v${-c}h${2 * c}z"/></clipPath>`);
  sheet.add(`<g clip-path="url(#${clip})">`, await water.cut({ left: 0, top: brim, height: end - brim, width: layout.width }));

  // The surface at other moments lies over the first one; one after another shows up.
  const count = 6;
  const part = 100 / (count + 1);
  for (let i = 0; i < count; i++) {
    const [from, full, gone] = [i * part, (i + 1) * part, (i + 2) * part].map((at) => round(at));
    const last = i === count - 1;
    sheet.add(picture(`${kind}-shimmer-${i}`, `opacity="0" class="${sheet.move(`0%,${from}%{opacity:0}${full}%{opacity:1}${last ? '100%{opacity:0}' : `${gone}%{opacity:1}${round(gone + 0.01)}%,100%{opacity:0}`}`, '7s linear infinite')}"`));
  }

  // The rays of other moments, too. They have to be gone where the next picture of the page begins.
  const fade = sheet.define('f', (id) => `<linearGradient id="${id}" x2="0" y2="1"><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`);
  const ray = shot(`${kind}-rays-0`);
  const mask = sheet.define('k', (id) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="${ray.y}" width="${right}" height="${round(end - ray.y)}"><rect y="${ray.y}" width="${right}" height="${round(end - ray.y)}" fill="url(#${fade})"/></mask>`);
  sheet.add(`<g mask="url(#${mask})">`);
  [[9, 0], [13, 5]].forEach(([seconds, delay], i) => sheet.add(picture(`${kind}-rays-${i}`, `opacity=".25" class="${sheet.move('0%,100%{opacity:0}50%{opacity:.75}', `${seconds}s ease-in-out -${delay}s infinite`)}"`)));
  sheet.add('</g>');

  // Darker water behind the words, above everything that moves in it.
  const [middle, row, rx, ry, strength] = at.shade;
  const shade = sheet.define('g', (id) => `<radialGradient id="${id}"><stop stop-color="#04183a"/><stop offset=".45" stop-color="#04183a" stop-opacity=".8"/><stop offset="1" stop-color="#04183a" stop-opacity="0"/></radialGradient>`);
  sheet.add(`<ellipse cx="${middle}" cy="${row}" rx="${rx}" ry="${ry}" fill="url(#${shade})" opacity="${strength}"/>`);

  const { sign } = at;
  const swing = sheet.move('from{transform:rotate(-1deg)}to{transform:rotate(1deg)}', '3.6s ease-in-out infinite alternate', `transform-origin:${sign.x}px ${brim}px`);
  const board = { x: sign.x - sign.width / 2, y: sign.y - sign.height / 2, width: sign.width, height: sign.height };
  sheet.add(`<g class="${swing}">`);
  for (const chain of sign.chains) {
    for (let y = brim - 8; y < board.y; y += 14) sheet.add(`<path fill="#2c3547" d="M${chain - 4} ${y}h8v10h-8zm3 3v4h2v-4z" fill-rule="evenodd"/><path fill="#59667e" d="M${chain - 4} ${y}h2v10h-2z"/><path fill="#1b2230" d="M${chain - 1} ${y + 8}h3v8h-3z"/>`);
  }
  sheet.add(picture(`${kind}-sign-board`));
  const lettering = width('mono', brand, sign.size);
  const start = sign.x - (sign.logo + sign.gap + lettering) / 2;
  sheet.add(image({ x: start, y: sign.y - sign.logo / 2, width: sign.logo, height: sign.logo }, inline(read('images/aquatic.svg'), 'svg+xml')));
  line(sheet, brand, { face: 'mono', x: start + sign.logo + sign.gap, y: sign.y + sign.size * 0.33, size: sign.size, fill: '#fff6e0', shadow: { by: sign.size / 12, colour: '#1c0d03' } });
  sheet.add('</g></g>');

  for (const [name, [x, y], seconds, delay] of [['low', at.palms.low, 5.4, 2], ['tall', at.palms.tall, 6.6, 0]]) {
    sheet.add(picture(`${kind}-palms-${name}`, `class="${sheet.move('from{transform:skewX(-1.1deg)}to{transform:skewX(1.1deg)}', `${seconds}s ease-in-out -${delay}s infinite alternate`, `transform-origin:${x}px ${y}px`)}"`));
  }

  if (layout.turtle.in === 'hero') turtle(sheet, kind, layout.turtle.seconds);

  at.title.rows.forEach((y, i) => headline(sheet, hero.title[i], { x: at.title.x, y, size: at.title.size, ...(i === 2 && { fill: FOAM }) }));
  lines(sheet, hero.text, { ...at.text, fill: '#f1f8fd' });
  return sheet;
}

/** The turtle with the open chest on its back, the light and the gold that come out of it, and bubbles around it. */
function turtle(sheet, kind, seconds) {
  const { mouth, reach, shine: [dry, wet], specks, behind, front } = TURTLES[kind];
  const { left, width: across } = sheet;
  const end = sheet.top + sheet.height;
  sheet.add(bubbles(sheet, behind, [reach, end - 12]), puppet(sheet, `${kind}-turtle`, TURTLE, seconds));
  // Light shows in the water, not against the bright sky, and it has to be gone where the picture above ends.
  const dip = sheet.define('f', (id) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${dry}" y2="${wet}"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`);
  const veil = sheet.define('k', (id) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="${left}" y="${dry}" width="${across}" height="${end - dry}"><rect x="${left}" y="${dry}" width="${across}" height="${end - dry}" fill="url(#${dip})"/></mask>`);
  sheet.add(
    `<g mask="url(#${veil})">`, picture(`${kind}-turtleShine-light`, `opacity=".85" class="${sheet.move('0%,100%{opacity:.6}45%{opacity:1}60%{opacity:.9}', '4.2s ease-in-out infinite')}"`), '</g>',
    gold(sheet, mouth, specks), bubbles(sheet, front, [reach, end - 12]),
  );
}

const TURTLES = {
  desktop: {
    mouth: [581, 366], reach: 440, shine: [300, 365],
    specks: [[-30, 120, 6, 3.4, 0.1], [14, 150, 5, 4.1, 0.45], [40, 110, 7, 3.7, 0.7], [-8, 170, 4, 4.6, 0.25], [62, 140, 5, 4.4, 0.9], [-52, 95, 5, 3.9, 0.6], [28, 190, 4, 5, 0.05], [-20, 145, 6, 4.3, 0.8]],
    behind: [[402, 9, 9, 0.2], [820, 12, 11, 0.7], [385, 7, 8, 0.75]],
    front: [[425, 14, 10, 0.5], [700, 10, 9, 0.35], [790, 8, 7.5, 0.1]],
  },
  mobile: {
    mouth: [146, 684], reach: 606, shine: [590, 650],
    specks: [[-20, 74, 5, 3.4, 0.1], [10, 82, 4, 4.1, 0.45], [26, 66, 5, 3.7, 0.7], [-6, 84, 4, 4.6, 0.25], [38, 76, 4, 4.4, 0.9], [-34, 60, 4, 3.9, 0.6]],
    behind: [[24, 8, 9, 0.2], [300, 10, 11, 0.7]],
    front: [[40, 11, 10, 0.5], [272, 8, 9, 0.35]],
  },
};

/** A button of the website. Now and then the light runs over it, as it does there under the mouse. */
async function button(sheet, file, { x, y, scale }) {
  const by = 4;
  const [w, h, count] = [sizeOf[file], 29, 9];
  const art = read(`images/button-${file}.png`);
  const frames = [[0, 0], ...Array.from({ length: count - 2 }, (_, i) => [i + 1, 1]), [0, 0]];
  const strip = await sharp({ create: { width: w * count, height: h, channels: 4, background: '#0000' } })
    .composite(await Promise.all(frames.map(async ([column, row], i) => ({ input: await sharp(art).extract({ left: column * w, top: row * h, width: w, height: h }).toBuffer(), left: i * w, top: 0 }))))
    .png().toBuffer();
  const large = await sharp(strip).resize(w * count * by, h * by, { kernel: 'nearest' }).png({ palette: true, effort: 10 }).toBuffer();
  const sheen = sheet.move(`0%,88%{transform:none;animation-timing-function:steps(${count - 1})}99%,100%{transform:translateX(-${w * (count - 1)}px)}`, '6s infinite');
  sheet.add(`<svg x="${x}" y="${y}" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${image({ x: 0, y: 0, width: w * count, height: h }, inline(large, 'png'), `class="${sheen}"`)}</svg>`);
}
const sizeOf = { docs: 102, discord: 116 };

export async function docsButton(water, { buttons: { top: from, height, scale, docs } }) {
  const sheet = await open(water, { top: from, height, ...docs });
  await button(sheet, 'docs', { ...docs, scale });
  return sheet;
}

export async function discordButton(water, { buttons: { top: from, height, scale, discord } }) {
  const sheet = await open(water, { top: from, height, ...discord });
  await button(sheet, 'discord', { ...discord, scale });
  return sheet;
}

/** Fish as the layout lists them: kind, place, seconds for one crossing, size; those with a negative size swim to the left. */
const shoal = (sheet, list, dip) => list.map(([skin, x, y, seconds, size]) =>
  swimmer(sheet, skin, { rest: [x, y], seconds, size: Math.abs(size), back: size < 0, dip: Math.sign(-size) * dip })).join('');

export async function reef(water, layout, kind) {
  const sheet = await open(water, layout.reef);
  sheet.add(shoal(sheet, layout.reef.fish, 0));
  if (layout.turtle.in === 'reef') turtle(sheet, kind, layout.turtle.seconds);
  return sheet;
}

export async function pluginsTitle(water, { plugins: at }) {
  const sheet = await open(water, at);
  sheet.add(shoal(sheet, at.fish, 5), bubbles(sheet, at.bubbles));
  heading(sheet, plugins, at);
  return sheet;
}

/** Icon on the left, name and text beside it, all in the middle of the pane. */
function words(sheet, { name, text }, box, { name: nameSize, size, leading, icon = 0 }, href) {
  const inset = icon ? 14 : 18;
  const x = box.x + inset + (icon ? icon + 12 : 0);
  const room = box.x + box.width - (icon ? 8 : 14) - x;
  const rows = balance(text, { size, room });
  const height = nameSize * 0.75 + 9 + rows.length * leading;
  const from = box.y + (box.height - height) / 2 + 2;
  if (href) sheet.add(image({ x: box.x + inset, y: box.y + (box.height - icon) / 2, width: icon, height: icon }, href));
  line(sheet, name, { face: 'mono', x, y: round(from + nameSize * 0.75), size: nameSize, fill: WHITE });
  rows.forEach((row, i) => line(sheet, row, { x, y: round(from + nameSize * 0.75 + 9 + (i + 0.75) * leading), size, fill: SOFT }));
}

export async function plugin(water, { plugins: at }, index) {
  const tile = at.tiles[index];
  const sheet = await open(water, tile);
  sheet.add(pane(tile.pane));
  words(sheet, plugins.list[index], tile.pane, at, await pixels(`plugin-${plugins.list[index].id}`, 6));
  return sheet;
}

export async function framework(water, { waves: at }) {
  const sheet = await open(water, at);
  const { pane: box, icon, inset, name, title, size, leading, stacked } = at;
  sheet.add(pane(box, { line: '#5f9fd0', opacity: 0.84 }));
  const x = box.x + inset + icon + (stacked ? 12 : 22);
  const art = await pixels('plugin-waves', 2);
  if (stacked) {
    // The text goes under the icon, over the full width of the pane.
    const [left, up] = [box.x + inset, box.y + inset];
    sheet.add(image({ x: left, y: up, width: icon, height: icon }, art));
    line(sheet, waves.name, { face: 'mono', x, y: up + 21, size: name, fill: WHITE });
    balance(waves.title, { face: 'strong', size: title, room: box.x + box.width - 8 - x }).forEach((row, i) => line(sheet, row, { face: 'strong', x, y: up + 42 + i * 20, size: title, fill: FOAM }));
    lines(sheet, waves.text, { x: left, y: up + icon + 26, size, leading, room: box.width - 2 * inset + 4, fill: SOFT });
    return sheet;
  }
  sheet.add(image({ x: box.x + inset, y: box.y + (box.height - icon) / 2, width: icon, height: icon }, art));
  const rows = balance(waves.text, { size, room: box.x + box.width - inset - x });
  const y = round(box.y + (box.height - name * 0.78 - 10 - rows.length * leading) / 2 + name * 0.78);
  line(sheet, waves.name, { face: 'mono', x, y, size: name, fill: WHITE });
  line(sheet, waves.title, { face: 'strong', x: x + width('mono', waves.name, name) + 14, y: y - 1, size: title, fill: FOAM });
  rows.forEach((row, i) => line(sheet, row, { x, y: round(y + 10 + (i + 0.75) * leading), size, fill: SOFT }));
  return sheet;
}

export async function whale(water, layout, kind) {
  const sheet = await open(water, layout.whale);
  const { top: from, height, width: across } = sheet;
  const fish = [[0.1, 0.2, 0.95], [0.16, 0.13, 0.8], [0.2, 0.24, 0.9], [0.26, 0.17, 0.75], [0.13, 0.31, 0.85]];
  sheet.add(
    fish.map(([x, y, size], i) => swimmer(sheet, 'cod', { rest: [across * x, from + height * y], seconds: 34 + i * 0.7, size, back: true, dip: 10 })).join(''),
    bubbles(sheet, [[across * 0.12, 9, 12, 0.4], [across * 0.7, 12, 13, 0.8], [across * 0.93, 8, 10, 0.3]]),
    puppet(sheet, `${kind}-whale`, WHALE, layout.whale.seconds),
    swimmer(sheet, 'salmon', { rest: [across * 0.62, from + height * 0.9], seconds: 25, size: 1, dip: 8 }),
    swimmer(sheet, 'salmon', { rest: [across * 0.55, from + height * 0.84], seconds: 26, size: 0.85, dip: 8 }),
    bubbles(sheet, [[across * 0.4, 14, 11, 0.6], [across * 0.85, 10, 9, 0.15], [across * 0.06, 13, 10, 0.75]]),
  );
  return sheet;
}

export async function collaborations(water, { people: at }) {
  const sheet = await open(water, at);
  heading(sheet, people, at);
  const { creators, servers } = at;
  for (const [i, { id, name }] of people.creators.entries()) {
    const y = creators.y + i * creators.step;
    const box = { x: creators.x, y, width: creators.picture, height: creators.picture };
    sheet.add(image(box, await photo(id, 96)), frame(box));
    line(sheet, name, { face: 'strong', x: creators.x + creators.picture + 14, y: y + creators.picture / 2 + creators.size * 0.36, size: creators.size, fill: WHITE });
  }
  for (const [i, { id, name }] of people.servers.entries()) {
    const box = { x: servers.x + (i % 2) * (servers.width + servers.gap), y: servers.y + Math.floor(i / 2) * (servers.height + servers.gap), width: servers.width, height: servers.height };
    const { inset, size, leading } = servers;
    const logo = { x: box.x + inset, y: box.y + inset, width: servers.picture, height: servers.picture };
    sheet.add(pane(box), image(logo, await photo(id, 144)), frame(logo));
    const rows = wrap(name, { face: 'strong', size, room: box.width - 2 * inset });
    rows.forEach((row, j) => line(sheet, row, { face: 'strong', x: logo.x, y: box.y + box.height - inset - 4 - (rows.length - 1 - j) * leading, size, fill: WHITE }));
  }
  return sheet;
}
const frame = ({ x, y, width: across, height }) => `<path fill="#03090f" fill-opacity=".5" fill-rule="evenodd" d="M${x} ${y}h${across}v${height}h${-across}zM${x + 2} ${y + 2}v${height - 4}h${across - 4}v${4 - height}z"/>`;

/** A squid that pushes itself up and sinks again; both have the same rhythm. */
function squid(sheet, kind, { at: [x, y], size, seconds, back }) {
  const drift = sheet.move(`0%,100%{transform:translate(${x}px,${y + 9}px)}14%{transform:translate(${x + 1}px,${y + 4}px)}45%{transform:translate(${x + 4}px,${y - 11}px)}`, `${seconds}s ease-in-out infinite`);
  const halo = sheet.halo ??= sheet.define('h', (id) => `<radialGradient id="${id}"><stop stop-color="#4ff5e3" stop-opacity=".34"/><stop offset="1" stop-color="#4ff5e3" stop-opacity="0"/></radialGradient>`);
  return `<g class="${drift}" transform="translate(${x} ${y})"><ellipse rx="${100 * size}" ry="${110 * size}" fill="url(#${halo})"/><g${back ? ' transform="scale(-1 1)"' : ''}>${flipbook(sheet, `${kind}-squid-swim`, seconds, size)}</g></g>`;
}

export async function sourceTitle(water, { source: at }, kind) {
  const sheet = await open(water, at);
  sheet.add(squid(sheet, kind, at.squid), bubbles(sheet, at.bubbles));
  heading(sheet, source, at);
  return sheet;
}

export async function repository(water, { source: at }, index) {
  const tile = at.tiles[index];
  const sheet = await open(water, tile);
  sheet.add(pane(tile.pane));
  words(sheet, source.list[index], tile.pane, at);
  return sheet;
}

export async function bottom(water, { community: at, ground, width: across }, kind) {
  // The ground is broken off block by block.
  const { from, block, floor, depth } = ground;
  let edge = `M${across + 9} ${at.top - 9}H-9V${floor + depth[0] * block}`;
  depth.forEach((blocks, i) => { edge += `V${floor + blocks * block}H${i === depth.length - 1 ? across + 9 : from + (i + 1) * block}`; });
  const sheet = new Sheet({ top: at.top, width: across, height: at.height });
  const clip = sheet.define('c', (id) => `<clipPath id="${id}"><path d="${edge}z"/></clipPath>`);
  sheet.add(`<g clip-path="url(#${clip})">`, await water.cut({ left: 0, top: at.top, width: across, height: at.height }), '</g>');
  const { button: { x, y, scale }, chest } = at;
  const [w, h] = [116 * scale, 29 * scale];
  const glow = sheet.define('h', (id) => `<radialGradient id="${id}"><stop stop-color="#38e6f5" stop-opacity=".55"/><stop offset=".55" stop-color="#2aa9e0" stop-opacity=".2"/><stop offset="1" stop-color="#2aa9e0" stop-opacity="0"/></radialGradient>`);
  sheet.add(`<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w * 0.8}" ry="${h * 1.7}" fill="url(#${glow})" opacity=".8" class="${sheet.move('0%,100%{opacity:.45}50%{opacity:1}', '3.2s ease-in-out infinite')}"/>`);
  const { squids, behind, front, sparks } = DEPTHS[kind];
  sheet.add(squids.map((one) => squid(sheet, kind, one)).join(''), bubbles(sheet, behind, [at.top + 20, floor - 30]));
  await button(sheet, 'discord', { x, y, scale });
  sheet.add(
    picture(`${kind}-hoardShine-light`, `opacity=".85" class="${sheet.move('0%,100%{opacity:.6}40%{opacity:1}65%{opacity:.8}', '3.7s ease-in-out infinite')}"`),
    gold(sheet, chest, sparks),
    puppet(sheet, `${kind}-crab`, CRAB, 5),
    bubbles(sheet, front, [at.top + 20, floor - 10]),
  );
  return sheet;
}

const DEPTHS = {
  desktop: {
    squids: [{ at: [130, 2540], size: 1, seconds: 4 }, { at: [672, 2640], size: 0.85, seconds: 5, back: true }],
    behind: [[290, 14, 16, 0.75], [330, 9, 13, 0.5], [520, 12, 15, 0.2], [700, 8, 12, 0.8]],
    front: [[90, 12, 14, 0.35], [760, 11, 13, 0.1]],
    sparks: [[-30, 90, 6, 3.4, 0.1], [14, 120, 5, 4.1, 0.45], [34, 80, 6, 3.7, 0.7], [-8, 140, 4, 4.6, 0.25], [22, 150, 4, 5, 0.9]],
  },
  mobile: {
    squids: [{ at: [66, 2966], size: 0.8, seconds: 4 }, { at: [150, 3186], size: 0.62, seconds: 5, back: true }],
    behind: [[140, 12, 16, 0.75], [60, 9, 13, 0.5], [200, 11, 15, 0.2], [270, 8, 12, 0.8]],
    front: [[30, 11, 14, 0.35], [292, 9, 13, 0.1]],
    sparks: [[-22, 80, 5, 3.4, 0.1], [12, 100, 5, 4.1, 0.45], [28, 74, 5, 3.7, 0.7], [-6, 116, 4, 4.6, 0.25], [18, 124, 4, 5, 0.9]],
  },
};
