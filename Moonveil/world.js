'use strict';
async function makeWorld(canvas) {
  const T = THREE,
    PI = Math.PI,
    TAU = 2 * PI,
    V = (...a) => new T.Vector3(...a);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.1, 110);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  scene.fog = new T.Fog(0x2d567b, 20, 53);
  let seed = 254;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const place = (parent, o, x = 0, y = 0, z = 0) => {
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  };
  const group = (...a) => place(a[0], new T.Group(), ...a.slice(1));
  const mats = new Map();
  function material(color) {
    if (typeof color === 'object') return color;
    if (!mats.has(color))
      mats.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.69, flatShading: true, side: T.DoubleSide }),
      );
    return mats.get(color);
  }
  const lit = (color, opt = {}) => new T.MeshBasicMaterial({ color, side: T.DoubleSide, ...opt });
  const mesh = (g, geo, c, ...p) => place(g, new T.Mesh(geo, material(c)), ...p);
  const sphere = new T.SphereGeometry(1, 16, 12),
    gem = new T.OctahedronGeometry(1);
  function oval(g, c, x, y, z, w, h = w, d = w, geo = sphere) {
    const o = mesh(g, geo, c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  const jewel = (g, c, x, y, z, w, h = w, d = w) => oval(g, c, x, y, z, w, h, d, gem);
  function cyl(g, c, x, y, z, r, R, h, n = 12) {
    return mesh(g, new T.CylinderGeometry(r, R, h, n), c, x, y, z);
  }
  function bar(g, c, a, b, r, s = r, n = 7) {
    const v = V(...a),
      w = V(...b),
      l = w.clone().sub(v);
    const m = cyl(g, c, ...v.lerp(w, 0.5).toArray(), s, r, l.length(), n);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), l.normalize());
    return m;
  }
  function line(g, c, pts, r, n = 20) {
    return mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => V(...a))), n, r, 5), c);
  }
  function ring(g, c, x, y, z, r, w, vertical = false) {
    const m = mesh(g, new T.TorusGeometry(r, w, 5, 80), c, x, y, z);
    if (!vertical) m.rotation.x = PI / 2;
    return m;
  }
  // Bake static geometry once to keep large clusters of foliage and masonry cheap.
  function bake(root) {
    root.updateWorldMatrix(true, true);
    const inv = root.matrixWorld.clone().invert(),
      batches = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.deleteAttribute('uv');
      geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      const key = o.material;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(geo);
    });
    root.clear();
    for (const [mat, geos] of batches) mesh(root, T.mergeGeometries(geos), mat);
  }
  function drawTex(w, h, fn) {
    const a = document.createElement('canvas');
    a.width = w;
    a.height = h;
    fn(a.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(a);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  const halo = drawTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [x, a] of [
      [0, 1],
      [0.08, 0.76],
      [0.25, 0.32],
      [0.6, 0.073],
      [1, 0],
    ])
      g.addColorStop(x, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function glow(g, color, x, y, z, size, alpha = 0.6) {
    const s = place(
      g,
      new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color,
          opacity: alpha,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      x,
      y,
      z,
    );
    s.scale.setScalar(size);
    return s;
  }
  function sky(aspect) {
    return drawTex(Math.round(1080 * aspect), 1080, (c, w, h) => {
      c.translate(w / 2, 424);
      const g = c.createRadialGradient(0, 5, 30, 0, 0, 670);
      ['#c7fffa', '#69cbe6', '#4178ad', '#193868', '#0c1737', '#080d23'].forEach((s, i) =>
        g.addColorStop(i / 5, s),
      );
      c.fillStyle = g;
      c.fillRect(-w / 2, -424, w, h);
      for (let i = 0; i < 3600; i++) {
        const x = (rand() - 0.5) * w,
          y = rand() * 780 - 399,
          r = rand() ** 4 * 1.9;
        c.fillStyle = 'rgba(203,244,255,' + rand() + ')';
        c.fillRect(x, y, r, r);
        if (r > 1.5) {
          c.fillRect(x - 3, y + 0.5, 7, 0.6);
          c.fillRect(x + 0.5, y - 4, 0.6, 9);
        }
      }
      function arc(r, a = 0, t = TAU) {
        c.beginPath();
        c.arc(0, 0, r, a, t);
        c.stroke();
      }
      c.strokeStyle = '#fff8ce96';
      c.lineWidth = 1.2;
      arc(152);
      arc(158, -2.95, -0.2);
      arc(198, -2.73, -0.41);
      arc(199, 0.42, 2.72);
      for (let i = 0; i < 64; i++) {
        c.rotate(PI / 32);
        if (i % 8 === 0) {
          c.fillStyle = '#fff6c9';
          c.beginPath();
          c.moveTo(0, 134);
          c.lineTo(5, 152);
          c.lineTo(0, 176);
          c.lineTo(-5, 152);
          c.fill();
        } else arc(160, 0, 0.012);
      }
      c.save();
      c.beginPath();
      c.arc(0, 0, 126, 0, TAU);
      c.clip();
      const moon = c.createLinearGradient(0, -120, 0, 125);
      moon.addColorStop(0, '#fffede');
      moon.addColorStop(0.67, '#bbffff');
      moon.addColorStop(1, '#87e0f3');
      c.fillStyle = moon;
      c.fillRect(-128, -128, 256, 256);
      for (let i = 0; i < 160; i++) {
        c.fillStyle = 'rgba(89,187,218,' + rand() * 0.075 + ')';
        c.beginPath();
        c.arc(rand() * 250 - 125, rand() * 250 - 125, rand() * 22, 0, TAU);
        c.fill();
      }
      c.restore();
      for (let i = 0; i < 200; i++) {
        const x = rand() * w - w / 2,
          y = rand() * 350 + 45;
        c.fillStyle = 'rgba(153,221,241,' + rand() * 0.09 + ')';
        c.beginPath();
        c.ellipse(x, y, rand() * 210, rand() * 11, -0.045, 0, TAU);
        c.fill();
      }
    });
  }
  place(scene, new T.HemisphereLight(0xe1efff, 0x8179a0, 1.54));
  place(scene, new T.DirectionalLight(0xffedde, 2.12), -5, 10, 5);
  place(scene, new T.DirectionalLight(0x76efff, 3.3), 3, 5, -8);
  const env = group(scene),
    gold = 0xb88646,
    stone = 0x233757,
    edge = 0x405879,
    ink = 0x101a33;
  const blue = lit(0xa8fffd),
    lamp = lit(0xffefae),
    trim = lit(0xe1b574);
  function ground(c, w, h) {
    c.translate(w / 2, h / 2);
    c.scale(w / 20, w / 20);
    const seg = (r, R, a, t) => {
      c.beginPath();
      c.arc(0, 0, R, a, t);
      c.arc(0, 0, r, t, a, true);
      c.closePath();
    };
    c.fillStyle = '#081830';
    c.fillRect(-10, -10, 20, 20);
    let r = 0.01;
    for (const [k, R] of [1.45, 2.2, 3.54, 4.74, 5.94, 7.25, 8.23, 8.81, 9.44].entries()) {
      const n = [1, 12, 16, 20, 24, 30, 36, 44, 48][k];
      for (let i = 0; i < n; i++) {
        const a = ((i + k * 0.43) * TAU) / n;
        seg(r, R - 0.021, a, a + TAU / n - 0.004);
        const l = (k === 7 ? 11 : k === 8 ? 20 : 14) + rand() * 5;
        c.fillStyle = 'hsl(' + (207 + rand() * 10) + ' 47% ' + l + '%)';
        c.fill();
        c.lineWidth = 0.018;
        c.strokeStyle = '#8fdcea38';
        c.stroke();
      }
      r = R;
    }
    for (let i = 0; i < 30000; i++) {
      const x = rand() * 20 - 10,
        y = rand() * 20 - 10;
      c.fillStyle = rand() < 0.5 ? '#0f1a3624' : '#b1d7fc0e';
      c.fillRect(x, y, rand() ** 5 * 0.22 + 0.01, rand() * 0.033);
    }
    function stroke(r, w, col) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    const brass = '#daa969',
      light = '#92e3e1',
      faint = '#69c1cf8e';
    for (const r of [1.35, 1.45, 2.19, 5.9, 8.23, 8.78, 9.36]) stroke(r, 0.026, brass);
    for (const r of [1.26, 2.09, 5.82, 6.04, 8.31, 8.69]) stroke(r, 0.016, light);
    function path(arr, col, w = 0.021) {
      c.beginPath();
      for (const [x, y] of arr) c.lineTo(x, y);
      c.closePath();
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
    }
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      path(
        [
          [-0.18, 1.8],
          [0, 1.54],
          [0.18, 1.8],
          [0, 2.07],
        ],
        brass,
      );
      path(
        [
          [0, 2.26],
          [0.42, 3.72],
          [0, i % 2 ? 4.88 : 5.78],
          [-0.42, 3.72],
        ],
        faint,
      );
      path(
        [
          [0, 5.48],
          [0.11, 5.72],
          [0, 5.86],
          [-0.11, 5.72],
        ],
        brass,
      );
      path(
        [
          [-1.1, 8.41],
          [0, 8.58],
          [1.1, 8.41],
          [0, 8.34],
        ],
        brass,
      );
      path(
        [
          [0, 8.08],
          [0.24, 8.49],
          [0, 8.91],
          [-0.24, 8.49],
        ],
        light,
        0.045,
      );
      if (i % 3 === 0)
        path(
          [
            [0, 0.12],
            [0.24, 0.58],
            [0, 1.25],
            [-0.24, 0.58],
          ],
          light,
          0.04,
        );
      for (let j = -4; j <= 4; j++) {
        c.fillStyle = faint;
        c.fillRect(j * 0.16, 6.08, 0.022, j === 0 ? 0.23 : 0.092);
      }
    }
  }
  const floor = new T.MeshStandardMaterial({ map: drawTex(2048, 2048, ground), roughness: 0.81 });
  floor.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  mesh(scene, new T.CircleGeometry(9.43, 128), floor).rotation.x = -PI / 2;
  cyl(env, stone, 0, -0.66, 0, 9.43, 9, 1.3, 96);
  ring(env, gold, 0, -0.11, 0, 9.4, 0.068);
  ring(env, blue, 0, -0.34, 0, 9.32, 0.027);
  const ruins = group(scene);
  function pillar(g, x, z, h, s = 1, short = false) {
    const q = group(g, x, 0, z);
    q.scale.set(s, 1, s);
    cyl(q, stone, 0, h / 2 - 2, 0, 0.44, 0.62, h + 4, 8);
    for (const y of [0, 0.3, h - 1, h - 0.69, h])
      cyl(q, y === h - 0.69 ? gold : edge, 0, y, 0, 0.68, 0.74, 0.18, 8);
    for (const x of [-0.39, 0.39]) cyl(q, edge, x, h / 2, 0.35, 0.089, 0.13, h, 6);
    cyl(q, ink, 0, h + (short ? 0.22 : 1.8), 0, 0.018, 0.69, short ? 0.49 : 3.5, 8);
    jewel(q, trim, 0, h + (short ? 0.46 : 3.42), 0, 0.12, 0.44, 0.12);
  }
  function arch(ruins, x, z, w, h) {
    for (const s of [-1, 1]) {
      const pts = [
        [s * w * 0.5, h - 4],
        [s * w * 0.474, h - 2.1],
        [s * w * 0.32, h - 0.44],
        [0, h + 1.13],
      ];
      for (const [off, r, col] of [
        [0, 0.48, stone],
        [-0.52, 0.093, edge],
        [-0.74, 0.055, gold],
      ]) {
        line(
          ruins,
          col,
          pts.map(([a, b]) => [x + a, b + off, z]),
          r,
          13,
        );
      }
      bar(ruins, stone, [x + s * w * 0.5, -5, z], [x + s * w * 0.5, h - 3, z], 0.48);
    }
    jewel(ruins, gold, x, h + 0.92, z, 0.42, 0.93, 0.42);
  }
  // A continuous gallery outside the longest camera boom keeps the arena open at every bearing.
  const bays = 18,
    radius = 22,
    arc = TAU / bays,
    span = 2 * radius * Math.sin(arc / 2);
  for (let i = 0; i < bays; i++) {
    const a = 0.35 + i * arc;
    const bay = group(ruins);
    bay.rotation.y = -a;
    const z = -radius * Math.cos(arc / 2);
    pillar(bay, span / 2, z, 7.1, 1.42);
    if (i !== 0) arch(bay, 0, z, span, 8.5);
    for (const dx of [-0.74, 0, 0.74]) {
      const x = span / 2 + dx,
        y = dx ? 5.68 : 4.47;
      bar(bay, gold, [x, 9, z + 1.03], [x, y, z + 1.03], 0.026);
      jewel(bay, gold, x, y, z + 1.03, 0.23, 0.63, 0.22);
      jewel(bay, lamp, x, y, z + 1.2, 0.172, 0.47, 0.166);
      const pos = V(x, y, z + 1.39).applyQuaternion(bay.quaternion);
      glow(scene, 0xffba4c, pos.x, pos.y, pos.z, 3.54, 0.83);
    }
    for (let j = 0; j < 7; j++) {
      const x = rand() * 15 - 7.5,
        depth = -31 - rand() * 13,
        h = rand() * 10 + (i === 0 ? -8 : 0);
      cyl(bay, ink, x, h / 2 - 12, depth, 0.76, 1.91, h + 24, 7);
      cyl(bay, stone, x, h + 1.7, depth, 0.01, 1.1, 4.65, 7);
    }
  }
  bake(ruins);
  const lanterns = [];
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * TAU) / 12;
    const o = group(scene, Math.sin(a) * 9.62, 0, -Math.cos(a) * 9.62);
    lanterns.push(o);
    const base = group(o);
    pillar(base, 0, 0, 1.13, 0.87, true);
    jewel(base, lamp, 0, 1.86, 0, 0.21, 0.51, 0.21);
    bake(base);
    glow(o, 0xffad41, 0, 2, 0, 2.25, 0.88);
  }
  const litPink = lit(0xff8eac);
  const leafColors = [0x164e61, 0x26787e, 0x163354, 0x47a89d, 0x285071];
  for (let i = 0; i < 2100; i++) {
    const a = rand() * TAU,
      r = 9.19 + rand() * 2.13,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const h = (0.09 + rand() ** 2 * 0.64) * (z > 4 ? 0.56 : 1);
    const o = jewel(env, pick(leafColors), x, h * 0.27 - 0.095, z, 0.065 + rand() * 0.1, h, 0.064);
    o.rotation.set(rand() - 0.5, a, rand() * 1.8 - 0.9);
    if (i % 7 === 0) {
      const color = pick([blue, blue, trim, litPink]);
      bar(env, 0x35838b, [x, 0, z], [x, h + 0.08, z], 0.012);
      jewel(env, color, x, h + 0.1, z, 0.065, 0.146, 0.065).rotation.z = rand() - 0.5;
      if (i % 4 === 0) glow(scene, color.color, x, h + 0.12, z, 0.92);
    }
  }
  bake(env);
  const motes = [];
  for (let i = 0; i < 650; i++) motes.push(rand() * 40 - 20, rand() * 14 - 2, rand() * 26 - 19);
  const dust = new T.BufferGeometry();
  dust.setAttribute('position', new T.Float32BufferAttribute(motes, 3));
  const stars = place(
    scene,
    new T.Points(
      dust,
      new T.PointsMaterial({
        color: 0xffedb8,
        size: 0.155,
        map: halo,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  );

  const ember = lit(0xff593b),
    ivory = lit(0xfff8e9),
    ice = lit(0xd7fbff);
  const vellum = new T.MeshStandardMaterial({ color: 0xf2e6dd, roughness: 0.7, emissive: 0x382d2c });
  const wire = lit(0x151721),
    brass = new T.MeshStandardMaterial({ color: 0xe3b078, roughness: 0.38, metalness: 0.24 });
  const white = lit(0xfff6eb);
  function base(width, color) {
    const root = group(scene);
    const shade = flat(
      scene,
      new T.PlaneGeometry(width, width * 0.76),
      lit(0x05050f, { map: halo, transparent: true, depthWrite: false }),
    );
    const lamp = place(scene, new T.PointLight(color, 1.5, 3.6));
    return {
      root,
      placeAt(a, intensity) {
        root.visible = shade.visible = a.hp > 0;
        root.position.set(a.x, a.y, a.z);
        shade.position.set(a.x, 0.021, a.z);
        shade.material.opacity = 0.96 - 0.133 * a.y;
        lamp.position.set(a.x, 0.43, a.z + 0.33);
        lamp.intensity = a.hp ? intensity : 0;
      },
    };
  }

  // Use the source skeleton, including the eleven weighted cloak panels.
  const hero = base(2.82, 0xff5348);
  const bytes = Uint8Array.from(atob(HORNET_GLB), (c) => c.charCodeAt(0));
  const gltf = await new T.GLTFLoader().parseAsync(bytes.buffer, '');
  const model = place(hero.root, gltf.scene);
  const bones = {},
    surfaces = new Set(),
    skin = [];
  const fabric = makeFabric(T, drawTex, renderer.capabilities.getMaxAnisotropy());
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (o.isBone) {
      const rest = o.getWorldQuaternion(new T.Quaternion());
      bones[o.name.replaceAll('.', '')] = {
        o,
        rest,
        inverse: rest.clone().invert(),
        local: o.quaternion.clone(),
      };
    }
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false;
    skin.push(o);
    const id = Number.parseInt(o.material.name);
    const cloth = id >= 4 && id <= 6;
    if (cloth) o.material = fabric(o, id);
    const m = o.material;
    if (surfaces.has(m)) return;
    surfaces.add(m);
    if (!cloth) {
      m.color.set({ 1: 0xfff2e3, 2: 0x05030a, 3: 0x100c1a, 7: 0xc4ceda, 8: 0xf5e6c6, 9: 0xffedce }[id]);
      m.roughness = 0.62;
      m.metalness = 0;
    }
    m.emissive.set(id === 9 ? 0xffc69b : id === 7 || id === 8 ? 0x696468 : 0);
    m.emissiveIntensity = 1;
    m.userData.base = m.emissive.clone();
  });
  const silhouette = lit(0x86d7eb, { depthFunc: T.GreaterDepth, depthWrite: false });
  for (const source of skin) {
    const copy = new T.SkinnedMesh(source.geometry, silhouette);
    copy.bind(source.skeleton, source.bindMatrix);
    copy.frustumCulled = false;
    copy.renderOrder = -1;
    source.add(copy);
  }
  const mixer = new T.AnimationMixer(model);
  mixer.clipAction(gltf.animations.find((a) => a.name.endsWith('_Idle'))).play();
  const identity = new T.Quaternion(),
    rot = new T.Quaternion(),
    euler = new T.Euler();
  function bend(name, x, y = 0, z = 0) {
    const { o, inverse, rest } = bones[name];
    rot.setFromEuler(euler.set(x, y, z, 'YXZ'));
    o.quaternion.multiply(inverse).multiply(rot).multiply(rest);
  }
  function animateHornet(p, t) {
    for (const b of Object.values(bones)) b.o.quaternion.copy(b.local);
    mixer.setTime(t);
    hero.placeAt(p, p.heal ? 7 : 0.75);
    const turn = Math.atan2(p.face.x, p.face.z);
    const spin = p.swing ? 1 - p.swing / 0.225 : 0;
    const drive = Math.sin(spin * PI),
      cut = (p.combo % 2 ? -1 : 1) * Math.sin(2 * PI * spin);
    const running = p.moving && !p.heal && !p.dash && !p.y;
    const stride = running ? Math.sin(t * 16) : 0;
    const gait = stride * (p.advance || 0),
      stepSide = stride * (p.strafe || 0);
    const lean = p.dash ? 0.69 : p.heal ? 0.35 : running ? 0.225 : p.y ? 0.15 : 0.01;
    const yaw = turn - 0.32 + cut * 0.44;
    hero.root.rotation.y = yaw;
    model.scale.setScalar(0.674);
    model.position.y = running ? 0.09 * Math.abs(stride) : 0;
    bend('chest', lean + drive * 0.23, 0, -0.065 * drive);
    bend('mask', -0.164 - lean * 0.38, turn - yaw, cut * 0.145);
    bend('femurL', p.y ? -0.92 : gait * 0.69, 0, stepSide * 0.52);
    bend('femurR', p.y ? 0.61 : -gait * 0.69, 0, -stepSide * 0.52);
    bend('tibiaL', p.y ? 0.98 : Math.max(0, -gait) * 0.77);
    bend('tibiaR', p.y ? 0.48 : Math.max(0, gait) * 0.77);
    bend(
      'train',
      -(p.dash ? 0.86 : running ? 0.57 : p.y ? 0.42 : 0.045) - 0.12 * Math.sin(8 * t),
      cut * 0.55,
    );
    bend('foldL', -0.22 * drive, cut * 0.29, 0.09 * drive);
    bend('foldR', -0.22 * drive, cut * 0.29, -0.09 * drive);
    bend('humerusL', 0.43 * drive + gait * 0.33);
    bend('humerusR', -0.48 * drive - 0.11, -0.1 * drive);
    bend('radiusR', -0.12 * drive, 0.16 * drive);
    bend('spindle', 0, turn - yaw - 2.11, 0);
    if (p.swing) {
      // The local Y axis of the exported spindle bone runs from hand to tip.
      // Transform the attack direction through the animated arm before aiming it.
      const joint = bones.spindle.o;
      const hand = joint.getWorldPosition(V());
      const direction = turn + (p.dive ? 0 : (p.combo % 2 ? -1 : 1) * (1.12 - 2.24 * spin));
      const pitch = p.dive ? 1.14 : 0.31 * cut - 0.09;
      const end = hand.add(
        V(Math.sin(direction) * Math.cos(pitch), -Math.sin(pitch), Math.cos(direction) * Math.cos(pitch)),
      );
      const local = joint.parent.worldToLocal(end).sub(joint.position).normalize();
      const axis = V(0, 1, 0).applyQuaternion(joint.quaternion);
      joint.quaternion.premultiply(
        rot.setFromUnitVectors(axis, local).slerp(identity, 1 - Math.min(1, drive * 2.7)),
      );
    }
    const flash = p.inv > 0 && !p.dash && Math.sin(t * 32) > 0;
    for (const m of surfaces) m.emissive.copy(m.userData.base).addScalar(flash ? 0.33 : 0);
  }

  // The floating figure is built in layers from the supplied frontal reference.
  // A tapered sweep gives the crown, silk filaments and crossed limbs curved profiles.
  function sweep(g, mat, knots, depth = 1, segments = 26, sides = 9) {
    const path = new T.CatmullRomCurve3(knots.map(([x, y, z]) => V(x, y, z)));
    const radii = new T.CatmullRomCurve3(knots.map((v, i) => V(i, v[3], 0)));
    const points = [],
      indices = [];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments,
        center = path.getPoint(u),
        tangent = path.getTangent(u);
      const right = V(tangent.y, -tangent.x, 0).normalize(),
        back = right.clone().cross(tangent);
      const r = Math.max(0.0001, radii.getPoint(u).y);
      for (let j = 0; j < sides; j++) {
        const a = (j * TAU) / sides;
        const p = center
          .clone()
          .addScaledVector(right, r * Math.cos(a))
          .addScaledVector(back, r * depth * Math.sin(a));
        points.push(p.x, p.y, p.z);
        const k = i * sides + j,
          l = i * sides + ((j + 1) % sides);
        if (i < segments) indices.push(k, k + sides, l, l, k + sides, l + sides);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    if (mat.vertexColors) {
      const colors = [];
      for (let i = 0; i <= segments; i++) {
        const u = i / segments,
          alpha = 1 - Math.pow(u, 1.65);
        for (let j = 0; j < sides; j++) colors.push(1, 1, 1, alpha);
      }
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
    }
    return mesh(g, geo, mat);
  }
  function needle(g, accent = brass) {
    for (const s of [-1, 1]) {
      const points = [
        [0, 0.735, 0, 0.012],
        [s * 0.092, 0.56, 0, 0.031],
        [s * 0.074, 0.37, 0, 0.033],
        [0, 0.248, 0, 0.048],
      ];
      sweep(g, wire, points, 1, 14);
      sweep(
        g,
        accent,
        points.map(([x, y, z, r]) => [x, y, z + 0.029, r * 0.81]),
        1,
        14,
      );
    }
    cyl(g, wire, 0, -0.238, 0, 0.051, 0.003, 0.991, 8);
    cyl(g, accent, 0, -0.216, 0.023, 0.029, 0, 0.973, 8);
    oval(g, wire, 0, 0.207, 0, 0.062, 0.071, 0.061);
    oval(g, accent, 0, 0.207, 0.043, 0.035);
  }
  const mother = base(4.4, 0xffedd3),
    float = group(mother.root),
    idol = group(float);
  const fans = [],
    needles = [],
    arms = [];
  // The lower pearl, neck, black diamond face and alabaster hood.
  sweep(
    idol,
    vellum,
    [
      [0, 1.47, 0, 0.01],
      [0, 1.54, 0, 0.26],
      [0, 1.88, 0, 0.443],
      [0, 2.15, 0, 0.36],
      [0, 2.44, 0, 0.093],
      [0, 2.71, 0, 0.153],
      [0, 3.14, 0, 0.265],
      [0, 3.42, 0, 0.164],
    ],
    0.91,
    46,
    36,
  );
  sweep(
    idol,
    vellum,
    [
      [-0.329, 3.225, 0.145, 0.006],
      [-0.153, 3.517, 0.235, 0.118],
      [0, 3.604, 0.235, 0.147],
      [0.153, 3.517, 0.235, 0.118],
      [0.329, 3.225, 0.145, 0.006],
    ],
    1.03,
    32,
    20,
  );
  sweep(
    idol,
    wire,
    [
      [0, 3.03, 0.083, 0.02],
      [0, 3.29, 0.1, 0.247],
      [0, 3.54, 0.1, 0.056],
    ],
    0.98,
    14,
    4,
  );
  for (const s of [-1, 1]) {
    const mirror = (rows) => rows.map(([x, y, z, w]) => [x * s, y, z, w]);
    const edge = mirror([
      [0.36, 3.23, 0.035, 0.006],
      [0.203, 3.45, 0.145, 0.134],
      [0.068, 3.61, 0.125, 0.163],
      [0, 3.75, 0.025, 0.01],
    ]);
    sweep(idol, vellum, edge, 1.12);
    sweep(
      idol,
      white,
      mirror([
        [0.283, 3.24, 0.29, 0.004],
        [0.391, 3.53, 0.28, 0.03],
        [0.333, 3.81, 0.25, 0.039],
        [0.071, 4.073, 0.2, 0.043],
        [0.016, 4.96, 0.1, 0.002],
      ]),
    );
    sweep(
      idol,
      vellum,
      mirror([
        [0.023, 3.99, 0.196, 0.026],
        [0.099, 4.069, 0.18, 0.065],
        [0.065, 4.25, 0.165, 0.041],
        [0.02, 4.96, 0.1, 0.001],
      ]),
      0.91,
    );
    sweep(
      idol,
      wire,
      mirror([
        [0.028, 4.01, 0.235, 0.011],
        [0.019, 4.53, 0.191, 0.009],
        [0.02, 4.96, 0.1, 0.001],
      ]),
    );
    // Segmented shell edge and side prongs.
    line(
      idol,
      wire,
      mirror([
        [0.17, 3.22, 0.232],
        [0.12, 3.02, 0.2],
        [0.22, 2.71, 0.124],
        [0.33, 2.4, 0],
        [0.091, 2.65, 0.173],
        [0.057, 2.44, 0.08],
        [0.351, 2.165, 0.117],
        [0.428, 1.82, 0.094],
        [0.284, 1.55, 0.074],
        [0, 1.473, 0.055],
      ]),
      0.015,
      44,
    );
    const side = mirror([
      [0, 1.04, 0.11, 0.048],
      [0.316, 1.38, 0.113, 0.036],
      [0.477, 1.75, 0.129, 0.028],
      [0.5, 2.131, 0.149, 0.064],
      [0.467, 2.299, 0.163, 0.003],
    ]);
    sweep(idol, wire, side);
    sweep(
      idol,
      brass,
      side.map(([x, y, z, r]) => [x, y, z + 0.034, r * 0.67]),
    );
    line(
      idol,
      wire,
      mirror([
        [0.49, 1.89, 0.2],
        [0.5, 2.06, 0.224],
        [0.493, 2.21, 0.2],
      ]),
      0.012,
    );
    const arm = group(float, s * 0.29, 3.06, 0.252);
    arms.push({ s, arm });
    const cross = mirror([
      [0, 0, 0, 0.073],
      [0.06, -0.309, 0.037, 0.04],
      [0.033, -0.632, 0.065, 0.054],
      [-0.197, -0.428, 0.123, 0.085],
      [-0.526, -0.122, 0.16, 0.043],
      [-0.642, -0.045, 0.16, 0.016],
    ]);
    sweep(arm, wire, cross, 1, 36);
    sweep(
      arm,
      brass,
      cross.slice(2).map(([x, y, z, r]) => [x, y, z + 0.056, r * 0.81]),
      1,
      25,
    );
    for (let j = -1; j <= 1; j++)
      sweep(
        arm,
        wire,
        mirror([
          [-0.52, -0.124, 0.187, 0.026],
          [-0.62, -0.073 + 0.05 * j, 0.15, 0.017],
          [-0.678, -0.057 + 0.08 * j, 0.105, 0.003],
        ]),
        1,
        8,
      );
    bake(arm);
  }
  jewel(idol, wire, 0, 1.033, 0.1, 0.119, 0.142, 0.097);
  cyl(idol, wire, 0, 0.57, 0.1, 0.072, 0.002, 0.913, 12);
  cyl(idol, brass, 0, 0.586, 0.135, 0.042, 0, 0.846, 9);
  bake(idol);
  const veilMaterials = [0xfff7e5, 0xffefd9, 0xffe5ce, 0xfff8f3].map((c, i) =>
    lit(c, { transparent: true, opacity: 0.6 - i * 0.081, depthWrite: false, vertexColors: true }),
  );
  const hairline = lit(0xfff7ee, { transparent: true, opacity: 0.58, depthWrite: false, vertexColors: true });
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const fan = group(float, s * 0.126, 3.51, -0.11 - j * 0.068);
      fans.push({ fan, s, j });
      for (let k = 0; k < 4; k++) {
        const v = (j * 4 + k) / 11;
        const spread = 0.57 + 3.37 * v;
        const endY = -3.35 + 1.62 * v ** 3 + 0.29 * Math.sin(k * 3 + j);
        const z = -0.48 - v * 0.78 + Math.cos(k * 4 + j) * 0.36;
        const knots = [
          [0, 0, 0, 0.043],
          [s * (0.26 + 0.36 * v), -0.338, -0.135, 0.19],
          [s * spread * 0.61, -1.26 + v * 0.56, z * 0.61, 0.156],
          [s * spread * 0.91, endY * 0.758, z, 0.082],
          [s * spread, endY, z + 0.06, 0.001],
        ];
        sweep(fan, veilMaterials[(k + j) % 4], knots, 0.52, 28, 8);
        for (const q of [-2, -1, 1, 2]) {
          const strand = knots.map(([x, y, d, w], o) => [
            x + q * w * 0.92,
            y + 0.013 * q * o,
            d + 0.09 + 0.025 * q,
            o === 4 ? 0.0002 : 0.007,
          ]);
          sweep(fan, hairline, strand, 1, 18, 4);
        }
      }
      bake(fan);
      const n = group(float);
      needle(n);
      bake(n);
      needles.push({ n, s, j });
    }
  }
  const aura = glow(float, 0xffdfb7, 0, 3.42, -0.44, 5.76, 0.74);
  const corona = glow(float, 0xffefdb, 0, 3.72, 0.31, 2.35, 0.36);
  mother.root.traverse((o) => {
    if (o.isMesh) o.renderOrder = -2;
  });
  function animateMother(b, t) {
    const wind = ['sweep', 'rush', 'petals'].includes(b.state),
      u = 1 - b.t / b.duration;
    const charge = b.state === 'charge',
      spin = b.state === 'spin',
      awaken = b.state === 'rage',
      rage = b.phase === 2;
    mother.placeAt(b, wind ? 9 : 3);
    const sway = Math.sin(t * 2.46);
    float.position.y = 0.12 + sway * 0.09 + (wind ? 0.18 * u : 0);
    float.rotation.y = Math.atan2(b.face.x, b.face.z) + (spin ? TAU * u : 0);
    float.rotation.x = charge ? 0.26 : wind ? -0.075 : -0.04;
    float.rotation.z = charge ? -0.12 : 0.025 * Math.sin(1.66 * t);
    for (const { arm, s } of arms)
      arm.rotation.z = s * (wind ? u * 1.25 : spin ? 1.28 : awaken ? Math.sin(u * PI) * 1.71 : 0);
    for (const { fan, s, j } of fans) {
      fan.rotation.z = s * (0.052 * Math.sin(t * 2.4 - j * 0.66) + (wind ? 0.22 * u : rage ? 0.12 : 0));
      fan.rotation.y = s * (0.113 * Math.cos(t * 1.94 + j) + 0.12);
    }
    for (const { n, s, j } of needles) {
      const drum = t * 2.5 + j * 1.3;
      n.position.set(
        s * (1.59 + j * 0.586 + 0.06 * Math.sin(drum)),
        3.56 + 0.13 * Math.sin(drum) + 0.11 * j,
        0.18 - 0.128 * j,
      );
      n.rotation.z = -s * (0.547 + 0.052 * Math.sin(drum));
      if (wind || charge) {
        const a = charge ? 1 : u;
        n.rotation.z += a * (b.state === 'petals' ? s * (1.7 + j * 0.61) : s * 0.53);
        n.position.y -= a * 0.85;
      }
      n.rotation.x = wind && b.state === 'rush' ? -u * 1.38 : charge ? -1.38 : 0;
      if (rage) n.position.y += 0.192 * Math.cos(drum * 1.62);
    }
    corona.material.opacity = b.flash ? 0.45 : wind ? 0.25 : 0.09;
    aura.material.opacity = 0.35 + 0.056 * sway;
    aura.material.color.set(rage ? 0xffab71 : 0xffefdd);
    vellum.emissive.set(b.flash ? 0xff9272 : rage ? 0x684634 : 0x382d2c);
  }
  function pose(s, t) {
    animateHornet(s.p, t);
    animateMother(s.b, t);
  }

  const glass = (c, a) => lit(c, { transparent: true, opacity: a, depthWrite: false });
  const tell = group(scene),
    lane = group(tell),
    circle = group(tell),
    spokes = group(tell);
  const danger = glass(0xff284e, 0.33),
    border = glass(0xff7858, 0.92);
  function flat(g, geo, c, x = 0, y = 0, z = 0) {
    const o = mesh(g, geo, c, x, y, z);
    o.rotation.x = -PI / 2;
    return o;
  }
  flat(lane, new T.PlaneGeometry(2.72, 1), danger, 0, 0, 0.5);
  for (const x of [-1.36, 1.36]) flat(lane, new T.PlaneGeometry(0.062, 1), border, x, 0.002, 0.5);
  flat(circle, new T.CircleGeometry(1, 80), danger);
  flat(circle, new T.RingGeometry(0.974, 1, 80), border, 0, 0.004);
  const progress = flat(circle, new T.RingGeometry(0.988, 1, 80), border, 0, 0.009);
  for (let i = 0; i < 12; i++) {
    const ray = group(spokes);
    ray.rotation.y = (TAU * i) / 12;
    flat(ray, new T.PlaneGeometry(0.11, 6), border, 0, 0, 3);
  }
  const wave = group(scene);
  flat(wave, new T.RingGeometry(0.92, 1.04, 128), glass(0xff424d, 0.48));
  flat(wave, new T.RingGeometry(0.99, 1.016, 128), glass(0xffca82, 0.97), 0, 0.027);

  mesh(wave, new T.CylinderGeometry(1, 1, 0.27, 96, 1, true), glass(0xff5461, 0.33), 0, 0.135, 0);
  const pulse = ring(scene, glass(0x5fffff, 0.79), 0, 0, 0, 0.88, 0.032);
  const bullets = Array.from({ length: 12 }, () => {
    const o = group(scene);
    const dart = group(o);
    needle(dart, ivory);
    bake(dart);
    dart.rotation.x = -PI / 2;
    dart.scale.setScalar(0.9);
    glow(o, 0xff3347, 0, 0, 0, 2.2, 0.92);
    return o;
  });
  function warning(s) {
    const b = s.b,
      u = 1 - b.t / b.duration,
      mark = b.state === 'leap' ? b.target : b;
    tell.visible = s.status === 'fight';
    tell.position.set(mark.x, 0.052, mark.z);
    tell.rotation.y = Math.atan2(b.face.x, b.face.z);
    lane.visible = b.state === 'rush';
    lane.scale.z = b.length || 1;
    circle.visible = ['leap', 'sweep', 'spin'].includes(b.state);
    circle.scale.setScalar(b.state === 'leap' ? 2.3 : 3.62);
    progress.scale.setScalar(Math.max(0.001, u));
    spokes.visible = b.state === 'petals';
    danger.opacity = 0.16 + 0.16 * u + 0.12 * Math.sin(u * PI * 6) ** 2;
    wave.visible = tell.visible && !!b.ring;
    wave.position.set(b.x, 0.05, b.z);
    wave.scale.set(b.ring, 1, b.ring);
    pulse.visible = s.p.heal > 0;
    pulse.position.set(s.p.x, 0.13 + (0.57 - s.p.heal) * 3, s.p.z);
    bullets.forEach((o, i) => {
      const q = s.shots[i];
      o.visible = !!q;
      if (q) {
        o.position.set(q.x, q.y, q.z);
        o.rotation.y = Math.atan2(q.v.x, q.v.z);
      }
    });
  }
  const fx = group(scene),
    effects = [];
  let shake = 0;
  function effect(o, life, update) {
    effects.push({ o, life, age: 0, update });
  }
  function burst(e, count, color, force) {
    for (let i = 0; i < count && effects.length < 165; i++) {
      const a = rand() * TAU,
        h = rand() * 0.7 + 0.34,
        spd = force * (0.28 + rand() * 0.86);
      const v = V(Math.cos(a), rand() * 1.42 - 0.17, Math.sin(a)).multiplyScalar(spd);
      const m = jewel(
        fx,
        pick([color, color, ivory, trim]),
        e.x,
        e.y + h,
        e.z,
        0.038,
        0.07 + 0.21 * rand(),
        0.039,
      );
      const start = m.scale.clone();
      m.quaternion.setFromUnitVectors(V(0, 1, 0), v.clone().normalize());
      effect(m, 0.17 + rand() * 0.3, (u, dt) => {
        m.position.addScaledVector(v, dt);
        v.y -= 24 * dt;
        m.scale.copy(start).multiplyScalar(1 - u * u);
      });
    }
  }
  function arcFx(e, enemy = false) {
    const anchor = group(fx, e.x, e.y + (enemy ? 0.72 : 0.94), e.z);
    anchor.rotation.y = enemy ? 0 : Math.atan2(e.face.x, e.face.z);
    const g = group(anchor);
    g.rotation.z = enemy ? 0.01 : e.kind === 'dive' ? 0.1 : e.combo % 2 ? 0.25 : -0.25;
    if (e.kind === 'dive') g.rotation.x = 0.87;
    const r = enemy ? 3.62 : 2.46,
      end = enemy ? TAU : 2.69;
    const strips = [];
    for (const [lo, hi, col, alpha] of [
      [0.57, 0.99, enemy ? 0xff243d : 0x16ffff, 0.19],
      [0.875, 1, enemy ? 0xff905d : 0xafffff, 0.76],
      [1, 1.025, 0xfffdea, 0.98],
    ]) {
      const mat = glass(col, alpha);
      const o = flat(g, new T.RingGeometry(r * lo, r * hi, 64, 1, -PI / 2 - end / 2, end), mat);
      strips.push({ o, alpha });
    }
    effect(anchor, enemy ? 0.305 : 0.22, (u) => {
      g.scale.setScalar(0.58 + Math.sin(u * 1.73) * 0.52);
      g.rotation.y = e.kind === 'dive' ? 0 : (e.combo % 2 ? -1 : 1) * (u - 0.45) * 1.9;
      for (const { o, alpha } of strips) o.material.opacity = alpha * (1 - u * u);
    });
  }
  function event(e) {
    if (e.kind === 'slash' || e.kind === 'dive') arcFx(e);
    if (e.kind === 'spin') arcFx(e, true);
    if (e.kind === 'hit') {
      burst(e, 18, ice, 6);
      shake = 0.086;
    }
    if (e.kind === 'hurt') {
      burst(e, 29, ember, 6);
      shake = 0.24;
    }
    if (e.kind === 'slam' || e.kind === 'rage') {
      burst(e, 43, ember, 9);
      shake = 0.21;
    }
    if (e.kind === 'dash' || e.kind === 'rush' || e.kind === 'cured')
      burst(e, 23, e.kind === 'rush' ? ember : ice, 4.6);
    if (e.kind === 'land' || e.kind === 'jump') burst({ ...e, y: -0.4 }, 7, trim, 2.7);
    if (e.kind === 'victory') burst(e, 87, ivory, 10);
  }
  function tickFx(dt, reset = false) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const a = effects[i];
      a.age += dt;
      if (a.age >= a.life || reset) {
        fx.remove(a.o);
        if (!a.o.isMesh)
          a.o.traverse((m) => {
            if (m.isMesh) {
              m.geometry.dispose();
              m.material.dispose();
            }
          });
        effects.splice(i, 1);
      } else a.update(a.age / a.life, dt);
    }
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(2600000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  // World-space sky follows translation only, leaving the moon fixed on the horizon.
  const horizon = sky(4.5);
  const dome = mesh(
    scene,
    new T.CylinderGeometry(79, 79, 110, 144, 1, true),
    lit(0xffffff, { map: horizon, fog: false, depthWrite: false, side: T.BackSide }),
  );
  dome.rotation.y = -0.5;
  dome.renderOrder = -10;
  const lockTexture = drawTex(96, 96, (c) => {
    c.translate(48, 48);
    c.shadowColor = '#00142b';
    c.shadowBlur = 6;
    c.fillStyle = '#fff';
    c.strokeStyle = '#c8f6ff';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 11, 0, TAU);
    c.fill();
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      c.beginPath();
      c.arc(0, 0, 28, -0.43, 0.43);
      c.stroke();
    }
  });
  const marker = place(
    scene,
    new T.Sprite(
      new T.SpriteMaterial({
        map: lockTexture,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    ),
  );
  marker.renderOrder = 5;
  function draw(s, t, dt, rig) {
    const { p, b } = s;
    pose(s, t);
    warning(s);
    tickFx(dt);
    stars.rotation.y = t * 0.013;
    stars.position.y = Math.sin(t * 0.52) * 0.48;
    camera.fov = (rig.fov * 180) / PI;
    camera.updateProjectionMatrix();
    camera.position.set(rig.x, rig.y, rig.z);
    camera.rotation.set(
      -rig.pitch + shake * (rand() - 0.5) * 0.054,
      -rig.yaw + shake * (rand() - 0.5) * 0.054,
      0,
      'YXZ',
    );
    dome.position.copy(camera.position);
    marker.visible = rig.locked && b.hp > 0 && p.hp > 0;
    if (marker.visible) {
      float.localToWorld(marker.position.set(0, 1.93, 0));
      const scale = camera.position.distanceTo(marker.position) * Math.tan(rig.fov / 2);
      marker.scale.setScalar(0.095 * scale);
    }
    shake = Math.max(0, shake - dt * 0.96);
    for (const o of lanterns) {
      const v = o.position;
      const t = ((v.x - p.x) * (rig.x - p.x) + (v.z - p.z) * (rig.z - p.z)) / rig.radius ** 2;
      const width = Math.abs((v.x - p.x) * Math.cos(rig.orbit) + (v.z - p.z) * Math.sin(rig.orbit));
      o.visible = t <= 0 || t > 1.25 || width > 1.9 || rig.height * t > 3.05;
    }
    renderer.render(scene, camera);
  }
  function reset() {
    shake = 0;
  }
  resize();
  return { resize, draw, event, reset };
}
