import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, FileText, Search, Users, X } from 'lucide-react';
import { EMPLOYEE_ROLE_LABEL } from '../services/roles';
import { useDebounce } from '../hooks/useDebounce';
import { NotificationList, PeopleList, PersonStat, wsApi, describeError, isWorkspaceDown } from './workspaceApi';
import { confirmLeave } from './leaveGuard';
import { PersonProfileDialog } from './ProfileDialog';
import { Avatar, EmptyState, ErrorState, Loading, roleLabel, timeAgo, useLoad } from './ui';

const ROLE_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'Employee', label: EMPLOYEE_ROLE_LABEL }, // the filter value stays "Employee"
  { key: 'ProductManager', label: 'Product Managers' },
  { key: 'Marketing', label: 'Marketing Team' },
];

/** The role-specific counts of a person card, rendered the same way for every role. */
const StatsLine: React.FC<{ stats?: PersonStat[] }> = ({ stats }) => {
  if (!stats || stats.length === 0) return null;
  return (
    <div className="ws-person-counts" aria-label="Stats">
      {stats.map(s => (
        <span key={s.key}>
          <b style={s.tone === 'warn' ? { color: 'var(--danger)' } : s.tone === 'good' ? { color: 'var(--success)' } : undefined}>{s.value}</b> {s.label}
        </span>
      ))}
    </div>
  );
};

// ---------- People panel ----------

const PeoplePanel: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState('all');
  const [search, setSearch] = useState('');
  const [profileId, setProfileId] = useState<number | null>(null);
  const debounced = useDebounce(search, 250);
  const location = useLocation();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // the count on the button, loaded once and kept fresh whenever the panel is opened
  const total = useLoad<PeopleList>(() => wsApi.listPeople(), []);
  const people = useLoad<PeopleList>(
    () => (open ? wsApi.listPeople({ role: role === 'all' ? undefined : role, search: debounced }) : Promise.resolve(total.data ?? { totalCount: 0, roleCounts: {}, items: [] })),
    [open, role, debounced],
  );
  // campaign mails are only needed for the Marketing profile dialog, so load them when a profile is opened
  const mails = useLoad(() => (profileId !== null ? wsApi.listCampaigns() : Promise.resolve(null)), [profileId !== null]);

  // closes on navigation, Esc and an outside click
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && profileId === null) setOpen(false); };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (profileId !== null || document.querySelector('.ws-modal')) return; // a profile dialog is open on top
      if (panelRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open, profileId]);

  const count = total.data?.totalCount;
  const roleCounts = people.data?.roleCounts ?? total.data?.roleCounts ?? {};

  return (
    <>
      <button
        ref={buttonRef}
        className={`ws-nav-btn ${open ? 'active' : ''}`}
        onClick={() => { setOpen(o => !o); if (!open) total.reload(); }}
        aria-expanded={open}
        aria-controls="ws-people-panel"
      >
        <Users size={16} />
        <span className="ws-nav-btn-label">People</span>
        {count !== undefined && <span className="ws-nav-count">{count}</span>}
        <ChevronDown size={14} className={`ws-chevron ${open ? 'open' : ''}`} />
      </button>

      {open && (
        <>
          <div className="ws-dim" aria-hidden="true" />
          <div className="ws-people-panel" id="ws-people-panel" ref={panelRef} role="region" aria-label="People">
            <div className="ws-people-head">
              <div className="ws-people-search">
                <Search size={15} />
                <input
                  autoFocus
                  className="form-input"
                  placeholder="Search by name or role"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  aria-label="Search people"
                />
              </div>
              <div className="ws-people-tabs" role="tablist">
                {ROLE_TABS.map(t => (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={role === t.key}
                    className={`ws-chip ${role === t.key ? 'active' : ''}`}
                    onClick={() => setRole(t.key)}
                  >
                    {t.label} <span className="ws-chip-count">{roleCounts[t.key] ?? 0}</span>
                  </button>
                ))}
              </div>
              <button className="btn btn-ghost ws-people-close" onClick={() => setOpen(false)}><X size={14} /> Close</button>
            </div>

            <div className="ws-people-body">
              {people.loading ? <Loading compact label="Loading people..." />
                : people.error ? <ErrorState compact workspaceCall error={people.error} onRetry={people.reload} />
                : (people.data?.items.length ?? 0) === 0 ? <EmptyState title="Nobody matches" text="Try another name or role." />
                : (
                  <div className="ws-people-grid">
                    {people.data!.items.map(p => (
                      <button key={p.id} className="ws-person-card" onClick={() => setProfileId(p.id)}>
                        <Avatar name={p.name} size={40} picture={p.profilePicture} />
                        <div className="ws-person-info">
                          <strong>{p.name}</strong>
                          <span className="ws-muted">{roleLabel(p.role, p.roleLabel)}</span>
                          <StatsLine stats={p.stats} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </>
      )}

      {profileId !== null && (
        <PersonProfileDialog id={profileId} mails={mails.data?.items ?? []} onClose={() => setProfileId(null)} />
      )}
    </>
  );
};

// ---------- Notification bell ----------

const POLL_MS = 60_000;

const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NotificationList | null>(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false); // 404 / 503: workspace off or not ready
  const [freshIds, setFreshIds] = useState<Set<number>>(new Set());
  const wrapRef = useRef<HTMLDivElement>(null);

  const fetchList = async () => {
    try {
      const result = await wsApi.notifications();
      setList(result);
      setUnread(result.unreadCount);
      setError(null);
      setUnavailable(false);
      return result;
    } catch (e) {
      if (isWorkspaceDown(e)) { setUnavailable(true); setUnread(0); setError(null); }
      else setError(describeError(e));
      return null;
    }
  };

  // poll every 60 seconds (not while the tab is hidden)
  useEffect(() => {
    fetchList();
    const timer = setInterval(() => { if (!document.hidden) fetchList(); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) fetchList(); }; // catch up right away when the tab comes back
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: MouseEvent) => { if (!wrapRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    const result = await fetchList();
    if (result && result.unreadCount > 0) {
      setFreshIds(new Set(result.items.filter(i => !i.isRead).map(i => i.id))); // keep them highlighted while the list is open
      try { await wsApi.readAllNotifications(); setUnread(0); } catch { /* stays unread; shown again next time */ }
    } else setFreshIds(new Set());
  };

  return (
    <div className="ws-bell" ref={wrapRef}>
      <button className="ws-icon-btn" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        <Bell size={16} />
        {!unavailable && unread > 0 && <span className="ws-bell-badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="ws-bell-menu" role="menu">
          <div className="ws-bell-head">Notifications</div>
          {unavailable ? (
            <div className="ws-bell-empty">Notifications unavailable</div>
          ) : (<>
          {error && <div className="ws-bell-error">{error}</div>}
          {!list ? (error ? null : <Loading compact />) : list.items.length === 0 ? (
            <div className="ws-bell-empty">You're all caught up</div>
          ) : (
            <ul>
              {list.items.map(n => (
                <li key={n.id}>
                  <button
                    className={`ws-bell-item ${freshIds.has(n.id) ? 'fresh' : ''}`}
                    onClick={() => { if (n.link && !confirmLeave()) return; setOpen(false); if (n.link) navigate(n.link); }}
                  >
                    <span style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      {n.type === 'note_assigned' && <FileText size={14} style={{ flexShrink: 0, marginTop: 2, color: 'var(--primary)' }} aria-hidden="true" />}
                      <span>{n.message}</span>
                    </span>
                    <span className="ws-muted ws-small">{timeAgo(n.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          </>)}
        </div>
      )}
    </div>
  );
};

export default function NavbarItems() {
  return (
    <>
      <PeoplePanel />
      <NotificationBell />
    </>
  );
}
