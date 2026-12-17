import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  WorkItemDto,
  ModuleDto,
  ClientModuleDto,
  EmployeeDropdownDto,
  TEAM_MARKETING_VALUE,
  TEAM_MARKETING_NAME,
  isMarketingTeam,
  moduleDisplayName,
} from '../services/api';
import { normalizeWorkItemStatus } from '../services/workItemStatus';
import { fmtDMY } from '../utils/date';
import DateInput from './DateInput';
import { StatusSelect, AssigneeSelect } from './WorkItemInlineControls';
import { parseLabels } from './LabelCheckboxes';
import { ChevronRight, ChevronDown, ChevronsDownUp, ChevronsUpDown, Plus, AlertTriangle } from 'lucide-react';

/** What the create modal should be preselected with when a tree button opens it. */
export interface TreeAddPreset {
  moduleId?: number | null;
  clientModuleId?: number | null;
  clientId?: number | null;
  parentId?: number | null;
  workType?: string;
}

interface Props {
  items: WorkItemDto[];
  modules: ModuleDto[];
  clientModules: ClientModuleDto[];
  groupBy: 'module' | 'client';
  /** True when a server-side filter is active: modules with no matching items are then hidden. */
  hideEmptyGroups: boolean;
  loading: boolean;
  employees: EmployeeDropdownDto[];
  currentUserId?: number;
  currentUserName?: string;
  onStatusChange: (itemId: number, status: string) => void;
  onAssigneeChange: (itemId: number, assignee: number | '' | typeof TEAM_MARKETING_VALUE) => void;
  onDueDateChange: (itemId: number, date: string) => void;
  onOpenItem: (item: WorkItemDto) => void;
  onAdd: (preset: TreeAddPreset) => void;
  renderTypeIcon: (type?: string) => ReactNode;
}

type Chip = 'all' | 'bugs' | 'issues' | 'reqs' | 'mine' | 'late';
const CHIPS: { id: Chip; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'bugs', label: 'Bugs only' },
  { id: 'issues', label: 'Issues only' },
  { id: 'reqs', label: 'Requirements only' },
  { id: 'mine', label: 'Assigned to me' },
  { id: 'late', label: 'Running late' },
];

const OPEN_KEY = 'workItemTreeOpen';
const DONE = new Set(['completed', 'testing_completed', 'released', 'future_release']);
const TYPE_ORDER = ['epic', 'task', 'sub-task', 'functional requirements', 'design update', 'bug', 'issue'];

const typeOf = (w: WorkItemDto) => (w.workType || 'task').trim().toLowerCase();
const isDone = (w: WorkItemDto) => DONE.has(normalizeWorkItemStatus(w.status));
const isOpenType = (w: WorkItemDto, t: 'bug' | 'issue') => typeOf(w) === t && !isDone(w);
const typeRank = (w: WorkItemDto) => {
  const i = TYPE_ORDER.indexOf(typeOf(w));
  return i === -1 ? TYPE_ORDER.length : i;
};
const compareItems = (a: WorkItemDto, b: WorkItemDto) =>
  typeRank(a) - typeRank(b) || (a.workNumber || '').localeCompare(b.workNumber || '', undefined, { numeric: true });

const todayIso = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const isLate = (w: WorkItemDto, today: string) => !!w.dueDate && w.dueDate.substring(0, 10) < today && !isDone(w);

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const canHaveChildren = (w: WorkItemDto) => ['epic'].includes(typeOf(w));

interface Group {
  key: string;
  id: number | null;
  name: string;
  number?: string;
  clientId?: number | null;
  items: WorkItemDto[];
}

interface Row {
  item: WorkItemDto;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  dim: boolean;
  hint?: string;
  inside: number;
  insideBugs: number;
}

function loadOpen(): Record<string, boolean> {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export default function WorkItemTree(props: Props) {
  const {
    items, modules, clientModules, groupBy, hideEmptyGroups, loading, employees,
    currentUserId, currentUserName, onStatusChange, onAssigneeChange, onDueDateChange,
    onOpenItem, onAdd, renderTypeIcon,
  } = props;

  const [open, setOpen] = useState<Record<string, boolean>>(loadOpen);
  const [chip, setChip] = useState<Chip>('all');

  useEffect(() => {
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(open)); } catch { /* storage full / blocked */ }
  }, [open]);

  const today = todayIso();
  const byClient = groupBy === 'client';

  // ---- Level 1: groups -------------------------------------------------------
  const groups = useMemo<Group[]>(() => {
    const idOf = (w: WorkItemDto) => (byClient ? w.clientModuleId : w.moduleId) ?? null;
    const nameOf = (w: WorkItemDto) => (byClient ? w.clientModuleName : w.moduleName) || '';
    const map = new Map<number | null, Group>();
    const make = (id: number | null, name: string, number?: string, clientId?: number | null): Group => ({
      key: `m:${id ?? 'none'}`, id, name, number, clientId, items: [],
    });

    if (byClient) {
      clientModules.forEach((m) => map.set(m.id, make(m.id, m.name, m.clientModuleNumber, m.clientId)));
    } else {
      // Parents first, each followed by its sub-modules; sub-modules show "Parent › Sub".
      [...modules]
        .sort((a, b) => {
          const ka = a.parentModuleId ?? a.id, kb = b.parentModuleId ?? b.id;
          return ka !== kb ? ka - kb : (a.parentModuleId ? 1 : 0) - (b.parentModuleId ? 1 : 0) || a.id - b.id;
        })
        .forEach((m) => map.set(m.id, make(m.id, moduleDisplayName(m, modules), m.moduleNumber)));
    }
    items.forEach((w) => {
      const id = idOf(w);
      let g = map.get(id);
      if (!g) {
        g = id === null ? make(null, 'Unsorted') : make(id, nameOf(w) || `Module ${id}`);
        map.set(id, g);
      }
      if (byClient && g.clientId == null) g.clientId = w.clientId ?? null;
      g.items.push(w);
    });
    const list = [...map.values()].filter((g) => g.id !== null);
    const unsorted = map.get(null);
    if (unsorted && unsorted.items.length > 0) list.push(unsorted);
    return list;
  }, [items, modules, clientModules, byClient]);

  const matches = (w: WorkItemDto): boolean => {
    switch (chip) {
      case 'bugs': return typeOf(w) === 'bug';
      case 'issues': return typeOf(w) === 'issue';
      case 'reqs': return typeOf(w).includes('functional') || typeOf(w).includes('requirement');
      case 'mine':
        return (currentUserId != null && w.assignedToUserId === currentUserId) ||
          (!w.assignedToUserId && !!currentUserName && w.assignedTo === currentUserName);
      case 'late': return isLate(w, today);
      default: return true;
    }
  };

  // ---- Level 2+: rows per group ---------------------------------------------
  const built = useMemo(() => {
    const filtering = chip !== 'all';
    return groups.map((g) => {
      const inGroup = new Map(g.items.map((w) => [w.id, w]));
      const children = new Map<number, WorkItemDto[]>();
      const roots: WorkItemDto[] = [];
      g.items.forEach((w) => {
        if (w.parentId != null && inGroup.has(w.parentId) && w.parentId !== w.id) {
          const arr = children.get(w.parentId) || [];
          arr.push(w);
          children.set(w.parentId, arr);
        } else {
          roots.push(w);
        }
      });
      children.forEach((arr) => arr.sort(compareItems));
      roots.sort(compareItems);

      // Anything reachable only through a cycle never appears under a root: promote it so it is not lost.
      const reach = new Set<number>();
      const mark = (w: WorkItemDto) => {
        if (reach.has(w.id)) return;
        reach.add(w.id);
        (children.get(w.id) || []).forEach(mark);
      };
      roots.forEach(mark);
      g.items.filter((w) => !reach.has(w.id)).sort(compareItems).forEach((w) => {
        if (!reach.has(w.id)) { roots.push(w); mark(w); }
      });

      // descendants / open bugs below each item (cycle-safe)
      const statMemo = new Map<number, { n: number; bugs: number }>();
      const stats = (w: WorkItemDto, seen: Set<number>): { n: number; bugs: number } => {
        const hit = statMemo.get(w.id);
        if (hit) return hit;
        let n = 0, bugs = 0;
        seen.add(w.id);
        (children.get(w.id) || []).forEach((c) => {
          if (seen.has(c.id)) return;
          const s = stats(c, seen);
          n += 1 + s.n;
          bugs += (isOpenType(c, 'bug') ? 1 : 0) + s.bugs;
        });
        seen.delete(w.id);
        const out = { n, bugs };
        statMemo.set(w.id, out);
        return out;
      };

      // chip filter: matching items + their ancestors stay visible, ancestors are force-opened
      const visible = new Set<number>();
      const forced = new Set<number>();
      if (filtering) {
        g.items.filter(matches).forEach((w) => {
          visible.add(w.id);
          const seen = new Set<number>([w.id]);
          let p = w.parentId != null ? inGroup.get(w.parentId) : undefined;
          while (p && !seen.has(p.id)) {
            seen.add(p.id);
            visible.add(p.id);
            forced.add(p.id);
            p = p.parentId != null ? inGroup.get(p.parentId) : undefined;
          }
        });
      }

      const rows: Row[] = [];
      const walk = (w: WorkItemDto, depth: number, path: Set<number>) => {
        if (filtering && !visible.has(w.id)) return;
        const kids = (children.get(w.id) || []).filter((c) => !path.has(c.id) && (!filtering || visible.has(c.id)));
        const allKids = (children.get(w.id) || []).filter((c) => !path.has(c.id));
        const isOpen = forced.has(w.id) || open[`i:${w.id}`] === true;
        const s = stats(w, new Set());
        rows.push({
          item: w, depth, hasChildren: allKids.length > 0, expanded: isOpen && kids.length > 0,
          dim: filtering && !matches(w),
          hint: depth === 0 && w.parentId != null ? `under ${w.parentWorkNumber || `#${w.parentId}`}` : undefined,
          inside: s.n, insideBugs: s.bugs,
        });
        if (isOpen) {
          const next = new Set(path).add(w.id);
          kids.forEach((c) => walk(c, depth + 1, next));
        }
      };
      roots.forEach((r) => walk(r, 0, new Set()));

      const done = g.items.filter(isDone).length;
      return {
        group: g, rows, hasMatch: !filtering || visible.size > 0,
        total: g.items.length, done,
        bugs: g.items.filter((w) => isOpenType(w, 'bug')).length,
        issues: g.items.filter((w) => isOpenType(w, 'issue')).length,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, chip, open, today, currentUserId, currentUserName]);

  const shown = built.filter((b) => {
    if (chip !== 'all') return b.hasMatch && b.rows.length > 0;
    return !(hideEmptyGroups && b.total === 0);
  });

  const groupOpen = (b: (typeof built)[number]) => chip !== 'all' || open[b.group.key] !== false;
  const toggle = (key: string, current: boolean) => setOpen((o) => ({ ...o, [key]: !current }));

  const setAll = (value: boolean) => {
    const next: Record<string, boolean> = {};
    groups.forEach((g) => {
      next[g.key] = value;
      g.items.forEach((w) => { next[`i:${w.id}`] = value; });
    });
    setOpen(next);
  };
  const allOpen = groups.length > 0 && groups.every((g) => open[g.key] !== false && g.items.every((w) => open[`i:${w.id}`] === true));

  const addPreset = (g: Group): TreeAddPreset =>
    byClient ? { clientModuleId: g.id, clientId: g.clientId } : { moduleId: g.id };

  const addChild = (w: WorkItemDto, workType?: string) =>
    onAdd({
      parentId: w.id,
      workType,
      ...(byClient ? { clientModuleId: w.clientModuleId ?? null, clientId: w.clientId ?? null } : { moduleId: w.moduleId ?? null }),
    });

  return (
    <div className="pd-tree" aria-busy={loading}>
      <div className="pd-tree-toolbar">
        <div className="pd-tree-chips" role="group" aria-label="Quick filters">
          {CHIPS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`pd-tree-chip${chip === c.id ? ' active' : ''}`}
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button type="button" className="pd-btn pd-tree-expand" onClick={() => setAll(!allOpen)}>
          {allOpen ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
          <span>{allOpen ? 'Collapse all' : 'Expand all'}</span>
        </button>
      </div>

      <div className={`pd-tree-body${loading ? ' is-loading' : ''}`}>
        {shown.length === 0 && (
          <div className="pd-tree-nomatch">No work items match this quick filter.</div>
        )}
        {shown.map((b) => {
          const g = b.group;
          const isOpen = groupOpen(b);
          const pct = b.total ? Math.round((b.done / b.total) * 100) : 0;
          return (
            <section key={g.key} className="pd-tree-group">
              <div className="pd-tree-mod">
                <button
                  type="button"
                  className="pd-tree-twisty"
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${g.name}`}
                  onClick={() => toggle(g.key, isOpen)}
                >
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                <span className="pd-tree-mod-name" title={g.name}>{g.name}</span>
                {g.number && <span className="pd-tree-mod-num">{g.number}</span>}
                <span className="pd-tree-mod-meta">
                  <span>{plural(b.total, 'task')}</span>
                  {b.bugs > 0 && <span className="pd-tree-bad">· {plural(b.bugs, 'open bug')}</span>}
                  {b.issues > 0 && <span className="pd-tree-warn">· {plural(b.issues, 'open issue')}</span>}
                </span>
                <span className="pd-tree-progress" title={`${b.done} of ${b.total} done`}>
                  <span className="pd-tree-bar"><span style={{ width: `${pct}%` }} /></span>
                  <span className="pd-tree-pct">{pct}%</span>
                </span>
                {g.id !== null && (
                  <button type="button" className="pd-btn pd-tree-add" onClick={() => onAdd(addPreset(g))}>
                    <Plus size={13} /> Task
                  </button>
                )}
              </div>

              {isOpen && b.total === 0 && (
                <div className="pd-tree-empty">
                  <span>No tasks yet</span>
                  {g.id !== null && (
                    <button type="button" className="pd-btn pd-tree-add" onClick={() => onAdd(addPreset(g))}>
                      <Plus size={13} /> Task
                    </button>
                  )}
                </div>
              )}

              {isOpen && b.rows.map((r) => {
                const w = r.item;
                const t = typeOf(w);
                const late = isLate(w, today);
                const labels = parseLabels(w.labels);
                const assigneeText = isMarketingTeam(w) ? TEAM_MARKETING_NAME : w.assignedTo || 'Unassigned';
                const inside = r.inside > 0
                  ? `${r.inside} inside${r.insideBugs > 0 ? ` · ${plural(r.insideBugs, 'open bug')}` : ''}`
                  : '';
                return (
                  <div key={w.id} className={`pd-tree-row t-${t.replace(/[^a-z]+/g, '-')}${r.dim ? ' dim' : ''}`}>
                    <div className="pd-tree-main" style={{ paddingLeft: r.depth * 24 }}>
                      {r.hasChildren ? (
                        <button
                          type="button"
                          className="pd-tree-twisty"
                          aria-expanded={r.expanded}
                          aria-label={`${r.expanded ? 'Collapse' : 'Expand'} ${w.workNumber}`}
                          onClick={() => toggle(`i:${w.id}`, open[`i:${w.id}`] === true)}
                        >
                          {r.expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                      ) : (
                        <span className="pd-tree-twisty spacer" />
                      )}
                      <span className="pd-tree-icon">
                        {t === 'issue' ? <AlertTriangle size={15} fill="#FDE68A" color="#D97706" style={{ flexShrink: 0 }} /> : renderTypeIcon(w.workType)}
                      </span>
                      <div className="pd-tree-text">
                        <button type="button" className="pd-tree-title" title={w.title} onClick={() => onOpenItem(w)}>
                          {w.title}
                        </button>
                        <div className="pd-tree-sub">
                          <span className="pd-tree-code">{w.workNumber}</span>
                          {labels.map((l) => <span key={l} className="pd-tree-label">{l}</span>)}
                          {inside && <span>· {inside}</span>}
                          {r.hint && <span className="pd-tree-hint">· {r.hint}</span>}
                        </div>
                        <div className="pd-tree-sub pd-tree-sub2">
                          <span>{assigneeText}</span>
                          {w.dueDate && <span className={late ? 'pd-tree-bad' : ''}>· Due {fmtDMY(w.dueDate)}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="pd-tree-col pd-tree-status">
                      <StatusSelect item={w} onChange={onStatusChange} />
                    </div>
                    <div className="pd-tree-col pd-tree-assignee">
                      <AssigneeSelect item={w} employees={employees} onChange={onAssigneeChange} />
                    </div>
                    <div className={`pd-tree-col pd-tree-due pd-due${late ? ' late' : ''}`}>
                      <DateInput
                        className="form-input"
                        value={w.dueDate ? w.dueDate.substring(0, 10) : ''}
                        onChange={(e) => onDueDateChange(w.id, e.target.value)}
                        style={{ width: 128, minHeight: 0, whiteSpace: 'nowrap' }}
                      />
                    </div>
                    <div className="pd-tree-actions">
                      {t !== 'issue' && t !== 'bug' && (
                        <button
                          type="button"
                          className="pd-icon-btn"
                          title={`Add a work item under ${w.workNumber}`}
                          aria-label={`Add a work item under ${w.workNumber}`}
                          onClick={() => addChild(w)}
                        >
                          <Plus size={16} />
                        </button>
                      )}
                      {t !== 'issue' && t !== 'bug' && (
                        <button
                          type="button"
                          className="pd-icon-btn pd-tree-issue-btn"
                          title={`Raise an issue under ${w.workNumber}`}
                          aria-label={`Raise an issue under ${w.workNumber}`}
                          onClick={() => addChild(w, 'Issue')}
                        >
                          <AlertTriangle size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Placeholder shown while the first full load of the tree is running. */
export function WorkItemTreeSkeleton() {
  return (
    <div className="pd-tree" aria-busy="true" aria-label="Loading work items">
      {[0, 1, 2].map((g) => (
        <div key={g} className="pd-tree-group">
          <div className="pd-tree-mod"><span className="pd-tree-skel" style={{ width: 220, height: 16 }} /></div>
          {[0, 1, 2].map((r) => (
            <div key={r} className="pd-tree-row pd-tree-skel-row">
              <span className="pd-tree-skel" style={{ width: `${60 - r * 10}%`, height: 14 }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
