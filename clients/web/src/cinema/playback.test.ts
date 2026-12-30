import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerSyncBridge, PlayerSyncInfo } from '../components/playerSync';
import { diagnosticEvent, sessionLog } from '../data/sessionLog';
import type { Show } from './contracts';
import { Projection, targetPosition } from './playback';

const film = (overrides: Partial<Show> = {}): Show => ({
  phase: 'playing',
  sessionId: 'showing',
  revision: 4,
  offsetMs: 20000,
  startsAt: 1000,
  durationMs: 60000,
  followOwner: false,
  ...overrides,
});

function setup(overrides: Partial<PlayerSyncInfo> = {}, initialMute = false) {
  const info: PlayerSyncInfo = {
    positionMs: 20000,
    durationMs: 60000,
    playing: true,
    paused: false,
    seeking: false,
    ready: true,
    error: false,
    bufferedUntilMs: 27000,
    seekable: true,
    ...overrides,
  };
  const status = vi.fn();
  let muted = initialMute;
  const bridge: PlayerSyncBridge = {
    sessionId: 'showing',
    info: () => ({ ...info }),
    audioMuted: vi.fn(value => {
      if (value !== undefined) muted = value;
      return muted;
    }),
    pause: vi.fn(async () => {
      info.playing = false;
      info.paused = true;
    }),
    play: vi.fn(async () => {
      info.playing = true;
      info.paused = false;
    }),
    seek: vi.fn(),
    prepare: vi.fn(async value => {
      info.positionMs = value;
    }),
  };
  return { bridge, info, projection: new Projection(status), status, muted: () => muted };
}

describe('private cinema projection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('uses the owner offset once and advances without comparing later Classic positions', () => {
    expect(targetPosition(film(), 4000)).toBe(23000);
    expect(targetPosition(film({ offsetMs: 0 }), 0)).toBe(0);
    const { bridge, projection } = setup();
    projection.update(bridge, film(), 1220, true);
    projection.update(bridge, film(), 1600, true);
    expect(bridge.prepare).not.toHaveBeenCalled();
    expect(bridge.play).not.toHaveBeenCalled();
    expect(bridge.pause).not.toHaveBeenCalled();
  });

  it('keeps ongoing playback muted for a mid-film countdown and restores the original volume', () => {
    for (const original of [true, false]) {
      const { projection, bridge, muted } = setup({}, original);
      projection.update(bridge, film({ phase: 'countdown', followOwner: true }), 0, false);
      expect(bridge.pause).not.toHaveBeenCalled();
      expect(muted()).toBe(true);
      projection.update(bridge, film(), 1000, true);
      expect(muted()).toBe(original);
      projection.update(bridge, film(), 1200, false);
      expect(muted()).toBe(true);
      projection.dispose();
      expect(muted()).toBe(original);
    }
  });

  it('primes an unopened local decoder exactly once without playing through the countdown', async () => {
    const { projection, bridge, info } = setup({
      positionMs: 0,
      playing: false,
      paused: true,
      ready: false,
      localFileOpened: true,
      seekable: false,
    });
    const pre = film({ phase: 'countdown', offsetMs: 0 });
    projection.update(bridge, pre, 10, false);
    projection.update(bridge, pre, 200, false);
    await vi.waitFor(() => expect(bridge.prepare).toHaveBeenCalledWith(0));
    await new Promise(resolve => setTimeout(resolve, 0));
    projection.update(bridge, pre, 900, true);
    expect(bridge.prepare).toHaveBeenCalledTimes(1);
    expect(bridge.play).not.toHaveBeenCalled();
    info.ready = true;
    info.seekable = true;
    projection.update(bridge, film({ offsetMs: 0 }), 1035, true);
    await vi.waitFor(() => expect(bridge.play).toHaveBeenCalledTimes(1));
  });

  it('accepts a current private correction, ignores stale revisions and coalesces in-flight seeks', async () => {
    const monotonic = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { projection, bridge, status } = setup({ positionMs: 250 });
    projection.update(bridge, film(), 1000, true);
    await vi.waitFor(() => expect(bridge.play).toHaveBeenCalledOnce());
    monotonic.mockReturnValue(5100);
    projection.correct({ sessionId: 'old', serverTimeMs: 5000, positionMs: 30 });
    projection.update(bridge, film(), 5100, true);
    await vi.waitFor(() => expect(bridge.play).toHaveBeenCalledTimes(2));
    expect(bridge.prepare).toHaveBeenLastCalledWith(24100);
    monotonic.mockReturnValue(8360);
    projection.correct({ sessionId: 'showing', serverTimeMs: 8000, positionMs: 32000 });
    projection.update(bridge, film(), 8360, true);
    projection.update(bridge, film(), 8370, true);
    await vi.waitFor(() => expect(bridge.play).toHaveBeenCalledTimes(3));
    expect(bridge.prepare).toHaveBeenLastCalledWith(32360);
    expect(status).toHaveBeenCalledWith('catching');
    expect(status).toHaveBeenLastCalledWith('');
  });

  it('shares in-flight Classic preparation and starts a warm MKV without a redundant seek', async () => {
    const { projection, bridge, info } = setup({
      positionMs: 0,
      localFileOpened: true,
      preparingPlayback: true,
      ready: false,
      paused: true,
      playing: false,
    });
    projection.update(bridge, film({ phase: 'countdown', offsetMs: 0 }), 0, false);
    expect(bridge.prepare).not.toHaveBeenCalled();
    info.preparingPlayback = false;
    info.ready = true;
    projection.update(bridge, film({ offsetMs: 0 }), 1550, true);
    await vi.waitFor(() => expect(bridge.play).toHaveBeenCalledOnce());
    expect(bridge.prepare).not.toHaveBeenCalled();
  });

  it('does not resume a stale seek after changing source or leaving 3D', async () => {
    for (const exit of [true, false]) {
      const { bridge, projection } = setup({ positionMs: 20 });
      let resolve!: () => void;
      const promise = new Promise<void>(done => {
        resolve = done;
      });
      bridge.prepare = () => promise;
      projection.update(bridge, film(), 7000, false);
      if (exit) projection.dispose();
      else projection.update(null, film({ sessionId: 'next' }), 7010, true);
      resolve();
      await promise;
      await Promise.resolve();
      expect(bridge.play).not.toHaveBeenCalled();
    }
  });

  it('keeps a short copy from looping and offers local autoplay recovery', async () => {
    const { bridge, projection, status } = setup({ durationMs: 2000 });
    projection.update(bridge, film(), 3000, true);
    expect(status).toHaveBeenCalledWith('outside');
    expect(bridge.pause).toHaveBeenCalledOnce();
    expect(bridge.prepare).not.toHaveBeenCalled();
    const denied = setup({ playing: false, paused: true });
    vi.mocked(denied.bridge.play).mockRejectedValueOnce(new DOMException('gesture', 'NotAllowedError'));
    denied.projection.update(denied.bridge, film(), 1000, true);
    await vi.waitFor(() => expect(denied.status).toHaveBeenCalledWith('blocked'));
    denied.projection.unlock();
    expect(denied.bridge.play).toHaveBeenCalledTimes(2);
  });

  it('records timing, fixed action labels and outcomes while excluding game state, identities and paths', () => {
    const accepted = [
      { event: 'cinema.action', phase: 'completed', action: 'scan', elapsedMs: 240, operation: 44 },
      { event: 'cinema.view', phase: 'recovered', reason: 'context_lost', elapsedMs: 1203 },
      { event: 'cinema.show', phase: 'countdown', revision: 4 },
      {
        event: 'cinema.sync',
        phase: 'engine_done',
        origin: 'automatic',
        positionMs: 250,
        targetPositionMs: 3000,
        buffered: false,
      },
      { event: 'cinema.audio', phase: 'focus' },
    ];
    for (const { event, ...data } of accepted) {
      diagnosticEvent(event, {
        ...data,
        media: 'private-film',
        room: 'private-key',
        member: 'private-id',
        x: 3,
        z: -2,
        chat: 'private-chat',
        name: 'private-name',
        token: 'private-token',
      });
      const last = JSON.parse(sessionLog().split('\n').at(-1)!);
      expect(last).toMatchObject({ event, ...data });
      expect(last).not.toHaveProperty('x');
      expect(last).not.toHaveProperty('z');
      expect(JSON.stringify(last)).not.toContain('private');
    }
  });
});
