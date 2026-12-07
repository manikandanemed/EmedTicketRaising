import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, API_BASE_URL, MarketingDashboardDto, MarketingDashboardMemberDto } from '../services/api';
import {
  AlertTriangle, RefreshCw, Clock, Filter, Users, Activity, BarChart3,
  ArrowUp, ArrowDown, ChevronsUpDown,
} from 'lucide-react';

/* ---------------------------------------------------------------- data hook */

export interface MarketingRange { from: string; to: string }
export type MarketingStatus = 'loading' | 'ready' | 'error' | 'unavailable';

/**
 * Fetches the PM marketing dashboard. A 404 (feature disabled) or 403 (not allowed)
 * becomes status "unavailable" so the caller can hide the Marketing tab entirely.
 */
export function useMarketingDashboard(range: MarketingRange) {
  const [data, setData] = useState<MarketingDashboardDto | null>(null);
  const [status, setStatus] = useState<MarketingStatus>('loading');
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setStatus('loading');
    try {
      const res = await api.getMarketingDashboard({ fromDate: range.from || undefined, toDate: range.to || undefined });
      if (id !== reqId.current) return; // a newer request superseded this one
      if (res.success) {
        setData(res.data);
        setError('');
        setStatus('ready');
        setUpdatedAt(new Date());
      } else {
        setError(res.message || 'Failed to load marketing dashboard');
        setStatus('error');
      }
    } catch (err: any) {
      if (id !== reqId.current) return;
      if (err?.status === 404 || err?.status === 403) { setStatus('unavailable'); return; }
      setError(err?.message || 'Failed to connect to API server');
      setStatus('error');
    }
  }, [range.from, range.to]);

  useEffect(() => { load(); }, [load]);

  return { data, status, error, updatedAt, reload: load };
}

/* ------------------------------------------------------------------ helpers */

const pad = (n: number) => String(n).padStart(2, '0');
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return toYmd(d); };

type PresetKey = 'today' | '7d' | '30d' | 'all';
const PRESETS: { key: PresetKey; label: string; range: () => MarketingRange }[] = [
  { key: 'today', label: 'Today',    range: () => ({ from: toYmd(new Date()), to: toYmd(new Date()) }) },
  { key: '7d',    label: '7 days',   range: () => ({ from: daysAgo(6),  to: toYmd(new Date()) }) },
  { key: '30d',   label: '30 days',  range: () => ({ from: daysAgo(29), to: toYmd(new Date()) }) },
  { key: 'all',   label: 'All time', range: () => ({ from: '', to: '' }) },
];

function activePreset(r: MarketingRange): PresetKey | null {
  return PRESETS.find(p => { const x = p.range(); return x.from === r.from && x.to === r.to; })?.key ?? null;
}

function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const fmt = (n: number) => n.toLocaleString();
const pct = (r: number) => `${(r * 100).toFixed(r > 0 && r < 0.1 ? 1 : 0)}%`;

const TEMP_COLORS: Record<string, string> = { hot: '#ef4444', warm: '#f59e0b', cold: '#38bdf8' };
const FALLBACK_COLORS = ['#8b7ad0', '#1baf7a', '#eb6834', '#0284c7', '#e87ba4', '#64748b'];
const LEADS_COLOR = '#8b7ad0';
const EMAILS_COLOR = '#1baf7a';

const mutedLabel: React.CSSProperties = {
  fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px',
};

/* ------------------------------------------------------------ small widgets */

function Skeleton({ h = 20, w = '100%', style }: { h?: number; w?: number | string; style?: React.CSSProperties }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

function Avatar({ name, picture, size = 32 }: { name: string; picture?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const base: React.CSSProperties = {
    width: size, height: size, borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'linear-gradient(135deg, var(--primary-dark), hsl(185,80%,40%))',
    fontSize: size * 0.38, fontWeight: 700, color: '#fff',
  };
  if (picture && !broken) {
    const src = /^(https?:|data:|blob:)/.test(picture) ? picture : `${API_BASE_URL}${picture}`;
    return <div style={base}><img src={src} alt="" onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>;
  }
  return <div style={base}>{(name || '?').charAt(0).toUpperCase()}</div>;
}

/** Horizontal bar list: one bar per row, scaled to the largest value. */
function BarList({ rows, color }: { rows: { label: string; value: number; color?: string }[]; color: string }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {rows.map((r, i) => (
        <div key={`${r.label}-${i}`} className="mk-bar-row">
          <span className="mk-bar-label" title={r.label}>{r.label}</span>
          <div className="mk-bar-track">
            <div className="mk-bar-fill" style={{ width: `${(r.value / max) * 100}%`, background: r.color || color }} />
          </div>
          <span className="mk-bar-value">{fmt(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

function Donut({ slices, size = 150 }: { slices: { label: string; value: number; color: string }[]; size?: number }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const stroke = 22;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap', justifyContent: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} role="img"
          aria-label={slices.map(s => `${s.label}: ${s.value}`).join(', ')}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-soft)" strokeWidth={stroke} />
          {total > 0 && slices.filter(s => s.value > 0).map(s => {
            const len = (s.value / total) * c;
            const el = (
              <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke}
                strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} />
            );
            acc += len;
            return el;
          })}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>{fmt(total)}</span>
          <span style={{ ...mutedLabel, fontSize: '0.62rem', marginTop: 4 }}>Leads</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {slices.map(s => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color, flexShrink: 0 }} />
            <span style={{ color: 'var(--text-secondary)' }}>{s.label}</span>
            <strong style={{ color: 'var(--text-primary)', marginLeft: 'auto', paddingLeft: 12 }}>
              {fmt(s.value)}{total > 0 && <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}> · {Math.round((s.value / total) * 100)}%</span>}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function Panel({ title, icon, right, children }: { title: string; icon?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="glass-panel dashboard-panel" style={{ marginBottom: 0 }}>
      <div className="section-header" style={{ marginBottom: 20, flexWrap: 'wrap', gap: 8 }}>
        <div className="section-title">{icon}{title}</div>
        {right}
      </div>
      {children}
    </div>
  );
}

const EmptyNote = ({ text }: { text: string }) => (
  <div style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>{text}</div>
);

/* --------------------------------------------------------------- team table */

type SortKey = 'name' | 'onBench' | 'hotLeads' | 'leadsPickedUp' | 'closedLeads' | 'customersWon' | 'emailsSent' | 'replies' | 'calls' | 'lastActivityAt';
const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'name', label: 'Member' },
  { key: 'onBench', label: 'On bench' },
  { key: 'hotLeads', label: 'Hot leads', numeric: true },
  { key: 'leadsPickedUp', label: 'Picked up', numeric: true },
  { key: 'closedLeads', label: 'Closed', numeric: true },
  { key: 'customersWon', label: 'Customers won', numeric: true },
  { key: 'emailsSent', label: 'Emails', numeric: true },
  { key: 'replies', label: 'Replies', numeric: true },
  { key: 'calls', label: 'Calls', numeric: true },
  { key: 'lastActivityAt', label: 'Last active' },
];

function sortMembers(list: MarketingDashboardMemberDto[], key: SortKey, dir: 'asc' | 'desc') {
  const mul = dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    let cmp: number;
    if (key === 'name') cmp = a.name.localeCompare(b.name);
    else if (key === 'onBench') cmp = Number(a.onBench) - Number(b.onBench);
    else if (key === 'lastActivityAt') {
      // Members with no activity always sink to the bottom, whichever direction is chosen.
      if (!a.lastActivityAt && !b.lastActivityAt) return a.name.localeCompare(b.name);
      if (!a.lastActivityAt) return 1;
      if (!b.lastActivityAt) return -1;
      cmp = new Date(a.lastActivityAt).getTime() - new Date(b.lastActivityAt).getTime();
    } else cmp = (a[key] as number) - (b[key] as number);
    return cmp * mul || a.name.localeCompare(b.name);
  });
}

function TeamTable({ members }: { members: MarketingDashboardMemberDto[] }) {
  const [sortKey, setSortKey] = useState<SortKey>('lastActivityAt');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const rows = useMemo(() => sortMembers(members, sortKey, dir), [members, sortKey, dir]);

  const toggle = (k: SortKey) => {
    if (k === sortKey) setDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(k); setDir(k === 'name' ? 'asc' : 'desc'); }
  };

  if (members.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '40px 20px' }}>
        <div className="empty-state-icon"><Users size={28} /></div>
        <h3>No marketing team members yet</h3>
      </div>
    );
  }

  return (
    <div className="table-container">
      <table className="custom-table">
        <thead>
          <tr>
            {COLUMNS.map(c => {
              const active = c.key === sortKey;
              const Icon = !active ? ChevronsUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th key={c.key} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  style={{ textAlign: c.numeric ? 'right' : 'left' }}>
                  <button type="button" onClick={() => toggle(c.key)} className="mk-sort-btn"
                    style={{ color: active ? 'var(--text-primary)' : undefined, flexDirection: c.numeric ? 'row-reverse' : 'row' }}>
                    {c.label}
                    <Icon size={12} style={{ opacity: active ? 1 : 0.4 }} />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(m => (
            <tr key={m.userId}>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar name={m.name} picture={m.profilePicture} />
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{m.name}</span>
                </div>
              </td>
              <td>
                <span className="badge" style={m.onBench
                  ? { background: 'rgba(245,158,11,0.14)', color: '#d97706' }
                  : { background: 'rgba(148,163,184,0.14)', color: 'var(--text-muted)' }}>
                  {m.onBench ? 'On bench' : 'Active'}
                </span>
              </td>
              <td style={{ textAlign: 'right', fontWeight: 600, color: m.hotLeads > 0 ? TEMP_COLORS.hot : 'var(--text-muted)' }}>{fmt(m.hotLeads)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(m.leadsPickedUp)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(m.closedLeads)}</td>
              <td style={{ textAlign: 'right', fontWeight: 700, color: m.customersWon > 0 ? 'var(--success)' : 'var(--text-muted)' }}>{fmt(m.customersWon)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(m.emailsSent)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(m.replies)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(m.calls)}</td>
              <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: '0.85rem' }}
                title={m.lastActivityAt ? new Date(m.lastActivityAt).toLocaleString() : undefined}>
                {relativeTime(m.lastActivityAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* --------------------------------------------------------------------- view */

export interface MarketingViewProps {
  range: MarketingRange;
  onRangeChange: (r: MarketingRange) => void;
  data: MarketingDashboardDto | null;
  status: MarketingStatus;
  error: string;
  updatedAt: Date | null;
  onReload: () => void;
}

export default function MarketingDashboard({ range, onRangeChange, data, status, error, updatedAt, onReload }: MarketingViewProps) {
  const preset = activePreset(range);
  const loading = status === 'loading';
  const showSkeleton = loading && !data;

  const kpis = data && [
    { label: 'Leads tracked',    value: fmt(data.leadsTracked),   color: 'var(--primary)' },
    { label: 'Waiting in queue', value: fmt(data.waitingInQueue), color: '#eda100' },
    { label: 'In progress',      value: fmt(data.inProgress),     color: '#0284c7' },
    { label: 'Customers won',    value: fmt(data.customersWon),   color: 'var(--success)' },
    { label: 'Emails sent',      value: fmt(data.emailsSent),     color: '#1baf7a' },
    { label: 'Replies',          value: fmt(data.replies),        color: '#8b5cf6' },
    { label: 'Reply rate',       value: pct(data.replyRate),      color: '#e87ba4' },
    { label: 'Calls',            value: fmt(data.calls),          color: '#eb6834' },
  ];
  const minis = data && [
    { label: 'Closed', value: data.closed },
    { label: 'Archived', value: data.archived },
    { label: 'Do not disturb', value: data.doNotDisturb },
    { label: 'Team size', value: data.teamSize },
  ];

  const tempSlices = (data?.byTemperature ?? []).map((t, i) => ({
    label: t.temperature, value: t.count,
    color: TEMP_COLORS[t.temperature.toLowerCase()] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length],
  }));
  const campaigns = data?.byCampaign ?? [];
  const campaignMax = Math.max(1, ...campaigns.flatMap(c => [c.leads, c.emails]));

  return (
    <div className="page-enter dashboard-page">
      <div className="page-header dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">MARKETING</span>
          <h1>Marketing overview</h1>
          <p>Lead pipeline, outreach activity and team performance.</p>
        </div>
        <div className="dashboard-heading-actions">
          {updatedAt && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <Clock size={13} />
              Updated {updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button className="btn btn-secondary" onClick={onReload} disabled={loading} style={{ gap: 8 }}>
            <RefreshCw size={16} className={loading ? 'spinner' : undefined} />
            Refresh
          </button>
        </div>
      </div>

      {/* Date range */}
      <div className="glass-panel dashboard-filters">
        <div className="dashboard-filter-title"><Filter size={15} color="var(--primary-hover)" />Period</div>

        <div className="dashboard-filter-field">
          <label>Range</label>
          <div className="tabs-container" role="group" aria-label="Date range presets">
            {PRESETS.map(p => (
              <button key={p.key} type="button" className={`tab-btn ${preset === p.key ? 'active' : ''}`}
                onClick={() => onRangeChange(p.range())}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="dashboard-filter-field dashboard-filter-date">
          <label>From</label>
          <input type="date" className="form-input" value={range.from} max={range.to || undefined}
            onChange={e => onRangeChange({ ...range, from: e.target.value })} style={{ height: 38, fontSize: '0.85rem' }} />
        </div>
        <div className="dashboard-filter-field dashboard-filter-date">
          <label>To</label>
          <input type="date" className="form-input" value={range.to} min={range.from || undefined}
            onChange={e => onRangeChange({ ...range, to: e.target.value })} style={{ height: 38, fontSize: '0.85rem' }} />
        </div>
        <div className="dashboard-filter-feedback" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', flexBasis: '100%' }}>
          Lead totals are current; only the email, reply, call and picked-up figures follow the selected range.
        </div>
      </div>

      {status === 'error' && (
        <div className="glass-panel" role="alert" style={{ padding: 20, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14, borderColor: 'rgba(239,68,68,0.25)', flexWrap: 'wrap' }}>
          <AlertTriangle size={22} color="var(--danger)" />
          <div style={{ flex: 1, minWidth: 200 }}>
            <strong style={{ color: 'var(--danger)' }}>Couldn't load marketing data</strong>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '2px 0 0' }}>{error}</p>
          </div>
          <button className="btn btn-secondary" onClick={onReload}>Retry</button>
        </div>
      )}

      {/* KPI cards */}
      <div className="dashboard-grid dashboard-kpi-grid" style={{ marginBottom: 16 }}>
        {showSkeleton
          ? Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="glass-panel dashboard-kpi-card" style={{ padding: 24, cursor: 'default' }}>
                <Skeleton h={12} w="55%" /><Skeleton h={28} w="40%" style={{ marginTop: 14 }} />
              </div>))
          : kpis?.map((k, i) => (
              <div key={k.label} className="glass-panel stat-card dashboard-kpi-card"
                style={{ animationDelay: `${i * 0.05}s`, cursor: 'default', opacity: loading ? 0.6 : 1, transition: 'opacity .2s' }}>
                <div className="stat-info">
                  <h3>{k.label}</h3>
                  <p style={{ color: k.color }}>{k.value}</p>
                </div>
              </div>
            ))}
      </div>

      {/* Secondary row */}
      <div className="mk-mini-grid">
        {showSkeleton || !minis
          ? Array.from({ length: 4 }, (_, i) => <div key={i} className="glass-panel mk-mini"><Skeleton h={22} w="50%" /></div>)
          : minis.map(m => (
              <div key={m.label} className="glass-panel mk-mini" style={{ opacity: loading ? 0.6 : 1 }}>
                <span style={mutedLabel}>{m.label}</span>
                <strong style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>{fmt(m.value)}</strong>
              </div>
            ))}
      </div>

      {/* Charts */}
      <div className="mk-chart-grid">
        <Panel title="Leads by stage" icon={<BarChart3 size={18} color="var(--primary-hover)" />}>
          {showSkeleton ? <Skeleton h={160} />
            : !data?.byStage.length ? <EmptyNote text="No leads yet" />
            : <BarList color={LEADS_COLOR} rows={data.byStage.map(s => ({ label: s.stage, value: s.count }))} />}
        </Panel>

        <Panel title="Leads by temperature" icon={<BarChart3 size={18} color="#ef4444" />}>
          {showSkeleton ? <Skeleton h={160} />
            : tempSlices.every(s => s.value === 0) ? <EmptyNote text="No leads yet" />
            : <Donut slices={tempSlices} />}
        </Panel>

        <Panel title="Leads by channel" icon={<BarChart3 size={18} color="var(--secondary)" />}>
          {showSkeleton ? <Skeleton h={160} />
            : !data?.byChannel.length ? <EmptyNote text="No channel data" />
            : <BarList color="#0284c7" rows={data.byChannel.map(c => ({ label: c.channel, value: c.count }))} />}
        </Panel>

        <Panel title="Campaigns" icon={<BarChart3 size={18} color="#1baf7a" />}
          right={!showSkeleton && campaigns.length > 0 && (
            <span style={{ display: 'flex', gap: 14, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              <span><i className="mk-dot" style={{ background: LEADS_COLOR }} />Leads</span>
              <span><i className="mk-dot" style={{ background: EMAILS_COLOR }} />Emails</span>
            </span>
          )}>
          {showSkeleton ? <Skeleton h={160} />
            : campaigns.length === 0 ? <EmptyNote text="No campaigns yet" />
            : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {campaigns.map((c, i) => (
                  <div key={`${c.campaign}-${i}`}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.campaign}>{c.campaign}</div>
                    {([['Leads', c.leads, LEADS_COLOR], ['Emails', c.emails, EMAILS_COLOR]] as const).map(([lbl, v, col]) => (
                      <div key={lbl} className="mk-bar-row" style={{ marginBottom: 3 }}>
                        <span className="mk-bar-label" style={{ width: 46, fontSize: '0.72rem' }}>{lbl}</span>
                        <div className="mk-bar-track"><div className="mk-bar-fill" style={{ width: `${(v / campaignMax) * 100}%`, background: col }} /></div>
                        <span className="mk-bar-value">{fmt(v)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
        </Panel>
      </div>

      {/* Team performance */}
      <div className="glass-panel dashboard-panel">
        <div className="section-header" style={{ marginBottom: 20, flexWrap: 'wrap', gap: 8 }}>
          <div className="section-title"><Users size={18} color="var(--secondary)" />Team performance</div>
          {data && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{data.members.length} members</span>}
        </div>
        {showSkeleton
          ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={36} />)}</div>
          : data ? <TeamTable members={data.members} /> : <EmptyNote text="No data" />}
      </div>

      {/* Recent activity */}
      <div className="glass-panel dashboard-panel">
        <div className="section-header" style={{ marginBottom: 16 }}>
          <div className="section-title"><Activity size={18} color="var(--primary-hover)" />Recent activity</div>
        </div>
        {showSkeleton
          ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} h={22} />)}</div>
          : !data?.recentActivity.length ? <EmptyNote text="No recent activity" />
          : (
            <ul className="mk-feed">
              {data.recentActivity.map((a, i) => (
                <li key={i}>
                  <span className="mk-feed-text">{a.text}</span>
                  <time dateTime={a.at} title={new Date(a.at).toLocaleString()} className="mk-feed-time">{relativeTime(a.at)}</time>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}
