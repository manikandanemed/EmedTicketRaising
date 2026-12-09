import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import { HistoryEntry, LeadDetail, LeadSummary, SAVED_STAGE, mk } from './marketingApi';
import { useLookups } from './lookupsContext';
import { bumpSaved, refreshCounts } from './counts';
import AddHistory from './AddHistory';
import { ago, isClosed, showError, useLoad } from './helpers';
import { ConfirmDlg, DndBadge, DndDlg, DndIcon, DndNotice, ErrorBox, HistoryItem, ImportedData, Loading, SaveToDbDlg, Spinner, StagePill } from './ui';

/** Work bench status choices; `value` is what the server's ?status= takes. */
const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'open', label: 'Open leads' },
  { value: 'all', label: 'All' },
  { value: 'New', label: 'New' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'Replied', label: 'Replied' },
  { value: 'Interested', label: 'Interested' },
  { value: 'dnd', label: 'Do Not Disturb' },
];
type HistFilter = 'All' | 'Emails' | 'Calls & notes';
const PAGE_FIRST = 5; // entries shown before "Show more"
const PAGE_MORE = 20;
/** The `kinds` the server filters on for each tab (All sends none). */
const TAB_KINDS: Record<HistFilter, string[] | null> = { All: null, Emails: ['Email sent', 'Reply received'], 'Calls & notes': ['Call', 'Note', 'WhatsApp', 'LinkedIn', 'Other'] };
const kindsParam = (f: HistFilter) => TAB_KINDS[f]?.join(',');

interface Timeline { items: HistoryEntry[]; total: number; hasMore: boolean }

export default function Bench() {
  const { leadId } = useParams();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<string>('open');
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim(), 300);
  const [saveTarget, setSaveTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const list = useLoad<LeadSummary[]>(() => mk.bench(filter, search || undefined), [filter, search]);
  const selectedId = leadId ?? list.data?.[0]?.id ?? null;

  const changed = () => { list.reload(); refreshCounts(); };

  const saveToDb = async (reason: string) => {
    const id = saveTarget;
    if (!id || saving) return;
    setSaving(true);
    try {
      await mk.saveToDb(id, reason);
      bumpSaved(1);
      toast.success('Saved to the database.');
      setSavedNotice(true);
      if (id === selectedId) navigate('/marketing/bench'); // closes the detail panel
    } catch (e) {
      showError(e); // 409 already saved / closed / on DND, 403 not on your bench
    } finally { setSaving(false); setSaveTarget(null); changed(); }
  };

  return (
    <>
      <h1>Work bench</h1>
      <p className="mk-sub">Leads you’re tracking. Log every email, reply and call so the full history stays in one place.</p>
      {savedNotice && (
        <div className="mk-qhint" role="status" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Saved to the database.</span>
          <Link className="mk-btn sm primary" to="/marketing/database">View Database</Link>
          <button className="mk-btn sm" onClick={() => setSavedNotice(false)}>Dismiss</button>
        </div>
      )}
      <div className="mk-bench">
        <div>
          <div className="mk-toolbar" style={{ marginBottom: 10 }}>
            <select aria-label="Status" value={filter} onChange={e => { setFilter(e.target.value); navigate('/marketing/bench'); }}>
              {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input
              type="search" aria-label="Search leads" placeholder="Search name, company, email or title"
              value={searchText} onChange={e => setSearchText(e.target.value)} style={{ flex: 1, minWidth: 0 }}
            />
          </div>
          <div className="mk-benchlist">
            {list.loading && !list.data ? <Loading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> :
              (list.data ?? []).length === 0 ? (
                search || filter !== 'open' ? (
                  <div className="mk-empty mk-panel"><strong>No leads found</strong>{search ? `Nothing matches “${search}” in this view.`  : filter === 'dnd' ? 'You have no leads on Do Not Disturb.' : 'No leads with this status.'}</div>
                ) : (
                  <div className="mk-empty mk-panel"><strong>Nothing here yet</strong>Go to the work queue and click a lead to start working on it.</div>
                )
              ) : (list.data ?? []).map(l => (
                <div key={l.id}>
                <button className="mk-bl-item" aria-current={l.id === selectedId} onClick={() => navigate(`/marketing/bench/${l.id}`)}>
                  <span className="top"><strong>{l.name}{l.isDoNotDisturb && <DndBadge />}</strong><StagePill stage={l.stage} /></span>
                  <span className="meta">{l.company || l.email}</span>
                  <span className="meta">{l.emailsSent} email{l.emailsSent === 1 ? '' : 's'}, {l.lastContactAt ? `last contact ${ago(l.lastContactAt)} ago` : 'not contacted yet'}</span>
                </button>
                {l.stage !== SAVED_STAGE && !l.isDoNotDisturb && l.isMine && (
                  <button className="mk-btn sm" style={{ margin: '4px 0 8px 12px' }} onClick={() => setSaveTarget(l.id)}>Save to Database</button>
                )}
                </div>
              ))}
          </div>
        </div>
        <div className="mk-panel" id="b-detail">
          {selectedId ? (
            <LeadPanel key={selectedId} id={selectedId} onSaveToDb={() => setSaveTarget(selectedId)} onChanged={changed} onReturned={() => { changed(); navigate('/marketing/bench'); }} />
          ) : list.loading ? <Loading /> : (
            <div className="mk-empty"><strong>No lead selected</strong>Your leads show up on the left.<br /><br /><Link className="mk-btn primary" to="/marketing/queue">Go to work queue</Link></div>
          )}
        </div>
      </div>
      {saveTarget && <SaveToDbDlg busy={saving} onConfirm={saveToDb} onCancel={() => setSaveTarget(null)} />}
    </>
  );
}

const LeadPanel: React.FC<{ id: string; onChanged: () => void; onReturned: () => void; onSaveToDb: () => void }> = ({ id, onChanged, onReturned, onSaveToDb }) => {
  const lookups = useLookups();
  const { data: lead, error, loading, reload, setData } = useLoad<LeadDetail>(() => mk.lead(id, PAGE_FIRST), [id]);
  const [histFilter, setHistFilter] = useState<HistFilter>('All');
  const [timeline, setTimeline] = useState<Timeline | null>(null); // null while the tab's first page loads
  const [timelineError, setTimelineError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const tlSeq = useRef(0); // ignores answers for a tab or lead that is no longer shown
  const leadLoaded = !!lead;

  /** First page of a tab straight from the server (skip 0, take 5). */
  const fetchTab = async (tab: HistFilter) => {
    const mine = ++tlSeq.current;
    setTimeline(null); setTimelineError(null); setLoadingMore(false);
    try {
      const r = await mk.history(id, { skip: 0, take: PAGE_FIRST, kinds: kindsParam(tab) });
      if (mine === tlSeq.current) setTimeline({ items: r.items, total: r.total, hasMore: r.hasMore });
    } catch (e) { if (mine === tlSeq.current) setTimelineError(e); }
  };

  // the All tab starts from the detail response; other tabs ask the server
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!leadLoaded) return;
    if (histFilter === 'All' && firstLoad.current && lead) {
      firstLoad.current = false;
      const total = lead.historyTotal ?? lead.history.length;
      setTimeline({ items: lead.history.slice(0, PAGE_FIRST), total, hasMore: lead.hasMoreHistory ?? total > PAGE_FIRST });
      return;
    }
    firstLoad.current = false;
    fetchTab(histFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [histFilter, leadLoaded]);

  const showMore = async () => {
    if (!timeline || loadingMore) return;
    const mine = ++tlSeq.current;
    setLoadingMore(true);
    try {
      const r = await mk.history(id, { skip: timeline.items.length, take: PAGE_MORE, kinds: kindsParam(histFilter) });
      if (mine !== tlSeq.current) return;
      setTimeline(t => {
        if (!t) return t;
        const have = new Set(t.items.map(x => x.id));
        return { items: [...t.items, ...r.items.filter(x => !have.has(x.id))], total: r.total, hasMore: r.hasMore };
      });
    } catch (e) { if (mine === tlSeq.current) showError(e); }
    finally { if (mine === tlSeq.current) setLoadingMore(false); }
  };

  /**
   * Takes a LeadDetail answered after an action (log, stage, score, pick-up, return). The server sends the full history,
   * so the lead keeps only the newest 5 and the open tab is rebuilt from it; if the answer is not the full history
   * the tab is fetched again instead.
   */
  const accept = (d: LeadDetail) => {
    const total = d.historyTotal ?? d.history.length;
    const complete = d.history.length >= total;
    setData({ ...d, history: d.history.slice(0, PAGE_FIRST), historyTotal: total, hasMoreHistory: total > PAGE_FIRST });
    const kinds = TAB_KINDS[histFilter];
    if (!complete) { fetchTab(histFilter); return; }
    const all = kinds ? d.history.filter(n => kinds.includes(n.kind)) : d.history;
    tlSeq.current++;
    setLoadingMore(false); setTimelineError(null);
    setTimeline({ items: all.slice(0, PAGE_FIRST), total: all.length, hasMore: all.length > PAGE_FIRST });
  };
  const [scoreText, setScoreText] = useState('');
  const [busy, setBusy] = useState(false);
  const [dndOpen, setDndOpen] = useState(false);
  const [undndOpen, setUndndOpen] = useState(false);

  const leadScore = lead?.score;
  useEffect(() => { if (leadScore !== undefined) setScoreText(String(leadScore)); }, [leadScore]);

  if (loading && !lead) return <Loading label="Loading lead..." />;
  if (error || !lead) return <ErrorBox error={error} onRetry={reload} />;

  const closed = isClosed(lead.stage);
  const savedLead = lead.stage === SAVED_STAGE;

  const apply = async (run: () => Promise<LeadDetail>, message: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const d = await run();
      accept(d);
      toast.success(message);
      onChanged();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const commitScore = () => {
    const v = Math.max(0, Math.min(100, Math.round(Number(scoreText) || 0)));
    setScoreText(String(v));
    if (v !== lead.score) apply(() => mk.setScore(lead.id, v), `Score set to ${v}`);
  };

  return (
    <>
      <Link to="/marketing/queue" className="mk-backlink">Back to work queue</Link>
      <div className="mk-detail-head">
        <div><h2>{lead.name}</h2><div style={{ color: 'var(--mk-muted)' }}>{[lead.title, lead.company].filter(Boolean).join(', ') || 'No company'}</div></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {lead.isDoNotDisturb && <DndBadge large />}
          <StagePill stage={lead.stage} large>{lead.stage}</StagePill>
          {!savedLead && !closed && (
            <button className="mk-btn sm" disabled={busy} onClick={onSaveToDb}>Save to Database</button>
          )}
          {lead.isMine && !lead.isDoNotDisturb && (
            <button className="mk-btn sm" disabled={busy} title="They will not be emailed again." onClick={() => setDndOpen(true)}><DndIcon />Do not disturb</button>
          )}
          {lead.isMine && lead.isDoNotDisturb && (
            <button className="mk-btn sm primary" disabled={busy} onClick={() => setUndndOpen(true)}>Remove from DND</button>
          )}
        </div>
      </div>
      {lead.isDoNotDisturb && <div style={{ marginBottom: 16 }}><DndNotice lead={lead} /></div>}

      <div className="mk-hist-top">
        <div className="mk-hist-head">
          <h2 style={{ margin: 0 }}>History</h2>
          <div className="mk-chips" role="group" aria-label="Filter history" style={{ margin: 0 }}>
            {(['All', 'Emails', 'Calls & notes'] as HistFilter[]).map(f => (
              <button key={f} className="mk-chip" aria-pressed={histFilter === f} onClick={() => setHistFilter(f)}>{f}</button>
            ))}
          </div>
        </div>
        {timelineError && !timeline ? <ErrorBox error={timelineError} onRetry={() => fetchTab(histFilter)} />
          : !timeline ? <Loading label="Loading history..." />
          : timeline.items.length ? <ol className="mk-timeline">{timeline.items.map(n => <HistoryItem key={n.id} n={n} />)}</ol>
          : <p style={{ color: 'var(--mk-muted)' }}>Nothing here yet.</p>}
        {timeline?.hasMore && (
          <button className="mk-btn sm" style={{ marginTop: 8 }} disabled={loadingMore} onClick={showMore}>
            {loadingMore && <Spinner />}Show more (remaining {Math.max(0, timeline.total - timeline.items.length)})
          </button>
        )}
      </div>

      <dl className="mk-facts">
        <div><dt>Email</dt><dd><a href={`mailto:${lead.email}`} style={{ color: 'var(--mk-teal)' }}>{lead.email}</a></dd></div>
        <div><dt>Phone</dt><dd>{lead.phone || 'Not given'}</dd></div>
        <div><dt>Campaign</dt><dd>{lead.campaign}</dd></div>
        <div><dt>Channel</dt><dd>{lead.channel}</dd></div>
        <div><dt>Interested in</dt><dd>{lead.interest}</dd></div>
        <div>
          <dt><label htmlFor="bd-score">Lead score</label></dt>
          <dd>
            <span className="mk-scorebox">
              <input
                id="bd-score" type="number" min={0} max={100} value={scoreText} disabled={busy}
                onChange={e => setScoreText(e.target.value)}
                onBlur={commitScore}
                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
              />
              <span className={`mk-temp t-${lead.temperature}`}>{lead.temperature}</span>
            </span>
          </dd>
        </div>
        <div><dt>Emails sent</dt><dd>{lead.emailsSent}</dd></div>
        <div><dt>Last contact</dt><dd>{lead.lastContactAt ? `${ago(lead.lastContactAt)} ago` : 'Not contacted yet'}</dd></div>
        <div><dt>Email consent</dt><dd>{lead.consent ? 'Yes' : 'No'}</dd></div>
      </dl>

      <ImportedData fields={lead.importedFields} skipValues={[lead.email, lead.phone]} />

      <h2><label htmlFor="bd-stage">Status</label></h2>
      <select
        id="bd-stage" className="mk-status-select" value={lead.stage} disabled={busy}
        onChange={e => { const s = e.target.value; if (s === SAVED_STAGE && !savedLead) { onSaveToDb(); return; } if (s !== lead.stage) apply(() => mk.setStage(lead.id, s), `Moved to ${s}`); }}
      >
        {closed && <option value={lead.stage} disabled>{lead.stage}</option>}
        {lookups.openStages.map(s => <option key={s} value={s}>{s}</option>)}
      </select>

      <div className="mk-actions">
        {!savedLead && <button
          className="mk-btn" disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await mk.returnLead(lead.id); toast.success(`${lead.name} is back in the queue`); onReturned(); }
            catch (e) { showError(e); reload(); } finally { setBusy(false); }
          }}
        >Return to queue</button>}
      </div>

      <AddHistory lead={lead} onSaved={d => { accept(d); onChanged(); }} />

      {undndOpen && (
        <ConfirmDlg
          label={`Remove ${lead.name} from Do Not Disturb?`} confirmLabel="Remove from DND" busy={busy}
          message="They go back to where they were."
          onCancel={() => setUndndOpen(false)}
          onConfirm={async () => {
            setBusy(true);
            try {
              const msg = await mk.removeFromDnd(lead.id);
              toast.success(msg || 'Removed from the Do Not Disturb list.');
              setUndndOpen(false);
              onReturned(); // leaves the DND view: refresh list and counts, select none
            } catch (e) { showError(e); setUndndOpen(false); reload(); onChanged(); }
            finally { setBusy(false); }
          }}
        />
      )}

      {dndOpen && (
        <DndDlg
          name={lead.name} busy={busy} onCancel={() => setDndOpen(false)}
          onConfirm={async reason => {
            setBusy(true);
            try {
              const msg = await mk.moveToDnd(lead.id, reason);
              toast.success(msg || 'Moved to the Do Not Disturb list.');
              setDndOpen(false);
              onReturned(); // leaves the bench: refresh list and counts, select none
            } catch (e) { showError(e); setDndOpen(false); reload(); onChanged(); }
            finally { setBusy(false); }
          }}
        />
      )}
    </>
  );
};
