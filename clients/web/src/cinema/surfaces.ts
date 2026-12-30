import * as T from 'three';
import { seedRandom, type Art, type CanvasDraw } from './graphics';

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, seed = 12) {
  const rand = seedRandom(seed);
  const image = ctx.getImageData(0, 0, w, h),
    data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const shift = (rand() + rand() - 1) * amount;
    data[i] += shift;
    data[i + 1] += shift;
    data[i + 2] += shift;
  }
  ctx.putImageData(image, 0, 0);
}
function wall(colors: string[], joint: string): CanvasDraw {
  return (ctx, w, h) => {
    const rand = seedRandom(3104);
    ctx.fillStyle = joint;
    ctx.fillRect(0, 0, w, h);
    const bw = w / 8,
      bh = h / 16;
    for (let i = 0; i < 16; i++)
      for (let j = -1; j < 8; j++) {
        const left = (j + (i % 2) * 0.5) * bw + 2,
          top = i * bh + 1.6;
        ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
        ctx.beginPath();
        ctx.roundRect(left, top, bw - 3.8, bh - 3.4, 1 + rand() * 2);
        ctx.fill();
        ctx.fillStyle = '#fffbdd35';
        ctx.fillRect(left + 2, top, bw - 9, 1.25);
        ctx.fillStyle = '#180b134a';
        ctx.fillRect(left + 2, top + bh - 4, bw - 7, 1.5);
        for (let k = 0; k < 14; k++) {
          ctx.fillStyle = rand() > 0.5 ? '#15091712' : '#fffada11';
          ctx.fillRect(left + (bw - 13) * rand(), top + (bh - 7) * rand(), rand() * 10 + 1, rand() * 3);
        }
      }
    noise(ctx, w, h, 34);
  };
}
export const brick = wall(
  ['#a35a42', '#94523b', '#b4694b', '#965039', '#ad644a', '#9d5439', '#965644'],
  '#83665b'
);
export const oldBrick = wall(['#564649', '#514044', '#594947', '#664f4c', '#554947'], '#483b3f');
export const tile: CanvasDraw = (ctx, w, h) => {
  const rand = seedRandom(56);
  ctx.fillStyle = '#595662';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = (i * w) / 4,
        y = (j * h) / 4,
        r = 4 + rand() * 4;
      ctx.fillStyle = ['#a4a49f', '#aaa7a0', '#a4a4a1', '#b3aca4'][Math.floor(rand() * 4)];
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, w / 4 - 3, h / 4 - 3, r * 0.6);
      ctx.fill();
      ctx.fillStyle = '#e1ddd3';
      ctx.fillRect(x + 1, y + 1, w / 4 - 3, 1.8);
      ctx.fillStyle = '#5e5656';
      ctx.fillRect(x, y + h / 4 - 3, w / 4, 2);
    }
  noise(ctx, w, h, 19);
};
export const timber: CanvasDraw = (c, w, h) => {
  const rand = seedRandom(4321);
  c.fillStyle = '#382122';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const start = -rand() * 0.31 * w;
    for (let j = 0; j < 3; j++) {
      const x = start + (j * w) / 2,
        y = (i * h) / 8;
      c.fillStyle = ['#995741', '#8a4c37', '#8d513c', '#9c5c46', '#a56144', '#8b4937'][
        Math.floor(rand() * 6)
      ];
      c.fillRect(x + 1, y + 1, w / 2 - 2, h / 8 - 2);
      c.fillStyle = '#f9c39025';
      c.fillRect(x + 3, y + 1, w / 2 - 6, 1.75);
      for (let k = 0; k < 44; k++) {
        c.fillStyle = rand() > 0.5 ? '#4b181012' : '#efc5881b';
        c.fillRect(x + (rand() * w) / 3, y + rand() * (h / 8 - 4), 9 + rand() * 55, 1 + rand());
      }
    }
  }
  noise(c, w, h, 14);
};
export const rug: CanvasDraw = (c, w, h) => {
  c.fillStyle = '#251f34';
  c.fillRect(0, 0, w, h);
  const rand = seedRandom(789);
  for (let i = 0; i < 670; i++) {
    const x = rand() * w,
      y = rand() * h;
    c.save();
    c.translate(x, y);
    c.rotate(rand() * Math.PI);
    c.strokeStyle = ['#c55a45', '#507f9e', '#eaaf55', '#9d4c73', '#3e817d'][i % 5];
    c.lineWidth = 2 + rand() * 1.5;
    c.beginPath();
    if (i % 3 === 0) c.arc(0, 0, 3 + rand() * 4, 0.8, 4.7);
    else if (i % 3 === 1) {
      c.moveTo(-5, -1);
      c.lineTo(3, -2);
      c.lineTo(-2, 6);
      c.closePath();
    } else {
      c.moveTo(0, 0);
      c.lineTo(6, 1);
      c.lineTo(2, 7);
      c.lineTo(10, 8);
    }
    c.stroke();
    c.restore();
  }
  noise(c, w, h, 38);
};
export function plaster(color: string): CanvasDraw {
  return (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 11);
  };
}
export const panelFabric: CanvasDraw = (ctx, w, h) => {
  ctx.fillStyle = '#502432';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4) {
    ctx.fillStyle = '#2818224a';
    ctx.fillRect(i, 0, 1, h);
    ctx.fillStyle = '#a95a620e';
    ctx.fillRect(0, i, w, 2);
  }
  noise(ctx, w, h, 14);
};
export function mapped(a: Art, draw: CanvasDraw, x: number, y: number, size = 512) {
  const map = a.texture(size, size, draw);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(x, y);
  return a.material(new T.MeshLambertMaterial({ map }));
}
export function vignette(a: Art, color: number, opacity: number, vertical = false) {
  const map = a.texture(128, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, vertical ? 0 : w, vertical ? h : 0);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.096, 'rgba(255,255,255,.25)');
    g.addColorStop(0.3, 'rgba(255,255,255,0)');
    g.addColorStop(0.73, 'rgba(255,255,255,0)');
    g.addColorStop(0.96, 'rgba(255,255,255,.4)');
    g.addColorStop(1, '#fff');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  return a.material(new T.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false }));
}
export function sheen(a: Art, color: number, opacity = 0.18) {
  const map = a.texture(128, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, '#abb7ca');
    g.addColorStop(0.34, '#4e5867');
    g.addColorStop(0.52, '#93b7d0');
    g.addColorStop(1, '#bfd0e3');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (const x of [25, 38, 96]) {
      c.fillStyle = '#fafaff49';
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 10, 0);
      c.lineTo(x - 23, h);
      c.lineTo(x - 33, h);
      c.fill();
    }
  });
  return a.material(
    new T.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })
  );
}
