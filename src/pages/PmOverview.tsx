import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bug, CheckSquare, Download, RefreshCw, X, AlertTriangle } from 'lucide-react';
import {
  api, isMarketingTeam, WorkItemDto, ProductDto, EmployeeDropdownDto,
} from '../services/api';
import { useAuth } from '../App';
import { fmtDMY, fmtDM } from '../utils/date';
import DateInput from '../components/DateInput';
import './pmOverview.css';

/* ───────────── status model ───────────── */
type GroupKey = 'todo' | 'prog' | 'open' | 'resolved' | 'released';
const GROUPS: { key: GroupKey; label: string; color: string; active: boolean }[] = [
  { key: 'todo', label: 'To do', color: '#0ea5a4', active: true },
  { key: 'prog', label: 'In progress', color: '#f59e0b', active: true },
  { key: 'open', label: 'Open', color: '#ef4444', active: true },
  { key: 'resolved', label: 'Resolved', color: '#22a06b', active: false },
  { key: 'released', label: 'Released', color: '#6d5df5', active: false },
];
const GROUP = Object.fromEntries(GROUPS.map(g => [g.key, g])) as Record<GroupKey, (typeof GROUPS)[number]>;

const STATUSES: { key: string; label: string; group: GroupKey; color: string }[] = [
  { key: 'assigned', label: 'Assigned', group: 'todo', color: '#0ea5a4' },
  { key: 'reopen', label: 'Re-open', group: 'todo', color: '#0b7285' },
  { key: 'future_release', label: 'Future release', group: 'todo', color: '#7dd3d1' },
  { key: 'open', label: 'Open', group: 'open', color: '#ef4444' },
  { key: 'in_progress', label: 'In Progress', group: 'prog', color: '#f59e0b' },
  { key: 'testing_in_progress', label: 'Testing In-Progress', group: 'prog', color: '#fb923c' },
  { key: 'fixed', label: 'Fixed', group: 'resolved', color: '#22a06b' },
  { key: 'testing_completed', label: 'Testing Completed', group: 'resolved', color: '#4cc38a' },
  { key: 'completed', label: 'Completed', group: 'resolved', color: '#15803d' },
  { key: 'released', label: 'Released', group: 'released', color: '#6d5df5' },
];
const STATUS = Object.fromEntries(STATUSES.map(s => [s.key, s]));

function normStatus(raw?: string | null): string {
  const s = (raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (['pending', 'todo', 'to_do', ''].includes(s)) return 'assigned';
  if (s === 'reopened' || s === 're_open') return 'reopen';
  if (s === 'closed') return 'released';
  if (s === 'inprogress') return 'in_progress';
  return STATUS[s] ? s : 'assigned';
}

/* ───────────── normalised row ───────────── */
interface Row {
  id: number; num: string; title: string; isBug: boolean; status: string; group: GroupKey; active: boolean;
  priority: string; product: string; module: string; raisedBy: string; assignee: string | null;
  created: Date; raw: WorkItemDto;
}

const toRow = (w: WorkItemDto): Row => {
  const status = normStatus(w.status);
  const g = STATUS[status].group;
  const marketing = isMarketingTeam(w);
  return {
    id: w.id, num: w.workNumber, title: w.title || '(untitled)',
    isBug: (w.workType || '').toLowerCase() === 'bug',
    status, group: g, active: GROUP[g].active,
    priority: w.priority || 'medium',
    product: w.productName || w.projectName || '—',
    module: w.moduleName || w.clientModuleName || '',
    raisedBy: w.createdBy || '—',
    assignee: marketing ? 'Marketing Team' : (w.assignedTo || null),
    created: new Date(w.createdAt), raw: w,
  };
};

/* ───────────── helpers ───────────── */
const DAY = 86_400_000;
const AV_COLORS = ['#5b4cf0', '#0ea5a4', '#e0663d', '#3b82f6', '#c2578b', '#2f9e6f', '#a16207', '#7c3aed', '#0891b2'];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const colorFor = (s: string) => AV_COLORS[hash(s) % AV_COLORS.length];
const initials = (n: string) => n.split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '?';
const fmtDate = (d: Date) => fmtDM(d);
const fmtLong = (d: Date) => fmtDMY(d);
const startOfWeek = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const Avatar = ({ name, cls = '' }: { name: string; cls?: string }) => (
  <span className={`pmo-av ${cls}`} style={{ background: colorFor(name) }} aria-hidden="true">{initials(name)}</span>
);

const pageNumbers = (cur: number, total: number): (number | '…')[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  if (cur > 3) out.push('…');
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) out.push(i);
  if (cur < total - 2) out.push('…');
  out.push(total);
  return out;
};

const polar = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const arcPath = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r, a0); const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

/* ───────────── data loading (existing dashboard API) ───────────── */
async function loadAllItems(): Promise<WorkItemDto[]> {
  const all: WorkItemDto[] = [];
  let page = 1; let totalPages = 1;
  do {
    const res = await api.getAdminWorkItems({ tab: 'all', page, pageSize: 200 });
    if (!res.success) throw new Error(res.message || 'Failed to load work items');
    all.push(...res.data.items);
    totalPages = res.data.totalPages || 1;
    page++;
  } while (page <= totalPages && page <= 60);
  return all;
}

/* ───────────── small chart components ───────────── */
function Spark({ data, color }: { data: number[]; color: string }) {
  const w = 120, h = 34, max = Math.max(1, ...data);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * w, h - 3 - (v / max) * (h - 8)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const id = `sp${color.replace('#', '')}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Ring({ pct }: { pct: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(t); }, [pct]);
  const r = 50, c = 2 * Math.PI * r;
  return (
    <svg width="118" height="118" viewBox="0 0 118 118" role="img" aria-label={`${pct}% resolved`}>
      <circle cx="59" cy="59" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="9" />
      <circle cx="59" cy="59" r={r} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} transform="rotate(-90 59 59)"
        style={{ transition: 'stroke-dashoffset .8s ease' }} />
      <text x="59" y="58" textAnchor="middle" fontSize="26" fontWeight="700" fill="#fff" letterSpacing="-1">{pct}%</text>
      <text x="59" y="75" textAnchor="middle" fontSize="9.5" fill="#fff" opacity=".75">resolved</text>
    </svg>
  );
}

interface Week { start: Date; req: number; bug: number }
function IntakeChart({ weeks }: { weeks: Week[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, el.clientWidth)));
    ro.observe(el); setW(Math.max(280, el.clientWidth));
    return () => ro.disconnect();
  }, []);
  const H = 190, L = 28, B = 24, T = 8, R = 4;
  const peak = Math.max(4, ...weeks.map(x => x.req + x.bug));
  const step = Math.ceil(peak / 4);
  const top = step * 4;
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const slot = (w - L - R) / weeks.length;
  const bw = Math.min(26, slot * 0.62);
  return (
    <div className="pmo-chart" ref={wrap}>
      <svg width={w} height={H} role="img" aria-label="Weekly intake of requirements and bugs for the last 12 weeks">
        {[0, 1, 2, 3, 4].map(i => (
          <g key={i}>
            <line x1={L} x2={w - R} y1={y(i * step)} y2={y(i * step)} stroke="var(--line)" strokeDasharray="3 4" />
            <text x={L - 6} y={y(i * step) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--ink-3)">{i * step}</text>
          </g>
        ))}
        {weeks.map((wk, i) => {
          const x = L + slot * i + (slot - bw) / 2;
          const hb = y(0) - y(wk.bug), hr = y(0) - y(wk.req);
          const last = i === weeks.length - 1;
          return (
            <g key={i}
              onMouseMove={e => { const r = wrap.current!.getBoundingClientRect(); setTip({ x: e.clientX - r.left, y: e.clientY - r.top - 8, text: `Week of ${fmtDM(wk.start)}: ${wk.req} requirement${wk.req === 1 ? '' : 's'}, ${wk.bug} bug${wk.bug === 1 ? '' : 's'}` }); }}
              onMouseLeave={() => setTip(null)}>
              <rect x={L + slot * i} y={T} width={slot} height={H - T - B} fill="transparent" />
              <rect x={x} y={y(wk.bug)} width={bw} height={hb} fill="var(--bug)" rx="2" />
              <rect x={x} y={y(wk.bug + wk.req)} width={bw} height={hr} fill="var(--req)" rx="2" />
              {(i % 2 === 1 || last) && (
                <text x={x + bw / 2} y={H - 7} textAnchor="middle" fontSize="10.5" fill="var(--ink-3)">
                  {last ? 'This wk' : fmtDM(wk.start)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {tip && <div className="pmo-tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  );
}

/* ───────────── main ───────────── */
type SortKey = 'items' | 'active' | 'completion' | 'name';
type Range = 'all' | '7' | '30' | '90' | 'custom';

export default function PmOverview() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [rows, setRows] = useState<Row[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [people, setPeople] = useState<EmployeeDropdownDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [product, setProduct] = useState('');
  const [assignee, setAssignee] = useState('');
  const [range, setRange] = useState<Range>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [statusSel, setStatusSel] = useState('');
  const [typeSel, setTypeSel] = useState<'all' | 'req' | 'bug'>('all');
  const [view, setView] = useState<'list' | 'board'>('list');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortKey>('items');
  const [q, setQ] = useState('');
  const [openRow, setOpenRow] = useState<Row | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const trigger = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const toast = useCallback((m: string) => {
    setToastMsg(m); window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 2200);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [items, prods, emps] = await Promise.all([
        loadAllItems(),
        api.getAllProducts().then(r => (r.success ? r.data : [])).catch(() => [] as ProductDto[]),
        api.getEmployeesDropdown().then(r => (r.success ? r.data : [])).catch(() => [] as EmployeeDropdownDto[]),
      ]);
      setRows(items.map(toRow)); setProducts(prods); setPeople(emps);
      setError(''); setUpdatedAt(new Date());
    } catch (e: any) {
      setError(e?.message || 'Failed to connect to API server');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    const wait = new Promise(r => setTimeout(r, 600));
    await Promise.all([load(true), wait]);
    setRefreshing(false);
    toast('Up to date');
  };

  /* filters */
  const rangeErr = range === 'custom' && from && to && to < from ? 'End date is before start date' : '';
  const active = !!(product || assignee || range !== 'all' || statusSel);
  const clearAll = () => { setProduct(''); setAssignee(''); setRange('all'); setFrom(''); setTo(''); setStatusSel(''); setQ(''); toast('Filters cleared'); };

  const base = useMemo(() => {
    const now = Date.now();
    return rows.filter(r => {
      if (product && r.product !== product) return false;
      if (assignee === '__none') { if (r.assignee) return false; }
      else if (assignee && r.assignee !== assignee) return false;
      if (range === '7' || range === '30' || range === '90') { if (now - r.created.getTime() > Number(range) * DAY) return false; }
      if (range === 'custom' && !rangeErr) {
        if (from && isoDay(r.created) < from) return false;
        if (to && isoDay(r.created) > to) return false;
      }
      return true;
    });
  }, [rows, product, assignee, range, from, to, rangeErr]);

  const data = useMemo(() => (statusSel ? base.filter(r => r.status === statusSel) : base), [base, statusSel]);

  /* derived numbers — all from `data` */
  const stats = useMemo(() => {
    const reqs = data.filter(r => !r.isBug), bugs = data.filter(r => r.isBug);
    const activeItems = data.filter(r => r.active);
    const done = data.filter(r => !r.active).length;
    const pct = data.length ? Math.round((done / data.length) * 100) : 0;
    const monday = startOfWeek(new Date());
    const weeks: Week[] = Array.from({ length: 12 }, (_, i) => ({ start: new Date(monday.getTime() - (11 - i) * 7 * DAY), req: 0, bug: 0 }));
    data.forEach(r => {
      const k = Math.round((startOfWeek(r.created).getTime() - weeks[0].start.getTime()) / (7 * DAY));
      if (k >= 0 && k < 12) { if (r.isBug) weeks[k].bug++; else weeks[k].req++; }
    });
    const modules = new Set(data.map(r => r.module).filter(Boolean));
    const prodNames = [...new Set(data.map(r => r.product).filter(p => p !== '—'))];
    return {
      reqs: reqs.length, bugs: bugs.length,
      reqDone: reqs.filter(r => !r.active).length, bugsActive: bugs.filter(r => r.active).length,
      active: activeItems.length, unassigned: activeItems.filter(r => !r.assignee).length,
      week: data.filter(r => Date.now() - r.created.getTime() <= 7 * DAY).length,
      pct, weeks, modules, prodNames,
    };
  }, [data]);

  /* donut counts use `base` (so selecting a slice doesn't zero the others) */
  const statusCounts = useMemo(() => {
    const m: Record<string, number> = {}; STATUSES.forEach(s => { m[s.key] = 0; });
    base.forEach(r => { m[r.status]++; });
    return m;
  }, [base]);

  /* team */
  const team = useMemo(() => {
    const names = new Set<string>(people.map(p => p.name));
    rows.forEach(r => { if (r.assignee && r.assignee !== 'Marketing Team') names.add(r.assignee); });
    const list = [...names].map(name => {
      const mine = data.filter(r => r.assignee === name);
      const byG = Object.fromEntries(GROUPS.map(g => [g.key, mine.filter(r => r.group === g.key).length])) as Record<GroupKey, number>;
      const act = mine.filter(r => r.active).length;
      const done = mine.length - act;
      return { name, total: mine.length, act, done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0, byG };
    });
    const s = [...list];
    if (sort === 'items') s.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
    if (sort === 'active') s.sort((a, b) => b.act - a.act || a.name.localeCompare(b.name));
    if (sort === 'completion') s.sort((a, b) => a.pct - b.pct || a.name.localeCompare(b.name));
    if (sort === 'name') s.sort((a, b) => a.name.localeCompare(b.name));
    return { all: s, withWork: list.filter(p => p.total > 0).length };
  }, [data, people, rows, sort]);

  /* work items table */
  const typed = useMemo(() => {
    const t = typeSel === 'all' ? data : data.filter(r => (typeSel === 'bug') === r.isBug);
    const s = q.trim().toLowerCase();
    return s ? t.filter(r => r.num.toLowerCase().includes(s) || r.title.toLowerCase().includes(s)) : t;
  }, [data, typeSel, q]);
  const PER = 12;
  const pages = Math.max(1, Math.ceil(typed.length / PER));
  useEffect(() => { setPage(1); }, [product, assignee, range, from, to, statusSel, typeSel, q]);
  const pageRows = typed.slice((page - 1) * PER, page * PER);

  /* actions */
  const exportCsv = () => {
    const esc = (v: string) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ['ID', 'Title', 'Type', 'Status', 'Priority', 'Product', 'Module', 'Raised by', 'Assigned to', 'Created'];
    const lines = [head.join(',')].concat(typed.map(r => [r.num, r.title, r.isBug ? 'Bug' : 'Requirement', STATUS[r.status].label, r.priority, r.product, r.module, r.raisedBy, r.assignee || '', isoDay(r.created)].map(esc).join(',')));
    const url = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `work-items-${isoDay(new Date())}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${typed.length} items`);
  };
  const open = (r: Row, el: HTMLElement) => { trigger.current = el; setOpenRow(r); };
  const closeDrawer = useCallback(() => { setOpenRow(null); trigger.current?.focus(); }, []);
  useEffect(() => {
    if (!openRow) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [openRow, closeDrawer]);

  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name || '').split(' ')[0] || 'there';

  /* ───── render states ───── */
  if (loading && !rows.length) {
    return (
      <div className="pmo" aria-busy="true">
        <div className="pmo-skel" style={{ height: 44, width: 360, marginBottom: 16 }} />
        <div className="pmo-grid">
          <div className="pmo-skel span-4" style={{ height: 190 }} /><div className="pmo-skel span-8" style={{ height: 190 }} />
          <div className="pmo-skel span-5" style={{ height: 240 }} /><div className="pmo-skel span-7" style={{ height: 240 }} />
        </div>
      </div>
    );
  }
  if (error && !rows.length) {
    return (
      <div className="pmo"><div className="pmo-card pmo-state" role="alert">
        <AlertTriangle size={26} color="var(--open)" /><b>Couldn't load the dashboard</b><span>{error}</span>
        <button className="btn primary" onClick={() => load()}>Retry</button>
      </div></div>
    );
  }

  const verdict = stats.pct >= 85 ? 'On track' : stats.pct >= 65 ? 'Steady' : 'Behind';
  const selLabel = statusSel ? STATUS[statusSel].label : '';
  const donutTotal = base.length;
  const CX = 75, CY = 75, R = 58;
  let ang = -Math.PI / 2;
  const slices = STATUSES.filter(s => statusCounts[s.key] > 0).map(s => {
    const span = (statusCounts[s.key] / Math.max(1, donutTotal)) * Math.PI * 2;
    const gap = Math.min(0.05, span / 3);
    const d = arcPath(CX, CY, R, ang + gap / 2, ang + span - gap / 2);
    ang += span; return { s, d };
  });
  const loadBadge = (n: number) => (n >= 8 ? ['high', 'High load'] : n >= 3 ? ['mod', 'Moderate'] : ['low', 'Light']);
  const pctColor = (p: number) => (p >= 90 ? 'var(--resolved)' : p >= 70 ? 'var(--prog)' : 'var(--open)');

  const TypeIcon = ({ bug }: { bug: boolean }) => (bug ? <Bug size={14} color="var(--bug)" aria-label="Bug" /> : <CheckSquare size={14} color="var(--req)" aria-label="Requirement" />);
  const StatusCell = ({ r }: { r: Row }) => (
    <span className="pmo-st" style={{ color: GROUP[r.group].color }}>
      <i className={r.active ? '' : 'done'} style={{ borderColor: GROUP[r.group].color }} />
      <span style={{ color: 'var(--ink-2)' }}>{STATUS[r.status].label}</span>
    </span>
  );

  return (
    <div className="pmo">
      {/* greeting */}
      <div className="pmo-head">
        <div>
          <h1>{greet}, {firstName}</h1>
          <p><b>{stats.bugsActive}</b> active bugs and <b>{stats.active}</b> open items across <b>{stats.modules.size}</b> modules.</p>
        </div>
        <div className="pmo-head-actions">
          {updatedAt && <span className="pmo-live"><i />Updated {updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
          <button className="btn" onClick={exportCsv} disabled={!typed.length}><Download size={14} />Export CSV</button>
          <button className="btn primary" onClick={refresh} disabled={refreshing}><RefreshCw size={14} className={refreshing ? 'spin' : ''} />Refresh</button>
        </div>
      </div>

      {/* filters */}
      <div className="pmo-filters" role="group" aria-label="Filters">
        <span className="pmo-flabel">Filters</span>
        <label className={`pmo-pill ${product ? 'on' : ''}`}><span>Product:</span>
          <select value={product} onChange={e => setProduct(e.target.value)} aria-label="Product">
            <option value="">All</option>
            {[...new Set([...products.map(p => p.name), ...rows.map(r => r.product).filter(p => p !== '—')])].sort().map(p => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className={`pmo-pill ${assignee ? 'on' : ''}`}><span>Assignee:</span>
          <select value={assignee} onChange={e => setAssignee(e.target.value)} aria-label="Assignee">
            <option value="">Anyone</option>
            <option value="__none">Unassigned</option>
            {team.all.map(p => <option key={p.name}>{p.name}</option>)}
          </select>
        </label>
        <label className={`pmo-pill ${range !== 'all' ? 'on' : ''}`}><span>Created:</span>
          <select value={range} onChange={e => setRange(e.target.value as Range)} aria-label="Created">
            <option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option><option value="custom">Custom range</option>
          </select>
        </label>
        {range === 'custom' && (
          <span className="pmo-date">
            <DateInput aria-label="Start date" value={from} className={rangeErr ? 'bad' : ''} onChange={e => setFrom(e.target.value)} />
            <span style={{ color: 'var(--ink-3)' }}>to</span>
            <DateInput aria-label="End date" value={to} className={rangeErr ? 'bad' : ''} onChange={e => setTo(e.target.value)} />
            {rangeErr && <span className="pmo-err" role="alert">{rangeErr}</span>}
          </span>
        )}
        {active && <button className="pmo-link" onClick={clearAll}>Clear all</button>}
        <span className="pmo-count">{data.length} of {rows.length} items</span>
      </div>

      <div className={`pmo-grid ${refreshing ? 'dim' : ''}`}>
        {/* hero */}
        <section className="pmo-card pmo-hero span-4" aria-label="Delivery health">
          <div className="pmo-hero-top">
            <Ring pct={stats.pct} />
            <div>
              <div className="pmo-eyebrow">DELIVERY HEALTH</div>
              <h3>{verdict}</h3>
              <p>{stats.pct}% of {data.length} items are resolved or released.</p>
            </div>
          </div>
          <div className="pmo-mini">
            <div><b>{stats.active}</b><span>Active</span></div>
            <div><b>{stats.unassigned}</b><span>Unassigned</span></div>
            <div><b>{stats.week}</b><span>Created this week</span></div>
          </div>
        </section>

        {/* KPIs */}
        <div className="pmo-kpis span-8">
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Products</span><span className="val">{stats.prodNames.length}</span><span className="meta">{stats.modules.size} modules</span></div>
            <div className="viz pmo-chips">{[...stats.modules].slice(0, 3).map(m => <span className="pmo-chip" key={m} title={m}>{m}</span>)}{stats.modules.size > 3 && <span className="pmo-chip">+{stats.modules.size - 3} more</span>}</div>
          </div>
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Requirements</span><span className="val">{stats.reqs}</span><span className="meta grn">{stats.reqDone} delivered</span></div>
            <div className="viz"><Spark data={stats.weeks.map(w => w.req)} color="#3b82f6" /><small>last 12 weeks</small></div>
          </div>
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Bugs</span><span className="val">{stats.bugs}</span><span className="meta red">{stats.bugsActive} still active</span></div>
            <div className="viz"><Spark data={stats.weeks.map(w => w.bug)} color="#ef4444" /><small>last 12 weeks</small></div>
          </div>
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Team</span><span className="val">{team.withWork} / {team.all.length}</span><span className="meta">people with assignments</span></div>
            <div className="viz"><div className="pmo-stack">
              {team.all.slice(0, 4).map(p => <Avatar key={p.name} name={p.name} />)}
              {team.all.length > 4 && <span className="pmo-av more">+{team.all.length - 4}</span>}
            </div></div>
          </div>
        </div>

        {/* status mix */}
        <section className="pmo-card span-5" aria-label="Status mix">
          <div className="pmo-card-head"><h2>Status mix</h2>{statusSel && <button className="pmo-link" onClick={() => setStatusSel('')}>Show all</button>}</div>
          <div className="pmo-donut">
            <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Items by status">
              {slices.map(({ s, d }) => (
                <path key={s.key} d={d} fill="none" stroke={s.color} strokeLinecap="butt"
                  strokeWidth={statusSel === s.key ? 22 : 16} opacity={statusSel && statusSel !== s.key ? 0.3 : 1}
                  onClick={() => setStatusSel(statusSel === s.key ? '' : s.key)}>
                  <title>{s.label}: {statusCounts[s.key]}</title>
                </path>
              ))}
              {!slices.length && <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--line)" strokeWidth="16" />}
              <text x={CX} y={CY + 3} textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--ink)" letterSpacing="-1">{statusSel ? statusCounts[statusSel] : donutTotal}</text>
              <text x={CX} y={CY + 19} textAnchor="middle" fontSize="10" fill="var(--ink-3)">{selLabel || 'total'}</text>
            </svg>
            <div className="pmo-legend">
              {STATUSES.map(s => (
                <button key={s.key} className={`${statusSel === s.key ? 'sel' : ''} ${statusCounts[s.key] ? '' : 'zero'}`}
                  onClick={() => setStatusSel(statusSel === s.key ? '' : s.key)} aria-pressed={statusSel === s.key}>
                  <i style={{ background: s.color }} />{s.label}<em>{statusCounts[s.key]}</em>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* intake */}
        <section className="pmo-card span-7" aria-label="Intake">
          <div className="pmo-card-head">
            <h2>Intake<span className="pmo-sub">· last 12 weeks</span></h2>
            <div className="pmo-key"><span><i style={{ background: 'var(--req)' }} />Requirements</span><span><i style={{ background: 'var(--bug)' }} />Bugs</span></div>
          </div>
          <IntakeChart weeks={stats.weeks} />
        </section>

        {/* team workload */}
        <section className="pmo-card span-12" aria-label="Team workload">
          <div className="pmo-card-head">
            <h2>Team workload<span className="pmo-sub">{team.all.length} people</span></h2>
            <select className="pmo-sel" value={sort} onChange={e => setSort(e.target.value as SortKey)} aria-label="Sort team">
              <option value="items">Most items</option><option value="active">Most active work</option>
              <option value="completion">Lowest completion</option><option value="name">Name A–Z</option>
            </select>
          </div>
          {team.all.length === 0 ? <div className="pmo-empty">No team members yet.</div> : (
            <div className="pmo-team">
              {team.all.map(p => {
                const [cls, lbl] = loadBadge(p.act);
                return (
                  <button key={p.name} className={`pmo-emp ${assignee === p.name ? 'sel' : ''}`} aria-pressed={assignee === p.name}
                    onClick={() => setAssignee(assignee === p.name ? '' : p.name)}>
                    <div className="pmo-emp-top">
                      <Avatar name={p.name} cls="sq" />
                      <div><b>{p.name}</b><small>Team member</small></div>
                      <span className={`pmo-load ${cls}`}>{lbl}</span>
                    </div>
                    <div className="pmo-seg" aria-hidden="true">
                      {GROUPS.map(g => p.byG[g.key] > 0 && <i key={g.key} style={{ flex: p.byG[g.key], background: g.color }} title={`${g.label}: ${p.byG[g.key]}`} />)}
                    </div>
                    <div className="pmo-nums">
                      <div><b>{p.total}</b><span>Total</span></div>
                      <div><b>{p.act}</b><span>Active</span></div>
                      <div><b>{p.done}</b><span>Done</span></div>
                      <div><b style={{ color: pctColor(p.pct) }}>{p.pct}%</b><span>Complete</span></div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* work items */}
        <section className="pmo-card span-12" aria-label="Work items">
          <div className="pmo-card-head">
            <h2>Work items<span className="pmo-sub">{typed.length}</span></h2>
            <div className="pmo-tools">
              <input className="pmo-search" type="search" placeholder="Search ID or title" value={q} onChange={e => setQ(e.target.value)} aria-label="Search work items" />
              <div className="pmo-seg-ctl" role="group" aria-label="Type">
                {([['all', 'All', data.length], ['req', 'Requirements', stats.reqs], ['bug', 'Bugs', stats.bugs]] as const).map(([k, l, c]) => (
                  <button key={k} aria-pressed={typeSel === k} onClick={() => setTypeSel(k)}>{l}<span className="cnt">{c}</span></button>
                ))}
              </div>
              <select className="pmo-sel" value={statusSel} onChange={e => setStatusSel(e.target.value)} aria-label="Status">
                <option value="">All statuses ({base.length})</option>
                {STATUSES.map(s => <option key={s.key} value={s.key} disabled={!statusCounts[s.key]}>{s.label} ({statusCounts[s.key]})</option>)}
              </select>
              <div className="pmo-seg-ctl" role="group" aria-label="View">
                <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
                <button aria-pressed={view === 'board'} onClick={() => setView('board')}>Board</button>
              </div>
            </div>
          </div>

          {typed.length === 0 ? <div className="pmo-empty">No work items match these filters.</div> : view === 'list' ? (
            <>
              <div className="pmo-list" role="list">
                {pageRows.map(r => (
                  <button key={r.id} role="listitem" className="pmo-row" onClick={e => open(r, e.currentTarget)}>
                    <span className="mono" style={{ color: 'var(--ink-2)' }}>{r.num}</span>
                    <span className="typ"><TypeIcon bug={r.isBug} /></span>
                    <span className="t" title={r.title}>{r.title}</span>
                    <span className="prod">{r.product}{r.module ? ` · ${r.module}` : ''}</span>
                    <span className="who">{r.assignee ? <><Avatar name={r.assignee} cls="mini" /><span>{r.assignee}</span></> : <span className="unas">Unassigned</span>}</span>
                    <StatusCell r={r} />
                    <span className="dt">{fmtDate(r.created)}</span>
                  </button>
                ))}
              </div>
              <div className="pmo-pg">
                <span>Showing {(page - 1) * PER + 1}–{Math.min(page * PER, typed.length)} of {typed.length}</span>
                {pages > 1 && (
                  <nav aria-label="Pagination">
                    <button disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page">‹</button>
                    {pageNumbers(page, pages).map((p, i) => p === '…' ? <span key={i} style={{ padding: '0 4px' }}>…</span> :
                      <button key={p} className={p === page ? 'cur' : ''} aria-current={p === page ? 'page' : undefined} onClick={() => setPage(p)}>{p}</button>)}
                    <button disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page">›</button>
                  </nav>
                )}
              </div>
            </>
          ) : (
            <div className="pmo-board">
              {GROUPS.map(g => {
                const col = typed.filter(r => r.group === g.key);
                return (
                  <div className="pmo-col" key={g.key}>
                    <h4><i style={{ background: g.color }} />{g.label}<span>{col.length}</span></h4>
                    {col.slice(0, 15).map(r => (
                      <button key={r.id} className="pmo-kc" onClick={e => open(r, e.currentTarget)}>
                        <div className="top"><span className="mono" style={{ color: 'var(--ink-2)' }}>{r.num}</span><TypeIcon bug={r.isBug} /></div>
                        <div className="ttl">{r.title}</div>
                        <div className="ft">
                          <span className="who" style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                            {r.assignee ? <><Avatar name={r.assignee} cls="mini" /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.assignee}</span></> : <i>Unassigned</i>}
                          </span>
                          <span>{fmtDate(r.created)}</span>
                        </div>
                      </button>
                    ))}
                    {col.length > 15 && <div className="pmo-more">+{col.length - 15} more</div>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* drawer */}
      {openRow && (
        <>
          <div className="pmo-scrim" onClick={closeDrawer} />
          <aside className="pmo-drawer pmo" role="dialog" aria-modal="true" aria-label={`${openRow.num} details`}>
            <div className="pmo-drawer-top">
              <span className="mono" style={{ color: 'var(--ink-2)' }}>{openRow.num}</span>
              <button className="btn icon" autoFocus onClick={closeDrawer} aria-label="Close"><X size={15} /></button>
            </div>
            <h3>{openRow.title}</h3>
            <dl>
              <dt>Status</dt><dd><StatusCell r={openRow} /></dd>
              <dt>Type</dt><dd style={{ display: 'flex', alignItems: 'center', gap: 6 }}><TypeIcon bug={openRow.isBug} />{openRow.isBug ? 'Bug' : 'Requirement'}</dd>
              <dt>Priority</dt><dd style={{ textTransform: 'capitalize' }}>{openRow.priority}</dd>
              <dt>Product</dt><dd>{openRow.product}</dd>
              <dt>Module</dt><dd>{openRow.module || '—'}</dd>
              <dt>Raised by</dt><dd>{openRow.raisedBy}</dd>
              <dt>Assigned to</dt><dd>{openRow.assignee || <i style={{ color: 'var(--ink-3)' }}>Unassigned</i>}</dd>
              <dt>Created</dt><dd>{fmtLong(openRow.created)}</dd>
            </dl>
            <button className="btn primary" style={{ marginTop: 18 }} onClick={() => navigate(`/workitems/${openRow.id}`)}>Open full details</button>
          </aside>
        </>
      )}
      {toastMsg && <div className="pmo-toast pmo" role="status">{toastMsg}</div>}
    </div>
  );
}
