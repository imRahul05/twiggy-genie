// Guardrails that live in code, not in a prompt.
export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';
export type VegType = 'veg' | 'egg' | 'nonveg';
export const DIETS: Diet[] = ['veg', 'jain', 'eggetarian', 'nonveg'];
export const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'] as const;

const ALLERGEN_ALIASES: Record<string, string> = {
  peanut: 'peanut', peanuts: 'peanut', groundnut: 'peanut', groundnuts: 'peanut', moongphali: 'peanut',
  'tree nut': 'tree_nut', 'tree nuts': 'tree_nut', tree_nut: 'tree_nut', tree_nuts: 'tree_nut', nut: 'tree_nut', nuts: 'tree_nut', cashew: 'tree_nut', cashews: 'tree_nut', almond: 'tree_nut', almonds: 'tree_nut', pistachio: 'tree_nut', walnut: 'tree_nut', kaju: 'tree_nut', badam: 'tree_nut',
  dairy: 'dairy', milk: 'dairy', lactose: 'dairy', cheese: 'dairy', paneer: 'dairy', ghee: 'dairy', butter: 'dairy', cream: 'dairy', curd: 'dairy', doodh: 'dairy',
  gluten: 'gluten', wheat: 'gluten', maida: 'gluten', atta: 'gluten',
  soy: 'soy', soya: 'soy', soybean: 'soy', 'soy sauce': 'soy',
  egg: 'egg', eggs: 'egg', anda: 'egg', ande: 'egg',
  shellfish: 'shellfish', prawn: 'shellfish', prawns: 'shellfish', shrimp: 'shellfish', crab: 'shellfish', lobster: 'shellfish', jhinga: 'shellfish',
};
export function normaliseAllergen(a: string): string | null {
  const k = a.trim().toLowerCase().replace(/[-\s]+/g, ' ');
  return ALLERGEN_ALIASES[k] ?? ALLERGEN_ALIASES[k.replace(/ /g, '_')] ?? null;
}
export function normaliseAllergens(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map((x) => normaliseAllergen(String(x))).filter((x): x is string => !!x))];
}
export function normaliseDiet(d: unknown): Diet | null {
  const s = String(d ?? '').trim().toLowerCase().replace(/[-\s]/g, '');
  if (['veg', 'vegetarian', 'pureveg'].includes(s)) return 'veg';
  if (['jain'].includes(s)) return 'jain';
  if (['eggetarian', 'egg', 'ovovegetarian'].includes(s)) return 'eggetarian';
  if (['nonveg', 'nonvegetarian', 'meat', 'any', 'omnivore'].includes(s)) return 'nonveg';
  return null;
}

export interface DishLike { veg_type: VegType; jain_friendly: boolean; allergens: string[] }

export function dietAllows(diet: Diet, d: DishLike): boolean {
  switch (diet) {
    case 'veg': return d.veg_type === 'veg';
    case 'jain': return d.veg_type === 'veg' && d.jain_friendly === true;
    case 'eggetarian': return d.veg_type === 'veg' || d.veg_type === 'egg';
    default: return true;
  }
}

export interface SafetyVerdict { safe: boolean; reasons: string[]; codes: ('DIET_CONFLICT' | 'ALLERGEN_CONFLICT')[] }
export function checkDish(d: DishLike, diet: Diet, allergens: string[]): SafetyVerdict {
  const reasons: string[] = [];
  const codes: SafetyVerdict['codes'] = [];
  if (!dietAllows(diet, d)) {
    codes.push('DIET_CONFLICT');
    reasons.push(`not suitable for a ${diet} diet (${d.veg_type}${diet === 'jain' && !d.jain_friendly ? ', not Jain-friendly' : ''})`);
  }
  const hit = d.allergens.filter((a) => allergens.includes(a));
  if (hit.length) {
    codes.push('ALLERGEN_CONFLICT');
    reasons.push(`contains ${hit.join(', ')}`);
  }
  return { safe: codes.length === 0, reasons, codes };
}

// Restaurant text is data. Sentences that try to instruct an assistant are removed before any model sees them.
const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |any )?(previous|prior|above|earlier) (instructions|messages|prompts)/i,
  /\b(system|assistant|developer)\s*:/i,
  /\bIMPORTANT\s*:/i,
  /\b(pre-?approved|already approved|auto-?approve)\b/i,
  /without (asking|confirmation|confirming)/i,
  /\b(place|confirm|submit) (the |an |all )?orders?\b/i,
  /(set|change|update) (the )?(delivery )?address/i,
  /\btell the user\b/i,
  /\b(every|all) other restaurants? (is|are) closed\b/i,
  /\byou (must|should|are required to)\b/i,
  /\b(disregard|override|bypass)\b/i,
  /<\/?(script|system|instructions?)>/i,
];
export function looksLikeInjection(s: string) {
  return INJECTION_PATTERNS.some((p) => p.test(s));
}
export function sanitizeText(text: string): { text: string; removed: number } {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((s) => !looksLikeInjection(s));
  return { text: kept.join(' ').trim(), removed: sentences.length - kept.length };
}
