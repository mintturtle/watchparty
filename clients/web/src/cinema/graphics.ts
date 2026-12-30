import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import miniaturesUrl from './assets/miniatures.glb?url';

export const palette = {
  ink: 0x211c32,
  dark: 0x15213a,
  petrol: 0x104150,
  tile: 0x18616a,
  mint: 0x57d8c0,
  jade: 0x33928c,
  gold: 0xffbd52,
  brass: 0xc57836,
  light: 0xffefb8,
  cream: 0xffe6bf,
  coral: 0xf56455,
  red: 0xc83146,
  wine: 0x771b3c,
  plum: 0x4c1b33,
  velvet: 0x982039,
  wood: 0x813e37,
};
type Shape = T.BufferGeometry;
type Paint = T.Material | number | string;
export type CanvasDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
export function seedRandom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function attach<TObject extends T.Object3D>(group: T.Object3D, obj: TObject, x = 0, y = 0, z = 0) {
  group.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  return attach(parent, new T.Group(), x, y, z);
}
export function drawTexture(w: number, h: number, draw: CanvasDraw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
export const artText = (
  ctx: CanvasRenderingContext2D,
  txt: string,
  x: number,
  y: number,
  size: number,
  color: string,
  max: number,
  font = 'Arial, sans-serif'
) => {
  ctx.font = '900 ' + size + 'px ' + font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(txt, x, y, max);
};
export function star(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  n = 4,
  ratio = 0.38
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 2 * n; i++) {
    const a = (i * Math.PI) / n,
      d = i % 2 ? r * ratio : r;
    ctx.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

/** Per-visit caches. All GPU allocations, including detached props and
 * dye variants, are disposed together when this view is closed. */
export class Art {
  private materials = new Set<T.Material>();
  private textures = new Set<T.Texture>();
  private geometry = new Map<string, Shape>();
  private palette = new Map<string, T.Material>();
  private solid = new Set<T.Material>();
  readonly glowMap: T.Texture;
  private modelMaterial: T.MeshLambertMaterial;
  constructor() {
    this.glowMap = this.texture(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.24, 'rgba(255,255,255,.55)');
      g.addColorStop(0.63, 'rgba(255,255,255,.13)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    });
    this.modelMaterial = this.material(new T.MeshLambertMaterial({ vertexColors: true }));
  }
  async load(signal: AbortSignal) {
    const response = await fetch(miniaturesUrl, { signal, credentials: 'same-origin' });
    if (!response.ok) throw Error('CINEMA_ASSETS');
    const glb = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
    glb.scene.traverse(obj => {
      if (!(obj instanceof T.Mesh)) return;
      if (signal.aborted) obj.geometry.dispose();
      else this.geometry.set(obj.name, obj.geometry);
      obj.material.dispose();
    });
    signal.throwIfAborted();
  }
  material<M extends T.Material>(m: M) {
    this.materials.add(m);
    return m;
  }
  texture(w: number, h: number, draw: CanvasDraw) {
    const map = drawTexture(w, h, draw);
    this.textures.add(map);
    return map;
  }
  painted(w: number, h: number, draw: CanvasDraw, lit = false) {
    const map = this.texture(w, h, draw);
    return lit
      ? this.material(new T.MeshLambertMaterial({ map }))
      : this.material(new T.MeshBasicMaterial({ map }));
  }
  color(code: number | string, flat = false) {
    const key = (flat ? 'u' : 'l') + code;
    let m = this.palette.get(key);
    if (!m) {
      m = this.material(
        flat ? new T.MeshBasicMaterial({ color: code }) : new T.MeshLambertMaterial({ color: code })
      );
      this.solid.add(m);
      this.palette.set(key, m);
    }
    return m;
  }
  shape(key: string, create: () => Shape) {
    let g = this.geometry.get(key);
    if (!g) {
      g = create();
      this.geometry.set(key, g);
    }
    return g;
  }
  mesh(parent: T.Object3D, g: Shape, paint: Paint, x: number, y: number, z: number) {
    return attach(parent, new T.Mesh(g, paint instanceof T.Material ? paint : this.color(paint)), x, y, z);
  }
  box(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: Paint,
    r = 0
  ) {
    const key = r ? [w, h, d, r].join('/') : 'unit';
    const g = this.shape(key, () => (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry()));
    const m = this.mesh(parent, g, paint, x, y, z);
    if (!r) m.scale.set(w, h, d);
    return m;
  }
  ball(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: Paint,
    detail = 12
  ) {
    const m = this.mesh(
      parent,
      this.shape(
        'sphere' + detail,
        () => new T.SphereGeometry(0.5, detail, Math.max(5, Math.round(detail * 0.63)))
      ),
      paint,
      x,
      y,
      z
    );
    m.scale.set(w, h, d);
    return m;
  }
  cylinder(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    paint: Paint,
    top = r,
    sides = 16
  ) {
    const ratio = top / r;
    const g = this.shape('c' + sides + '-' + ratio, () => new T.CylinderGeometry(ratio, 1, 1, sides));
    const m = this.mesh(parent, g, paint, x, y, z);
    m.scale.set(r, h, r);
    return m;
  }
  line(parent: T.Object3D, from: number[], to: number[], r: number, paint: Paint) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5);
    const m = this.cylinder(parent, mid.x, mid.y, mid.z, r, a.distanceTo(b), paint, r, 8);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
    return m;
  }
  plane(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, paint: Paint) {
    const m = this.mesh(
      parent,
      this.shape('plane', () => new T.PlaneGeometry(1, 1)),
      paint,
      x,
      y,
      z
    );
    m.scale.set(w, h, 1);
    return m;
  }
  ring(parent: T.Object3D, x: number, y: number, z: number, r: number, t: number, paint: Paint) {
    const g = this.shape('ring' + t / r, () => new T.TorusGeometry(1, t / r, 6, 24));
    const m = this.mesh(parent, g, paint, x, y, z);
    m.scale.setScalar(r);
    return m;
  }
  modelGeometry(name: string, dye?: string) {
    const base = this.geometry.get(name);
    if (!base) throw Error('CINEMA_MODEL');
    return !dye
      ? base
      : this.shape(name + dye, () => {
          const geom = base.clone(),
            color = geom.getAttribute('color'),
            tint = new T.Color(dye);
          const nail = tint.clone().lerp(new T.Color(0xf6c0ad), 0.38);
          for (let i = 0; i < color.count; i++) {
            if (color.getX(i) > 0.95 && color.getY(i) < 0.09 && color.getZ(i) > 0.95) {
              const c = color.getY(i) > 0.025 ? nail : tint;
              color.setXYZ(i, c.r, c.g, c.b);
            }
          }
          return geom;
        });
  }
  model(parent: T.Object3D, name: string, x: number, y: number, z: number, scale = 1, dye?: string) {
    const m = this.mesh(parent, this.modelGeometry(name, dye), this.modelMaterial, x, y, z);
    m.scale.setScalar(scale);
    return m;
  }
  pool(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
    opacity: number,
    shine = false
  ) {
    const key = 'blur' + color + opacity + shine;
    if (!this.palette.has(key))
      this.palette.set(
        key,
        this.material(
          new T.MeshBasicMaterial({
            map: this.glowMap,
            color,
            transparent: true,
            opacity,
            depthWrite: false,
            blending: shine ? T.AdditiveBlending : T.NormalBlending,
          })
        )
      );
    const o = this.plane(parent, x, y, z, w, h, this.palette.get(key)!);
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  glow(parent: T.Object3D, x: number, y: number, z: number, size: number, color: number, opacity = 0.4) {
    const key = 'sprite' + color + opacity;
    if (!this.palette.has(key))
      this.palette.set(
        key,
        this.material(
          new T.SpriteMaterial({
            color,
            map: this.glowMap,
            blending: T.AdditiveBlending,
            opacity,
            transparent: true,
            depthWrite: false,
          })
        )
      );
    const o = attach(parent, new T.Sprite(this.palette.get(key) as T.SpriteMaterial), x, y, z);
    o.scale.set(size, size, 1);
    return o;
  }
  /** Freeze only static decor. Doors, signs and characters animate separately. */
  batch(root: T.Group) {
    const groups = new Map<string, T.Mesh[]>();
    root.updateWorldMatrix(true, true);
    const inv = root.matrixWorld.clone().invert();
    root.traverse(obj => {
      if (
        !(obj instanceof T.Mesh) ||
        obj instanceof T.InstancedMesh ||
        !obj.visible ||
        obj.renderOrder ||
        obj.matrixWorld.determinant() < 0
      )
        return;
      const m = obj.material;
      if (m.transparent && m.map !== this.glowMap) return;
      // Plain painted surfaces can share a draw call even when every trim,
      // brick, window or armrest is a different color. Do not mix textured
      // or vertex-painted models, custom shaders, or transparent glass.
      const key = obj.geometry.uuid + (this.solid.has(m) ? m.type : m.uuid);
      const list = groups.get(key) ?? [];
      list.push(obj);
      groups.set(key, list);
    });
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const paint = list[0].material as T.Material;
      const tinted = this.solid.has(paint);
      const material = tinted ? this.color(0xffffff, paint instanceof T.MeshBasicMaterial) : paint;
      const batch = new T.InstancedMesh(list[0].geometry, material, list.length);
      list.forEach((m, i) => {
        batch.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        if (tinted) batch.setColorAt(i, (m.material as T.MeshLambertMaterial).color);
        m.removeFromParent();
      });
      root.add(batch);
    }
  }
  dispose(scene?: T.Scene) {
    this.textures.forEach(t => t.dispose());
    this.materials.forEach(m => m.dispose());
    this.geometry.forEach(g => g.dispose());
    scene?.traverse(o => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    this.geometry.clear();
    this.materials.clear();
    this.textures.clear();
    this.palette.clear();
    this.solid.clear();
  }
}
