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

let cached: Promise<Skill[]> | undefined;
export function loadSkills(dir = path.join(process.cwd(), 'skills')): Promise<Skill[]> {
  const read = async () => {
    const names = (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    const all = await Promise.all(names.map(async (n) => {
      // One broken file must not take Genie down.
      try { return parseSkill(await readFile(path.join(dir, n, 'SKILL.md'), 'utf8')); } catch (e) { console.error(`Skill ${n} was skipped:`, e instanceof Error ? e.message : e); return null; }
    }));
    return all.filter((s): s is Skill => !!s);
  };
  if (process.env.NODE_ENV !== 'production') return read(); // edits show up at once while developing
  return (cached ??= read().catch((e) => { cached = undefined; throw e; }));
}

export const skillsPrompt = (skills: Skill[]) => skills.map((s) => `<skill name="${s.name}">\n${s.description}\n\n${s.body}\n</skill>`).join('\n');
