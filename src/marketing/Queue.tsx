import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, UserPlus } from 'lucide-react';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import { ApiError, LeadDetail, LeadImport, LeadImportResult, LeadSummary, mk } from './marketingApi';
import { useLookups } from './lookupsContext';
import { refreshCounts } from './counts';
import { ago, showError, useLoad } from './helpers';
import { ConfirmDlg, DndBadge, DndDlg, DndIcon, DndNotice, Dlg, ErrorBox, HistoryItem, ImportedData, Loading, ScoreBar, Spinner, StagePill } from './ui';
import { AddLeadDlg } from './AddLeadDlg';
import { ImportHistory } from './ImportHistory';
import DateInput from '../components/DateInput';

type SortKey = 'name' | 'score' | 'emails' | 'created' | 'lastContact';
const SORTABLE: { key?: SortKey; label: string }[] = [
  { key: 'name', label: 'Lead' }, { label: 'Campaign' }, { label: 'Channel' }, { key: 'score', label: 'Score' },
  { label: 'Status' }, { key: 'emails', label: 'Emails' }, { key: 'created', label: 'Waiting' },
];

/** Current month plus the previous 12, newest first. value = yyyy-MM, label = "November 2026". */
export function monthOptions(): { value: string; label: string }[] {
  const now = new Date();
  return Array.from({ length: 13 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return {
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    };
  });
}

export const ArchiveIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" /></svg>
);

export default function Queue() {
  const lookups = useLookups();
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('');
  const [campaign, setCampaign] = useState('');
  const [temperature, setTemperature] = useState('');
  const [stage, setStage] = useState('');
  const [month, setMonth] = useState('');
  const months = useMemo(monthOptions, []);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'score', dir: 'desc' });
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<LeadImportResult | null>(null);
  const [removeTarget, setRemoveTarget] = useState<LeadSummary | null>(null);
  const [editTarget, setEditTarget] = useState<LeadSummary | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [archiveFile, setArchiveFile] = useState<{ id: string; fileName: string; archivable: number; remaining: number } | null>(null);
  const [archivingFileId, setArchivingFileId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [dndTarget, setDndTarget] = useState<LeadSummary | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pickResult, setPickResult] = useState<{ pickedUp: number; skipped: { name: string; reason: string }[] } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const debounced = useDebounce(search.trim(), 300);

  const { data, error, loading, reload, setData } = useLoad<LeadSummary[]>(
    () => mk.queue({ search: debounced, channel, campaign, temperature, stage, month, sort: sort.key, dir: sort.dir }),
    [debounced, channel, campaign, temperature, stage, month, sort.key, sort.dir],
  );

  const history = useLoad<LeadImport[]>(() => mk.imports(), []);

  const archive = async (lead: LeadSummary) => {
    setRemovingId(lead.id);
    try {
      const msg = await mk.archiveLead(lead.id);
      setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      toast.success(msg || 'Archived.');
      refreshCounts(); history.reload();
    } catch (e) {
      showError(e);
      if (e instanceof ApiError && e.status === 404) setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      else if (e instanceof ApiError && e.status === 409) reload();
      refreshCounts(); history.reload();
    } finally { setRemovingId(null); setRemoveTarget(null); }
  };

  const moveToDnd = async (lead: LeadSummary, reason: string) => {
    setRemovingId(lead.id);
    try {
      const msg = await mk.moveToDnd(lead.id, reason);
      setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      toast.success(msg || 'Moved to the Do Not Disturb list.');
      history.reload();
    } catch (e) {
      showError(e);
      if (e instanceof ApiError && e.status === 404) setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      else if (e instanceof ApiError && e.status === 409) reload();
      history.reload();
    } finally { setRemovingId(null); setDndTarget(null); refreshCounts(); }
  };

  const archiveUpload = async () => {
    const t = archiveFile;
    if (!t) return;
    setArchivingFileId(t.id);
    try {
      const r = await mk.archiveImport(t.id);
      history.setData(d => (d ? d.filter(x => x.id !== t.id) : d));
      toast.success(r.message || 'Archived.');
    } catch (e) { showError(e); }
    finally { setArchivingFileId(null); setArchiveFile(null); reload(); history.reload(); refreshCounts(); }
  };

  const toggleSort = (key: SortKey) =>
    setSort(s => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'score' || key === 'emails' ? 'desc' : 'asc' }));

  const rows = data ?? [];
  const allVisibleSelected = rows.length > 0 && rows.every(l => selected.has(l.id));
  const someVisibleSelected = rows.some(l => selected.has(l.id));
  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (selectAllRef.current) selectAllRef.current.indeterminate = someVisibleSelected && !allVisibleSelected; }, [someVisibleSelected, allVisibleSelected]);

  const toggleOne = (id: string) => setSelected(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(s => {
    const n = new Set(s);
    if (allVisibleSelected) rows.forEach(l => n.delete(l.id)); else rows.forEach(l => n.add(l.id));
    return n;
  });

  /** Adds leads to the work bench in one call and stays on this page. */
  const addToBench = async (ids: string[]) => {
    if (busy || ids.length === 0) return;
    setBusy(true);
    try {
      const r = await mk.pickUpMany(ids);
      const done = new Set(r.leads.map(l => l.id));
      setData(d => (d ? d.filter(x => !done.has(x.id)) : d));
      setSelected(new Set());
      toast.success(r.message);
      const nameOf = (id: string) => rows.find(l => l.id === id)?.name ?? 'Lead';
      const skipped = r.skipped.map(s => ({ name: nameOf(s.id), reason: s.reason }));
      setPickResult({ pickedUp: r.pickedUp, skipped });
      if (skipped.length > 0) { toast.info(`${skipped.length} lead${skipped.length === 1 ? ' was' : 's were'} skipped.`); reload(); history.reload(); }
      refreshCounts();
    } catch (e) {
      showError(e);
      if (e instanceof ApiError && e.status === 409) { reload(); refreshCounts(); history.reload(); }
    } finally {
      setBusy(false);
    }
  };
  const pickUp = (lead: { id: string }) => addToBench([lead.id]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so choosing the same file again still fires
    if (!file) return;
    if (!/\.xlsx?$/i.test(file.name)) { toast.error('Please choose an Excel file (.xlsx or .xls).'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('The file is too large (max 5 MB).'); return; }
    setUploading(true);
    try {
      const r = await mk.importLeads(file);
      setImportResult(r);
      if (r.imported > 0) toast.success(`${r.imported} lead${r.imported === 1 ? '' : 's'} imported into the work queue`);
      else toast.info('No new leads were imported');
      reload();
      history.reload();
      refreshCounts();
    } catch (err) { showError(err); } finally { setUploading(false); }
  };

  return (
    <>
      <h1>Work queue</h1>
      <p className="mk-sub">Leads nobody is tracking yet. Hottest leads are at the top.</p>
      <div className="mk-qhint"><b>How it works:</b> click any lead to preview it. It stays in the queue until you select <b>Start working</b>, which moves it to your work bench.</div>

      <div className="mk-toolbar">
        <input type="search" placeholder="Search name, company or email" aria-label="Search the queue" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Filter by channel" value={channel} onChange={e => setChannel(e.target.value)}>
          <option value="">All channels</option>{lookups.channels.map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by campaign" value={campaign} onChange={e => setCampaign(e.target.value)}>
          <option value="">All campaigns</option>{lookups.campaigns.map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by temperature" value={temperature} onChange={e => setTemperature(e.target.value)}>
          <option value="">All temperatures</option><option>Hot</option><option>Warm</option><option>Cold</option>
        </select>
        <select aria-label="Filter by status" value={stage} onChange={e => setStage(e.target.value)}>
          <option value="">All statuses</option>{lookups.openStages.map(s => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by month" value={month} onChange={e => setMonth(e.target.value)}>
          <option value="">All months</option>{months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <div className="spacer" />
        <input ref={fileInput} type="file" hidden accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={onFile} aria-label="Excel file to upload" />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'nowrap' }}>
          <button className="mk-btn" onClick={() => fileInput.current?.click()} disabled={uploading} title="Import leads from an Excel file (.xlsx or .xls)">
            <Upload aria-hidden /> {uploading ? 'Uploading...' : 'Upload Excel'}
          </button>
          <button className="mk-btn" onClick={() => setAdding(true)} title="Add a single lead by hand">
            <UserPlus aria-hidden /> Add lead
          </button>
          <button className="mk-btn primary" onClick={() => addToBench([...selected])} disabled={busy || selected.size === 0}>
            {busy && <Spinner />}Add to Workbench ({selected.size})
          </button>
        </div>
      </div>

      {pickResult && (
        <div className="mk-qhint" role="status" style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{pickResult.pickedUp} lead{pickResult.pickedUp === 1 ? '' : 's'} added to your work bench.</span>
            <Link className="mk-btn sm primary" to="/marketing/bench">View Workbench</Link>
            <button className="mk-btn sm" onClick={() => setPickResult(null)}>Dismiss</button>
          </div>
          {pickResult.skipped.length > 0 && (
            <div role="alert" style={{ color: 'var(--mk-amber)' }}>
              <b>Skipped:</b>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{pickResult.skipped.map((s, i) => <li key={i}>{s.name}: {s.reason}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {error && !data ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="mk-tablewrap" aria-busy={loading}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 32 }}>
                  <input ref={selectAllRef} type="checkbox" aria-label="Select all visible leads" checked={allVisibleSelected} disabled={rows.length === 0} onChange={toggleAll} />
                </th>
                {SORTABLE.map(c => (
                  <th key={c.label} aria-sort={c.key && sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.key ? <button onClick={() => toggleSort(c.key!)}>{c.label}{sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</button> : c.label}
                  </th>
                ))}
                <th><span className="mk-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !data ? (
                <tr><td colSpan={9}><Loading label="Loading the queue..." /></td></tr>
              ) : (data ?? []).length === 0 ? (
                <tr><td colSpan={9}><div className="mk-empty"><strong>The queue is clear</strong>Nothing matches these filters. Try clearing them.</div></td></tr>
              ) : (data ?? []).map(l => {
                const old = Date.now() - new Date(l.createdAt).getTime() > 2 * 864e5;
                return (
                  <tr
                    key={l.id}
                    className="mk-qrow"
                    tabIndex={0}
                    title="Preview this lead"
                    onClick={() => setPreviewId(l.id)}
                    onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPreviewId(l.id); } }}
                  >
                    <td onClick={e => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Select ${l.name}`} checked={selected.has(l.id)} onChange={() => toggleOne(l.id)} />
                    </td>
                    <td><div className="who">{l.name}{l.isDoNotDisturb && <DndBadge />}</div><div className="co">{[l.title, l.company].filter(Boolean).join(', ') || l.email}</div></td>
                    <td>{l.campaign}</td>
                    <td>{l.channel}</td>
                    <td><ScoreBar score={l.score} temperature={l.temperature} /></td>
                    <td><StagePill stage={l.stage} /></td>
                    <td>{l.emailsSent}</td>
                    <td className={old ? 'age-old' : ''}>{ago(l.createdAt)}</td>
                    <td>
                      <div className="mk-rowactions">
                        <button className="mk-btn sm primary" disabled={busy || removingId === l.id} onClick={e => { e.stopPropagation(); pickUp(l); }}>Start working</button>
                        <button className="mk-btn sm" disabled={busy || removingId === l.id} onClick={e => { e.stopPropagation(); setEditTarget(l); }}>Edit</button>
                        <button className="mk-btn sm" title="Move to the Archive. You can restore it later." disabled={busy || removingId === l.id} onClick={e => { e.stopPropagation(); setRemoveTarget(l); }}>
                          {removingId === l.id ? <Spinner /> : <ArchiveIcon />}Archive
                        </button>
                        <button className="mk-btn sm" title="They will not be emailed again." disabled={busy || removingId === l.id} onClick={e => { e.stopPropagation(); setDndTarget(l); }}>
                          <DndIcon />Do not disturb
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ImportHistory
        items={history.data} loading={history.loading} error={history.error} archivingId={archivingFileId}
        onRetry={history.reload}
        onArchive={i => setArchiveFile({ id: i.id, fileName: i.fileName, archivable: i.archivable, remaining: i.remaining })}
      />

      {editTarget && (
        <EditDateDlg
          lead={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={updated => {
            setEditTarget(null);
            toast.success('Date updated.');
            if (month) reload(); else setData(d => (d ? d.map(x => (x.id === updated.id ? updated : x)) : d));
          }}
          onConflict={() => { setEditTarget(null); reload(); refreshCounts(); }}
        />
      )}
      {adding && (
        <AddLeadDlg
          onClose={() => setAdding(false)}
          onSaved={(_lead, message) => {
            setAdding(false);
            toast.success(message || 'Lead added to the work queue.');
            reload(); refreshCounts();
          }}
        />
      )}
      {dndTarget && (
        <DndDlg name={dndTarget.name} busy={removingId === dndTarget.id} onConfirm={r => moveToDnd(dndTarget, r)} onCancel={() => setDndTarget(null)} />
      )}
      {removeTarget && (
        <ConfirmDlg
          label="Archive lead" confirmLabel="Archive" busy={removingId === removeTarget.id}
          message={`Archive ${removeTarget.name}? You can restore it later from the Archive tab.`}
          onConfirm={() => archive(removeTarget)} onCancel={() => setRemoveTarget(null)}
        />
      )}
      {archiveFile && (
        <ConfirmDlg
          label="Archive upload" confirmLabel="Archive" busy={archivingFileId === archiveFile.id}
          message={`Archive ${archiveFile.fileName}? Its ${archiveFile.archivable} unworked lead${archiveFile.archivable === 1 ? '' : 's'} move to the Archive tab.${
            archiveFile.remaining - archiveFile.archivable > 0 ? ' Leads already being worked on stay where they are.' : ''} You can restore it later.`}
          onConfirm={archiveUpload} onCancel={() => setArchiveFile(null)}
        />
      )}
      {importResult && (
        <ImportSummary
          r={importResult} onClose={() => setImportResult(null)}
          onArchive={() => {
            if (!importResult.importId) return;
            setArchiveFile({ id: importResult.importId, fileName: importResult.fileName, archivable: importResult.imported, remaining: importResult.imported });
            setImportResult(null);
          }}
        />
      )}
      {previewId && <Preview id={previewId} busy={busy} onClose={() => setPreviewId(null)} onStart={l => { setPreviewId(null); pickUp(l); }} />}
    </>
  );
}

const toLocalYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const EditDateDlg: React.FC<{
  lead: LeadSummary; onClose: () => void; onSaved: (l: LeadSummary) => void; onConflict: () => void;
}> = ({ lead, onClose, onSaved, onConflict }) => {
  const original = toLocalYmd(new Date(lead.createdAt));
  const today = toLocalYmd(new Date());
  const [date, setDate] = useState(original);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;

  const save = async () => {
    if (saving || !valid || date === original) return;
    setSaving(true); setErr(null);
    try {
      onSaved(await mk.setLeadDate(lead.id, date));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { toast.error('This lead was just picked up by someone else'); onConflict(); return; }
      setErr(e instanceof Error ? e.message : 'Could not update the date.');
      setSaving(false);
    }
  };

  return (
    <Dlg label="Edit lead date" onClose={() => { if (!saving) onClose(); }}>
      <div className="mk-dlg-body">
        <h2 style={{ fontSize: 18, margin: 0 }}>{lead.name}</h2>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>Date</span>
          <DateInput value={date} max={today} autoFocus disabled={saving} onChange={e => setDate(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }} />
        </label>
        {err && <p role="alert" style={{ margin: 0, color: 'var(--mk-danger, #b42318)' }}>{err}</p>}
      </div>
      <div className="mk-dlg-foot">
        <button className="mk-btn" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="mk-btn primary" onClick={save} disabled={saving || !valid || date === original}>{saving && <Spinner />}Save</button>
      </div>
    </Dlg>
  );
};

const ImportSummary: React.FC<{ r: LeadImportResult; onClose: () => void; onArchive: () => void }> = ({ r, onClose, onArchive }) => (
  <Dlg label="Excel upload result" onClose={onClose}>
    <div className="mk-dlg-body">
      <h2 style={{ fontSize: 20, margin: 0 }}>{r.imported > 0 ? 'Upload complete' : 'Nothing new to import'}</h2>
      <p className="mk-qhint" style={{ margin: 0 }}>From <b>{r.fileName}</b>: {r.totalRows} row{r.totalRows === 1 ? '' : 's'} read{r.emptyRows > 0 ? `, ${r.emptyRows} empty row${r.emptyRows === 1 ? '' : 's'} ignored` : ''}.</p>
      <dl className="mk-facts" style={{ margin: 0 }}>
        <div><dt>Imported</dt><dd>{r.imported}</dd></div>
        <div><dt>Skipped</dt><dd>{r.skipped}{r.duplicates > 0 ? ` (${r.duplicates} duplicate${r.duplicates === 1 ? '' : 's'})` : ''}</dd></div>
      </dl>
      {r.issues.length > 0 && (
        <>
          <h3 style={{ margin: 0, fontSize: 14 }}>Skipped rows</h3>
          <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 180, overflow: 'auto', fontSize: 13 }}>
            {r.issues.map(i => <li key={i}>{i}</li>)}
          </ul>
          {r.skipped > r.issues.length && <p style={{ margin: 0, fontSize: 13, color: 'var(--mk-muted)' }}>and {r.skipped - r.issues.length} more.</p>}
        </>
      )}
    </div>
    <div className="mk-dlg-foot">
      {r.imported > 0 && r.importId && <button className="mk-btn" onClick={onArchive}>Archive</button>}
      <button className="mk-btn primary" autoFocus onClick={onClose}>Done</button>
    </div>
  </Dlg>
);

export const Preview: React.FC<{ id: string; busy: boolean; onClose: () => void; onStart?: (l: { id: string; name: string }) => void }> = ({ id, busy, onClose, onStart }) => {
  const { data: l, error, loading, reload } = useLoad<LeadDetail>(() => mk.lead(id), [id]);
  useEffect(() => { if (error) showError(error); }, [error]);
  return (
    <Dlg label="Lead preview" onClose={onClose}>
      {loading && !l ? <div className="mk-dlg-body"><Loading /></div> : error || !l ? <div className="mk-dlg-body"><ErrorBox error={error} onRetry={reload} /></div> : (
        <div className="mk-dlg-body">
          <div className="mk-detail-head" style={{ margin: 0 }}>
            <div><h2 style={{ fontSize: 22, margin: 0 }}>{l.name}</h2><div style={{ color: 'var(--mk-muted)' }}>{[l.title, l.company].filter(Boolean).join(', ') || 'No company'}</div></div>
            <StagePill stage={l.stage} />
          </div>
          {l.isDoNotDisturb && <DndNotice lead={l} />}
          <p className="mk-qhint" style={{ margin: 0 }}>{onStart ? <>This is a preview. The lead stays in the queue until you select <b>Start working</b>.</> : 'This is a read-only preview.'}</p>
          <dl className="mk-facts" style={{ margin: 0 }}>
            <div><dt>Email</dt><dd>{l.email}</dd></div>
            {l.possibleEmail && <div><dt>Possible email</dt><dd>{l.possibleEmail}</dd></div>}
            {l.orgEmail && <div><dt>Organization email</dt><dd>{l.orgEmail}</dd></div>}
            {l.orgPhone && <div><dt>Organization phone</dt><dd>{l.orgPhone}</dd></div>}
            {l.linkedInUrl && <div><dt>LinkedIn</dt><dd>{/^https?:\/\//i.test(l.linkedInUrl) ? <a href={l.linkedInUrl} target="_blank" rel="noopener noreferrer">{l.linkedInUrl}</a> : l.linkedInUrl}</dd></div>}
            <div><dt>Campaign</dt><dd>{l.campaign}</dd></div>
            <div><dt>Channel</dt><dd>{l.channel}</dd></div>
            <div><dt>Lead score</dt><dd><ScoreBar score={l.score} temperature={l.temperature} /></dd></div>
            <div><dt>Emails sent</dt><dd>{l.emailsSent}</dd></div>
            <div><dt>Waiting for</dt><dd>{ago(l.createdAt)}</dd></div>
          </dl>
          <ImportedData fields={l.importedFields} skipValues={[l.email, l.possibleEmail, l.orgEmail, l.phone, l.orgPhone, l.linkedInUrl]} />
          <h2 style={{ margin: 0, fontSize: 15 }}>History</h2>
          <ol className="mk-timeline">{l.history.map(n => <HistoryItem key={n.id} n={n} />)}</ol>
        </div>
      )}
      <div className="mk-dlg-foot">
        <button className="mk-btn" onClick={onClose}>Close</button>
        {onStart && <button className="mk-btn primary" autoFocus disabled={!l || busy || !!l.isDoNotDisturb} onClick={() => l && onStart(l)}>Start working</button>}
      </div>
    </Dlg>
  );
};
