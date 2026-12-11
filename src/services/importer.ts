import type { ImportResult } from '../../functions/api/import';

export type ImportOutcome = ImportResult | { ok: false; error: 'unreachable' };

/** Calls the importer Pages Function (functions/api/import.ts); offline or a non-JSON reply → unreachable. */
export async function importFromLink(link: string): Promise<ImportOutcome> {
  try {
    const res = await fetch(`/api/import?url=${encodeURIComponent(link.trim())}`);
    return (await res.json()) as ImportResult;
  } catch {
    return { ok: false, error: 'unreachable' };
  }
}
