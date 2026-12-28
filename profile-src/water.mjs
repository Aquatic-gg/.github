// The water behind the page: a few renders laid over each other to one tall picture, which is then cut up for the files.
import { image, inline, read, shot } from './draw.mjs';
import { sharp } from './modules.mjs';

/** What a cut has more than its file shows on every side, so that no edge of it is ever seen. */
const BLEED = 2;

/** On a zoomed page a row can begin in the middle of a pixel. Browsers let the ground shine through there, less with every layer, so the edges get a few more. */
const LAYERS = 5;

export async function fill(layout) {
  const { name, width, bottom, blend, shades } = layout;
  const plate = (part) => ({ ...shot(`${name}-${part}-plate`), file: `pictures/${name}-${part}-plate.webp` });
  const shore = plate('shore');
  const { width: across } = await sharp(read(shore.file)).metadata();
  const ratio = across / width;
  const size = { width: across, height: Math.round(bottom * ratio) };

  /** A render that comes in from above between two rows. */
  const over = async ({ y, height, file }, [from, to]) => ({
    input: await sharp(read(file)).resize(across, Math.round(height * ratio)).ensureAlpha().composite([{
      blend: 'dest-in',
      input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${across}" height="${Math.round(height * ratio)}"><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${(from - y) * ratio}" y2="${(to - y) * ratio}"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`),
    }]).png().toBuffer(),
    left: 0, top: Math.round(y * ratio),
  });
  const dark = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${width} ${bottom}"><radialGradient id="g"><stop stop-color="#04183a"/><stop offset=".45" stop-color="#04183a" stop-opacity=".8"/><stop offset="1" stop-color="#04183a" stop-opacity="0"/></radialGradient>${shades.map(([x, y, rx, ry, strength]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#g)" opacity="${strength}"/>`).join('')}</svg>`;

  const raw = { width: size.width, height: size.height, channels: 3 };
  const water = await sharp({ create: { ...size, channels: 3, background: '#0a2148' } })
    .composite([{ input: read(shore.file), left: 0, top: 0 }, ...await Promise.all(Object.entries(blend).map(([part, rows]) => over(plate(part), rows))), { input: Buffer.from(dark), left: 0, top: 0 }])
    .removeAlpha().raw().toBuffer();

  return {
    width,
    /** The part of the water one file shows. */
    async cut({ left, top, width: wide, height }) {
      const box = {
        left: Math.max(0, (left - BLEED) * ratio), top: Math.max(0, (top - BLEED) * ratio),
        right: Math.min(size.width, (left + wide + BLEED) * ratio), bottom: Math.min(size.height, (top + height + BLEED) * ratio),
      };
      if (Object.values(box).some((edge) => !Number.isInteger(edge))) throw new Error(`A file must not begin or end between two pixels: ${JSON.stringify(box)}`);
      const [w, h] = [box.right - box.left, box.bottom - box.top];
      const bytes = await sharp(water, { raw }).extract({ left: box.left, top: box.top, width: w, height: h }).webp({ quality: 78, effort: 6, smartSubsample: true }).toBuffer();
      // At the edges of the page there is nothing more to take: the picture is stretched a little beyond them instead.
      const place = { x: left ? box.left / ratio : -BLEED, y: box.top / ratio };
      place.width = (left + wide === width ? width + BLEED : box.right / ratio) - place.x;
      place.height = box.bottom / ratio - place.y;
      const edge = async (id, inside, area, spot) => {
        if (!inside) return '';
        const line = await sharp(water, { raw }).extract(area).resize(Math.ceil(area.width / 8), Math.ceil(area.height / 8), { fit: 'fill' }).webp({ quality: 70 }).toBuffer();
        return image({ ...place, ...spot }, inline(line, 'webp'), `id="${id}"`) + `<use href="#${id}"/>`.repeat(LAYERS - 1);
      };
      const [thin, all] = [BLEED * 2, { left: box.left, top: box.top, width: w, height: h }];
      const edges = await Promise.all([
        edge('top', box.top > 0, { ...all, height: thin * ratio }, { height: thin }),
        edge('bottom', box.bottom < size.height, { ...all, top: box.bottom - thin * ratio, height: thin * ratio }, { y: place.y + place.height - thin, height: thin }),
        edge('left', left > 0, { ...all, width: thin * ratio }, { width: thin }),
        edge('right', left + wide < width, { ...all, left: box.right - thin * ratio, width: thin * ratio }, { x: place.x + place.width - thin, width: thin }),
      ]);
      return edges.join('') + image(place, inline(bytes, 'webp'));
    },
  };
}
