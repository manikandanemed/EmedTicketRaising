import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Loader2, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../App';
import { api } from '../services/api';
import { toast } from '../services/toast';
import { Campaign, PersonNote, PersonProfile, describeError, wsApi } from './workspaceApi';
import { confirmLeave } from './leaveGuard';
import { Avatar, EmptyState, ErrorState, Loading, Modal, Tag, formatDateTime, roleLabel, useLoad } from './ui';

export interface MailCounts { drafts: number; waiting: number; sent: number }
export const NO_MAILS: MailCounts = { drafts: 0, waiting: 0, sent: 0 };

export function countsByPerson(items: Campaign[]): Map<number, MailCounts> {
  const map = new Map<number, MailCounts>();
  for (const c of items) {
    const row = map.get(c.createdByUserId) ?? { drafts: 0, waiting: 0, sent: 0 };
    if (c.status === 'draft') row.drafts++;
    else if (c.status === 'pending') row.waiting++;
    else if (c.status === 'sent') row.sent++;
    map.set(c.createdByUserId, row);
  }
  return map;
}

export const MailCountsLine: React.FC<{ counts: MailCounts }> = ({ counts }) => (
  <div className="ws-person-counts" aria-label="Campaign mails">
    <span title="Drafts"><b>{counts.drafts}</b> drafts</span>
    <span title="Waiting for approval"><b>{counts.waiting}</b> waiting</span>
    <span title="Sent"><b>{counts.sent}</b> sent</span>
  </div>
);

const MAX_PICTURE_BYTES = 5 * 1024 * 1024;

/** Maps the server's texts for the notes endpoints to the wording the product uses. */
function noteError(e: unknown): string {
  const m = describeError(e);
  if (/not found/i.test(m)) return 'Employee not found';
  if (/empty|required/i.test(m)) return 'Note text cannot be empty';
  return m;
}

const NotesSection: React.FC<{ personId: number; canAdd: boolean }> = ({ personId, canAdd }) => {
  const { data, error, loading, reload, setData } = useLoad<PersonNote[]>(() => wsApi.listNotes(personId), [personId]);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const add = async () => {
    const noteText = text.trim();
    if (!noteText || saving) return;
    setSaving(true);
    try {
      const created = await wsApi.addNote(personId, noteText);
      setData(d => [created, ...(d ?? [])]);
      setText('');
    } catch (e) {
      toast.error(noteError(e));
    } finally { setSaving(false); }
  };

  return (
    <section aria-label="Notes">
      <h5 className="ws-subhead">Notes</h5>
      {canAdd && (
        <div className="ws-notes-form">
          <textarea
            className="form-input" placeholder="Write a note" aria-label="New note" value={text} disabled={saving}
            onChange={e => setText(e.target.value)}
          />
          <button className="btn btn-primary" disabled={!text.trim() || saving} onClick={add}>
            {saving && <Loader2 size={14} className="spinner" />} Add note
          </button>
        </div>
      )}
      {loading ? <Loading compact label="Loading notes..." />
        : error ? <ErrorState compact error={error} onRetry={reload} />
        : (data ?? []).length === 0 ? <EmptyState title="No notes yet" />
        : (
          <ul className="ws-notes-list">
            {(data ?? []).map(n => (
              <li key={n.id} className="ws-note">
                <p>{n.noteText}</p>
                <span className="ws-muted ws-small">{n.createdByName} · {formatDateTime(n.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
};

const PictureControls: React.FC = () => {
  const { user, updateUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please choose an image file.'); return; }
    if (file.size > MAX_PICTURE_BYTES) { toast.error('The picture is too large (max 5 MB).'); return; }
    setBusy(true);
    try {
      const res = await api.uploadProfilePicture(file);
      if (!res.success) throw new Error(res.message || 'Failed to upload photo');
      updateUser({ ...user, profilePicture: res.data });
      toast.success('Profile picture updated.');
    } catch (err) { toast.error(describeError(err)); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const res = await api.removeProfilePicture();
      if (!res.success) throw new Error(res.message || 'Failed to remove photo');
      updateUser({ ...user, profilePicture: undefined });
      toast.success('Profile picture removed.');
    } catch (err) { toast.error(describeError(err)); } finally { setBusy(false); }
  };

  return (
    <div className="ws-profile-actions">
      <input ref={input} type="file" hidden accept="image/*" onChange={onFile} aria-label="Profile picture file" />
      <button className="btn btn-secondary" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 size={14} className="spinner" /> : <Upload size={14} />} {user.profilePicture ? 'Change picture' : 'Upload picture'}
      </button>
      {user.profilePicture && (
        <button className="btn btn-ghost" disabled={busy} onClick={remove}><Trash2 size={14} /> Remove</button>
      )}
    </div>
  );
};

/** Profile of anyone in the People list (Employee, Product Manager, Marketing) or, with `own`, of the signed-in user. */
export const PersonProfileDialog: React.FC<{ id: number; mails?: Campaign[]; own?: boolean; onClose: () => void }> = ({ id, mails = [], own, onClose }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad<PersonProfile>(() => wsApi.getPerson(id), [id]);
  const theirs = mails.filter(m => m.createdByUserId === id);
  const counts = countsByPerson(theirs).get(id) ?? NO_MAILS;
  const picture = own ? user?.profilePicture : data?.profilePicture;
  const projects = (data?.projects ?? []).map(p => (typeof p === 'string' ? p : p.name));
  const showMails = data?.role === 'Marketing'; // campaign-mail counts only mean something for the Marketing team

  return (
    <Modal title={own ? 'My profile' : 'Profile'} onClose={onClose} wide>
      {loading ? <Loading compact /> : error || !data ? <ErrorState compact workspaceCall error={error} onRetry={reload} /> : (
        <div className="ws-profile">
          <div className="ws-profile-head">
            <Avatar name={data.name} size={56} picture={picture} />
            <div>
              <h4>{data.name}</h4>
              <Tag tone="info">{roleLabel(data.role, data.roleLabel)}</Tag>
            </div>
          </div>
          {own && <PictureControls />}
          <dl className="ws-dl">
            <dt>Email</dt><dd><a href={`mailto:${data.email}`}>{data.email}</a></dd>
            <dt>Joined</dt><dd>{formatDateTime(data.joinedAt)}</dd>
            <dt>Projects</dt><dd>{projects.length ? projects.join(', ') : 'None'}</dd>
            {showMails && mails.length > 0 && <><dt>Campaign mails</dt><dd><MailCountsLine counts={counts} /></dd></>}
          </dl>
          {showMails && theirs.length > 0 && (
            <>
              <h5 className="ws-subhead">Recent mails</h5>
              <ul className="ws-mini-list">
                {theirs.slice(0, 5).map(m => (
                  <li key={m.id}>
                    <button className="ws-link" onClick={() => { if (!confirmLeave()) return; onClose(); navigate(`/workspace/campaigns/${m.id}`); }}>
                      {m.title} <ExternalLink size={12} />
                    </button>
                    <Tag>{m.status === 'pending' ? 'waiting' : m.status}</Tag>
                  </li>
                ))}
              </ul>
            </>
          )}
          {/* notes can be added for Employee, Marketing and Both users; the server refuses a Product Manager */}
          <NotesSection personId={id} canAdd={data.role !== 'ProductManager'} />
        </div>
      )}
    </Modal>
  );
};

export default PersonProfileDialog;
