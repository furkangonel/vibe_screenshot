import type { EditorLayer, ImageLayer } from './types';

export function keepsAspectRatio(layer: EditorLayer) {
  return layer.type === 'device' || (layer.lockAspectRatio ?? layer.type === 'image');
}

export function resizeDimensions(layer: EditorLayer, axis: 'width' | 'height', value: number) {
  const next = Math.max(1, Math.min(100_000, Number.isFinite(value) ? value : layer[axis]));
  if (!keepsAspectRatio(layer)) return { [axis]: next };
  const minimumScale = Math.max(1 / layer.width, 1 / layer.height);
  const maximumScale = Math.min(100_000 / layer.width, 100_000 / layer.height);
  const scale = Math.min(maximumScale, Math.max(minimumScale, next / layer[axis]));
  return { width: layer.width * scale, height: layer.height * scale };
}

/** Trim transparent letterboxing from a contain frame without moving its artwork. */
export function fitImageFrame(layer: ImageLayer, naturalWidth: number, naturalHeight: number) {
  if (naturalWidth <= 0 || naturalHeight <= 0) return layer;
  const scale = Math.min(layer.width / naturalWidth, layer.height / naturalHeight);
  const width = naturalWidth * scale,
    height = naturalHeight * scale;
  const dx = (layer.width - width) / 2,
    dy = (layer.height - height) / 2;
  const angle = (layer.rotation * Math.PI) / 180;
  return {
    ...layer,
    width,
    height,
    x: layer.x + dx * Math.cos(angle) - dy * Math.sin(angle),
    y: layer.y + dx * Math.sin(angle) + dy * Math.cos(angle),
    lockAspectRatio: true,
    fit: 'contain' as const,
  };
}
