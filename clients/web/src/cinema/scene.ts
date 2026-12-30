import * as T from 'three';
import type { Participant } from '../types';
import { t } from '../i18n';
import {
  clamp,
  distance,
  floorAt,
  wrap,
  type Actor,
  type Frame,
  type Item,
  type Look,
  type Plan,
  type Pose,
} from './contracts';
import { Art, artText, attach, group, palette as p } from './graphics';
import { Character } from './characters';
import { exterior, lobby, lobbyFloor } from './foyer';
import { theater, Doors } from './theater';
import { Boards, type ScreenMessage } from './prints';
import { ProjectionSurface, screen } from './projectionSurface';
import { Effects } from './effects';
import { Hands } from './hands';
import type { CinemaAudio } from './audio';
import type { Interaction } from './movement';

export function makeRenderer(canvas: HTMLCanvasElement) {
  // Supersample on fast machines. A multisampled default framebuffer cannot
  // be turned off later, even when the browser must fall back to software.
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x182548, 1);
  renderer.outputColorSpace = T.SRGBColorSpace;
  return renderer;
}

interface Draw {
  now: number;
  dt: number;
  pose: Pose;
  resting: boolean;
  actor: Actor;
  frame: Frame;
  peers: Participant[];
  message: ScreenMessage;
  near: Interaction | null;
  preview?: Look;
  selection: Item;
  ordering: boolean;
  phone: boolean;
  reduced: boolean;
  walked: number;
  audio: CinemaAudio;
}
interface Visitor {
  character: Character;
  last: string;
  label: T.Sprite;
  step: number;
  motion: number;
}

export class CinemaScene {
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(67, 1, 0.04, 86);
  private road = group(this.scene);
  private lobby = group(this.scene);
  private hall = group(this.scene);
  private players = group(this.scene);
  private sky = new T.HemisphereLight(0xe5edff, 0xa07969, 1.35);
  private key = new T.DirectionalLight(0xffe3c7, 1.56);
  private fill = new T.DirectionalLight(0xabc8ff, 0.59);
  private bounce = new T.PointLight(0xffddaa, 19, 8, 1.7);
  private lobbyLight = new T.PointLight(0xffdfbe, 25, 11, 1.6);
  private mirrorLight = new T.PointLight(0xffebd5, 11, 7, 1.4);
  private movieLight = new T.PointLight(0xbadfff, 11, 26, 1.1);
  private visitors = new Map<string, Visitor>();
  private boards: Boards;
  private projection: ProjectionSurface;
  private hands: Hands;
  private effects: Effects;
  private clerk: Character;
  private vendor: Character;
  private reflection: Character;
  private entrance: Doors;
  private barrier: Doors;
  private art: Art;
  private plan: Plan;
  private renderer: T.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private pointed: T.Mesh;
  private lastSize = '';
  private step = 0;
  private motion = 0;
  private entered = false;
  private lastQuality = 1.16;
  private slowFrames = 0;
  private severeFrames = 0;
  private fastFrames = 0;
  private fence: WebGLSync | null = null;
  private submitted = 0;
  private distancePending = 0;
  private lastView = '';
  private light = 1;
  private frustum = new T.Frustum();
  private cameraMatrix = new T.Matrix4();
  private entranceWindow = new T.Box3(new T.Vector3(-2.51, 1.25, 10.05), new T.Vector3(2.51, 5.25, 10.82));

  constructor(renderer: T.WebGLRenderer, art: Art, root: HTMLElement, plan: Plan) {
    this.art = art;
    this.plan = plan;
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.boards = new Boards(art);
    this.projection = new ProjectionSurface(art, root, this.hall, this.boards);
    this.hands = new Hands(art);
    this.effects = new Effects(art, this.players);
    this.key.position.set(-5.3, 9.3, 6.6);
    this.fill.position.set(6.7, 4.1, -5.7);
    this.bounce.position.set(-2.127, 4.51, 13.43);
    this.lobbyLight.position.set(-2.928, 4.978, 5.24);
    this.mirrorLight.position.set(5.31, 4.06, 5.468);
    this.movieLight.position.set(0, 5, -20.56);
    this.scene.add(
      this.sky,
      this.key,
      this.fill,
      this.bounce,
      this.lobbyLight,
      this.mirrorLight,
      this.movieLight
    );
    this.scene.fog = new T.Fog(0x747889, 24, 62);
    exterior(art, this.road, this.boards, plan.ticket);
    lobby(art, this.lobby, this.boards, plan);
    theater(art, this.hall, plan);
    art.batch(this.road);
    art.batch(this.lobby);
    art.batch(this.hall);
    this.entrance = new Doors(art, this.scene, 10.4, true);
    this.barrier = new Doors(art, this.scene, 0, false);
    this.clerk = new Character(art, this.road, { cast: 0, color: 0, outfit: 1, accessory: 2 });
    this.clerk.root.position.set(-3.55, lobbyFloor + 0.136, 11.878);
    this.clerk.root.scale.setScalar(1.025);
    this.vendor = new Character(art, this.lobby, { cast: 3, color: 2, outfit: 3, accessory: 1 });
    this.vendor.root.position.set(-6.051, lobbyFloor + 0.126, 5.219);
    this.vendor.root.rotation.y = Math.PI / 2;
    this.vendor.root.scale.setScalar(1.04);
    this.reflection = new Character(art, this.lobby, { cast: 0, color: 0, outfit: 0, accessory: 0 });
    this.pointed = art.ring(this.scene, 0, 0, 0, 0.159, 0.018, art.color(p.gold, true));
    this.pointed.visible = false;
  }
  presentTicket() {
    this.hands.presentTicket();
  }
  get doorOpen() {
    return this.barrier.open > 0.2;
  }
  private resize(width: number, height: number, dt: number) {
    // Measure real frame time locally. Don't fingerprint the GPU or put
    // renderer strings into diagnostics. Keep UI text at native CSS resolution.
    if (dt > 0.091) this.severeFrames++;
    else this.severeFrames = Math.max(0, this.severeFrames - 1);
    if (this.severeFrames >= 3 && this.lastQuality > 0.44) {
      this.lastQuality = Math.max(0.44, this.lastQuality * 0.68);
      this.severeFrames = 0;
    }
    if (dt > 0.045 && dt < 0.15) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 56 && this.lastQuality > 0.71) {
      this.lastQuality *= 0.84;
      this.slowFrames = 0;
    }
    const pixelRatio = Math.min(
      devicePixelRatio * this.lastQuality,
      1.75,
      Math.sqrt(2350000 / (width * height)) * Math.min(1, this.lastQuality)
    );
    const key = [width, height, pixelRatio].join();
    if (key === this.lastSize) return;
    this.lastSize = key;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.hands.resize(width, height);
  }
  private visitor(actor: Actor, name: string, speaking: boolean) {
    const existing = this.visitors.get(actor.id);
    if (existing && existing.character.matches(actor.look)) return existing;
    existing?.character.remove();
    const character = new Character(this.art, this.players, actor.look);
    character.root.position.set(actor.x, floorAt(actor.z), actor.z);
    const label =
      existing?.label ??
      attach(
        this.players,
        new T.Sprite(
          this.art.material(
            new T.SpriteMaterial({
              map: this.art.texture(512, 96, () => {}),
              transparent: true,
              depthWrite: false,
            })
          )
        )
      );
    label.scale.set(1.972, 0.37, 1);
    const visitor = { character, label, last: '', step: 0, motion: 0 };
    this.visitors.set(actor.id, visitor);
    this.title(visitor, actor, name, speaking);
    return visitor;
  }
  private title(v: Visitor, actor: Actor, name: string, speaking: boolean) {
    const text =
      actor.view === 'classic'
        ? name + '  ·  ' + t('Classic')
        : actor.view === 'focus'
          ? name + '  ·  ' + t('Focus')
          : name;
    const key = text + speaking;
    if (v.last === key) return;
    v.last = key;
    const map = v.label.material.map!;
    const c = (map.image as HTMLCanvasElement).getContext('2d')!;
    c.clearRect(0, 0, 512, 96);
    c.font = 'bold 48px Arial, sans-serif';
    const width = Math.min(506, Math.max(108, c.measureText(text).width + 67));
    c.beginPath();
    c.roundRect(256 - width * 0.5, 4, width, 87, 11);
    c.fillStyle = speaking ? '#90efc6' : '#101113d9';
    c.fill();
    artText(c, text, 256, 51, 48, speaking ? '#143d41' : '#fffef3', width - 40, 'Arial, sans-serif');
    map.needsUpdate = true;
  }
  private animatePeople(input: Draw, thirdPerson: boolean) {
    const { now, frame, peers, dt, actor, pose, preview } = input;
    const atBooth = distance(pose, this.plan.booth) < 4.8;
    this.clerk.root.rotation.y = clamp(Math.atan2(pose.x + 3.55, pose.z - 11.878), -0.79, 0.79);
    this.clerk.animate(now, undefined, 0, atBooth && Math.sin(now / 930) > 0.57);
    this.vendor.root.rotation.y = Math.PI / 2 + clamp(Math.atan2(5.219 - pose.z, pose.x + 6.05), -0.68, 0.68);
    this.vendor.animate(
      now,
      undefined,
      0,
      distance(pose, this.plan.snacks) < 3.5 && Math.cos(now / 829) > 0.6
    );
    const look = preview ?? actor.look;
    if (!this.reflection.matches(look)) {
      this.reflection.remove();
      this.reflection = new Character(this.art, this.lobby, look);
    }
    const mirror = this.reflection.root;
    mirror.visible = !!preview || (pose.x > 1.3 && Math.abs(pose.z - 5.2) < 2.57);
    mirror.position.set(7.375, lobbyFloor + 0.209, 5.2 + clamp((pose.z - 5.2) * 0.5, -0.74, 0.74));
    mirror.rotation.y = -Math.PI * 0.5 + (preview ? 0 : clamp(pose.z - 5.2, -1, 1) * 0.5);
    mirror.scale.setScalar(1.114);
    this.reflection.animate(now);
    for (const [id, v] of this.visitors) {
      if (frame.actors.some(o => o.id === id)) continue;
      v.character.remove();
      v.label.removeFromParent();
      this.visitors.delete(id);
    }
    for (const player of frame.actors) {
      const self = actor.id === player.id;
      const peer = peers.find(v => v.id === player.id);
      const name = peer?.name ?? t('Guest');
      const v = this.visitor(player, name, !!peer?.isSpeaking);
      const root = v.character.root;
      root.visible = self
        ? thirdPerson
        : distance(player, pose) > 0.5 && (pose.z < 0.4 || player.z > -0.4 || this.doorOpen);
      v.label.visible = false;
      if (!root.visible) continue;
      const walk = player.view === 'walk';
      const d = Math.hypot(player.x - root.position.x, player.z - root.position.z);
      const alpha = d > 2.5 || !walk ? 1 : 1 - Math.exp(-dt * 15);
      root.position.x += (player.x - root.position.x) * alpha;
      root.position.z += (player.z - root.position.z) * alpha;
      root.position.y = floorAt(root.position.z);
      root.rotation.y += wrap(Math.PI + player.yaw - root.rotation.y) * (walk ? alpha : 1);
      const moving = walk && d > 0.022;
      v.step += Math.min(0.5, d * alpha) * 2.46;
      v.motion = T.MathUtils.damp(v.motion, moving ? 1 : 0, 10, dt);
      v.character.animate(now, player, v.motion, !!peer?.isSpeaking, v.step);
      if (self || preview) continue;
      const near = distance(pose, player);
      // A plate over the next row must never sit on top of the picture.
      const watching = actor.view === 'seated' && frame.show.phase === 'playing';
      v.label.visible =
        near < 8 &&
        player.view !== 'fallen' &&
        (!watching || player.z >= pose.z - 0.3) &&
        (actor.view !== 'seated' || !!peer?.isSpeaking || near < 2.6);
      if (v.label.visible) {
        this.title(v, player, name, !!peer?.isSpeaking);
        v.label.position.copy(root.position);
        v.label.position.y += walk ? 2.157 : 1.796;
        const w = Math.min(1.726, near * 0.342);
        v.label.scale.set(w, w * 0.1875, 1);
      }
    }
  }
  resetFrame() {
    // A previous context's sync objects are invalid after restoration.
    this.fence = null;
    this.submitted = 0;
    this.distancePending = 0;
  }
  draw(input: Draw, prioritizeMovie = false) {
    const { actor } = input;
    if (actor.view === 'focus') return;
    const canvas = this.canvas,
      width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    // Keep at most one frame outstanding. In particular, a software renderer
    // must not queue seconds of drawing ahead of input and movie decoding.
    // No sync wait ever blocks the UI thread.
    this.distancePending += input.walked;
    const stamp = performance.now(),
      elapsed = this.submitted ? (stamp - this.submitted) / 1000 : 0;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.fence) {
      const state = gl.clientWaitSync(this.fence, 0, 0);
      if (state === gl.TIMEOUT_EXPIRED && elapsed < 1) return;
      gl.deleteSync(this.fence);
      this.fence = null;
      // Initial compilation or an OS stall can lower the resolution. Restore
      // it gradually after the GPU catches up, even for an idle seated viewer.
      if (elapsed < 0.036 && !prioritizeMovie) this.fastFrames++;
      else this.fastFrames = Math.max(0, this.fastFrames - 2);
      if (this.fastFrames > 18 && this.lastQuality < 1.16) {
        this.lastQuality = Math.min(1.16, this.lastQuality * 1.17);
        this.slowFrames = this.severeFrames = this.fastFrames = 0;
      }
      this.fastFrames = Math.min(19, this.fastFrames);
    }
    const slow = this.lastQuality < 0.66;
    const throttle = prioritizeMovie && this.submitted > 0 && !this.distancePending;
    // On constrained machines stop drawing the same stationary scene over
    // and over while the decoder is preparing a film. A changed camera,
    // hand, companion, countdown, transaction or panel wakes it immediately.
    let unchanged = false;
    if (slow && !this.distancePending && !input.frame.flights.length) {
      const { pose, frame, preview } = input;
      const view = [
        width,
        height,
        pose.x,
        pose.z,
        pose.yaw,
        pose.pitch,
        input.selection,
        input.phone,
        input.ordering,
        input.resting,
        input.message,
        frame.show.phase,
        preview?.outfit,
        preview?.accessory,
        preview?.color,
        preview?.cast,
        ...frame.actors.flatMap(a => [
          a.x,
          a.z,
          a.yaw,
          a.pitch,
          a.view,
          a.ticket,
          a.admitted,
          a.snack,
          a.drink,
          a.useAt,
          a.emoteAt,
          a.fallAt,
        ]),
      ].join();
      unchanged =
        this.lastView === view &&
        frame.actors.every(a => input.now - Math.max(a.useAt, a.emoteAt, a.fallAt) > 1850);
      this.lastView = view;
    } else this.lastView = '';
    if (
      (throttle && elapsed < (slow ? 0.45 : 0.06)) ||
      (unchanged && elapsed < (input.resting ? 0.85 : 0.34))
    )
      return;
    const dt = Math.min(0.25, elapsed);
    const i = { ...input, dt, walked: this.distancePending };
    this.distancePending = 0;
    const { now, pose, frame, message, near, walked, preview, phone, reduced, audio } = i;
    this.resize(width, height, i.resting || (slow && throttle) || unchanged ? 0 : dt);
    this.submitted = stamp;
    const fallAge = now - actor.fallAt;
    const thirdPerson = actor.view === 'fallen' && fallAge < 885 && !reduced;
    const seated = actor.view === 'seated';
    const playing = frame.show.phase === 'playing';
    this.boards.update(frame.show, now, message);
    const front = Math.abs(pose.z - 10.4) < 3.8 && Math.abs(pose.x) < 3;
    const theaterDoor = actor.admitted && Math.abs(pose.z) < 3.4 && Math.abs(pose.x) < 3.15;
    if (theaterDoor !== this.entered) {
      audio.cue('door', 0.65);
      this.entered = theaterDoor;
    }
    this.entrance.update(
      front || frame.actors.some(a => Math.abs(a.z - 10.4) < 2.3 && Math.abs(a.x) < 2.45),
      dt
    );
    this.barrier.update(
      theaterDoor || frame.actors.some(a => a.admitted && Math.abs(a.z) < 2.3 && Math.abs(a.x) < 2.25),
      dt
    );
    this.road.visible = pose.z > -0.4 || this.doorOpen;
    this.lobby.visible = pose.z > -0.4 || this.doorOpen;
    this.hall.visible = pose.z < 0.45 || this.barrier.open > 0.023;
    const dim = playing || (frame.show.phase === 'countdown' && frame.show.startsAt - now < 9800);
    const inside = clamp(-pose.z / 3.2, 0, 1);
    this.light = T.MathUtils.damp(this.light, 1 - inside * (dim ? 0.695 : 0.143), 1.99, dt);
    this.sky.intensity = 1.664 * this.light;
    this.key.intensity = 1.449 * this.light;
    this.fill.intensity = 0.618 * this.light;
    this.bounce.intensity = pose.z < 0 ? 0 : 16.29;
    this.movieLight.intensity = inside * (dim ? 11 : 21);
    this.step += walked * 2.675;
    this.motion = T.MathUtils.damp(this.motion, walked > 0.001 ? 1 : 0, 11, dt);
    const bob = reduced ? 0 : this.motion * 0.034;
    const y = floorAt(pose.z);
    const cam = this.camera;
    // Widen just enough to see the entire picture from a front seat in a
    // narrow desktop window, without changing the lens as the viewer turns.
    const depth = pose.z - screen.z;
    const fov = seated
      ? clamp((2 * Math.atan((screen.w * 0.572) / (depth * cam.aspect)) * 180) / Math.PI, 67, 116)
      : 67;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (preview) {
      cam.position.set(4.72, lobbyFloor + 1.32, 4.12);
      cam.lookAt(7.375, lobbyFloor + 1.32, 4.12);
    } else if (i.ordering) {
      const offset = document.documentElement.dir === 'rtl' ? 1 : -1;
      cam.position.set(-2.082, lobbyFloor + 1.609, 5.2 + offset * 1.14);
      cam.lookAt(-6.07, lobbyFloor + 1.718, 5.2 + offset * 1.14);
    } else if (thirdPerson) {
      const s = actor.x < 0 ? 1 : -1;
      cam.position.set(actor.x + s * 2.502, y + 2.663, actor.z - 1.54);
      cam.lookAt(actor.x, y + 0.854, actor.z - 0.066);
    } else {
      const eye = seated ? 1.584 : actor.view === 'fallen' ? 0.381 : 1.656;
      const flinch = actor.impactAt && !reduced ? clamp(1 - (now - actor.impactAt) / 241, 0, 1) : 0;
      cam.position.set(pose.x, y + eye + bob * Math.sin(this.step * 2), pose.z);
      cam.rotation.set(
        pose.pitch + flinch * 0.095,
        pose.yaw,
        bob * 0.317 * Math.sin(this.step) + flinch * 0.046,
        'YXZ'
      );
    }
    this.pointed.visible = near?.kind === 'sit' && !preview;
    if (near?.kind === 'sit') {
      const s = this.plan.seats[near.seat];
      this.pointed.position.set(s.x, floorAt(s.z) + 1.622, s.z);
      this.pointed.quaternion.copy(cam.quaternion);
      this.pointed.scale.setScalar(0.112 + 0.015 * Math.sin(now * 0.004));
    }
    this.animatePeople(i, thirdPerson);
    if (preview) mirrorOffset(this.reflection.root);
    this.effects.update(frame.flights, now, pose, audio, reduced);
    cam.updateMatrixWorld();
    // Inside the foyer the street is only visible through the front glass.
    // Don't submit the entire neighborhood to the GPU when looking away.
    if (this.road.visible && cam.position.z < 9.91) {
      this.frustum.setFromProjectionMatrix(
        this.cameraMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      );
      this.road.visible = this.frustum.intersectsBox(this.entranceWindow);
    }
    this.projection.update(cam, width, height, playing && message === 'none', false);
    this.renderer.render(this.scene, this.camera);
    if (!preview && !i.ordering && !i.resting && actor.view !== 'fallen') {
      this.hands.update(now, actor, this.step, this.motion, i.selection, phone, reduced);
      this.hands.draw(this.renderer);
    }
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
  dispose() {
    if (this.fence) {
      (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.fence);
      this.fence = null;
    }
    this.projection.dispose();
    this.art.dispose(this.scene);
    this.renderer.dispose();
  }
}
function mirrorOffset(m: T.Group) {
  m.position.z = 5.2;
  m.rotation.y = -Math.PI / 2 - 0.312;
}
