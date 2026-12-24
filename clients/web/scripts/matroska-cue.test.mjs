import assert from 'node:assert/strict';
import { test } from 'vitest';
import { precedingTrackPosition } from './matroska-cue.mjs';

test('Matroska seeks use the latest preceding cue for the selected track', () => {
  const cue = (time, track, pos) => ({ time, pos: [{ track, pos }] });
  const entries = [cue(10n, 1, 0n), cue(12n, 4, 50n), cue(17n, 1, 100n)];
  const lookup = (time, track = 1) => precedingTrackPosition(entries, track, 1000000n, time);
  assert.equal(lookup(13000n), 0n);
  assert.equal(lookup(17000n), 100n);
  assert.equal(lookup(20000n), 100n);
  assert.equal(lookup(13000n, 4), 50n);
  assert.equal(lookup(9000n), undefined);
  assert.equal(lookup(20000n, 7), undefined);
});
