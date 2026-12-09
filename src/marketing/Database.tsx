import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import { ApiError, LeadSummary, mk } from './marketingApi';
import { useLookups } from './lookupsContext';
import { bumpSaved, refreshCounts } from './counts';
import { showError, useLoad } from './helpers';
import { ConfirmDlg, ErrorBox, Loading, ScoreBar, Spinner } from './ui';
import { Preview, monthOptions } from './Queue';

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Leads saved to the database by anyone on the team. Read-only apart from "Move back to Workbench". */
export default function Database() {
  const lookups = useLookups();
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('');
  const [campaign, setCampaign] = useState('');
  const [temperature, setTemperature] = useState('');
  const [month, setMonth] = useState('');
  const [mine, setMine] = useState(false);
  const months = useMemo(monthOptions, []);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [target, setTarget] = useState<LeadSummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const debounced = useDebounce(search.trim(), 300);

  const { data, error, loading, reload, setData } = useLoad<LeadSummary[]>(
    () => mk.saved({ search: debounced, channel, campaign, temperature, month, mine }),
    [debounced, channel, campaign, temperature, month, mine],
  );

  const restore = async (lead: LeadSummary) => {
    setBusyId(lead.id);
    try {
      const msg = await mk.restoreFromDb(lead.id);
      setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      bumpSaved(-1);
      toast.success(msg || 'Moved back to your Workbench.');
    } catch (e) {
      showError(e);
      if (e instanceof ApiError && e.status === 404) setData(d => (d ? d.filter(x => x.id !== lead.id) : d));
      else reload();
    } finally { setBusyId(null); setTarget(null); refreshCounts(); }
  };

  const rows = data ?? [];
  const filtered = !!(debounced || channel || campaign || temperature || month || mine);
  const COLS = 11;

  return (
    <>
      <h1>Database</h1>
      <p className="mk-sub">Leads the team could not reach. All details and history are kept. Move one back to your Workbench to work on it again.</p>

      <div className="mk-toolbar">
        <input type="search" placeholder="Search name, company or email" aria-label="Search the database" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Filter by channel" value={channel} onChange={e => setChannel(e.target.value)}>
          <option value="">All channels</option>{lookups.channels.map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by campaign" value={campaign} onChange={e => setCampaign(e.target.value)}>
          <option value="">All campaigns</option>{lookups.campaigns.map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by temperature" value={temperature} onChange={e => setTemperature(e.target.value)}>
          <option value="">All temperatures</option><option>Hot</option><option>Warm</option><option>Cold</option>
        </select>
        <select aria-label="Filter by month saved" value={month} onChange={e => setMonth(e.target.value)}>
          <option value="">All months</option>{months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <button className="mk-chip" aria-pressed={mine} onClick={() => setMine(m => !m)}>Saved by me</button>
      </div>

      {error && !data ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="mk-tablewrap" aria-busy={loading}>
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Company</th><th>Email</th><th>Score</th><th>Channel</th><th>Campaign</th>
                <th>Saved on</th><th>Saved by</th><th>Reason</th><th>Emails sent</th>
                <th><span className="mk-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !data ? (
                <tr><td colSpan={COLS}><Loading label="Loading the database..." /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={COLS}><div className="mk-empty"><strong>No leads saved to the database yet.</strong>{filtered ? 'Nothing matches these filters.' : <>Save a lead from your <Link to="/marketing/bench">Workbench</Link> when you cannot reach it.</>}</div></td></tr>
              ) : rows.map(l => (
                <tr
                  key={l.id} className="mk-qrow" tabIndex={0} title="Open this lead"
                  onClick={() => setPreviewId(l.id)}
                  onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPreviewId(l.id); } }}
                >
                  <td><div className="who">{l.name}</div></td>
                  <td>{l.company}</td>
                  <td>{l.email}</td>
                  <td><ScoreBar score={l.score} temperature={l.temperature} /></td>
                  <td>{l.channel}</td>
                  <td>{l.campaign}</td>
                  <td>{fmtDate(l.savedAt)}</td>
                  <td>{l.savedByName}</td>
                  <td title={l.savedReason || undefined} style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.savedReason}</td>
                  <td>{l.emailsSent}</td>
                  <td>
                    <div className="mk-rowactions">
                      <button className="mk-btn sm primary" disabled={busyId === l.id} onClick={e => { e.stopPropagation(); setTarget(l); }}>
                        {busyId === l.id && <Spinner />}Move back to Workbench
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
      {target && (
        <ConfirmDlg
          label="Move back to Workbench" confirmLabel="Move back" busy={busyId === target.id}
          message={`Move ${target.name} back to your Workbench? The lead returns with stage New and you become its owner.`}
          onConfirm={() => restore(target)} onCancel={() => setTarget(null)}
        />
      )}
    </>
  );
}
