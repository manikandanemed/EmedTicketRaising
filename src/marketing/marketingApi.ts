import { API_BASE_URL, ApiResponse } from '../services/api';

/**
 * Base URL of the Marketing API. By default it goes through the same origin / Vite proxy as the rest of the app
 * (`/ticket-system/api/marketing`). Set VITE_MARKETING_API_URL (for example http://localhost:5298/api/marketing)
 * to point somewhere else.
 */
const BASE: string = (import.meta.env.VITE_MARKETING_API_URL as string | undefined)?.replace(/\/$/, '') || `${API_BASE_URL}/api/marketing`;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const NO_ACCESS = "You don't have access to this page";

export function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}
export const isForbidden = (e: unknown) => e instanceof ApiError && e.status === 403;

// ---------- types ----------
export type Stage = string; // open stages come from lookups.openStages; legacy leads may still be 'Closed'
export type Temperature = 'Hot' | 'Warm' | 'Cold';

export interface Lookups {
  stages: string[]; openStages: string[]; channels: string[]; campaigns: string[]; interests: string[];
  closeReasons: string[]; historyKinds: string[]; loggableKinds: string[];
}
export interface Attachment { id: string; fileName: string; contentType: string; size: number; signedBy: string | null; signedAt: string | null }
export interface HistoryEntry {
  id: string; kind: string; occurredAt: string; subject: string | null; body: string | null; text: string | null;
  createdByName: string | null; attachments: Attachment[];
}
export interface LeadSummary {
  id: string; name: string; title: string; company: string; email: string; phone: string | null;
  orgPhone: string | null; linkedInUrl: string | null; possibleEmail: string | null; orgEmail: string | null;
  channel: string; campaign: string; interest: string; score: number; temperature: Temperature; stage: Stage;
  closeReason: string | null; consent: boolean; ownerUserId: string | null; ownerName: string | null; isMine: boolean;
  createdAt: string; pickedUpAt: string | null; lastContactAt: string | null; emailsSent: number;
  updatedAt?: string | null;
  /** Set only for archived leads. */
  archivedAt?: string | null; archivedByName?: string | null;
  /** Do Not Disturb state. */
  isDoNotDisturb?: boolean; dndAt?: string | null; dndReason?: string | null; dndByName?: string | null;
  /** Set only for leads saved to the database. */
  savedAt?: string | null; savedByName?: string | null; savedReason?: string | null;
}
export interface PickUpResult {
  requested: number; pickedUp: number; leads: LeadSummary[]; skipped: { id: string; reason: string }[]; message: string;
}
export const SAVED_STAGE = 'Save to DB';
export interface NewLead {
  organization: string; contactName: string; title?: string; orgPhone?: string; contactNumber?: string;
  linkedInUrl?: string; email?: string; orgEmail?: string;
}
export interface LeadImportResult {
  importId?: string; fileName: string; totalRows: number; imported: number; skipped: number; duplicates: number; emptyRows: number; issues: string[];
}
/** One uploaded Excel file in the upload history. */
export interface LeadImport {
  id: string; fileName: string; sizeBytes: number; uploadedByName: string; uploadedAt: string;
  totalRows: number; imported: number; skipped: number; duplicates: number;
  remaining: number; archivable: number;
  /** False for older uploads whose original file was not kept. */
  hasFile: boolean;
  archived: boolean; archivedAt: string | null; archivedByName: string | null; canArchive: boolean;
}
export interface ImportArchiveResult { importId: string; fileName: string; archived: boolean; kept: number; restored?: number }
/** One column of the imported Excel row, with its original header. */
export interface ImportedField { name: string; value: string }
export interface LeadDetail extends LeadSummary {
  /** Every Excel column in sheet order; empty/absent for leads not imported from Excel. */
  importedFields?: ImportedField[];
  history: HistoryEntry[];
  /** Present when fetched with historyLimit: all entries on the server, and whether more than `history` holds. */
  historyTotal?: number;
  hasMoreHistory?: boolean;
}
export interface HistoryPage { total: number; skip: number; hasMore: boolean; items: HistoryEntry[] }
export interface Dashboard {
  leadsTracked: number; emailsSent: number; waitingInQueue: number; onMyBench: number; archived: number; doNotDisturb?: number; savedToDb?: number; replyRate: number;
  byStage: { stage: string; count: number }[];
  byChannel: { channel: string; count: number }[];
  byTemperature: { temperature: string; count: number }[];
  byCampaign: { campaign: string; leads: number; emails: number }[];
  recentActivity: { text: string; at: string }[];
}
export interface QueueQuery { search?: string; channel?: string; campaign?: string; temperature?: string; stage?: string; month?: string; sort?: string; dir?: 'asc' | 'desc' }
export interface SavedQuery { search?: string; channel?: string; campaign?: string; temperature?: string; month?: string; mine?: boolean }
export interface FileMeta { fileName: string; signedBy: string | null; signedAt: string | null }

// ---------- transport ----------
function goToLogin() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = `${import.meta.env.BASE_URL}login`;
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const token = localStorage.getItem('token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  // 401 and 403 come with an empty body: decide by status code only
  if (res.status === 401) { goToLogin(); throw new ApiError(401, 'Your session has expired. Please sign in again.'); }
  if (res.status === 403) throw new ApiError(403, NO_ACCESS);
  if (!res.ok) {
    let message = '';
    try { message = (await res.json())?.message ?? ''; } catch { /* no body */ }
    throw new ApiError(res.status, message || (res.status === 404 ? 'Not found.' : `Request failed with status ${res.status}`));
  }
  return res;
}

/** Sends a request and unwraps the ApiResponse<T> envelope. */
async function callFull<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const res = await send(path, init);
  let json: ApiResponse<T> | null = null;
  try { json = await res.json(); } catch { /* handled below */ }
  if (!json || json.success === false) throw new ApiError(res.status, json?.message || 'Empty or invalid response from server');
  return json;
}
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  return (await callFull<T>(path, init)).data;
}

const body = (o: unknown): RequestInit => ({ body: JSON.stringify(o) });

export function queueQueryString(q: QueueQuery): string {
  const p = new URLSearchParams();
  (Object.entries(q) as [string, string | undefined][]).forEach(([k, v]) => { if (v) p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const mk = {
  lookups: () => call<Lookups>('/lookups'),
  dashboard: () => call<Dashboard>('/dashboard'),
  queue: (q: QueueQuery) => call<LeadSummary[]>(`/leads/queue${queueQueryString(q)}`),
  importLeads: (file: File) => { const f = new FormData(); f.append('file', file, file.name); return call<LeadImportResult>('/leads/import', { method: 'POST', body: f }); },
  /** Permanently deletes a lead that is still waiting in the queue. Resolves with the server's message. */
  /** Archives a queued lead (nothing is deleted). Resolves with the server's message. */
  archiveLead: async (id: string) => (await callFull<LeadSummary>(`/leads/${id}/archive`, { method: 'POST' })).message,
  /** Adds one lead by hand. Resolves with the new lead and the server's message. */
  addLead: async (lead: NewLead) => { const r = await callFull<LeadSummary>('/leads', { method: 'POST', ...body(lead) }); return { lead: r.data, message: r.message }; },
  moveToDnd: async (id: string, reason?: string) => (await callFull<LeadSummary>(`/leads/${id}/dnd`, { method: 'POST', ...body({ reason: reason || undefined }) })).message,
  removeFromDnd: async (id: string) => (await callFull<LeadSummary>(`/leads/${id}/dnd`, { method: 'DELETE' })).message,
  dnd: (search?: string) => call<LeadSummary[]>(`/leads/dnd${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  restoreLead: async (id: string) => (await callFull<LeadSummary>(`/leads/${id}/restore`, { method: 'POST' })).message,
  archived: (search?: string) => call<LeadSummary[]>(`/leads/archived${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  imports: (archived = false) => call<LeadImport[]>(`/leads/imports?archived=${archived}`),
  /** Archives an uploaded file and its unworked leads (nothing is deleted); resolves with the server's message and counts. */
  archiveImport: async (id: string) => { const r = await callFull<ImportArchiveResult>(`/leads/imports/${id}/archive`, { method: 'POST' }); return { message: r.message, ...r.data }; },
  restoreImport: async (id: string) => { const r = await callFull<ImportArchiveResult>(`/leads/imports/${id}/restore`, { method: 'POST' }); return { message: r.message, ...r.data }; },
  /** The original uploaded Excel file (raw binary, not the envelope). Errors surface as ApiError with the server's message. */
  importFile: async (id: string): Promise<Blob> => (await send(`/leads/imports/${id}/file`)).blob(),
  bench: (status: string, search?: string) =>
    call<LeadSummary[]>(`/leads/bench?status=${encodeURIComponent(status)}${search ? `&search=${encodeURIComponent(search)}` : ''}`),
  lead: (id: string, historyLimit?: number) => call<LeadDetail>(`/leads/${id}${historyLimit ? `?historyLimit=${historyLimit}` : ''}`),
  /** A page of a lead's history, newest first. `kinds` is a comma separated list of history kinds. */
  history: (id: string, o: { skip: number; take: number; kinds?: string }) => {
    const p = new URLSearchParams({ skip: String(o.skip), take: String(o.take) });
    if (o.kinds) p.set('kinds', o.kinds);
    return call<HistoryPage>(`/leads/${id}/history?${p}`);
  },
  /** Adds leads to my work bench (max 200 ids per request; larger lists are sent in chunks and merged). */
  pickUpMany: async (ids: string[]): Promise<PickUpResult> => {
    const out: PickUpResult = { requested: 0, pickedUp: 0, leads: [], skipped: [], message: '' };
    const messages: string[] = [];
    for (let i = 0; i < ids.length; i += 200) {
      const r = await callFull<Omit<PickUpResult, 'message'>>('/leads/pick-up', { method: 'POST', ...body({ ids: ids.slice(i, i + 200) }) });
      out.requested += r.data.requested; out.pickedUp += r.data.pickedUp;
      out.leads.push(...r.data.leads); out.skipped.push(...(r.data.skipped ?? []));
      messages.push(r.message);
    }
    out.message = messages.length === 1 ? messages[0] : `${out.pickedUp} lead${out.pickedUp === 1 ? '' : 's'} added to your work bench.`;
    return out;
  },
  /** Moves a bench lead to the database (stage "Save to DB"). Resolves with the server's message. */
  saveToDb: async (id: string, reason?: string) => (await callFull<LeadSummary>(`/leads/${id}/save-to-db`, { method: 'POST', ...body({ reason: reason ?? '' }) })).message,
  /** Moves a saved lead back to my Workbench (stage New). Resolves with the server's message. */
  restoreFromDb: async (id: string) => (await callFull<LeadSummary>(`/leads/${id}/restore-from-db`, { method: 'POST' })).message,
  /** Team-wide list of leads saved to the database. */
  saved: (q: SavedQuery = {}) => {
    const { mine, ...rest } = q;
    const p = new URLSearchParams(queueQueryString(rest).replace(/^\?/, ''));
    if (mine) p.set('mine', 'true');
    const s = p.toString();
    return call<LeadSummary[]>(`/leads/saved${s ? `?${s}` : ''}`);
  },
  returnLead: (id: string) => call<LeadSummary>(`/leads/${id}/return`, { method: 'POST' }),
  setStage: (id: string, stage: string) => call<LeadDetail>(`/leads/${id}/stage`, { method: 'PUT', ...body({ stage }) }),
  /** Changes a queued lead's created date. `date` is yyyy-MM-dd. */
  setLeadDate: (id: string, date: string) => call<LeadSummary>(`/leads/${id}/date`, { method: 'PUT', ...body({ date }) }),
  setScore: (id: string, score: number) => call<LeadDetail>(`/leads/${id}/score`, { method: 'PUT', ...body({ score }) }),
  addHistory: (id: string, form: FormData) => call<LeadDetail>(`/leads/${id}/history`, { method: 'POST', body: form }),
  /** The raw file (not the envelope). */
  attachment: async (id: string): Promise<Blob> => (await send(`/attachments/${id}`)).blob(),
};

export function buildHistoryForm(o: {
  kind: string; occurredAt: string; subject?: string; body?: string; text?: string;
  files: { file: File; signed?: { by: string; at: string } }[];
}): FormData {
  const f = new FormData();
  f.append('kind', o.kind);
  f.append('occurredAt', o.occurredAt);
  if (o.subject) f.append('subject', o.subject);
  if (o.body) f.append('body', o.body);
  if (o.text) f.append('text', o.text);
  const meta: FileMeta[] = o.files.map(x => ({ fileName: x.file.name, signedBy: x.signed?.by ?? null, signedAt: x.signed?.at ?? null }));
  o.files.forEach(x => f.append('files', x.file, x.file.name));
  if (o.files.length) f.append('filesMeta', JSON.stringify(meta));
  return f;
}
