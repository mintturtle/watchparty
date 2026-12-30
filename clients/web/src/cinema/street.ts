import * as T from 'three';
import { t } from '../i18n';
import { group, artText, seedRandom, type Art } from './graphics';
import { brick, oldBrick, tile, mapped, plaster, sheen, vignette } from './surfaces';
import { type Boards, poster, sign } from './prints';

export const lobbyFloor = 1.35;
const half = Math.PI / 2,
  steel = 0x28282d,
  metal = 0x515256,
  trim = 0x91857a;
const cream = 0xffefca;

export function moviePoster(
  a: Art,
  root: T.Group,
  index: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale = 1
) {
  const panel = group(root, x, y, z);
  panel.rotation.y = yaw;
  panel.scale.setScalar(scale);
  a.box(panel, 0, 0, 0, 1.695, 2.486, 0.152, steel, 0.033);
  a.box(panel, 0, 0, 0.082, 1.594, 2.378, 0.031, metal);
  a.plane(panel, 0, 0, 0.101, 1.539, 2.313, a.painted(512, 768, poster(index)));
  a.plane(panel, 0, 0, 0.105, 1.539, 2.313, sheen(a, 0xdbe0ff, 0.087));
  a.box(panel, 0, 1.297, 0.103, 1.248, 0.092, 0.243, steel);
  a.box(panel, 0, 1.245, 0.143, 1.103, 0.019, 0.119, a.color(cream, true));
  a.pool(panel, 0, 1.174, 0.178, 2.65, 0.879, 0xffd49d, 0.27, true).rotation.x = 0;
}

function sky(a: Art, root: T.Group) {
  const g = a.shape('sky', () => new T.SphereGeometry(64, 24, 16));
  const map = a.texture(16, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1c344f');
    g.addColorStop(0.31, '#587a9f');
    g.addColorStop(0.41, '#a4b8c5');
    g.addColorStop(0.48, '#eed0ac');
    g.addColorStop(0.6, '#a7acb3');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const mat = a.material(new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, depthWrite: false }));
  a.mesh(root, g, mat, 0, 0, 11);
}

function windows(a: Art, root: T.Group) {
  const glass = a.painted(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#242b3b');
    g.addColorStop(0.24, '#354152');
    g.addColorStop(0.84, '#475976');
    g.addColorStop(1, '#667281');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#18202aab';
    const rand = seedRandom(484);
    for (let i = 0; i < 11; i++) {
      const y = rand() * 50 + 162;
      c.fillRect(i * 25, y, 26, 100);
    }
    c.fillStyle = '#18202c51';
    for (let j = 0; j < 110; j += 10) c.fillRect(0, j, w, 8);
  });
  const lit = a.painted(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, 129, 28, w / 2, 129, 162);
    g.addColorStop(0, '#e4b685');
    g.addColorStop(1, '#594443');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#392929a6';
    for (let j = 0; j < 175; j += 9) c.fillRect(0, j, w, 5);
    c.fillRect(0, 0, 34, h);
    c.fillRect(212, 0, 44, h);
  });
  return (
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    light: boolean,
    split = 2
  ) => {
    const g = group(parent, x, y, z);
    a.box(g, 0, 0, 0, w + 0.18, h + 0.2, 0.16, 0x211e23);
    a.plane(g, 0, 0, 0.086, w, h, light ? lit : glass);
    a.box(g, 0, h * 0.096, 0.122, w + 0.06, 0.074, 0.09, steel);
    for (let j = 1; j < split; j++) a.box(g, -w / 2 + (w * j) / split, 0, 0.118, 0.074, h, 0.084, steel);
    for (const s of [-1, 1]) a.box(g, s * w * 0.5, 0, 0.13, 0.081, h + 0.139, 0.099, metal);
    a.box(g, 0, -h / 2 - 0.121, 0.091, w + 0.44, 0.149, 0.395, trim);
    a.box(g, 0, h / 2 + 0.102, 0.017, w + 0.343, 0.148, 0.246, 0x553f38);
  };
}

function neighborhood(a: Art, root: T.Group, windowFrame: ReturnType<typeof windows>) {
  const rand = seedRandom(974);
  const road = mapped(a, plaster('#343642'), 6, 1);
  a.plane(root, 0, -0.017, 16.3, 96, 12.6, mapped(a, tile, 29, 3.8)).rotation.x = -half;
  a.plane(root, 0, -0.155, 30, 96, 16, road).rotation.x = -half;
  a.box(root, 0, -0.166, 38.8, 96, 0.309, 4.7, trim);
  const brickA = mapped(a, oldBrick, 3.25, 4.21),
    brickB = mapped(a, brick, 3.12, 3.25);
  for (let i = -21; i <= 21; i++) {
    a.box(root, i * 2.15, -0.087, 22.622, 2.134, 0.15, 0.227, 0x938e88, 0.021);
    if (i % 2 === 0) a.box(root, i * 2.15, -0.14, 29.3, 2.07, 0.015, 0.129, 0xe6dbb7);
  }
  for (const z of [23.47, 35.67]) a.box(root, 0, -0.142, z, 90, 0.012, 0.086, 0xd2c7af);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const far = i >= 3,
        w = 8.67;
      const street = group(
        root,
        s * ((far ? i - 3 : i) * w + (far ? w * 0.5 : 13.33)),
        -0.02,
        far ? 39.85 : 10.47
      );
      if (far) street.rotation.y = Math.PI;
      const floors = 2 + Math.floor(rand() * 3);
      const h = 3.55 * floors + 0.5;
      a.box(street, 0, h / 2, -2.61, w, h, 5.22, i % 3 ? brickA : brickB);
      a.box(street, 0, h, 0.04, w + 0.046, 0.227, 0.43, steel);
      a.box(street, 0, 0.304, 0.031, w, 0.608, 0.184, 0x524a48);
      for (let j = 0; j < floors; j++) {
        for (const x of [-2.68, 0, 2.68]) {
          windowFrame(street, x, 2.02 + j * 3.55, 0.093, 1.8, j === 0 ? 2.16 : 1.75, rand() > 0.787);
        }
      }
      a.box(street, 0, 3.491, 0.063, w, 0.174, 0.395, metal);
      a.box(street, 0, h + 0.579, -1.86, 3, 0.974, 2.5, metal);
    }
    // Asphalt edge, street furniture and tree pits keep the pavement readable.
    for (const x of [9.44, 19.81]) {
      a.model(root, 'Lamp', s * x, 0, 19.69, 1.35);
      a.glow(root, s * x, 4.19, 19.69, 2.97, 0xffce88, 0.44);
      a.pool(root, s * x, 0.008, 19.69, 7, 6, 0xffd2a7, 0.23, true);
      a.pool(root, s * x, 0.023, 19.69, 1.82, 1.45, 0x18131a, 0.9);
    }
    const tree = group(root, s * 10.562, 0, 15.77);
    a.box(tree, 0, 0.027, 0, 2.635, 0.075, 2.509, metal);
    a.box(tree, 0, 0.067, 0, 2.397, 0.081, 2.262, 0x2a2928);
    a.cylinder(tree, 0, 1.588, 0, 0.211, 3.25, 0x49352c, 0.121, 9);
    for (let i = 0; i < 14; i++) {
      const x = rand() * 3.89 - 1.944,
        z = rand() * 3.89 - 1.944,
        y = 3.79 + rand() * 2;
      a.line(tree, [0, 1.94 + rand() * 0.95, 0], [x, y, z], 0.05, 0x49352c);
      a.ball(
        tree,
        x,
        y,
        z,
        1.66 + rand(),
        1.42 + rand(),
        1.77 + rand(),
        [0x475833, 0x344734, 0x4a6035, 0x54683e][i % 4],
        7
      ).rotation.y = rand() * 6.2;
    }
    a.pool(tree, 0, 0.009, 0, 10, 8, 0x1d1923, 0.781);
    const bin = group(root, s * 9.38, 0, 12.19);
    a.cylinder(bin, 0, 0.512, 0, 0.373, 1.011, steel, 0.42);
    for (const h of [0.183, 0.857, 1.034]) a.cylinder(bin, 0, h, 0, 0.43, 0.042, metal);
    a.cylinder(bin, 0, 1.008, 0, 0.354, 0.085, 0x16161b);
    a.pool(bin, 0, 0.01, 0, 2.067, 1.69, 0x211d23, 0.77);
  }
}

// The canopy is built from a central letter box, two chamfered wings,
// rows of individually recessed bulbs and struts anchored to the brickwork.
function canopy(a: Art, front: T.Group, boards: Boards) {
  const steelDark = 0x202126,
    light = a.color(cream, true);
  const g = group(front, 0, 3.723, 1.79);
  a.box(g, 0, 0.026, -0.611, 12.619, 0.354, 2.494, steelDark);
  a.box(g, 0, 0.067, 0.954, 9.403, 0.351, 1.766, steelDark);
  a.box(g, 0, -0.145, -0.143, 9.21, 0.137, 3.834, 0x832e2a);
  for (let j = -1; j <= 1; j++) {
    for (let i = -4; i <= 4; i++) {
      a.cylinder(g, i * 1.024, -0.219, j * 1.098, 0.131, 0.039, 0x312c30);
      a.cylinder(g, i * 1.024, -0.242, j * 1.098, 0.09, 0.015, light);
      if (i % 2 === 0 && j !== 0) a.glow(g, i * 1.024, -0.291, j * 1.098, 1.272, 0xffc882, 0.236);
    }
  }
  const name = a.painted(2048, 256, (c, w, h) => {
    c.fillStyle = '#191a1e';
    c.fillRect(0, 0, w, h);
    c.shadowColor = '#fff1ba';
    c.shadowBlur = 18;
    artText(c, 'W A T C H P A R T Y', w / 2, h * 0.546, 185, '#fff6df', w * 0.924, 'Arial, sans-serif');
  });
  const face = (parent: T.Group, width: number, main: boolean) => {
    a.box(parent, 0, 0.437, 0, width, 1.125, 0.25, steelDark);
    for (const d of [-1, 1]) {
      a.box(parent, 0, 0.434 + d * 0.534, 0.083, width + 0.04, 0.121, 0.189, metal);
      a.box(parent, 0, 0.434 + d * 0.458, 0.148, width, 0.045, 0.089, 0xb8a587);
    }
    if (main) {
      a.plane(parent, 0, 0.435, 0.134, width - 0.021, 0.865, name);
      for (let i = 0; i < 31; i++) {
        const x = (i / 30 - 0.5) * (width - 0.157);
        for (const y of [-0.099, 0.965]) a.ball(parent, x, y, 0.197, 0.07, 0.07, 0.064, light, 8);
      }
    } else {
      a.box(parent, 0, 0.425, 0.145, width - 0.183, 0.832, 0.042, a.color(0xe1dcc8, true));
      for (const h of [0.279, 0.56]) a.box(parent, 0, h, 0.183, width - 0.195, 0.036, 0.035, 0x60594f);
    }
  };
  face(group(g, 0, 0, 1.771), 9.37, true);
  for (const s of [-1, 1]) {
    const wing = group(g, s * 5.508, 0, 1.064);
    wing.rotation.y = 0.866 * s;
    face(wing, 2.231, false);
    a.box(g, s * 6.324, 0.413, -0.795, 0.183, 1.068, 2.398, steel);
    for (const x of [2.67, 4.43]) {
      a.line(g, [s * x, 1.015, 1.625], [s * x, 3.791, -1.65], 0.033, steel);
      a.box(g, s * x, 3.783, -1.619, 0.234, 0.312, 0.074, metal);
    }
  }
  const blade = group(g, 0, 1.478, 1.649);
  a.box(blade, 0, 0, 0, 3.427, 0.927, 0.155, steel);
  const bulbs = a.painted(1024, 268, (c, w, h) => {
    c.fillStyle = '#1f2024';
    c.fillRect(0, 0, w, h);
    c.shadowColor = '#ffd782';
    c.shadowBlur = 28;
    artText(c, t('CINEMA'), w / 2, h * 0.547, 209, '#ffdea2', w * 0.918);
  });
  a.plane(blade, 0, 0, 0.085, 3.402, 0.903, bulbs);
  for (const s of [-1, 1]) {
    a.box(blade, s * 1.746, 0.035, 0, 0.098, 1.079, 0.208, metal);
    a.box(blade, s * 1.747, 0.037, 0.113, 0.042, 1.051, 0.032, light);
  }
  a.box(front, 0, 3.213, 0.26, 4.514, 0.789, 0.238, steel);
  a.plane(front, 0, 3.201, 0.387, 4.298, 0.693, boards.clock);
  a.pool(front, 0, 0.019, 1.928, 14.69, 7.707, 0xffc587, 0.24, true);
  a.pool(front, 0, 4.937, 0.194, 16.2, 6.052, 0x170f14, 0.43).rotation.x = 0;
}

function ticketOffice(a: Art, front: T.Group, price: number) {
  const g = group(front, -3.55, 0, 1.101);
  const enamel = 0x823939;
  a.box(g, 0, 0.532, 0, 2.886, 1.064, 2.003, enamel, 0.046);
  a.box(g, 0, 0.107, 0, 2.91, 0.198, 2.017, steel);
  a.box(g, 0, 0.612, 1.015, 2.62, 0.653, 0.062, 0xaf5140, 0.028);
  a.box(g, 0, 1.072, 0.038, 3.031, 0.126, 2.159, 0xe0cebb, 0.031);
  const glass = sheen(a, 0xf2f7ff, 0.224);
  for (const s of [-1, 1]) {
    a.plane(g, s * 1.399, 1.987, 0.021, 1.94, 1.834, glass).rotation.y = s * half;
    for (const z of [-0.918, 0.958]) a.box(g, s * 1.398, 1.975, z, 0.114, 1.89, 0.114, steel);
    a.box(g, s * 0.716, 2.106, 0.969, 0.064, 1.374, 0.063, metal);
    a.plane(g, s * 1.033, 1.962, 0.972, 0.643, 1.688, glass);
  }
  a.plane(g, 0, 2.285, 0.973, 1.395, 1.049, glass);

  a.box(g, 0, 2.89, 0, 2.974, 0.52, 2.139, steel, 0.047);
  a.plane(g, 0, 2.897, 1.079, 2.803, 0.443, a.painted(768, 128, sign(t('TICKETS'), '#331c1d', '#fff3cd')));
  a.box(g, 0, 2.584, 0.807, 2.697, 0.047, 0.362, a.color(cream, true));
  a.glow(g, 0, 2.568, 0.902, 2.049, 0xffcf97, 0.221);
  a.model(g, 'Register', 0.964, 1.136, 0.605, 0.941);
  for (let i = 0; i < 5; i++)
    a.model(g, 'Ticket', -0.357, 1.148 + 0.026 * i, 0.683, 0.736).rotation.set(-half, 0.042, i * 0.053);
  a.box(g, -0.979, 1.323, 0.804, 0.647, 0.368, 0.052, steel).rotation.x = -0.14;
  a.plane(
    g,
    -0.979,
    1.329,
    0.836,
    0.605,
    0.322,
    a.painted(256, 128, (c, w, h) => {
      c.fillStyle = '#182123';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f9b845';
      c.beginPath();
      c.arc(76, 64, 37, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ffeda5';
      c.lineWidth = 7;
      c.stroke();
      artText(c, '★', 76, 67, 48, '#995327', 59);
      artText(c, String(price), 172, 69, 92, '#fff5da', 103);
    })
  ).rotation.x = -0.14;
  a.pool(g, 0, 0.025, 0.889, 5.11, 2.39, 0x181418, 0.68);
}

export function exterior(a: Art, root: T.Group, boards: Boards, price: number) {
  const street = group(root, 0, lobbyFloor, 0),
    windowFrame = windows(a, street);
  sky(a, street);
  neighborhood(a, street, windowFrame);
  const front = group(street, 0, 0, 10.577);
  const stone = mapped(a, brick, 6.75, 2.13);
  a.box(front, 0, 6.33, -0.502, 18.05, 5.773, 0.976, stone);
  a.box(front, 0, 9.217, -0.401, 18.439, 0.259, 1.44, steel);
  a.box(front, 0, 8.981, 0.014, 18.251, 0.129, 0.312, metal);
  a.box(front, 0, 4.317, 0.081, 18.217, 0.27, 0.39, steel);
  a.box(front, 0, 3.899, 0.072, 18.097, 0.691, 0.21, 0x462e2a);
  const groundBrick = mapped(a, brick, 2.542, 1.485);
  for (const s of [-1, 1]) {
    a.box(front, s * 5.597, 1.82, -0.105, 6.823, 3.646, 0.345, groundBrick);
    a.box(front, s * 5.597, 0.133, 0.044, 6.82, 0.262, 0.111, metal);
    for (const x of [2.159, 5.474, 8.689]) {
      a.box(front, s * x, 4.421, 0.059, 0.298, 8.896, 0.201, 0x4d3834);
      a.box(front, s * x, 4.444, 0.161, 0.148, 8.891, 0.068, 0x60443c);
      a.box(front, s * x, 0.651, 0.121, 0.443, 1.301, 0.359, steel);
    }
    for (const x of [3.839, 7.087]) windowFrame(front, s * x, 6.65, 0.031, 2.199, 2.01, false, 2);
    moviePoster(a, front, s < 0 ? 0 : 1, s * 7.034, 1.772, 0.146, 0, 1.061);
    a.pool(front, s * 7.069, 0.007, 0.32, 4.28, 3.72, 0x241d21, 0.52);
    a.pool(front, s * 7.069, 2.926, 0.249, 2.784, 2.571, 0xffd5a2, 0.23, true).rotation.x = 0;
    a.box(front, s * 2.119, 1.472, 0.064, 0.149, 2.933, 0.243, steel);
    a.box(front, s * 2.372, 2.464, 0.161, 0.273, 0.43, 0.112, metal);
    a.box(front, s * 2.372, 2.464, 0.23, 0.182, 0.284, 0.063, a.color(cream, true));
    a.glow(front, s * 2.372, 2.464, 0.413, 1.66, 0xffc58a, 0.28);
  }
  windowFrame(front, 0, 6.847, 0.027, 3.229, 2.651, true, 3);
  moviePoster(a, front, 2, 3.84, 1.731, 0.177, 0, 1.064);
  a.model(front, 'Palm', 5.166, -0.007, 0.695, 0.91);
  a.pool(front, 5.166, 0.021, 0.703, 1.772, 1.656, 0x160d17, 0.708);
  a.box(front, 0, 0.015, -0.069, 4.18, 0.032, 0.627, metal);
  a.plane(front, 0, 0.015, 0.982, 3.575, 1.584, mapped(a, plaster('#353239'), 4, 2)).rotation.x = -half;
  a.plane(
    front,
    0,
    0.019,
    1.138,
    3.173,
    0.526,
    a.painted(512, 96, sign(t('ENTRANCE'), '#353239', '#beb5ab'))
  ).rotation.x = -half;
  a.plane(front, 0, 0.004, 0.364, 18, 1.815, vignette(a, 0x171217, 0.485, true)).rotation.x = -half;
  canopy(a, front, boards);
  ticketOffice(a, front, price);
}
