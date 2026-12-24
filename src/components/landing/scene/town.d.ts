import type { PerspectiveCamera, Scene, Vector3 } from 'three';
import type { Room } from './scene1.js';

export interface Town {
  scene: Scene;
  cam: PerspectiveCamera;
  pins: Record<string, Vector3>;
  update(u: number, t: number, view: { phone: boolean; aspect: number; w: number; h: number; dx?: number; dy?: number; voice?: number }): void;
}
export function makeTown(v: Room, base?: string, onBytes?: (n: number) => void): Promise<Town>;
