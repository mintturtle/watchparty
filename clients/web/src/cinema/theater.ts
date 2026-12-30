import * as T from 'three';
import { t } from '../i18n';
import { mapped, rug, panelFabric, sheen } from './surfaces';
import { floorAt, type Plan } from './contracts';
import { group, type Art } from './graphics';
import { sign } from './prints';
import { screen } from './projectionSurface';
import { seatLabel } from './movement';

const half = Math.PI * 0.5;
const p = {
  ink: 0x17181f,
  plum: 0x28272f,
  dark: 0x191b22,
  brass: 0x4c4948,
  wine: 0x48212a,
  red: 0x7f2630,
  light: 0xffe6c6,
  cream: 0xffebcc,
};
const slope = -Math.atan(0.09);

// One texture and one mesh for every seat number. Individual canvases would
// otherwise need forty material changes every time the audience turns around.
function seatNumbers(a: Art, root: T.Group, plan: Plan) {
  const rows = Math.ceil(plan.seats.length / 8);
  const atlas = a.painted(128 * 8, 64 * rows, ctx => {
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = '900 43px sans-serif';
    plan.seats.forEach((_, i) => {
      const x = (i % 8) * 128,
        y = Math.floor(i / 8) * 64;
      ctx.fillStyle = i < 8 ? '#a1ccc6' : '#dfd5ba';
      ctx.fillRect(x, y, 128, 64);
      ctx.fillStyle = '#1b1c21';
      ctx.fillText(seatLabel(i), x + 64, y + 35);
    });
  });
  const geometry = a.shape('seat-number-plates', () => {
    const positions: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    plan.seats.forEach((seat, i) => {
      const x = seat.x,
        y = floorAt(seat.z) + 1.153,
        z = seat.z + 0.515;
      const u = i % 8,
        v = rows - 1 - Math.floor(i / 8),
        start = i * 4;
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(x + 0.16 * sx, y + 0.055 * sy, z);
        uv.push((u + 0.5 + 0.47 * sx) / 8, (v + 0.5 + 0.46 * sy) / rows);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    });
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    mesh.setIndex(indices);
    return mesh;
  });
  a.mesh(root, geometry, atlas, 0, 0, 0);
}

export function theater(a: Art, root: T.Group, plan: Plan) {
  const { w, h, y, z } = screen;
  const fabric = mapped(a, panelFabric, 7, 3);
  a.box(root, 0, 5, -22.72, 18.651, 10.944, 0.445, p.ink);
  a.box(root, 0, y, z - 0.191, w + 0.481, h + 0.436, 0.159, p.brass, 0.07);
  a.box(root, 0, y, z - 0.104, w + 0.331, h + 0.332, 0.118, 0x0d0a1a);
  a.box(root, 0, 0.214, -21.957, 17, 0.423, 1.02, p.ink, 0.104);
  a.box(root, 0, 0.396, -21.44, 16.411, 0.05, 0.034, p.brass);
  a.box(root, 0, 10.546, -11, 18.5, 0.4, 23.2, 0x1b1c22);
  a.box(root, 0, 7.317, 0, 18.4, 6.072, 0.45, p.plum);
  a.box(root, 0, 5.47, -0.339, 4.619, 2.088, 0.36, p.ink);
  a.model(root, 'Projector', 0, 4.855, -0.795, 1.266);
  a.glow(root, 0, 5.275, -1.685, 1.8, p.light, 0.59);
  for (const s of [-1, 1]) {
    a.box(root, s * 5.41, 3.456, 0, 7.232, 6.86, 0.449, p.plum);
    a.box(root, s * 5.465, 2.533, -0.243, 7.22, 2.867, 0.147, p.wine);
    a.box(root, s * 9.101, 5.14, -11.314, 0.328, 10.5, 23.116, fabric);
    a.box(root, s * 8.859, 1.52, -11.209, 0.208, 3.032, 22.657, 0x211c24);
    for (let i = 0; i < 6; i++) {
      const beam = a.pool(root, s * 8.706, 4.294, -19.94 + i * 3.71, 4.58, 5.977, 0xff8844, 0.174, true);
      beam.rotation.set(0, -s * half, 0);
    }
    for (const z of [-19.99, -16.064, -12.143, -8.222, -4.301, -1.33]) {
      const pillar = group(root, s * 8.824, 0, z);
      a.box(pillar, 0, 5.375, 0, 0.393, 10.429, 0.659, p.ink);
      a.box(pillar, -s * 0.198, 5.307, 0, 0.053, 9.993, 0.4, p.wine);
      a.box(pillar, -s * 0.223, 5.309, 0, 0.041, 10.018, 0.112, p.brass);
      a.box(pillar, -s * 0.376, 4.146, 0, 0.392, 1.162, 0.598, p.ink, 0.09);
      a.box(pillar, -s * 0.521, 4.277, 0, 0.229, 0.899, 0.409, a.color(0xffce88, true), 0.108);
      for (const h of [3.916, 4.475]) a.box(pillar, -s * 0.527, h, 0, 0.285, 0.057, 0.539, p.brass);
      a.glow(pillar, -s * 0.753, 4.393, 0, 2.919, 0xff9348, 0.162);
      for (const side of [-1, 1]) {
        a.box(pillar, -s * 0.164, 8.528, side * 0.547, 0.21, 3.567, 0.262, p.wine);
        a.box(pillar, -s * 0.277, 8.699, side * 0.55, 0.032, 3.235, 0.099, p.brass);
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = s * (7.874 + i * 0.251);
      a.cylinder(root, x, 5.198, -21.691, 0.235, 10.42, i % 2 ? p.red : p.wine, 0.211);
    }
    a.box(root, s * 8.468, 9.774, -11.11, 0.732, 0.33, 22.325, p.ink);
    a.box(root, s * 8.173, 9.58, -11.11, 0.122, 0.104, 22.325, p.brass);
    for (let i = 0; i < 12; i++) {
      const z = -19.936 + i * 1.521;
      for (let j = 0; j < 4; j++)
        a.cylinder(root, s * 8.85, 5.476, z + j * 0.176, 0.124, 4.867, j % 2 ? p.wine : 0x48232e);
    }
    for (let i = 0; i < 4; i++) {
      const z = -16.135 + i * 4.043;
      const speaker = group(root, s * 8.386, 6.279, z);
      speaker.rotation.y = -s * half;
      a.box(speaker, 0, 0, 0, 0.732, 1.118, 0.398, p.ink, 0.083);
      a.cylinder(speaker, 0, -0.153, 0.203, 0.254, 0.056, p.dark).rotation.x = half;
      a.ring(speaker, 0, -0.153, 0.238, 0.243, 0.021, p.plum);
      a.cylinder(speaker, 0, 0.277, 0.203, 0.113, 0.054, p.dark).rotation.x = half;
    }
  }
  a.plane(
    root,
    0,
    4.779,
    -0.539,
    2.181,
    0.378,
    a.painted(768, 144, sign(t('LOBBY'), '#143d43', '#abffdb'))
  ).rotation.y = Math.PI;
  a.box(root, 0, -0.205, -18.95, 18.338, 0.403, 7.923, p.ink);
  const ramp = group(root, 0, 0.675, -7.5);
  ramp.rotation.x = slope;
  a.box(ramp, 0, -0.185, 0, 18.258, 0.37, 15.062, p.ink);
  for (const x of [-7.294, 0, 7.294]) {
    const width = x ? 2.206 : 1.04;
    a.plane(ramp, x, 0.012, 0, width, 15.055, mapped(a, rug, width / 2.5, 6)).rotation.x = -half;
    for (const side of [-1, 1]) {
      const dx = x + (width * 0.5 - 0.043) * side;
      a.box(ramp, dx, 0.026, 0, 0.037, 0.016, 15.061, p.brass);
      for (let i = 0; i < 14; i++) {
        a.box(ramp, dx, 0.039, -7.097 + i * 1.077, 0.052, 0.025, 0.271, a.color(0xffc48a, true));
      }
    }
  }
  for (const z of [-4.3, -8.04, -11.786, -15.521, -19.266]) {
    a.box(root, 0, 10.097, z, 17.119, 0.311, 0.528, p.plum);
    for (let i = -2; i <= 2; i++) {
      a.cylinder(root, i * 3.097, 9.948, z, 0.333, 0.183, p.brass);
      a.cylinder(root, i * 3.097, 9.828, z, 0.274, 0.101, p.cream);
    }
  }
  seatNumbers(a, root, plan);
  const classicTag = a.painted(224, 64, sign(t('Classic'), '#1d3344', '#9dffdb', '#328272'));
  for (const [i, s] of plan.seats.entries()) {
    const height = floorAt(s.z);
    const seat = group(root, s.x, height, s.z);
    a.model(seat, 'Seat', 0, 0, 0);
    a.pool(seat, 0, 0.024, 0, 2.019, 1.88, 0x03010e, 0.88).rotation.x = -half + slope;
    if (i < 8) {
      a.box(seat, 0, 0.93, 0.469, 0.424, 0.133, 0.066, p.ink, 0.029);
      a.plane(seat, 0, 0.927, 0.505, 0.392, 0.11, classicTag);
    }
  }
}

/** A local pair of sliding door panels. Admission is always checked by the
 * server. The doors on either side can open while a guest walks through. */
export class Doors {
  private slides: T.Group[] = [];
  open = 0;
  private half: number;
  constructor(a: Art, root: T.Object3D, z: number, exterior: boolean) {
    const w = exterior ? 2.176 : 1.777;
    const frame = 0x27272c,
      hardware = 0xa79d90,
      glass = sheen(a, 0xc0d6ed, 0.31);
    this.half = w;
    for (const s of [-1, 1]) {
      const pane = group(root, (s * w) / 2, 1.35, z);
      this.slides.push(pane);
      if (exterior) {
        a.plane(pane, 0, 1.425, 0, w - 0.075, 2.79, glass);
        for (const d of [-1, 1]) {
          a.box(pane, d * (w / 2 - 0.055), 1.43, 0, 0.108, 2.862, 0.111, frame);
          a.box(pane, 0, 1.432 + d * 1.351, 0, w, 0.162, 0.126, frame);
        }
        a.box(pane, 0, 1.024, 0, w, 0.13, 0.115, frame);
        a.box(pane, 0, 1.712, 0, w, 0.028, 0.026, 0xd7d1b4);
      } else {
        a.box(pane, 0, 1.536, 0, w, 3.073, 0.121, frame, 0.025);
        for (const d of [-1, 1]) {
          a.box(pane, 0, 1.51, 0.064 * d, w - 0.12, 2.899, 0.028, 0x852d32);
          a.box(pane, 0, 0.187, 0.079 * d, w - 0.152, 0.238, 0.029, hardware);
          a.box(pane, -s * 0.412, 1.947, 0.087 * d, 0.427, 0.728, 0.043, frame, 0.025);
          a.box(pane, -s * 0.412, 1.947, 0.113 * d, 0.343, 0.654, 0.022, 0x27323a);
          a.plane(pane, -s * 0.412, 1.947, 0.131 * d, 0.335, 0.651, glass);
        }
      }
      for (const d of [-1, 1]) {
        for (const edge of [-1, 1])
          a.box(pane, edge * (w / 2 - 0.223), 1.049, 0.135 * d, 0.127, 0.164, 0.152, frame, 0.025);
        a.box(pane, 0, 1.046, 0.205 * d, w - 0.39, 0.086, 0.073, hardware, 0.023);
        if (exterior) {
          a.cylinder(pane, -s * (w * 0.5 - 0.211), 1.303, d * 0.206, 0.033, 0.661, hardware);
          a.box(pane, -s * (w * 0.5 - 0.211), 1.587, 0.136 * d, 0.079, 0.077, 0.156, frame);
        }
      }
      a.batch(pane);
    }
  }
  update(target: boolean, dt: number) {
    this.open = T.MathUtils.damp(this.open, target ? 1 : 0, 10, dt);
    this.slides.forEach((g, i) => (g.position.x = (i === 0 ? -1 : 1) * this.half * (0.5 + this.open)));
  }
}
