import {
  GripVertical,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  ImagePlus,
  Layers3,
  Link2,
  Lock,
  Shapes,
  Smartphone,
  Type,
  Unlock,
} from 'lucide-react';
import { useState } from 'react';
import { layerPages } from './editorActions';
import { effectiveLayer } from './layerUtils';
import { useI18n } from './i18n';
import type { EditorLayer, LayoutDocument } from './types';

export default function LayerPanel({
  document,
  locale,
  selectedId,
  onSelect,
  onChange,
  onPage,
  onReorder,
}: {
  document: LayoutDocument;
  locale: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<EditorLayer>) => void;
  onPage: (page: number) => void;
  onReorder: (id: string, target: string, edge: 'before' | 'after') => void;
}) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [dragged, setDragged] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; edge: 'before' | 'after' } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const layers = [...document.layers]
    .reverse()
    .map((layer) => ({ layer, pages: layerPages(effectiveLayer(layer, locale), document) }));
  const groups = Array.from({ length: document.pageCount }, (_, page) => ({
    id: `${document.id}:${page}`,
    page,
    label: `${t('Screenshot')} ${String(page + 1).padStart(2, '0')}`,
    entries: layers.filter((item) => item.pages.includes(page)),
  }));
  const outside = layers.filter((item) => !item.pages.length);
  if (outside.length)
    groups.push({
      id: `${document.id}:outside`,
      page: -1,
      label: t('Outside screenshots'),
      entries: outside,
    });
  return (
    <section
      className="panel-section layers-section"
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setDrop(null);
      }}
    >
      <div className="section-heading">
        <span>{t('Layers')}</span>
        <Layers3 size={14} />
      </div>
      <p className="layer-order-hint" id="layer-order-hint">
        {t('Top layers appear in front. Drag to arrange.')}
      </p>
      <span role="status" className="sr-only">
        {announcement}
      </span>
      <div className="layer-list">
        {groups.map((group) => (
          <div className="layer-page-group" key={group.id}>
            <button
              className="layer-page-heading"
              aria-expanded={!collapsed.includes(group.id)}
              onClick={() => {
                setCollapsed((current) =>
                  current.includes(group.id)
                    ? current.filter((id) => id !== group.id)
                    : [...current, group.id],
                );
                if (group.page >= 0) onPage(group.page);
              }}
            >
              {collapsed.includes(group.id) ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              <span>{group.label}</span>
              <small>{group.entries.length}</small>
            </button>
            {!collapsed.includes(group.id) &&
              group.entries.map(({ layer, pages }) => (
                <div
                  key={layer.id}
                  draggable
                  data-layer-id={layer.id}
                  className={`layer-row ${selectedId === layer.id ? 'selected' : ''} ${dragged === layer.id ? 'is-dragging' : ''} ${drop?.id === layer.id ? `drop-${drop.edge}` : ''}`}
                  onDragStart={(event) => {
                    event.stopPropagation();
                    event.dataTransfer.setData('application/x-vibe-layer', layer.id);
                    event.dataTransfer.effectAllowed = 'move';
                    setDragged(layer.id);
                    onSelect(layer.id);
                  }}
                  onDragOver={(event) => {
                    if (!event.dataTransfer.types.includes('application/x-vibe-layer')) return;
                    event.preventDefault();
                    event.stopPropagation();
                    event.dataTransfer.dropEffect = 'move';
                    const rect = event.currentTarget.getBoundingClientRect();
                    const edge = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                    setDrop((current) =>
                      current?.id === layer.id && current.edge === edge ? current : { id: layer.id, edge },
                    );
                  }}
                  onDrop={(event) => {
                    const id = event.dataTransfer.getData('application/x-vibe-layer');
                    if (!id) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const rect = event.currentTarget.getBoundingClientRect();
                    onReorder(id, layer.id, event.clientY < rect.top + rect.height / 2 ? 'before' : 'after');
                    setDrop(null);
                    setDragged(null);
                    setAnnouncement(t('Layer order updated'));
                  }}
                  onDragEnd={() => {
                    setDrop(null);
                    setDragged(null);
                  }}
                  onKeyDown={(event) => {
                    if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const index = document.layers.findIndex((l) => l.id === layer.id);
                    const target = document.layers[index + (event.key === 'ArrowUp' ? 1 : -1)];
                    if (target) {
                      onReorder(layer.id, target.id, event.key === 'ArrowUp' ? 'before' : 'after');
                      setAnnouncement(t('Layer order updated'));
                    }
                  }}
                >
                  <GripVertical size={12} className="layer-grip" aria-hidden="true" />
                  <button
                    className="layer-select"
                    aria-label={layer.name}
                    aria-describedby="layer-order-hint"
                    onClick={() => {
                      if (group.page >= 0) onPage(group.page);
                      onSelect(layer.id);
                    }}
                  >
                    <span className="layer-icon">
                      {layer.type === 'text' ? (
                        <Type size={14} />
                      ) : layer.type === 'device' ? (
                        <Smartphone size={14} />
                      ) : layer.type === 'image' ? (
                        <ImagePlus size={14} />
                      ) : (
                        <Shapes size={14} />
                      )}
                    </span>
                    <span className="layer-name">{layer.name}</span>
                    {pages.length > 1 && (
                      <Link2 size={12} className="shared-layer" aria-label={t('Across screenshots')} />
                    )}
                  </button>
                  <button
                    className="layer-mini-action"
                    aria-label={t(layer.visible ? 'Hide layer' : 'Show layer')}
                    onClick={() => onChange(layer.id, { visible: !layer.visible })}
                  >
                    {layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button
                    className="layer-mini-action"
                    aria-label={t(layer.locked ? 'Unlock layer' : 'Lock layer')}
                    onClick={() => onChange(layer.id, { locked: !layer.locked })}
                  >
                    {layer.locked ? <Lock size={13} /> : <Unlock size={13} />}
                  </button>
                </div>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}
