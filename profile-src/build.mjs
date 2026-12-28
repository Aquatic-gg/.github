// Writes profile/README.md and the pictures in profile/assets. How the page is made is described in README.md beside this file.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brand, hero, links, people, plugins, source, waves } from './content.mjs';
import { layouts } from './layout.mjs';
import * as scenes from './scenes.mjs';
import { fill } from './water.mjs';

const profile = join(import.meta.dirname, '../profile');
const assets = join(profile, 'assets');

const list = (names) => names.map(({ name }) => name).join(', ');
const pictures = [
  { file: 'sky', alt: `${brand}. ${hero.title.join(' ')} ${hero.text}`, draw: scenes.top },
  { file: 'docs', alt: 'Read the docs', link: links.docs, draw: scenes.docsButton },
  { file: 'discord', alt: 'Join the Discord', link: links.discord, draw: scenes.discordButton },
  { file: 'reef', alt: 'A turtle with a treasure chest on its back and small fish at the coral reef.', draw: scenes.reef },
  { file: 'plugins', alt: `${plugins.title}. ${plugins.text}`, draw: scenes.pluginsTitle },
  ...plugins.list.map(({ id, name, text, link }, index) => ({ file: `plugin-${id}`, alt: `${name}: ${text}`, link, draw: scenes.plugin, index })),
  { file: 'waves', alt: `${waves.name}: ${waves.title}. ${waves.text}`, link: waves.link, draw: scenes.framework },
  { file: 'whale', alt: 'A whale swims through the open sea.', draw: scenes.whale },
  { file: 'people', alt: `${people.title}. ${people.text} Servers: ${list(people.servers)}. Creators: ${list(people.creators)}.`, draw: scenes.collaborations },
  { file: 'source', alt: `${source.title}. ${source.text}`, draw: scenes.sourceTitle },
  ...source.list.map(({ name, text, link }, index) => ({ file: `repository-${name.toLowerCase()}`, alt: `${name}: ${text}`, link, draw: scenes.repository, index })),
  { file: 'community', alt: 'Join the Discord', link: links.discord, draw: scenes.bottom },
];

mkdirSync(assets, { recursive: true });
for (const old of readdirSync(assets)) rmSync(join(assets, old));

/** Beside GitHub's sidebar the page has only 430 px in a window of 768 px, so far more than phones need the narrow pictures. */
const NARROW = 900;

const share = {};
for (const layout of layouts) {
  const water = await fill(layout);
  let total = 0;
  for (const { file, draw, index } of pictures) {
    const sheet = await draw(water, layout, index ?? layout.name);
    const markup = String(sheet);
    // The rows have to add up to the full width, but not to a hair more.
    share[`${file}${layout.suffix}`] = `${Math.floor((sheet.width / layout.width) * 1e4) / 100}%`;
    writeFileSync(join(assets, `${file}${layout.suffix}.svg`), markup);
    total += markup.length;
    console.log(`${file}${layout.suffix}.svg`.padEnd(30), `${sheet.width}x${sheet.height}`.padEnd(10), `${Math.round(markup.length / 1000)} kB`);
  }
  console.log(`${layout.name}: ${Math.round(total / 1000)} kB\n`);
}

const markup = pictures.map(({ file, alt, link }) => {
  const small = share[`${file}-m`] ? `<source media="(max-width: ${NARROW}px)" srcset="assets/${file}-m.svg" width="${share[`${file}-m`]}">` : '';
  const picture = `<picture>${small}<img alt="${alt}" src="assets/${file}.svg" width="${share[file]}" align="top"></picture>`;
  return link ? `<a href="${link}">${picture}</a>` : picture;
}).join('');
writeFileSync(join(profile, 'README.md'), `<!-- Built by profile-src/build.mjs; edit the files there, not this one. -->\n\n<p>${markup}</p>\n`);
