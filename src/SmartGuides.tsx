import { keepsAspectRatio } from './geometry';
import Konva from 'konva';
import { useEffect, useRef, type RefObject } from 'react';
import { Group } from 'react-konva';
import { layerBounds, layerPage } from './editorActions';
import { useI18n } from './i18n';
import { effectiveLayer } from './layerUtils';
import {
  resizeOrigin,
  snapPosition,
  snapSize,
  type Box,
  type Guide,
  type GuideAnchor,
} from './guideGeometry';
import type { LayoutDocument } from './types';

const anchorLabels: Record<GuideAnchor, string> = {
  left: 'Left edge',
  right: 'Right edge',
  top: 'Top edge',
  bottom: 'Bottom edge',
  horizontalCenter: 'Horizontal center',
  verticalCenter: 'Vertical center',
};
const guideColors = { align: '#b51e79', spacing: '#93610d', size: '#7046ba' };

function dimensionLine(box: Box & { rotation: number }, width: boolean, gap: number) {
  const angle = (box.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const point = (x: number, y: number) => [box.x + x * cos - y * sin, box.y + x * sin + y * cos];
  return width
    ? [...point(0, -gap), ...point(box.width, -gap)]
    : [...point(box.width + gap, 0), ...point(box.width + gap, box.height)];
}

export default function SmartGuides({
  stageRef,
  document,
  locale,
  zoom,
  enabled,
  snapDistance = 5,
  crossCanvas = true,
}: {
  stageRef: RefObject<Konva.Stage | null>;
  document: LayoutDocument;
  locale: string;
  zoom: number;
  enabled: boolean;
  snapDistance?: number;
  crossCanvas?: boolean;
}) {
  const { t } = useI18n();
  const groupRef = useRef<Konva.Group>(null);
  useEffect(() => {
    const stage = stageRef.current,
      group = groupRef.current;
    if (!stage || !group || !enabled) return;
    let signature = '';
    function clear() {
      if (!signature) return;
      signature = '';
      group!.destroyChildren();
      group!.getLayer()?.batchDraw();
    }
    function draw(guides: Guide[], references: (Box & { id: string; name: string })[], page: number) {
      const names = new Map(references.map((reference) => [reference.id, reference.name]));
      const next = JSON.stringify(guides);
      if (signature === next) return;
      signature = next;
      group!.destroyChildren();
      const outlined = new Set<string>();
      for (const guide of guides) {
        for (const id of guide.referenceIds ?? []) {
          const reference = references.find((box) => box.id === id);
          if (!reference || outlined.has(id)) continue;
          outlined.add(id);
          group!.add(
            new Konva.Rect({
              x: reference.x,
              y: reference.y,
              width: reference.width,
              height: reference.height,
              stroke: guideColors[guide.kind],
              strokeWidth: 1.5 / zoom,
              dash: [5 / zoom, 3 / zoom],
              listening: false,
            }),
          );
        }
      }
      const labels: Konva.Label[] = [];
      for (const guide of guides) {
        const color = guideColors[guide.kind];
        group!.add(
          new Konva.Line({
            points: guide.points,
            stroke: '#fff',
            opacity: 0.85,
            strokeWidth: 3.5 / zoom,
            listening: false,
          }),
          new Konva.Line({
            points: guide.points,
            stroke: color,
            strokeWidth: 1.5 / zoom,
            listening: false,
          }),
        );
        const [x1, y1, x2, y2] = guide.points;
        if (guide.kind !== 'align') {
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const capX = (4 * Math.sin(angle)) / zoom;
          const capY = (4 * Math.cos(angle)) / zoom;
          for (const [x, y] of [
            [x1, y1],
            [x2, y2],
          ]) {
            group!.add(
              new Konva.Line({
                points: [x - capX, y + capY, x + capX, y - capY],
                stroke: color,
                strokeWidth: 1.5 / zoom,
                listening: false,
              }),
            );
          }
        }
        for (const [x, y] of guide.markers ?? []) {
          group!.add(
            new Konva.Circle({
              x,
              y,
              radius: 3 / zoom,
              fill: color,
              stroke: '#fff',
              strokeWidth: 1 / zoom,
              listening: false,
            }),
          );
        }
        let caption = guide.label;
        const match = guide.alignment;
        if (match) {
          const screenshot = `${t('Screenshot')} ${match.page + 1}`;
          const name = match.referenceId ? names.get(match.referenceId) : undefined;
          const target = name ? (match.page === page ? name : `${screenshot} · ${name}`) : screenshot;
          const targetAnchor = t(anchorLabels[match.target]);
          caption =
            match.source === match.target
              ? `${target} · ${targetAnchor}`
              : `${t(anchorLabels[match.source])} ↔ ${target} · ${targetAnchor}`;
        }
        if (caption) {
          const [x, y] = guide.labelAt ?? [(x1 + x2) / 2, (y1 + y2) / 2];
          const label = new Konva.Label({ x, y, listening: false });
          label.add(new Konva.Tag({ fill: color, cornerRadius: 5 / zoom }));
          const labelText = new Konva.Text({
            text: caption,
            fontSize: 11 / zoom,
            fontFamily: '-apple-system, sans-serif',
            padding: 5 / zoom,
            fill: '#fff',
          });
          if (labelText.width() > 260 / zoom)
            labelText.setAttrs({ width: 260 / zoom, wrap: 'none', ellipsis: true });
          label.add(labelText);
          const canvasWidth = document.width * document.pageCount;
          const gap = 7 / zoom;
          const above = y - labelText.height() - gap;
          const below = y + gap;
          // Put the two alignment badges on opposite sides when both axes snap.
          const preferBelow = guide.kind === 'align' && y1 === y2;
          const fitsBelow = below + labelText.height() <= document.height;
          label.position({
            x: Math.max(0, Math.min(canvasWidth - labelText.width(), x - labelText.width() / 2)),
            y: (preferBelow || above < 0) && fitsBelow ? below : Math.max(0, above),
          });
          labels.push(label);
        }
      }
      group!.add(...labels);
      group!.getLayer()?.batchDraw();
    }
    const move = (event: Konva.KonvaEventObject<DragEvent | PointerEvent>) => {
      const node = event.target;
      const id = node.id().replace(/^node-/, '');
      const source = document.layers.find((l) => l.id === id);
      // Transformer mirrors drag/transform events after the actual object.
      // Ignore those helper events instead of erasing the object's guides.
      if (!source) return;
      if (source.locked || !source.visible || event.evt?.altKey) {
        clear();
        return;
      }
      const layer = effectiveLayer(source, locale);
      const peers = document.layers
        .filter((l) => l.id !== id && l.visible && l.opacity > 0)
        .map((l) => effectiveLayer(l, locale))
        .map((layer) => ({ layer, page: layerPage(layer, document), bounds: layerBounds(layer) }))
        .filter(({ page }) => page >= 0 && page < document.pageCount);
      const references = peers.map(({ layer, page, bounds }) => ({
        ...bounds,
        id: layer.id,
        name: layer.name,
        page,
      }));
      const tolerance = snapDistance / zoom;
      const box = layerBounds({ ...layer, x: node.x(), y: node.y() });
      const page =
        layer.clipPage ??
        Math.max(0, Math.min(document.pageCount - 1, Math.floor((box.x + box.width / 2) / document.width)));
      if (event.type === 'dragmove') {
        const snap = snapPosition(
          box,
          references,
          document.width,
          document.height,
          page,
          tolerance,
          crossCanvas,
        );
        node.position({ x: node.x() + snap.dx, y: node.y() + snap.dy });
        draw(snap.guides, references, page);
      } else if (event.type === 'transform') {
        const transformer = stage.findOne('Transformer') as Konva.Transformer | undefined;
        const anchor = transformer?.getActiveAnchor() ?? '';
        if (!anchor || anchor === 'rotater') {
          clear();
          return;
        }
        const width = layer.width * node.scaleX(),
          height = layer.height * node.scaleY();
        const sizes = peers
          .filter(
            (peer) =>
              (crossCanvas || peer.page === page) && Math.abs(peer.layer.rotation - layer.rotation) < 0.1,
          )
          .map(({ layer }) => ({
            x: layer.x,
            y: layer.y,
            width: layer.width,
            height: layer.height,
            id: layer.id,
            rotation: layer.rotation,
          }));
        // An edge handle may only snap the dimension it changes.
        const dimension = anchor.endsWith('-center')
          ? 'height'
          : anchor.startsWith('middle-')
            ? 'width'
            : undefined;
        const result = snapSize(
          width,
          height,
          sizes,
          tolerance,
          !dimension && keepsAspectRatio(layer),
          dimension,
        );
        node.position(
          resizeOrigin(
            { x: node.x(), y: node.y(), width, height },
            result.width,
            result.height,
            anchor,
            node.rotation(),
          ),
        );
        node.scale({ x: result.width / layer.width, y: result.height / layer.height });
        transformer?.forceUpdate();
        const guides: Guide[] = [];
        for (const match of result.matches) {
          const horizontal = match.axis === 'width';
          const reference = sizes.find((size) => size.id === match.reference.id)!;
          for (const box of [
            {
              x: node.x(),
              y: node.y(),
              width: result.width,
              height: result.height,
              rotation: node.rotation(),
            },
            reference,
          ]) {
            guides.push({
              kind: 'size',
              points: dimensionLine(box, horizontal, 10 / zoom),
              label: `${t(horizontal ? 'Width' : 'Height')} · ${Math.round(match.value)} px`,
              referenceIds: [reference.id],
            });
          }
        }
        draw(guides, references, page);
      }
    };
    stage.on('dragmove.smartGuides', move);
    stage.on('dragend.smartGuides', clear);
    // Konva transform events are fired directly on the transformed node and
    // do not bubble to the stage, unlike drag events.
    const objects = stage.find((node: Konva.Node) => node.id().startsWith('node-'));
    for (const object of objects) {
      object.on('transform.smartGuides', move);
      object.on('transformend.smartGuides', clear);
    }
    return () => {
      stage.off('.smartGuides');
      for (const object of objects) object.off('.smartGuides');
      clear();
    };
  }, [stageRef, document, locale, zoom, enabled, snapDistance, crossCanvas, t]);
  return <Group ref={groupRef} name="smart-guides" listening={false} />;
}
