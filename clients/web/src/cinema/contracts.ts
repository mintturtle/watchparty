import type { RoomConnection } from '../data/realtime';
import type { MeshVoice } from '../data/voice';
import type { LivePartyControls, MediaSourceControls } from '../screens/PartyScreen';
import type { Party, StreamStatus } from '../types';

export type Point = { x: number; z: number };
export type Pose = Point & { yaw: number; pitch: number };
export type Look = { cast: number; color: number; outfit: number; accessory: number };
export type Item = 'snack' | 'drink';
export type View = 'walk' | 'classic' | 'seated' | 'fallen' | 'focus';
export type Actor = Pose & {
  id: string;
  view: View;
  seat: number;
  look: Look;
  coins: number;
  ticket: boolean;
  admitted: boolean;
  snack: number;
  drink: number;
  snackTub: boolean;
  sodaCup: boolean;
  useItem: Item | '';
  emote: number;
  emoteAt: number;
  fallAt: number;
  protectedUntil: number;
  impactAt: number;
  useAt: number;
  use: 'eat' | 'sip' | 'throw' | 'give' | '';
};
export type Flight = Point & {
  id: number;
  owner: string;
  item: Item;
  start: number;
  y: number;
  vx: number;
  vy: number;
  vz: number;
  end: number;
};
export type Show = {
  sessionId: string;
  revision: number;
  phase: 'waiting' | 'countdown' | 'playing' | 'ended';
  startsAt: number;
  offsetMs: number;
  durationMs: number;
  followOwner: boolean;
};
export type Frame = {
  sequence: number;
  serverTimeMs: number;
  show: Show;
  actors: Actor[];
  flights: Flight[];
};
export type Plan = {
  seats: Point[];
  blocks: (Point & { w: number; d: number })[];
  spawn: Pose;
  bounds: { left: number; right: number; front: number; back: number };
  booth: Point;
  snacks: Point;
  mirror: Point;
  scanner: Point;
  allowance: number;
  ticket: number;
  snack: number;
  drink: number;
  refill: number;
};
export type Action =
  | 'enter'
  | 'classic'
  | 'ticket'
  | 'scan'
  | 'snack'
  | 'drink'
  | 'eat'
  | 'sip'
  | 'give'
  | 'throw'
  | 'look'
  | 'emote'
  | 'sit'
  | 'stand'
  | 'rise'
  | 'focus'
  | 'unfocus';
export type Reply = { ok: boolean; reason?: string; frame?: Frame; plan?: Plan };
export type Correction = { sessionId: string; positionMs: number; serverTimeMs: number };
export type CinemaLink = { room(): RoomConnection | null; voice(): MeshVoice | null };
export type CinemaProps = {
  party: Party;
  live: LivePartyControls;
  source: MediaSourceControls;
  link: CinemaLink;
  status: StreamStatus;
  start(url: string): void;
  end(): Promise<void>;
  close(): void;
  notify(message: string): void;
};
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const floorAt = (z: number) => Math.min(1.35, Math.max(0, (z + 15) * 0.09));
export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export const clockText = (ms: number) => {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
};
export const colors = [
  '#bf3b39',
  '#22827d',
  '#d7923e',
  '#77548a',
  '#cf7587',
  '#38639c',
  '#648355',
  '#694938',
];
export const defaultLook: Look = { cast: 0, color: 0, outfit: 0, accessory: 0 };
export const emotes = [
  'Shocked',
  'Doze off',
  'Fist slam',
  'Raise hand',
  'No',
  'Taunt',
  'Embarrassed',
  'Point',
] as const;
