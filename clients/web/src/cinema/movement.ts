import RAPIER from '@dimforge/rapier3d-compat';
import { clamp, distance, wrap, type Actor, type Plan, type Point, type Pose } from './contracts';

let initialized: Promise<void> | undefined;
export const loadPhysics = () =>
  (initialized ??= RAPIER.init().catch(error => {
    initialized = undefined;
    throw error;
  }));

/** The floor follows the continuous aisle slope. Collision shapes cover only
 * solid obstacles above step height, so carpet edges and sills are automatic. */
export class Movement {
  private world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private body = new RAPIER.Cuboid(0.23, 0.48, 0.23);
  private upright = { x: 0, y: 0, z: 0, w: 1 };
  private plan: Plan;
  pose: Pose;
  constructor(plan: Plan) {
    this.plan = plan;
    this.pose = { ...plan.spawn };
    for (const b of plan.blocks)
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.w / 2, 1, b.d / 2).setTranslation(b.x, 1, b.z));
    this.world.step();
  }
  dispose() {
    this.world.free();
  }
  snap(actor: Pose) {
    const { x, z, yaw, pitch } = actor;
    Object.assign(this.pose, { x, z, yaw, pitch });
  }
  reconcile(actor: Actor) {
    // Don't rewind local prediction for an ordinary round trip. A large
    // disagreement after a barrier, packet stall or resume belongs to the server.
    if (distance(this.pose, actor) > 1.65) {
      this.pose.x = actor.x;
      this.pose.z = actor.z;
    }
  }
  turn(right: number, up: number) {
    this.pose.yaw = wrap(this.pose.yaw - right);
    this.pose.pitch = clamp(this.pose.pitch + up, -1.34, 1.35);
  }
  private clear(x: number, z: number, admitted: boolean) {
    const b = this.plan.bounds;
    return (
      x > b.left + 0.25 &&
      x < b.right - 0.25 &&
      z > b.front + 0.25 &&
      z < b.back - 0.25 &&
      (admitted || z > 0.37) &&
      !this.world.intersectionWithShape({ x, y: 1, z }, this.upright, this.body)
    );
  }
  walk(side: number, forward: number, sprint: boolean, seconds: number, admitted: boolean) {
    if (!side && !forward) return 0;
    const p = this.pose,
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    const length = (sprint ? 6.3 : 3.64) * Math.min(0.25, seconds);
    const steps = Math.max(1, Math.ceil(length / 0.08));
    const k = length / steps / Math.hypot(side, forward);
    const dx = k * (side * c - forward * s),
      dz = k * (-forward * c - side * s);
    const before = { ...p };
    for (let i = 0; i < steps; i++) {
      if (this.clear(p.x + dx, p.z, admitted)) p.x += dx;
      if (this.clear(p.x, p.z + dz, admitted)) p.z += dz;
    }
    return distance(p, before);
  }
}

export type Interaction =
  | { kind: 'ticket' | 'scan' | 'snacks' | 'mirror' | 'stand' | 'rise' | 'needTicket' }
  | { kind: 'sit' | 'occupied'; seat: number };
export function facing(p: Pose, point: Point) {
  return (
    ((p.x - point.x) * Math.sin(p.yaw) + (p.z - point.z) * Math.cos(p.yaw)) /
    Math.max(0.001, distance(p, point))
  );
}
export function interaction(plan: Plan, p: Pose, actor: Actor, others: Actor[]): Interaction | null {
  if (actor.view === 'seated') return { kind: 'stand' };
  if (actor.view === 'fallen') return { kind: 'rise' };
  if (actor.view !== 'walk') return null;
  if (!actor.ticket && p.z > 10.55 && distance(p, plan.booth) < 2.64) return { kind: 'ticket' };
  if (p.z > 0 && distance(p, plan.snacks) < 3.1) return { kind: 'snacks' };
  if (p.z > 0 && distance(p, plan.mirror) < 3.1) return { kind: 'mirror' };
  if (p.z > 0 && !actor.admitted && distance(p, plan.scanner) < 2.6)
    return { kind: actor.ticket ? 'scan' : 'needTicket' };
  if (!actor.admitted || p.z > -4.95) return null;
  const seats = plan.seats
    .map((s, i) => ({ i, d: distance(p, s), aim: facing(p, s) }))
    .filter(s => s.i >= 8 && s.d < 2.26)
    .sort((a, b) => a.d - a.aim * 1.25 - (b.d - b.aim * 1.25));
  const match = seats.find(s => s.i === actor.seat) ?? seats[0];
  if (!match) return null;
  return {
    kind: others.some(a => a.id !== actor.id && a.seat === match.i) ? 'occupied' : 'sit',
    seat: match.i,
  };
}
export function handoffTarget(p: Pose, id: string, others: Actor[]) {
  return others
    .filter(
      a =>
        a.id !== id &&
        (a.view === 'walk' || a.view === 'seated') &&
        a.z < 0 === p.z < 0 &&
        a.z > 10.4 === p.z > 10.4 &&
        distance(a, p) <= 2.55 &&
        facing(p, a) > 0.25
    )
    .sort((a, b) => facing(p, b) - facing(p, a) || distance(p, a) - distance(p, b))[0];
}
export const seatLabel = (seat: number) => 'ABCDE'[4 - Math.floor(seat / 8)] + ((seat % 8) + 1);
