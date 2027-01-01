import { stepName } from '@/lib/steps';

/** A step's words, with its short name ("Heat the oil:") standing out. */
export function StepText({ text }: { text: string }) {
  const [name, rest] = stepName(text);
  return <>{name && <strong className="font-extrabold">{name}</strong>}{rest}</>;
}
