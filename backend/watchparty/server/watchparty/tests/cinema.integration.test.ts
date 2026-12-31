import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';
import { start } from '../main.ts';
import { config } from '../config.ts';
import type { Cinema } from '../cinema.ts';

type Frame = ReturnType<Cinema['frame']>;
type Reply = { ok: boolean; reason?: string; frame: Frame; plan?: unknown };
const request = (socket: Socket, event: string, body: object) =>
  socket.timeout(8000).emitWithAck(event, body);
const action = (socket: Socket, kind: string, fields: object = {}) =>
  request(socket, 'cinema.action', { kind, id: randomUUID(), ...fields }) as Promise<Reply>;

// Exercise the real membership generation and event dispatch on a disposable DB.
test(
  'a private cinema shares its clock with subscribers and never changes Classic controls',
  {
    skip: process.env.WATCHPARTY_INTEGRATION !== 'true',
    timeout: 45000,
  },
  async t => {
    const app = await start({ ...config(), port: 0 });
    const base = 'http://127.0.0.1:' + (app.server!.address() as { port: number }).port;
    const sockets: Socket[] = [];
    const rooms: string[] = [];
    const makeUser = (name: string) => app.auth!.create({ name, avatar: 'comet', language: 'en' });
    const connect = async (user: Awaited<ReturnType<typeof makeUser>>, room: string) => {
      const session = await app.auth!.verify(user.accessToken);
      const ticket = await app.realtime!.ticket(user.identity.id, session, room);
      const socket = io(base + ticket.namespace, {
        forceNew: true,
        transports: ['websocket'],
        reconnection: false,
        auth: { ticket: ticket.ticket, protocolVersion: 3 },
      });
      sockets.push(socket);
      await new Promise<void>((resolve, reject) => {
        socket.once('snapshot', () => resolve());
        socket.once('connect_error', reject);
      });
      return socket;
    };
    try {
      const [owner, one, two, other] = await Promise.all(
        ['Owner', 'Patron A', 'Patron B', 'Outsider'].map(makeUser)
      );
      const room = (await app.rooms!.create(owner.identity.id, 'Screening')).body.room;
      rooms.push(room.id);
      const second = (await app.rooms!.create(other.identity.id, 'Other room')).body.room;
      rooms.push(second.id);
      const membership = (await app.rooms!.join(one.identity.id, room.code)).body.membership;
      await app.rooms!.join(two.identity.id, room.code);
      const [classic, a, b, outside] = await Promise.all([
        connect(owner, room.id),
        connect(one, room.id),
        connect(two, room.id),
        connect(other, second.id),
      ]);
      const leaked: Frame[] = [],
        updates: Frame[] = [];
      const failures: unknown[] = [];
      classic.on('cinema.state', frame => leaked.push(frame));
      outside.on('cinema.state', frame => leaked.push(frame));
      classic.on('error', value => failures.push(value));
      a.on('cinema.state', frame => updates.push(frame));
      assert.equal((await action(outside, 'ticket')).reason, 'outside');
      const [first, parallel] = await Promise.all([action(a, 'enter'), action(b, 'enter')]);
      assert.ok(first.ok && first.plan && parallel.ok && parallel.plan);
      await t.waitFor(() =>
        assert.ok(updates.some(f => f.actors.filter(v => v.view === 'walk').length === 2))
      );
      assert.equal(updates.at(-1)?.actors.length, 3);
      assert.equal(updates.at(-1)?.actors.filter(v => v.view === 'classic').length, 1);
      assert.equal((await action(a, 'ticket')).reason, 'closer');
      assert.equal((await action(a, 'look', { look: { color: Infinity } })).ok, false);
      assert.equal((await action(a, 'throw', { item: 'snack', extra: 'x'.repeat(8500) })).reason, 'invalid');
      const stream = (
        await app.rooms!.stream(owner.identity.id, room.id, 'start', { url: 'https://example.test/a.mp4' })
      ).body.stream;
      await t.waitFor(() => assert.equal(updates.at(-1)?.show.phase, 'countdown'), { timeout: 5000 });
      const showing = updates.at(-1)!.show;
      assert.equal(showing.sessionId, stream.sessionId);
      assert.ok(showing.startsAt - Date.now() > 110000 && showing.startsAt - Date.now() <= 120000);
      const report = {
        streamSessionId: stream.sessionId,
        positionMs: 9000,
        playing: false,
        durationMs: 600000,
      };
      assert.equal((await request(classic, 'playback.report', report)).accepted, true);
      await t.waitFor(() => assert.equal(updates.at(-1)?.show.durationMs, 600000));
      assert.equal(
        (await request(a, 'playback.report', { ...report, streamSessionId: randomUUID() })).accepted,
        false
      );
      const original = updates.at(-1)!.actors.find(v => v.id === membership.id)!;
      assert.equal(original.view, 'walk');
      a.disconnect();
      const reconnect = await connect(one, room.id);
      assert.equal(app.realtime!.cinema.active(room.id, original.id), false);
      assert.equal(app.realtime!.cinema.visiting(room.id, original.id), true);
      const resumed = await action(reconnect, 'enter');
      assert.equal(resumed.ok, true, resumed.reason);
      assert.equal(resumed.frame.show.startsAt, showing.startsAt);
      assert.equal(resumed.frame.actors.find(v => v.id === original.id)?.view, 'walk');
      assert.equal((await action(b, 'classic')).ok, true);
      const sync = await request(b, 'sync.request', { ...report, requestId: randomUUID() });
      assert.equal(sync.status, 'APPLIED');
      assert.equal(sync.targetPositionMs, 9000);
      assert.equal(sync.playing, false);
      const invite = await request(classic, 'sync.invite', { ...report, requestId: randomUUID() });
      assert.equal(invite.state.participants.length, 2);
      const burst = Array.from({ length: 16 }, () => action(reconnect, 'emote', { emote: 3 }));
      const leaving = action(reconnect, 'classic');
      const results = await Promise.all(burst);
      assert.ok(results.some(r => r.reason === 'cooldown'));
      assert.equal((await leaving).ok, true);
      assert.equal((await action(reconnect, 'ticket')).ok, false);
      assert.ok(reconnect.connected && classic.connected && b.connected);
      assert.deepEqual(leaked, []);
      assert.deepEqual(failures, []);

      await t.test('eight simultaneous entrants see one another and the same showing', async live => {
        // Reuse the previously isolated second room. Its owner now opts in.
        outside.off('cinema.state');
        const users = await Promise.all(Array.from({ length: 7 }, (_, i) => makeUser('Guest ' + (i + 1))));
        for (const user of users) await app.rooms!.join(user.identity.id, second.code);
        const party = [outside, ...(await Promise.all(users.map(user => connect(user, second.id))))];
        const frames = new Map<Socket, Frame>();
        for (const socket of party) socket.on('cinema.state', frame => frames.set(socket, frame));
        const admissions = await Promise.all(party.map(socket => action(socket, 'enter')));
        assert.ok(
          admissions.every(r => r.ok && r.frame.actors.length === 8 && r.frame.show.phase === 'waiting')
        );
        await live.waitFor(() =>
          assert.ok(party.every(s => frames.get(s)?.actors.filter(v => v.view === 'walk').length === 8))
        );
        const screening = (
          await app.rooms!.stream(other.identity.id, second.id, 'start', {
            url: 'https://example.test/b.mp4',
          })
        ).body.stream;
        const reactions = await Promise.all(party.map((socket, emote) => action(socket, 'emote', { emote })));
        assert.ok(reactions.every(r => r.ok));
        await live.waitFor(
          () => {
            for (const s of party) {
              const current = frames.get(s)!;
              assert.equal(current.show.sessionId, screening.sessionId);
              assert.equal(current.show.phase, 'countdown');
              assert.equal(new Set(current.actors.map(v => v.id)).size, 8);
              assert.equal(new Set(current.actors.map(v => v.emote)).size, 8);
              assert.ok(current.actors.every(v => v.emote >= 0));
            }
          },
          { timeout: 5000 }
        );
        assert.equal(new Set(party.map(s => frames.get(s)!.show.startsAt)).size, 1);
        assert.notEqual(screening.sessionId, showing.sessionId);
        await Promise.all(party.slice(1).map(s => action(s, 'classic')));
        await live.waitFor(() =>
          assert.equal(frames.get(outside)?.actors.filter(v => v.view === 'classic').length, 7)
        );
        const seats = frames
          .get(outside)!
          .actors.filter(v => v.view === 'classic')
          .map(v => v.seat);
        assert.equal(new Set(seats).size, 7);
        assert.equal(Math.max(...seats) - Math.min(...seats), 6);
        assert.deepEqual(leaked, []);
        assert.deepEqual(failures, []);
      });
    } finally {
      for (const socket of sockets) socket.close();
      // Finish the asynchronous generation detach before deleting test rows.
      await t.waitFor(async () => {
        const active = await app.db.query(
          'SELECT 1 FROM role_leases l JOIN memberships m ON m.id=l.membership_id WHERE m.room_id=ANY($1::uuid[])',
          [rooms]
        );
        assert.equal(active.rowCount, 0);
      });
      for (const room of rooms) await app.db.query('DELETE FROM rooms WHERE id=$1', [room]);
      await app.stop();
    }
  }
);

test(
  'a fresh API process restores the same venue from PostgreSQL before reconnecting',
  {
    skip: process.env.WATCHPARTY_INTEGRATION !== 'true',
    timeout: 30000,
  },
  async t => {
    const settings = { ...config(), port: 0 };
    let app = await start(settings);
    const user = await app.auth!.create({ name: 'Viewer', avatar: 'comet', language: 'en' });
    const room = (await app.rooms!.create(user.identity.id, 'Recovery')).body.room;
    const connect = async () => {
      const session = await app.auth!.verify(user.accessToken);
      const ticket = await app.realtime!.ticket(user.identity.id, session, room.id);
      const base = 'http://127.0.0.1:' + (app.server!.address() as { port: number }).port;
      const socket = io(base + ticket.namespace, {
        transports: ['websocket'],
        reconnection: false,
        auth: { ticket: ticket.ticket, protocolVersion: 3 },
      });
      await new Promise<void>((resolve, reject) => {
        socket.once('snapshot', () => resolve());
        socket.once('connect_error', reject);
      });
      return socket;
    };
    try {
      const original = await connect();
      await app.rooms!.stream(user.identity.id, room.id, 'start', { url: 'https://example.test/a.mp4' });
      const look = { cast: 1, color: 2, outfit: 1, accessory: 2 };
      const first = await action(original, 'enter', { look });
      assert.ok(first.ok, first.reason);
      await app.realtime!.cinema.flush();
      const saved = await app.db.query('SELECT state FROM cinema_checkpoints WHERE room_id=$1', [room.id]);
      assert.equal(saved.rows[0].state.world.show.startsAt, first.frame.show.startsAt);
      assert.ok(!JSON.stringify(saved.rows).includes('example.test'));
      await app.stop();
      app = await start(settings);
      assert.ok(app.realtime!.cinema.visiting(room.id, first.frame.actors[0].id));
      const socket = await connect();
      const resumed = await action(socket, 'enter');
      assert.ok(resumed.ok, resumed.reason);
      assert.deepEqual(resumed.frame.show, first.frame.show);
      assert.deepEqual(resumed.frame.actors[0].look, look);
      assert.equal(resumed.frame.actors[0].view, 'walk');
      await action(socket, 'classic');
      socket.close();
      await t.waitFor(async () => {
        const leases = await app.db.query('SELECT 1 FROM role_leases WHERE membership_id=$1', [
          first.frame.actors[0].id,
        ]);
        assert.equal(leases.rowCount, 0);
      });
    } finally {
      await app.realtime!.cinema.flush();
      await app.db.query('DELETE FROM rooms WHERE id=$1', [room.id]);
      await app.stop();
    }
  }
);
