import * as T from 'three';
import { clamp, colors, type Actor, type Look } from './contracts';
import { group, palette as p, type Art } from './graphics';

export const cast = ['Mira', 'Jules', 'Toni', 'Remy'] as const;
export const skin = ['#b9754a', '#f2ba8a', '#895137', '#efab79'] as const;
export const outfits = ['Tee', 'Usher', 'Hoodie', 'Denim'] as const;
export const accessories = ['None', 'Glasses', 'Cap', 'Headphones', 'Shades'] as const;
const half = Math.PI / 2,
  ink = 0x242229;
const up = new T.Vector3(0, 1, 0),
  delta = new T.Vector3();
const shoulder = new T.Vector3(),
  elbow = new T.Vector3(),
  wrist = new T.Vector3();
function bone(m: T.Mesh, from: T.Vector3, to: T.Vector3) {
  delta.subVectors(from, to);
  m.position.copy(to).lerp(from, 0.5);
  m.scale.y = delta.length();
  m.quaternion.setFromUnitVectors(up, delta.normalize());
}
function accessory(a: Art, head: T.Group, id: number) {
  if (id === 1 || id === 4) {
    for (const d of [-1, 1]) {
      const x = 0.056 * d;
      if (id === 4) a.ball(head, x, 0.007, 0.145, 0.111, 0.081, 0.017, 0x151d27);
      a.ring(head, x, 0.008, 0.15, 0.046, id === 4 ? 0.006 : 0.004, ink).scale.y *= 0.86;
      a.line(head, [0.101 * d, 0.021, 0.141], [0.143 * d, 0.015, -0.03], 0.005, ink);
    }
    a.box(head, 0, 0.014, 0.15, 0.026, 0.008, 0.008, ink);
  } else if (id === 2) {
    a.cylinder(head, 0, 0.158, -0.01, 0.176, 0.179, 0x1b2b45, 0.15, 18);
    a.ball(head, 0, 0.247, -0.01, 0.302, 0.115, 0.297, 0x1b2b45);
    a.ball(head, 0, 0.082, 0.141, 0.322, 0.03, 0.225, 0x243650);
    a.cylinder(head, 0, 0.302, -0.012, 0.025, 0.014, ink);
    a.box(head, 0, 0.158, 0.158, 0.068, 0.071, 0.01, p.cream, 0.004).rotation.z = 0.785;
    a.box(head, 0, 0.158, 0.164, 0.043, 0.043, 0.009, p.red, 0.003).rotation.z = 0.785;
  } else if (id === 3) {
    a.ring(head, 0, 0.035, -0.021, 0.18, 0.015, ink).scale.y *= 1.33;
    for (const s of [-1, 1]) {
      a.ball(head, 0.172 * s, -0.013, -0.012, 0.09, 0.146, 0.11, ink);
      a.ball(head, 0.193 * s, -0.013, -0.012, 0.072, 0.118, 0.089, p.red);
      a.ball(head, 0.21 * s, -0.013, -0.012, 0.053, 0.085, 0.061, 0x303342);
    }
  }
}

function costume(a: Art, g: T.Group, look: Look) {
  const color = colors[look.color],
    denim = look.outfit === 3;
  const fabric = denim ? 0x355473 : color;
  // Neck, shoulder yoke, tapered trunk and hips.
  a.cylinder(g, 0, 1.489, 0, 0.079, 0.157, skin[look.cast], 0.071);
  a.ball(g, 0, 1.378, 0, 0.468, 0.165, 0.245, fabric);
  a.cylinder(g, 0, 1.183, 0, 0.188, 0.453, fabric, 0.224, 14).scale.z *= 0.637;
  a.ball(g, 0, 0.949, 0, 0.389, 0.262, 0.248, 0x262933);
  a.cylinder(g, 0, 0.985, 0, 0.193, 0.055, 0x252329, 0.193).scale.z *= 0.663;
  if (look.outfit === 1) {
    a.box(g, 0, 1.336, 0.13, 0.142, 0.133, 0.019, 0xffeee0, 0.009).rotation.z = 0.785;
    for (const s of [-1, 1]) {
      a.ball(g, s * 0.035, 1.37, 0.157, 0.075, 0.061, 0.048, 0x311a21);
      a.box(g, s * 0.142, 1.406, 0.078, 0.115, 0.021, 0.063, p.brass, 0.009).rotation.z = -s * 0.18;
      for (let j = 0; j < 4; j++)
        a.ball(g, s * 0.069, 1.232 - j * 0.065, 0.123, 0.023, 0.024, 0.016, p.gold, 8);
    }
    a.ball(g, 0, 1.37, 0.177, 0.034, 0.035, 0.032, 0x471420);
    a.box(g, -0.118, 1.303, 0.128, 0.09, 0.031, 0.009, 0xf6e6c6);
  } else if (look.outfit === 2) {
    a.ball(g, 0, 1.391, -0.102, 0.381, 0.258, 0.25, color);
    a.cylinder(g, 0, 1.419, 0, 0.124, 0.091, color, 0.115);
    a.box(g, 0, 1.079, 0.115, 0.238, 0.106, 0.031, color, 0.014);
    for (const s of [-1, 1]) {
      a.line(g, [s * 0.049, 1.409, 0.119], [s * 0.054, 1.238, 0.155], 0.005, 0xffe6cc);
      a.box(g, s * 0.054, 1.227, 0.155, 0.01, 0.024, 0.011, ink);
    }
  } else if (denim) {
    a.box(g, 0, 1.186, 0.125, 0.129, 0.421, 0.028, color, 0.014);
    for (const s of [-1, 1]) {
      a.box(g, s * 0.121, 1.243, 0.104, 0.09, 0.116, 0.03, 0x476487, 0.013).rotation.y = s * 0.274;
      a.box(g, s * 0.123, 1.294, 0.119, 0.091, 0.022, 0.03, 0x314663, 0.01).rotation.y = s * 0.274;
      a.line(g, [s * 0.091, 1.435, 0.056], [s * 0.079, 1.294, 0.134], 0.024, 0x456482);
    }
  } else {
    a.cylinder(g, 0, 1.436, 0, 0.096, 0.043, color, 0.093);
    a.box(g, -0.099, 1.314, 0.129, 0.058, 0.058, 0.009, 0xedece7, 0.004).rotation.z = 0.785;
    a.box(g, -0.099, 1.314, 0.135, 0.028, 0.028, 0.008, 0x2d3e50, 0.003).rotation.z = 0.785;
  }
}
interface Limb {
  upper: T.Mesh;
  lower: T.Mesh;
  joint: T.Mesh;
  hand: T.Group;
  prop: T.Mesh;
  finger: T.Mesh;
  thigh: T.Group;
  leg: T.Group;
}
export class Character {
  readonly root: T.Group;
  private body: T.Group;
  private head: T.Group;
  private eyes: T.Group[] = [];
  private brows: T.Mesh[] = [];
  private mouth: T.Mesh;
  private tongue: T.Mesh;
  private limbs: Limb[] = [];
  private classic: T.Mesh;
  private shade: T.Mesh;
  private look: Look;
  private idle: number;
  constructor(a: Art, parent: T.Group, look: Look) {
    this.look = { ...look };
    this.idle = look.color * 1.12 + look.cast * 0.42;
    this.root = group(parent);
    this.shade = a.pool(this.root, 0, 0.023, 0, 1.161, 0.882, 0x100b1b, 0.8);
    this.body = group(this.root);
    costume(a, this.body, look);
    this.head = group(this.body, 0, 1.65, 0.018);
    a.model(this.head, cast[look.cast], 0, 0, 0);
    accessory(a, this.head, look.accessory);
    const color = look.outfit === 3 ? 0x355473 : colors[look.color];
    const forearm = look.outfit === 0 ? skin[look.cast] : color;
    for (const s of [-1, 1]) {
      const eye = group(this.head, s * 0.052, 0.003, 0.13);
      this.eyes.push(eye);
      eye.rotation.y = s * 0.264;
      a.ball(eye, 0, 0, 0, 0.04, 0.031, 0.016, 0xfff8eb);
      a.ball(eye, -0.001 * s, 0, 0.008, 0.022, 0.03, 0.008, 0x382624);
      a.ball(eye, -0.003, 0.006, 0.012, 0.006, 0.006, 0.003, 0xffffff, 7);
      this.brows.push(a.ball(this.head, s * 0.052, 0.031, 0.132, 0.055, 0.011, 0.011, 0x35262a));
      const thigh = group(this.body, s * 0.102, 0.912, 0);
      a.cylinder(thigh, 0, -0.213, 0, 0.08, 0.431, 0x2b2e3a, 0.098, 12);
      const leg = group(thigh, 0, -0.422, 0);
      a.ball(leg, 0, 0, 0, 0.161, 0.161, 0.161, 0x2b2e3a);
      a.cylinder(leg, 0, -0.188, 0, 0.064, 0.39, 0x2b2e3a, 0.078, 12);
      a.cylinder(leg, 0, -0.375, 0, 0.064, 0.08, 0x21232a);
      a.ball(leg, 0, -0.412, 0.048, 0.154, 0.134, 0.285, look.outfit === 1 ? ink : 0xe6e1d8);
      a.box(leg, 0, -0.459, 0.049, 0.153, 0.045, 0.276, 0x242127, 0.022);
      a.box(leg, 0, -0.378, 0.131, 0.119, 0.035, 0.06, color, 0.016);
      const hand = group(this.body);
      const model = a.model(hand, 'Hand', 0, 0, 0, 0.91, skin[look.cast]);
      model.scale.x *= s;
      const upper = a.cylinder(this.body, s * 0.225, 1.206, 0, 0.067, 0.312, color, 0.082, 12);
      const joint = a.ball(this.body, s * 0.238, 1, 0, 0.137, 0.14, 0.137, forearm);
      const lower = a.cylinder(this.body, s * 0.215, 0.948, 0, 0.047, 0.258, forearm, 0.061, 12);
      a.ball(this.body, s * 0.207, 1.357, 0, 0.164, 0.166, 0.163, color);
      const prop = a.model(hand, s < 0 ? 'Popcorn' : 'Soda', s * 0.015, 0.028, 0.072, 0.783);
      const finger = a.ball(hand, 0, 0.093, 0.058, 0.026, 0.092, 0.03, skin[look.cast]);
      this.limbs.push({ upper, lower, joint, hand, prop, finger, leg, thigh });
    }
    this.mouth = a.ball(this.head, 0, -0.077, 0.129, 0.052, 0.01, 0.008, 0x672c2c);
    this.tongue = a.ball(this.head, 0, -0.088, 0.142, 0.046, 0.046, 0.026, 0xd66a77);
    this.classic = a.ring(this.head, 0, 0.329, 0, 0.113, 0.005, a.color(0xbde9ef, true));
    this.classic.rotation.x = half;
    this.animate(0);
  }
  matches(look: Look) {
    return (
      this.look.cast === look.cast &&
      this.look.color === look.color &&
      this.look.accessory === look.accessory &&
      this.look.outfit === look.outfit
    );
  }
  animate(now: number, actor?: Actor, motion = 0, speaking = false, step = 0) {
    const t = now / 1000 + this.idle;
    const ghost = actor?.view === 'classic';
    const seated = ghost || actor?.view === 'seated' || actor?.view === 'focus';
    const fall = actor?.view === 'fallen' ? clamp((now - actor.fallAt) / 730, 0, 1) : 0;
    const impact = actor?.impactAt ? 1 - clamp((now - actor.impactAt) / 395, 0, 1) : 0;
    const action = actor ? clamp((now - actor.emoteAt) / 1830, 0, 1) : 1;
    const e = actor && action < 1 && actor.view !== 'fallen' ? actor.emote : -1;
    const intensity = Math.min(1, action * 9, (1 - action) * 6);
    const used = actor ? clamp((now - actor.useAt) / 671, 0, 1) : 1;
    const reach = Math.sin(used * Math.PI);
    const eyes = e === 1 || t % 3.61 < 0.095 ? 0.089 : e === 0 ? 1.32 : 1;
    for (let i = 0; i < 2; i++) {
      this.eyes[i].scale.set(1, eyes, 1);
      this.brows[i].rotation.z = (i === 0 ? 1 : -1) * (e === 0 ? -0.324 : e === 5 ? 0.482 : 0.103);
      this.brows[i].position.y = e === 0 ? 0.049 : 0.031;
    }
    this.classic.visible = !!ghost;
    this.tongue.visible = e === 5;
    this.mouth.scale.y =
      e === 0 ? 0.044 : speaking ? 0.018 + 0.012 * Math.sin(t * 21) : e === 5 ? 0.033 : 0.008;
    this.shade.visible = !seated;
    const bounce = (ghost ? 0 : 0.005 * Math.sin(t * 3)) + motion * 0.032 * Math.abs(Math.sin(step));
    this.body.position.set(0, (seated ? -0.352 : 0) + bounce, seated ? 0.078 : 0);
    this.body.rotation.set(0, 0, 0);
    if (fall) {
      this.body.rotation.x = -half * fall;
      this.body.rotation.z = Math.sin(fall * Math.PI) * 0.426;
      this.body.position.set(0, 0.264 * fall + Math.sin(fall * Math.PI) * 0.356, 0.798 * fall);
    }
    this.head.rotation.set(
      (actor?.pitch ?? 0) * -0.52 - 0.54 * impact,
      0,
      ghost ? 0 : Math.sin(t * 1.997) * 0.023
    );
    if (e === 0) this.head.rotation.x -= 0.377 * intensity;
    if (e === 1) {
      this.head.rotation.x = 0.533 * intensity;
      this.head.rotation.z = 0.286 * intensity;
    }
    if (e === 4) this.head.rotation.y = Math.sin(action * 26) * intensity * 0.844;
    if (e === 6) this.head.rotation.x = 0.237 * intensity;
    for (let i = 0; i < 2; i++) {
      const limb = this.limbs[i],
        s = i ? 1 : -1;
      const swing = Math.sin(step) * s * motion;
      limb.thigh.rotation.x = seated ? -1.534 : swing * 0.571;
      limb.leg.rotation.x = seated ? 1.501 : Math.max(0, Math.cos(step) * s) * motion * 0.674;
      const item = i ? 'drink' : 'snack',
        holding = !!actor?.[item] && !ghost;
      limb.prop.visible = holding && e < 0 && !fall;
      limb.finger.visible = e === 7 && i === 0;
      const hand = limb.hand;
      hand.position.set(
        s * (holding ? 0.271 : 0.264),
        holding ? 1.119 : seated ? 1.116 : 0.768,
        holding ? 0.393 : seated ? 0.296 : 0.057 + swing * 0.261
      );
      hand.rotation.set(holding ? -0.069 : seated ? half : 3.027, 0, -s * 0.13);
      if (e === 3 && i === 0) {
        hand.position.set(-0.367, 1.914, 0.091);
        hand.rotation.x = 0;
      }
      if (e === 7 && i === 0) {
        hand.position.set(-0.162, 1.388, 0.622);
        hand.rotation.x = half;
      }
      if (e === 6) {
        hand.position.set(s * 0.061, 1.568, 0.194);
        hand.rotation.x = 0.296;
      }
      if (e === 2 && !i) hand.position.set(-0.307, 1.038 + 0.412 * Math.abs(Math.sin(action * 13)), 0.253);
      if (fall) hand.position.set(s * 0.678, 1.344, 0.166);
      if (e < 0 && reach > 0 && actor) {
        if ((actor.use === 'eat' && !i) || (actor.use === 'sip' && i)) {
          hand.position.y += reach * 0.392;
          hand.position.x *= 1 - reach * 0.736;
          hand.rotation.x = 0.683 * reach;
        } else if (actor.useItem === item && (actor.use === 'throw' || actor.use === 'give')) {
          hand.position.z += reach * 0.256;
          hand.position.y += reach * 0.386;
        }
      }
      shoulder.set(s * 0.207, 1.355, 0);
      wrist.copy(hand.position);
      elbow.copy(shoulder).lerp(wrist, 0.49);
      const bend = Math.sqrt(Math.max(0, 0.31 ** 2 - shoulder.distanceToSquared(wrist) / 4));
      elbow.x += s * bend * 0.31;
      elbow.z -= bend * 0.48;
      elbow.y -= bend * 0.72;
      limb.joint.position.copy(elbow);
      bone(limb.upper, shoulder, elbow);
      bone(limb.lower, elbow, wrist);
    }
  }
  remove() {
    this.root.removeFromParent();
  }
}
