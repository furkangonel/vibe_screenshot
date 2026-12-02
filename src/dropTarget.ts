import { deviceLayout } from './deviceLayout';
import { getDevice } from './devices';
import type { EditorLayer, LayoutDocument } from './types';
import { effectiveLayer } from './layerUtils';

export type DropTarget = {
  x: number;
  y: number;
  page: number;
  layerId?: string;
  box: { x: number; y: number; width: number; height: number; rotation: number };
  kind: 'screen' | 'image' | 'insert' | 'locked';
};
/** Hit-test in artwork space, not against a selection frame or a whole-window overlay. */
export function locateDrop(
  document: LayoutDocument,
  locale: string,
  x: number,
  y: number,
): DropTarget | null {
  if (x < 0 || x >= document.width * document.pageCount || y < 0 || y >= document.height) return null;
  const page = Math.floor(x / document.width);
  for (const raw of [...document.layers].reverse()) {
    const layer: EditorLayer = effectiveLayer(raw, locale);
    if (
      !layer.visible ||
      (layer.clipPage !== undefined && layer.clipPage !== page) ||
      !['device', 'image'].includes(layer.type)
    )
      continue;
    const angle = (layer.rotation * Math.PI) / 180,
      dx = x - layer.x,
      dy = y - layer.y;
    const localX = dx * Math.cos(angle) + dy * Math.sin(angle),
      localY = -dx * Math.sin(angle) + dy * Math.cos(angle);
    if (localX < 0 || localY < 0 || localX > layer.width || localY > layer.height) continue;
    let box = { x: layer.x, y: layer.y, width: layer.width, height: layer.height, rotation: layer.rotation };
    if (
      layer.type === 'device' &&
      (!getDevice(layer.deviceId).renderMode || getDevice(layer.deviceId).renderMode === 'flat')
    ) {
      const layout = deviceLayout(layer, getDevice(layer.deviceId));
      const left = Math.max(0, layout.screen.x + layout.offsetX),
        top = Math.max(0, layout.screen.y + layout.offsetY);
      const right = Math.min(layer.width, layout.screen.x + layout.offsetX + layout.screen.width);
      const bottom = Math.min(layer.height, layout.screen.y + layout.offsetY + layout.screen.height);
      box = {
        x: layer.x + left * Math.cos(angle) - top * Math.sin(angle),
        y: layer.y + left * Math.sin(angle) + top * Math.cos(angle),
        width: right - left,
        height: bottom - top,
        rotation: layer.rotation,
      };
    }
    return {
      x,
      y,
      page,
      layerId: layer.id,
      box,
      kind: layer.locked ? 'locked' : layer.type === 'device' ? 'screen' : 'image',
    };
  }
  // The footprint shows exactly where a new image will be centered. The image's
  // natural ratio is resolved when the file is read at drop time.
  return {
    x,
    y,
    page,
    kind: 'insert',
    box: { x: page * document.width, y: 0, width: document.width, height: document.height, rotation: 0 },
  };
}
