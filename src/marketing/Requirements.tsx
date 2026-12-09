import { getAttachmentDisplayName } from '../services/attachmentName';
import React, { useEffect, useRef, useState } from 'react';
import { api, API_BASE_URL, MyRequirementDto } from '../services/api';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import { ErrorBox, Loading, Spinner } from './ui';
import { useLoad } from './helpers';

type Priority = 'low' | 'medium' | 'high';
const STATUSES: { value: string; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'testing_in_progress', label: 'Testing in progress' },
  { value: 'testing_completed', label: 'Testing completed' },
  { value: 'released', label: 'Released' },
  { value: 'future_release', label: 'Future release' },
];
const statusLabel = (s: string) => {
  const hit = STATUSES.find(x => x.value && x.value === s.toLowerCase().replace(/-/g, '_'));
  return hit ? hit.label : s.replace(/[_-]/g, ' ');
};
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fileName = getAttachmentDisplayName;
const MAX_FILE = 10 * 1048576;

/** Marketing: raise a functional requirement for a project and follow the ones already raised. */
export default function Requirements() {
  const projects = useLoad(async () => {
    const r = await api.getRequirementProjects();
    return r.success ? r.data : [];
  }, []);

  // ---- form ----
  const [projectId, setProjectId] = useState<number | ''>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ project?: string; title?: string }>({});
  const fileRef = useRef<HTMLInputElement>(null);

  // ---- list ----
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const debounced = useDebounce(search.trim(), 300);
  const list = useLoad<MyRequirementDto[]>(async () => {
    const r = await api.getMyRequirements(status || undefined, debounced || undefined);
    if (!r.success) throw new Error(r.message || 'Could not load your requirements');
    return r.data;
  }, [status, debounced]);

  // a single project: select it for the user
  useEffect(() => {
    if (projectId === '' && projects.data?.length === 1) setProjectId(projects.data[0].id);
  }, [projects.data, projectId]);

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        if (file.size > MAX_FILE) { toast.error(`${file.name} is larger than 10 MB.`); continue; }
        const res = await api.uploadAttachment(file);
        if (res.success) urls.push(res.data);
        else toast.error(res.message || `Could not upload ${file.name}`);
      }
      if (urls.length) setAttachments(prev => [...prev, ...urls]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload attachments');
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setTitle(''); setDescription(''); setPriority('medium'); setAttachments([]); setErrors({});
    if (projects.data?.length !== 1) setProjectId('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || uploading) return;
    const next: typeof errors = {};
    if (projectId === '') next.project = 'Choose a project.';
    if (!title.trim()) next.title = 'Title is required.';
    setErrors(next);
    if (next.project || next.title) return;
    setSaving(true);
    try {
      // no workType or assignedToUserId: the server makes it a Functional Requirement and leaves it unassigned for the PM
      const res = await api.createWorkItem(Number(projectId), {
        title: title.trim(),
        description: description.trim() || null,
        priority,
        attachmentUrls: attachments.join(',') || null,
        projectId: Number(projectId),
      });
      if (!res.success) throw new Error(res.message || 'Could not raise the requirement');
      toast.success(`Requirement ${res.data?.workNumber ?? ''} raised`.replace('  ', ' ').trim());
      reset();
      list.reload();
    } catch (err: any) {
      toast.error(err?.message || 'Could not raise the requirement');
    } finally {
      setSaving(false);
    }
  };

  const rows = list.data ?? [];

  return (
    <>
      <h1>Requirements</h1>
      <p className="mk-sub">Raise a functional requirement for a project. The product manager will pick it up and assign it.</p>

      <form className="mk-panel" onSubmit={submit} noValidate style={{ display: 'grid', gap: 14, marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>Raise requirement</h2>
        <div className="mk-field">
          <label htmlFor="rq-project">Project</label>
          <select id="rq-project" value={projectId} disabled={saving} onChange={e => { setProjectId(e.target.value === '' ? '' : Number(e.target.value)); setErrors(x => ({ ...x, project: undefined })); }}>
            <option value="">{projects.loading ? 'Loading projects...' : 'Select a project'}</option>
            {(projects.data ?? []).map(p => <option key={p.id} value={p.id}>{p.projectNumber ? `${p.projectNumber} · ` : ''}{p.name}</option>)}
          </select>
          {errors.project && <span role="alert" style={{ color: 'var(--mk-red)', fontSize: 13 }}>{errors.project}</span>}
          {!!projects.error && <ErrorBox error={projects.error} onRetry={projects.reload} />}
        </div>
        <div className="mk-field">
          <label htmlFor="rq-title">Title</label>
          <input id="rq-title" value={title} maxLength={200} disabled={saving} placeholder="Short summary of the requirement"
            onChange={e => { setTitle(e.target.value); setErrors(x => ({ ...x, title: undefined })); }} />
          {errors.title && <span role="alert" style={{ color: 'var(--mk-red)', fontSize: 13 }}>{errors.title}</span>}
        </div>
        <div className="mk-field">
          <label htmlFor="rq-desc">Description</label>
          <textarea id="rq-desc" rows={5} value={description} disabled={saving} placeholder="What is needed and why?" onChange={e => setDescription(e.target.value)} />
        </div>
        <div className="mk-field" style={{ maxWidth: 220 }}>
          <label htmlFor="rq-priority">Priority</label>
          <select id="rq-priority" value={priority} disabled={saving} onChange={e => setPriority(e.target.value as Priority)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div className="mk-field">
          <label htmlFor="rq-files">Attachments (optional)</label>
          <input ref={fileRef} id="rq-files" type="file" multiple disabled={saving || uploading} onChange={onFiles} />
          {uploading && <span className="mk-muted-sm"><Spinner /> Uploading...</span>}
          {attachments.length > 0 && (
            <ul style={{ listStyle: 'none', padding: 0, margin: '4px 0 0', display: 'grid', gap: 4 }}>
              {attachments.map(u => (
                <li key={u} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fileName(u)}</span>
                  <button type="button" className="mk-btn sm" onClick={() => setAttachments(prev => prev.filter(x => x !== u))}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="mk-btn primary" disabled={saving || uploading}>{saving && <Spinner />}Raise requirement</button>
          <button type="button" className="mk-btn" disabled={saving} onClick={reset}>Clear</button>
        </div>
      </form>

      <h2>My requirements</h2>
      <div className="mk-toolbar">
        <input type="search" aria-label="Search my requirements" placeholder="Search by title, number or project" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
          {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      {list.error && !list.data ? <ErrorBox error={list.error} onRetry={list.reload} /> : (
        <div className="mk-tablewrap" aria-busy={list.loading}>
          <table>
            <thead>
              <tr><th>No.</th><th>Title</th><th>Project</th><th>Status</th><th>Priority</th><th>Assigned to</th><th>Due</th><th>Raised</th></tr>
            </thead>
            <tbody>
              {list.loading && !list.data ? (
                <tr><td colSpan={8}><Loading label="Loading your requirements..." /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8}><div className="mk-empty"><strong>No requirements raised yet</strong>{debounced || status ? 'Nothing matches these filters.' : 'Use the form above to raise your first one.'}</div></td></tr>
              ) : rows.map(r => (
                <tr key={r.id}>
                  <td><strong>{r.workNumber}</strong></td>
                  <td>
                    <div className="who">{r.title}</div>
                    {r.description && <div className="co" title={r.description}>{r.description.length > 90 ? `${r.description.slice(0, 90)}…` : r.description}</div>}
                    {r.attachmentUrls && r.attachmentUrls.split(',').filter(Boolean).map(u => (
                      <a key={u} className="co" style={{ display: 'block', color: 'var(--mk-teal)' }} href={encodeURI(u.startsWith("http") ? u : `${API_BASE_URL}${u}`)} download={fileName(u)} target="_blank" rel="noreferrer">{fileName(u)}</a>
                    ))}
                  </td>
                  <td>{r.projectName}</td>
                  <td><span className="mk-pill" style={{ background: 'var(--mk-surface-2)', textTransform: 'capitalize' }}>{statusLabel(r.status)}</span></td>
                  <td style={{ textTransform: 'capitalize' }}>{r.priority}</td>
                  <td>{r.assignedToName || 'Not assigned yet'}</td>
                  <td>{fmtDate(r.dueDate)}</td>
                  <td>{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
