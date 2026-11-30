import React, { useState } from 'react';
import { ApiError, LeadSummary, NewLead, mk } from './marketingApi';
import { Dlg, Spinner } from './ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Key = keyof NewLead;
const FIELDS: { key: Key; label: string; required?: boolean; type?: string; autoComplete?: string }[] = [
  { key: 'organization', label: 'Organization', required: true },
  { key: 'contactName', label: 'Contact Name', required: true },
  { key: 'title', label: 'Title / Role' },
  { key: 'orgPhone', label: 'Org Phone', type: 'tel' },
  { key: 'contactNumber', label: 'Contact Number', type: 'tel' },
  { key: 'linkedInUrl', label: 'LinkedIn URL', type: 'url' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'orgEmail', label: 'Org Email', type: 'email' },
];

/** Form for adding a single lead by hand. Server errors (400/409) stay inline and the dialog stays open. */
export const AddLeadDlg: React.FC<{ onClose: () => void; onSaved: (lead: LeadSummary, message: string) => void }> = ({ onClose, onSaved }) => {
  const [form, setForm] = useState<Record<Key, string>>({
    organization: '', contactName: '', title: '', orgPhone: '', contactNumber: '', linkedInUrl: '', email: '', orgEmail: '',
  });
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: Key, v: string) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: undefined })); setServerError(null); };

  const validate = () => {
    const e: Partial<Record<Key, string>> = {};
    if (!form.organization.trim()) e.organization = 'Organization is required';
    if (!form.contactName.trim()) e.contactName = 'Contact Name is required';
    (['email', 'orgEmail'] as Key[]).forEach(k => { const v = form[k].trim(); if (v && !EMAIL_RE.test(v)) e[k] = 'Enter a valid email address'; });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (saving || !validate()) return;
    setSaving(true); setServerError(null);
    const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as unknown as NewLead;
    try {
      const r = await mk.addLead(payload);
      onSaved(r.lead, r.message);
    } catch (e) {
      setServerError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not add the lead.');
      setSaving(false);
    }
  };

  return (
    <Dlg label="Add lead" onClose={() => { if (!saving) onClose(); }}>
      <form noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="mk-dlg-body">
          <h2 style={{ fontSize: 18, margin: 0 }}>Add lead</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
            {FIELDS.map((f, i) => (
              <div className="mk-field" key={f.key}>
                <label htmlFor={`al-${f.key}`}>{f.label}{f.required ? ' *' : ''}</label>
                <input
                  id={`al-${f.key}`} type={f.type === 'url' ? 'text' : f.type ?? 'text'} value={form[f.key]} disabled={saving} autoFocus={i === 0}
                  className={errors[f.key] ? 'invalid' : ''} aria-invalid={!!errors[f.key]} maxLength={300}
                  onChange={e => set(f.key, e.target.value)}
                />
                {errors[f.key] && <span className="err" role="alert">{errors[f.key]}</span>}
              </div>
            ))}
          </div>
          {serverError && <p role="alert" style={{ margin: 0, color: 'var(--mk-red)' }}>{serverError}</p>}
        </div>
        <div className="mk-dlg-foot">
          <button type="button" className="mk-btn" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="mk-btn primary" disabled={saving}>{saving && <Spinner />}Save</button>
        </div>
      </form>
    </Dlg>
  );
};
