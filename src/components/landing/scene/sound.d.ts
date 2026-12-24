export const LINES: Record<string, [who: string, caption: string]>;
export const CUES: [from: number, to: number, lines: string[]][];
export interface Sound {
  dur(k: string): number;
  readonly line: string | null | undefined;
  speak(k: string): void;
  hush(): void;
  volume(v: number): void;
  follow(u: number | null): void;
  genie(): number;
}
export interface Plan {
  E: { t: number; k: string; cue: number }[];
  at(t: number): number;
  find(u: number): number;
  end: number;
  stop(u: number): number;
}
export function makeSound(ctx: AudioContext, base: string): Promise<Sound>;
export function plan(s: Sound): Plan;
