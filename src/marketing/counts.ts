import { useSyncExternalStore } from 'react';
import { mk } from './marketingApi';

/** Queue / bench / archive counts shown in the sidebar. Refreshed after every action. */
interface Counts { queue: number; bench: number; archived: number; dnd: number; saved: number; loaded: boolean }
let state: Counts = { queue: 0, bench: 0, archived: 0, dnd: 0, saved: 0, loaded: false };
const listeners = new Set<() => void>();
const set = (s: Counts) => { state = s; listeners.forEach(l => l()); };

export async function refreshCounts() {
  try {
    const d = await mk.dashboard();
    set({ queue: d.waitingInQueue, bench: d.onMyBench, archived: d.archived ?? 0, dnd: d.doNotDisturb ?? 0, saved: d.savedToDb ?? 0, loaded: true });
  } catch { /* keep the last numbers */ }
}

export function useCounts(): Counts {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => state);
}

/** Adjusts the Database badge right away (before the next refresh). */
export const bumpSaved = (delta: number) => set({ ...state, saved: Math.max(0, state.saved + delta) });
