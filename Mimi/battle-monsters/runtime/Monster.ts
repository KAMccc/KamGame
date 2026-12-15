/** Canvas 2D presentation only. Coordinates are local to Game.enemy, before the actor pass. */
export type MonsterKind = 'gray' | 'parcel';
type Ctx = CanvasRenderingContext2D;
type Sheet = HTMLImageElement;
export interface MonsterState {
  readonly now: number;
  readonly active: number;
  readonly s: { readonly hp: number; readonly max: number };
  readonly attack?: {
    readonly k: number;
    readonly hits: readonly { readonly t: number; readonly done: boolean }[];
  } | null;
}
const { sin, cos, PI } = Math;
const sat = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number) {
  x = sat(x);
  return x * x * (3 - 2 * x);
}
const pulse = (x: number) => sin(PI * sat(x));
function oval(c: Ctx, x: number, y: number, w: number, h: number) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  c.beginPath();
  c.arc(0, 0, 1, 0, 2 * PI);
  c.restore();
}

export function wearStage(hp: number, max: number) {
  return hp * 3 <= max ? 2 : hp * 3 <= 2 * max ? 1 : 0;
}

// Hit times are relative to the start of the actual move, after the cat swap.
// The bear owns the only visible monster for 248 ms, including its shadow.
export function poseAt(state: MonsterState, t: number, duration: number) {
  const { active, attack: a, now, s } = state;
  const k = a?.k ?? 0;
  const caught = active === 3 && k === 4;
  const hits = a?.hits;
  let i = (hits?.length ?? 0) - 1;
  while (hits && i >= 0 && !hits[i].done) --i;
  const release = hits && i >= 0 ? hits[i].t + (caught ? 248 : 0) : Infinity;
  const age = t - release;
  const held = caught && age >= -248 && age < 0;
  const defeated = s.hp <= 0 && hits && i === hits.length - 1 && i >= 0;
  const end = defeated ? sat(age / Math.min(560, Math.max(1, duration - release - 12))) : 0;
  const kick = pulse(1 - (1 - sat((age - 37) / 290)) ** 2);
  let x = 410 + kick * [17, 35, 19, 21, 47][k];
  let y = 343 - kick * [21, 58, 26, 45, 113][k] - 3 * (1 + sin(now * 0.005));
  let angle = 0.26 * kick;
  if (active === 0 && k === 3 && t >= 382 && t < 956) {
    const u = t < 641 ? (0.5 * (t - 382)) / 259 : 0.5 + 0.5 * ((t - 641) / 315) ** 2.2;
    x = 410 - 23 * sin(PI * u);
    y = 342 - 127 * (1 - (2 * u - 1) ** 2);
    angle = 0.79 * sin(PI * u);
  }
  if (!active && k === 4 && t > 1530) y -= 26 * kick;
  return {
    visible: !held && (!!a || s.hp > 0) && end < 1,
    held,
    age,
    end,
    x,
    y,
    angle: angle + 0.035 * sin(now * 0.004),
    wear: wearStage(s.hp, s.max),
  };
}

function blinkEye(c: Ctx, img: Sheet, x: number, y: number, r: number, tilt: number, shut: number) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  // Sample the same coat under the lids. Leave the source pupils visible in the slit.
  c.beginPath();
  const gap = (r + 1) * (1 - shut);
  c.rect(-22, -22, 44, 22 - gap);
  c.rect(-22, gap, 44, 22 - gap);
  c.clip();
  const size = (r + 1) * 1.46;
  c.drawImage(img, 160, 330, 40, 40, -size, -size, 2 * size, 2 * size);
  c.strokeStyle = '#36251d';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-r, -gap - 3);
  c.quadraticCurveTo(0, -gap + 1, r, -gap - 3);
  c.stroke();
  c.restore();
}
function gray(c: Ctx, img: Sheet, now: number, age: number, end: number) {
  const shake = pulse(((now + 2100) % 3700) / 570) + 0.7 * pulse(age / 280);
  const ruffle = shake * sin(now * 0.055);
  const blink = smooth((96 - Math.abs((now % 2840) - 1160)) / 56);
  const shut = Math.max(blink, smooth((86 - Math.abs(age - 77)) / 47));
  const squash =
    0.16 * pulse(age / 79) - 0.065 * pulse((age - 79) / 155) + 0.055 * pulse((age - 262) / 83);
  c.scale(1 + squash + 0.028 * ruffle, 1 - squash - 0.02 * ruffle);
  c.translate(-72, -442);
  // Top and the two flank tufts have different pivots, independent of the face.
  if (shake > 0) {
    for (let j = 0; j < 3; j++) {
      const x = [76, 42, 103][j],
        y = [354, 390, 386][j];
      c.save();
      c.translate(x, y);
      c.rotate((j === 0 ? 0.29 : 0.18) * ruffle);
      c.scale(1 + 0.25 * shake, 1 + 0.15 * shake);
      c.translate(-x, -y);
      if (!j) c.drawImage(img, 43, 320, 65, 28, 43, 320, 65, 28);
      else if (j === 1) c.drawImage(img, 8, 364, 26, 51, 8, 364, 26, 51);
      else c.drawImage(img, 98, 345, 39, 64, 98, 345, 39, 64);
      c.restore();
    }
  }
  c.drawImage(img, 8, 320, 130, 124, 8, 320, 130, 124);
  if (shut > 0.01 || end > 0.35) {
    const f = end > 0.35 ? 1 : shut;
    blinkEye(c, img, 50.5, 361.5, 10.7, -0.35, f);
    blinkEye(c, img, 81.8, 370.5, 12.8, 0.28, f);
  }
}

function crack(c: Ctx, side: number) {
  c.save();
  if (side > 0) {
    c.translate(2, 1);
    c.scale(-0.89, 0.84);
  }
  c.beginPath();
  c.moveTo(-50, -53);
  c.lineTo(-40, -47);
  c.lineTo(-42, -39);
  c.lineTo(-28, -36);
  c.lineTo(-32, -30);
  c.lineTo(-22, -22);
  c.lineTo(-35, -26);
  c.lineTo(-34, -32);
  c.lineTo(-47, -36);
  c.lineTo(-45, -43);
  c.lineTo(-50, -44);
  c.closePath();
  c.fillStyle = '#592d21';
  c.fill();
  c.strokeStyle = '#ffe3a2';
  c.lineWidth = 1.15;
  c.stroke();
  c.restore();
}
function parcel(c: Ctx, img: Sheet, now: number, duck: number, wear: number, held = false) {
  const peek = held ? 0 : pulse(((now + 1450) % 2700) / 1130);
  const sway = held ? 0 : 3.4 * sin(now * 0.0035);
  // Back rim, occupant, front wall and fingers, in that order.
  c.drawImage(img, 0, 76, 311, 46, -70, -80, 140, 16);
  const top = -128 + 14 * peek + 2 * sin(now * 0.005) + 67 * duck;
  c.save();
  c.beginPath();
  c.rect(-50, -150, 100, 87);
  c.clip();
  c.translate(sway, top);
  c.rotate(0.035 * sin(now * 0.0041));
  c.drawImage(img, 351, 39, 254, 261, -50, 0, 96, 99);
  c.restore();
  c.drawImage(img, 0, 122, 311, 186, -70, -64, 140, 65);
  if (wear >= 1) crack(c, -1);
  if (wear >= 2) {
    crack(c, 1);
    // A loose piece of the sealing strip peels off, pivoting from its top edge.
    c.save();
    c.translate(-6, -21);
    c.rotate(0.31 + 0.12 * sin(now * 0.009));
    c.drawImage(img, 339, 429, 141, 160, -12, -3, 24, 24);
    c.restore();
  }
  for (const d of [-1, 1]) {
    c.save();
    c.translate(-4 + 29 * d + sway, -64 - 1.4 * cos(now * 0.006 + d) - 5 * duck);
    c.rotate(0.14 * d - 0.6 * d * duck);
    c.scale(1 - duck * 0.92, 1 - duck * 0.92);
    c.globalAlpha *= 1 - duck;
    c.drawImage(img, d < 0 ? 26 : 164, 448, 114, 90, -13, -9, 26, 20);
    c.restore();
  }
}

function burst(c: Ctx, img: Sheet, u: number) {
  const jump = 1 - (1 - u) ** 2;
  for (let i = 0; i < 9; i++) {
    const sign = i % 2 ? 1 : -1;
    const reach = sign * (12 + ((i * 37) % 103) * jump);
    c.save();
    c.translate(reach, -35 - (40 + ((i * 71) % 115)) * pulse(u) + 40 * u * u);
    c.rotate(sign * (i + u * 6));
    const w = (24 + (i % 4) * 6) * (1 - 0.62 * u);
    if (i % 3 === 0) c.drawImage(img, 339, 429, 141, 160, -w / 2, -w / 2, w, w);
    else if (i % 3 === 1) c.drawImage(img, 457, 346, 154, 123, -w / 2, -w * 0.4, w, w * 0.8);
    else c.drawImage(img, 485, 486, 123, 107, -w / 2, -w * 0.45, w, w * 0.9);
    c.restore();
  }
  c.save();
  // Spring out, turn to face the escape route and bound away.
  const run = smooth((u - 0.32) / 0.68);
  c.translate(-7 + 147 * run, -49 - 72 * pulse(u / 0.72) - 33 * pulse((u - 0.72) / 0.28) + 22 * run);
  c.rotate(-0.22 + 0.62 * run);
  c.scale(-1, 1);
  c.drawImage(img, 351, 39, 254, 261, -41, -42, 82, 84);
  c.restore();
}

/** Paint once where enemy(t) is called. Keep the host camera, idle scale and battle clip. */
export function drawMonster(
  c: Ctx,
  img: Sheet,
  kind: MonsterKind,
  state: MonsterState,
  t: number,
  duration: number,
  supportsFilter = false
) {
  const p = poseAt(state, t, duration);
  if (!p.visible) return;
  const { end, age, x, y, angle, wear } = p;
  const roll = sat((end - 0.13) / 0.87);
  const escape = sat((end - 0.2) / 0.8);
  const alpha = 1 - smooth((end - 0.79) / 0.21);
  c.save();
  c.globalAlpha *= alpha;
  const lift = 344 - y;
  const shadow = (1 - 0.42 * sat(lift / 130)) * (1 - roll * 0.7);
  oval(c, x + roll * 65, 344, 62 * shadow, 7 * shadow);
  c.fillStyle = '#97603438';
  c.fill();
  if (supportsFilter && age >= 0 && age < 79) c.filter = 'brightness(1.42)';
  if (kind === 'gray') {
    const z = 1 - 0.64 * roll;
    // Move pivot from the feet to the center before rolling. Keep landing on y=344.
    c.translate(x + 134 * roll * roll, y - 60 * z - 16 * pulse(roll * 2));
    c.rotate(roll * PI * 2);
    c.translate(0, 60 * z);
    c.scale(z, z);
    c.rotate(angle);
    gray(c, img, state.now, age, end);
  } else if (escape > 0) {
    // Keep fragments inside the battle band even on a high ultimate launch.
    c.translate(x, Math.max(253, y));
    burst(c, img, escape);
  } else {
    const squash = 0.13 * pulse(age / 95);
    const duck = smooth(age / 63) * (1 - smooth((age - 137) / 158));
    c.translate(x, y);
    c.rotate(angle);
    c.scale(1 + squash, 1 - squash);
    parcel(c, img, state.now, duck, wear);
  }
  c.restore();
}

/** Call inside stamp, immediately after drawing A.embrace and before restoring its transform.
 * The existing bear paws and bow are the foreground mask in original embrace pixels. */
export function drawHeldParcel(c: Ctx, img: Sheet, left: number, top: number, w: number, h: number) {
  c.save();
  c.translate(left, top);
  c.scale(w / 1254, h / 1254);
  c.beginPath();
  c.moveTo(477, 508);
  c.lineTo(915, 508);
  c.lineTo(915, 711);
  c.quadraticCurveTo(863, 672, 786, 690);
  c.bezierCurveTo(715, 701, 675, 746, 706, 826);
  c.quadraticCurveTo(675, 832, 654, 822);
  c.lineTo(600, 830);
  c.bezierCurveTo(672, 709, 562, 652, 477, 661);
  c.closePath();
  c.clip();
  c.translate(679, 842);
  c.scale(3.12, 2.32);
  parcel(c, img, 0, 0, 0, true);
  c.restore();
}
