// Reads the Sage's streamed answer (functions/api/sage/tidy.ts) in the browser, so the Function only passes bytes along.
import type { ImportedRecipe } from '../../functions/api/import';
import { minutesIn } from './duration';

export interface TidiedRecipe extends ImportedRecipe {
  riddle?: string;
}

/** The text inside one server-sent-events line. Workers AI models answer in one of two shapes. */
export function tokenOf(line: string): string {
  if (!line.startsWith('data:')) return '';
  try {
    const d = JSON.parse(line.slice(5)) as { response?: unknown; choices?: { delta?: { content?: unknown } }[] };
    const t = d.choices?.[0]?.delta?.content ?? d.response;
    return typeof t === 'string' || typeof t === 'number' ? String(t) : ''; // a lone "2" can arrive as a number
  } catch {
    return ''; // "[DONE]"
  }
}

const clean = (s: string, max: number) => s.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const whole = (n: number, max: number) => (n >= 1 && n <= max ? Math.round(n) : undefined);

/**
 * The recipe in the Sage's answer so far; works on a half-written answer. Every field is clamped to what the
 * recipe schema accepts. Null while there is no ingredient or step (also: the text was not a recipe).
 */
export function parseTidy(answer: string): TidiedRecipe | null {
  const r: TidiedRecipe = { title: '', ingredients: [], steps: [] };
  let list: 'ingredients' | 'steps' | null = null;
  for (const raw of answer.split('\n')) {
    const line = clean(raw.replace(/^\s*#+\s*/, ''), 2000);
    if (!line) continue;
    const [, label, rest = ''] = line.match(/^(title|recipe|serves|servings|prep|cook|riddle|ingredients|method|steps|instructions)\s*:\s*(.*)$/i) ?? [];
    const key = label?.toLowerCase();
    if (key === 'ingredients') list = 'ingredients';
    else if (key === 'method' || key === 'steps' || key === 'instructions') list = 'steps';
    else if (key === 'title' || (key === 'recipe' && rest)) r.title = rest.slice(0, 200);
    else if (key === 'riddle') { if (rest) r.riddle = rest.slice(0, 280); }
    else if (key === 'serves' || key === 'servings') {
      const n = whole(parseFloat(rest), 1000);
      if (n) r.servings = n;
    } else if (key === 'prep' || key === 'cook') {
      const n = whole(/^\d+$/.test(rest) ? Number(rest) : minutesIn(rest), 10_080);
      if (n) r[`${key}Minutes`] = n;
    } else if (list === 'ingredients' && r.ingredients.length < 100) {
      const item = line.replace(/^[-•*]\s*/, '').slice(0, 300);
      if (item) r.ingredients.push(item);
    } else if (list === 'steps' && r.steps.length < 60) {
      const step = line.replace(/^(?:[-•*]\s*)?(?:(?:step\s*)?\d+\s*[.):](?:\s+|$))?/i, '');
      if (step) r.steps.push(step);
    } else if (!list && !r.title && !/^recipe\W*$/i.test(line)) r.title = line.slice(0, 200); // a bare name above the lists
  }
  return r.ingredients.length || r.steps.length ? r : null;
}
