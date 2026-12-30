import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerSyncBridge } from '../components/playerSync';
import { sessionLog } from '../data/sessionLog';
import { PresentationProbe } from './presentation';

function fixture(operation: number) {
  const probe = new PresentationProbe();
  const element = new EventTarget() as HTMLVideoElement;
  let callback: VideoFrameRequestCallback | undefined;
  const cancel = vi.fn();
  const video = Object.assign(element, {
    requestVideoFrameCallback: (fn: VideoFrameRequestCallback) => {
      callback = fn;
      return 77;
    },
    cancelVideoFrameCallback: cancel,
    seeking: true,
    currentTime: 1,
    readyState: 2,
  });
  const bridge: Pick<PlayerSyncBridge, 'presentation'> = {
    presentation: () => ({ source: 'local', engine: 'browser', decoder: 'native', video }),
  };
  const phases = () =>
    sessionLog()
      .split('\n')
      .map(line => JSON.parse(line))
      .filter(e => e.operation === operation)
      .map(e => e.phase);
  const frame = (time: number) =>
    callback?.(performance.now(), { mediaTime: time } as VideoFrameCallbackMetadata);
  return {
    probe,
    video,
    cancel,
    phases,
    frame,
    profile: probe.start(bridge, operation, performance.now(), 35000),
  };
}

describe('cinema frame timing', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('only credits presentation when the compositor reports a matching frame', () => {
    const { profile, video, phases, frame } = fixture(789765);
    expect(profile).toEqual({ source: 'local', engine: 'browser', decoder: 'native' });
    frame(1);
    expect(phases()).toEqual([]);
    video.currentTime = 35;
    video.seeking = false;
    video.dispatchEvent(new Event('seeked'));
    expect(phases()).toEqual(['frame_ready']);
    frame(1);
    frame(35.02);
    frame(35.09);
    expect(phases()).toEqual(['frame_ready', 'first_frame']);
  });
  it('cancels the callback and ignores late frames on supersession or a deadline', () => {
    vi.useFakeTimers();
    const first = fixture(789766);
    first.probe.cancel();
    first.frame(35);
    expect(first.cancel).toHaveBeenCalledWith(77);
    expect(first.phases()).toEqual(['superseded']);
    const second = fixture(789767);
    vi.advanceTimersByTime(14000);
    second.frame(35);
    expect(second.phases()).toEqual(['frame_deadline']);
  });
  it('ignores a detached video that rejects cancellation during Classic exit', () => {
    const current = fixture(789770);
    current.cancel.mockImplementation(() => {
      throw Error('detached');
    });
    expect(() => current.probe.cancel('cancelled')).not.toThrow();
    current.frame(35);
    expect(current.phases()).toEqual(['cancelled']);
  });
  it('logs unavailable timing on a canvas and keeps metadata private', () => {
    const probe = new PresentationProbe();
    const profile = probe.start(
      {
        presentation: () => ({
          source: 'local',
          engine: 'avplayer',
          decoder: 'software',
          codec: 'hevc',
          video: null,
        }),
      },
      789768,
      performance.now(),
      35000
    );
    expect(profile).toMatchObject({ engine: 'avplayer', decoder: 'software', codec: 'hevc' });
    expect(JSON.parse(sessionLog().split('\n').at(-1)!)).toMatchObject({
      operation: 789768,
      phase: 'frame_unavailable',
    });
    expect(() =>
      probe.start(
        {
          presentation() {
            throw Error('private');
          },
        },
        789769,
        performance.now(),
        30
      )
    ).not.toThrow();
    expect(sessionLog().split('\n').at(-1)).not.toContain('private');
  });
});
