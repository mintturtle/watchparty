import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeshVoice } from '../data/voice';
import { CinemaAudio } from './audio';
import type { Actor } from './contracts';

// The volume-only path is used when the browser has no running Web Audio
// context. The same remote audio element belongs to Classic throughout.
function fixture(volume: number) {
  const listener = { x: 0, z: -7, yaw: 0, pitch: 0 };
  const speaker = { id: 'guest', view: 'classic', x: 1, z: -5 } as Actor;
  const output = { volume, muted: false, srcObject: {} } as HTMLAudioElement;
  const party = {
    forEachRemoteAudio(visit: (id: string, element: HTMLAudioElement) => void) {
      visit(speaker.id, output);
    },
  } as MeshVoice;
  const mix = new CinemaAudio();
  const update = (focus = false) => {
    vi.advanceTimersByTime(60);
    mix.update(party, listener, [speaker], focus, false);
  };
  return { listener, speaker, output, mix, update };
}

describe('preserving Classic voice when a spatial mix is unavailable', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('switches between a closed door, normal call, ghost and Classic without compounding volume', () => {
    const { speaker, output, mix, update } = fixture(0.35);
    const stream = output.srcObject;
    update();
    expect(output.volume).toBeCloseTo(0.35 * 0.9);
    update();
    expect(output.volume).toBeCloseTo(0.35 * 0.9);
    speaker.view = 'walk';
    speaker.z = 5;
    update();
    expect(output.volume).toBe(0);
    update(true);
    expect(output.volume).toBe(0.35);
    update(false);
    expect(output.volume).toBe(0);
    mix.dispose();
    expect(output.volume).toBe(0.35);
    expect(output.muted).toBe(false);
    expect(output.srcObject).toBe(stream);
  });

  it('releases the old output when the call disconnects and preserves user mute', () => {
    const { listener, output, mix, update } = fixture(0.57);
    update();
    output.muted = true;
    update();
    expect(output.volume).toBe(0.57);
    expect(output.muted).toBe(true);
    output.muted = false;
    output.volume = 0.23;
    update();
    vi.advanceTimersByTime(60);
    mix.update(null, listener, [], false, false);
    expect(output.volume).toBe(0.23);
    mix.dispose();
    const silent = fixture(0);
    silent.update();
    silent.update(true);
    silent.mix.dispose();
    expect(silent.output.volume).toBe(0);
  });
});
