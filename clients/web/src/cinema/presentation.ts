import type { PlayerSyncBridge } from '../components/playerSync';
import { diagnosticEvent } from '../data/sessionLog';

/**
 * An engine acknowledgement, decoded data and a displayed frame are distinct.
 * Only requestVideoFrameCallback proves the browser submitted a frame. The
 * canvas software decoder does not expose its display timestamp to this view.
 * Keep at most one observation alive, never retaining the media source itself.
 */
export class PresentationProbe {
  private finish?: (phase: string) => void;

  cancel(phase = 'superseded') {
    this.finish?.(phase);
  }

  start(player: Pick<PlayerSyncBridge, 'presentation'>, operation: number, since: number, target: number) {
    this.cancel();
    const elapsed = () => Math.round(performance.now() - since);
    const record = (phase: string) =>
      diagnosticEvent('cinema.sync', {
        operation,
        phase,
        elapsedMs: elapsed(),
        origin: 'automatic',
      });
    try {
      const current = player.presentation?.();
      if (!current) {
        record('frame_unavailable');
        return {};
      }
      const { engine, source, decoder, codec, video } = current;
      const profile = { engine, source, decoder, codec };
      if (!video || typeof video.requestVideoFrameCallback !== 'function') {
        record('frame_unavailable');
        return profile;
      }
      let callback: number | undefined;
      let ready = false;
      const matches = (seconds: number) =>
        Number.isFinite(seconds) && Math.abs(seconds * 1000 - target) < 850;
      const check = () => {
        if (!ready && !video.seeking && video.readyState >= 2 && matches(video.currentTime)) {
          ready = true;
          record('frame_ready');
        }
      };
      const deadline = setTimeout(() => finish('frame_deadline'), 13500);
      const finish = (phase: string) => {
        if (this.finish !== finish) return;
        this.finish = undefined;
        clearTimeout(deadline);
        video.removeEventListener('seeked', check);
        video.removeEventListener('loadeddata', check);
        video.removeEventListener('canplay', check);
        // A detached media element can reject cancellation. Its late callback
        // is already harmless because it no longer owns this observation.
        try {
          if (callback !== undefined) video.cancelVideoFrameCallback?.(callback);
        } catch {
          /* Diagnostics cannot interfere with leaving the player. */
        }
        record(phase);
      };
      this.finish = finish;
      for (const event of ['seeked', 'loadeddata', 'canplay']) video.addEventListener(event, check);
      const observe: VideoFrameRequestCallback = (_now, metadata) => {
        if (this.finish !== finish) return;
        callback = undefined;
        check();
        if (matches(metadata.mediaTime)) {
          finish('first_frame');
          return;
        }
        try {
          callback = video.requestVideoFrameCallback(observe);
        } catch {
          finish('frame_unavailable');
        }
      };
      callback = video.requestVideoFrameCallback(observe);
      check();
      return profile;
    } catch {
      if (this.finish) this.cancel('frame_unavailable');
      else record('frame_unavailable');
      return {};
    }
  }
}
