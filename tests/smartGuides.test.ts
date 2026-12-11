import { describe, expect, it } from 'vitest';
import { snapPosition, snapSpacing } from '../src/guideGeometry';
describe('precise smart guides', () => {
  it('snaps the gap between neighboring objects and draws both measurements', () => {
    const result = snapSpacing(
      { x: 204, y: 200, width: 100, height: 100 },
      [
        { id: 'left', x: 0, y: 200, width: 100, height: 100 },
        { id: 'right', x: 400, y: 200, width: 100, height: 100 },
      ],
      5,
    );
    expect(result.x?.delta).toBe(-4);
    expect(result.x?.gap).toBe(100);
    expect(result.x?.guides).toHaveLength(2);
    expect(result.x?.guides.map((g) => g.label)).toEqual(['100', '100']);
  });
  it('measures vertical spacing without snapping unrelated rows', () => {
    const refs = [
      { id: 'top', x: 100, y: 0, width: 100, height: 100 },
      { id: 'bottom', x: 100, y: 400, width: 100, height: 100 },
    ];
    expect(snapSpacing({ x: 100, y: 197, width: 100, height: 100 }, refs, 5).y?.delta).toBe(3);
    expect(snapSpacing({ x: 400, y: 197, width: 100, height: 100 }, refs, 5).y).toBeNull();
  });
  it('can align across canvases or restrict to the current canvas', () => {
    const refs = [{ id: 'next-page', x: 1250, y: 300, width: 100, height: 100 }];
    const box = { x: 248, y: 302, width: 100, height: 100 };
    expect(snapPosition(box, refs, 1000, 1800, 0, 5, true)).toMatchObject({ dx: 2, dy: -2 });
    expect(snapPosition(box, refs, 1000, 1800, 0, 5, false)).toMatchObject({ dx: 0, dy: 0, guides: [] });
  });
  it('keeps tolerance proportional to zoom and ignores gaps outside it', () => {
    const refs = [{ id: 'target', x: 300, y: 400, width: 100, height: 100 }];
    const box = { x: 290, y: 390, width: 100, height: 100 };
    expect(snapPosition(box, refs, 1000, 1800, 0, 5 / 0.25).dx).toBe(10);
    expect(snapPosition(box, refs, 1000, 1800, 0, 5).dx).toBe(0);
  });
});

it('extends an existing equal gap and draws finite peer alignment guides', () => {
  const refs = [
    { id: 'a', x: 100, y: 300, width: 100, height: 100 },
    { id: 'b', x: 250, y: 300, width: 100, height: 100 },
  ];
  expect(snapSpacing({ x: 403, y: 300, width: 100, height: 100 }, refs, 5).x).toMatchObject({
    delta: -3,
    gap: 50,
  });
  const result = snapPosition({ x: 102, y: 600, width: 100, height: 100 }, refs, 1000, 1800, 0, 5);
  expect(result.dx).toBe(-2);
  expect(result.guides.filter((g) => g.kind === 'align')[0].points).toEqual([100, 300, 100, 700]);
});

it('names the nearest precise reference and the two anchors being aligned', () => {
  const box = { x: 302, y: 400, width: 100, height: 80 };
  const distant = { id: 'distant', x: 300, y: 900, width: 90, height: 90 };
  const near = { id: 'near', x: 300, y: 270, width: 120, height: 90 };
  const result = snapPosition(box, [distant, near], 1000, 1800, 0, 5);
  expect(result.dx).toBe(-2);
  expect(result.guides[0]).toMatchObject({
    alignment: { source: 'left', target: 'left', referenceId: 'near', page: 0 },
    referenceIds: ['near'],
    markers: [
      [300, 440],
      [300, 315],
    ],
  });
});

it('draws cross-page x alignment on both actual layers and honors a clipped layer page', () => {
  const box = { x: 252, y: 480, width: 100, height: 100 };
  const reference = { id: 'clipped', x: 1250, y: 200, width: 1600, height: 100, page: 1 };
  const result = snapPosition(box, [reference], 1000, 1800, 0, 5);
  expect(result.dx).toBe(-2);
  expect(result.guides).toMatchObject([
    { points: [250, 480, 250, 580], alignment: { referenceId: 'clipped', page: 1 } },
    { points: [1250, 200, 1250, 300] },
  ]);
});
