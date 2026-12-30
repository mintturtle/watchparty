import * as T from 'three';
import type { Art } from './graphics';
import type { Boards } from './prints';

export const screen = { x: 0, y: 5.09, z: -22.22, w: 15.28, h: (15.28 * 9) / 16 };

/**
 * The real player remains mounted. A depth-tested transparent opening reveals
 * the same surface behind the WebGL canvas. This works for cross-origin video,
 * the integrated decoder and styled subtitles without copying a single frame.
 * Local CSS pixels -> world -> clip -> viewport, with homogeneous perspective.
 */
export class ProjectionSurface {
  private screen: T.Mesh;
  private aperture: T.Mesh;
  private pxToWorld = new T.Matrix4()
    .makeScale(screen.w / 1280, -screen.h / 720, 1)
    .setPosition(screen.x - screen.w / 2, screen.y + screen.h / 2, screen.z);
  private matrix = new T.Matrix4();
  private view = new T.Matrix4();
  private root: HTMLElement;
  private current?: HTMLElement | null;
  private last = '';
  constructor(a: Art, root: HTMLElement, room: T.Group, boards: Boards) {
    this.root = root;
    const { x, y, z, w, h } = screen;
    this.screen = a.plane(room, x, y, z, w, h, boards.screen);
    const mask = a.material(
      new T.ShaderMaterial({
        vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'void main(){ gl_FragColor=vec4(0.0); }',
        depthWrite: true,
        depthTest: true,
        blending: T.NoBlending,
      })
    );
    this.aperture = a.plane(room, x, y, z, w, h, mask);
    this.aperture.renderOrder = 1;
    this.aperture.visible = false;
  }
  update(camera: T.PerspectiveCamera, width: number, height: number, playing: boolean, focus: boolean) {
    if (!this.current?.isConnected) {
      this.current = this.root.querySelector<HTMLElement>('.media-player');
      this.last = '';
    }
    const show = !!this.current && playing;
    this.aperture.visible = show;
    this.screen.visible = !show;
    if (!this.current || focus || !show) return;
    const sx = width * 0.5,
      sy = height * 0.5;
    this.view.set(sx, 0, 0, sx, 0, -sy, 0, sy, 0, 0, 0.001, 0, 0, 0, 0, 1);
    this.matrix
      .copy(this.view)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
      .multiply(this.pxToWorld);
    const transform = 'matrix3d(' + this.matrix.elements.join(',') + ')';
    if (transform === this.last) return;
    this.last = transform;
    this.current.style.setProperty('--cinema-projection', transform);
  }
  dispose() {
    this.current?.style.removeProperty('--cinema-projection');
  }
}
