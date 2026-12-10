import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { io, type Socket } from 'socket.io-client';
import { config } from '../config.ts';
import { start } from '../main.ts';
import { sendChat } from '../chat.ts';

test('profile edits update existing room memberships, connected peers and future chat without rewriting history',
  { skip: process.env.WATCHPARTY_INTEGRATION !== 'true', timeout: 30000 }, async () => {
    const running = await start({ ...config(), port: 0 });
    const base = `http://127.0.0.1:${(running.server!.address() as { port: number }).port}`;
    const rooms = running.rooms!;
    const sockets: Socket[] = [];
    const auth = running.auth!;
    const owner = await auth.create({ name: 'Original host', avatar: 'comet', language: 'en' });
    const viewer = await auth.create({ name: 'Original viewer', avatar: 'mint', language: 'en' });
    const request = async (user: typeof owner, path: string, method: string, body?: unknown) => {
      const response = await fetch(base + path, { method, headers: { Authorization: `Bearer ${user.accessToken}`, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      assert.equal(response.status, 200);
      return response.json();
    };
    const connect = async (user: typeof owner, roomId: string) => {
      const ticket = await fetch(base + `/v1/rooms/${roomId}/realtime-ticket`, { method: 'POST', headers: { Authorization: `Bearer ${user.accessToken}` } }).then(r => r.json());
      const socket = io(base + ticket.namespace, { transports: ['websocket'], reconnection: false, forceNew: true, autoConnect: false, auth: { ticket: ticket.ticket, protocolVersion: 3 } });
      sockets.push(socket);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Missing snapshot')), 5000);
        socket.once('snapshot', () => { clearTimeout(timer); resolve(); });
        socket.connect();
      });
      return socket;
    };
    try {
      const { room } = (await rooms.create(owner.identity.id, 'Film night', randomUUID())).body;
      await rooms.join(viewer.identity.id, room.code, randomUUID());
      const ownerSocket = await connect(owner, room.id);
      const viewerSocket = await connect(viewer, room.id);
      const before = await rooms.snapshot(owner.identity.id, room.id);
      const historical = (await sendChat(rooms, owner.identity.id, room.id, { messageId: randomUUID(), text: 'Before rename' })).message;
      const received: any[][] = [[], []];
      [ownerSocket, viewerSocket].forEach((socket, index) => socket.on('event', event => { if (event.topic === 'member.updated') received[index].push(event); }));
      for (const [user, name, avatar, language] of [[owner, '  New host  ', 'berry', 'en'], [viewer, 'نام جدید', 'cloud', 'fa']] as const) {
        const updated = await request(user, '/v1/guest-sessions/profile', 'PATCH', { name, avatar, language });
        assert.equal(updated.identity.name, name.trim());
        assert.equal(updated.identity.id, user.identity.id);
        const snapshot = await rooms.snapshot(viewer.identity.id, room.id);
        const member = snapshot.members.find(m => m.identityId === user.identity.id)!;
        assert.equal(member.displayName, name.trim());
        assert.equal(member.avatar, avatar);
        assert.equal(member.present, true);
        assert.equal(member.membershipId, before.members.find(m => m.identityId === user.identity.id)!.membershipId);
        assert.equal(member.isOwner, user === owner);
        const rejoined = (await rooms.join(user.identity.id, room.code, randomUUID())).body;
        assert.equal(rejoined.membership.displayName, name.trim());
        assert.equal((await auth.refresh(user.refreshToken)).identity.name, name.trim());
      }
      const deadline = Date.now() + 5000;
      while (received.some(events => events.length < 2) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
      for (const events of received) {
        assert.deepEqual(events.map(e => e.payload.member.displayName), ['New host', 'نام جدید']);
        assert.ok(events[1].sequence > events[0].sequence);
        assert.ok(events.every(e => e.payload.member.present));
      }
      const after = await request(owner, `/v1/rooms/${room.id}/snapshot`, 'GET');
      assert.equal(after.members.find((m: any) => m.isOwner).displayName, 'New host');
      assert.equal(after.room.title, 'Film night');
      assert.equal(after.chat.messages.find((m: any) => m.id === historical.id).displayName, 'Original host');
      const next = (await sendChat(rooms, owner.identity.id, room.id, { messageId: randomUUID(), text: 'After rename' })).message;
      assert.equal(next.displayName, 'New host');
      // A retry with unchanged profile data must not produce another room event.
      await request(owner, '/v1/guest-sessions/profile', 'PATCH', { name: 'New host', avatar: 'berry', language: 'en' });
      assert.equal((await running.db.query("SELECT count(*)::int AS count FROM outbox_events WHERE room_id=$1 AND topic='member.updated'", [room.id])).rows[0].count, 2);
      // Upgrade repairs pre-fix saved profiles while preserving old chat snapshots.
      const client = await running.db.connect();
      try {
        await client.query('BEGIN');
        await client.query("UPDATE memberships SET display_name='Stale name',avatar='comet' WHERE room_id=$1", [room.id]);
        await client.query(await readFile(new URL('../migrations/0014_current_membership_profiles.sql', import.meta.url), 'utf8'));
        const members = (await client.query('SELECT * FROM memberships WHERE room_id=$1 ORDER BY is_owner DESC', [room.id])).rows;
        assert.deepEqual(members.map(m => m.display_name), ['New host', 'نام جدید']);
        assert.deepEqual(members.map(m => m.avatar), ['berry', 'cloud']);
        assert.equal(members[0].id, before.members.find(m => m.isOwner)!.membershipId);
        assert.equal((await client.query('SELECT display_name FROM chat_messages WHERE room_id=$1 AND id=$2', [room.id, historical.id])).rows[0].display_name, 'Original host');
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
    } finally {
      sockets.forEach(socket => socket.disconnect());
      await running.stop();
    }
  });
