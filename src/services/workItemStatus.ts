/**
 * The UI has no "pending" / "to do" work item status: those items are Assigned. Use this wherever a stored status
 * is shown in a dropdown or sent back, so legacy "pending" rows don't fall through to a wrong label.
 */
export function normalizeWorkItemStatus(status?: string | null): string {
  const s = (status ?? '').trim().toLowerCase();
  if (s === 'pending' || s === 'todo' || s === 'to_do') return 'assigned';
  if (s === 'reopened') return 'reopen';
  return status ?? '';
}
