import React, { useState } from 'react';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import { ApiError, LeadSummary, mk } from './marketingApi';
import { refreshCounts } from './counts';
import { showError, useLoad } from './helpers';
import { Download, FileSpreadsheet } from 'lucide-react';
import { DndBadge, ErrorBox, Loading, ScoreBar, Spinner, StagePill } from './ui';
import { LeadImport } from './marketingApi';
import { fsize, when } from './helpers';
import { useImportDownload } from './ImportHistory';
import { Preview } from './Queue';

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Archived leads, latest first. Read-only apart from Restore. */
function LeadsPanel() {
  const [search, setSearch] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const debounced = useDebounce(search.trim(), 300);
  const { data, error, loading, reload, setData } = useLoad<LeadSummary[]>(() => mk.archived(debounced), [debounced]);

  const restore = async (lead: LeadSummary) => {
    if (restoringId) return;
    setRestoringId(lead.id);
    try {
      const msg = await mk.restoreLead(lead.id);
      setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      toast.success(msg || 'Restored to the work queue.');
    } catch (e) {
      showError(e);
      if (e instanceof ApiError && e.status === 404) setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      else reload(); // 409: the lead changed under us
    } finally { setRestoringId(null); refreshCounts(); }
  };

  return (
    <>
      <div className="mk-toolbar">
        <input type="search" placeholder="Search name, company or email" aria-label="Search the archive" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {error && !data ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="mk-tablewrap" aria-busy={loading}>
          <table>
            <thead>
              <tr>
                <th>Lead</th><th>Campaign</th><th>Channel</th><th>Score</th><th>Status</th><th>Archived on</th><th>Archived by</th>
                <th><span className="mk-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !data ? (
                <tr><td colSpan={8}><Loading label="Loading the archive..." /></td></tr>
              ) : (data ?? []).length === 0 ? (
                <tr><td colSpan={8}><div className="mk-empty"><strong>No archived leads</strong>{debounced ? 'Nothing matches this search.' : 'Leads you archive from the work queue show up here.'}</div></td></tr>
              ) : (data ?? []).map(l => (
                <tr
                  key={l.id} className="mk-qrow" tabIndex={0} title="Preview this lead"
                  onClick={() => setPreviewId(l.id)}
                  onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPreviewId(l.id); } }}
                >
                  <td><div className="who">{l.name}{l.isDoNotDisturb && <DndBadge />}</div><div className="co">{[l.title, l.company].filter(Boolean).join(', ') || l.email}</div></td>
                  <td>{l.campaign}</td>
                  <td>{l.channel}</td>
                  <td><ScoreBar score={l.score} temperature={l.temperature} /></td>
                  <td><StagePill stage={l.stage} /></td>
                  <td>{fmtDate(l.archivedAt)}</td>
                  <td>{l.archivedByName}</td>
                  <td>
                    <div className="mk-rowactions">
                      <button className="mk-btn sm primary" disabled={restoringId === l.id} onClick={e => { e.stopPropagation(); restore(l); }}>
                        {restoringId === l.id && <Spinner />}Restore
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {previewId && <Preview id={previewId} busy={false} onClose={() => setPreviewId(null)} />}
    </>
  );
}

/** Archived upload files. Restoring one brings its leads back to the work queue. */
function FilesPanel() {
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const { data, error, loading, reload, setData } = useLoad<LeadImport[]>(() => mk.imports(true), []);
  const { downloading, download } = useImportDownload();

  const restore = async (row: LeadImport) => {
    if (restoringId) return;
    setRestoringId(row.id);
    try {
      const r = await mk.restoreImport(row.id);
      setData(d => (d ? d.filter(x => x.id !== row.id) : d));
      toast.success(r.message || 'Restored to the work queue.');
    } catch (e) {
      showError(e);
      reload();
    } finally { setRestoringId(null); refreshCounts(); }
  };

  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <div className="mk-tablewrap" aria-busy={loading}>
      <table>
        <thead>
          <tr><th>File</th><th>Uploaded by</th><th>Uploaded</th><th>Leads imported</th><th>Archived on</th><th>Archived by</th><th><span className="mk-sr">Actions</span></th></tr>
        </thead>
        <tbody>
          {loading && !data ? (
            <tr><td colSpan={7}><Loading label="Loading archived files..." /></td></tr>
          ) : (data ?? []).length === 0 ? (
            <tr><td colSpan={7}><div className="mk-empty"><strong>No archived files</strong>Uploaded files you archive show up here.</div></td></tr>
          ) : (data ?? []).map(i => (
            <tr key={i.id}>
              <td><div className="mk-file"><FileSpreadsheet aria-hidden /><span>{i.fileName}<div className="mk-muted-sm">{fsize(i.sizeBytes)}</div></span></div></td>
              <td>{i.uploadedByName}</td>
              <td>{when(i.uploadedAt)}</td>
              <td>{i.imported}</td>
              <td>{i.archivedAt ? when(i.archivedAt) : ''}</td>
              <td>{i.archivedByName}</td>
              <td>
                <div className="mk-rowactions">
                  {i.hasFile && (
                    <button className="mk-btn sm outline" disabled={downloading.has(i.id)} onClick={() => download(i)} aria-label={`Download ${i.fileName}`}>
                      {downloading.has(i.id) ? <Spinner /> : <Download aria-hidden />}Download
                    </button>
                  )}
                  <button className="mk-btn sm primary" disabled={restoringId === i.id} onClick={() => restore(i)}>{restoringId === i.id && <Spinner />}Restore</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Archive() {
  const [tab, setTab] = useState<'leads' | 'files'>('leads');
  return (
    <>
      <h1>Archive</h1>
      <p className="mk-sub">Leads and uploaded files you archived. Restore one to put it back in the work queue.</p>
      <div className="mk-chips" role="group" aria-label="Archive section">
        <button className="mk-chip" aria-pressed={tab === 'leads'} onClick={() => setTab('leads')}>Leads</button>
        <button className="mk-chip" aria-pressed={tab === 'files'} onClick={() => setTab('files')}>Files</button>
      </div>
      {/* each panel loads fresh when it is shown, so leads restored with a file are already back in the queue */}
      {tab === 'leads' ? <LeadsPanel /> : <FilesPanel />}
    </>
  );
}
