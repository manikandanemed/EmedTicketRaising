import React, { useEffect, useRef } from 'react';
import { Attachment, HistoryEntry, ImportedField, NO_ACCESS, Temperature, describeError, isForbidden } from './marketingApi';
import { fsize, linkify, openAttachment, tempColor, when } from './helpers';

export const Loading: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="mk-empty" role="status"><strong>{label}</strong></div>
);

export const ErrorBox: React.FC<{ error: unknown; onRetry?: () => void }> = ({ error, onRetry }) => (
  <div className="mk-empty" role="alert">
    <strong>{isForbidden(error) ? NO_ACCESS : 'Something went wrong'}</strong>
    {!isForbidden(error) && <div>{describeError(error)}</div>}
    {onRetry && !isForbidden(error) && <p><button className="mk-btn" onClick={onRetry}>Try again</button></p>}
  </div>
);

export const StagePill: React.FC<{ stage: string; children?: React.ReactNode; large?: boolean }> = ({ stage, children, large }) => (
  <span className={`mk-pill st-${stage.replace(/[^A-Za-z0-9]+/g, '')}`} style={large ? { fontSize: 13 } : undefined}>{children ?? stage}</span>
);

export const ScoreBar: React.FC<{ score: number; temperature: Temperature }> = ({ score, temperature }) => (
  <span className="mk-score" title={temperature}>
    {score}
    <i style={{ ['--w' as string]: `${score}%`, ['--c' as string]: tempColor(temperature) } as React.CSSProperties} />
  </span>
);

export const Clip: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m21 11-8.6 8.6a5 5 0 0 1-7-7l8.5-8.6a3.3 3.3 0 0 1 4.7 4.7L10 17.3a1.7 1.7 0 0 1-2.4-2.4l7.9-7.8" />
  </svg>
);

/** A native <dialog> opened modally: Esc closes it, focus is trapped, and a click on the backdrop closes it. */
export const Dlg: React.FC<{ label: string; onClose: () => void; className?: string; children: React.ReactNode }> = ({ label, onClose, className = '', children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`mk-dlg ${className}`}
      aria-label={label}
      onClose={onClose}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onMouseDown={e => { if (e.target === ref.current) onClose(); }}
    >
      {children}
    </dialog>
  );
};

export const FileList: React.FC<{ files: Attachment[] }> = ({ files }) =>
  files.length ? (
    <ul className="mk-files">
      {files.map(f => (
        <li key={f.id}>
          <a
            className="mk-flink"
            href="#"
            title={`Open ${f.fileName}`}
            onClick={e => { e.preventDefault(); openAttachment(f); }}
          >
            <Clip /><span className="nm">{f.fileName}</span><span className="sz">({fsize(f.size)})</span>
          </a>
          {f.signedBy && <span className="mk-sig-tag" title={f.signedAt ? `Signed on ${when(f.signedAt)}` : undefined}>✓ Signed by {f.signedBy}</span>}
        </li>
      ))}
    </ul>
  ) : null;

/** Dot colour per history kind; any other kind (Call, Note, system kinds) keeps the default look. */
const KIND_CLASS: Record<string, string> = {
  'Do not disturb': 'is-dnd', 'DND removed': 'is-other',
  'Email sent': 'is-mail', 'Reply received': 'is-reply', WhatsApp: 'is-whatsapp', LinkedIn: 'is-linkedin', Other: 'is-other',
};

export const HistoryItem: React.FC<{ n: HistoryEntry }> = ({ n }) => (
  <li className={KIND_CLASS[n.kind] ?? ''}>
    <span className="k">{n.kind}</span><time>{when(n.occurredAt)}</time>
    {n.subject && <p><strong>{linkify(n.subject)}</strong></p>}
    {n.text && <p>{linkify(n.text)}</p>}
    {n.body && <details><summary>Show message</summary><div className="mk-mailbody">{linkify(n.body)}</div></details>}
    <FileList files={n.attachments ?? []} />
  </li>
);

const isUrl = (v: string) => /^https?:\/\/\S+$/i.test(v);
const looksLikeWebsite = (v: string) => /^(www\.)\S+\.\S+$/i.test(v);

/**
 * Every column of the imported Excel row, rendered from whatever the backend sends (original headers, sheet order),
 * so new or custom columns show up without code changes. Blank values are hidden and values already shown
 * elsewhere (`skipValues`) are not repeated.
 */
export const ImportedData: React.FC<{ fields?: ImportedField[]; skipValues?: (string | null | undefined)[] }> = ({ fields, skipValues = [] }) => {
  const skip = new Set(skipValues.map(v => (v ?? '').trim().toLowerCase()).filter(Boolean));
  const seen = new Set<string>();
  const rows = (fields ?? []).filter(f => {
    const value = (f.value ?? '').trim();
    if (!value || skip.has(value.toLowerCase())) return false;
    const key = `${f.name}\u0000${value}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (rows.length === 0) return null;
  return (
    <section aria-label="Imported Excel data">
      <h2 style={{ margin: '0 0 8px', fontSize: 15 }}>Imported data</h2>
      <dl className="mk-facts mk-imported">
        {rows.map((f, i) => {
          const v = f.value.trim();
          const long = v.length > 80 || v.includes('\n');
          return (
            <div key={`${f.name}-${i}`} className={long ? 'wide' : undefined}>
              <dt>{f.name}</dt>
              <dd>
                {isUrl(v) ? <a href={v} target="_blank" rel="noopener noreferrer">{v}</a>
                  : looksLikeWebsite(v) ? <a href={`https://${v}`} target="_blank" rel="noopener noreferrer">{v}</a>
                  : v}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
};

/** Red "DND" badge for leads on the Do Not Disturb list. */
export const DndBadge: React.FC<{ large?: boolean }> = ({ large }) => (
  <span className="mk-pill mk-dnd-badge" style={large ? { fontSize: 13 } : undefined} title="This lead is on the Do Not Disturb list">{large ? 'Do Not Disturb' : 'DND'}</span>
);

/** Reason plus who/when, shown on a DND lead's preview and detail. */
export const DndNotice: React.FC<{ lead: { dndReason?: string | null; dndByName?: string | null; dndAt?: string | null } }> = ({ lead }) => (
  <div className="mk-dnd-note" role="note">
    <strong>Do Not Disturb</strong>
    {lead.dndReason && <div>Reason: {lead.dndReason}</div>}
    {(lead.dndByName || lead.dndAt) && <div className="mk-muted-sm">Added{lead.dndByName ? ` by ${lead.dndByName}` : ''}{lead.dndAt ? ` on ${when(lead.dndAt)}` : ''}</div>}
  </div>
);

/** Confirm dialog for moving a lead to Do Not Disturb, with an optional reason. */
export const DndDlg: React.FC<{ name: string; busy?: boolean; onConfirm: (reason: string) => void; onCancel: () => void }> = ({ name, busy, onConfirm, onCancel }) => {
  const [reason, setReason] = React.useState('');
  return (
    <Dlg label="Do not disturb" onClose={() => { if (!busy) onCancel(); }}>
      <div className="mk-dlg-body">
        <h2 style={{ fontSize: 18, margin: 0 }}>Move {name} to Do Not Disturb?</h2>
        <p style={{ margin: 0 }}>They will not be emailed again and will leave the queue/work bench.</p>
        <div className="mk-field">
          <label htmlFor="dnd-reason">Reason (optional)</label>
          <textarea id="dnd-reason" maxLength={500} value={reason} disabled={busy} placeholder="e.g. Replied asking to unsubscribe" onChange={e => setReason(e.target.value)} />
        </div>
      </div>
      <div className="mk-dlg-foot">
        <button className="mk-btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="mk-btn danger solid" onClick={() => onConfirm(reason.trim())} disabled={busy}>{busy && <Spinner />}Move to Do Not Disturb</button>
      </div>
    </Dlg>
  );
};

export const DndIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-9.3-5M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14M10.3 21a1.9 1.9 0 0 0 3.4 0M2 2l20 20" /></svg>
);

export const Spinner: React.FC = () => <span className="mk-spin" aria-hidden />;

/** A small yes/no confirmation in the same dialog style as the rest of the page. */
export const ConfirmDlg: React.FC<{
  label: string; message: React.ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}> = ({ label, message, confirmLabel, danger, busy, onConfirm, onCancel }) => (
  <Dlg label={label} onClose={() => { if (!busy) onCancel(); }}>
    <div className="mk-dlg-body"><h2 style={{ fontSize: 18, margin: 0 }}>{label}</h2><p style={{ margin: 0 }}>{message}</p></div>
    <div className="mk-dlg-foot">
      <button className="mk-btn" onClick={onCancel} disabled={busy}>Cancel</button>
      <button className={`mk-btn ${danger ? 'danger solid' : 'primary'}`} autoFocus onClick={onConfirm} disabled={busy}>{busy && <Spinner />}{confirmLabel}</button>
    </div>
  </Dlg>
);

/** Asks for an optional note, then saves a lead to the database. */
export const SaveToDbDlg: React.FC<{ busy?: boolean; onConfirm: (reason: string) => void; onCancel: () => void }> = ({ busy, onConfirm, onCancel }) => {
  const [reason, setReason] = React.useState('');
  return (
    <Dlg label="Save to Database" onClose={() => { if (!busy) onCancel(); }}>
      <div className="mk-dlg-body">
        <h2 style={{ fontSize: 18, margin: 0 }}>Move this lead to the Database?</h2>
        <p style={{ margin: 0 }}>Use this when you could not reach the lead.</p>
        <div className="mk-field">
          <label htmlFor="sdb-reason">Reason / note (optional)</label>
          <textarea id="sdb-reason" maxLength={500} value={reason} disabled={busy} placeholder="e.g. No answer after 3 calls" onChange={e => setReason(e.target.value)} />
        </div>
      </div>
      <div className="mk-dlg-foot">
        <button className="mk-btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="mk-btn primary" autoFocus onClick={() => onConfirm(reason.trim())} disabled={busy}>{busy && <Spinner />}Save to Database</button>
      </div>
    </Dlg>
  );
};
