// Embedded in the pinned Matroska worker by prepare-player-assets.mjs.
export function precedingTrackPosition(entries, track, scale, target) {
  let position;
  for (const cue of entries) {
    if ((cue.time ?? 0n) * scale / 1000n > target) break;
    const match = cue.pos.find(entry => entry.track === track);
    if (match) position = match.pos;
  }
  return position;
}
