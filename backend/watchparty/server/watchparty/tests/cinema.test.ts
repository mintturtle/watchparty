import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cinema, cinemaPlan } from '../cinema.ts';

function booth() {
  let now = 1_000_000,
    request = 0;
  const world = new Cinema(() => now);
  const a = 'owner',
    b = 'friend';
  world.join({ membershipId: a, isOwner: true });
  world.join({ membershipId: b, isOwner: false });
  const actor = (id: string) => world.actors.get(id)!;
  const advance = (dt: number) => {
    now += dt;
    world.tick(new Map());
  };
  const action = (id: string, kind: string, fields = {}) =>
    world.action(id, { kind, id: String(++request), ...fields });
  const move = (id: string, x: number, z: number) => {
    const start = actor(id);
    const steps = Math.ceil(Math.hypot(start.x - x, start.z - z) / 0.5);
    const dx = (x - start.x) / steps,
      dz = (z - start.z) / steps;
    for (let i = 0; i < steps; i++) {
      advance(100);
      world.move(id, { x: start.x + dx, z: start.z + dz, yaw: 0, pitch: 0 });
    }
  };
  const walkIn = (id: string) => {
    assert.ok(action(id, 'enter').ok);
    move(id, -3.55, 14);
    assert.ok(action(id, 'ticket').ok);
    move(id, 0, 14);
    move(id, 0, 5);
    move(id, -4, 5);
    assert.ok(action(id, 'drink').ok);
    assert.ok(action(id, 'snack').ok);
    move(id, 0, 5);
    move(id, 0, 1.3);
    assert.ok(action(id, 'scan').ok);
    move(id, 0, -7.4);
  };
  return { world, a, b, actor, advance, action, move, walkIn, now: () => now };
}

test('cinema isolates first entry, keeps ghosts together and requires a real trip to scan', () => {
  const { world, a, b, actor, action, move } = booth();
  for (let i = 0; i < 6; i++) world.join({ membershipId: 'guest' + i, isOwner: false });
  assert.equal(world.actors.size, 8);
  assert.equal(new Set(world.frame().actors.map(x => x.seat)).size, 8);
  assert.ok(action(a, 'enter').ok);
  assert.equal(actor(a).z, cinemaPlan.spawn.z);
  assert.equal(actor(b).view, 'classic');
  assert.equal(action(b, 'ticket').reason, 'outside');
  assert.equal(action(a, 'ticket').reason, 'closer');
  assert.equal(action(a, 'scan').reason, 'ticket');
  move(a, 0, -5);
  assert.ok(actor(a).z >= 0.36);
  assert.equal(action(a, 'sit', { seat: 11 }).ok, false);
  world.move(a, { x: Infinity, z: -8, pitch: 0, yaw: 0 });
  assert.ok(Number.isFinite(actor(a).x));
  assert.equal(action(a, 'look', { look: { cast: 999 } }).ok, false);
  world.remove(b);
  assert.equal(world.actors.has(b), false);
});

test('purchases reserve admission, retry safely and transfer only to a nearby friend', () => {
  const { world, a, b, actor, action, move } = booth();
  action(a, 'enter');
  action(b, 'enter');
  move(a, 0, 5);
  move(a, -4, 5);
  const req = { id: 'retry', kind: 'snack' };
  assert.ok(world.action(a, req).ok);
  assert.ok(world.action(a, req).ok);
  assert.equal(actor(a).coins, 21);
  assert.equal(action(a, 'give', { target: b, item: 'snack' }).reason, 'closer');
  move(b, 0, 5);
  move(b, -4, 5);
  assert.ok(action(a, 'give', { target: b, item: 'snack' }).ok);
  assert.equal(actor(a).snack, 0);
  assert.equal(actor(b).snack, 5);
  for (let i = 0; i < 30; i++) {
    action(a, 'snack');
    action(a, 'eat');
  }
  assert.equal(actor(a).coins, cinemaPlan.ticket);
  move(a, 0, 5);
  move(a, 0, 14);
  move(a, -3.55, 14);
  assert.ok(action(a, 'ticket').ok);
  assert.equal(actor(a).coins, 0);
  assert.ok(action(a, 'ticket').ok);
  assert.equal(actor(a).coins, 0);
});

test('an empty container can be refilled, while a thrown cup needs replacing', () => {
  const { a, actor, action, move, advance } = booth();
  action(a, 'enter');
  move(a, 0, 5);
  move(a, -4, 5);
  for (const [item, consume] of [
    ['drink', 'sip'],
    ['snack', 'eat'],
  ] as const) {
    assert.ok(action(a, item).ok);
    for (let i = 0; i < 5; i++) assert.ok(action(a, consume).ok);
    assert.equal(actor(a)[item], 0);
    const before = actor(a).coins;
    assert.ok(action(a, item).ok);
    assert.equal(actor(a).coins, before - cinemaPlan.refill);
  }
  advance(400);
  assert.ok(action(a, 'throw', { item: 'drink', yaw: 0, pitch: 0 }).ok);
  assert.equal(actor(a).useItem, 'drink');
  assert.equal(actor(a).sodaCup, false);
  const coins = actor(a).coins;
  assert.ok(action(a, 'drink').ok);
  assert.equal(actor(a).coins, coins - cinemaPlan.drink);
});

test('server arbitrates seat races, trajectories, hold after falls and Focus immunity', () => {
  const { world, a, b, actor, action, walkIn, advance } = booth();
  world.source({ state: 'ACTIVE', sessionId: 'film', revision: 1 });
  advance(120000);
  walkIn(a);
  walkIn(b);
  assert.ok(action(a, 'sit', { seat: 11 }).ok);
  assert.equal(action(b, 'sit', { seat: 11 }).reason, 'occupied');
  assert.ok(action(b, 'sit', { seat: 12 }).ok);
  assert.equal(action(a, 'throw', { item: 'drink', yaw: -Math.PI / 2, pitch: 0 }).ok, true);
  advance(300);
  assert.equal(actor(b).view, 'fallen');
  assert.equal(actor(b).seat, 12);
  assert.equal(action(b, 'rise').ok, false);
  advance(1100);
  assert.ok(action(b, 'rise').ok);
  assert.ok(action(b, 'sit', { seat: 12 }).ok);
  assert.ok(action(a, 'focus').ok);
  advance(5000);
  assert.ok(action(b, 'throw', { item: 'drink', yaw: Math.PI / 2, pitch: 0 }).ok);
  advance(300);
  assert.equal(actor(a).view, 'focus');
  assert.equal(actor(a).impactAt, 0);
  assert.equal(action(a, 'throw', { item: 'snack', yaw: 0, pitch: 0 }).ok, false);
  assert.ok(action(a, 'unfocus').ok);
  assert.equal(actor(a).view, 'seated');
});

test('cinema samples current owner time at zero, corrects only 3D and persists without viewers', () => {
  const { world, a, b, actor, now, action, walkIn, advance } = booth();
  walkIn(b);
  world.source({ state: 'ACTIVE', sessionId: 'film', revision: 1 }, true);
  const balance = actor(b).coins;
  advance(120000);
  assert.equal(world.show.phase, 'countdown');
  const current = {
    sessionId: 'film',
    position: 1_919_000,
    playing: true,
    received: now() - 1000,
    durationMs: 3_600_000,
  };
  world.tick(new Map([[a, current]]));
  assert.equal(world.show.offsetMs, 1_920_000);
  assert.equal(world.report(a, { ...current, position: 0 }), undefined);
  assert.equal(world.report(b, { ...current, position: 0, received: now() })?.positionMs, 1_920_000);
  action(b, 'classic');
  advance(300000);
  action(b, 'enter');
  assert.equal(world.report(b, { ...current, received: now() })?.positionMs, 2_220_000);
  assert.ok(actor(b).ticket);
  assert.equal(actor(b).coins, balance);
  advance(2_000_000);
  assert.equal(world.frame().show.phase, 'ended');
  world.source({ state: 'ACTIVE', sessionId: 'next', revision: 2 });
  assert.equal(actor(b).coins, cinemaPlan.allowance);
  assert.ok(actor(b).ticket);
  assert.equal(world.show.offsetMs, 0);
  world.source({ state: 'ABORTED', sessionId: 'film', revision: 1 });
  assert.equal(world.show.sessionId, 'next');
  advance(120000);
  assert.equal(world.frame().show.phase, 'playing');
  world.source({ state: 'ABORTED', sessionId: 'next', revision: 3 });
  assert.equal(world.frame().show.phase, 'waiting');
});

test('missing owner telemetry has a bounded grace period and ignores older films', () => {
  const { world, a, advance, now } = booth();
  world.source({ state: 'ACTIVE', sessionId: 'a', revision: 1 }, true);
  world.report(a, { sessionId: 'a', position: 60000, received: now(), playing: true, durationMs: 600000 });
  advance(120000);
  assert.equal(world.show.phase, 'countdown');
  assert.equal(world.needsSimulation, true);
  advance(15000);
  assert.equal(world.show.phase, 'playing');
  assert.equal(world.show.offsetMs, 180000);
  assert.equal(world.needsSimulation, false);
  world.source({ state: 'ACTIVE', sessionId: 'b', revision: 2 }, true);
  advance(135000);
  assert.equal(world.show.phase, 'playing');
  assert.equal(world.show.offsetMs, 0);
  assert.equal(world.show.durationMs, 0);
});

test('one ticket lasts across films and each new source refreshes the allowance exactly once', () => {
  const { world, a, b, actor, walkIn, action, advance, now } = booth();
  walkIn(b);
  world.source({ state: 'ACTIVE', sessionId: 'a', revision: 1 });
  assert.equal(actor(b).coins, 13);
  assert.ok(action(b, 'sit', { seat: 11 }).ok);
  world.report(b, { sessionId: 'a', position: 0, received: now(), playing: false, durationMs: 1 });
  assert.equal(world.show.durationMs, 0);
  world.report(a, { sessionId: 'a', position: 0, received: now(), playing: false, durationMs: 2000 });
  advance(120000);
  assert.ok(action(b, 'focus').ok);
  advance(2000);
  assert.equal(world.show.phase, 'ended');
  assert.equal(actor(b).view, 'seated');
  world.source({ state: 'ACTIVE', sessionId: 'b', revision: 2 });
  assert.equal(world.show.phase, 'countdown');
  assert.equal(actor(b).coins, 25);
  assert.ok(actor(b).admitted && actor(b).ticket);
  assert.equal(actor(b).seat, 11);
  const original = world.show.startsAt;
  advance(1550);
  world.source({ state: 'ACTIVE', sessionId: 'b', revision: 2 });
  assert.equal(world.show.startsAt, original);
  assert.ok(action(b, 'classic').ok);
  assert.ok(action(b, 'enter').ok);
  assert.equal(actor(b).ticket, true);
  assert.equal(actor(b).z, cinemaPlan.spawn.z);
});

test('checkpoint keeps an active screening, paid seat and Focus across a nine-second outage', () => {
  const { world, a, b, walkIn, action, advance, now } = booth();
  const source = { state: 'ACTIVE', sessionId: 'film', revision: 1 };
  world.source(source);
  walkIn(a);
  assert.ok(action(a, 'sit', { seat: 11 }).ok);
  advance(330000);
  assert.ok(action(a, 'focus').ok);
  const position = now() - world.show.startsAt;
  const saved = JSON.parse(JSON.stringify(world.checkpoint()));
  advance(9000);
  const restored = Cinema.restore(saved, [{ membershipId: a, isOwner: true }], now);
  restored.source(source, true);
  restored.tick(new Map());
  assert.ok(restored.action(a, { kind: 'enter', id: 'resume' }).ok);
  assert.deepEqual(restored.show, world.show);
  assert.equal(restored.show.phase, 'playing');
  assert.equal(now() - restored.show.startsAt, position + 9000);
  assert.deepEqual(restored.actors.get(a), world.actors.get(a));
  assert.equal(restored.actors.has(b), false);
  restored.source({ ...source, revision: 2, sessionId: 'new' });
  assert.equal(restored.show.phase, 'countdown');
  assert.equal(restored.show.startsAt, now() + 120000);
});
