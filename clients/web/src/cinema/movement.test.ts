import { beforeAll, describe, expect, it } from 'vitest';
import { spatialMix } from './audio';
import { defaultLook, type Actor, type Plan } from './contracts';
import { handoffTarget, interaction, loadPhysics, Movement, seatLabel } from './movement';

const pose = { x: 0, z: 5, yaw: 0, pitch: 0 };
const visitor = (changes: Partial<Actor> = {}): Actor => ({
  id: 'guest',
  view: 'walk',
  seat: -1,
  look: defaultLook,
  coins: 20,
  ticket: true,
  admitted: false,
  emote: -1,
  emoteAt: 0,
  snack: 0,
  drink: 0,
  snackTub: false,
  sodaCup: false,
  useItem: '',
  fallAt: 0,
  impactAt: 0,
  protectedUntil: 0,
  useAt: 0,
  use: '',
  ...pose,
  ...changes,
});
const seats = Array.from({ length: 16 }, (_, i) => ({ x: ((i % 8) - 3.5) * 1.5, z: i < 8 ? -5 : -7.4 }));
const plan: Plan = {
  seats,
  spawn: pose,
  blocks: [{ x: 3, z: 3, w: 1, d: 4 }],
  bounds: { left: -9, right: 9, front: -20, back: 22 },
  booth: { x: -3, z: 13 },
  snacks: { x: -5, z: 5 },
  mirror: { x: 6.6, z: 5 },
  scanner: { x: 0, z: 0.5 },
  allowance: 25,
  ticket: 5,
  snack: 4,
  drink: 3,
  refill: 1,
};

describe('first person cinema', () => {
  beforeAll(async () => {
    await loadPhysics();
  });
  it('uses Rapier to block solid counters, closed admission and diagonal speed boosts', () => {
    const walk = new Movement(plan);
    try {
      const diagonal = walk.walk(1, 1, false, 0.1, false);
      expect(diagonal).toBeCloseTo(0.364);
      walk.snap({ ...pose, z: 3 });
      for (let i = 0; i < 20; i++) walk.walk(1, 0, true, 0.1, false);
      expect(walk.pose.x).toBeLessThan(2.4);
      walk.snap(pose);
      for (let i = 0; i < 18; i++) walk.walk(0, 1, true, 0.1, false);
      expect(walk.pose.z).toBeGreaterThan(0.36);
      walk.walk(0, 1, true, 0.1, true);
      expect(walk.pose.z).toBeLessThan(0);
      walk.turn(Math.PI * 15, 100);
      expect(Math.abs(walk.pose.yaw)).toBeLessThanOrEqual(Math.PI);
      expect(walk.pose.pitch).toBeLessThan(Math.PI / 2);
    } finally {
      walk.dispose();
    }
  });

  it('selects only available rows and favors the held seat after recovery', () => {
    const me = visitor({ id: 'me', admitted: true, z: -6.6 });
    const friend = visitor({ view: 'seated', seat: 11, z: -7.4 });
    expect(interaction(plan, me, me, [friend])).toEqual({ kind: 'occupied', seat: 11 });
    me.seat = 12;
    expect(interaction(plan, me, me, [friend])).toEqual({ kind: 'sit', seat: 12 });
    expect(seatLabel(12)).toBe('D5');
    expect(interaction(plan, { ...me, z: -5 }, me, [])).toBeNull();
    expect(interaction(plan, { ...me, z: 1 }, visitor({ ticket: false }), [])).toEqual({
      kind: 'needTicket',
    });
  });

  it('prevents item transfers across doors or to protected, ghost and distant avatars', () => {
    const here = { ...pose, z: 0.9 };
    const guests = [
      visitor({ z: -0.4 }),
      visitor({ z: 0.3, view: 'classic' }),
      visitor({ z: 0.2, view: 'focus' }),
      visitor({ z: 4 }),
    ];
    expect(handoffTarget(here, 'self', guests)).toBeUndefined();
    const eligible = visitor({ id: 'near', z: 0.5 });
    expect(handoffTarget(here, 'self', [...guests, eligible])).toBe(eligible);
  });

  it('pans by facing, keeps rear Classic voices intelligible and attenuates closed doors', () => {
    const here = { ...pose, z: -14 };
    const ghost = visitor({ view: 'classic', x: 3, z: -5 });
    const front = spatialMix(here, ghost, false);
    const back = spatialMix({ ...here, yaw: Math.PI }, ghost, false);
    expect(front.gain).toBeGreaterThan(0.85);
    expect(front.pan).toBeGreaterThan(0);
    expect(back.pan).toBeCloseTo(-front.pan);
    const outside = visitor({ x: 0.3, z: 1 });
    expect(spatialMix(here, outside, false).gain).toBe(0);
    expect(spatialMix({ ...here, z: -1 }, outside, true).gain).toBeGreaterThan(0.45);
    expect(spatialMix(pose, visitor({ z: 13, x: 4 }), false).gain).toBeLessThan(0.05);
  });
});
