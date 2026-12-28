# The page of the organisation

`profile/README.md` is one long picture, a dive from the sky to the seabed, cut into rows of pictures that touch each other. The parts that
are links are pictures of their own. `profile/README.md` and everything in `profile/assets` are written by the build, so change the files
here and build again.

## Build

Node 22 or newer:

```sh
cd profile-src
npm install
npm run build
```

`MODULES=<folder>` in front of `node build.mjs` takes the packages from another project instead of `npm install`.

| File | What it holds |
| --- | --- |
| `content.mjs` | Every text and link |
| `layout.mjs` | Sizes and places, for the wide and for the narrow page |
| `scenes.mjs` | What each picture shows |
| `water.mjs` | Cuts the long picture into rows without gaps between them |
| `draw.mjs`, `motion.mjs`, `letters.mjs` | Pictures, their movement, and text as outlines |
| `pictures/` | Renders of the voxel sea on the homepage of our website |

A picture in a README may not load scripts, fonts or other files, so each SVG carries everything inside. The movement is CSS and stops for
visitors who ask for less motion.

The narrow page starts at a window of 900 px and not at a phone: next to the sidebar of GitHub a tablet leaves only about 430 px for the page.

## Take the renders again

Only needed when the sea itself should look different. It needs Chrome and a local checkout of the website with its packages installed:

```sh
node render/render.mjs --site <website>/frontend --only desktop-whale,mobile-whale
```

`render/shots.ts` lists the shots, `render/scene.ts` sets the sea up for them. Each layout has its own shot name.
Run `npm run build` again after rendering to embed the new pictures in the SVGs.

## Readmint

The page was drawn by Readmint before. Nothing here uses `readmint/` any more, but `.github/workflows/readmint.yml` still writes its pictures
into `profile/assets` when somebody runs it or changes that folder.
