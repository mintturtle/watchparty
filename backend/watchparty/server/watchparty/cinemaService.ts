import { CinemaStore, holdMs } from './cinemaStore.ts';
import type { Socket } from 'socket.io';
import { Cinema, cinemaPlan } from './cinema.ts';
import { logHandledException } from './diagnostics.ts';
import type { Rooms } from './rooms.ts';

type Snapshot = Awaited<ReturnType<Rooms['snapshot']>>;
type Report = Parameters<Cinema['report']>[1];
type Result = ReturnType<Cinema['action']> & {
  frame?: ReturnType<Cinema['frame']>;
  plan?: typeof cinemaPlan;
};
interface Peer {
  id: string;
  roomId: string;
  socket: Socket;
  valid(): boolean;
  authorize(): Promise<void>;
  snapshot(): Promise<Snapshot>;
  busy(): boolean;
}
function fits(value: unknown, bytes: number) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  try {
    return Buffer.byteLength(JSON.stringify(value)) <= bytes;
  } catch {
    return false;
  }
}
type Venue = {
  world: Cinema;
  peers: Map<string, Peer>;
  away: Map<string, number>;
  lastBroadcast: number;
  lastSave: number;
  pendingSave?: boolean;
  retryAfter?: number;
};

/** Optional companion to the room transport. No tick, state or outgoing messages
 * for rooms that have never entered 3D. A failed game action is local to its caller. */
export class CinemaService {
  private venues = new Map<string, Venue>();
  private timer?: ReturnType<typeof setInterval>;
  private reports: ReadonlyMap<string, Report>;
  private closed = false;
  private store: CinemaStore;
  private loading?: Promise<void>;
  constructor(reports: ReadonlyMap<string, Report>, store: CinemaStore) {
    this.store = store;
    this.reports = reports;
  }

  recover() {
    // Share one restore between concurrent arrivals. A failed read must never
    // be mistaken for an empty cinema, even when Classic is already available.
    return (this.loading ??= this.store
      .load()
      .then(saved => {
        if (this.closed) return;
        for (const { roomId, world, away } of saved) {
          this.venues.set(roomId, { world, away, peers: new Map(), lastBroadcast: 0, lastSave: 0 });
        }
        if (saved.length) this.wake();
      })
      .catch(error => {
        this.loading = undefined;
        logHandledException('cinema.restore', error);
        throw error;
      }));
  }

  private save(roomId: string, v: Venue) {
    const now = Date.now();
    if (v.retryAfter && now < v.retryAfter) {
      v.pendingSave = true;
      return;
    }
    v.lastSave = now;
    v.pendingSave = false;
    this.store.save(roomId, v.world, v.away, () => {
      if (this.closed || this.venues.get(roomId) !== v) return;
      v.retryAfter = Date.now() + 2000;
      v.pendingSave = true;
      this.wake();
    });
  }

  private wake() {
    this.timer ??= setInterval(() => this.tick(), 50).unref();
  }

  active(roomId: string, id: string) {
    return !!this.venues.get(roomId)?.peers.has(id);
  }
  // The room socket reconnects before the optional cinema subscription.
  // Preserve the seat and the movie timeline during that interval. Otherwise
  // a delayed stream-start event can enroll the player in a Classic countdown
  // and block their return to the cinema.
  visiting(roomId: string, id: string) {
    return !!this.venues.get(roomId)?.world.active(id);
  }
  source(roomId: string, stream: Snapshot['stream']) {
    const v = this.venues.get(roomId);
    if (!v || stream.revision <= v.world.show.revision) return;
    v.world.source(stream);
    this.save(roomId, v);
    this.wake();
  }
  join(roomId: string, member: Snapshot['members'][number]) {
    this.venues.get(roomId)?.world.join(member);
  }
  remove(roomId: string, id: string) {
    const venue = this.venues.get(roomId);
    if (!venue) return;
    venue.peers.delete(id);
    venue.away.delete(id);
    venue.world.remove(id);
    this.save(roomId, venue);
  }
  clear(roomId: string) {
    if (this.venues.delete(roomId)) void this.store.remove(roomId);
    if (!this.venues.size) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
  flush() {
    return this.store.flush();
  }
  close(save = true) {
    if (this.closed) return;
    this.closed = true;
    if (save)
      for (const [room, v] of this.venues) {
        v.retryAfter = 0;
        this.save(room, v);
      }
    clearInterval(this.timer);
    this.venues.clear();
  }

  report(roomId: string, id: string, report: Report) {
    const venue = this.venues.get(roomId);
    if (!venue) return;
    const adjustment = venue.world.report(id, report);
    const show = venue.world.show;
    if ((show.phase === 'countdown' && show.followOwner) || venue.world.dirty) venue.pendingSave = true;
    if (adjustment) venue.peers.get(id)?.socket.emit('cinema.correct', adjustment);
  }

  attach(peer: Peer) {
    const { socket, roomId, id } = peer;
    let reset = 0,
      moves = 0,
      actions = 0,
      leaving = false;
    const allowed = (move: boolean) => {
      if (Date.now() >= reset) {
        reset = Date.now() + 1000;
        moves = 0;
        actions = 0;
      }
      return move ? ++moves <= 16 : ++actions <= 12;
    };
    socket.on('disconnect', () => {
      const v = this.venues.get(roomId);
      if (v?.peers.get(id) !== peer) return;
      v.peers.delete(id);
      v.away.set(id, Date.now() + holdMs);
      this.save(roomId, v);
    });
    socket.on('cinema.move', body => {
      const v = this.venues.get(roomId);
      if (v?.peers.get(id) !== peer || !peer.valid() || !allowed(true) || !fits(body, 512)) return;
      const a = v.world.actors.get(id);
      if (!a) return;
      const { x, z, yaw, pitch } = a;
      v.world.move(id, body);
      if (a.x !== x || a.z !== z || a.yaw !== yaw || a.pitch !== pitch) v.pendingSave = true;
    });
    // Preserve request order when a leave races asynchronous admission.
    let chain = Promise.resolve();
    let pending = 0;
    socket.on('cinema.action', (body, ack) => {
      if (typeof ack !== 'function') return;
      // A burst of movement or emotes cannot trap a member in 3D. Reserve
      // one ordered exit, including while the initial snapshot is in flight.
      const exit = body?.kind === 'classic' && !leaving;
      if (!exit && (!allowed(false) || pending >= 12)) {
        ack({ ok: false, reason: 'cooldown' });
        return;
      }
      if (!fits(body, 8192) || typeof body.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(body.id)) {
        ack({ ok: false, reason: 'invalid' });
        return;
      }
      if (exit) leaving = true;
      pending++;
      chain = chain
        .then(async () => {
          if (this.closed || !socket.connected) return;
          await peer.authorize();
          if (!peer.valid()) {
            ack({ ok: false, reason: 'offline' });
            return;
          }
          let v = this.venues.get(roomId);
          if (body.kind === 'enter') {
            if (peer.busy()) {
              ack({ ok: false, reason: 'busy' });
              return;
            }
            await this.recover();
            const snapshot = await peer.snapshot();
            if (this.closed || !peer.valid() || !snapshot.members.some(m => m.membershipId === id)) {
              ack({ ok: false, reason: 'offline' });
              return;
            }
            if (peer.busy()) {
              ack({ ok: false, reason: 'busy' });
              return;
            }
            v = this.venues.get(roomId);
            if (!v) {
              v = { world: new Cinema(), peers: new Map(), away: new Map(), lastBroadcast: 0, lastSave: 0 };
              this.venues.set(roomId, v);
            }
            for (const member of snapshot.members) v.world.join(member);
            v.world.source(snapshot.stream, true);
            v.world.tick(this.reports);
            this.wake();
          }
          if (!v || (body.kind !== 'enter' && v.peers.get(id) !== peer)) {
            ack({ ok: false, reason: 'outside' });
            return;
          }
          const reply: Result = { ...v.world.action(id, body) };
          if (reply.ok) {
            if (body.kind === 'enter') {
              v.peers.set(id, peer);
              v.away.delete(id);
              reply.plan = cinemaPlan;
            } else if (body.kind === 'classic') v.peers.delete(id);
            this.save(roomId, v);
            reply.frame = v.world.frame();
          }
          ack(reply);
        })
        .catch(e => {
          logHandledException('cinema.action', e);
          ack({ ok: false, reason: 'offline' });
        })
        .finally(() => {
          pending--;
          if (exit) leaving = false;
        });
    });
  }

  private tick() {
    const now = Date.now();
    let needsTick = false;
    for (const [roomId, venue] of this.venues) {
      try {
        const { world, peers, away } = venue;
        // An unattended cinema needs only the wall clock, except when the
        // owner's exact position must be sampled at the countdown deadline.
        if (!peers.size && !away.size && !world.needsSimulation && !venue.pendingSave) continue;
        needsTick = true;
        const held = away.size;
        for (const [id, deadline] of away)
          if (now >= deadline) {
            world.action(id, { kind: 'classic', id: 'away-' + deadline });
            away.delete(id);
          }
        const phase = world.show.phase;
        const dirty = world.dirty;
        world.tick(this.reports);
        if (
          (!dirty && world.dirty) ||
          phase !== world.show.phase ||
          held !== away.size ||
          (venue.pendingSave && now - venue.lastSave >= 1000)
        )
          this.save(roomId, venue);
        const reliable = world.dirty;
        if (!peers.size || (!reliable && now - venue.lastBroadcast < (world.moved ? 95 : 2000))) continue;
        const frame = world.frame();
        venue.lastBroadcast = now;
        world.moved = world.dirty = false;
        for (const p of peers.values()) {
          if (!p.valid() || (p.socket.conn as unknown as { writeBuffer: unknown[] }).writeBuffer.length > 8)
            continue;
          if (reliable) p.socket.emit('cinema.state', frame);
          else p.socket.volatile.emit('cinema.state', frame);
        }
      } catch (e) {
        logHandledException('cinema.tick', e);
      }
    }
    if (!needsTick) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
