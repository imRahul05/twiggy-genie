// Genie's skills: short markdown guides in /skills/<name>/SKILL.md that the model reads before every reply.
// To teach Genie something new, add or edit a file there. No code changes. Skills shape judgment only; safety rules stay in code.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

const skillSchema = z.object({ name: z.string().regex(/^[a-z0-9-]+$/), description: z.string().min(1).max(300), body: z.string().min(1).max(6000) });
export type Skill = z.infer<typeof skillSchema>;

export function parseSkill(text: string): Skill {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error('a skill starts with a --- block that has a name and a description');
  const head = Object.fromEntries(m[1].split(/\r?\n/).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  return skillSchema.parse({ name: head.name, description: head.description, body: m[2].trim() });
}

// The ignore comments stop the build from bundling the whole project; next.config.ts lists the skill files instead.
let cached: Promise<Skill[]> | undefined;
export function loadSkills(dir = path.join(process.cwd(), 'skills')): Promise<Skill[]> {
  const read = async () => {
    const names = (await readdir(/* turbopackIgnore: true */ dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    const all = await Promise.all(names.map(async (n) => {
      // One broken file must not take Genie down.
      try { return parseSkill(await readFile(/* turbopackIgnore: true */ path.join(dir, n, 'SKILL.md'), 'utf8')); } catch (e) { console.error(`Skill ${n} was skipped:`, e instanceof Error ? e.message : e); return null; }
    }));
    return all.filter((s): s is Skill => !!s);
  };
  if (process.env.NODE_ENV !== 'production') return read(); // edits show up at once while developing
  return (cached ??= read().catch((e) => { cached = undefined; throw e; }));
}

/** This skill is a list of facts, "- Dish: what it is like". It goes next to each dish in the menu instead of into the prompt as text. */
const DISH_SKILL = 'know-the-dishes';
export const dishFacts = (skills: Skill[]) => new Map([...(skills.find((s) => s.name === DISH_SKILL)?.body ?? '').matchAll(/^- ([^:\n]+): (.+)$/gm)].map((m) => [m[1].trim(), m[2].trim()]));

const dishList = (skills: Skill[], line: string) => new Set((new RegExp(`^${line}: (.+)$`, 'm').exec(skills.find((s) => s.name === DISH_SKILL)?.body ?? '')?.[1] ?? '').split(',').map((x) => x.trim()).filter(Boolean));
/** Rich, fried or filling dishes, from the "Heavy:" line of the same skill. Code keeps them away from anyone who asked for something light. */
export const heavyDishes = (skills: Skill[]) => dishList(skills, 'Heavy');
/** Soft, mild and plain dishes, from the "Gentle:" line. Someone unwell is offered nothing else. */
export const gentleDishes = (skills: Skill[]) => dishList(skills, 'Gentle');

export const skillsPrompt = (skills: Skill[]) => skills.filter((s) => s.name !== DISH_SKILL).map((s) => `<skill name="${s.name}">\n${s.description}\n\n${s.body}\n</skill>`).join('\n');
