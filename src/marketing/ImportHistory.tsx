import React, { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { LeadImport, mk } from './marketingApi';
import { ago, fsize, showError, when } from './helpers';
import { ErrorBox, Loading, Spinner } from './ui';
import { ArchiveIcon } from './Queue';

const rel = (iso: string) => { const a = ago(iso); return a === 'just now' ? a : `${a} ago`; };

const Status: React.FC<{ i: LeadImport }> = ({ i }) => {
  if (i.archived) {
    const tip = `Archived${i.archivedByName ? ` by ${i.archivedByName}` : ''}${i.archivedAt ? ` · ${when(i.archivedAt)}` : ''}`;
    return <span className="mk-pill st-Done" title={tip}>Archived</span>;
  }
  if (i.remaining === 0) return <span className="mk-pill st-Done">All worked on / archived</span>;
  return <span className="mk-pill st-Active">Active</span>;
};

/** Downloads the original Excel file of an upload (with the auth token). Does not touch the queue. */
export function useImportDownload() {
  const [downloading, setDownloading] = useState<Set<string>>(new Set());
  const setBusy = (id: string, on: boolean) => setDownloading(prev => { const n = new Set(prev); if (on) n.add(id); else n.delete(id); return n; });

  /** Fetches the original file with the auth token and saves it. Does not touch the queue. */
  const download = async (row: LeadImport) => {
    if (downloading.has(row.id)) return;
    setBusy(row.id, true);
    try {
      const blob = await mk.importFile(row.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = row.fileName; document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(row.id, false);
    }
  };

  return { downloading, download };
}

/** "Uploaded files": every active Excel file uploaded to the queue, with Archive where it can still do something. */
export const ImportHistory: React.FC<{
  items: LeadImport[] | null; loading: boolean; error: unknown; archivingId: string | null;
  onRetry: () => void; onArchive: (i: LeadImport) => void;
}> = ({ items, loading, error, archivingId, onRetry, onArchive }) => {
  const { downloading, download } = useImportDownload();

  return (
  <section className="mk-imports" aria-label="Uploaded files">
    <h2>Uploaded files</h2>
    <p className="mk-sub">Every Excel file uploaded to the queue. Download gets the original file; Archive moves the leads from that file that nobody has started working on to the Archive tab.</p>
    {error && !items ? <ErrorBox error={error} onRetry={onRetry} /> : loading && !items ? <Loading label="Loading uploaded files..." /> : (items ?? []).length === 0 ? (
      <div className="mk-tablewrap"><div className="mk-empty"><strong>No files uploaded yet.</strong>Use the Upload Excel button above to add leads to the queue.</div></div>
    ) : (
      <div className="mk-tablewrap">
        <table>
          <thead><tr><th>File</th><th>Uploaded by</th><th>Uploaded</th><th>Leads imported</th><th>Still in queue</th><th>Status</th><th><span className="mk-sr">Action</span></th></tr></thead>
          <tbody>
            {(items ?? []).map(i => (
              <tr key={i.id}>
                <td><div className="mk-file"><FileSpreadsheet aria-hidden /><span>{i.fileName}<div className="mk-muted-sm">{fsize(i.sizeBytes)}</div></span></div></td>
                <td>{i.uploadedByName}</td>
                <td title={when(i.uploadedAt)}>{rel(i.uploadedAt)}</td>
                <td>{i.imported}{(i.skipped > 0 || i.duplicates > 0) && <div className="mk-muted-sm">skipped {i.skipped}, duplicates {i.duplicates}</div>}</td>
                <td>{i.remaining}</td>
                <td><Status i={i} /></td>
                <td style={{ textAlign: 'right' }}>
                  {(i.canArchive || i.hasFile) ? (
                    <div style={{ display: 'inline-flex', gap: 8, justifyContent: 'flex-end' }}>
                      {i.hasFile && <button className="mk-btn sm outline" disabled={downloading.has(i.id)} onClick={() => download(i)} aria-label={`Download ${i.fileName}`}>{downloading.has(i.id) ? <Spinner /> : <Download aria-hidden />}Download</button>}
                      {i.canArchive && <button className="mk-btn sm" disabled={archivingId === i.id} onClick={() => onArchive(i)}>{archivingId === i.id ? <Spinner /> : <ArchiveIcon />}Archive ({i.archivable})</button>}
                    </div>
                  ) : <span className="mk-muted-sm" aria-label="No action available">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
  );
};
