// Single place for how dates are shown in the app: always DD/MM/YYYY (never the browser's locale).

const p2 = (n: number) => String(n).padStart(2, '0');

/** Accepts a Date, an ISO string or a timestamp. A date-only "YYYY-MM-DD" is read as a local date (no timezone shift). */
export function toDate(v: Date | string | number | null | undefined): Date | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** 11/12/2026 (optionally prefixed with the weekday: "Fri, 11/12/2026"). */
export function fmtDMY(v: Date | string | number | null | undefined, withWeekday = false): string {
  const d = toDate(v);
  if (!d) return '';
  const s = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
  return withWeekday ? `${WEEKDAYS[d.getDay()]}, ${s}` : s;
}

/** 11/12/2026 14:30 */
export function fmtDMYTime(v: Date | string | number | null | undefined): string {
  const d = toDate(v);
  return d ? `${fmtDMY(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}` : '';
}

/** 11/12 (for compact chart labels where the year is implied). */
export function fmtDM(v: Date | string | number | null | undefined): string {
  const d = toDate(v);
  return d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}` : '';
}

/** "YYYY-MM-DD" -> "DD/MM/YYYY" ('' if not a valid date). */
export function isoToDisplay(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? fmtDMY(iso) : '';
}

/** "DD/MM/YYYY" -> "YYYY-MM-DD" ('' if not a real calendar date). */
export function displayToIso(text: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return '';
  const day = +m[1], mon = +m[2], year = +m[3];
  const d = new Date(year, mon - 1, day);
  if (year < 1000 || d.getFullYear() !== year || d.getMonth() !== mon - 1 || d.getDate() !== day) return '';
  return `${year}-${p2(mon)}-${p2(day)}`;
}
