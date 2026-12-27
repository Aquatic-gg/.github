import { MathUtils, Vector3, type InstancedBufferGeometry, type Mesh, type Object3D, type ShaderMaterial } from 'three';
import { BODIES, skinAt } from 'site/mobs';
import type { SkinName } from 'site/tiles';
import { ready as built, tools, type Frame, type Matrix, type Part, type Picture, type Place } from './scene';

const { sea, cast, spot, lamp, take, puppet, arrange, dune, x, y, TURN, DISTANCE, BOARD, GEODE } = tools;
const { degToRad } = MathUtils;
const { sin, cos } = Math;

/** What one shot brings home: pictures by name, and for the parts of a puppet how they move. */
interface Shot {
  pieces: Record<string, Picture | Picture[]>;
  motion?: Record<string, Matrix[]>;
  quality: number;
  /** The picture has a transparent ground, or it is light that is laid over another one. */
  kind?: 'cut' | 'light';
}

type Triple = [number, number, number];

/** Where everything stands in one version of the page; places are pixels of the page, angles are degrees. */
interface View {
  place: Place;
  shore: {
    eye: number; bottom: number; line: number; ratio: number;
    sun: [number, number]; air: number;
    island: { column: number; scale: number; z: number; rise: number };
    ledges: { left: Triple; right: Triple; scale: number };
    shimmer: [number, number]; rays: number;
    /** On a tall page the camera would see the reefs from high above, so they get a picture with a camera of their own. */
    reef?: { eye: number; top: number; bottom: number };
  };
  sign: { column: number; row: number; width: number };
  turtle: { eye: number; column: number; row: number; size: number; angles: Triple; frame: [number, number, number, number]; ratio: number };
  open: { eye: number; top: number; bottom: number; ratio: number };
  whale: { column: number; row: number; scale: number; turn: number; frame: [number, number]; ratio: number };
  deep: { eye: number; top: number; bottom: number; ratio: number; cliffs: number; wreck: { at: Triple; scale: number }; chest: { column: number; scale: number }; glow: [number, number, number][] };
  crab: { column: number; width: number };
  squid: { size: number; ratio: number };
}

const DESKTOP: View = {
  place: { width: 840, block: 40, rows: { surface: 300, reef: 780, plugins: 950, waves: 1310, people: 1750, open: 2290, floor: 2990 } },
  shore: {
    eye: 470, bottom: 1500, line: 285, ratio: 1.5, sun: [450, 165], air: 230,
    island: { column: 712, scale: 1.55, z: -16, rise: 1.9 },
    ledges: { left: [-30, 1080, -13], right: [880, 1090, -12], scale: 1 },
    shimmer: [262, 420], rays: 700,
  },
  sign: { column: 200, row: 150, width: 300 },
  turtle: { eye: 470, column: 626, row: 466, size: 2.4, angles: [-34, 24, 5], frame: [340, 900, 200, 640], ratio: 1.6 },
  open: { eye: 1720, top: 1300, bottom: 2060, ratio: 1.5 },
  whale: { column: 390, row: 1500, scale: 0.185, turn: -66, frame: [1310, 1690], ratio: 1.5 },
  deep: { eye: 2630, top: 1890, bottom: 3190, ratio: 1.5, cliffs: 1, wreck: { at: [-1, 2.6, -16], scale: 0.54 }, chest: { column: 610, scale: 0.105 }, glow: [[170, 2420, -5], [640, 2570, -7]] },
  crab: { column: 235, width: 5.2 },
  squid: { size: 1.6, ratio: 1.6 },
};

const MOBILE: View = {
  place: { width: 320, block: 24, rows: { surface: 205, reef: 800, plugins: 1000, waves: 1640, people: 2050, open: 2950, floor: 3495 } },
  shore: {
    eye: 316, bottom: 660, line: 196, ratio: 2, sun: [66, 166], air: 140,
    island: { column: 272, scale: 1.12, z: -16, rise: 1.9 },
    ledges: { left: [-14, 1240, -9], right: [330, 1230, -8], scale: 1.4 },
    shimmer: [180, 276], rays: 560,
    reef: { eye: 950, top: 480, bottom: 1760 },
  },
  sign: { column: 112, row: 78, width: 196 },
  turtle: { eye: 730, column: 172, row: 744, size: 2.9, angles: [-34, 24, 5], frame: [0, 320, 570, 880], ratio: 2 },
  open: { eye: 1960, top: 1540, bottom: 2420, ratio: 1.5 },
  whale: { column: 141, row: 1822, scale: 0.128, turn: -66, frame: [1694, 1950], ratio: 2 },
  deep: { eye: 3180, top: 2200, bottom: 3635, ratio: 2, cliffs: 2.5, wreck: { at: [-1.4, 2.6, -16], scale: 0.42 }, chest: { column: 204, scale: 0.12 }, glow: [[62, 3020, -5], [262, 3230, -7]] },
  crab: { column: 88, width: 4.8 },
  squid: { size: 2, ratio: 2.4 },
};

/** Our pictures are far taller than a screen, so the sky and the sun have to fit another view than on the website. */
const sun = { value: { x: 0, y: 0, isVector2: true } };
const sky = { value: { x: 0, y: 1, isVector2: true } };
const ready = built.then(() => {
  const { material } = cast.get('sky') as Mesh<never, ShaderMaterial>;
  for (const [from, to] of [
    ['void main() {', 'uniform vec2 uSunAt;\nvoid main() {'],
    ['vec2(-.06, .32)', 'uSunAt'],
    ['vec3 skyColor(vec3 dir) {', 'uniform vec2 uSky;\nvec3 skyColor(vec3 dir) {'],
    ['clamp((dir.y - .1) / .3, 0., 1.)', 'clamp((dir.y / -dir.z - uSky.x) / uSky.y, 0., 1.)'],
  ]) {
    if (!material.fragmentShader.includes(from)) throw new Error(`The shader of the sky has changed: ${from}`);
    material.fragmentShader = material.fragmentShader.replace(from, to);
  }
  material.uniforms = { ...material.uniforms, uSunAt: sun, uSky: sky };
  // The rays keep their own clock, so that the water can move under them.
  for (const name of ['raysNear', 'raysFar']) (cast.get(name) as Mesh<never, ShaderMaterial>).material.uniforms.uTime = rays;
});
const rays = { value: 3 };
const OPEN = ['sky', 'ceiling', 'waterline', 'raysNear', 'raysFar', 'clouds'];

const put = (name: string, [column, row, z]: Triple, eye: number, scale = 1) => {
  const thing = cast.get(name)!;
  thing.position.copy(spot(column, row, z, eye));
  thing.scale.setScalar(scale);
  return thing;
};

/** Every shot starts with an empty, dark sea at the same moment. */
function clear({ place }: View): void {
  arrange(place);
  [0, 1, 2, 3].forEach((slot) => lamp(slot, new Vector3(), 0.001, [0, 0, 0]));
  sea.uTime.value = rays.value = 3;
}

/** The island and the reefs stand where they belong; the pictures of the shore only differ in what they show. */
function shore(view: View): Frame {
  clear(view);
  const { place } = view;
  const { eye, bottom, line, ratio, sun: [across, up], air, island, ledges } = view.shore;
  const slope = (pixels: number) => pixels / place.block / DISTANCE;
  Object.assign(sun.value, { x: slope(across - place.width / 2), y: slope(eye - up) });
  Object.assign(sky.value, { x: slope(eye - line), y: slope(air) });
  put('island', [island.column, 0, island.z], eye, island.scale).position.y = y(place.rows.surface) + island.rise;
  const reef = view.shore.reef?.eye ?? eye;
  put('ledgeLeft', ledges.left, reef, ledges.scale);
  put('ledgeRight', ledges.right, reef, ledges.scale);
  return { top: 0, bottom, eye, ratio };
}
const LAND = [...OPEN, 'island', 'rock', 'ledgeLeft', 'ledgeRight'];

/** The turtle with its chest open; `turn` runs once from 0 to 1 while it makes two strokes. */
function swim({ turtle: { eye, column, row, size, angles: [yaw, pitch, roll] } }: View) {
  const { turtle } = tools;
  const at = spot(column, row, 0, eye);
  return (turn: number) => {
    const phase = turn * TURN;
    turtle.root.position.set(at.x + 0.06 * sin(phase), at.y + 0.16 * sin(phase), at.z);
    turtle.root.rotation.set(degToRad(pitch + 2.2 * sin(phase + 1)), degToRad(yaw + 1.5 * cos(phase)), degToRad(roll + 1.6 * sin(phase + 2)));
    turtle.root.scale.setScalar(size / 16);
    turtle.move(1, turn * 2, 0.55, 1);
  };
}

/** The joints of the animals are private on the website, where nobody else moves them. */
interface TurtleJoints { arms: { arm: Object3D; hand: Object3D }[]; legs: { leg: Object3D }[]; parts: Record<'chest' | 'lid' | 'head' | 'eyes' | 'tail', Object3D> }
interface WhaleJoints { head: Object3D; mouth: Object3D; tail: Object3D[]; flippers: Object3D[][]; lids: Object3D[] }
interface CrabJoints { body: Object3D; eyes: Object3D; arms: { arm: Object3D; hand: Object3D; inner: Object3D; outer: Object3D; side: number }[]; legs: { hip: Object3D; knee: Object3D; side: number; row: number }[] }

/** The movements of the whale and the crab as on the website, but every one of them comes round in the same time. */
function cruise({ whale: { column, row, scale, turn: yaw, frame: [top, bottom] } }: View) {
  const { root } = tools.whale;
  const { head, mouth, tail, flippers, lids } = tools.whale as unknown as WhaleJoints;
  const at = spot(column, row, -8, (top + bottom) / 2);
  return (turn: number) => {
    const beat = turn * TURN;
    root.scale.setScalar(scale);
    root.position.set(at.x, at.y + 0.22 * sin(beat - 1.2), at.z);
    root.rotation.set(0.015 * sin(beat), degToRad(yaw), 0.02 * sin(beat + 0.4));
    tail.forEach((part, i) => (part.rotation.x = [0.07, 0.11, 0.16, 0.3][i] * sin(beat - 0.6 * i)));
    head.rotation.x = -0.035 * sin(beat + 0.6);
    mouth.rotation.x = 0.05 + 0.03 * sin(beat);
    flippers.forEach(([shoulder, elbow, tip], i) => {
      const side = i ? -1 : 1;
      shoulder.rotation.set(0.12 * cos(beat), side * (0.62 + 0.12 * sin(beat + i * 0.5)), side * (-0.5 + 0.2 * sin(beat + i * 0.5)));
      elbow.rotation.set(0, side * 0.16, side * (0.12 + 0.12 * sin(beat - 0.7)));
      tip.rotation.set(0, side * 0.2, side * (0.14 + 0.14 * sin(beat - 1.3)));
    });
    lids.forEach((lid) => lid.scale.setY(0.001));
  };
}

function wave({ crab: { column, width }, place }: View) {
  const { root } = tools.crab;
  const { body, eyes, arms, legs } = tools.crab as unknown as CrabJoints;
  const z = -1.6;
  const across = x(column) * ((DISTANCE - z) / DISTANCE);
  return (turn: number) => {
    const beat = turn * TURN;
    root.position.set(across, y(place.rows.floor) + dune(across, z), z);
    root.rotation.set(0.12, 0.2, 0);
    root.scale.setScalar(width / 44);
    body.position.y = 7 + 0.4 * sin(beat * 2);
    body.rotation.z = degToRad(1.6 * sin(beat));
    eyes.rotation.set(degToRad(-4), degToRad(9 * sin(beat)), 0);
    for (const { arm, hand, inner, outer, side } of arms) {
      const proud = side < 0;
      const lift = proud ? 27 + 13 * sin(beat * 2 + side) : -14 + 3 * sin(beat + side);
      arm.rotation.set(0, side * degToRad(proud ? -8 : -34), side * degToRad(lift));
      hand.rotation.set(0, side * degToRad(proud ? -4 : -10), degToRad(-side * lift + (proud ? 6 * sin(beat * 2 - 0.6) : 0)));
      outer.rotation.z = side * degToRad(-13);
      inner.rotation.z = side * degToRad(12);
    }
    for (const { hip, knee, side, row } of legs) {
      const step = 2 * sin(beat + row * 2.1 + side);
      hip.rotation.set(0, side * degToRad(32 - row * 34), side * degToRad(24 + step));
      knee.rotation.z = side * degToRad(-8 - step);
    }
  };
}

/** One fish that swims on the spot to the right, seen a little from the front. */
function fin(skin: SkinName, size: number, count: number): Picture[] {
  const meshes = (tools.fish as unknown as { shoals: Map<unknown, Mesh<InstancedBufferGeometry, ShaderMaterial>> }).shoals;
  for (const [body, mesh] of meshes) {
    mesh.visible = body === BODIES[skin];
    const { lane, habit, skin: coat } = mesh.geometry.attributes;
    if (!mesh.visible) continue;
    for (let i = 0; i < lane.count; i++) habit.setXYZW(i, 0.6, 0, i ? 0 : size, 0);
    lane.setXYZW(0, 0, y(400), 0, 1000);
    coat.setXY(0, ...skinAt(skin));
    lane.needsUpdate = habit.needsUpdate = coat.needsUpdate = true;
  }
  const { lane, habit } = meshes.get(BODIES[skin])!.geometry.attributes;
  return Array.from({ length: count }, (_, i) => {
    const time = (i / count) * (TURN / (5 + 0.6 * 3));
    sea.uTime.value = time;
    habit.setW(0, 1000 - time * 0.6);
    lane.needsUpdate = habit.needsUpdate = true;
    const reach = size * 40;
    return take({ left: 420 - reach, right: 420 + reach, top: 400 - reach, bottom: 400 + reach, eye: 400, ratio: 1.5, cut: true }, ['fish']);
  });
}

const names = (view: View): Record<string, () => Shot> => {
  const coast = view.shore.reef ? LAND.filter((name) => !name.startsWith('ledge')) : LAND;
  return {
    /** Sky, waterline and the reefs down to the open water. */
    shore: () => ({ pieces: { plate: take(shore(view), coast) }, quality: 92 }),

    ...(view.shore.reef && { reef: () => ({ pieces: { plate: take({ ...shore(view), ...view.shore.reef }, LAND) }, quality: 92 }) }),

    /** The surface at other moments, to be faded one over another. */
    shimmer() {
      const [top, bottom] = view.shore.shimmer;
      const frame = { ...shore(view), top, bottom, ratio: 1 };
      return {
        pieces: Object.fromEntries(Array.from({ length: 6 }, (_, i) => {
          sea.uTime.value = 3 + (i + 1) * 0.42;
          return [i, take(frame, coast)];
        })),
        quality: 56,
      };
    },

    /** Other rays than those in the plate, as light alone. */
    rays() {
      const frame = { ...shore(view), top: view.shore.line, bottom: view.shore.rays, ratio: 0.36, glare: 0 };
      return { pieces: Object.fromEntries([17, 31].map((time, i) => { rays.value = time; return [i, take(frame, ['raysNear', 'raysFar'])]; })), quality: 60, kind: 'light' };
    },

    /** The palms grow out of the picture. They are brought close to the camera, out of the haze, without changing their place on the page. */
    palms() {
      const { eye, line } = view.shore;
      const frame: Frame = { ...shore(view), bottom: line, cut: true, ratio: 1.5 };
      const island = cast.get('island')!;
      const near = 0.5;
      island.scale.multiplyScalar(near);
      island.position.set(island.position.x * near, y(eye) + (island.position.y - y(eye)) * near, DISTANCE + (island.position.z - DISTANCE) * near);
      return { pieces: { tall: take(frame, ['island', 'palmTall']), low: take(frame, ['island', 'palmLow']) }, quality: 74, kind: 'cut' };
    },

    /** The front of the wooden sign and nothing else. */
    sign() {
      clear(view);
      const { column, row, width } = view.sign;
      const { board, hoard, lid, props } = tools;
      const height = (width * BOARD.h) / BOARD.w;
      hoard.scale.setScalar(0);
      lid.scale.setScalar(0);
      board.position.copy(spot(column, row, 0, row));
      board.rotation.set(0, 0, 0);
      board.scale.setScalar(width / view.place.block / BOARD.w);
      lamp(0, board.position.clone().add(new Vector3(-2, 2, 4)), 30, [3.4, 2.9, 2.2]);
      props.pose();
      return { pieces: { board: take({ left: column - width / 2, right: column + width / 2, top: row - height / 2, bottom: row + height / 2, eye: row, ratio: 2, glare: 0 }, ['props']) }, quality: 85 };
    },

    turtle() {
      clear(view);
      const { turtle } = tools;
      const { arms, legs, parts } = turtle as unknown as TurtleJoints;
      const pose = swim(view);
      pose(0);
      turtle.model.pose();
      const [mouth, up] = [turtle.mouth(new Vector3()), turtle.up(new Vector3())];
      lamp(0, mouth.clone().add(up), 9, [1.7, 1.1, 0.42]);
      const { eye, size, frame: [left, right, top, bottom], ratio } = view.turtle;
      const frame: Frame = { left, right, top, bottom, eye, ratio };
      const { pieces, motion } = puppet(turtle.model, 'turtle', frame, [
        { name: 'handFar', bones: [arms[0].hand] },
        { name: 'armFar', bones: [arms[0].arm] },
        { name: 'handNear', bones: [arms[1].hand] },
        { name: 'armNear', bones: [arms[1].arm] },
        { name: 'legFar', bones: [legs[0].leg] },
        { name: 'legNear', bones: [legs[1].leg] },
        { name: 'tail', bones: [parts.tail] },
        { name: 'body', bones: [turtle.root, parts.chest, parts.lid] },
        { name: 'head', bones: [parts.head], over: true },
      ], 24, pose);
      const { turtle: shine } = tools.lamps;
      shine.position.copy(mouth);
      shine.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), up);
      shine.scale.setScalar(size / 3.35);
      shine.material.uniforms.uPower.value = 0.6;
      return { pieces, motion, quality: 78, kind: 'cut' };
    },

    /** The light out of the chest on the back of the turtle; the turtle itself has to stand there already. */
    turtleShine() {
      names(view).turtle();
      const { eye, frame: [left, right, top, bottom] } = view.turtle;
      return { pieces: { light: take({ left, right, top: top - 100, bottom, eye, ratio: 1, glare: 0.3 }, ['turtleShine']) }, quality: 70, kind: 'light' };
    },

    whale() {
      clear(view);
      const { whale } = tools;
      const { head, mouth, tail, flippers, lids } = whale as unknown as WhaleJoints;
      const { frame: [top, bottom], ratio } = view.whale;
      const pose = cruise(view);
      pose(0);
      const at = whale.root.position;
      lamp(1, new Vector3(at.x - 4, at.y + 6, at.z + 11), 26, [0.55, 0.78, 0.96]);
      const { bones } = whale.model;
      const flukes = bones.filter((bone) => bone.parent === tail[3]);
      const inTail = new Set([...tail, ...flukes]);
      const [near, far] = [flippers[0], flippers[1]];
      const rest = bones.filter((bone) => !inTail.has(bone) && !near.includes(bone) && !far.includes(bone) && ![head, mouth, ...lids].includes(bone));
      const { pieces, motion } = puppet(whale.model, 'whale', { top, bottom, eye: (top + bottom) / 2, ratio }, [
        { name: 'flipperFar', bones: far },
        { name: 'flukes', bones: [tail[3], ...flukes] },
        { name: 'tailEnd', bones: [tail[2]] },
        { name: 'tailMiddle', bones: [tail[1]] },
        { name: 'tailStart', bones: [tail[0]] },
        { name: 'mouth', bones: [mouth] },
        { name: 'body', bones: rest },
        { name: 'head', bones: [head, ...lids], over: true },
        { name: 'flipperNear', bones: near, over: true },
      ], 24, pose);
      return { pieces, motion, quality: 82, kind: 'cut' };
    },

    /** Nothing but water between the reefs and the trench. */
    open() {
      clear(view);
      return { pieces: { plate: take(view.open, OPEN) }, quality: 90 };
    },

    /** The trench and the bottom of the sea with the open chest. */
    deep() {
      clear(view);
      const { place, deep: { eye, top, bottom, ratio, cliffs, wreck: ship, chest, glow } } = view;
      const floor = y(place.rows.floor);
      const reach = (z: number) => (x(place.width) * (DISTANCE - z)) / DISTANCE;
      cast.get('seabed')!.position.set(0, floor, 0);
      cast.get('cliffLeft')!.position.set(-reach(-12) - cliffs, floor + 1, -12);
      const right = cast.get('cliffRight')!.position.set(reach(-7) + cliffs, floor, -7);
      const wreck = cast.get('wreck')!;
      wreck.position.set(ship.at[0], floor + ship.at[1], ship.at[2]);
      wreck.rotation.set(0.06, 0.2, 0.05);
      wreck.scale.setScalar(ship.scale);
      const { board, hoard, lid, props } = tools;
      const at = hoardAt(view);
      board.scale.setScalar(0);
      lid.scale.setScalar(1);
      hoard.position.copy(at);
      hoard.rotation.set(0.07, -0.5, 0.03);
      hoard.scale.setScalar(chest.scale);
      lid.rotation.x = degToRad(-88);
      props.pose();
      lamp(0, at.clone().add(new Vector3(0, 1.1, 0.6)), 8.5, [1.7, 1.05, 0.36]);
      lamp(1, right.clone().add(new Vector3(1 - GEODE.out, GEODE.up, GEODE.z + 2)), 11, [0.72, 0.3, 1.15]);
      glow.forEach(([column, row, z], i) => lamp(2 + i, spot(column, row, z + 1.5, eye), 9, [0.13, 0.76, 0.69]));
      return { pieces: { plate: take({ top, bottom, eye, ratio }, [...OPEN, 'seabed', 'cliffLeft', 'cliffRight', 'wreck', 'props']) }, quality: 92 };
    },

    hoardShine() {
      names(view).deep();
      const { deep: { eye, chest }, place } = view;
      const { hoard: shine } = tools.lamps;
      shine.position.copy(hoardAt(view)).y += 1.05;
      shine.scale.setScalar((0.62 * chest.scale) / 0.105);
      shine.material.uniforms.uPower.value = 0.5;
      const { block, rows: { floor } } = place;
      return { pieces: { light: take({ left: chest.column - 3.25 * block, right: Math.min(place.width, chest.column + 3.25 * block), top: floor - 8.25 * block, bottom: floor + block, eye, ratio: 40 / block }, ['hoardShine']) }, quality: 70, kind: 'light' };
    },

    crab() {
      clear(view);
      const { crab } = tools;
      const { body, eyes, arms, legs } = crab as unknown as CrabJoints;
      const pose = wave(view);
      pose(0);
      lamp(0, hoardAt(view).add(new Vector3(0, 1.1, 0.6)), 8.5, [1.7, 1.05, 0.36]);
      lamp(1, crab.root.position.clone().add(new Vector3(-1, 4, 6)), 12, [0.7, 0.75, 0.8]);
      const { place: { rows: { floor }, block }, crab: { column, width }, deep: { eye } } = view;
      const wide = width * block;
      const [key, claw] = arms;
      const { pieces, motion } = puppet(crab.model, 'crab', { left: column - wide * 0.75, right: column + wide * 0.75, top: floor - wide, bottom: floor + 1.5 * block, eye, ratio: 72 / block }, [
        { name: 'legs', bones: legs.flatMap(({ hip, knee }) => [hip, knee]) },
        { name: 'body', bones: [crab.root, body] },
        { name: 'eyes', bones: [eyes], over: true },
        ...[key, claw].flatMap((arm, i): Part[] => [
          { name: `arm${i}`, bones: [arm.arm], over: true },
          { name: `hand${i}`, bones: [arm.hand, arm.inner, arm.outer], over: true },
        ]),
      ], 24, pose);
      return { pieces, motion, quality: 82, kind: 'cut' };
    },

    /** One squeeze of a glow squid. */
    squid() {
      clear(view);
      const { mesh } = tools.squids;
      const { spot: home, pose } = mesh.geometry.attributes;
      const { size, ratio } = view.squid;
      const count = 12;
      const wide = size * 1.35 * view.place.block;
      const middle = view.place.width / 2;
      const frames = Array.from({ length: count }, (_, i) => {
        const beat = i / count;
        sea.uTime.value = 0;
        const squeeze = MathUtils.smoothstep(beat, 0, 0.12) * (1 - MathUtils.smoothstep(beat, 0.16, 0.66));
        for (let j = 0; j < home.count; j++) home.setXYZW(j, 0, y(400), 0, 0);
        home.setXYZW(0, 0, y(400), 0, size);
        pose.setXYZW(0, 0.2, 0.5, -0.22, 0.75 - 1.25 * squeeze);
        home.needsUpdate = pose.needsUpdate = true;
        return take({ left: middle - wide, right: middle + wide, top: 400 - wide * 1.6, bottom: 400 + wide * 1.2, eye: 400, ratio, cut: true }, ['squids']);
      });
      return { pieces: { swim: frames }, quality: 78, kind: 'cut' };
    },
  };
};

/** Where the open chest stands on the bottom. */
function hoardAt({ place, deep: { chest: { column } } }: View): Vector3 {
  const z = -1.9;
  const across = x(column) * ((DISTANCE - z) / DISTANCE);
  return new Vector3(across, y(place.rows.floor) + dune(across, z), z);
}

const shots: Record<string, () => Shot> = {
  ...Object.fromEntries(Object.entries({ desktop: DESKTOP, mobile: MOBILE }).flatMap(([kind, view]) => Object.entries(names(view)).map(([name, shot]) => [`${kind}-${name}`, shot]))),
  /** The fish are the same everywhere. */
  fish() {
    clear(DESKTOP);
    return {
      pieces: Object.fromEntries((['clownfish', 'yellowTang', 'angelfish', 'parrotfish', 'cod', 'salmon'] as SkinName[]).map((skin) => [skin, fin(skin, skin === 'salmon' || skin === 'cod' ? 1.5 : 1.35, 8)])),
      quality: 82, kind: 'cut',
    };
  },
};

Object.assign(window, { shots, ready });
