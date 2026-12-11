export type Box = { x: number; y: number; width: number; height: number };
export type GuideAnchor = 'left' | 'horizontalCenter' | 'right' | 'top' | 'verticalCenter' | 'bottom';
export type Guide = {
  points: number[];
  kind: 'align' | 'size' | 'spacing';
  label?: string;
  alignment?: { source: GuideAnchor; target: GuideAnchor; referenceId?: string; page: number };
  labelAt?: [number, number];
  markers?: [number, number][];
  referenceIds?: string[];
};
type Reference = Box & { id: string; page?: number };
type Axis = 'x' | 'y';

const axisGeometry = {
  x: { extent: 'width', cross: 'y', crossExtent: 'height', anchors: ['left', 'horizontalCenter', 'right'] },
  y: { extent: 'height', cross: 'x', crossExtent: 'width', anchors: ['top', 'verticalCenter', 'bottom'] },
} as const;
const anchorFactors = [0, 0.5, 1];
const linePoints = (axis: Axis, position: number, from: number, to: number) =>
  axis === 'x' ? [position, from, position, to] : [from, position, to, position];
const point = (axis: Axis, position: number, cross: number): [number, number] =>
  axis === 'x' ? [position, cross] : [cross, position];
const referencePage = (reference: Reference, pageWidth: number) =>
  reference.page ?? Math.floor((reference.x + reference.width / 2) / pageWidth);

export function snapPosition(
  box: Box,
  references: Reference[],
  pageWidth: number,
  pageHeight: number,
  page: number,
  tolerance: number,
  crossCanvas = true,
) {
  const pageBox = { x: page * pageWidth, y: 0, width: pageWidth, height: pageHeight };
  const local = references.filter((reference) => referencePage(reference, pageWidth) === page);
  const eligible = crossCanvas ? references : local;
  const spacing = snapSpacing(box, local, tolerance);

  function closest(axis: Axis) {
    const { extent, cross, crossExtent, anchors } = axisGeometry[axis];
    type Match = {
      delta: number;
      position: number;
      targetPosition: number;
      source: GuideAnchor;
      target: GuideAnchor;
      targetPage: number;
      reference?: Reference;
      distance: number;
    };
    let best: Match | undefined;
    function consider(targetBox: Box, targetPage: number, reference?: Reference) {
      // Cross-page vertical guides compare horizontal offsets relative to each
      // screenshot, while horizontal guides share the same real y coordinate.
      const projectedOffset = axis === 'x' ? (page - targetPage) * pageWidth : 0;
      const distance = Math.max(
        0,
        targetBox[cross] - (box[cross] + box[crossExtent]),
        box[cross] - (targetBox[cross] + targetBox[crossExtent]),
      );
      for (const [targetIndex, targetFactor] of anchorFactors.entries()) {
        const targetPosition = targetBox[axis] + targetBox[extent] * targetFactor;
        const position = targetPosition + projectedOffset;
        for (const [sourceIndex, sourceFactor] of anchorFactors.entries()) {
          if (!reference && sourceIndex !== targetIndex) continue;
          const delta = position - (box[axis] + box[extent] * sourceFactor);
          if (Math.abs(delta) > tolerance) continue;
          const source = anchors[sourceIndex];
          const target = anchors[targetIndex];
          if (best) {
            const difference = Math.abs(delta) - Math.abs(best.delta);
            // For equally precise snaps, prefer the current screenshot,
            // matching edges/centers, and the visually closest reference.
            const priority = [
              difference,
              Number(targetPage !== page) - Number(best.targetPage !== page),
              Number(source !== target) - Number(best.source !== best.target),
              Number(!reference) - Number(!best.reference),
              distance - best.distance,
            ].find((value) => Math.abs(value) > 0.01);
            if (priority === undefined || priority > 0) continue;
          }
          best = { delta, position, targetPosition, source, target, targetPage, reference, distance };
        }
      }
    }
    consider(pageBox, page);
    for (const reference of eligible) consider(reference, referencePage(reference, pageWidth), reference);
    return best;
  }

  const x = closest('x');
  const y = closest('y');
  const gapX = spacing.x && (!x || Math.abs(spacing.x.delta) < Math.abs(x.delta)) ? spacing.x : null;
  const gapY = spacing.y && (!y || Math.abs(spacing.y.delta) < Math.abs(y.delta)) ? spacing.y : null;
  const dx = gapX?.delta ?? x?.delta ?? 0;
  const dy = gapY?.delta ?? y?.delta ?? 0;
  const moved = { ...box, x: box.x + dx, y: box.y + dy };
  const guides: Guide[] = [];
  for (const axis of ['x', 'y'] as const) {
    const gap = axis === 'x' ? gapX : gapY;
    if (gap) {
      const crossDelta = axis === 'x' ? dy : dx;
      guides.push(
        ...gap.guides.map((guide) => ({
          ...guide,
          points: guide.points.map(
            (value, index) => value + (index % 2 === (axis === 'x' ? 1 : 0) ? crossDelta : 0),
          ),
        })),
      );
      continue;
    }
    const match = axis === 'x' ? x : y;
    if (!match) continue;
    const { cross, crossExtent } = axisGeometry[axis];
    const target = match.reference ?? pageBox;
    const sourceMiddle = moved[cross] + moved[crossExtent] / 2;
    const targetMiddle = target[cross] + target[crossExtent] / 2;
    const sourcePoint = point(axis, match.position, sourceMiddle);
    const targetPoint = point(axis, match.targetPosition, targetMiddle);
    const projected = match.targetPosition !== match.position;
    guides.push({
      kind: 'align',
      points: linePoints(
        axis,
        match.position,
        projected ? moved[cross] : Math.min(moved[cross], target[cross]),
        projected
          ? moved[cross] + moved[crossExtent]
          : Math.max(moved[cross] + moved[crossExtent], target[cross] + target[crossExtent]),
      ),
      alignment: {
        source: match.source,
        target: match.target,
        referenceId: match.reference?.id,
        page: match.targetPage,
      },
      referenceIds: match.reference ? [match.reference.id] : [],
      labelAt: point(axis, match.position, axis === 'x' ? moved.y : sourceMiddle),
      markers: projected ? [sourcePoint] : [sourcePoint, targetPoint],
    });
    if (projected) {
      guides.push({
        kind: 'align',
        points: linePoints(axis, match.targetPosition, target[cross], target[cross] + target[crossExtent]),
        markers: [targetPoint],
      });
    }
  }
  return { dx, dy, guides };
}

export function snapSpacing(box: Box, references: Reference[], tolerance: number) {
  type Match = { delta: number; gap: number; guides: Guide[] };
  let x: Match | null = null,
    y: Match | null = null;
  // Work independently on each axis. Match existing neighboring gaps as well
  // as centering an object between two neighbors; never compare unrelated rows.
  for (const axis of ['x', 'y'] as const) {
    const extent = axis === 'x' ? 'width' : 'height';
    const cross = axis === 'x' ? 'y' : 'x';
    const crossExtent = axis === 'x' ? 'height' : 'width';
    const peers = references
      .filter((r) => r[cross] < box[cross] + box[crossExtent] && r[cross] + r[crossExtent] > box[cross])
      .sort((a, b) => a[axis] - b[axis]);
    const before = peers.filter((r) => r[axis] + r[extent] <= box[axis] + tolerance).at(-1);
    const after = peers.find((r) => r[axis] >= box[axis] + box[extent] - tolerance);
    const candidates: Match[] = [];
    const line = (from: number, to: number, gap: number, referenceIds: string[]): Guide => {
      const mid = box[cross] + box[crossExtent] / 2;
      return {
        kind: 'spacing',
        points: axis === 'x' ? [from, mid, to, mid] : [mid, from, mid, to],
        label: String(Math.round(gap)),
        referenceIds,
      };
    };
    if (before && after && before.id !== after.id) {
      const gap = (after[axis] - before[axis] - before[extent] - box[extent]) / 2;
      const target = before[axis] + before[extent] + gap;
      if (gap >= 0)
        candidates.push({
          delta: target - box[axis],
          gap,
          guides: [
            line(before[axis] + before[extent], target, gap, [before.id]),
            line(target + box[extent], after[axis], gap, [after.id]),
          ],
        });
    }
    for (let i = 1; i < peers.length; i++) {
      const a = peers[i - 1],
        b = peers[i];
      const gap = b[axis] - a[axis] - a[extent];
      if (gap < 0) continue;
      for (const neighbor of [before, after]) {
        if (!neighbor) continue;
        // Only extend a gap on the same side, so a move cannot jump over a peer.
        if (neighbor === before && b[axis] > box[axis] + tolerance) continue;
        if (neighbor === after && a[axis] < box[axis] + box[extent] - tolerance) continue;
        const target =
          neighbor === before ? neighbor[axis] + neighbor[extent] + gap : neighbor[axis] - gap - box[extent];
        candidates.push({
          delta: target - box[axis],
          gap,
          guides: [
            line(a[axis] + a[extent], b[axis], gap, [a.id, b.id]),
            neighbor === before
              ? line(neighbor[axis] + neighbor[extent], target, gap, [neighbor.id])
              : line(target + box[extent], neighbor[axis], gap, [neighbor.id]),
          ],
        });
      }
    }
    const match =
      candidates
        .filter((c) => Math.abs(c.delta) <= tolerance)
        .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0] ?? null;
    if (axis === 'x') x = match;
    else y = match;
  }
  return { x, y };
}

export function snapSize(
  width: number,
  height: number,
  references: Reference[],
  tolerance: number,
  keepRatio: boolean,
  dimension?: 'width' | 'height',
) {
  const matches = references
    .flatMap((reference) => [
      { axis: 'width' as const, delta: Math.abs(reference.width - width), value: reference.width, reference },
      {
        axis: 'height' as const,
        delta: Math.abs(reference.height - height),
        value: reference.height,
        reference,
      },
    ])
    .filter((match) => match.delta <= tolerance && (!dimension || match.axis === dimension))
    .sort((a, b) => a.delta - b.delta);
  let nextWidth = width,
    nextHeight = height;
  const chosen = keepRatio
    ? matches.slice(0, 1)
    : [matches.find((m) => m.axis === 'width'), matches.find((m) => m.axis === 'height')].filter(
        (m) => m !== undefined,
      );
  for (const match of chosen) {
    if (match.axis === 'width') {
      nextWidth = match.value;
      if (keepRatio) nextHeight = (height * nextWidth) / width;
    } else {
      nextHeight = match.value;
      if (keepRatio) nextWidth = (width * nextHeight) / height;
    }
  }
  return { width: nextWidth, height: nextHeight, matches: chosen };
}

export function resizeOrigin(box: Box, width: number, height: number, anchor: string, rotation: number) {
  const fixedX = anchor.includes('left') ? 1 : anchor.includes('right') ? 0 : 0.5;
  const fixedY = anchor.includes('top') ? 1 : anchor.includes('bottom') ? 0 : 0.5;
  const dx = (box.width - width) * fixedX,
    dy = (box.height - height) * fixedY;
  const a = (rotation * Math.PI) / 180;
  return { x: box.x + dx * Math.cos(a) - dy * Math.sin(a), y: box.y + dx * Math.sin(a) + dy * Math.cos(a) };
}
