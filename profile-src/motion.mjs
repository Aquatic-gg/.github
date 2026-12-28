// Turns a round of affine maps, as the renders give them, into keyframes that every browser plays the same way.
//
// Between two matrix() keyframes a browser blends turns and scales of its own choice. That throws a flipper across the window in the moment it
// turns its other side to us. So a map is written as translate, rotate, scale, rotate: those blend number by number, also through a scale of 0.

/** How far, in px of the page, a corner of the picture may be from where the render had it. */
const TOLERANCE = 0.4;
/** The shortest and the longest way between two keyframes, in maps. */
const [SHORTEST, LONGEST] = [1 / 32, 8];

/** What is left to see of a flat part, in px of the page, in the moment it is turned with its edge to us. */
const EDGE = 14;

const blend = (from, to, part) => from.map((value, i) => value + (to[i] - value) * part);

/** Length and angle of a vector, as close as possible to the angle before: it may also point backwards with a length below 0. */
function polar(x, y, before) {
  const length = Math.hypot(x, y);
  if (length < 1e-6) return [0, before ?? 0];
  const angle = Math.atan2(y, x);
  if (before === undefined) return [length, angle];
  const half = Math.round((before - angle) / Math.PI);
  return [half % 2 ? -length : length, angle + half * Math.PI];
}

/** A map around the middle of the picture as [x, y, evenly, angle, unevenly, angle]: the sum of a turned and a mirrored picture. */
function pose([a, b, c, d, x, y], before = []) {
  return [x, y, ...polar((a + d) / 2, (b - c) / 2, before[3]), ...polar((a - d) / 2, (b + c) / 2, before[5])];
}

function corners([x, y, even, turn, uneven, lean], [w, h]) {
  const [a, d] = [even * Math.cos(turn) + uneven * Math.cos(lean), even * Math.cos(turn) - uneven * Math.cos(lean)];
  const [b, c] = [even * Math.sin(turn) + uneven * Math.sin(lean), uneven * Math.sin(lean) - even * Math.sin(turn)];
  return [[w, h], [w, -h], [-w, h], [-w, -h]].map(([px, py]) => [a * px + c * py + x, b * px + d * py + y]);
}

/** Keeps the edge of a part that turns over: a picture has no thickness, so it would shrink to nothing. A row is [when, x, y, angle, wide, high, angle]. */
function keepEdge(rows, axis, size) {
  if (rows.every((row) => row[axis] > 0) || rows.every((row) => row[axis] < 0)) return rows;
  const kept = [];
  const add = (row, side) => {
    const [along, across] = axis === 4 ? [Math.cos(row[6]), Math.sin(row[6])] : [Math.sin(row[6]), Math.cos(row[6])];
    const least = EDGE / (2 * (size[0] * Math.abs(along) + size[1] * Math.abs(across)));
    kept.push(row.with(axis, side * Math.max(least, Math.abs(row[axis]))));
    return least;
  };
  rows.forEach((row, i) => {
    const least = add(row, Math.sign(row[axis]) || 1);
    const next = rows[i + 1];
    if (!next) return;
    const cut = (value) => (value - row[axis]) / (next[axis] - row[axis]);
    const cuts = [cut(least), cut(-least), cut(0)].filter((part) => part > 0.001 && part < 0.999).sort((one, other) => one - other);
    for (const part of cuts) {
      const there = blend(row, next, part);
      if (Math.abs(there[axis]) > 1e-9) { add(there, Math.sign(there[axis])); continue; }
      add(there, Math.sign(row[axis]));
      add(there.with(0, there[0] + 0.01), Math.sign(next[axis]));
    }
  });
  return kept;
}

/** The keyframes for a picture whose middle lies in 0,0; `middle` is where that is on the page, on which the maps were taken. */
export function keyframes(motion, { width, height }, [mx, my]) {
  const size = [width / 2, height / 2];
  const around = motion.map(([a, b, c, d, x, y]) => [a, b, c, d, a * mx + c * my + x - mx, b * mx + d * my + y - my]);
  const at = (when) => blend(around[Math.floor(when) % around.length], around[(Math.floor(when) + 1) % around.length], when % 1);
  const fits = (from, to, start, end) => {
    const checks = Math.max(4, Math.ceil((end - start) * 4));
    for (let i = 1; i < checks; i++) {
      const should = corners(pose(at(start + ((end - start) * i) / checks)), size);
      const is = corners(blend(from, to, i / checks), size);
      if (is.some(([x, y], corner) => Math.hypot(x - should[corner][0], y - should[corner][1]) > TOLERANCE)) return false;
    }
    return true;
  };

  // The first picture is the map that changes nothing. It leans nowhere, so it takes the angle of what follows.
  const next = pose(at(SHORTEST));
  let [when, now] = [0, pose(at(0), next)];
  const list = [[0, now]];
  while (when < motion.length) {
    let step = Math.min(LONGEST, motion.length - when);
    let to = pose(at(when + step), now);
    while (step > SHORTEST && !fits(now, to, when, when + step)) {
      step = step > 1 ? Math.max(1, Math.ceil(step) - 1) : step / 2;
      to = pose(at(when + step), now);
    }
    [when, now] = [when + step, to];
    list.push([when, now]);
  }

  const number = (value, digits) => String(Number(value.toFixed(digits))).replace(/^(-?)0\./, '$1.');
  const degrees = (angle) => `${number((angle * 180) / Math.PI, 1)}deg`;
  let rows = list.map(([moment, [x, y, even, turn, uneven, lean]]) => [moment, x, y, (turn + lean) / 2, even + uneven, even - uneven, (turn - lean) / 2]);
  for (const axis of [4, 5]) rows = keepEdge(rows, axis, size);
  return rows.map(([moment, x, y, after, wide, high, before]) =>
    `${number((moment / motion.length) * 100, 2)}%{transform:translate(${number(x, 1)}px,${number(y, 1)}px)rotate(${degrees(after)})scale(${number(wide, 3)},${number(high, 3)})rotate(${degrees(before)})}`).join('');
}
