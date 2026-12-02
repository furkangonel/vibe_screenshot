import { cloneLayer } from './projectCloning';
import type { EditorLayer, ScreenshotProject } from './types';
import { createId } from './id';
import { layerPage } from './editorActions';
import { parseProject } from './projectValidation';

export const CLIPBOARD_MIME = 'application/x-vibe-screenshots-layer';
export const CLIPBOARD_PREFIX = 'VIBE_SCREENSHOTS_LAYER_V1\n';
export type LayerClipboard = {
  kind: 'vibe-screenshots/layer';
  version: 1;
  layer: EditorLayer;
  copy?: Record<string, string>;
  page: number;
  pageWidth: number;
  pageHeight: number;
};
export function copyLayer(
  project: ScreenshotProject,
  documentId: string,
  layerId: string,
): LayerClipboard | null {
  const document = project.documents.find((d) => d.id === documentId);
  const layer = document?.layers.find((l) => l.id === layerId);
  if (!document || !layer) return null;
  return {
    kind: 'vibe-screenshots/layer',
    version: 1,
    layer: cloneLayer(layer),
    ...(layer.type === 'text' ? { copy: { ...project.copy[layer.translationKey] } } : {}),
    page: Math.max(0, layerPage(layer, document)),
    pageWidth: document.width,
    pageHeight: document.height,
  };
}
export function readLayerClipboard(text: string): LayerClipboard | null {
  if (!text.startsWith(CLIPBOARD_PREFIX) || text.length > 32_000_000) return null;
  try {
    const value = JSON.parse(text.slice(CLIPBOARD_PREFIX.length));
    if (
      value?.kind !== 'vibe-screenshots/layer' ||
      value.version !== 1 ||
      !value.layer ||
      !Number.isFinite(value.pageWidth) ||
      value.pageWidth <= 0 ||
      !Number.isFinite(value.pageHeight) ||
      value.pageHeight <= 0 ||
      !Number.isInteger(value.page) ||
      value.page < 0
    )
      return null;
    return value;
  } catch {
    return null;
  }
}
export function pasteLayer(
  project: ScreenshotProject,
  documentId: string,
  page: number,
  clipboard: LayerClipboard,
) {
  const document = project.documents.find((d) => d.id === documentId);
  if (!document || page < 0 || page >= document.pageCount) throw new Error('Choose a screenshot first.');
  const layer = cloneLayer(clipboard.layer);
  layer.id = createId(layer.type);
  layer.name = `${layer.name} copy`;
  layer.locked = false;
  const dx = page * document.width - clipboard.page * clipboard.pageWidth + 24;
  layer.x += dx;
  layer.y += 24;
  if (layer.clipPage !== undefined) layer.clipPage = page;
  let copy = project.copy;
  if (layer.type === 'text') {
    // A pasted text must not silently change another project's translation key.
    const original = layer.translationKey;
    let key = original,
      suffix = 2;
    if (JSON.stringify(copy[key] ?? {}) !== JSON.stringify(clipboard.copy ?? {})) {
      while (Object.hasOwn(copy, key)) key = `${original}_${suffix++}`;
    }
    layer.translationKey = key;
    copy = { ...copy, [key]: { ...clipboard.copy } };
    layer.localeOverrides = Object.fromEntries(
      Object.entries(layer.localeOverrides).map(([code, style]) => [
        code,
        {
          ...style,
          ...(style.x === undefined ? {} : { x: style.x + dx }),
          ...(style.y === undefined ? {} : { y: style.y + 24 }),
        },
      ]),
    );
  }
  const next = {
    ...project,
    copy,
    copyOrder: [...new Set([...(project.copyOrder ?? Object.keys(project.copy)), ...Object.keys(copy)])],
    documents: project.documents.map((d) =>
      d.id === documentId ? { ...d, layers: [...d.layers, layer] } : d,
    ),
  };
  parseProject(next);
  return { project: next, layerId: layer.id };
}
