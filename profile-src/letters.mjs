// Lettering as outlines: a picture on GitHub cannot load a font.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fontkitten } from './modules.mjs';

const bytes = (file) => readFileSync(join(import.meta.dirname, 'fonts', file));

/** The library cannot set the weight of a compressed font: it leaves the outlines as they are. They are moved here, with the font's own table. */
function weight(wght) {
  const plain = fontkitten.create(bytes('inter-latin-wght.woff2'));
  plain._transformGlyfTable();
  const { constructor: Font, stream: { constructor: Stream }, variationAxes } = plain;
  const font = new Font(new Stream(bytes('inter-latin-wght.woff2')), Object.entries(variationAxes).map(([tag, axis]) => (tag === 'wght' ? wght : axis.default)));
  font._transformedGlyphs = plain._transformedGlyphs;
  font._transformedGlyphs.forEach((glyph, id) => {
    // Four points that stand for the box of the letter belong to every outline.
    if (glyph.points?.length) font._variationProcessor.transformPoints(id, [...glyph.points, ...Array.from({ length: 4 }, () => Object.assign(glyph.points[0].copy(), { endContour: true }))]);
  });
  return font;
}
const FACES = { mono: fontkitten.create(bytes('monocraft-400.woff2')), text: weight(450), strong: weight(650) };

function run(face, text) {
  const font = FACES[face];
  let across = 0;
  const letters = [...text].map((letter) => {
    const glyph = font.glyphForCodePoint(letter.codePointAt(0));
    if (!glyph.id) throw new Error(`${face} has no "${letter}".`);
    const at = across;
    across += glyph.advanceWidth;
    return { glyph, at };
  });
  return { font, letters, across };
}

export const width = (face, text, size) => (run(face, text).across / FACES[face].unitsPerEm) * size;

/** One line of text; `x` is its left edge, or its middle or right edge with `anchor`. */
export function line(sheet, text, { face = 'text', x, y, size, fill = '#e8f1f8', shadow, anchor = 0 }) {
  const { font, letters, across } = run(face, text);
  const scale = size / font.unitsPerEm;
  const glyphs = letters.filter(({ glyph }) => glyph.path.commands.length).map(({ glyph, at }) => {
    const key = `${face}${glyph.id}`;
    if (!sheet.glyphs.has(key)) {
      const outline = glyph.path.toSVG().replace(/\d+\.\d+/g, (number) => String(Math.round(Number(number))));
      sheet.glyphs.set(key, sheet.define('g', (id) => `<path id="${id}" d="${outline}"/>`));
    }
    return `<use href="#${sheet.glyphs.get(key)}"${at ? ` x="${Math.round(at)}"` : ''}/>`;
  }).join('');
  const put = (left, top, colour) => `<g fill="${colour}" transform="matrix(${+scale.toFixed(5)} 0 0 ${-(+scale.toFixed(5))} ${+(left - across * scale * anchor).toFixed(2)} ${+top.toFixed(2)})">${glyphs}</g>`;
  if (shadow) {
    const { by, colour } = shadow;
    sheet.add(put(x + by, y + by, colour));
  }
  sheet.add(put(x, y, fill));
}

/** Text broken into lines no wider than `room`; returns how many there were. */
export function lines(sheet, text, { room, leading, y, ...rest }) {
  const rows = wrap(text, { room, ...rest });
  rows.forEach((row, i) => line(sheet, row, { ...rest, y: y + i * leading }));
  return rows.length;
}

/** The same number of lines as `wrap`, but all about as long, so that no word is left alone in the last one. */
export function balance(text, { room, ...rest }) {
  const rows = wrap(text, { room, ...rest });
  for (let less = room - 4; ; less -= 4) {
    const next = wrap(text, { room: less, ...rest });
    if (next.length > rows.length || next.some((row) => width(rest.face ?? 'text', row, rest.size) > less)) return wrap(text, { room: less + 4, ...rest });
  }
}

export function wrap(text, { face = 'text', size, room }) {
  const rows = [];
  for (const word of text.split(' ')) {
    const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
    if (rows.length && width(face, longer, size) <= room) rows[rows.length - 1] = longer;
    else rows.push(word);
  }
  return rows;
}
