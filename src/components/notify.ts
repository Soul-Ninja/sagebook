import { toast } from 'sonner';
import type { CommitResult } from '@/services/recipes';

/**
 * Success toast for a write, honest about offline: a queued write is "saved on this device", not synced.
 * Toasts carry acknowledgement and undo only, never a decision (UI-PLAN §1).
 */
export function toastCommit(result: CommitResult, message: string, undo?: () => void): void {
  const text = result === 'synced' ? message : `${message} — saved on this device, it will sync when you're online.`;
  toast(text, undo ? { action: { label: 'Undo', onClick: undo } } : undefined);
}

export const toastError = (message: string) => toast.error(message);
