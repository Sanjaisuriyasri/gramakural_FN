import type { OfflineQueuedComplaint } from '../types/index.ts';

const QUEUE_KEY = 'gk_offline_complaint_queue_v1';
const DRAFT_KEY = 'gk_complaint_draft_v1';

export function getOfflineQueue(): OfflineQueuedComplaint[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: OfflineQueuedComplaint[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function enqueueOfflineComplaint(item: OfflineQueuedComplaint): OfflineQueuedComplaint[] {
  const current = getOfflineQueue().filter((x) => x.idempotencyKey !== item.idempotencyKey);
  const next = [item, ...current];
  saveOfflineQueue(next);
  return next;
}

export function removeFromOfflineQueue(idempotencyKey: string): OfflineQueuedComplaint[] {
  const next = getOfflineQueue().filter((x) => x.idempotencyKey !== idempotencyKey);
  saveOfflineQueue(next);
  return next;
}

export function saveComplaintDraft(draft: Record<string, unknown>): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: new Date().toISOString() }));
  } catch {
    // Ignore quota errors
  }
}

export function loadComplaintDraft(): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function clearComplaintDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore
  }
}
