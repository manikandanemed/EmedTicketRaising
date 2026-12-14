import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import {
  Loader2,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Pencil
} from 'lucide-react';
import { api, EmployeeDashboardResponseDto, WorkItemDto, EmployeeDropdownDto } from '../services/api';
import { normalizeWorkItemStatus } from '../services/workItemStatus';
import { useDebounce } from '../hooks/useDebounce';
import { fmtDMY } from '../utils/date';
import DateInput from '../components/DateInput';
import { Ring } from './PmOverview';
import './pmOverview.css';

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [summary, setSummary] = useState<EmployeeDashboardResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [employees, setEmployees] = useState<EmployeeDropdownDto[]>([]);

  // Work Items table state
  const [myWorkItems, setMyWorkItems] = useState<WorkItemDto[]>([]);
  const [myWorkItemsTotalPages, setMyWorkItemsTotalPages] = useState(1);
  const [myWorkItemsTotalCount, setMyWorkItemsTotalCount] = useState(0);
  const [myWorkItemsPage, setMyWorkItemsPage] = useState(1);
  const [myWorkItemsLoading, setMyWorkItemsLoading] = useState(false);
  const [workItemsSearch, setWorkItemsSearch] = useState('');
  const [workItemsStatus, setWorkItemsStatus] = useState('all');
  const [workItemsFromDueDate, setWorkItemsFromDueDate] = useState('');
  const [workItemsToDueDate, setWorkItemsToDueDate] = useState('');
  const MY_WORKITEMS_PAGE_SIZE = 10;
  const debouncedWorkItemsSearch = useDebounce(workItemsSearch, 400);
  const hasWorkItemFilters = !!(workItemsSearch || workItemsStatus !== 'all' || workItemsFromDueDate || workItemsToDueDate);
  const clearWorkItemFilters = () => {
    setWorkItemsSearch('');
    setWorkItemsStatus('all');
    setWorkItemsFromDueDate('');
    setWorkItemsToDueDate('');
  };

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const res = await api.getEmployeeDashboard();
      if (res.success) {
        setSummary(res.data);
        setError('');
        setLastUpdatedAt(new Date());
      } else {
        setError(res.message || 'Failed to fetch dashboard summary');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to connect to API server');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await api.getEmployeesDropdown();
      if (res.success) setEmployees(res.data);
    } catch (err) {
      console.error('Failed to fetch employees', err);
    }
  };

  useEffect(() => { fetchSummary(); fetchEmployees(); }, []);

  // Fetch employee work items (paginated + filtered)
  const fetchMyWorkItems = async () => {
    setMyWorkItemsLoading(true);
    try {
      const res = await api.getEmployeeWorkItems({
        page: myWorkItemsPage,
        pageSize: MY_WORKITEMS_PAGE_SIZE,
        search: workItemsSearch || undefined,
        status: workItemsStatus !== 'all' ? workItemsStatus : undefined,
        fromDueDate: workItemsFromDueDate || undefined,
        toDueDate: workItemsToDueDate || undefined,
      });
      if (res.success) {
        setMyWorkItems(res.data.items);
        setMyWorkItemsTotalPages(res.data.totalPages);
        setMyWorkItemsTotalCount(res.data.totalCount);
      }
    } catch (err: any) {
      console.error('Failed to fetch employee work items:', err);
    } finally {
      setMyWorkItemsLoading(false);
    }
  };

  // Reset page when filters change
  useEffect(() => { setMyWorkItemsPage(1); }, [debouncedWorkItemsSearch, workItemsStatus, workItemsFromDueDate, workItemsToDueDate]);

  // Re-fetch work items when page/filters change
  const myWorkItemsFirstRender = React.useRef(true);
  useEffect(() => {
    if (myWorkItemsFirstRender.current) { myWorkItemsFirstRender.current = false; fetchMyWorkItems(); return; }
    fetchMyWorkItems();
  }, [myWorkItemsPage, debouncedWorkItemsSearch, workItemsStatus, workItemsFromDueDate, workItemsToDueDate]);

  const handleStatusChange = async (workItemId: number, status: string) => {
    try {
      await api.updateWorkItemStatus(workItemId, status);
      fetchMyWorkItems();
      fetchSummary();
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const handleAssigneeChange = async (workItemId: number, userId: string) => {
    try {
      await api.reassignWorkItem(workItemId, userId ? parseInt(userId) : null);
      fetchMyWorkItems();
    } catch (err) {
      console.error('Failed to reassign', err);
    }
  };

  const handleDueDateChange = async (workItemId: number, dueDate: string) => {
    try {
      await api.updateWorkItemDueDate(workItemId, dueDate || null);
      fetchMyWorkItems();
    } catch (err) {
      console.error('Failed to update due date', err);
    }
  };

  // Inline title editing
  const [editingTitleId, setEditingTitleId] = useState<number | null>(null);
  const [editingTitleValue, setEditingTitleValue] = useState('');

  const startEditTitle = (item: WorkItemDto) => {
    setEditingTitleId(item.id);
    setEditingTitleValue(item.title);
  };

  const cancelEditTitle = () => {
    setEditingTitleId(null);
    setEditingTitleValue('');
  };

  const saveTitle = async (workItemId: number) => {
    const trimmed = editingTitleValue.trim();
    if (!trimmed) { cancelEditTitle(); return; }
    try {
      await api.updateWorkItem(workItemId, { title: trimmed });
      setEditingTitleId(null);
      fetchMyWorkItems();
    } catch (err) {
      console.error('Failed to update title', err);
    }
  };

  if (loading && !summary) {
    return (
      <div className="loading-center">
        <Loader2 className="spinner" size={28} color="var(--primary)" />
        <span>Loading your dashboard...</span>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', gap: '16px', alignItems: 'flex-start', borderColor: 'rgba(239,68,68,0.25)' }}>
        <AlertTriangle size={24} color="var(--danger)" />
        <div>
          <h3 style={{ color: 'var(--danger)', marginBottom: '4px' }}>Error loading Dashboard</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{error || 'No data returned.'}</p>
          <button className="btn btn-secondary" onClick={fetchSummary} style={{ marginTop: '12px' }}>
            Retry Fetch
          </button>
        </div>
      </div>
    );
  }

  const { totalAssigned, totalProjects, statusCounts, assignedProjects } = summary;

  const slices = [
    { label: 'Assigned',            value: statusCounts.assigned,              color: '#0ea5a4' },
    { label: 'In progress',         value: statusCounts.inProgress,            color: '#f59e0b' },
    { label: 'Open',                value: statusCounts.open,                  color: '#ef4444' },
    { label: 'Re-open',             value: statusCounts.reopen,                color: '#0b7285' },
    { label: 'Testing in-progress', value: statusCounts.testingInProgress || 0, color: '#fb923c' },
    { label: 'Fixed',               value: statusCounts.fixed,                 color: '#22a06b' },
    { label: 'Testing completed',   value: statusCounts.testingCompleted || 0, color: '#4cc38a' },
    { label: 'Completed',           value: statusCounts.completed,             color: '#15803d' },
    { label: 'Released',            value: (statusCounts.released || 0) + (statusCounts.closed || 0), color: '#6d5df5' },
  ];
  const bugs = statusCounts.bugs || 0;
  const doneCount = statusCounts.fixed + (statusCounts.testingCompleted || 0) + statusCounts.completed + (statusCounts.released || 0) + (statusCounts.closed || 0);
  const activeCount = statusCounts.assigned + statusCounts.inProgress + statusCounts.open + statusCounts.reopen + (statusCounts.testingInProgress || 0);
  const pct = totalAssigned ? Math.min(100, Math.round((doneCount / totalAssigned) * 100)) : 0;
  const verdict = pct >= 85 ? 'On track' : pct >= 65 ? 'Steady' : totalAssigned ? 'Needs attention' : 'All clear';
  const sliceTotal = slices.reduce((a, s) => a + s.value, 0);
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name || '').split(' ')[0] || 'there';

  const CX = 75, CY = 75, R = 59;
  let acc = -Math.PI / 2;
  const arcs = slices.filter(s => s.value > 0).map(s => {
    const a0 = acc, sweep = (s.value / sliceTotal) * Math.PI * 2; acc += sweep;
    const a1 = a0 + Math.min(sweep, Math.PI * 2 - 0.001);
    const pt = (a: number) => [CX + R * Math.cos(a), CY + R * Math.sin(a)];
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
    return { s, d: `M${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}` };
  });

  const statusColors: Record<string, string> = {
    todo: '#8b889c', pending: '#8b889c', assigned: '#0ea5a4', open: '#ef4444', reopened: '#0b7285', reopen: '#0b7285',
    in_progress: '#f59e0b', testing_in_progress: '#fb923c', future_release: '#7dd3d1', fixed: '#22a06b',
    testing_completed: '#4cc38a', completed: '#15803d', closed: '#6d5df5', released: '#6d5df5',
  };

  return (
    <div className="pmo">
      <div className="pmo-head">
        <div>
          <h1>{greet}, {firstName}</h1>
          <p><b>{activeCount}</b> active items and <b>{bugs}</b> bugs across <b>{totalProjects}</b> products.</p>
        </div>
        <div className="pmo-head-actions">
          {lastUpdatedAt && <span className="pmo-live"><i />Updated {lastUpdatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
          <button className="btn" onClick={() => { fetchSummary(); fetchMyWorkItems(); }}><RefreshCw size={14} />Refresh</button>
          <button className="btn primary" onClick={() => navigate('/my-works')}>My Works<ArrowRight size={14} /></button>
        </div>
      </div>

      <div className="pmo-grid">
        <section className="pmo-card pmo-hero span-4" aria-label="My progress">
          <div className="pmo-hero-top">
            <Ring pct={pct} />
            <div>
              <div className="pmo-eyebrow">MY PROGRESS</div>
              <h3>{verdict}</h3>
              <p>{pct}% of {totalAssigned} assigned items are resolved or released.</p>
            </div>
          </div>
          <div className="pmo-mini">
            <div><b>{activeCount}</b><span>Active</span></div>
            <div><b>{statusCounts.open + statusCounts.reopen}</b><span>Open / Re-open</span></div>
            <div><b>{doneCount}</b><span>Done</span></div>
          </div>
        </section>

        <div className="pmo-kpis span-8">
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Assigned to me</span><span className="val">{totalAssigned}</span><span className="meta">{statusCounts.assigned} not started</span></div>
            <div className="viz pmo-chips"><span className="pmo-chip">{statusCounts.inProgress} in progress</span><span className="pmo-chip">{statusCounts.fixed} fixed</span></div>
          </div>
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Products</span><span className="val">{totalProjects}</span><span className="meta">assigned to you</span></div>
            <div className="viz pmo-chips">{assignedProjects.slice(0, 2).map(p => <span className="pmo-chip" key={p.projectId} title={p.projectName}>{p.projectName}</span>)}{assignedProjects.length > 2 && <span className="pmo-chip">+{assignedProjects.length - 2} more</span>}</div>
          </div>
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Bugs</span><span className="val">{bugs}</span><span className="meta red">{statusCounts.open + statusCounts.reopen} open / re-open</span></div>
            <div className="viz pmo-chips"><span className="pmo-chip">{statusCounts.testingInProgress || 0} in testing</span></div>
          </div>
          <div className="pmo-card pmo-kpi">
            <div className="txt"><span className="lbl">Completed</span><span className="val">{doneCount}</span><span className="meta grn">{pct}% of my work</span></div>
            <div className="viz pmo-chips"><span className="pmo-chip">{(statusCounts.released || 0) + (statusCounts.closed || 0)} released</span></div>
          </div>
        </div>

        <section className="pmo-card span-5" aria-label="Status mix">
          <div className="pmo-card-head"><h2>Status mix</h2></div>
          <div className="pmo-donut">
            <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="My items by status">
              {arcs.map(({ s, d }) => <path key={s.label} d={d} fill="none" stroke={s.color} strokeWidth="16" style={{ cursor: 'default' }}><title>{s.label}: {s.value}</title></path>)}
              {!arcs.length && <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--line)" strokeWidth="16" />}
              <text x={CX} y={CY + 3} textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--ink)" letterSpacing="-1">{sliceTotal}</text>
              <text x={CX} y={CY + 19} textAnchor="middle" fontSize="10" fill="var(--ink-3)">total</text>
            </svg>
            <div className="pmo-legend">
              {slices.map(s => (
                <button key={s.label} type="button" tabIndex={-1} className={s.value ? '' : 'zero'} style={{ cursor: 'default' }}>
                  <i style={{ background: s.color }} />{s.label}<em>{s.value}</em>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="pmo-card span-7" aria-label="My products">
          <div className="pmo-card-head"><h2>My products<span className="pmo-sub">{totalProjects} assigned</span></h2></div>
          {assignedProjects.length === 0 ? (
            <div className="pmo-empty">No products assigned yet. Products you're assigned to will appear here.</div>
          ) : (
            <div className="pmo-team">
              {assignedProjects.map(p => (
                <button key={p.projectId} type="button" className="pmo-emp" onClick={() => navigate('/products')}>
                  <div className="pmo-emp-top">
                    <span className="pmo-av sq" style={{ background: '#5b4cf0' }}>{p.projectName.slice(0, 2).toUpperCase()}</span>
                    <div><b title={p.projectName}>{p.projectName}</b><small>Open product</small></div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="pmo-card span-12" aria-label="Work items">
          <div className="pmo-card-head">
            <h2>All work items of my products<span className="pmo-sub">{myWorkItemsTotalCount} items</span>
              {myWorkItemsLoading && <Loader2 size={14} className="spin" style={{ marginLeft: 8, verticalAlign: 'middle', color: 'var(--accent)' }} />}</h2>
            <div className="pmo-tools">
              <input className="pmo-search" style={{ width: 230 }} placeholder="Search title or USE-BUG-001…" aria-label="Search work items"
                value={workItemsSearch} onChange={e => setWorkItemsSearch(e.target.value)} />
              <select className="pmo-sel" value={workItemsStatus} onChange={e => setWorkItemsStatus(e.target.value)} aria-label="Status">
                <option value="all">All statuses</option>
                <option value="todo">To Do</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="reopened">Reopened</option>
                <option value="future_release">Future Release</option>
                <option value="fixed">Fixed</option>
                <option value="completed">Completed</option>
                <option value="closed">Closed</option>
              </select>
              <span className="pmo-date">
                <DateInput aria-label="From due date" value={workItemsFromDueDate} max={workItemsToDueDate || undefined} onChange={e => setWorkItemsFromDueDate(e.target.value)} />
                <span style={{ color: 'var(--ink-3)' }}>to</span>
                <DateInput aria-label="To due date" value={workItemsToDueDate} min={workItemsFromDueDate || undefined} onChange={e => setWorkItemsToDueDate(e.target.value)} />
              </span>
              {hasWorkItemFilters && <button className="pmo-link" onClick={clearWorkItemFilters}>Clear</button>}
            </div>
          </div>

          {myWorkItems.length === 0 ? (
            <div className="pmo-empty">{myWorkItemsLoading ? 'Loading…' : 'No work items found matching your filters.'}</div>
          ) : (
            <div className="pmo-tbl-wrap">
              <table className="pmo-tbl">
                <thead>
                  <tr>
                    <th>Work ID</th><th>Title</th><th>Client</th><th>Product</th><th>Module</th><th>Type</th><th>Issue type</th>
                    <th>Severity</th><th>Priority</th><th>Team</th><th>Raised by</th><th>Assigned to</th><th>Status</th><th>Created</th><th>Due date</th>
                  </tr>
                </thead>
                <tbody>
                  {myWorkItems.map(item => {
                    const col = statusColors[item.status?.toLowerCase()] || 'var(--ink-3)';
                    return (
                      <tr key={item.id}>
                        <td className="id" onClick={() => navigate(`/workitems/${item.workNumber || item.id}`)} title="Click to view details">{item.workNumber}</td>
                        <td className="ttl">
                          {editingTitleId === item.id ? (
                            <input type="text" className="pmo-search" style={{ width: '100%', minWidth: 160 }} value={editingTitleValue} autoFocus
                              onChange={e => setEditingTitleValue(e.target.value)} onBlur={() => saveTitle(item.id)}
                              onKeyDown={e => { if (e.key === 'Enter') saveTitle(item.id); if (e.key === 'Escape') cancelEditTitle(); }} />
                          ) : (
                            <span onClick={() => startEditTitle(item)} title="Click to edit title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                              {item.title}<Pencil size={12} style={{ color: 'var(--ink-3)', flexShrink: 0 }} />
                            </span>
                          )}
                        </td>
                        <td>{item.clientName || '-'}</td>
                        <td className="mut">{item.productName || item.projectName || '-'}</td>
                        <td>{item.moduleName || '-'}</td>
                        <td className="mut">{item.workType || '-'}</td>
                        <td>{item.issueType || '-'}</td>
                        <td>{item.severity || '-'}</td>
                        <td style={{ textTransform: 'capitalize' }}>{item.priority || '-'}</td>
                        <td>{item.team || '-'}</td>
                        <td>{item.createdBy || '-'}</td>
                        <td>
                          <select className="pmo-sel" value={item.assignedToUserId?.toString() || ''} onChange={e => handleAssigneeChange(item.id, e.target.value)} aria-label="Assignee" style={{ height: 28, minWidth: 120 }}>
                            <option value="">Unassigned</option>
                            {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                          </select>
                        </td>
                        <td>
                          <select className="pmo-sel pmo-stsel" value={normalizeWorkItemStatus(item.status)} onChange={e => handleStatusChange(item.id, e.target.value)} aria-label="Status"
                            style={{ color: col, borderColor: col }}>
                            <option value="assigned">Assigned</option>
                            <option value="open">Open</option>
                            <option value="reopened">Reopened</option>
                            <option value="in_progress">In-progress</option>
                            <option value="future_release">Future release</option>
                            <option value="fixed">Fixed</option>
                            <option value="completed">Completed</option>
                            <option value="closed">Closed</option>
                          </select>
                        </td>
                        <td className="mut">{fmtDMY(new Date(item.createdAt))}</td>
                        <td>
                          <DateInput className="pmo-dt" value={item.dueDate ? item.dueDate.split('T')[0] : ''} onChange={e => handleDueDateChange(item.id, e.target.value)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {myWorkItemsTotalCount > 0 && (
            <div className="pmo-pg">
              <span>Showing {(myWorkItemsPage - 1) * MY_WORKITEMS_PAGE_SIZE + 1}–{Math.min(myWorkItemsPage * MY_WORKITEMS_PAGE_SIZE, myWorkItemsTotalCount)} of {myWorkItemsTotalCount}</span>
              {myWorkItemsTotalPages > 1 && (
                <nav aria-label="Pagination">
                  <button onClick={() => setMyWorkItemsPage(1)} disabled={myWorkItemsPage === 1} aria-label="First page"><ChevronsLeft size={14} /></button>
                  <button onClick={() => setMyWorkItemsPage(p => Math.max(p - 1, 1))} disabled={myWorkItemsPage === 1} aria-label="Previous page"><ChevronLeft size={14} /></button>
                  {getPageNumbers(myWorkItemsPage, myWorkItemsTotalPages).map((p, idx) =>
                    p === 'ellipsis' ? <span key={`e${idx}`}>…</span>
                      : <button key={p} className={p === myWorkItemsPage ? 'cur' : ''} onClick={() => setMyWorkItemsPage(p)}>{p}</button>)}
                  <button onClick={() => setMyWorkItemsPage(p => Math.min(p + 1, myWorkItemsTotalPages))} disabled={myWorkItemsPage === myWorkItemsTotalPages} aria-label="Next page"><ChevronRight size={14} /></button>
                  <button onClick={() => setMyWorkItemsPage(myWorkItemsTotalPages)} disabled={myWorkItemsPage === myWorkItemsTotalPages} aria-label="Last page"><ChevronsRight size={14} /></button>
                </nav>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const getPageNumbers = (current: number, total: number): (number | 'ellipsis')[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
};
