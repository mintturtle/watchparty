import type { Socket } from 'socket.io-client';
import { diagnosticEvent, nextOperationId } from '../data/sessionLog';
import type { RoomConnection } from '../data/realtime';
import type { Action, Correction, Frame, Look, Plan, Pose, Reply } from './contracts';

interface Listeners {
  frame(frame: Frame): void;
  correction(value: Correction): void;
  ready(plan: Plan): void;
  disconnected(): void;
  failed(reason: string): void;
}

/** Attaches to the existing room connection and only owns cinema listeners. */
export class CinemaTransport {
  private room: RoomConnection;
  private socket?: Socket;
  private listeners: Listeners;
  private sequence = -1;
  private stopped = false;
  private entered = false;
  private lastMove = 0;
  private admitted = false;
  private retryAt = 0;
  private retries = 0;
  private recovery?: { operation: number; start: number };
  private recovering() {
    if (this.recovery) return;
    this.recovery = { operation: nextOperationId(), start: performance.now() };
    diagnosticEvent('cinema.view', {
      operation: this.recovery.operation,
      phase: 'started',
      state: 'offline',
    });
    this.listeners.disconnected();
  }
  private finishRecovery(phase: 'recovered' | 'cancelled' | 'failed') {
    if (!this.recovery) return;
    diagnosticEvent('cinema.view', {
      operation: this.recovery.operation,
      phase,
      retries: this.retries,
      elapsedMs: Math.round(performance.now() - this.recovery.start),
    });
    this.recovery = undefined;
    this.retries = this.retryAt = 0;
  }
  private watch?: ReturnType<typeof setInterval>;
  private previous = '';
  private look?: Look;
  constructor(room: RoomConnection, listeners: Listeners, look?: Look) {
    this.room = room;
    this.listeners = listeners;
    this.look = look;
  }
  now = () => this.room.syncClock.now();
  private apply = (frame: Frame) => {
    if (this.stopped || frame.sequence <= this.sequence) return;
    this.sequence = frame.sequence;
    this.listeners.frame(frame);
  };
  private correct = (value: Correction) => {
    if (!this.stopped) this.listeners.correction(value);
  };
  private detach() {
    this.socket?.off('cinema.state', this.apply);
    this.socket?.off('cinema.correct', this.correct);
    this.socket = undefined;
    this.entered = false;
  }
  private attach = () => {
    if (this.stopped) return;
    const socket = this.room.cinemaTransport();
    if (!socket && this.socket?.connected) return; // Brief auth refresh.
    if (this.socket === socket && (!this.retryAt || performance.now() < this.retryAt)) return;
    this.retryAt = 0;
    this.detach();
    if (!socket) {
      this.recovering();
      return;
    }
    this.socket = socket;
    this.sequence = -1;
    this.previous = '';
    socket.on('cinema.state', this.apply);
    socket.on('cinema.correct', this.correct);
    void this.send('enter', { look: this.look }).then(reply => {
      if (this.stopped || this.socket !== socket) return;
      if (reply.ok && reply.plan && reply.frame) {
        this.admitted = this.entered = true;
        this.finishRecovery('recovered');
        this.listeners.ready(reply.plan);
      } else if (
        !socket.connected ||
        reply.reason === 'offline' ||
        reply.reason === 'unavailable' ||
        reply.reason === 'cooldown' ||
        (this.admitted && reply.reason === 'busy')
      ) {
        this.recovering();
        const delayMs = Math.min(450 * 2 ** this.retries++, 4500);
        this.retryAt = performance.now() + delayMs;
        diagnosticEvent('cinema.view', {
          operation: this.recovery!.operation,
          phase: 'started',
          retry: true,
          attempt: this.retries,
          delayMs,
          elapsedMs: Math.round(performance.now() - this.recovery!.start),
        });
      } else {
        this.finishRecovery('failed');
        this.listeners.failed(reply.reason || 'unavailable');
      }
    });
  };
  start() {
    this.room.inCinema = true;
    this.attach();
    this.watch = setInterval(this.attach, 450);
  }
  move(pose: Pose, force = false) {
    if (!this.entered || !this.socket?.connected) return;
    const time = performance.now();
    if (!force && time - this.lastMove < 100) return;
    const compact = {
      x: +pose.x.toFixed(3),
      z: +pose.z.toFixed(3),
      yaw: +pose.yaw.toFixed(3),
      pitch: +pose.pitch.toFixed(3),
    };
    const value = JSON.stringify(compact);
    if (value === this.previous && time - this.lastMove < 1250) return;
    this.previous = value;
    this.lastMove = time;
    this.socket.volatile.emit('cinema.move', compact);
  }
  async send(kind: Action, fields: Record<string, unknown> = {}): Promise<Reply> {
    const socket = this.socket;
    const operation = nextOperationId(),
      start = performance.now();
    diagnosticEvent('cinema.action', { operation, action: kind, phase: 'started' });
    if (!socket?.connected || (kind !== 'enter' && !this.entered)) {
      diagnosticEvent('cinema.action', {
        operation,
        action: kind,
        phase: 'failed',
        reason: 'offline',
        elapsedMs: 0,
      });
      return { ok: false, reason: 'offline' };
    }
    const id = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      if (this.stopped || socket !== this.socket || !socket.connected) break;
      if (i)
        diagnosticEvent('cinema.action', {
          operation,
          action: kind,
          phase: 'started',
          attempt: i + 1,
          retry: true,
          elapsedMs: Math.round(performance.now() - start),
        });
      try {
        const res = (await socket
          .timeout(4000)
          .emitWithAck('cinema.action', { ...fields, kind, id })) as Reply;
        if (this.stopped || socket !== this.socket) break;
        if (res.frame) this.apply(res.frame);
        if (res.ok && kind === 'look') this.look = fields.look as Look;
        diagnosticEvent('cinema.action', {
          operation,
          action: kind,
          phase: res.ok ? 'completed' : 'failed',
          elapsedMs: Math.round(performance.now() - start),
        });
        return res;
      } catch {
        if (!this.stopped && socket === this.socket && socket.connected)
          diagnosticEvent('cinema.action', {
            operation,
            action: kind,
            phase: 'deadline',
            attempt: i + 1,
            elapsedMs: Math.round(performance.now() - start),
          });
      }
    }
    diagnosticEvent('cinema.action', {
      operation,
      action: kind,
      phase: this.stopped ? 'cancelled' : socket !== this.socket ? 'superseded' : 'failed',
      elapsedMs: Math.round(performance.now() - start),
    });
    return { ok: false, reason: this.stopped ? 'offline' : 'unavailable' };
  }
  close() {
    if (this.stopped) return;
    this.stopped = true;
    this.finishRecovery('cancelled');
    this.room.inCinema = false;
    clearInterval(this.watch);
    if (this.socket?.connected) {
      const operation = nextOperationId(),
        start = performance.now();
      diagnosticEvent('cinema.action', { operation, action: 'classic', phase: 'started' });
      this.socket
        .timeout(3000)
        .emit(
          'cinema.action',
          { kind: 'classic', id: crypto.randomUUID() },
          (error: unknown, reply?: Reply) => {
            diagnosticEvent('cinema.action', {
              operation,
              action: 'classic',
              phase: error ? 'deadline' : reply?.ok ? 'completed' : 'failed',
              elapsedMs: Math.round(performance.now() - start),
            });
          }
        );
    }
    this.detach();
    diagnosticEvent('cinema.view', { state: 'closed' });
  }
}
