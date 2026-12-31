import { t } from '../i18n';
import { diagnosticEvent, nextOperationId } from '../data/sessionLog';
import { CinemaAudio } from './audio';
import {
  clockText,
  type Action,
  type Actor,
  type CinemaProps,
  type Frame,
  type Item,
  type Look,
  type Plan,
} from './contracts';
import { Art } from './graphics';
import { handoffTarget, interaction, loadPhysics, Movement, type Interaction } from './movement';
import { Projection } from './playback';
import type { ScreenMessage } from './prints';
import { CinemaScene, makeRenderer } from './scene';
import { CinemaTransport } from './transport';

export type Panel =
  | 'none'
  | 'menu'
  | 'snacks'
  | 'mirror'
  | 'phone'
  | 'reactions'
  | 'choose'
  | 'confirmEnd'
  | 'confirmChange';
type Status = '' | 'blocked' | 'catching' | 'outside';
export interface Hud {
  actor: Actor;
  plan: Plan;
  show: Frame['show'];
  count: string;
  near: Interaction | null;
  panel: Panel;
  preview?: Look;
  selection: Item;
  status: Status;
  message: ScreenMessage;
  busy: boolean;
  offline: boolean;
  locked: boolean;
  target?: string;
  note: string;
  reduced: boolean;
  unread: boolean;
  canRise: boolean;
  protected: boolean;
  inside: boolean;
  restoring: boolean;
  startedMoving: boolean;
  reaction: number;
  place: 'outside' | 'lobby' | 'hall';
}
const setting = 'watchparty.cinema.look.v1';
export function savedLook(): Look | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(setting) ?? 'null');
    const valid = (n: unknown, max: number) => Number.isInteger(n) && Number(n) >= 0 && Number(n) < max;
    if (raw && valid(raw.color, 8) && valid(raw.outfit, 4) && valid(raw.accessory, 5) && valid(raw.cast, 4)) {
      const { color, outfit, accessory, cast } = raw;
      return { color, outfit, accessory, cast };
    }
  } catch {
    /* A blocked local store should never stop admission. */
  }
}
const reasons: Record<string, string> = {
  closer: 'Move a little closer',
  ticket: 'Buy a ticket at the box office first',
  funds: 'You need more coins',
  full: 'Already full',
  empty: 'Your hands are empty',
  occupied: 'That seat is taken',
  offline: 'Reconnecting…',
  fallen: 'Stand up first',
  cooldown: 'Give it a moment',
  unavailable: 'Try again in a moment',
  busy: 'Finish the current sync before entering 3D.',
};

export class CinemaRuntime {
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private props: () => CinemaProps;
  private notify: (state: Hud) => void;
  private disposeSignal = new AbortController();
  private operation = nextOperationId();
  private started = performance.now();
  private closed = false;
  private art = new Art();
  private audio = new CinemaAudio();
  private scene?: CinemaScene;
  private renderer?: ReturnType<typeof makeRenderer>;
  private transport?: CinemaTransport;
  private movement?: Movement;
  private frame?: Frame;
  private actor?: Actor;
  private plan?: Plan;
  private self = '';
  private projection = new Projection(status => {
    this.status = status;
  });
  private status: Status = '';
  private message: ScreenMessage = 'none';
  private panel: Panel = 'none';
  private preview?: Look;
  private selection: Item = 'snack';
  private held = new Set<string>();
  private note = '';
  private until = 0;
  private near: Interaction | null = null;
  private lastDraw = 0;
  private lastUI = '';
  private nextUI = 0;
  private raf = 0;
  private timer?: ReturnType<typeof setInterval>;
  private deadline?: ReturnType<typeof setTimeout>;
  private busy = false;
  private offline = false;
  private read = 0;
  private unread = false;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private reaction = -1;
  private looking = false;
  private resumeLook = false;
  private escapeHeld = false;
  private pendingLook = false;
  private firstMove = false;
  private focusWas = false;
  private focusRequested = false;
  private ownedFullscreen = false;
  private restoring = false;
  private graphicsTimer?: ReturnType<typeof setTimeout>;
  private graphicsStart = 0;
  private graphicsOperation = 0;
  private lastActivity = 0;
  private player?: HTMLElement | null;
  private originalChatOpen = true;
  constructor(
    host: HTMLElement,
    canvas: HTMLCanvasElement,
    props: () => CinemaProps,
    notify: (state: Hud) => void
  ) {
    this.host = host;
    this.canvas = canvas;
    this.props = props;
    this.notify = notify;
  }
  async start() {
    const signal = this.disposeSignal.signal;
    diagnosticEvent('cinema.view', { operation: this.operation, phase: 'started' });
    this.deadline = setTimeout(() => this.fail('deadline'), 30000);
    try {
      this.self = this.props().party.participants.find(p => p.isSelf)?.id ?? '';
      const room = this.props().link.room();
      if (!room || !this.self) return this.fail('offline');
      this.renderer = makeRenderer(this.canvas);
      this.canvas.addEventListener(
        'webglcontextlost',
        event => {
          event.preventDefault();
          if (this.restoring || this.closed) return;
          this.held.clear();
          this.release();
          this.restoring = true;
          this.graphicsStart = performance.now();
          this.graphicsOperation = nextOperationId();
          diagnosticEvent('cinema.view', {
            operation: this.graphicsOperation,
            phase: 'started',
            reason: 'context_lost',
          });
          this.graphicsTimer = setTimeout(() => {
            diagnosticEvent('cinema.view', {
              operation: this.graphicsOperation,
              phase: 'deadline',
              reason: 'context_lost',
              elapsedMs: Math.round(performance.now() - this.graphicsStart),
            });
            this.fail('unavailable');
          }, 12000);
          this.publish();
        },
        { signal }
      );
      this.canvas.addEventListener(
        'webglcontextrestored',
        () => {
          if (this.closed || !this.restoring) return;
          clearTimeout(this.graphicsTimer);
          this.restoring = false;
          this.lastDraw = 0;
          this.scene?.resetFrame();
          diagnosticEvent('cinema.view', {
            operation: this.graphicsOperation,
            phase: 'recovered',
            reason: 'context_lost',
            elapsedMs: Math.round(performance.now() - this.graphicsStart),
          });
          this.notice(t('Graphics restored'));
        },
        { signal }
      );
      await Promise.all([loadPhysics(), this.art.load(signal)]);
      if (this.closed) return;
      this.transport = new CinemaTransport(
        room,
        {
          ready: this.ready,
          frame: this.onFrame,
          correction: value => this.projection.correct(value),
          disconnected: () => {
            this.offline = true;
            this.held.clear();
            this.release();
            diagnosticEvent('cinema.view', {
              operation: this.operation,
              state: 'offline',
              elapsedMs: this.elapsed(),
            });
            this.publish();
          },
          failed: this.fail,
        },
        savedLook()
      );
      this.transport.start();
    } catch {
      this.fail('unavailable');
    }
  }
  private elapsed() {
    return Math.round(performance.now() - this.started);
  }
  private fail = (reason: string) => {
    if (this.closed) return;
    diagnosticEvent('cinema.view', {
      operation: this.operation,
      phase: reason === 'deadline' ? 'deadline' : 'failed',
      elapsedMs: this.elapsed(),
    });
    const p = this.props();
    this.close();
    p.close();
    p.notify(reason === 'busy' ? t(reasons.busy) : t('Couldn’t open 3D. You’re still in the party.'));
  };
  private ready = (plan: Plan) => {
    if (this.closed || !this.renderer) return;
    if (!this.actor || !this.frame) return this.fail('unavailable');
    try {
      this.offline = false;
      clearTimeout(this.deadline);
      if (this.scene && this.movement) {
        this.movement.snap(this.actor);
        this.notice(t('Back online'));
        diagnosticEvent('cinema.view', {
          operation: this.operation,
          phase: 'recovered',
          elapsedMs: this.elapsed(),
        });
        this.publish();
        return;
      }
      this.plan = plan;
      this.movement = new Movement(plan);
      this.movement.snap(this.actor);
      this.scene = new CinemaScene(this.renderer, this.art, this.host, plan);
      this.originalChatOpen = !!this.host.querySelector(
        '[aria-controls="party-chat-body"][aria-expanded="true"]'
      );
      this.host.classList.add('cinema-on');
      this.read = this.props().live.chat?.history?.messages.at(-1)?.sequence ?? 0;
      this.bind();
      this.reveal();
      this.canvas.focus({ preventScroll: true });
      this.tick();
      this.timer = setInterval(this.tick, 200);
      this.raf = requestAnimationFrame(this.draw);
      diagnosticEvent('cinema.view', {
        operation: this.operation,
        phase: 'completed',
        elapsedMs: this.elapsed(),
      });
      this.publish();
    } catch {
      this.fail('unavailable');
    }
  };
  private onFrame = (frame: Frame) => {
    const actor = frame.actors.find(a => a.id === this.self);
    if (!actor || actor.view === 'classic') return;
    if (frame.show.phase === 'playing' && this.frame?.show.phase === 'countdown') {
      this.reveal();
      this.audio.cue('show');
    }
    const before = this.actor;
    if (actor.view !== before?.view || (actor.seat !== before.seat && actor.view === 'seated')) {
      this.held.clear();
      this.reveal();
      if (actor.view === 'focus' || before?.view === 'focus' || actor.view === 'fallen') this.open('none');
      if (actor.view === 'focus' || actor.view === 'fallen') this.release();
      if (actor.view === 'fallen') this.notice(t('Knocked down!'), 950);
      if (before?.view !== 'focus' && actor.view !== 'focus') this.movement?.snap(actor);
    } else if (actor.view === 'walk') this.movement?.reconcile(actor);
    if (before && actor.snack > before.snack) this.selection = 'snack';
    if (before && actor.drink > before.drink) this.selection = 'drink';
    if (!actor[this.selection]) this.selection = actor.drink ? 'drink' : 'snack';
    this.actor = actor;
    this.frame = frame;
    this.mode();
    if (this.movement && this.plan)
      this.near = interaction(this.plan, this.movement.pose, actor, frame.actors);
    if (before?.view !== actor.view) this.tick();
    this.publish();
  };
  private mode() {
    if (!this.scene || this.closed) return;
    const focus = this.actor?.view === 'focus';
    if (!this.player?.isConnected) this.player = this.host.querySelector<HTMLElement>('.media-player');
    if (this.player) this.player.inert = !focus;
    this.host.classList.toggle('cinema-focus', focus);
    if (this.focusWas !== focus) {
      this.focusWas = focus;
      this.held.clear();
      this.release();
      if (!focus) {
        this.leaveFullscreen();
        this.canvas.focus({ preventScroll: true });
      } else this.player?.focus({ preventScroll: true });
      this.audio.update(
        this.props().link.voice(),
        this.movement!.pose,
        this.frame!.actors,
        focus,
        this.scene.doorOpen
      );
    }
  }
  private tick = () => {
    if (!this.frame || !this.actor || !this.movement || !this.scene || this.closed) return;
    const p = this.props(),
      player = p.live.groupSync?.bridge.current ?? null;
    const now = this.transport!.now();
    const inside = this.movement.pose.z < 0;
    this.host.classList.toggle(
      'cinema-idle',
      this.frame.show.phase === 'playing' &&
        (this.actor.view === 'seated' || this.actor.view === 'focus') &&
        this.panel === 'none' &&
        !this.offline &&
        !this.restoring &&
        performance.now() - this.lastActivity > 3800
    );
    this.mode();
    try {
      this.projection.update(player, this.frame.show, now, inside);
      this.message =
        p.source.local && !p.source.url
          ? 'file'
          : p.status === 'error'
            ? 'error'
            : this.status === 'outside'
              ? 'short'
              : !player || player.sessionId !== this.frame.show.sessionId
                ? 'buffer'
                : 'none';
    } catch {
      this.message = 'error';
      diagnosticEvent('cinema.sync', { phase: 'failed', reason: 'operation_failure' });
    }
    const last = p.live.chat?.history?.messages.at(-1);
    if (last && last.sequence > this.read) {
      if (this.panel !== 'phone' && last.identityId !== p.live.chat?.identityId) {
        this.unread = true;
        this.audio.cue('phone');
      }
      this.read = last.sequence;
    }
    this.publish();
  };
  private draw = (stamp: number) => {
    if (
      this.closed ||
      !this.actor ||
      !this.movement ||
      !this.frame ||
      !this.plan ||
      !this.scene ||
      !this.transport
    )
      return;
    try {
      const m = this.movement,
        pose = m.pose,
        a = this.actor;
      const resting =
        this.host.classList.contains('cinema-idle') &&
        !this.frame.flights.length &&
        !this.held.size &&
        this.frame.actors.every(v => this.transport!.now() - Math.max(v.useAt, v.emoteAt, v.fallAt) > 2000);
      // Video is composited separately and continues at its own native frame rate.
      if (resting && stamp - this.lastDraw < 91) {
        this.raf = requestAnimationFrame(this.draw);
        return;
      }
      const dt = this.lastDraw ? Math.min(0.25, Math.max(0, (stamp - this.lastDraw) / 1000)) : 0;
      this.lastDraw = stamp;
      const down = (code: string) => Number(this.held.has(code));
      const canMove =
        this.panel === 'none' &&
        !this.offline &&
        !this.restoring &&
        (a.view === 'walk' || a.view === 'seated');
      const sprint = !!(down('ShiftLeft') || down('ShiftRight'));
      if (canMove) {
        m.turn(
          (down('ArrowRight') - down('ArrowLeft')) * 2.08 * dt,
          (down('ArrowUp') - down('ArrowDown')) * 1.52 * dt
        );
      }
      const walked =
        canMove && a.view === 'walk'
          ? m.walk(down('KeyD') - down('KeyA'), down('KeyW') - down('KeyS'), sprint, dt, a.admitted)
          : 0;
      if (walked > 0.001) {
        this.firstMove = true;
        this.audio.step(sprint);
      }
      if (canMove) this.transport.move(pose);
      this.near = interaction(this.plan, pose, a, this.frame.actors);
      const p = this.props(),
        now = this.transport.now();
      this.audio.update(p.link.voice(), pose, this.frame.actors, a.view === 'focus', this.scene.doorOpen);
      if (!this.restoring)
        this.scene.draw(
          {
            now,
            dt,
            pose,
            resting,
            actor: a,
            frame: this.frame,
            peers: p.party.participants,
            message: this.message,
            near: this.near,
            preview: this.panel === 'mirror' ? this.preview : undefined,
            selection: this.selection,
            ordering: this.panel === 'snacks',
            phone: this.panel === 'phone',
            reduced: this.reduced,
            walked,
            audio: this.audio,
          },
          this.projection.buffering || (this.message === 'buffer' && this.frame.show.phase !== 'waiting')
        );
      if (stamp >= this.nextUI) {
        this.nextUI = stamp + 78;
        this.publish();
      }
      this.raf = requestAnimationFrame(this.draw);
    } catch {
      this.fail('unavailable');
    }
  };
  private publish() {
    if (
      !this.plan ||
      !this.actor ||
      !this.frame ||
      !this.movement ||
      !this.scene ||
      !this.transport ||
      this.closed
    )
      return;
    const actor = this.actor,
      show = this.frame.show,
      now = this.transport.now(),
      pose = this.movement.pose;
    const target = handoffTarget(pose, this.self, this.frame.actors);
    const ui: Hud = {
      actor,
      plan: this.plan,
      show,
      count: show.phase === 'countdown' && show.startsAt > now ? clockText(show.startsAt - now) : '',
      near: this.near,
      panel: this.panel,
      preview: this.preview,
      selection: this.selection,
      status: this.status,
      message: this.message,
      busy: this.busy,
      offline: this.offline,
      locked: this.locked() || this.pendingLook,
      target: target?.id,
      note: performance.now() < this.until ? this.note : '',
      reduced: this.reduced,
      unread: this.unread,
      canRise: now - actor.fallAt > 914,
      protected: actor.protectedUntil > now,
      inside: pose.z < 0,
      restoring: this.restoring,
      startedMoving: this.firstMove,
      reaction: this.reaction,
      place: pose.z < 0 ? 'hall' : pose.z > 10.4 ? 'outside' : 'lobby',
    };
    const key = JSON.stringify({ ...ui, actor: { ...actor, x: 0, z: 0, pitch: 0, yaw: 0 }, plan: undefined });
    if (key === this.lastUI) return;
    this.lastUI = key;
    this.notify(ui);
  }
  private reveal = () => {
    this.lastActivity = performance.now();
    if (this.host.classList.contains('cinema-idle')) this.host.classList.remove('cinema-idle');
  };
  private notice(message: string, ms = 2300) {
    this.reveal();
    this.note = message;
    this.until = performance.now() + ms;
    this.publish();
  }
  private locked = () => document.pointerLockElement === this.canvas;
  private setPendingLook(active: boolean) {
    this.pendingLook = active;
    this.canvas.classList.toggle('cv-pending-look', active);
  }
  private capture() {
    const denied = () => {
      if (!this.closed && !this.pendingLook && this.looking) this.notice(t('Drag to look around'));
    };
    try {
      const locked = this.canvas.requestPointerLock?.();
      if (locked) void locked.catch(denied);
    } catch {
      denied();
    }
  }
  private restoreLook = () => {
    if (this.closed || !this.resumeLook || this.panel !== 'none') return;
    this.resumeLook = false;
    if (
      this.offline ||
      this.restoring ||
      !this.canvas.isConnected ||
      !document.hasFocus() ||
      document.pointerLockElement ||
      document.querySelector('dialog[open],.md-dialog[aria-modal="true"]') ||
      (this.actor?.view !== 'walk' && this.actor?.view !== 'seated')
    ) return;
    this.canvas.focus({ preventScroll: true });
    // Firefox can require fresh activation after a long menu visit. Escape
    // doesn't grant it. Use ordinary mouse deltas until the next gameplay input.
    this.setPendingLook(true);
    this.capture();
  };
  private release() {
    this.setPendingLook(false);
    this.looking = false;
    if (this.locked()) document.exitPointerLock();
  }
  open = (panel: Panel) => {
    if (this.closed) return;
    this.reveal();
    this.held.clear();
    if (panel !== 'none') {
      this.resumeLook ||= this.locked() || this.pendingLook;
      this.release();
    } else if (this.resumeLook && !this.escapeHeld) {
      // Wait until React has removed the last dialog and restored DOM focus.
      requestAnimationFrame(this.restoreLook);
    }
    if (this.panel === 'reactions' || panel === 'reactions') this.reaction = -1;
    this.panel = panel;
    this.preview = panel === 'mirror' && this.actor ? { ...this.actor.look } : undefined;
    this.host.classList.toggle('cinema-phone', panel === 'phone');
    if (panel === 'phone') {
      this.unread = false;
      this.host
        .querySelector<HTMLButtonElement>('[aria-controls="party-chat-body"][aria-expanded="false"]')
        ?.click();
      requestAnimationFrame(() => {
        if (this.panel !== 'phone' || this.closed) return;
        const feed = this.host.querySelector<HTMLElement>('.chat-feed');
        if (feed) feed.scrollTop = feed.scrollHeight;
        this.host.querySelector<HTMLTextAreaElement>('#party-chat-draft')?.focus({ preventScroll: true });
      });
    } else if (panel === 'none') this.canvas.focus({ preventScroll: true });
    this.publish();
  };
  setPreview = (look: Look) => {
    this.preview = look;
    this.publish();
  };
  toggleMotion = () => {
    this.reduced = !this.reduced;
    this.publish();
  };
  select = (item: Item) => {
    this.selection = item;
    this.publish();
  };
  hoverReaction = (emote: number) => {
    this.reaction = emote;
    this.publish();
  };
  react = (emote: number) => {
    this.open('none');
    void this.action('emote', { emote });
  };
  unlock = () => {
    this.audio.resume();
    this.projection.unlock();
  };
  voice = () => {
    const live = this.props().live;
    if (live.voice.status === 'off' || live.voice.status === 'error')
      this.notice(t('Classic and Focus hear the whole call.'), 4100);
    if (live.voice.status !== 'connecting') void live.onToggleVoice();
  };
  action = async (kind: Action, fields: Record<string, unknown> = {}) => {
    if (!this.transport || !this.movement || !this.actor || this.busy || this.closed) return;
    this.audio.resume();
    this.busy = true;
    const pose = this.movement.pose;
    this.transport.move(pose, true);
    this.publish();
    const result = await this.transport.send(kind, fields);
    if (this.closed) return;
    this.busy = false;
    if (!result.ok) {
      this.notice(t(reasons[result.reason ?? ''] ?? 'Try again in a moment'));
      return;
    }
    if (kind === 'ticket' || kind === 'scan') {
      this.audio.cue(kind === 'ticket' ? 'purchase' : 'scan');
      this.scene?.presentTicket();
      this.notice(t(kind === 'ticket' ? 'Ticket in hand! Head inside.' : 'Enjoy the show'));
    } else if (kind === 'snack' || kind === 'drink') {
      this.audio.cue('purchase');
      this.selection = kind;
    } else if (kind === 'look') {
      // Only remember the accepted look. The preview may have been changed
      // or closed while waiting for the server to acknowledge Save.
      try {
        localStorage.setItem(setting, JSON.stringify(fields.look));
      } catch {
        this.notice(t('Saved for this visit'));
      }
      if (this.panel === 'mirror' && this.preview === fields.look) this.open('none');
    } else if (kind === 'eat' || kind === 'sip') this.audio.cue(kind === 'eat' ? 'crunch' : 'sip');
    else if (kind === 'throw' || kind === 'give') this.audio.cue('toss');
    else if (kind === 'sit') this.notice(t('You’re seated'), 1340);
    this.publish();
  };
  interact = () => {
    const near = this.near;
    if (!near || !this.actor) return;
    if (near.kind === 'needTicket') {
      this.notice(t(reasons.ticket));
      return;
    }
    if (near.kind === 'occupied') {
      this.notice(t(reasons.occupied));
      return;
    }
    if (near.kind === 'snacks' || near.kind === 'mirror') {
      this.open(near.kind);
      return;
    }
    if (near.kind === 'sit') void this.action('sit', { seat: near.seat });
    else void this.action(near.kind);
  };
  private leaveFullscreen() {
    this.focusRequested = false;
    if (this.ownedFullscreen && document.fullscreenElement === this.host) {
      void document.exitFullscreen().catch(() => {
        /* The browser may already have exited. */
      });
    }
    this.ownedFullscreen = false;
  }
  focus = () => {
    if (this.busy || this.offline) return;
    if (this.actor?.view === 'focus') {
      void this.action('unfocus');
      return;
    }
    if (this.actor?.view !== 'seated' || this.frame?.show.phase !== 'playing') return;
    this.release();
    this.reveal();
    this.focusRequested = true;
    // The browser requires a user gesture here. The server independently
    // verifies protection. Embedded browsers can keep the viewport fallback.
    if (!document.fullscreenElement && this.host.requestFullscreen) {
      try {
        void this.host
          .requestFullscreen()
          .then(() => {
            this.ownedFullscreen = true;
            if (this.closed || !this.focusRequested) this.leaveFullscreen();
          })
          .catch(() => {
            /* Viewport Focus remains available. */
          });
      } catch {
        /* No Fullscreen API permission in this frame. */
      }
    }
    void this.action('focus').then(() => {
      if (this.actor?.view !== 'focus') this.leaveFullscreen();
    });
  };
  consume = () => void this.action(this.selection === 'snack' ? 'eat' : 'sip');
  toss = () => {
    const pose = this.movement?.pose;
    if (!pose || !this.actor?.[this.selection]) return;
    void this.action('throw', { yaw: pose.yaw, pitch: pose.pitch, item: this.selection });
  };
  give = () => {
    if (!this.frame || !this.movement) return;
    const target = handoffTarget(this.movement.pose, this.self, this.frame.actors);
    if (!target) {
      this.notice(t('Face a friend nearby'));
      return;
    }
    void this.action('give', { target: target.id, item: this.selection });
  };
  private keyDown = (ev: KeyboardEvent) => {
    // Escape also releases pointer lock in the browser. Defer recapture until
    // the whole gesture ends, including native dialog cancellation.
    if (ev.code === 'Escape' && this.panel !== 'none') this.escapeHeld = true;
    if (this.closed || !this.actor || document.querySelector('dialog[open],.md-dialog[aria-modal="true"]'))
      return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    this.reveal();
    const code = ev.code;
    const escape = code === 'Escape';
    const target = ev.target as HTMLElement | null;
    if (!escape && (target?.isContentEditable || target?.matches('input,textarea,select'))) return;
    if (escape) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.repeat) return;
      if (this.panel !== 'none') this.open('none');
      else if (this.actor.view === 'focus') this.focus();
      else if (this.locked() || this.pendingLook) this.release();
      else this.open('menu');
      return;
    }
    if (this.actor.view === 'focus') {
      if (!ev.repeat && code === 'KeyF') this.focus();
      if (!ev.repeat && code === 'KeyV') this.voice();
      return;
    }
    if (this.panel === 'reactions' && /^Digit[1-8]$/.test(code)) {
      ev.preventDefault();
      this.react(Number(code.slice(-1)) - 1);
      return;
    }
    if (this.panel !== 'none') {
      if (
        !ev.repeat &&
        ((code === 'KeyR' && this.panel === 'reactions') ||
          (code === 'KeyC' && this.panel === 'menu') ||
          (code === 'KeyT' && this.panel === 'phone'))
      )
        this.open('none');
      return;
    }
    this.audio.resume();
    if (
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'ShiftLeft',
        'ShiftRight',
        'ArrowLeft',
        'ArrowRight',
        'ArrowDown',
        'ArrowUp',
      ].includes(code)
    ) {
      ev.preventDefault();
      if (this.pendingLook && !ev.repeat) this.capture();
      this.held.add(code);
      return;
    }
    if (ev.repeat) return;
    const actions: Record<string, () => void> = {
      KeyE: this.interact,
      KeyT: () => this.open('phone'),
      KeyR: () => this.open('reactions'),
      KeyF: this.focus,
      KeyC: () => this.open('menu'),
      KeyV: this.voice,
      KeyQ: this.consume,
      KeyX: this.toss,
      KeyG: this.give,
      Digit1: () => this.select('snack'),
      Digit2: () => this.select('drink'),
    };
    if (actions[code]) {
      ev.preventDefault();
      actions[code]();
    }
  };
  private bind() {
    const signal = this.disposeSignal.signal;
    window.addEventListener('keydown', this.keyDown, { signal, capture: true });
    document.addEventListener(
      'fullscreenchange',
      () => {
        if (!this.ownedFullscreen || document.fullscreenElement === this.host) return;
        this.ownedFullscreen = false;
        this.focusRequested = false;
        if (this.actor?.view === 'focus' && !this.busy) void this.action('unfocus');
      },
      { signal }
    );
    this.host.addEventListener('pointermove', this.reveal, { signal, passive: true });
    window.addEventListener(
      'keyup',
      ev => {
        this.held.delete(ev.code);
        if (ev.code === 'Escape' && this.escapeHeld) {
          this.escapeHeld = false;
          if (this.resumeLook && this.panel === 'none') requestAnimationFrame(this.restoreLook);
        }
        if (this.panel === 'reactions' && ev.code === 'KeyR' && this.reaction >= 0) this.react(this.reaction);
      },
      { signal, capture: true }
    );
    window.addEventListener(
      'blur',
      () => {
        this.escapeHeld = false;
        this.setPendingLook(false);
        this.held.clear();
        this.looking = false;
      },
      { signal }
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        this.held.clear();
        this.lastDraw = 0;
        this.tick();
      },
      { signal }
    );
    document.addEventListener(
      'pointerlockchange',
      () => {
        if (!this.pendingLook || !this.locked()) this.held.clear();
        this.setPendingLook(false);
        this.looking = false;
        // A pending capture can finish after the next panel has opened.
        if (this.locked() && this.panel !== 'none') {
          this.resumeLook = true;
          this.release();
        }
        this.publish();
      },
      { signal }
    );
    this.canvas.addEventListener(
      'mousedown',
      ev => {
        if (this.panel !== 'none' || this.actor?.view === 'focus') return;
        this.audio.resume();
        this.canvas.focus({ preventScroll: true });
        if (this.locked() || this.pendingLook) {
          if (this.pendingLook) this.capture();
          if (ev.button === 0) this.toss();
          if (ev.button === 2) this.consume();
        } else if (ev.button === 0) {
          this.looking = true;
          this.capture();
        }
      },
      { signal }
    );
    window.addEventListener(
      'mouseup',
      () => {
        this.looking = false;
      },
      { signal }
    );
    this.canvas.addEventListener('contextmenu', ev => ev.preventDefault(), { signal });
    document.addEventListener(
      'mousemove',
      ev => {
        if ((!this.locked() && !this.pendingLook && !this.looking) || this.panel !== 'none' || this.actor?.view === 'focus')
          return;
        this.movement?.turn(ev.movementX * 0.00235, -ev.movementY * 0.00235);
      },
      { signal }
    );
    this.canvas.addEventListener(
      'wheel',
      ev => {
        if (this.panel === 'none' && this.actor?.snack && this.actor?.drink) {
          ev.preventDefault();
          this.select(this.selection === 'snack' ? 'drink' : 'snack');
        }
      },
      { signal, passive: false }
    );
  }
  close = () => {
    if (this.closed) return;
    this.closed = true;
    this.disposeSignal.abort();
    clearTimeout(this.graphicsTimer);
    clearTimeout(this.deadline);
    clearInterval(this.timer);
    cancelAnimationFrame(this.raf);
    // Restore the existing page before releasing optional browser resources.
    // Context loss, revoked permissions or a detached decoder must never
    // prevent the remaining parts of the room from recovering.
    if (this.player) this.player.inert = false;
    this.host.classList.remove('cinema-on', 'cinema-focus', 'cinema-phone', 'cinema-idle');
    const cleanup = [
      () => this.release(),
      () => this.leaveFullscreen(),
      () => this.transport?.close(),
      () => this.projection.dispose(),
      () => this.audio.dispose(),
      () => this.movement?.dispose(),
      () => (this.scene ? this.scene.dispose() : this.renderer?.dispose()),
      () => {
        if (!this.scene) this.art.dispose();
      },
    ];
    for (const release of cleanup) {
      try {
        release();
      } catch {
        diagnosticEvent('cinema.view', {
          operation: this.operation,
          phase: 'failed',
          reason: 'operation_failure',
          elapsedMs: this.elapsed(),
        });
      }
    }
    if (!this.originalChatOpen)
      this.host
        .querySelector<HTMLButtonElement>('[aria-controls="party-chat-body"][aria-expanded="true"]')
        ?.click();
    this.host.querySelector<HTMLButtonElement>('.cinema-entry')?.focus({ preventScroll: true });
    diagnosticEvent('cinema.view', { operation: this.operation, phase: 'closed', elapsedMs: this.elapsed() });
  };
}
