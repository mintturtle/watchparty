import * as T from 'three';
import { t } from '../i18n';
import { group, type Art } from './graphics';
import { mapped, plaster, timber, rug, sheen, vignette } from './surfaces';
import { type Boards, sign } from './prints';
import { colors, type Plan } from './contracts';
import { exterior, lobbyFloor, moviePoster } from './street';

export { exterior, lobbyFloor };
const half = Math.PI / 2,
  black = 0x202126,
  metal = 0x52555b,
  white = 0xe6d7bf,
  red = 0xb93730;
const counter = 0x365051,
  wood = 0x713d31;

function dispenser(a: Art, root: T.Group) {
  const g = group(root, 1.738, 1.003, -2.445);
  a.box(g, 0, 0.49, 0, 1.357, 0.999, 0.781, black, 0.043);
  a.box(g, 0, 0.61, 0.41, 1.19, 0.743, 0.074, metal);
  a.box(g, 0, 0.096, 0.453, 1.313, 0.177, 0.414, 0x373a40, 0.027);
  a.box(g, 0, 1.193, 0.091, 1.478, 0.642, 1.119, black, 0.034);
  const branding = a.painted(768, 220, sign(t('COLD DRINKS'), '#b63026', '#fff2d7'));
  a.plane(g, 0, 1.334, 0.662, 1.353, 0.29, branding);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.266;
    a.box(g, x, 1.045, 0.653, 0.238, 0.243, 0.027, [0xe94c37, 0x3e84a7, 0xf5b445, 0x479b62, 0x952035][i]);
    a.cylinder(g, x, 1.046, 0.672, 0.071, 0.024, white, 0.071, 12).rotation.x = half;
    a.cylinder(g, x, 0.807, 0.52, 0.057, 0.16, black, 0.091);
    a.box(g, x, 0.574, 0.491, 0.074, 0.337, 0.03, black).rotation.x = -0.26;
    for (const d of [-1, 0, 1]) a.box(g, x + d * 0.073, 0.181, 0.492, 0.043, 0.018, 0.305, 0x15161a);
  }
  a.model(g, 'Soda', 0, 0.19, 0.531, 1);
}

function popcornMachine(a: Art, root: T.Group) {
  const g = group(root, -1.724, 1.003, -2.428);
  const glass = sheen(a, 0xffe6ce, 0.168);
  a.box(g, 0, 0.181, 0, 1.417, 0.363, 0.921, red, 0.032);
  a.box(g, 0, 0.368, 0, 1.43, 0.059, 0.951, metal);
  a.box(g, 0, 1.401, 0, 1.512, 0.323, 1.008, red, 0.036);
  a.plane(g, 0, 1.406, 0.513, 1.393, 0.245, a.painted(512, 96, sign(t('POPCORN'), '#af2e1f', '#fff2c9')));
  a.box(g, 0, 1.224, 0, 1.392, 0.034, 0.917, a.color(0xffda90, true));
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) a.box(g, 0.657 * s, 0.803, j * 0.412, 0.061, 0.874, 0.064, 0xc58237);
    a.plane(g, 0.661 * s, 0.8, 0, 0.835, 0.876, glass).rotation.y = half;
    a.plane(g, 0, 0.805, s * 0.423, 1.277, 0.859, glass);
    a.cylinder(g, 0.226 * s, 1.053, -0.118, 0.019, 0.317, black);
  }
  a.cylinder(g, 0, 0.946, -0.118, 0.247, 0.213, metal, 0.28);
  a.cylinder(g, 0, 1.053, -0.118, 0.291, 0.027, black);
  a.box(g, 0.317, 0.921, -0.118, 0.286, 0.043, 0.044, black);
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 4; j++) {
      const y = 0.415 + 0.12 * Math.sin(i * 0.362) + 0.055 * Math.cos(j * 2.841 + i * 2.12);
      a.ball(
        g,
        -0.545 + i * 0.121,
        y,
        -0.273 + j * 0.184,
        0.236,
        0.195,
        0.309,
        [0xf8c75e, 0xffdc72, 0xffedb5][(i + j) % 3],
        8
      );
    }
  a.glow(g, 0, 0.728, 0.243, 1.797, 0xffb358, 0.325);
  for (const s of [-1, 1])
    a.ball(g, s * 0.117, 0.205, 0.474, 0.092, 0.092, 0.038, s < 0 ? 0x5d1717 : 0xff9b58);
}

function snacks(a: Art, root: T.Group, plan: Plan) {
  const g = group(root, -5.074, 0, 5.2);
  g.rotation.y = half;
  a.box(g, 0, 0.544, -0.378, 5.423, 1.092, 0.716, counter, 0.023);
  a.box(g, 0, 0.083, -0.331, 5.477, 0.166, 0.681, black);
  a.box(g, 0, 1.108, -0.345, 5.524, 0.083, 0.891, white, 0.019);
  a.box(g, 0, 1.041, 0.039, 5.442, 0.023, 0.058, a.color(0xffcd86, true));
  a.box(g, 0, 0.575, 0.012, 1.296, 0.853, 0.084, 0x274445);
  a.plane(g, 0, 0.617, 0.059, 1.107, 0.351, a.painted(512, 144, sign(t('ORDER HERE'), '#274445', '#ffe7b3')));
  a.pool(g, 0, 0.012, 0.097, 8.314, 1.839, 0x171111, 0.707);
  const glass = sheen(a, 0xf6f8ff, 0.178);
  for (const s of [-1, 1]) {
    const x = 1.647 * s;
    a.box(g, x, 0.57, 0.03, 1.804, 0.724, 0.045, 0x172125);
    a.plane(g, x, 0.574, 0.188, 1.734, 0.691, glass);
    for (const i of [0, 1]) {
      const shelf = 0.232 + i * 0.339;
      a.box(g, x, shelf, 0.104, 1.772, 0.034, 0.249, metal);
      for (let j = 0; j < 8; j++) {
        const xx = x - 0.718 + 0.203 * j;
        if (s < 0) a.model(g, 'Bottle', xx, shelf + 0.016, 0.118, 0.913);
        else a.model(g, 'Pretzel', xx, shelf + 0.034, 0.122, 0.99).rotation.z = i ? 0.163 : -0.126;
      }
    }
    a.box(g, s * 2.543, 0.52, -1.637, 0.318, 1.041, 2.638, counter);
    a.box(g, s * 2.55, 1.031, -1.601, 0.378, 0.056, 2.679, white);
    a.box(g, s * 2.268, 1.344, -0.297, 0.539, 0.429, 0.484, 0x292a30, 0.024);
    for (let i = -1; i <= 1; i++) a.model(g, 'Soda', s * 2.269 + 0.133 * i, 1.448, -0.289, 0.617);
  }
  a.model(g, 'Register', 0.852, 1.151, -0.303, 0.93);
  a.model(g, 'Popcorn', -0.922, 1.148, -0.327, 1.158);
  a.model(g, 'Soda', -1.286, 1.148, -0.319, 1.138);
  a.box(g, 0, 0.502, -2.709, 5.427, 1.003, 1.157, metal);
  a.box(g, 0, 0.981, -2.734, 5.474, 0.062, 1.283, white);
  a.box(g, 0, 1.637, -2.759, 1.4, 1.291, 0.752, black);
  for (let j = 0; j < 3; j++) {
    const y = 1.146 + 0.368 * j;
    a.box(g, 0, y - 0.029, -2.355, 1.344, 0.062, 0.078, metal);
    for (let i = -3; i <= 3; i++) a.model(g, 'Bottle', i * 0.171, y, -2.366, 0.976);
  }
  a.plane(g, 0, 1.629, -2.211, 1.318, 1.219, glass);
  dispenser(a, g);
  popcornMachine(a, g);
  a.box(g, 0, 3.126, -3.137, 5.332, 0.941, 0.193, black);
  const banner = a.painted(1024, 180, (ctx, w, h) => {
    sign(t('CONCESSIONS'), '#421a16', '#fff1d2', '#ff7862')(ctx, w, h);
    ctx.shadowColor = '#ff5b34';
    ctx.shadowBlur = 23;
    ctx.fillText(t('CONCESSIONS'), w / 2, h * 0.536, w * 0.933);
  });
  a.plane(g, 0, 3.125, -3.026, 5.227, 0.849, banner);
  a.pool(g, 0, 3.083, -2.995, 8.619, 2.501, 0xf34c24, 0.468, true).rotation.x = 0;
  a.box(g, 0, 3.91, -2.491, 5.809, 0.346, 2.216, counter);
  for (const s of [-1, 1]) {
    const x = s * 1.938;
    a.box(g, x, 3.265, -0.493, 1.429, 0.629, 0.094, black);
    for (const i of [-1, 1])
      a.line(g, [x + i * 0.531, 3.58, -0.493], [x + i * 0.531, 4.234, -0.493], 0.014, black);
    const price = s < 0 ? t('Popcorn') + '   ' + plan.snack : t('Soda') + '   ' + plan.drink;
    a.plane(g, x, 3.268, -0.433, 1.326, 0.538, a.painted(512, 192, sign(price, '#1c2528', '#fff3df')));
  }
}

function wardrobe(a: Art, root: T.Group) {
  const g = group(root, 6.638, 0, 5.2);
  g.rotation.y = -half;
  const mirror = sheen(a, 0x8cc1eb, 0.177);
  a.box(g, 0, 1.612, -1.911, 5.468, 3.225, 0.118, 0x5e493f);
  a.box(g, 0, 1.531, -1.846, 2.389, 3.059, 0.063, 0x778387);
  a.box(g, 0, 0.085, -0.92, 5.521, 0.167, 1.919, wood);
  a.box(g, 0, 0.17, -0.876, 2.324, 0.03, 1.829, 0xb6aaa0);
  a.box(g, 0, 3.069, -0.899, 5.517, 0.181, 2.011, wood);
  a.plane(g, 0, 1.557, 0.022, 2.407, 2.844, mirror);
  a.box(g, 0, 3.396, -0.729, 3.443, 0.496, 0.163, black);
  a.plane(g, 0, 3.393, -0.633, 3.274, 0.407, a.painted(768, 96, sign(t('WARDROBE'))));
  for (const s of [-1, 1]) {
    a.box(g, s * 2.72, 1.584, -0.938, 0.113, 2.991, 1.92, wood);
    a.box(g, s * 1.197, 1.569, -0.893, 0.149, 2.919, 2.014, wood);
    a.box(g, s * 1.156, 1.613, 0.13, 0.044, 2.634, 0.027, a.color(0xffefcd, true));
    a.glow(g, s * 1.162, 2.411, 0.189, 1.144, 0xffb06d, 0.174);
    const x = 1.94 * s;
    for (const y of [0.591, 2.473]) a.box(g, x, y, -0.939, 1.463, 0.105, 1.871, wood);
    a.line(g, [x - 0.695, 2.307, -0.568], [x + 0.695, 2.307, -0.568], 0.023, metal);
    for (let j = 0; j < 6; j++) {
      const coat = group(g, x + (j - 2.5) * 0.212, 2.296, -0.517);
      coat.rotation.y = 1.118;
      a.ring(coat, 0, -0.045, 0, 0.071, 0.012, metal);
      for (const d of [-1, 1]) {
        a.line(coat, [0, -0.107, 0], [d * 0.302, -0.237, 0], 0.021, white);
        a.box(
          coat,
          d * 0.287,
          -0.428,
          0,
          0.154,
          0.448,
          0.17,
          colors[(j + (s < 0 ? 0 : 3)) % 8],
          0.044
        ).rotation.z = d * 0.224;
      }
      a.box(coat, 0, -0.592, 0, 0.497, 0.766, 0.172, colors[(j + (s < 0 ? 0 : 3)) % 8], 0.043);
    }
    for (let j = -1; j < 2; j++) {
      a.box(g, x + j * 0.423, 2.74, -0.457, 0.373, 0.321, 0.621, j ? 0xb18252 : 0xb8a795, 0.014);
      a.box(g, x + j * 0.423, 2.826, -0.133, 0.154, 0.053, 0.025, white);
    }
  }
  a.pool(g, 0, 0.011, 0.078, 8.661, 1.812, 0x241719, 0.676);
  a.plane(g, 0, 0.014, 0.87, 2.698, 1.652, mapped(a, rug, 1.3, 0.8)).rotation.x = -half;
}

export function lobby(a: Art, root: T.Group, boards: Boards, plan: Plan) {
  const g = group(root, 0, lobbyFloor, 0);
  const walls = mapped(a, plaster('#d2a37d'), 4, 2),
    wainscot = 0x663929;
  a.plane(g, 0, -0.014, 5.275, 18.3, 10.698, mapped(a, timber, 5, 4.52)).rotation.x = -half;
  a.plane(g, 0, -0.003, 5.349, 3.684, 10.422, mapped(a, rug, 1.356, 3.812)).rotation.x = -half;
  a.plane(g, 0, 0.001, 5.272, 17.92, 10.413, vignette(a, 0x241716, 0.716)).rotation.x = -half;
  a.plane(g, 0, 0.004, 5.261, 17.96, 10.41, vignette(a, 0x211218, 0.61, true)).rotation.x = -half;
  a.box(g, 0, 4.438, 5.194, 18.22, 0.321, 10.858, 0x302d2d);
  for (let j = -2; j <= 2; j++) {
    const x = j * 3.579;
    a.box(g, x, 4.215, 5.199, 0.094, 0.164, 10.41, black);
    for (let k = 0; k < 4; k++) {
      const z = 1.144 + k * 2.636;
      a.cylinder(g, x, 4.108, z, 0.207, 0.118, black);
      a.cylinder(g, x, 4.039, z, 0.154, 0.031, a.color(0xffefc5, true));
      a.glow(g, x, 4.011, z, 1.477, 0xffbd76, 0.198);
      if (Math.abs(j) < 2) a.pool(g, x, 0.013, z, 5.662, 5.683, 0xffca8b, 0.18, true);
    }
  }
  for (const s of [-1, 1]) {
    a.box(g, s * 9.137, 2.086, 5.182, 0.463, 4.431, 10.713, walls);
    // These arrows name physical locations, so their directions stay fixed
    // even when the menus and text flow from right to left.
    const directions = a.painted(768, 118, (ctx, w, h) => {
      ctx.fillStyle = '#262527';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffebc1';
      ctx.font = 'bold 73px Tahoma,Arial,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t(s < 0 ? 'CONCESSIONS' : 'WARDROBE'), w / 2 - s * 50, h / 2 + 4, w - 140);
      ctx.save();
      ctx.translate(w / 2 + s * 318, h / 2);
      ctx.scale(s, 1);
      ctx.beginPath();
      ctx.moveTo(-44, -8);
      ctx.lineTo(3, -8);
      ctx.lineTo(3, -31);
      ctx.lineTo(42, 0);
      ctx.lineTo(3, 31);
      ctx.lineTo(3, 8);
      ctx.lineTo(-44, 8);
      ctx.fill();
      ctx.restore();
    });
    a.box(g, s * 4.767, 3.682, 0.303, 3.124, 0.519, 0.097, black, 0.03);
    a.plane(g, s * 4.767, 3.682, 0.357, 3.026, 0.472, directions);
    for (const back of [false, true]) {
      const x = s * (back ? 5.579 : 5.399),
        w = back ? 6.815 : 7.208,
        z = back ? 10.393 : 0;
      a.box(g, x, 2.144, z, w, 4.284, back ? 0.4 : 0.468, walls);
      a.box(g, x, 0.63, back ? 10.153 : 0.27, w, 1.26, 0.112, wainscot);
      for (const y of [0.108, 1.278]) a.box(g, x, y, back ? 10.076 : 0.349, w, 0.134, 0.133, wood);
      a.box(g, x, 3.965, back ? 10.111 : 0.309, w, 0.067, 0.137, wood);
      a.box(g, x, 4.033, back ? 10.111 : 0.309, w, 0.023, 0.119, a.color(0xffc385, true));
      for (const d of [-1, 1]) {
        const xx = x + d * 1.607;
        moviePoster(
          a,
          g,
          (back ? (s < 0 ? 2 : 0) : s < 0 ? 1 : 3) + (d < 0 ? 1 : 0),
          xx,
          2.252,
          back ? 10.094 : 0.308,
          back ? Math.PI : 0,
          0.797
        );
        if (d > 0) {
          a.pool(g, x, 3.348, back ? 9.939 : 0.495, 6.877, 4.092, 0xffca87, 0.192, true).rotation.y = back
            ? Math.PI
            : 0;
        }
      }
    }
    for (const z of [1.357, 9.124]) {
      a.model(g, 'Palm', s * 7.842, 0.016, z, 1.237);
      a.pool(g, s * 7.842, 0.022, z, 2.826, 2.432, 0x24151a, 0.747);
    }
    a.box(g, s * 1.838, 1.595, 0.291, 0.171, 3.188, 0.192, black);
    a.box(g, s * 2.149, 1.581, 10.135, 0.121, 3.164, 0.132, black);
    // Ticket validator. A green reader and a narrow slot rest on a steel plinth.
    const gate = group(g, s * 1.542, 0, 0.806);
    a.box(gate, 0, 0.563, 0, 0.223, 1.134, 0.304, metal, 0.038);
    a.box(gate, 0, 0.056, 0, 0.422, 0.112, 0.473, black, 0.027);
    a.box(gate, 0, 1.186, 0, 0.388, 0.251, 0.399, black, 0.048).rotation.x = 0.317;
    a.box(gate, 0, 1.223, 0.166, 0.267, 0.119, 0.078, a.color(0x55d79c, true)).rotation.x = 0.317;
    a.box(gate, 0, 1.083, 0.165, 0.271, 0.029, 0.045, 0x070b0e);
    a.glow(gate, 0, 1.239, 0.261, 0.62, 0x5fff96, 0.346);
    a.pool(gate, 0, 0.017, 0, 0.986, 0.88, 0x221f23, 0.82);
  }
  a.box(g, 0, 3.612, 0, 3.754, 1.449, 0.494, black);
  a.box(g, 0, 3.665, 10.405, 4.596, 1.38, 0.483, black);
  a.plane(g, 0, 3.385, 0.261, 3.672, 0.677, boards.clock);
  a.plane(g, 0, 3.948, 0.268, 3.238, 0.38, a.painted(768, 96, sign(t('AUDITORIUM'))));
  a.plane(
    g,
    0,
    3.397,
    10.138,
    2.469,
    0.449,
    a.painted(512, 96, sign(t('EXIT'), '#165034', '#e3ffde'))
  ).rotation.y = Math.PI;
  snacks(a, g, plan);
  wardrobe(a, g);
}
