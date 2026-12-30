import * as T from 'three';
import { clamp, colors, type Actor, type Item } from './contracts';
import { skin } from './characters';
import { group, type Art } from './graphics';

const up = new T.Vector3(0, 1, 0);
const vector = new T.Vector3();
const wrist = new T.Vector3();

/** A separate short lens keeps the character's sleeves and hands out of walls
 * without changing the lens or projection of the room behind them. */
export class Hands {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(63, 1, 0.01, 4);
  private sleeves: T.Mesh[] = [];
  private hands: T.Group[] = [];
  private items: T.Mesh[] = [];
  private palms: T.Mesh[] = [];
  private ticket: T.Mesh;
  private art: Art;
  private purchaseAt = -10000;
  constructor(a: Art) {
    this.art = a;
    this.scene.add(new T.HemisphereLight(0xfff0de, 0xffbbad, 1.77));
    const key = new T.DirectionalLight(0xfff3d9, 1.86);
    key.position.set(-2, 4, 1);
    this.scene.add(key);
    for (const s of [-1, 1]) {
      const arm = group(this.scene);
      arm.scale.x = s;
      this.hands.push(arm);
      this.palms.push(a.model(arm, 'RestHand', 0, 0, 0, 1, skin[0]));
      this.sleeves.push(a.cylinder(arm, 0, 0, 0, 0.068, 1, colors[0], 0.047));
      this.items.push(a.model(arm, s < 0 ? 'Popcorn' : 'Soda', 0, -0.086, 0, s < 0 ? 0.69 : 0.64));
    }
    this.ticket = a.model(this.hands[0], 'Ticket', 0, 0, 0, 0.77);
    this.ticket.visible = false;
  }
  presentTicket() {
    this.purchaseAt = performance.now();
  }
  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  update(
    now: number,
    actor: Actor,
    step: number,
    moving: number,
    selection: Item,
    phone: boolean,
    reduced: boolean
  ) {
    const age = performance.now() - this.purchaseAt;
    this.ticket.visible = age < 1560 && !phone;
    const seated = actor.view === 'seated';
    const progress = clamp((now - actor.useAt) / 630, 0, 1);
    const e = now - actor.emoteAt < 1750 ? actor.emote : -1;
    const shift = reduced ? 0 : moving * 0.018;
    const fabric = actor.look.outfit === 3 ? 0x355473 : colors[actor.look.color];
    const complexion = skin[actor.look.cast];
    for (let i = 0; i < 2; i++) {
      const arm = this.hands[i],
        palm = this.palms[i],
        s = i ? 1 : -1,
        item = i ? 'drink' : 'snack';
      const holding = !!actor[item] && !phone && !this.ticket.visible && e < 0;
      const ticket = !i && this.ticket.visible;
      const active = selection === item;
      arm.visible = !phone;
      this.items[i].visible = holding;
      const gesture = e >= 0 && (!i || e === 6);
      const model = ticket ? 'TicketHand' : holding ? 'CupHand' : gesture ? 'Hand' : 'RestHand';
      palm.geometry = this.art.modelGeometry(model, complexion);
      palm.rotation.set(gesture ? 0.063 : 0, 0, 0);
      const grip = holding && !i ? 1.33 : 1;
      palm.scale.set(grip, 1, grip);
      const x = Math.min(0.57, Math.max(0.21, this.camera.aspect * (holding ? 0.179 : 0.243)));
      const y = seated ? (holding ? -0.456 : -0.412) : holding ? -0.265 : -0.353;
      arm.position.set(s * (x + shift * Math.sin(step)), y + shift * s * Math.cos(step), -0.532);
      if (holding || gesture) arm.rotation.set(-0.05, s * 0.06, -s * 0.115);
      else arm.rotation.set(0.124, s * 0.238, s * 0.53);
      if (holding && !active) arm.position.y -= 0.036;
      if (holding && active) arm.rotation.z += 0.072 * s;
      if (progress < 1 && !reduced) {
        const peak = Math.sin(progress * Math.PI);
        if (actor.use === 'throw' && actor.useItem === item) {
          arm.position.z -= peak * 0.346;
          arm.position.y += peak * 0.188;
          arm.rotation.x += peak * 0.836;
        }
        if ((actor.use === 'eat' && !i) || (actor.use === 'sip' && i)) {
          arm.position.x *= 1 - peak * 0.82;
          arm.position.y += peak * 0.094;
          arm.position.z += peak * 0.105;
          arm.rotation.x += peak * 0.549;
        }
        if (actor.use === 'give' && actor.useItem === item) {
          arm.position.z -= peak * 0.165;
          arm.position.y += peak * 0.139;
        }
      }
      if (e === 3 && !i) arm.position.y = 0.107;
      if (e === 2 && !i) arm.position.y += 0.163 * Math.abs(Math.sin(now * 0.007));
      if (e === 6) {
        arm.position.x *= 0.333;
        arm.position.y = -0.044;
      }
      if (e === 7 && !i) {
        arm.position.z -= 0.211;
        arm.position.y = -0.042;
        arm.position.x *= 0.36;
      }
      if (ticket) {
        arm.position.set(-0.108, -0.127 - (reduced ? 0 : Math.pow((age - 780) / 780, 6) * 0.34), -0.524);
        arm.rotation.set(-0.23, 0.154, 0.118);
        wrist.set(0.229, -0.106, 0.108);
      } else if (holding) wrist.set(0.131 * grip, -0.064, 0.093 * grip);
      else if (gesture) wrist.set(0, -0.04, 0);
      else wrist.set(0.014, -0.023, 0.04);
      // The visible cuff meets the wrist on all three poses. The lower
      // endpoint stays outside the camera, including the raised-hand emote.
      const sleeve = this.sleeves[i];
      sleeve.material = this.art.color(fabric);
      vector.set(wrist.x + 0.109, -0.619, wrist.z + 0.22);
      sleeve.position.copy(wrist).lerp(vector, 0.5);
      vector.subVectors(wrist, vector);
      sleeve.scale.y = vector.length();
      sleeve.quaternion.setFromUnitVectors(up, vector.normalize());
    }
  }
  draw(renderer: T.WebGLRenderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
