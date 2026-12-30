import type { PlayerSyncBridge } from '../components/playerSync';
import { diagnosticEvent, nextOperationId } from '../data/sessionLog';
import { PresentationProbe } from './presentation';
import type { Correction, Show } from './contracts';

export function targetPosition(show: Show, now: number) {
  return Math.max(0, show.offsetMs + now - show.startsAt);
}

/** Owns no decoder or URL. It borrows the active Classic player until exit. */
export class Projection {
  private bridge: PlayerSyncBridge | null = null;
  private savedMute?: boolean;
  private presentation = new PresentationProbe();
  private pending?: { id: number; since: number; target: number; player: PlayerSyncBridge };
  private retryAt = 0;
  private previousPhase = '';
  private previousSession = '';
  private lastCorrection?: Correction;
  private suspended = false;
  private prepared = false;
  private preparing?: { id: number; since: number };
  private blocked = false;
  private closed = false;
  private status: (value: 'catching' | 'blocked' | 'outside' | '') => void;

  constructor(status: Projection['status']) {
    this.status = status;
  }
  get buffering() {
    return !!this.preparing || !!this.pending;
  }
  correct(value: Correction) {
    this.lastCorrection = value;
  }
  private restoreSound() {
    if (this.savedMute !== undefined) this.bridge?.audioMuted?.(this.savedMute);
    this.savedMute = undefined;
  }
  private cancel() {
    const phase = this.closed ? 'cancelled' : 'superseded';
    this.presentation.cancel(phase);
    const op = this.pending;
    if (op)
      diagnosticEvent('cinema.sync', {
        operation: op.id,
        phase,
        elapsedMs: Math.round(performance.now() - op.since),
      });
    if (this.preparing)
      diagnosticEvent('cinema.sync', {
        operation: this.preparing.id,
        phase,
        elapsedMs: Math.round(performance.now() - this.preparing.since),
      });
    this.preparing = undefined;
    this.prepared = false;
    this.pending = undefined;
    this.retryAt = 0;
    this.blocked = false;
    this.status('');
  }
  dispose() {
    this.closed = true;
    this.cancel();
    this.restoreSound();
    this.bridge = null;
  }
  unlock() {
    this.blocked = false;
    this.retryAt = 0;
    this.status('');
    if (this.bridge) void this.bridge.play().catch(() => this.deny());
  }
  private deny() {
    if (this.closed) return;
    this.blocked = true;
    this.status('blocked');
    diagnosticEvent('cinema.sync', { phase: 'failed', reason: 'operation_failure' });
  }
  /** The integrated local decoder doesn't create its media element until
   * requested. Buffer the first frame and leave it paused behind the board. */
  private prime(player: PlayerSyncBridge) {
    if (!player.prepare || this.prepared) return;
    const prep = { id: nextOperationId(), since: performance.now() };
    this.prepared = true;
    this.preparing = prep;
    const data = {
      operation: prep.id,
      origin: 'automatic',
      engine: 'avplayer',
      source: 'local',
      targetPositionMs: 0,
    };
    diagnosticEvent('cinema.sync', { ...data, phase: 'started' });
    void player
      .prepare(0)
      .then(() => {
        if (this.preparing === prep)
          diagnosticEvent('cinema.sync', {
            ...data,
            phase: 'engine_done',
            elapsedMs: Math.round(performance.now() - prep.since),
          });
      })
      .catch(() => {
        if (this.preparing === prep)
          diagnosticEvent('cinema.sync', {
            ...data,
            phase: 'failed',
            elapsedMs: Math.round(performance.now() - prep.since),
          });
      })
      .finally(() => {
        if (this.preparing === prep) this.preparing = undefined;
      });
  }
  update(player: PlayerSyncBridge | null, show: Show, now: number, inside: boolean) {
    if (this.closed) return;
    if (this.bridge !== player || show.sessionId !== this.previousSession) {
      this.cancel();
      this.restoreSound();
      this.bridge = player;
      this.suspended = false;
      this.lastCorrection = undefined;
      this.previousSession = show.sessionId;
      this.previousPhase = '';
    }
    if (!player || player.sessionId !== show.sessionId) return;
    const info = player.info();
    const phaseChanged = this.previousPhase !== show.phase;
    if (phaseChanged) {
      this.previousPhase = show.phase;
      diagnosticEvent('cinema.show', { phase: show.phase, revision: show.revision });
    }
    // Never let the projection leak into the street, pre-show or concessions.
    if (show.phase !== 'playing' || !inside) {
      if (this.savedMute === undefined) this.savedMute = player.audioMuted?.();
      player.audioMuted?.(true);
    } else this.restoreSound();
    if (this.preparing) {
      if (show.phase === 'ended' || show.phase === 'waiting') this.cancel();
      else if (performance.now() - this.preparing.since < 35000) return;
      else {
        diagnosticEvent('cinema.sync', {
          operation: this.preparing.id,
          phase: 'deadline',
          elapsedMs: Math.round(performance.now() - this.preparing.since),
        });
        this.preparing = undefined;
      }
    }
    if (show.phase !== 'playing') {
      this.presentation.cancel('cancelled');
      if (this.pending) this.cancel();
      if (
        show.phase === 'countdown' &&
        info.localFileOpened &&
        !info.preparingPlayback &&
        !info.ready &&
        info.paused &&
        !info.error &&
        !info.seeking &&
        info.positionMs < 500
      ) {
        this.prime(player);
        return;
      }
      // Keep original owner telemetry running for a showing already in progress.
      if ((show.phase !== 'countdown' || !show.followOwner) && info.playing && !this.suspended) {
        this.suspended = true;
        void player
          .pause()
          .catch(() => diagnosticEvent('cinema.sync', { phase: 'failed', action: 'pause' }))
          .finally(() => {
            this.suspended = false;
          });
      }
      return;
    }
    const op = this.pending;
    const monotonic = performance.now();
    if (op) {
      if (monotonic - op.since > 15_000) {
        diagnosticEvent('cinema.sync', {
          operation: op.id,
          phase: 'deadline',
          elapsedMs: Math.round(monotonic - op.since),
        });
        this.pending = undefined;
        this.retryAt = monotonic + 1500;
        this.status('catching');
      }
      return;
    }
    if (this.blocked || info.error || info.preparingPlayback || info.seeking || monotonic < this.retryAt)
      return;
    if (!info.ready && !info.localFileOpened) return;
    const correction = this.lastCorrection;
    this.lastCorrection = undefined;
    const target =
      correction?.sessionId === show.sessionId && Math.abs(now - correction.serverTimeMs) < 3000
        ? correction.positionMs + Math.max(0, now - correction.serverTimeMs)
        : targetPosition(show, now);
    if (Number.isFinite(info.durationMs) && info.durationMs > 0 && target >= info.durationMs) {
      this.status('outside');
      if (info.playing) void player.pause().catch(() => {});
      return;
    }
    const drift = Math.abs(target - info.positionMs);
    // At curtain-up an already-buffered opening frame can start immediately.
    // Seeking a few hundred milliseconds into a fresh MSE stream flushes
    // those packets and can cost more time than the drift it would fix.
    const opening = !!info.localFileOpened && info.ready && info.positionMs < 500 && target < 1250;
    const seek = !opening && info.seekable && drift > (phaseChanged || !info.playing ? 400 : 1250);
    if (!seek && info.playing) {
      this.status('');
      return;
    }
    const attempt = { id: nextOperationId(), since: monotonic, target, player };
    this.pending = attempt;
    this.retryAt = monotonic + 2500;
    if (seek) this.status('catching');
    const request = {
      operation: attempt.id,
      origin: 'automatic',
      positionMs: Math.round(info.positionMs),
      targetPositionMs: Math.round(target),
      buffered: info.bufferedUntilMs >= target && info.positionMs <= target,
      seeking: seek,
      paused: info.paused,
    };
    diagnosticEvent('cinema.sync', { ...request, phase: 'started' });
    const profile = this.presentation.start(player, attempt.id, monotonic, target);
    const data = { ...profile, ...request };
    void (async () => {
      try {
        diagnosticEvent('cinema.sync', {
          ...data,
          phase: 'engine_start',
          elapsedMs: Math.round(performance.now() - monotonic),
        });
        if (seek) {
          if (player.prepare) await player.prepare(target);
          else player.seek(target);
          if (this.pending !== attempt) return;
          diagnosticEvent('cinema.sync', {
            ...data,
            phase: 'engine_done',
            elapsedMs: Math.round(performance.now() - monotonic),
          });
        }
        await player.play();
        if (this.pending !== attempt) return;
        this.status('');
        diagnosticEvent('cinema.sync', {
          ...data,
          phase: 'resumed',
          elapsedMs: Math.round(performance.now() - monotonic),
        });
      } catch (error) {
        if (this.pending !== attempt) return;
        this.presentation.cancel('cancelled');
        diagnosticEvent('cinema.sync', {
          ...data,
          phase: 'failed',
          elapsedMs: Math.round(performance.now() - monotonic),
        });
        if (error instanceof DOMException && error.name === 'NotAllowedError') this.deny();
        else {
          this.retryAt = performance.now() + 2400;
          this.status('catching');
        }
      } finally {
        if (this.pending === attempt) this.pending = undefined;
      }
    })();
  }
}
