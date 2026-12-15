'use strict';
// A repeatable swatch with diagonal twill, longer dyed fibres and a stitched hem.
// Bake once in UV space: mipmaps average out individual threads at combat distance.
function makeFabric(T, drawTex, anisotropy) {
  let seed = 14893;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const TAU = Math.PI * 2;
  const fabric = drawTex(2048, 512, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    const warp = Array.from({ length: w }, () => random() - 0.5);
    const weft = Array.from({ length: h }, () => random() - 0.5);
    const sine = Array.from({ length: 1024 }, (_, i) => Math.sin((i * TAU) / 1024));
    for (let y = 0; y < h; y++) {
      const t = y / h;
      for (let x = 0; x < w; x++) {
        const idx = 4 * (y * w + x);
        const fibre = warp[x] * 0.12 + weft[y] * 0.048 + (random() - 0.5) * 0.068;
        const twill = sine[(x * 94 + y * 156) & 1023] * 0.04 + sine[(x * 256 - y * 128) & 1023] * 0.033;
        const streak =
          sine[(x * 34 + Math.round(65 * sine[(x * 9 + y * 3) & 1023])) & 1023] * 0.025 +
          sine[(x * 81 - y * 2) & 1023] * 0.041;
        const light = 1 + fibre + twill + streak;
        pixels.data[idx] = (199 + 30 * t) * light;
        pixels.data[idx + 1] = (11 + 14 * t) * light;
        pixels.data[idx + 2] = (51 - 5 * t) * light;
        pixels.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    // Fine breaks in the thread catch light along the warp.
    for (let i = 0; i < 8600; i++) {
      const x = random() * w,
        y = random() * h;
      ctx.fillStyle = random() > 0.5 ? 'rgba(255,155,122,.092)' : 'rgba(49,2,26,.125)';
      ctx.fillRect(x, y, 0.48 + random() * 1.12, 2 + random() ** 2 * 52);
    }
    // Piping and two lines of needlework follow every scallop.
    const band = (y, height, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, h - y, w, height);
    };
    band(36, 36, 'rgba(70,0,33,.4)');
    band(38, 2, '#650d27');
    band(36, 2, '#ff7863');
    band(32, 1, '#9a1025');
    band(10, 2, '#f2634d');
    band(8, 7, '#800c28');
    band(4, 3, '#ef3935');
    ctx.lineCap = 'round';
    for (let i = 0; i < 220; i++) {
      const x = (i * w) / 220;
      ctx.strokeStyle = '#560821';
      ctx.lineWidth = 4.3;
      ctx.beginPath();
      ctx.moveTo(x, h - 20);
      ctx.lineTo(x + 5.3, h - 24);
      ctx.stroke();
      ctx.strokeStyle = '#ff8768';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, h - 21);
      ctx.lineTo(x + 5.3, h - 25);
      ctx.stroke();
    }
  });
  fabric.flipY = false;
  fabric.anisotropy = Math.min(8, anisotropy);
  // Collar rings share the weave, using a tighter portion of the swatch.
  const collar = fabric.clone();
  collar.repeat.set(0.98, 0.32);
  collar.offset.set(0.006, 0.32);
  const instances = new Map();
  return function outfit(mesh, id) {
    const lining = id === 5;
    const scarf = mesh.name.includes('hood');
    const key = scarf ? 'Cowl' + id : lining ? 'Lining' : 'Mantle';
    if (!instances.has(key)) {
      const mat = mesh.material.clone();
      mat.name = 'MAT_Carmine_' + key;
      mat.map = scarf ? collar : fabric;
      mat.bumpMap = mat.map;
      mat.bumpScale = lining ? 0.012 : 0.052;
      mat.color.set(lining ? 0x8517b4 : scarf && id === 4 ? 0xcaa7cd : 0xffffff);
      mat.roughness = lining ? 0.84 : scarf ? 0.74 : 0.77;
      mat.metalness = 0;
      mat.vertexColors = true;
      if (mat.isMeshPhysicalMaterial) {
        mat.sheen = lining ? 0.17 : 0.8;
        mat.sheenColor.set(lining ? 0x941436 : 0xff6374);
        mat.sheenRoughness = 0.58;
        mat.specularIntensity = 0.28;
      }
      // A soft, dyed rim makes the nap visible under the cool arena backlight.
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float nap = pow(1.0 - clamp(dot(normalize(vViewPosition),normal),0.,1.), 3.);
          outgoingLight += nap * (diffuseColor.rgb * vec3(.66, .32, .41) + vec3(.075,.012,.015));
          #include <opaque_fragment>
        `,
        );
      };
      instances.set(key, mat);
    }
    return instances.get(key);
  };
}
