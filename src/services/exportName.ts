/** "Sigichai - Pharmacy" on 2026-12-04 -> "Sigichai-Pharmacy_2026-12-04.csv" (safe for Windows, Mac and Linux). */
export function csvFileName(name: string, fallback = 'export'): string {
  const base = (name || '')
    .replace(/[\\/:*?"<>|]+/g, ' ')   // characters not allowed in file names
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 80) || fallback;
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${base}_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`;
}
