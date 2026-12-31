import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { Cinema } from '../cinema.ts';
import { CinemaStore } from '../cinemaStore.ts';
import { CinemaService } from '../cinemaService.ts';

test('a failed restore is retried and simultaneous admissions share the read', async () => {
  const world = new Cinema();
  world.join({ membershipId: 'owner', isOwner: true });
  world.action('owner', { kind: 'enter', id: 'initial' });
  let calls = 0;
  const store = new CinemaStore({
    async query() {
      if (++calls === 1) throw new Error('test outage');
      return {
        rows: [
          {
            room_id: 'room',
            state: { world: world.checkpoint(), away: [] },
            members: [{ membershipId: 'owner', isOwner: true }],
          },
        ],
      };
    },
  } as unknown as Pool);
  const service = new CinemaService(new Map(), store);
  try {
    await assert.rejects(service.recover());
    await Promise.all([service.recover(), service.recover()]);
    assert.equal(calls, 2);
    assert.ok(service.visiting('room', 'owner'));
    assert.equal(service.active('room', 'owner'), false);
  } finally {
    service.close(false);
  }
});

test('slow writes preserve order and coalesce updates before a room is discarded', async () => {
  const writes: number[] = [];
  const first = Promise.withResolvers<void>();
  const store = new CinemaStore({
    async query(_sql: string, values: string[]) {
      if (!values[1]) return writes.push(-1);
      writes.push(JSON.parse(values[1]).world.show.revision);
      if (writes.length === 1) await first.promise;
    },
  } as unknown as Pool);
  const world = new Cinema();
  for (const revision of [1, 2, 3]) {
    world.source({ revision, state: 'ACTIVE', sessionId: String(revision) });
    store.save('room', world, new Map(), () => assert.fail('unexpected write failure'));
  }
  const removal = store.remove('room');
  assert.deepEqual(writes, [1]);
  first.resolve();
  await removal;
  assert.deepEqual(writes, [1, 3, -1]);
});
