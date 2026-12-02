import { Check, ChevronDown, Search } from 'lucide-react';
import { useState } from 'react';
import Dialog from './Dialog';
import { FONT_CHOICES } from './fonts';
import { useI18n } from './i18n';
export default function FontPicker({ value, onChange }: { value: string; onChange: (font: string) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState('');
  const [category, setCategory] = useState('All fonts');
  const name =
    FONT_CHOICES.find((font) => font.family === value)?.name ?? value.split(',')[0].replace(/["']/g, '');
  const fonts = FONT_CHOICES.filter(
    (font) =>
      (category === 'All fonts' || font.category === category) &&
      `${font.name} ${font.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <button
        className="font-picker-trigger"
        aria-label={t('Font family')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span style={{ fontFamily: value }}>{name}</span>
        <ChevronDown size={13} />
      </button>
      {open && (
        <Dialog title={t('Choose a typeface')} onClose={() => setOpen(false)} wide>
          <div className="font-search">
            <Search size={16} />
            <input
              autoFocus
              aria-label={t('Search fonts')}
              placeholder={t('Search fonts')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="font-categories" aria-label={t('Font categories')}>
            {['All fonts', 'Sans serif', 'Serif', 'Display', 'Monospace'].map((c) => (
              <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>
                {t(c)}
              </button>
            ))}
          </div>
          <div className="font-results" aria-label={t('Typefaces')}>
            {fonts.map((font) => (
              <button
                key={font.family}
                aria-pressed={font.family === value}
                onClick={() => {
                  onChange(font.family);
                  setOpen(false);
                }}
              >
                <span className="font-choice-name">
                  {font.name}
                  <small>{t(font.category)}</small>
                </span>
                <span className="font-choice-preview" style={{ fontFamily: font.family }}>
                  Aa
                </span>
                {font.family === value && <Check size={15} />}
              </button>
            ))}
            {!fonts.length && <p>{t('No matching fonts')}</p>}
          </div>
          <p className="font-footnote">
            {t(
              'Fonts use the typefaces installed on this device. A matching fallback is used when unavailable.',
            )}
          </p>
        </Dialog>
      )}
    </>
  );
}
