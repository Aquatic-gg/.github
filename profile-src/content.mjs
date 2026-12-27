// Everything the page says and links to.

const docs = 'https://docs.aquatic.gg';

export const links = {
  docs,
  discord: 'https://discord.aquatic.gg',
  // https://aquatic.gg does not show our website yet. Put the address here when it does and the picture with the logo links to it.
  website: null,
};

export const brand = 'Aquatic';

export const hero = {
  title: ['Minecraft', 'plugins from', 'scratch.'],
  text: 'Plugins for Spigot and Paper, all built on Waves, our own framework.',
};

export const plugins = {
  title: 'Plugins',
  text: 'Each one has its pages in the docs.',
  list: [
    { id: 'crates', name: 'Crates', text: 'Virtual and physical keys, cinematic openings' },
    { id: 'currencies', name: 'Currencies', text: 'Virtual and physical money' },
    { id: 'holograms', name: 'Holograms', text: 'Packet holograms with animations' },
    { id: 'menus', name: 'Menus', text: 'Packet menus players build themselves' },
    { id: 'npcs', name: 'NPCs', text: 'Packet NPCs with click actions' },
  ].map((plugin) => ({ ...plugin, link: `${docs}/plugins/${plugin.id}/` })),
};

export const waves = {
  name: 'Waves',
  title: 'The framework under every plugin',
  text: 'Shared logic for menus, holograms, currencies, commands, packets, storage and more. A server installs one Waves jar and every plugin builds on it. Written in Kotlin.',
  link: `${docs}/waves/`,
};

export const people = {
  title: 'Worked with',
  text: 'Servers and creators we built for.',
  servers: [
    { id: 'logo-cobblemonislands', name: 'Cobblemon Islands' },
    { id: 'logo-hoplite', name: 'Hoplite' },
    { id: 'logo-minebox', name: 'Minebox' },
    { id: 'logo-mineclub', name: 'Mineclub' },
  ],
  creators: [
    { id: 'creator-speedsilver', name: 'SpeedSilver' },
    { id: 'creator-mrbeast', name: 'MrBeast Gaming' },
    { id: 'creator-diamondxr', name: 'Diamondxr' },
  ],
};

export const source = {
  title: 'Open source',
  text: 'Public repositories on GitHub.',
  list: [
    { name: 'TestImpact', text: 'Gradle plugin that runs only the tests a change can reach' },
    { name: 'Bot', text: 'The community Discord bot, written in Kotlin' },
    { name: 'docs', text: 'The documentation site, built with Astro Starlight' },
  ].map((repository) => ({ ...repository, link: `https://github.com/Aquatic-gg/${repository.name}` })),
};
