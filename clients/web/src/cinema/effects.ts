import * as T from 'three';
import { clamp, type Flight, type Pose } from './contracts';
import { group, palette as p, type Art } from './graphics';
import type { CinemaAudio } from './audio';

type Thrown = { model: T.Mesh; collision?: T.Group };
export class Effects {
  private objects = new Map<number, Thrown>();
  private art: Art;
  private parent: T.Group;
  constructor(art: Art, parent: T.Group) {
    this.art = art;
    this.parent = parent;
  }
  update(flights: Flight[], now: number, listener: Pose, audio: CinemaAudio, reduced: boolean) {
    for (const [id, obj] of this.objects)
      if (!flights.some(f => f.id === id)) {
        obj.model.removeFromParent();
        obj.collision?.removeFromParent();
        this.objects.delete(id);
      }
    for (const f of flights) {
      const t = clamp(((f.end || now) - f.start) / 1000, 0, 1.8);
      let obj = this.objects.get(f.id);
      if (!obj) {
        const model = this.art.model(
          this.parent,
          f.item === 'drink' ? 'Soda' : 'Kernel',
          0,
          0,
          0,
          f.item === 'drink' ? 1 : 1.75
        );
        obj = { model };
        this.objects.set(f.id, obj);
      }
      const m = obj.model;
      m.position.set(f.x + f.vx * t, f.y + f.vy * t - 4.9 * t * t, f.z + f.vz * t);
      m.rotation.set(t * 9, 2 + t * 6, t * 3);
      m.visible = !f.end;
      if (!f.end) continue;
      if (!obj.collision) {
        obj.collision = group(this.parent);
        obj.collision.position.copy(m.position);
        const d = Math.hypot(listener.x - m.position.x, listener.z - m.position.z);
        if (listener.z > 0 === m.position.z > 0 && d < 11 && now - f.end < 300)
          audio.cue('impact', 1 - d / 11);
        if (!reduced)
          for (let i = 0; i < 13; i++)
            this.art.ball(
              obj.collision,
              0,
              0,
              0,
              0.084,
              0.093,
              0.092,
              f.item === 'drink' ? [p.mint, p.jade, p.cream][i % 3] : [p.light, p.gold, p.cream][i % 3],
              6
            );
      }
      const age = clamp((now - f.end) / 420, 0, 1);
      obj.collision.children.forEach((part, i) => {
        const angle = i * 2.39996,
          r = age * (0.49 + (i % 5) * 0.08);
        part.position.set(
          Math.sin(angle) * r,
          age * (0.43 + (i % 7) * 0.159) - 1.15 * age * age,
          Math.cos(angle) * r
        );
        const size = 0.109 * (1 - age);
        part.scale.set(size, size * 1.35, size);
        part.rotation.z = angle + age * 7;
      });
    }
  }
}
