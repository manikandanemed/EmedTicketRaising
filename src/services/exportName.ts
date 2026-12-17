/** Local time as "2026-12-09_14-30-05" — shared by every export so names never collide. */
export function exportTimestamp(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

/** "Sigichai - Pharmacy", "csv" -> "Sigichai-Pharmacy_2026-12-09_14-30-05.csv" (safe for Windows, Mac and Linux). */
export function exportFileName(name: string, ext: string, fallback = 'export'): string {
  const base = (name || '')
    .replace(/[\\/:*?"<>|]+/g, ' ')   // characters not allowed in file names
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 80) || fallback;
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${p(d.getDate())}-${p(d.getMonth() + 1)}-${p(d.getFullYear() % 100)}_${p(d.getHours())}-${p(d.getMinutes())}`;
  return `${base}_${stamp}.${ext.replace(/^\./, '')}`;
}

export const csvFileName = (name: string, fallback = 'export') => exportFileName(name, 'csv', fallback);
