function battle(t) {
  if (!attack) {
    duo.rests.draw();
    return;
  }
  if (active > 1) {
    if (attack && t < 0) entry(attack, now - attack.t);
    else duo.play(active - 2, attack?.k ?? -1, t);
    return;
  }
  if (t < 0) {
    entry(attack, now - attack.t);
    return;
  }
  const k = attack.k;
  if (active) [quick, heavy, fishCast, shadows, ultPose][k](t);
  else [jab, smash, roll, launch, sunsetPose][k](t);
}
function enemy(t) {
  const caught = active === 3 && attack?.k === 4;
  if (caught && t >= 1550 && t < 1798) return;
  const a = attack,
    h = a?.hits.filter((x) => x.done).at(-1),
    q = h ? t - h.t - (caught ? 248 : 0) : 999,
    k = a?.k ?? 0;
  let kick = sin(Math.PI * (1 - (1 - clamp((q - 37) / 290)) ** 2)),
    fade = !s.hp && a && a.hits.every((h) => h.done) ? ease((q - 125) / 330) : 0;
  if (!s.hp && !attack) return;
  let x = 410 + kick * [17, 35, 19, 21, 47][k],
    y = 343 - kick * [21, 58, 26, 45, 113][k] - 3 * (1 + sin(now * 0.005)),
    angle = 0.26 * kick;
  if (!active && k === 3 && t >= 382 && t < 956) {
    let u = t < 641 ? 0.5 * zone(t, 382, 641) : 0.5 + 0.5 * zone(t, 641, 956) ** 2.2;
    x = 410 - 23 * sin(Math.PI * u);
    y = 342 - 127 * (1 - (2 * u - 1) ** 2);
    angle = sin(Math.PI * u) * 0.79;
  }
  if (!active && k === 4 && t > 1530) y -= 26 * kick;
  alpha(1 - fade, () => {
    oval(x, 344, 62, 7, '#97603438');
    if (q < 79) c.filter = 'brightness(1.42)';
    sprite(6, x, y, 1 - fade * 0.8, false, angle + 0.035 * sin(now * 0.004));
  });
}
function impacts(t) {
  if (!attack) return;
  let { hits, k } = attack;
  for (let [j, h] of hits.entries()) {
    const age = t - h.t;
    if (age < 0 || age > 440) continue;
    let x = active ? [382, 366, 379, 376, 384][k] : [380, 381, 372, 375, 366][k];
    let y = active ? [271, 300, 280, j === 3 ? 295 : 267, 292][k] : [270, 323, 271, j ? 310 : 253, 325][k];
    const z = [0.54, 1.09, 0.75, 0.85, 1.43][k];
    if (active < 2) {
      contact(age, x, y, z, !active);
      chip(age, x, y, !active, z, k === 1 ? 21 : 12);
    }
    if (k !== 4) {
      const X = 436 - (j % 2) * 66,
        Y = 146 - 28 * ease(age / 250) - (j % 2) * 9;
      alpha(clamp((326 - age) / 133), () => txt('−' + h.d, X, Y, [39, 57, 40, 39][k], colors[active], 6));
    }
  }
}
function render() {
  const elapsed = attack ? now - attack.t : -1,
    t = attack ? elapsed - attack.delay : -1,
    k = attack?.k ?? -1;
  const lastHit = attack?.hits.filter((h) => h.done).at(-1),
    age = lastHit ? t - lastHit.t : 999;
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.drawImage(bg, 0, 0, 520, 1024);
  const hp = lastHit ? mix(lastHit.hp0, s.hp, ease(age / 145)) : s.hp;
  hud(hp);
  c.save();
  c.beginPath();
  c.rect(0, 77, 520, 281);
  c.clip();
  if (active >= 2) {
    duo.backdrop(active - 2, k, t);
  } else if (active === 1) {
    if (k === 3) sky(t, 27, 1460, 0.93);
    if (k === 2) sky(t, 65, 1206, 0.45);
  } else if (k >= 2 && k <= 3) {
    alpha(gate(t, 82, durations[0][k] - 80, 160), () => {
      const g = c.createLinearGradient(0, 77, 0, 357);
      g.addColorStop(0, '#671c35e3');
      g.addColorStop(0.69, '#ac3019ab');
      g.addColorStop(1, '#ffac465c');
      c.fillStyle = g;
      c.fillRect(0, 77, 520, 288);
      for (let i = 0; i < 34; i++) {
        let y = 348 - ((t * 0.12 + i * 61) % 265);
        streak((i * 53) % 524, y, ((i * 53) % 524) + 4, y - 13, 4, '#ffdb66');
      }
    });
  }
  if (age < 170) {
    const j = [1.4, 6, 2.9, 4, 9][k] * (1 - age / 170);
    c.translate(j * sin(age * 0.109), j * cos(age * 0.13));
  }
  enemy(t);
  battle(t);
  impacts(t);
  c.restore();
  const n = attack?.g.length;
  let title =
    now - badtime < 710
      ? '两只相连才能出击'
      : queue >= 0
        ? '下一击 · ' + names[s.b[queue]]
        : attack
          ? artNames[active][k] + '   /   ' + n + ' 只'
          : '点击相连的同种猫咪';

  txt(title, 260, 378, 23, colors[active], 3);
  grid(elapsed);
  if (attack && t < 0) fromTile(attack, elapsed);

  footer();
  if (k === 4) {
    alpha(gate(t, 0, 440, 130), () => {
      for (let j = 0; j < attack.g.length; j++) {
        const i = attack.g[j],
          x = cx(i),
          y = cy(i),
          u = zone(t, j * 9, 340 + j * 5);
        const X = mix(x, 260, u),
          Y = mix(y, 317, u);
        beam(x, y, X, Y, 3, '#fff7b0');
        spark(X, Y, 10, t * 0.006, '#fff7bf');
      }
    });
    if (active >= 2) duo.finale(active - 2, t);
    else if (active) cosmos(t);
    else sunsetScene(t);
    const damageAge = age - (active === 3 ? 240 : 0);
    if (damageAge < 633)
      alpha(gate(damageAge, 112, 633, 96), () => txt('−' + attack.d, 387, 149, 69, '#bf3414', 7));
  }
  if (paused || over) dialog();
}
