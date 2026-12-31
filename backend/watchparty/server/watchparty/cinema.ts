/** A venue lives exactly as long as the party in the single realtime process.
 * No game data is written to the durable Classic event stream. */
type Member = { membershipId: string; isOwner: boolean };
type Source = { sessionId: string; revision: number; state: string };
type Report = {
  position: number;
  playing: boolean;
  received: number;
  sessionId: string;
  durationMs?: number;
};
type View = 'classic' | 'walk' | 'seated' | 'focus' | 'fallen';
type Item = 'snack' | 'drink';
type Point = { x: number; z: number };
type Pose = Point & { yaw: number; pitch: number };
type Look = { cast: number; color: number; outfit: number; accessory: number };
type Actor = Pose & {
  id: string;
  view: View;
  seat: number;
  look: Look;
  coins: number;
  ticket: boolean;
  admitted: boolean;
  snack: number;
  drink: number;
  snackTub: boolean;
  sodaCup: boolean;
  useItem: Item | '';
  emote: number;
  emoteAt: number;
  fallAt: number;
  protectedUntil: number;
  impactAt: number;
  useAt: number;
  use: 'eat' | 'sip' | 'throw' | 'give' | '';
};
type Flight = Point & {
  id: number;
  owner: string;
  item: Item;
  start: number;
  y: number;
  vx: number;
  vy: number;
  vz: number;
  end: number;
};
type Showing = {
  sessionId: string;
  revision: number;
  phase: 'waiting' | 'countdown' | 'playing' | 'ended';
  startsAt: number;
  offsetMs: number;
  durationMs: number;
  followOwner: boolean;
};
type Reply = { ok: boolean; reason?: string };
type Action = Record<string, unknown>;
type Block = { x: number; z: number; w: number; d: number };
const ALLOWANCE = 25;
const TICKET = 5;
const COUNTDOWN = 120_000;
const IMMUNITY = 4_000;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const index = (n: unknown, count: number): n is number =>
  finite(n) && Number.isInteger(n) && n >= 0 && n < count;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const ok = { ok: true };
const fail = (reason: string): Reply => ({ ok: false, reason });
const spawn = { x: 0, z: 21.25, yaw: 0, pitch: 0.105 };
const seats = Array.from({ length: 40 }, (_, i) => ({
  x: [-5.55, -4.1, -2.65, -1.2, 1.2, 2.65, 4.1, 5.55][i % 8],
  z: -5 - Math.floor(i / 8) * 2.4,
}));
const blocks: Block[] = [
  { x: -3.55, z: 11.6, w: 2.9, d: 2 },
  { x: -6.9, z: 5.2, w: 3.8, d: 5.6 },
  { x: 7.7, z: 5.2, w: 2.2, d: 5.6 },
  ...[-1, 1].flatMap(side => [
    { x: side * 5.6, z: 10.4, w: 6.8, d: 0.34 },
    { x: side * 5.4, z: 0, w: 7.2, d: 0.45 },
  ]),
  ...seats.map(({ x, z }) => ({ x, z, w: 1.14, d: 0.92 })),
];
export const cinemaPlan = {
  seats,
  blocks,
  spawn,
  bounds: { left: -9, right: 9, front: -21.5, back: 22.25 },
  booth: { x: -3.55, z: 12.65 },
  snacks: { x: -5, z: 5.2 },
  mirror: { x: 6.6, z: 5.2 },
  scanner: { x: 0, z: 0.5 },
  allowance: ALLOWANCE,
  ticket: TICKET,
  snack: 4,
  drink: 3,
  refill: 1,
};
function inside(p: Point, r: Block, margin: number) {
  return Math.abs(p.x - r.x) < r.w / 2 + margin && Math.abs(p.z - r.z) < r.d / 2 + margin;
}
function walkable(p: Point, admitted: boolean) {
  const b = cinemaPlan.bounds;
  return (
    p.x > b.left + 0.24 &&
    p.x < b.right - 0.24 &&
    p.z > b.front + 0.24 &&
    p.z < b.back - 0.24 &&
    (admitted || p.z >= 0.36) &&
    !blocks.some(b => inside(p, b, 0.22))
  );
}
function validLook(v: unknown): v is Look {
  if (!v || typeof v !== 'object') return false;
  const l = v as Look;
  return index(l.cast, 4) && index(l.color, 8) && index(l.outfit, 4) && index(l.accessory, 5);
}
function copyLook({ cast, color, outfit, accessory }: Look) {
  return { cast, color, outfit, accessory };
}
function validAim(p: Action) {
  return finite(p.yaw) && Math.abs(p.yaw) <= Math.PI * 2 && finite(p.pitch) && Math.abs(p.pitch) <= 1.55;
}
function at(f: Flight, ms: number) {
  const t = (ms - f.start) / 1000;
  return { x: f.x + f.vx * t, z: f.z + f.vz * t, y: f.y + f.vy * t - 4.9 * t * t };
}
function floor(z: number) {
  return Math.min(1.35, Math.max(0, (z + 15) * 0.09));
}

export class Cinema {
  readonly actors = new Map<string, Actor>();
  readonly show: Showing = {
    sessionId: '',
    revision: -1,
    phase: 'waiting',
    startsAt: 0,
    offsetMs: 0,
    durationMs: 0,
    followOwner: false,
  };
  private flights: Flight[] = [];
  private movedAt = new Map<string, number>();
  private commands = new Map<string, Map<string, Reply>>();
  private flightId = 0;
  private sequence = 0;
  private showNumber = 0;
  private lastTick = 0;
  private owner = '';
  private lastOwner?: Report;
  private now: () => number;
  private leadMs: number;
  dirty = true;
  moved = false;
  constructor(now: () => number = Date.now, leadMs = COUNTDOWN) {
    this.now = now;
    this.leadMs = leadMs;
  }

  checkpoint() {
    const sample = this.lastOwner;
    return {
      version: 1,
      show: { ...this.show },
      showNumber: this.showNumber,
      flightId: this.flightId,
      actors: [...this.actors.values()],
      commands: [...this.commands].map(([id, entries]) => [id, [...entries]] as const),
      lastOwner: sample && {
        sessionId: sample.sessionId,
        position: sample.position,
        playing: sample.playing,
        received: sample.received,
      },
    };
  }

  static restore(state: ReturnType<Cinema['checkpoint']>, members: Member[], now = Date.now) {
    if (state.version !== 1) throw new Error('Unsupported cinema checkpoint');
    const world = new Cinema(now);
    Object.assign(world.show, state.show);
    world.showNumber = state.showNumber;
    world.flightId = state.flightId;
    world.lastOwner = state.lastOwner;
    for (const member of members) {
      const actor = state.actors.find(a => a.id === member.membershipId);
      if (!actor) continue;
      if (member.isOwner) world.owner = actor.id;
      world.actors.set(actor.id, actor);
      world.movedAt.set(actor.id, now());
      const commands = state.commands.find(([id]) => id === actor.id);
      if (commands) world.commands.set(actor.id, new Map(commands[1]));
    }
    world.assignGhosts();
    return world;
  }

  join(m: Member) {
    if (m.isOwner) this.owner = m.membershipId;
    if (this.actors.has(m.membershipId)) return;
    if (this.actors.size >= 8) return;
    const i = this.actors.size;
    this.actors.set(m.membershipId, {
      id: m.membershipId,
      view: 'classic',
      seat: -1,
      ...spawn,
      look: { cast: i % 4, color: i, outfit: i % 4, accessory: i % 5 },
      ticket: false,
      admitted: false,
      coins: ALLOWANCE,
      snack: 0,
      drink: 0,
      snackTub: false,
      sodaCup: false,
      useItem: '',
      emote: -1,
      emoteAt: 0,
      fallAt: 0,
      protectedUntil: 0,
      impactAt: 0,
      useAt: 0,
      use: '',
    });
    this.assignGhosts();
  }

  remove(id: string) {
    if (!this.actors.delete(id)) return;
    if (this.owner === id) this.owner = '';
    this.commands.delete(id);
    this.movedAt.delete(id);
    this.flights = this.flights.filter(f => f.owner !== id);
    this.assignGhosts();
  }

  private assignGhosts() {
    const ghosts = [...this.actors.values()].filter(a => a.view === 'classic');
    const start = Math.floor((8 - ghosts.length) / 2);
    ghosts.forEach((g, i) => Object.assign(g, seats[start + i], { seat: start + i, yaw: 0, pitch: 0 }));
    this.dirty = true;
  }

  active(id: string) {
    const actor = this.actors.get(id);
    return !!actor && actor.view !== 'classic';
  }

  /** Source revisions are monotone, even if the outbox wins a race against HTTP. */
  source(source: Source, alreadyPlaying = false) {
    if (source.revision <= this.show.revision) return;
    const ready = source.state === 'ACTIVE';
    this.lastOwner = undefined;
    Object.assign(this.show, {
      revision: source.revision,
      sessionId: ready ? source.sessionId : '',
      phase: ready ? 'countdown' : 'waiting',
      startsAt: ready ? this.now() + this.leadMs : 0,
      offsetMs: 0,
      durationMs: 0,
      followOwner: ready && alreadyPlaying,
    });
    const refill = ready && this.showNumber++ > 0;
    for (const actor of this.actors.values()) {
      if (refill) actor.coins = ALLOWANCE;
      if (actor.view === 'focus') actor.view = 'seated';
    }
    this.dirty = true;
  }

  frame() {
    return {
      sequence: ++this.sequence,
      serverTimeMs: this.now(),
      show: { ...this.show },
      actors: [...this.actors.values()].map(a => ({ ...a })),
      flights: this.flights.map(f => ({ ...f })),
    };
  }

  report(id: string, r: Report) {
    const s = this.show;
    if (!s.sessionId || s.sessionId !== r.sessionId) return;
    if (id === this.owner) this.lastOwner = r;
    if (id === this.owner && finite(r.durationMs) && r.durationMs > 0 && r.durationMs < 604_800_000) {
      if (s.durationMs !== r.durationMs) {
        s.durationMs = r.durationMs;
        this.dirty = true;
      }
    }
    if (!this.active(id) || s.phase !== 'playing') return;
    const positionMs = s.offsetMs + r.received - s.startsAt;
    if (Math.abs(positionMs - r.position) > 1250 || !r.playing)
      return { sessionId: s.sessionId, positionMs, serverTimeMs: r.received };
  }

  get needsSimulation() {
    return this.flights.length > 0 || (this.show.phase === 'countdown' && this.show.followOwner);
  }

  tick(reports: ReadonlyMap<string, Report>) {
    const now = this.now(),
      s = this.show;
    if (s.phase === 'countdown' && now >= s.startsAt) {
      const r = reports.get(this.owner);
      const fresh = r && r.sessionId === s.sessionId && now - r.received <= 15_000;
      // A host disconnect just before zero shouldn't stall the entire
      // audience indefinitely. Allow a short reconnect before using the last
      // matching sample. Without a sample the original zero remains authoritative.
      if (!s.followOwner || fresh || now - s.startsAt >= 15000) {
        const sample = fresh ? r : this.lastOwner;
        if (s.followOwner && sample) {
          const anchor = fresh ? now : s.startsAt;
          s.offsetMs = Math.max(0, sample.position + (sample.playing ? anchor - sample.received : 0));
          s.startsAt = anchor;
        }
        s.phase = 'playing';
        this.dirty = true;
      }
    }
    if (s.phase === 'playing' && s.durationMs && s.offsetMs + now - s.startsAt >= s.durationMs) {
      s.phase = 'ended';
      for (const a of this.actors.values()) if (a.view === 'focus') a.view = 'seated';
      this.dirty = true;
    }
    for (const f of this.flights) {
      if (f.end) continue;
      const until = Math.min(now, f.start + 1800);
      // Substep the swept path even if a maintenance tick was delayed.
      for (let ms = Math.max(this.lastTick, f.start); ms < until; ) {
        ms = Math.min(ms + 12, until);
        const p = at(f, ms);
        if (
          p.y < floor(p.z) + 0.1 ||
          Math.abs(p.x) > 8.95 ||
          p.z < -21.55 ||
          p.z > cinemaPlan.bounds.back ||
          blocks.slice(0, 7).some(b => inside(p, b, 0.05))
        ) {
          f.end = ms;
          break;
        }
        for (const a of this.actors.values()) {
          if (a.id === f.owner || a.view === 'classic' || a.view === 'fallen') continue;
          const height = a.view === 'walk' ? 1.9 : 1.6;
          if (distance(p, a) > 0.53 || p.y > floor(a.z) + height) continue;
          f.end = ms;
          if (a.view === 'focus' || a.protectedUntil > ms) break;
          a.impactAt = ms;
          if (a.view === 'seated' && f.item === 'drink') {
            a.view = 'fallen';
            a.fallAt = ms;
            a.protectedUntil = ms + IMMUNITY;
            a.emote = -1;
            a.z -= 1.1;
          }
          break;
        }
        if (f.end) break;
      }
      if (!f.end && now - f.start >= 1800) f.end = f.start + 1800;
      if (f.end) this.dirty = true;
    }
    this.flights = this.flights.filter(f => !f.end || now - f.end < 450);
    this.lastTick = now;
  }

  move(id: string, pose: Action) {
    const a = this.actors.get(id);
    if (
      !a ||
      a.view === 'classic' ||
      a.view === 'fallen' ||
      a.view === 'focus' ||
      !finite(pose?.x) ||
      !finite(pose.z) ||
      !validAim(pose)
    )
      return;
    const now = this.now();
    const dt = Math.min(500, Math.max(0, now - (this.movedAt.get(id) ?? now)));
    this.movedAt.set(id, now);
    a.yaw = pose.yaw as number;
    a.pitch = pose.pitch as number;
    this.moved = true;
    if (a.view !== 'walk') return;
    const dx = pose.x - a.x,
      dz = pose.z - a.z,
      len = Math.hypot(dx, dz);
    if (!len || len > 40) return;
    const allowed = Math.min(len, dt * 0.008 + 0.055);
    const steps = Math.ceil(allowed / 0.1);
    const scale = allowed / (len * steps);
    for (let i = 0; i < steps; i++) {
      const x = a.x + dx * scale,
        z = a.z + dz * scale;
      if (walkable({ x, z: a.z }, a.admitted)) a.x = x;
      if (walkable({ x: a.x, z }, a.admitted)) a.z = z;
    }
    if (a.seat >= 0 && distance(a, seats[a.seat]) > 2.25) a.seat = -1;
  }

  action(id: string, body: Action): Reply {
    const a = this.actors.get(id);
    if (!a || typeof body?.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(body.id)) return fail('invalid');
    let cache = this.commands.get(id);
    if (!cache) {
      cache = new Map();
      this.commands.set(id, cache);
    }
    const previous = cache.get(body.id);
    if (previous) return previous;
    const result = this.apply(a, body);
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(body.id, result);
    if (result.ok) this.dirty = true;
    return result;
  }

  private apply(a: Actor, body: Action): Reply {
    const kind = body.kind,
      now = this.now();
    if (kind === 'enter') {
      if (a.view === 'classic') {
        Object.assign(a, spawn, { view: 'walk', seat: -1, admitted: false, emote: -1 });
        if (validLook(body.look)) a.look = copyLook(body.look);
        this.movedAt.set(a.id, now);
        this.assignGhosts();
      }
      return ok;
    }
    if (kind === 'classic') {
      a.view = 'classic';
      a.emote = -1;
      a.admitted = false;
      this.assignGhosts();
      return ok;
    }
    if (a.view === 'classic') return fail('outside');
    if (kind === 'unfocus') {
      if (a.view === 'focus') a.view = 'seated';
      return ok;
    }
    if (a.view === 'focus') return fail('protected');
    if (a.view === 'fallen') {
      if (kind !== 'rise' || now - a.fallAt < 900) return fail('fallen');
      a.view = 'walk';
      a.yaw = Math.PI;
      a.pitch = -0.2;
      return ok;
    }
    const walking = a.view === 'walk';
    switch (kind) {
      case 'ticket':
        if (a.ticket) return ok;
        if (!walking || a.z < 10.5 || distance(a, cinemaPlan.booth) > 2.7) return fail('closer');
        if (a.coins < TICKET) return fail('funds');
        a.coins -= TICKET;
        a.ticket = true;
        return ok;
      case 'scan':
        if (!a.ticket) return fail('ticket');
        if (!walking || distance(a, cinemaPlan.scanner) > 2.65) return fail('closer');
        a.admitted = true;
        return ok;
      case 'snack':
      case 'drink': {
        if (!walking || distance(a, cinemaPlan.snacks) > 3.15) return fail('closer');
        if (a[kind] === 5) return fail('full');
        const container = kind === 'snack' ? 'snackTub' : 'sodaCup';
        const cost = a[container] ? cinemaPlan.refill : cinemaPlan[kind];
        if (a.coins - cost < (a.ticket ? 0 : TICKET)) return fail('funds');
        a.coins -= cost;
        a[kind] = 5;
        a[container] = true;
        return ok;
      }
      case 'look':
        if (!walking || distance(a, cinemaPlan.mirror) > 3.15) return fail('closer');
        if (!validLook(body.look)) return fail('invalid');
        a.look = copyLook(body.look);
        return ok;
      case 'sit': {
        if (!a.admitted || !a.ticket) return fail('ticket');
        if (!walking || !index(body.seat, seats.length) || body.seat < 8) return fail('invalid');
        const seat = seats[body.seat];
        if (distance(a, seat) > 2.3) return fail('closer');
        for (const other of this.actors.values())
          if (other !== a && other.seat === body.seat) return fail('occupied');
        // Bisect the screen's angular extent. Front and side seats need a
        // different resting gaze from those on the elevated back rows.
        const depth = 22.22 + seat.z;
        const yaw = (Math.atan2(seat.x - 7.64, depth) + Math.atan2(seat.x + 7.64, depth)) / 2;
        const eye = floor(seat.z) + 1.584;
        const pitch = (Math.atan2(9.388 - eye, depth) + Math.atan2(0.792 - eye, depth)) / 2;
        Object.assign(a, seat, { view: 'seated', seat: body.seat, yaw, pitch });
        return ok;
      }
      case 'stand':
        if (walking) return fail('invalid');
        a.view = 'walk';
        a.seat = -1;
        a.z -= 1.1;
        return ok;
      case 'focus':
        if (walking || this.show.phase !== 'playing') return fail('unavailable');
        a.view = 'focus';
        a.emote = -1;
        return ok;
      case 'emote':
        if (!index(body.emote, 8)) return fail('invalid');
        a.emote = body.emote;
        a.emoteAt = now;
        return ok;
      case 'eat':
      case 'sip': {
        const item = kind === 'eat' ? 'snack' : 'drink';
        if (!a[item]) return fail('empty');
        a[item]--;
        a.use = kind;
        a.useAt = now;
        a.useItem = item;
        return ok;
      }
      case 'give':
      case 'throw': {
        const item = body.item;
        if (item !== 'snack' && item !== 'drink') return fail('invalid');
        if (!a[item]) return fail('empty');
        if (kind === 'give') {
          const peer = typeof body.target === 'string' && this.actors.get(body.target);
          if (
            !peer ||
            peer === a ||
            distance(a, peer) > 2.6 ||
            (peer.view !== 'walk' && peer.view !== 'seated') ||
            a.z < 0 !== peer.z < 0 ||
            a.z > 10.4 !== peer.z > 10.4
          )
            return fail('closer');
          if (peer[item]) return fail('full');
          const container = item === 'snack' ? 'snackTub' : 'sodaCup';
          peer[item] = a[item];
          a[item] = 0;
          peer[container] = true;
          a[container] = false;
        } else {
          if (!validAim(body) || this.flights.length >= 32) return fail('invalid');
          if (now - a.useAt < 350) return fail('cooldown');
          const yaw = body.yaw as number,
            pitch = (body.pitch as number) + 0.1;
          const speed = 11.5;
          this.flights.push({
            id: ++this.flightId,
            owner: a.id,
            item,
            start: now,
            end: 0,
            x: a.x,
            z: a.z,
            y: floor(a.z) + (walking ? 1.44 : 1.13),
            vx: -Math.sin(yaw) * Math.cos(pitch) * speed,
            vy: Math.sin(pitch) * speed,
            vz: -Math.cos(yaw) * Math.cos(pitch) * speed,
          });
          // Throw a kernel or the whole cup. An empty tub can still be refilled.
          a[item] = item === 'snack' ? a[item] - 1 : 0;
          if (item === 'drink') a.sodaCup = false;
        }
        a.use = kind;
        a.useAt = now;
        a.useItem = item;
        return ok;
      }
      default:
        return fail('invalid');
    }
  }
}
