import { describe, expect, it } from 'vitest';
import { createDefaultProject } from '../src/defaultProject';
import { changeBackground, pageBackground, resetPageBackground } from '../src/background';
import { moveLayer, moveScreenshot } from '../src/editorActions';
import { copyLayer, pasteLayer, readLayerClipboard, CLIPBOARD_PREFIX } from '../src/layerClipboard';
import { fitImageFrame, resizeDimensions } from '../src/geometry';
import { locateDrop } from '../src/dropTarget';
import { effectiveLayer, updateTextLayerForLocale } from '../src/layerUtils';
import { normalizeHex } from '../src/ColorField';
import type { ImageLayer, TextLayer } from '../src/types';

describe('screenshot-specific backgrounds', () => {
  it('isolates complete page styles, inherits shared edits, resets and reorders them', () => {
    const original = createDefaultProject().documents[0];
    const custom = changeBackground(original, 1, { type: 'solid', color: '#ABCDEF' });
    const changed = changeBackground(custom, null, { type: 'linear', color: '#123456' });
    expect(pageBackground(changed.background, 1)).toMatchObject({ type: 'solid', color: '#ABCDEF' });
    expect(pageBackground(changed.background, 0)).toMatchObject({ type: 'linear', color: '#123456' });
    expect(pageBackground(moveScreenshot(changed, 1, 3).background, 3).color).toBe('#ABCDEF');
    expect(pageBackground(resetPageBackground(changed, 1).background, 1).color).toBe('#123456');
    expect(original.background.pageOverrides).toBeUndefined();
  });
  it('retains legacy image backgrounds without letting them override a custom color', () => {
    const document = createDefaultProject().documents[0];
    document.background = {
      ...document.background,
      type: 'image',
      pageImages: { 1: 'data:image/png;base64,YQ==' },
    };
    expect(pageBackground(document.background, 1).imageSrc).toContain('YQ==');
    expect(pageBackground(changeBackground(document, 1, { type: 'solid' }).background, 1).type).toBe('solid');
    expect(resetPageBackground(document, 1).background.pageImages).toEqual({});
  });
});

describe('layer editing', () => {
  it('moves stacking in visual before/after order without changing geometry', () => {
    const document = createDefaultProject().documents[0];
    const a = document.layers[0],
      b = document.layers[2];
    const above = moveLayer(document, a.id, b.id, 'before');
    expect(above.layers.indexOf(a)).toBe(above.layers.indexOf(b) + 1);
    const below = moveLayer(above, a.id, b.id, 'after');
    expect(below.layers.indexOf(a)).toBe(below.layers.indexOf(b) - 1);
    expect(document.layers[0]).toBe(a);
  });
  it('disables a localized layout and follows later shared changes', () => {
    const source = createDefaultProject().documents[0].layers.find((l) => l.type === 'text') as TextLayer;
    const overridden = updateTextLayerForLocale(source, 'tr', true, { x: 42, fontSize: 32 });
    const reset = updateTextLayerForLocale(overridden, 'tr', true, { localeOverrides: {} });
    expect(reset.localeOverrides.tr).toBeUndefined();
    expect(effectiveLayer({ ...reset, x: 123 }, 'tr').x).toBe(123);
    expect(effectiveLayer(overridden, 'tr').x).toBe(42);
  });
  it('pastes text onto another screenshot with independent translation collisions', () => {
    const source = createDefaultProject();
    const document = source.documents[0];
    const text = document.layers.find((l) => l.type === 'text') as TextLayer;
    text.localeOverrides.tr = { x: text.x + 10, y: 90 };
    const payload = copyLayer(source, document.id, text.id)!;
    expect(readLayerClipboard(CLIPBOARD_PREFIX + JSON.stringify(payload))).toEqual(payload);
    expect(readLayerClipboard('ordinary text')).toBeNull();
    const target = structuredClone(source);
    target.copy[text.translationKey]['en-US'] = 'Different text';
    const pasted = pasteLayer(target, document.id, 2, payload);
    const layer = pasted.project.documents[0].layers.at(-1) as TextLayer;
    expect(layer.id).not.toBe(text.id);
    expect(layer.translationKey).not.toBe(text.translationKey);
    expect(pasted.project.copy[text.translationKey]['en-US']).toBe('Different text');
    expect(pasted.project.copy[layer.translationKey]).toEqual(source.copy[text.translationKey]);
    expect(layer.x).toBe(text.x + 2 * document.width + 24);
    expect(layer.localeOverrides.tr.x).toBe(text.x + 10 + 2 * document.width + 24);
    expect(target.documents[0].layers).toHaveLength(document.layers.length);
  });
  it('preserves image ratio and trims a rotated contain frame around the visible artwork', () => {
    const image = {
      type: 'image',
      x: 50,
      y: 80,
      width: 200,
      height: 200,
      rotation: 90,
      fit: 'contain',
    } as ImageLayer;
    const fit = fitImageFrame(image, 400, 200);
    expect(fit).toMatchObject({ x: 0, y: 80, width: 200, height: 100, lockAspectRatio: true });
    expect(resizeDimensions(fit, 'width', 400)).toEqual({ width: 400, height: 200 });
    expect(resizeDimensions({ ...fit, lockAspectRatio: false }, 'height', 80)).toEqual({ height: 80 });
  });
  it('resolves local drop targets with rotation, stacking, visibility and locking', () => {
    const document = createDefaultProject().documents[0];
    const image = {
      id: 'image',
      type: 'image',
      x: 200,
      y: 200,
      width: 100,
      height: 200,
      rotation: 90,
      visible: true,
    } as ImageLayer;
    document.layers = [image];
    expect(locateDrop(document, 'en-US', 100, 250)).toMatchObject({ kind: 'image', layerId: 'image' });
    image.locked = true;
    expect(locateDrop(document, 'en-US', 100, 250)?.kind).toBe('locked');
    image.visible = false;
    expect(locateDrop(document, 'en-US', 100, 250)?.kind).toBe('insert');
    expect(locateDrop(document, 'en-US', -1, 200)).toBeNull();
  });
  it('normalizes editable hex values and refuses invalid drafts', () => {
    expect(normalizeHex(' c0f ')).toBe('#CC00FF');
    expect(normalizeHex('#abcd')).toBe('#AABBCCDD');
    expect(normalizeHex('aabbcc80')).toBe('#AABBCC80');
    expect(normalizeHex('rgb(1,2,3)')).toBeNull();
  });
});
