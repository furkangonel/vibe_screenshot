import { ImagePlus, RotateCcw, Upload } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { changeBackground, pageBackground, resetPageBackground, type PageBackground } from './background';
import ColorField from './ColorField';
import FileDrop from './FileDrop';
import { readFileAsDataUrl } from './files';
import { useI18n } from './i18n';
import type { LayoutDocument } from './types';

function Control({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="field">
      <span className="field-label">{title}</span>
      {children}
    </div>
  );
}
export default function BackgroundInspector({
  document,
  activePage,
  onChange,
}: {
  document: LayoutDocument;
  activePage: number;
  onChange: (update: (d: LayoutDocument) => LayoutDocument) => void;
}) {
  const { t } = useI18n();
  const [scope, setScope] = useState<'page' | 'shared'>('page');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const background = scope === 'page' ? pageBackground(document.background, activePage) : document.background;
  const custom = Boolean(
    document.background.pageOverrides?.[activePage] || document.background.pageImages?.[activePage],
  );
  const change = (patch: Partial<PageBackground>) =>
    onChange((d) => changeBackground(d, scope === 'page' ? activePage : null, patch));
  const image = background.imageSrc;
  async function upload(file?: File) {
    if (!file) return;
    try {
      const src = await readFileAsDataUrl(file);
      change({ type: 'image', imageSrc: src });
      setError('');
    } catch {
      setError(t('imageFailed'));
    }
  }
  return (
    <section className="inspector-group background-editor" aria-label={t('Background')}>
      <div className="section-heading">
        <h3>{t('Background')}</h3>
        <span className="scope-caption">
          {t('Screenshot')} {activePage + 1}
        </span>
      </div>
      <div className="segmented background-scope">
        <button
          aria-pressed={scope === 'page'}
          className={scope === 'page' ? 'active' : ''}
          onClick={() => setScope('page')}
        >
          {t('This screenshot')}
        </button>
        <button
          aria-pressed={scope === 'shared'}
          className={scope === 'shared' ? 'active' : ''}
          onClick={() => setScope('shared')}
        >
          {t('Shared style')}
        </button>
      </div>
      <div className="scope-status">
        <span>
          {t(
            scope === 'shared'
              ? 'Default for screenshots without a custom background.'
              : custom
                ? 'Custom background'
                : 'Using shared style',
          )}
        </span>
        {scope === 'page' && custom && (
          <button className="text-button" onClick={() => onChange((d) => resetPageBackground(d, activePage))}>
            <RotateCcw size={12} />
            {t('Reset')}
          </button>
        )}
      </div>
      <Control title={t('Background type')}>
        <div className="segmented background-types">
          {(['solid', 'linear', 'image'] as const).map((type) => (
            <button
              key={type}
              aria-pressed={background.type === type}
              className={background.type === type ? 'active' : ''}
              onClick={() => change({ type })}
            >
              {t(type === 'solid' ? 'Color' : type === 'linear' ? 'Gradient' : 'Image')}
            </button>
          ))}
        </div>
      </Control>
      {background.type !== 'image' && (
        <div className={background.type === 'linear' ? 'two-fields' : ''}>
          <Control title={t(background.type === 'linear' ? 'Start color' : 'Color')}>
            <ColorField value={background.color} onChange={(color) => change({ color })} />
          </Control>
          {background.type === 'linear' && (
            <Control title={t('End color')}>
              <ColorField value={background.color2} onChange={(color2) => change({ color2 })} />
            </Control>
          )}
        </div>
      )}
      {background.type === 'linear' && (
        <Control title={t('Gradient angle')}>
          <input
            aria-label={t('Gradient angle')}
            type="number"
            value={background.angle}
            onChange={(e) => change({ angle: Number(e.target.value) || 0 })}
          />
        </Control>
      )}
      {background.type === 'image' && (
        <>
          <FileDrop label={t('Drop background for this panel')} onFiles={(files) => void upload(files[0])}>
            <button className="background-preview" onClick={() => input.current?.click()}>
              {image ? <img src={image} alt="" /> : <ImagePlus size={24} />}
              <span>
                <Upload size={13} />
                {t(image ? 'Replace image' : 'Choose image')}
              </span>
            </button>
          </FileDrop>
          <input
            ref={input}
            type="file"
            className="sr-only"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="two-fields">
            <Control title={t('Fit')}>
              <select
                aria-label={t('Background fit')}
                value={background.imageFit ?? 'cover'}
                onChange={(e) => change({ imageFit: e.target.value as PageBackground['imageFit'] })}
              >
                <option value="cover">{t('Cover')}</option>
                <option value="contain">{t('Contain')}</option>
                <option value="fill">{t('Stretch')}</option>
              </select>
            </Control>
            <Control title={t('Image opacity')}>
              <input
                type="number"
                aria-label={t('Image opacity')}
                min={0}
                max={100}
                value={Math.round((background.imageOpacity ?? 1) * 100)}
                onChange={(e) =>
                  change({ imageOpacity: Math.min(100, Math.max(0, Number(e.target.value))) / 100 })
                }
              />
            </Control>
          </div>
          <Control title={t('Fallback color')}>
            <ColorField value={background.color} onChange={(color) => change({ color })} />
          </Control>
        </>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {scope === 'page' && (
        <button
          className="button ghost apply-background-all"
          onClick={() =>
            onChange((d) => ({
              ...d,
              background: { ...pageBackground(d.background, activePage), pageOverrides: {}, pageImages: {} },
            }))
          }
        >
          {t('Apply this style to all screenshots')}
        </button>
      )}
    </section>
  );
}
