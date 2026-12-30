# Intermittent local HEVC buffering in Edge on Windows

**WATCHPARTY-BACKEND-2D · Cause undetermined.** Sentry feedback 170848955, received 2026-12-25 at 18:49:05 UTC (22:19:05 Tehran). Evidence comes from the attached production session log and a follow-up account of the same watch party.

## Participant observations

Only one participant reported frequent buffering. Everyone else in the party was reportedly unaffected. Playback became smooth immediately after that participant switched from Edge to Chrome. We have no paired Chrome log, Chrome version or follow-up duration. The switch also started a new playback session, so it does not isolate a browser defect.

## Recorded session

Edge 159 on Windows used AVPlayer with a local HEVC file. Times below are elapsed since session start, not movie positions.

| Elapsed | Evidence |
| --- | --- |
| 00:53 | Source attached with `decoder: non_mse`. AVPlayer can select MSE later. The active decoder and hardware acceleration during stalls are unknown. |
| 00:54–12:42 | Three buffering entries, at 00:54, 09:18 and 12:42. Each coincided with or followed a sync result within one second. |
| 15:45–25:57 | 30 more buffering entries. The longest ran from 17:20 to 17:29, between the sync results at 12:42 and 20:25. The final buffering entry at 25:56 returned to playing at 25:57. |
| 26:09 | Feedback sent. |

To reproduce the count, filter to `player.state` and pair each `buffering` entry with the next player state. Exclude mirrored `screen.state` records. The 33 intervals total approximately 39 seconds using whole-second timestamps. Some start and end in the same second and three end paused. These figures measure logged states, not exact viewer-visible freezes.

The log also contains eight nonfatal voice `SESSION_EXPIRED` failures, seven at 02:14–02:31 and one at 18:16. No causal link to buffering was established.

## Earlier cache issue

WATCHPARTY-BACKEND-29 involved long stalls after Firefox seeks. Commit `c6a9ce4` corrected Matroska cue selection. Commit `1f1b248` introduced content-hashed player directories and deployed on December 24 at 16:23 UTC, about 26 hours before this session. The production entry document required revalidation and the served worker matched the patched local build byte for byte.

For comparison, the verified AVPlayer directory hash was `7cafdf8aaf6d80febc9d391fac008c7f57f2e73f788bf74033b022583e89d0d7`. The report lacked the loaded worker URL and build revision. At the time, the backend report filter discarded the CI commit SHA. Stale assets remain possible, but the repeated late-session stalls provide insufficient evidence to classify this as the same seek issue.

## If it recurs

1. Capture a sanitized feedback report before reloading or switching browsers. Record the issue ID, browser and OS versions, source class, codec, session elapsed time, nearby seeks or syncs, and whether others stalled simultaneously.
2. When possible, compare the same local file and playback segment on the same machine in Edge and Chrome for at least 26 minutes each. Record the comparison report ID even if playback stays smooth. Track reloads, cache clearing and browser changes separately.
3. Compare build and player asset hashes, active decoder after playback starts, hardware acceleration, dropped frames and buffered time ahead where available. Mark missing measurements unknown. Keep media names, URLs, participant details and raw logs out of the repository.
4. Link subsequent incidents here with their issue IDs, timing and differences. Preserve the distinction between stalls after seeks and stalls during uninterrupted playback.
