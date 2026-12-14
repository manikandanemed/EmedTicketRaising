import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, InputHTMLAttributes } from 'react';
import { displayToIso, isoToDisplay } from '../utils/date';

type ChangeLike = { target: { value: string } };

interface DateInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'min' | 'max' | 'defaultValue'> {
  /** ISO date, "YYYY-MM-DD" (or ''). Same contract as <input type="date">. */
  value: string;
  /** Called with an event-like object whose target.value is "YYYY-MM-DD" (or ''), like <input type="date">. */
  onChange?: (e: ChangeLike) => void;
  min?: string;
  max?: string;
}

/** Re-inserts the slashes while typing: "11122026" -> "11/12/2026". */
function mask(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/**
 * Drop-in replacement for <input type="date"> that always shows and accepts DD/MM/YYYY,
 * whatever the browser's locale is. The calendar button opens the native picker.
 */
export default function DateInput({ value, onChange, min, max, style, className, disabled, onBlur, ...rest }: DateInputProps) {
  const [text, setText] = useState(isoToDisplay(value));
  const pickerRef = useRef<HTMLInputElement>(null);

  // Follow external changes (reset, picker, parent state).
  useEffect(() => { setText(isoToDisplay(value)); }, [value]);

  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max);

  const typed = (raw: string) => {
    const m = mask(raw);
    setText(m);
    if (m === '') { if (value !== '') onChange?.({ target: { value: '' } }); return; }
    const iso = displayToIso(m);
    if (iso && inRange(iso) && iso !== value) onChange?.({ target: { value: iso } });
  };

  const wrapStyle: CSSProperties = { position: 'relative', display: 'inline-block' };
  const w = style?.width;
  if (w !== undefined && w !== 'auto') wrapStyle.width = w;
  else {
    if (className?.includes('form-input')) wrapStyle.width = '100%';
    wrapStyle.minWidth = 136; // keep the full dd/mm/yyyy + calendar icon visible in tight table cells
  }

  return (
    <span style={wrapStyle}>
      <input
        {...rest}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        className={className}
        disabled={disabled}
        value={text}
        onChange={e => typed(e.target.value)}
        onBlur={e => { setText(isoToDisplay(value)); onBlur?.(e); }}
        style={{ ...style, width: '100%', boxSizing: 'border-box', paddingRight: 28 }}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label="Open calendar"
        onMouseDown={e => e.preventDefault()}
        onClick={() => { const el = pickerRef.current; if (el) { try { el.showPicker(); } catch { el.focus(); el.click(); } } }}
        style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', border: 0, background: 'transparent', padding: 2, cursor: disabled ? 'default' : 'pointer', lineHeight: 0, color: 'inherit', opacity: 0.7 }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value || ''}
        min={min}
        max={max}
        disabled={disabled}
        onChange={e => onChange?.({ target: { value: e.target.value } })}
        style={{ position: 'absolute', right: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none', border: 0, padding: 0 }}
      />
    </span>
  );
}

interface DateTimeInputProps {
  /** "YYYY-MM-DDTHH:mm" like <input type="datetime-local">. */
  value: string;
  onChange: (e: ChangeLike) => void;
  id?: string;
  style?: CSSProperties;
}

/** DD/MM/YYYY date + time, replacing <input type="datetime-local">. */
export function DateTimeInput({ value, onChange, id, style }: DateTimeInputProps) {
  const [date, time = ''] = (value || '').split('T');
  const emit = (d: string, t: string) => onChange({ target: { value: d ? `${d}T${t || '00:00'}` : '' } });
  return (
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', ...style }}>
      <DateInput id={id} value={date || ''} onChange={e => emit(e.target.value, time)} style={{ width: 140 }} />
      <input type="time" value={time} onChange={e => emit(date || '', e.target.value)} style={{ width: 'auto' }} />
    </span>
  );
}
