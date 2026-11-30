import React, { useState } from 'react';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import { ApiError, LeadSummary, mk } from './marketingApi';
import { refreshCounts } from './counts';
import { showError, useLoad } from './helpers';
import { ConfirmDlg, DndBadge, ErrorBox, Loading, Spinner } from './ui';
import { Preview } from './Queue';

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Team-wide Do Not Disturb list, newest first. Read-only apart from Remove from DND. */
export default function DoNotDisturb() {
  const [search, setSearch] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [target, setTarget] = useState<LeadSummary | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const debounced = useDebounce(search.trim(), 300);
  const { data, error, loading, reload, setData } = useLoad<LeadSummary[]>(() => mk.dnd(debounced), [debounced]);

  const remove = async (lead: LeadSummary) => {
    if (removingId) return;
    setRemovingId(lead.id);
    try {
      const msg = await mk.removeFromDnd(lead.id);
      setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      toast.success(msg || 'Removed from the Do Not Disturb list.');
    } catch (e) {
      showError(e);
      if (e instanceof ApiError && e.status === 404) setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      else reload();
    } finally { setRemovingId(null); setTarget(null); refreshCounts(); }
  };

  return (
    <>
      <h1>Do Not Disturb</h1>
      <p className="mk-sub">Leads the team must not email again. Remove one to send it back to where it was.</p>
      <div className="mk-toolbar">
        <input type="search" placeholder="Search name, company or email" aria-label="Search the Do Not Disturb list" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {error && !data ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="mk-tablewrap" aria-busy={loading}>
          <table>
            <thead>
              <tr>
                <th>Lead</th><th>Campaign</th><th>Channel</th><th>Reason</th><th>Added on</th><th>Added by</th>
                <th><span className="mk-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !data ? (
                <tr><td colSpan={7}><Loading label="Loading the Do Not Disturb list..." /></td></tr>
              ) : (data ?? []).length === 0 ? (
                <tr><td colSpan={7}><div className="mk-empty"><strong>No leads on the Do Not Disturb list</strong>{debounced ? 'Nothing matches this search.' : 'Leads you move here will not be emailed.'}</div></td></tr>
              ) : (data ?? []).map(l => (
                <tr
                  key={l.id} className="mk-qrow" tabIndex={0} title="Preview this lead"
                  onClick={() => setPreviewId(l.id)}
                  onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPreviewId(l.id); } }}
                >
                  <td><div className="who">{l.name}<DndBadge /></div><div className="co">{[l.title, l.company].filter(Boolean).join(', ') || l.email}</div></td>
                  <td>{l.campaign}</td>
                  <td>{l.channel}</td>
                  <td>{l.dndReason}</td>
                  <td>{fmtDate(l.dndAt)}</td>
                  <td>{l.dndByName}</td>
                  <td>
                    <div className="mk-rowactions">
                      <button className="mk-btn sm primary" disabled={removingId === l.id} onClick={e => { e.stopPropagation(); setTarget(l); }}>
                        {removingId === l.id && <Spinner />}Remove from DND
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {target && (
        <ConfirmDlg
          label={`Remove ${target.name} from Do Not Disturb?`} confirmLabel="Remove from DND" busy={removingId === target.id}
          message="They go back to where they were."
          onConfirm={() => remove(target)} onCancel={() => setTarget(null)}
        />
      )}
      {previewId && <Preview id={previewId} busy={false} onClose={() => setPreviewId(null)} />}
    </>
  );
}
