import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomConnection } from '../data/realtime';
import { sessionLog } from '../data/sessionLog';
import type { Frame, Reply } from './contracts';
import { CinemaTransport } from './transport';

function frame(sequence: number): Frame {
  return {
    sequence,
    serverTimeMs: 1000,
    actors: [],
    flights: [],
    show: {
      sessionId: '',
      phase: 'waiting',
      revision: 0,
      startsAt: 0,
      offsetMs: 0,
      durationMs: 0,
      followOwner: false,
    },
  };
}

function makeSocket() {
  const listeners = new Map<string, (value: unknown) => void>();
  const socket = {
    connected: true,
    listeners,
    on: (name: string, handler: (value: unknown) => void) => listeners.set(name, handler),
    off: (name: string, handler: (value: unknown) => void) => {
      if (listeners.get(name) === handler) listeners.delete(name);
    },
    timeout: (_ms: number) => socket,
    emitWithAck: vi.fn(
      async (_event: string, _body: Record<string, unknown>): Promise<Reply> => ({
        ok: true,
        frame: frame(1),
        plan: {} as Reply['plan'],
      })
    ),
    emit: vi.fn((_event: string, _body: unknown, ack: (error: null, result: Reply) => void) =>
      ack(null, { ok: true })
    ),
    volatile: { emit: vi.fn() },
  };
  return socket;
}

function fixture() {
  const first = makeSocket();
  let current: typeof first | undefined = first;
  const room = {
    inCinema: false,
    cinemaTransport: () => current,
    syncClock: { now: () => 12345 },
  };
  const handlers = {
    frame: vi.fn(),
    correction: vi.fn(),
    ready: vi.fn(),
    disconnected: vi.fn(),
    failed: vi.fn(),
  };
  const transport = new CinemaTransport(room as unknown as RoomConnection, handlers);
  transport.start();
  return {
    first,
    room,
    handlers,
    transport,
    connect: (next?: typeof first) => {
      current = next;
    },
  };
}

describe('the optional 3D subscription', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('orders frames, throttles movement separately and removes only cinema listeners on exit', async () => {
    const { first, room, handlers, transport } = fixture();
    first.on('snapshot', vi.fn());
    await vi.advanceTimersByTimeAsync(0);
    expect(handlers.ready).toHaveBeenCalledOnce();
    expect(transport.now()).toBe(12345);
    expect(room.inCinema).toBe(true);
    first.listeners.get('cinema.state')!(frame(3));
    first.listeners.get('cinema.state')!(frame(2));
    expect(handlers.frame.mock.calls.map(([state]) => state.sequence)).toEqual([1, 3]);
    const pose = { x: 1.12345, z: 2, yaw: 0, pitch: 0 };
    await vi.advanceTimersByTimeAsync(110);
    transport.move(pose);
    transport.move({ ...pose, x: 9 });
    expect(first.volatile.emit).toHaveBeenCalledExactlyOnceWith('cinema.move', { ...pose, x: 1.123 });
    transport.close();
    transport.close();
    expect(room.inCinema).toBe(false);
    expect(first.emit).toHaveBeenCalledExactlyOnceWith(
      'cinema.action',
      expect.objectContaining({ kind: 'classic' }),
      expect.any(Function)
    );
    expect([...first.listeners.keys()]).toEqual(['snapshot']);
    expect(first.connected).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reuses the purchase ID on lost acknowledgement and records no command contents', async () => {
    const { first, transport, handlers } = fixture();
    await vi.advanceTimersByTimeAsync(0);
    first.emitWithAck
      .mockRejectedValueOnce(new Error('private-error'))
      .mockResolvedValueOnce({ ok: true, frame: frame(4) });
    const response = await transport.send('snack', { testField: 'private-content' });
    expect(response.ok).toBe(true);
    const calls = first.emitWithAck.mock.calls;
    expect(calls).toHaveLength(3);
    expect(calls[1][1].id).toBeTruthy();
    expect(calls[1][1].id).toBe(calls[2][1].id);
    expect(handlers.frame).toHaveBeenLastCalledWith(frame(4));
    const log = sessionLog();
    expect(log).not.toContain('private-error');
    expect(log).not.toContain('private-content');
    expect(log).not.toContain(String(calls[1][1].id));
    const entries = log
      .split('\n')
      .map(line => JSON.parse(line))
      .filter(event => event.action === 'snack')
      .slice(-4);
    expect(entries.map(e => e.phase)).toEqual(['started', 'deadline', 'started', 'completed']);
    expect(new Set(entries.map(e => e.operation)).size).toBe(1);
    transport.close();
  });

  it('resubscribes after an actual disconnect and rejects late responses from the previous connection', async () => {
    const { first, transport, handlers, connect } = fixture();
    await vi.advanceTimersByTimeAsync(0);
    let resolve!: (reply: Reply) => void;
    first.emitWithAck.mockReturnValueOnce(
      new Promise<Reply>(finish => {
        resolve = finish;
      })
    );
    const pending = transport.send('ticket');
    connect();
    await vi.advanceTimersByTimeAsync(450);
    // Transport remains connected while access credentials are refreshed.
    expect(handlers.disconnected).not.toHaveBeenCalled();
    first.connected = false;
    await vi.advanceTimersByTimeAsync(450);
    expect(handlers.disconnected).toHaveBeenCalledOnce();
    expect(first.listeners.size).toBe(0);
    const next = makeSocket();
    connect(next);
    await vi.advanceTimersByTimeAsync(450);
    expect(handlers.ready).toHaveBeenCalledTimes(2);
    resolve({ ok: true, frame: frame(999) });
    expect((await pending).ok).toBe(false);
    next.listeners.get('cinema.state')!(frame(2));
    expect(handlers.frame.mock.calls.map(([state]) => state.sequence)).toEqual([1, 1, 2]);
    transport.close();
  });

  it('holds a live visit through missed acknowledgements and temporary admission failures', async () => {
    const { transport, connect, handlers, room } = fixture();
    await vi.advanceTimersByTimeAsync(0);
    const next = makeSocket();
    next.emitWithAck
      .mockRejectedValueOnce(new Error('timeout'))
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce({ ok: false, reason: 'busy' })
      .mockResolvedValueOnce({ ok: false, reason: 'offline' });
    connect(next);
    await vi.advanceTimersByTimeAsync(450);
    expect(next.emitWithAck).toHaveBeenCalledTimes(2);
    expect(handlers.disconnected).toHaveBeenCalledOnce();
    expect(room.inCinema).toBe(true);
    await vi.advanceTimersByTimeAsync(3150);
    expect(handlers.ready).toHaveBeenCalledTimes(2);
    expect(handlers.failed).not.toHaveBeenCalled();
    expect(next.emit).not.toHaveBeenCalled();
    expect(sessionLog()).toContain('"delayMs":1800');
    transport.close();
  });

  it('cancels retries when the user explicitly exits to Classic', async () => {
    const { transport, connect, handlers } = fixture();
    await vi.advanceTimersByTimeAsync(0);
    const next = makeSocket();
    next.emitWithAck.mockResolvedValueOnce({ ok: false, reason: 'offline' });
    connect(next);
    await vi.advanceTimersByTimeAsync(450);
    transport.close();
    await vi.advanceTimersByTimeAsync(10000);
    expect(next.emitWithAck).toHaveBeenCalledOnce();
    expect(handlers.ready).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
