// Optional rebuild from the Blender export. No dependencies are needed to play.
const { NodeIO } = require('@gltf-transform/core');
const { simplify, weld } = require('@gltf-transform/functions');
const { MeshoptSimplifier } = require('meshoptimizer');
const path = require('node:path');
const fs = require('node:fs');
async function prepare() {
  const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const model = await io.read(
    process.argv[2] || path.join(__dirname, '../outputs/Hornet-Silksong/Hornet.glb'),
  );
  await MeshoptSimplifier.ready;
  await model.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.19, error: 0.0015, lockBorder: true }),
  );
  require('./mantle.cjs')(model);
  const root = model.getRoot(),
    data = await io.writeBinary(model);
  console.log({
    bytes: data.length,
    bones: root.listSkins()[0].listJoints().length,
    clips: root.listAnimations().length,
    triangles: root
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
  });
  fs.writeFileSync(
    path.join(__dirname, 'hornet.js'),
    "// GLB embedded for local file playback. See prepare-hornet.cjs.\nconst HORNET_GLB = '" +
      Buffer.from(data).toString('base64') +
      "';\n",
  );
}
prepare().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
