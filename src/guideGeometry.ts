export type Box = { x: number; y: number; width: number; height: number };
export type Guide = { points: number[]; kind: 'align' | 'size' | 'spacing'; label?: string };
type Reference = Box & { id: string };

export function snapPosition(
  box: Box,
  references: Reference[],
  pageWidth: number,
  pageHeight: number,
  page: number,
  tolerance: number,
  crossCanvas = true,
) {
  const left = page * pageWidth;
  const normalized = references.flatMap((target) => {
    const pageX = Math.floor((target.x + target.width / 2) / pageWidth) * pageWidth;
    return !crossCanvas && pageX !== left ? [] : [{ ...target, x: target.x - pageX + left }];
  });
  const xTargets = [
    left,
    left + pageWidth / 2,
    left + pageWidth,
    ...normalized.flatMap((r) => [r.x, r.x + r.width / 2, r.x + r.width]),
  ];
  const yTargets = [
    0,
    pageHeight / 2,
    pageHeight,
    ...normalized.flatMap((r) => [r.y, r.y + r.height / 2, r.y + r.height]),
  ];
  function closest(values: number[], targets: number[]) {
    let result: { delta: number; target: number } | null = null;
    for (const target of targets)
      for (const value of values) {
        const delta = target - value;
        if (Math.abs(delta) <= tolerance && (!result || Math.abs(delta) < Math.abs(result.delta)))
          result = { delta, target };
      }
    return result;
  }
  const x = closest([box.x, box.x + box.width / 2, box.x + box.width], xTargets);
  const y = closest([box.y, box.y + box.height / 2, box.y + box.height], yTargets);
  let dx = x?.delta ?? 0,
    dy = y?.delta ?? 0;
  const spacing = snapSpacing(
    box,
    references.filter((r) => Math.floor((r.x + r.width / 2) / pageWidth) === page),
    tolerance,
  );
  const useX = spacing.x && (!x || Math.abs(spacing.x.delta) < Math.abs(x.delta));
  const useY = spacing.y && (!y || Math.abs(spacing.y.delta) < Math.abs(y.delta));
  const guides: Guide[] = [];
  if (useX) {
    dx = spacing.x!.delta;
    guides.push(...spacing.x!.guides);
  }
  if (useY) {
    dy = spacing.y!.delta;
    guides.push(...spacing.y!.guides);
  }
  if (x && !useX) {
    const matches = normalized.filter((r) =>
      [r.x, r.x + r.width / 2, r.x + r.width].some((v) => Math.abs(v - x.target) < 0.01),
    );
    const pageGuide = [left, left + pageWidth / 2, left + pageWidth].includes(x.target);
    guides.push({
      kind: 'align',
      points: [
        x.target,
        pageGuide ? 0 : Math.min(box.y + dy, ...matches.map((r) => r.y)),
        x.target,
        pageGuide ? pageHeight : Math.max(box.y + dy + box.height, ...matches.map((r) => r.y + r.height)),
      ],
    });
  }
  if (y && !useY) {
    const matches = normalized.filter((r) =>
      [r.y, r.y + r.height / 2, r.y + r.height].some((v) => Math.abs(v - y.target) < 0.01),
    );
    const pageGuide = [0, pageHeight / 2, pageHeight].includes(y.target);
    guides.push({
      kind: 'align',
      points: [
        pageGuide ? left : Math.min(box.x + dx, ...matches.map((r) => r.x)),
        y.target,
        pageGuide ? left + pageWidth : Math.max(box.x + dx + box.width, ...matches.map((r) => r.x + r.width)),
        y.target,
      ],
    });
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
    const line = (from: number, to: number, gap: number): Guide => {
      const mid = box[cross] + box[crossExtent] / 2;
      return {
        kind: 'spacing',
        points: axis === 'x' ? [from, mid, to, mid] : [mid, from, mid, to],
        label: String(Math.round(gap)),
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
            line(before[axis] + before[extent], target, gap),
            line(target + box[extent], after[axis], gap),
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
            line(a[axis] + a[extent], b[axis], gap),
            neighbor === before
              ? line(neighbor[axis] + neighbor[extent], target, gap)
              : line(target + box[extent], neighbor[axis], gap),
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
    .filter((match) => match.delta <= tolerance)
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
