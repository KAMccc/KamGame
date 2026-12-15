// Resample the existing "Eleven petals" surface from the Hornet Blender generator.
// Preserve its profile and skinning. UVs and the rounded hem need continuous rings,
// so do this after GLB simplification, which otherwise collapses the turned edge.
const { sin, cos, PI } = Math;
const TAU = 2 * PI;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b, k) => a.map((v, i) => v + b[i] * k);
const unit = (a) => {
  const m = Math.hypot(...a);
  return a.map((v) => v / m);
};
function cross([a, b, c], [x, y, z]) {
  return [b * z - c * y, c * x - a * z, a * y - b * x];
}
function wave(u, t) {
  return 11 * u + 0.58 * sin(2 * u + 0.34) + 0.38 * sin(3 * u) + 0.46 * t + 0.19 * sin(5 * u + t);
}
function surface(u, t) {
  const rear = 0.5 * (1 - cos(u)),
    a = wave(u, t);
  const r =
    0.27 +
    0.72 * Math.max(0, t) ** 0.97 +
    (0.019 + 0.111 * t) * (cos(a) - 0.21 * cos(2 * a)) +
    0.056 * sin(3 * u + 0.9) * t;
  const scallop = Math.sqrt(1 - 0.985 * (0.5 - 0.5 * cos(a)) ** 3);
  const h =
    1.685 -
    (0.82 + 0.28 * rear + 0.065 * sin(3 * u + 0.32) + 0.042 * sin(5 * u)) * t -
    0.142 * t ** 4 * scallop +
    0.09 * t ** 3 * sin(2 * u + 1);
  return [sin(u) * r - 0.11 * t * t, h, cos(u) * r * (0.63 + 0.42 * rear) - 0.75 * t * t * rear ** 1.45];
}
function mantle(model) {
  const root = model.getRoot();
  const garment = root.listMeshes().find((m) => m.getName() === 'Eleven petals');
  if (!garment) throw new Error('Expected Hornet cloak mesh');
  const joints = root
    .listSkins()[0]
    .listJoints()
    .map((j) => j.getName());
  const bones = ['chest', 'train', 'fold.L', 'fold.R'].map((name) => joints.indexOf(name));
  if (bones.includes(-1)) throw new Error('Missing a cloak joint');
  const accessor = (type, array) =>
    model.createAccessor().setBuffer(root.listBuffers()[0]).setType(type).setArray(array);
  const cols = 264,
    rows = 19;
  for (const primitive of garment.listPrimitives()) {
    const inside = primitive.getMaterial().getName().startsWith('05');
    const positions = [],
      normals = [],
      uv = [],
      indices = [],
      ids = [],
      weights = [],
      colors = [];
    for (let j = 0; j <= rows + 2; j++) {
      const t = Math.min(j / rows, 1);
      // Each layer rolls a quarter turn and shares the same rim and normals.
      const phi = j <= rows ? 0 : ((j - rows) * PI) / 4;
      const side = inside ? -1 : 1;
      for (let k = 0; k <= cols; k++) {
        const u = (k / cols) * TAU;
        const tangent = unit(sub(surface(u + 0.001, t), surface(u - 0.001, t)));
        const down = unit(sub(surface(u, t + 0.001), surface(u, t - 0.001)));
        const n = unit(cross(down, tangent));
        const rim = cross(tangent, n);
        const normal = add(
          n.map((v) => v * side * cos(phi)),
          rim,
          sin(phi),
        );
        const pos = add(surface(u, t), sub(normal, n), 0.008);
        positions.push(...pos);
        normals.push(...normal);
        uv.push(k / cols, t);
        const w = t ** 1.36,
          rear = 0.5 * (1 - cos(u));
        weights.push(
          1 - w,
          w * rear,
          w * (1 - rear) * (0.5 + 0.5 * sin(u)),
          w * (1 - rear) * (0.5 - 0.5 * sin(u)),
        );
        ids.push(...bones);
        // Soft occlusion under the cowl and in the valleys between pleats.
        const valley = (0.5 - 0.5 * cos(wave(u, t))) ** 1.72;
        const shade = (1 - 0.78 * valley) * (0.23 + 0.77 * Math.min(1, Math.max(0, t - 0.14) * 3.65));
        colors.push(shade, shade * (0.75 + 0.25 * shade), 0.46 + 0.54 * shade);
        if (!j || !k) continue;
        const a = j * (cols + 1) + k,
          b = a - cols - 1;
        if (inside) indices.push(b - 1, b, a, a, a - 1, b - 1);
        else indices.push(b - 1, a, b, b - 1, a - 1, a);
      }
    }
    primitive
      .setIndices(accessor('SCALAR', new Uint16Array(indices)))
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals)))
      .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(uv)))
      .setAttribute('COLOR_0', accessor('VEC3', new Float32Array(colors)))
      .setAttribute('JOINTS_0', accessor('VEC4', new Uint16Array(ids)))
      .setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array(weights)));
  }
  // Cylindrical mapping of each fold of the scarf. Split the UV seam locally.
  for (const mesh of root.listMeshes()) {
    if (!mesh.getName().startsWith('Folded hood')) continue;
    const layer = Number(mesh.getName().slice(-1)) - 1;
    const p = mesh.listPrimitives()[0],
      attributes = p.listSemantics();
    const arrays = attributes.map((k) => Array.from(p.getAttribute(k).getArray()));
    const positions = p.getAttribute('POSITION');
    const uv = [],
      colors = [],
      seam = new Map();
    for (let i = 0; i < positions.getCount(); i++) {
      const [x, y, z] = positions.getElement(i, []);
      const a = Math.atan2(x / [0.37, 0.365, 0.315][layer], z / [0.315, 0.33, 0.301][layer]);
      const center =
        [1.539, 1.624, 1.708][layer] +
        [0.076, -0.095, 0.063][layer] * sin(a) -
        0.036 * cos(a) +
        0.016 * sin(3 * a + layer);
      const v = Math.max(0, Math.min(1, 0.5 + (y - center) * 4.65));
      uv.push(0.5 + a / TAU, 0.12 + 0.76 * v);
      const shade = 0.28 + 0.72 * Math.sin(PI * v) ** 0.8;
      colors.push(shade, shade, shade);
    }
    const indices = p.getIndices().getArray();
    for (let j = 0; j < indices.length; j += 3) {
      const us = Array.from(indices.subarray(j, j + 3), (i) => uv[2 * i]);
      if (Math.max(...us) - Math.min(...us) < 0.5) continue;
      for (let k = j; k < j + 3; k++) {
        const i = indices[k];
        if (uv[2 * i] > 0.5) continue;
        if (!seam.has(i)) {
          seam.set(i, uv.length / 2);
          uv.push(uv[2 * i] + 1, uv[2 * i + 1]);
          colors.push(...colors.slice(i * 3, i * 3 + 3));
          arrays.forEach((arr, n) => {
            const count = p.getAttribute(attributes[n]).getElementSize();
            arr.push(...arr.slice(i * count, (i + 1) * count));
          });
        }
        indices[k] = seam.get(i);
      }
    }
    arrays.forEach((arr, n) => {
      const a = p.getAttribute(attributes[n]);
      a.setArray(new (a.getArray().constructor)(arr));
    });
    p.setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(uv)));
    p.setAttribute('COLOR_0', accessor('VEC3', new Float32Array(colors)));
  }
  for (const a of root.listAccessors()) if (a.listParents().length === 1) a.dispose();
}
module.exports = mantle;
