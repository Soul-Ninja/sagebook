// Reads the Sage's streamed answer (functions/api/sage/tidy.ts) in the browser, so the Function only passes bytes along.
import type { ImportedRecipe } from '../../functions/api/import';
import { kitchenFractions } from '@/engine/format';
import { minutesIn } from './duration';

export interface TidiedRecipe extends ImportedRecipe {
  riddle?: string;
  equipment?: string;
  tips?: string[];
  /** "cream: coconut milk, for a lighter sauce" */
  swaps?: string[];
}

/** The text inside one server-sent-events line. Workers AI models answer in one of two shapes, Gemini in a third. */
export function tokenOf(line: string): string {
  if (!line.startsWith('data:')) return '';
  try {
    const d = JSON.parse(line.slice(5)) as { response?: unknown; choices?: { delta?: { content?: unknown } }[]; delta?: { type?: string; text?: unknown } };
    const t = d.choices?.[0]?.delta?.content ?? d.response ?? (d.delta?.type === 'text' ? d.delta.text : '');
    return typeof t === 'string' || typeof t === 'number' ? String(t) : ''; // a lone "2" can arrive as a number
  } catch {
    return ''; // "[DONE]"
  }
}

const clean = (s: string, max: number) => s.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const BULLET = /^[-•*]\s*/;
/** What the model writes when there is no tip or swap, or when it copies the format's example. */
const FILLER = /^(?:none|n\/a|no (?:tips|swaps)|not (?:given|mentioned|provided)|a tip from the text)\b[^a-z]*$/i;
const whole = (n: number, max: number) => (n >= 1 && n <= max ? Math.round(n) : undefined);

/**
 * The recipe in the Sage's answer so far; works on a half-written answer. Every field is clamped to what the
 * recipe schema accepts. Null while there is no ingredient or step (also: the text was not a recipe).
 */
export function parseTidy(answer: string): TidiedRecipe | null {
  const r: TidiedRecipe = { title: '', ingredients: [], steps: [] };
  let list: 'ingredients' | 'steps' | 'equipment' | 'tips' | 'swaps' | 'riddle' | null = null;
  for (const raw of answer.split('\n')) {
    const line = clean(raw.replace(/^\s*#+\s*/, ''), 2000);
    if (!line) continue;
    if (r.steps.length && /^(?:recipe\W*$|title\s*:)/i.test(line)) break; // the model sometimes writes it all a second time (seen live)
    const [, label, rest = ''] = line.match(/^(title|recipe|serves|servings|prep|cook|riddle|ingredients|method|steps|instructions|equipment|tips?|swaps?|substitutions)\s*:\s*(.*)$/i) ?? [];
    const key = label?.toLowerCase();
    if (key === 'ingredients') list = 'ingredients';
    else if (key === 'method' || key === 'steps' || key === 'instructions') list = 'steps';
    else if (key === 'equipment') {
      list = 'equipment';
      if (rest) r.equipment = rest.slice(0, 500);
    } else if (key?.startsWith('tip') || key?.startsWith('swap') || key === 'substitutions') {
      list = key.startsWith('tip') ? 'tips' : 'swaps';
      if (rest && !FILLER.test(rest)) r[list] = [rest];
    } else if (key === 'title' || (key === 'recipe' && rest)) r.title = rest.slice(0, 200);
    else if (key === 'riddle') {
      list = 'riddle'; // a rhyme often runs over two lines
      if (rest) r.riddle = rest.slice(0, 280);
    }
    else if (key === 'serves' || key === 'servings') {
      const n = whole(parseFloat(rest), 1000);
      if (n) r.servings = n;
    } else if (key === 'prep' || key === 'cook') {
      const n = whole(/^\d+$/.test(rest) ? Number(rest) : minutesIn(rest), 10_080);
      if (n) r[`${key}Minutes`] = n;
    } else if (list === 'ingredients' && r.ingredients.length < 100) {
      const item = kitchenFractions(line.replace(BULLET, '')).slice(0, 300);
      if (item) r.ingredients.push(item);
    } else if (list === 'steps' && r.steps.length < 60) {
      const step = line.replace(/^(?:[-•*]\s*)?(?:(?:step\s*)?\d+\s*[.):](?:\s+|$))?/i, '');
      if (step) r.steps.push(kitchenFractions(step));
    } else if (list === 'riddle') r.riddle = [r.riddle, line].filter(Boolean).join('\n').slice(0, 280);
    else if (list === 'equipment') r.equipment = [r.equipment, line.replace(BULLET, '')].filter(Boolean).join(', ').slice(0, 500);
    else if ((list === 'tips' || list === 'swaps') && (r[list]?.length ?? 0) < 10) {
      const item = line.replace(BULLET, '');
      if (item && !FILLER.test(item)) r[list] = [...(r[list] ?? []), kitchenFractions(item)];
    } else if (!list && !r.title && !/^(?:recipe|part 2)\W*$/i.test(line)) r.title = line.replace(/^[^a-z:]+:\s*(?=\S)/, '').slice(0, 200); // a bare name above the lists, or "FRIED RICE: Fried rice"
  }
  // Servings have their own line; in the name they go wrong as soon as the recipe is scaled.
  r.title = r.title.replace(/[\s,–-]+\(?(?:(?:for|serves)\s+\d+(?:\s*(?:-|–|to)\s*\d+)?(?:\s+(?:people|persons?|servings?))?|for\s+(?:one|two|three|four|five|six|eight|ten)\s+(?:people|persons?))\)?$/i, '');
  return r.ingredients.length || r.steps.length ? r : null;
}
