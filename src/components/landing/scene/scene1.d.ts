import type { Mesh, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import type { RenderPass } from 'three/addons/postprocessing/RenderPass.js';

export type Vec3 = [number, number, number];
export type Shot = { pos: Vec3; to: Vec3; fov: number };
export const SHOTS: Record<'desktop' | 'phone' | 'desktopNear' | 'phoneNear', Shot>;
export interface Room {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  orb: Mesh<SphereGeometry, ShaderMaterial>;
  comp: EffectComposer;
  rp: RenderPass;
  size(w: number, h: number, dpr: number): void;
  draw(t?: number): void;
}
export function make(canvas: HTMLCanvasElement, base?: string, onBytes?: (n: number) => void): Promise<Room>;
