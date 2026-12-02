import { useState } from 'react';
import { useI18n } from './i18n';

export function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, '');
  if (!/^(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(raw)) return null;
  return '#' + (raw.length <= 4 ? [...raw].map((c) => c + c).join('') : raw).toUpperCase();
}

export default function ColorField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? normalizeHex(value) ?? value;
  const valid = normalizeHex(shown);
  return (
    <div className="hex-color-field">
      <span className="color-well" style={{ backgroundColor: value }} title={label ?? t('Color')}>
        <input
          type="color"
          aria-label={label ?? t('Choose color')}
          value={(normalizeHex(value) ?? '#000000').slice(0, 7)}
          onChange={(event) => {
            setDraft(null);
            onChange(event.target.value.toUpperCase());
          }}
        />
      </span>
      <span className="hex-caption">HEX</span>
      <input
        type="text"
        aria-label={label ? `${label} HEX` : 'HEX'}
        spellCheck={false}
        autoComplete="off"
        value={shown}
        aria-invalid={!valid}
        maxLength={9}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (valid) onChange(valid);
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && valid) {
            onChange(valid);
            setDraft(null);
          }
          if (event.key === 'Escape') setDraft(null);
        }}
      />
    </div>
  );
}
