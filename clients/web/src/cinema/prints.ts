import * as T from 'three';
import { t } from '../i18n';
import { artText, seedRandom, star, type Art, type CanvasDraw } from './graphics';
import { clockText, type Show } from './contracts';

const ivory = '#fff3d4',
  gold = '#efbf78',
  jade = '#8bd7c3';
const font = '"DejaVu Sans",Tahoma,Arial,sans-serif';
function spot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
export function sign(txt: string, bg = '#141519', color = '#fff7e9', trim?: string): CanvasDraw {
  return (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (trim) {
      ctx.strokeStyle = trim;
      ctx.lineWidth = 5;
      ctx.strokeRect(7, 7, w - 14, h - 14);
    }
    artText(ctx, txt, w / 2, h * 0.536, h * 0.605, color, w * 0.933, font);
  };
}
export function poster(n: number): CanvasDraw {
  // Original advertising art for four imaginary releases. Drawn once at load.
  return (c, w, h) => {
    c.save();
    c.scale(w / 512, h / 768);
    const rand = seedRandom(54 + n),
      index = n % 4;
    const titles = ['PERIHELION', 'NORTHBOUND', 'HALF LIGHT', 'LAST TRAIN'];
    const accent = ['#ff9762', '#aef4f2', '#fed281', '#ff6859'][index];
    const sky = c.createLinearGradient(0, 0, 0, 684);
    sky.addColorStop(0, ['#161627', '#151d31', '#18334c', '#152638'][index]);
    sky.addColorStop(0.7, ['#833b37', '#8abbc5', '#f8a365', '#943452'][index]);
    sky.addColorStop(1, '#0c1222');
    c.fillStyle = sky;
    c.fillRect(0, 0, 512, 768);
    for (let i = 0; i < 148; i++) spot(c, rand() * 512, rand() * 471, rand() * 1.7, '#fff6e3af');
    artText(c, 'AN  O R B I T   P I C T U R E S  RELEASE', 256, 49, 14, ivory, 410);
    if (index === 0) {
      const g = c.createRadialGradient(345, 297, 29, 333, 291, 239);
      g.addColorStop(0, '#fff5cd');
      g.addColorStop(0.7, '#e07049');
      g.addColorStop(1, '#5e263500');
      c.fillStyle = g;
      c.fillRect(0, 44, 512, 488);
      spot(c, 274, 311, 158, '#140f21');
      for (const width of [1, 4, 10, 15]) {
        c.lineWidth = width / 3;
        c.strokeStyle = '#ffb169bd';
        c.beginPath();
        c.ellipse(269, 317, 284 + width * 2, 43 + width, -0.421, 0, Math.PI);
        c.stroke();
      }
      spot(c, 88, 215, 19, '#ffb969');
      spot(c, 84, 219, 18, '#181425');
    } else if (index === 1) {
      spot(c, 336, 198, 82, '#e6eeed');
      for (let j = 0; j < 4; j++) {
        c.fillStyle = ['#7b9baf', '#375575', '#1c324c', '#111d32'][j];
        c.beginPath();
        c.moveTo(0, 518);
        let y = 361 + j * 56;
        for (let x = 0; x <= 544; x += 16) {
          y = Math.max(220, Math.min(500, y + rand() * 74 - 35));
          c.lineTo(x, y - Math.sin(x / 69 + j) * 48);
        }
        c.lineTo(512, 724);
        c.lineTo(0, 724);
        c.fill();
      }
      c.fillStyle = '#061826';
      for (let i = 0; i < 80; i++) {
        const x = rand() * 512,
          y = 401 + rand() * 71;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 25, y + 99);
        c.lineTo(x + 25, y + 99);
        c.fill();
      }
    } else if (index === 2) {
      spot(c, 189, 304, 126, '#fac575');
      c.fillStyle = '#142333';
      c.fillRect(0, 389, 512, 218);
      for (let j = 0; j < 108; j++) {
        c.fillStyle = j % 3 ? '#547174' : '#e2a565';
        c.fillRect(rand() * 512, 390 + rand() * 116, rand() * 55, 1.9);
      }
      c.fillStyle = '#0a1525';
      c.beginPath();
      c.moveTo(271, 412);
      c.lineTo(289, 186);
      c.lineTo(328, 186);
      c.lineTo(350, 412);
      c.fill();
      c.fillRect(271, 167, 76, 45);
      c.fillRect(289, 142, 36, 39);
      c.fillStyle = '#ffecac';
      c.fillRect(278, 173, 62, 18);
      c.fillStyle = '#ffdbab4f';
      c.beginPath();
      c.moveTo(277, 174);
      c.lineTo(0, 67);
      c.lineTo(0, 214);
      c.lineTo(277, 190);
      c.fill();
    } else {
      for (let i = 0; i < 29; i++) {
        const x = rand() * 512,
          y = 156 + rand() * 250;
        c.fillStyle = '#121d31';
        c.fillRect(x, y, 54, 465);
        for (let j = 0; j < 7; j++)
          for (let k = 0; k < 4; k++) {
            c.fillStyle = rand() > 0.5 ? '#fb9581' : '#25354b';
            c.fillRect(x + 6 + k * 11, y + 10 + j * 19, 5, 7);
          }
      }
      c.fillStyle = '#0e101c';
      c.fillRect(0, 435, 512, 151);
      for (let i = -1; i < 6; i++) {
        c.fillStyle = i % 2 ? '#ef7a62' : '#6dc3cd';
        c.fillRect(i * 105, 455, 83, 28);
      }
      c.fillStyle = accent;
      c.fillRect(0, 493, 512, 8);
    }
    const fade = c.createLinearGradient(0, 436, 0, 760);
    fade.addColorStop(0, '#06061100');
    fade.addColorStop(0.56, '#080c18');
    fade.addColorStop(1, '#050813');
    c.fillStyle = fade;
    c.fillRect(0, 436, 512, 333);
    artText(c, titles[index], 256, 592, 73, ivory, 461, font);
    artText(
      c,
      [
        'B E Y O N D   T H E   S U N',
        'I N T O   T H E   I C E',
        'T I D E S   W I L L   T U R N',
        'N O   R E T U R N',
      ][index],
      256,
      662,
      20,
      accent,
      442,
      font
    );
    artText(c, 'S C R E E N I N G   S O O N', 256, 722, 16, '#a1a1b5', 359);
    c.restore();
  };
}
export type ScreenMessage = 'none' | 'file' | 'buffer' | 'error' | 'short';
export class Boards {
  readonly clock: T.MeshBasicMaterial;
  readonly screen: T.MeshBasicMaterial;
  private last = '';
  constructor(art: Art) {
    this.clock = art.material(new T.MeshBasicMaterial({ map: art.texture(1024, 180, () => {}) }));
    this.screen = art.material(new T.MeshBasicMaterial({ map: art.texture(1280, 720, () => {}) }));
  }
  update(show: Show, now: number, message: ScreenMessage) {
    const seconds = show.phase === 'countdown' ? clockText(show.startsAt - now) : '';
    const key = [seconds, message, show.phase].join();
    if (key === this.last) return;
    this.last = key;
    const label =
      show.phase === 'playing'
        ? t('Now showing')
        : show.phase === 'ended'
          ? t('The end')
          : show.phase === 'waiting'
            ? t('Between shows')
            : show.startsAt <= now
              ? t('Waiting for host')
              : t('Starts in {time}', { time: seconds });
    const clock = this.clock.map!.image as HTMLCanvasElement;
    sign(label, '#132538', '#ffebac', '#e9a443')(clock.getContext('2d')!, clock.width, clock.height);
    this.clock.map!.needsUpdate = true;
    const screen = this.screen.map!.image as HTMLCanvasElement,
      c = screen.getContext('2d')!;
    const g = c.createRadialGradient(640, 350, 48, 640, 350, 782);
    g.addColorStop(0, '#1c5e67');
    g.addColorStop(1, '#101427');
    c.fillStyle = g;
    c.fillRect(0, 0, 1280, 720);
    c.strokeStyle = '#e7ae54';
    c.lineWidth = 4;
    c.strokeRect(44, 40, 1192, 640);
    c.lineWidth = 1;
    c.strokeRect(58, 54, 1164, 612);
    for (const x of [57, 1223]) for (const y of [55, 665]) star(c, x, y, 28, gold);
    for (let i = -2; i <= 2; i++)
      star(c, 640 + 69 * i, 167 + 12 * Math.abs(i), i === 0 ? 37 : 16, gold, 5, 0.52);
    artText(c, 'w a t c h p a r t y', 640, 270, 54, jade, 1000, font);
    const movieStatus =
      message === 'file'
        ? t('Choose your local copy')
        : message === 'error'
          ? t('Playback unavailable')
          : message === 'short'
            ? t('Your copy has ended')
            : t('Preparing the cinema');
    artText(c, show.phase === 'playing' ? movieStatus : label, 640, 398, 125, ivory, 1090, font);
    artText(
      c,
      show.phase === 'ended' ? t('Stay for the next film') : t('Enjoy the show'),
      640,
      541,
      47,
      gold,
      980,
      font
    );
    this.screen.map!.needsUpdate = true;
  }
}
