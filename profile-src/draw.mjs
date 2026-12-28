// What the pictures of the page are drawn with. GitHub shows them through <img>: everything has to be inside the file. Styles and their
// animations run there, scripts and files from elsewhere do not.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keyframes } from './motion.mjs';

const here = import.meta.dirname;
const book = JSON.parse(readFileSync(join(here, 'pictures/pictures.json'), 'utf8'));

export const round = (value, digits = 2) => Number(value.toFixed(digits));
export const read = (path) => readFileSync(join(here, path));
export const inline = (bytes, type) => `data:image/${type};base64,${bytes.toString('base64')}`;

/** A rendered picture and where on the page it was taken. */
export function shot(name) {
  if (!book[name]) throw new Error(`There is no picture ${name}.`);
  return { ...book[name], href: () => inline(read(`pictures/${name}.webp`), 'webp') };
}

/** One file. It is a window into the page: whatever is drawn in it uses the coordinates of the whole page. */
export class Sheet {
  constructor({ left = 0, top, width, height }) {
    Object.assign(this, { left, top, width, height, body: [], rules: [], moves: [], defs: [], glyphs: new Map(), count: 0 });
  }

  id(prefix) {
    return `${prefix}${(this.count++).toString(36)}`;
  }

  add(...parts) {
    this.body.push(...parts);
    return this;
  }

  /** Something used more than once, or by its name. */
  define(prefix, markup) {
    const id = this.id(prefix);
    this.defs.push(markup(id));
    return id;
  }

  /** A movement. It is only there for people who did not ask for less of it, so everything has to look right without. */
  move(steps, timing, more = '') {
    const id = this.id('m');
    this.moves.push(`@keyframes ${id}{${steps}}.${id}{animation:${id} ${timing};${more}}`);
    return id;
  }

  toString() {
    const { left, top, width, height, body, rules, moves, defs } = this;
    const style = rules.join('') + (moves.length ? `@media (prefers-reduced-motion:no-preference){${moves.join('')}}` : '');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}" preserveAspectRatio="none">${style && `<style>${style}</style>`}${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>\n`;
  }
}

export const image = ({ x, y, width, height }, href, more = '') =>
  `<image x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" preserveAspectRatio="none"${more && ` ${more}`} href="${href}"/>`;

export function picture(name, more) {
  const taken = shot(name);
  return image(taken, taken.href(), more);
}

/** An animal cut into parts. Every part has one picture and follows its own round of affine maps, so the animal moves smoothly for very little weight. */
export function puppet(sheet, name, parts, seconds) {
  return parts.map((part) => {
    const taken = shot(`${name}-${part}`);
    const { x, y, width, height, motion } = taken;
    const middle = [x + width / 2, y + height / 2];
    const move = sheet.move(keyframes(motion, taken, middle), `${seconds}s linear infinite`);
    return `<g transform="translate(${middle.map((value) => round(value)).join(' ')})">${image({ x: -width / 2, y: -height / 2, width, height }, taken.href(), `class="${move}"`)}</g>`;
  }).join('');
}

/** Frames side by side in one picture, shown one after another around the point 0,0. */
export function flipbook(sheet, name, seconds, scale = 1) {
  const taken = shot(name);
  const { frames } = taken;
  const [width, height] = [taken.width * scale, taken.height * scale];
  sheet.books ??= new Map();
  if (!sheet.books.has(name)) {
    sheet.books.set(name, {
      strip: sheet.define('s', (id) => image({ x: 0, y: 0, width: taken.width * frames, height: taken.height }, taken.href(), `id="${id}"`)),
      play: sheet.move(`to{transform:translateX(-${round(taken.width * frames)}px)}`, `${seconds}s steps(${frames}) infinite`),
    });
  }
  const { strip, play } = sheet.books.get(name);
  return `<svg x="${round(-width / 2)}" y="${round(-height / 2)}" width="${round(width)}" height="${round(height)}" viewBox="0 0 ${round(taken.width)} ${round(taken.height)}"><use href="#${strip}" class="${play}"/></svg>`;
}

/** A fish that crosses the whole window again and again. `rest` is where it stands when nothing moves, and where it starts otherwise. */
export function swimmer(sheet, skin, { rest: [x, y], seconds, size = 1, back = false, dip = 0 }) {
  const { left, width } = sheet;
  const margin = 60 * size;
  const [from, to] = back ? [left + width + margin, left - margin] : [left - margin, left + width + margin];
  const done = (x - from) / (to - from);
  const swim = sheet.move(`from{transform:translate(${round(from)}px,${round(y + dip)}px)}to{transform:translate(${round(to)}px,${round(y - dip)}px)}`, `${seconds}s linear -${round(done * seconds)}s infinite`);
  return `<g class="${swim}" transform="translate(${x} ${y})"><g${back ? ' transform="scale(-1 1)"' : ''}>${flipbook(sheet, `fish-${skin}`, 0.9, size)}</g></g>`;
}

/** Bubbles rise from the bottom of the window to its top and are gone before they reach the edge. */
export function bubbles(sheet, list, reach = [sheet.top + 20, sheet.top + sheet.height - 20]) {
  const [top, bottom] = reach;
  return list.map(([x, size, seconds, phase]) => {
    const unit = size / 7;
    const ring = sheet[`bubble${size}`] ??= sheet.define('b', (id) => `<path id="${id}" transform="scale(${round(unit, 3)})" d="M2 0h3v1h-3zM1 1h1v1h-1zM5 1h1v1h-1zM0 2h1v3h-1zM6 2h1v3h-1zM1 5h1v1h-1zM5 5h1v1h-1zM2 6h3v1h-3zM2 2h1v1h-1z"/>`);
    const span = bottom - top;
    const steps = [0, 0.12, 0.35, 0.6, 0.85, 1].map((part, i) =>
      `${part * 100}%{transform:translate(${round(x + [0, 3, -4, 4, -3, 0][i] * unit)}px,${round(bottom - span * part)}px);opacity:${[0, 1, 1, 1, 0.8, 0][i]}}`);
    const rise = sheet.move(steps.join(''), `${seconds}s linear -${round(seconds * phase)}s infinite`);
    return `<use href="#${ring}" class="${rise}" transform="translate(${x} ${round(bottom - span * phase)})" fill="#cdf4ff" fill-opacity=".72"/>`;
  }).join('');
}

/** Specks of gold that fly up out of a chest. */
export function gold(sheet, [x, y], list) {
  return list.map(([aside, up, size, seconds, phase]) => {
    const fly = sheet.move(`0%{transform:translate(${x}px,${y}px);opacity:0}15%{opacity:1}70%{opacity:1}100%{transform:translate(${x + aside}px,${y - up}px);opacity:0}`, `${seconds}s cubic-bezier(.2,.6,.6,1) -${round(seconds * phase)}s infinite`);
    return `<rect class="${fly}" width="${size}" height="${size}" transform="translate(${round(x + aside * phase)} ${round(y - up * phase)})" fill="${phase > 0.5 ? '#ffe27a' : '#fff3c4'}"/>`;
  }).join('');
}

/** A dark pane with a thin pixel frame, as the tiles on the website have. */
export function pane({ x, y, width, height }, { fill = '#06121f', opacity = 0.8, line = '#47769f' } = {}) {
  const [right, bottom] = [x + width, y + height];
  return `<path fill="${fill}" fill-opacity="${opacity}" d="M${x + 2} ${y + 2}H${right - 2}V${bottom - 2}H${x + 2}z"/>`
    + `<path fill="${line}" d="M${x + 2} ${y}H${right - 2}v2H${x + 2}zM${x + 2} ${bottom - 2}H${right - 2}v2H${x + 2}zM${x} ${y + 2}h2V${bottom - 2}h-2zM${right - 2} ${y + 2}h2V${bottom - 2}h-2z"/>`;
}
