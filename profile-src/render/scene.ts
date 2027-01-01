// The stage the pictures are taken on. It puts the models of our website's homepage in places of their own and renders single frames:
// opaque plates for the backgrounds, and cut-out frames (with alpha) for everything that moves. `render.mjs` bundles and drives it.
import {
  Color, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Mesh, NoBlending, AdditiveBlending, NoToneMapping, Object3D, OrthographicCamera, PerspectiveCamera,
  PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, Quaternion, MathUtils,
  type BufferGeometry,
} from 'three';
import { cliff, dune, seabed, GEODE } from 'site/abyss';
import { Blocks } from 'site/blocks';
import { chest } from 'site/chest';
import { Crab } from 'site/crab';
import { Fish } from 'site/fish';
import { Sculpt, type Model } from 'site/model';
import { shine } from 'site/motes';
import { clouds, island, ledge } from 'site/reef';
import { depthMap, sea } from 'site/sea';
import { Squids } from 'site/squid';
import { loadTextures } from 'site/textures';
import { Turtle } from 'site/turtle';
import { Caustics, openWater } from 'site/water';
import { Whale } from 'site/whale';
import { wreck } from 'site/wreck';

const DISTANCE = 20;
const TURN = Math.PI * 2;
const DEGREE = Math.PI / 180;

/** Where things are on one version of the page; heights are rows of the strip, `block` is the size of a block on it. */
export interface Place {
  width: number;
  block: number;
  rows: { surface: number; reef: number; plugins: number; waves: number; people: number; open: number; floor: number };
}

/** A part of the strip: `top` and `bottom` in rows, the camera hangs in front of the row `eye`. */
export interface Frame {
  top: number;
  bottom: number;
  left?: number;
  right?: number;
  eye: number;
  ratio: number;
  cut?: boolean;
  glare?: number;
  /** Painted first, one over another and all under the rest, each from a height of its own if it has one. */
  behind?: { show: string[]; eye?: number }[];
}

const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const PLANE = new PlaneGeometry(2, 2);
const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, additive = false) => {
  const mesh = new Mesh(PLANE, new ShaderMaterial({
    uniforms, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false, transparent: additive, blending: additive ? AdditiveBlending : NoBlending,
  }));
  mesh.frustumCulled = false;
  return mesh;
};

const down = pass(`
  uniform sampler2D uMap; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
  vec3 tap(vec2 o) {
    vec3 c = min(texture2D(uMap, vUv + o * uTexel).rgb, vec3(6.));
    float peak = max(c.r, max(c.g, c.b));
    return uFirst > .5 ? c * smoothstep(.82, 1.7, peak) : c;
  }
  void main() { gl_FragColor = vec4((tap(vec2(0.)) * 4. + tap(vec2(-1.)) + tap(vec2(1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.))) / 8., 1.); }`,
{ uMap: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } });

const up = pass(`
  uniform sampler2D uMap; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec3 c = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.);
      c += texture2D(uMap, vUv + o * uTexel * .75).rgb * 2. + texture2D(uMap, vUv + vec2(o.x + o.y, o.x - o.y) * uTexel * .75).rgb;
    }
    gl_FragColor = vec4(c / 12., 1.);
  }`, { uMap: { value: null }, uTexel: { value: new Vector2() } }, true);

const finish = pass(`
  uniform sampler2D uMap, uGlare; uniform float uGlow, uCut; varying vec2 vUv;
  void main() {
    vec4 s = texture2D(uMap, vUv);
    float a = uCut > .5 ? clamp(s.a, 0., 1.) : 1.;
    vec3 c = uCut > .5 ? s.rgb / max(a, .001) : s.rgb + texture2D(uGlare, vUv).rgb * uGlow;
    vec3 over = max(c - .72, 0.);
    c = min(c, .72) + over / (1. + over / .28);
    c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
    gl_FragColor = vec4(c, a);
  }`, { uMap: { value: null }, uGlare: { value: null }, uGlow: { value: 0.3 }, uCut: { value: 0 } });

const canvas = document.createElement('canvas');
const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true });
renderer.toneMapping = NoToneMapping;
renderer.outputColorSpace = LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.setClearColor(0, 0);
const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

const scene = new Scene();
/** Everything that can be on a picture by name; a shot lists what it shows. */
const cast = new Map<string, Object3D>();
let place: Place;
let caustics: Caustics;
let turtle: Turtle;
let whale: Whale;
let crab: Crab;
let squids: Squids;
let fish: Fish;
let props: ReturnType<Sculpt['build']>;
let hoard: { base: number; lid: number };
const lamps = { turtle: shine(), hoard: shine() };

const y = (row: number) => -row / place.block;
const x = (column: number) => (column - place.width / 2) / place.block;
/** A place on the page, moved back or forth without leaving its spot on the picture taken from `eye`. */
const spot = (column: number, row: number, z: number, eye: number) => {
  const far = (DISTANCE - z) / DISTANCE;
  return new Vector3(x(column) * far, y(eye) + (y(row) - y(eye)) * far, z);
};

const add = (name: string, thing: Object3D) => {
  cast.set(name, thing);
  scene.add(thing);
  return thing;
};

/**
 * Takes away what hangs in the water with nothing under it: loose sand, shelves one block thick and the plants on them. The camera of the
 * website passes them in a moment, on a still picture they look like a mistake.
 */
function tidy(blocks: Blocks): void {
  const { w, h, d } = blocks;
  for (let changed = true; changed;) {
    changed = false;
    for (let y = 1; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const name = blocks.get(x, y, z);
      if (!name || blocks.get(x, y - 1, z)) continue;
      const cube = blocks.solid(x, y, z);
      const loose = cube ? name === 'sand' || name === 'sandstone' : !name.endsWith('Wall');
      const shelf = cube && !blocks.solid(x, y + 1, z);
      const held = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => blocks.solid(x + dx, y, z + dz));
      if (!loose && !shelf && held) continue;
      blocks.set(x, y, z, null);
      changed = true;
    }
  }
}

/** Builds reefs of the website, each tidied before it becomes a mesh. Only the palms are made of half blocks, and they may hang in the air. */
async function tidied(make: () => Promise<void>): Promise<void> {
  const { mesh } = Blocks.prototype;
  Blocks.prototype.mesh = function () {
    if ((this as unknown as { cut: number }).cut === 1) tidy(this);
    return mesh.call(this);
  };
  try {
    await make();
  } finally {
    Blocks.prototype.mesh = mesh;
  }
}

async function build(): Promise<void> {
  await loadTextures();
  caustics = new Caustics();
  const water = openWater();
  add('water', water);
  ['sky', 'ceiling', 'waterline', 'raysNear', 'raysFar'].forEach((name, i) => cast.set(name, water.children[i]));
  add('clouds', await clouds());
  await tidied(async () => {
    const land = add('island', await island());
    ['palmTall', 'palmLow', 'rock'].forEach((name, i) => cast.set(name, land.children[i]));
    add('ledgeLeft', await ledge(6, 15, 17, 13, -1));
    add('ledgeRight', await ledge(12, 13, 15, 12, 1, 0.2));
  });
  add('seabed', await seabed());
  add('cliffLeft', await cliff(31, -1));
  add('cliffRight', await cliff(32, 1, true));
  add('wreck', await wreck());
  turtle = new Turtle();
  add('turtle', turtle.model.mesh);
  whale = new Whale();
  add('whale', whale.model.mesh);
  crab = new Crab();
  add('crab', crab.model.mesh);
  squids = new Squids();
  add('squids', squids.mesh);
  fish = new Fish(1);
  add('fish', fish.group);
  const sculpt = new Sculpt();
  hoard = chest(sculpt, null, 0, 0, 0);
  props = sculpt.build();
  add('props', props.mesh);
  add('turtleShine', lamps.turtle);
  add('hoardShine', lamps.hoard);
}

/** Lays the sea out for one version of the page. */
function arrange(next: Place): void {
  place = next;
  const { rows } = place;
  const [surface, floor] = [y(rows.surface), y(rows.floor)];
  sea.uSurface.value = surface;
  sea.uFloor.value = floor;
  sea.uVeil.value.set(1e4, 1e4 + 1);
  sea.uMurk.value.set(1e4, 0);
  sea.uDepthMap.value?.dispose();
  sea.uDepthMap.value = depthMap([
    { y: surface, color: 0x2ba3cf, light: 1 },
    { y: surface - 4, color: 0x1a7ab4, light: 0.95 },
    { y: y(rows.reef), color: 0x125c99, light: 0.85 },
    { y: y(rows.plugins), color: 0x0e4680, light: 0.72 },
    { y: y(rows.waves), color: 0x0a2c5c, light: 0.5 },
    { y: y(rows.people), color: 0x0a2148, light: 0.36 },
    { y: y(rows.open), color: 0x081733, light: 0.2 },
    { y: floor, color: 0x060f26, light: 0.1 },
  ], surface, floor);
  cast.get('water')!.position.y = surface;
  cast.get('clouds')!.position.y = surface;
}

const lamp = (slot: number, at: Vector3, radius: number, color: [number, number, number], power = 1) => {
  sea.uLightPos.value[slot].set(at.x, at.y, at.z, radius);
  sea.uLightColor.value[slot].setRGB(...color).multiplyScalar(power);
};

/** The camera of a picture: it stands in front of the row `eye` in the middle of the page, whatever part of it the picture shows. */
function aim({ left = 0, right = place.width, top, bottom, eye }: Frame): PerspectiveCamera {
  const camera = new PerspectiveCamera(40, 1, 2, 160);
  camera.position.set(0, y(eye), DISTANCE);
  camera.updateMatrixWorld(true);
  const near = camera.near / DISTANCE;
  camera.projectionMatrix.makePerspective(x(left) * near, x(right) * near, (y(top) - y(eye)) * near, (y(bottom) - y(eye)) * near, camera.near, camera.far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return camera;
}

export interface Picture {
  /** Where the picture belongs on the page. */
  left: number;
  top: number;
  ratio: number;
  width: number;
  height: number;
  data: string;
}

/** Leaves only the named things on the stage. */
function only(show: string[]): void {
  for (const thing of cast.values()) thing.visible = false;
  for (const name of show) {
    const thing = cast.get(name);
    if (!thing) throw new Error(`Nothing is called ${name}.`);
    thing.visible = true;
  }
  if (['sky', 'ceiling', 'waterline', 'raysNear', 'raysFar'].some((name) => show.includes(name))) cast.get('water')!.visible = true;
}

/** One picture as raw RGBA, rows from the top. */
function take(frame: Frame, show: string[]): Picture {
  const { left = 0, right = place.width, top, bottom, ratio, cut = false, glare = 0.3, behind = [] } = frame;
  const [width, height] = [Math.round((right - left) * ratio), Math.round((bottom - top) * ratio)];
  caustics.update(renderer);
  const main = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4, minFilter: LinearFilter });
  const out = new WebGLRenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
  renderer.setRenderTarget(main);
  renderer.clear();
  for (const layer of [...behind, { show }]) {
    only(layer.show);
    renderer.clearDepth();
    renderer.render(scene, aim({ ...frame, eye: layer.eye ?? frame.eye }));
  }

  const levels = Array.from({ length: 6 }, (_, i) => new WebGLRenderTarget(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1)), {
    type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter,
  }));
  if (!cut) {
    let from = main;
    levels.forEach((level, i) => {
      Object.assign(down.material.uniforms.uMap, { value: from.texture });
      down.material.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      down.material.uniforms.uFirst.value = i ? 0 : 1;
      renderer.setRenderTarget(level);
      renderer.render(down, flat);
      from = level;
    });
    for (let i = levels.length - 2; i >= 0; i--) {
      up.material.uniforms.uMap.value = levels[i + 1].texture;
      up.material.uniforms.uTexel.value.set(1 / levels[i + 1].width, 1 / levels[i + 1].height);
      renderer.setRenderTarget(levels[i]);
      renderer.render(up, flat);
    }
  }
  finish.material.uniforms.uMap.value = main.texture;
  finish.material.uniforms.uGlare.value = levels[0].texture;
  finish.material.uniforms.uGlow.value = glare;
  finish.material.uniforms.uCut.value = cut ? 1 : 0;
  renderer.setRenderTarget(out);
  renderer.clear();
  renderer.render(finish, flat);
  const pixels = new Uint8Array(width * height * 4);
  renderer.readRenderTargetPixels(out, 0, 0, width, height, pixels);
  for (const target of [main, out, ...levels]) target.dispose();

  const flipped = new Uint8Array(pixels.length);
  for (let row = 0; row < height; row++) flipped.set(pixels.subarray((height - 1 - row) * width * 4, (height - row) * width * 4), row * width * 4);
  let data = '';
  for (let i = 0; i < flipped.length; i += 0x6000) data += btoa(String.fromCharCode(...flipped.subarray(i, i + 0x6000)));
  return { left, top, ratio, width, height, data };
}

/** While `shoot` runs, the shader of a part ends with more `code`. */
function shaded<T>(name: string, code: string, alphaToCoverage: boolean, shoot: () => T): T {
  const mesh = cast.get(name) as Mesh<BufferGeometry, ShaderMaterial>;
  const { material } = mesh;
  const { uniforms, vertexShader, fragmentShader } = material;
  const other = new ShaderMaterial({ uniforms, vertexShader, fragmentShader: `${fragmentShader.slice(0, fragmentShader.lastIndexOf('}'))}${code}\n}`, alphaToCoverage });
  mesh.material = other;
  try {
    return shoot();
  } finally {
    mesh.material = material;
    other.dispose();
  }
}

/** Cuts a part made of blocks out of the land called `behind`, which hides what is behind it and leaves no colour of its own. */
function carve(name: string, behind: string, frame: Frame): Picture {
  // The alpha of a leaf counts twice, as the samples it covers and as the value they get. Half of it in each, or its edges turn white.
  const leaf = 'float part = sqrt(clamp(gl_FragColor.a, 0., 1.)); gl_FragColor = vec4(gl_FragColor.rgb * part, part);';
  return shaded(behind, 'gl_FragColor = vec4(0.);', false, () => shaded(name, leaf, true, () => take(frame, ['island', behind, name])));
}

/** What a puppet is cut into, from the back to the front. A part `over` the others stands out in front of them and is cut where it leaves them. */
export interface Part {
  name: string;
  bones: Object3D[];
  over?: boolean;
}

/** An affine map of the page, as CSS writes it: matrix(a, b, c, d, e, f). */
export type Matrix = [number, number, number, number, number, number];

/**
 * Turns a model that moves into flat parts and the way each of them moves on the page. The parts are taken in the first pose; for every
 * other pose the affine map is found that brings their corners closest to where they really are.
 */
function puppet(model: Model, name: string, frame: Frame, parts: Part[], count: number, pose: (turn: number) => void): { pieces: Record<string, Picture>; motion: Record<string, Matrix[]> } {
  const { mesh, bones } = model;
  const { material } = mesh;
  // Only painted texels of a layer can hide a joint behind it.
  const cutout = 'if (skin.a < .04) discard;';
  const holdout = cutout + '\n          if (vPlain > 1.5) { gl_FragColor = vec4(0.); return; }';
  if (!material.fragmentShader.includes(holdout)) {
    if (!material.fragmentShader.includes(cutout)) throw new Error('The model shader no longer has the expected alpha test.');
    material.fragmentShader = material.fragmentShader.replace(cutout, holdout);
    material.alphaToCoverage = false;
    material.needsUpdate = true;
  }
  const { position, bone } = mesh.geometry.attributes;
  const camera = aim(frame);
  const { left = 0, right = place.width, top, bottom } = frame;
  const corners = (part: Part): [number, number][] => {
    const own = new Set(part.bones.map((each) => bones.indexOf(each)));
    const places: [number, number][] = [];
    const at = new Vector3();
    for (let i = 0; i < position.count; i++) {
      if (!own.has(bone.getX(i))) continue;
      at.fromBufferAttribute(position, i).applyMatrix4(bones[bone.getX(i)].matrixWorld).project(camera);
      places.push([left + ((at.x + 1) / 2) * (right - left), top + ((1 - at.y) / 2) * (bottom - top)]);
    }
    return places;
  };

  pose(0);
  model.pose();
  const rest = new Map(parts.map((part) => [part, corners(part)]));
  const poses = material.uniforms.uBones.value;
  const upright = poses.image.data.slice();
  const pieces: Record<string, Picture> = {};
  for (const part of parts) {
    poses.image.data.set(upright);
    bones.forEach((each, i) => {
      if (part.bones.includes(each)) return;
      const behind = parts.findIndex((other) => other.bones.includes(each)) < parts.indexOf(part);
      if (part.over && behind) poses.image.data[i * 20 + 16] = 2;
      else poses.image.data.fill(0, i * 20, i * 20 + 16);
    });
    poses.needsUpdate = true;
    pieces[part.name] = take({ ...frame, cut: true }, [name]);
  }
  const motion: Record<string, Matrix[]> = Object.fromEntries(parts.map((part) => [part.name, []]));
  for (let i = 0; i < count; i++) {
    pose(i / count);
    model.pose();
    for (const part of parts) motion[part.name].push(fit(rest.get(part)!, corners(part)));
  }
  pose(0);
  model.pose();
  return { pieces, motion };
}

/** The affine map that takes the first places closest to the second ones. */
function fit(from: [number, number][], to: [number, number][]): Matrix {
  const count = from.length;
  const mean = (places: [number, number][], axis: 0 | 1) => places.reduce((sum, at) => sum + at[axis], 0) / count;
  const [fx, fy, tx, ty] = [mean(from, 0), mean(from, 1), mean(to, 0), mean(to, 1)];
  let [xx, xy, yy, ux, uy, vx, vy] = [0, 0, 0, 0, 0, 0, 0];
  from.forEach(([px, py], i) => {
    const [dx, dy, u, v] = [px - fx, py - fy, to[i][0] - tx, to[i][1] - ty];
    xx += dx * dx; xy += dx * dy; yy += dy * dy;
    ux += u * dx; uy += u * dy; vx += v * dx; vy += v * dy;
  });
  const det = xx * yy - xy * xy;
  const [a, c, b, d] = [(ux * yy - uy * xy) / det, (uy * xx - ux * xy) / det, (vx * yy - vy * xy) / det, (vy * xx - vx * xy) / det];
  return [a, b, c, d, tx - a * fx - c * fy, ty - b * fx - d * fy];
}

export const tools = {
  Color, Vector3, Quaternion, MathUtils, TURN, DEGREE, DISTANCE, GEODE, dune, sea, cast, scene, lamps, y, x, spot, lamp, take, carve, puppet, arrange,
  get turtle() { return turtle; },
  get whale() { return whale; },
  get crab() { return crab; },
  get squids() { return squids; },
  get fish() { return fish; },
  get props() { return props; },
  get hoard() { return props.bones[hoard.base]; },
  get lid() { return props.bones[hoard.lid]; },
};
export const ready = build();
