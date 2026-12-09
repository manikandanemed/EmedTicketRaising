import { WORK_LABELS } from '../constants/workLabels';

// Labels are stored as a single comma-separated string (e.g. "Web application, Backend").
export const parseLabels = (value?: string | null): string[] =>
  (value || '').split(',').map(s => s.trim()).filter(Boolean);

interface Props {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function LabelCheckboxes({ value, onChange, disabled }: Props) {
  const selected = parseLabels(value);
  // keep any legacy value that is not in the allowed list visible/uncheckable
  const options = [...WORK_LABELS as readonly string[], ...selected.filter(s => !(WORK_LABELS as readonly string[]).includes(s))];

  const toggle = (label: string) => {
    const next = selected.includes(label) ? selected.filter(s => s !== label) : [...selected, label];
    // preserve canonical order
    next.sort((a, b) => options.indexOf(a) - options.indexOf(b));
    onChange(next.join(', '));
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', padding: '8px 4px' }}>
      {options.map(l => (
        <label key={l} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: disabled ? 'default' : 'pointer', fontSize: '0.9rem', fontWeight: 500, margin: 0 }}>
          <input type="checkbox" checked={selected.includes(l)} onChange={() => toggle(l)} disabled={disabled} />
          {l}
        </label>
      ))}
    </div>
  );
}
