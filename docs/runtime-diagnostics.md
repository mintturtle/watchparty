# Runtime diagnostics

Player and voice events enter the existing sanitized session reports. Web reports include `browserInfo.build`; Android reports include appVersion and appVersionCode. Event allowlists intentionally exclude free-form strings and media/signaling payloads.

Seek events use local numeric seekId values, monotonic durations and position milliseconds. Integrated web playback records queue, dispatch, engine completion, media alignment wait durations, frame readiness, renderer callbacks and supersession. Codec and decoder class accompany integrated seeks. Software frame timing comes from the engine rendered-frame counter; video timing comes from requestVideoFrameCallback when available. Android records seek dispatch, rendered-first-frame callbacks and playback resume using its monotonic clock. Browser fallback measures from its seeking event (not pointer input). Android rendered-first-frame callbacks are engine-dependent and may not fire on every seek. Missing callbacks are not zero-duration results. Readiness is distinct from first_frame. Settled means queue cleanup, including failed operations; inspect accompanying exception events for failures.

Keyframe distance is currently unavailable. Media alignment waits are not pure network download measurements. Android decoder/codec details and exact per-seek rendered-frame coverage require additional engine instrumentation before using these logs as a benchmark. Forward-buffer checks use the engine's available ranges; Android reports its contiguous forward buffer conservatively.

Sync requests record local operation IDs, automatic/user origin, outcomes and elapsed times. Warning events are emitted where notifications are shown, with connection/player state on web; Android records display and request lifecycle separately in the timeline. Web warning context identifies the most recent local seek/sync, which may have already completed. Group invite/respond/ready/commit/cancel commands also record request, result/failure and elapsed time.

Voice records signaling, roster, peer connection, ICE/gathering and negotiation state, alongside existing mute and failure events. RTP summaries are sampled, without addresses, SDP or microphone audio. Session history is capped at 20,000 events. Web crash history retains up to 200 events within two minutes; native crash breadcrumbs retain 12, with fuller history in attached session logs.

## Incident notes

- [Edge on Windows buffering during local HEVC playback (WATCHPARTY-BACKEND-2D)](incidents/2026-12-25-edge-hevc-buffering.md)
