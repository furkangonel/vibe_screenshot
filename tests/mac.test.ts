import { describe, expect, it } from 'vitest';
import { createDefaultProject, createOutputDocument } from '../src/defaultProject';
import { isMacPreset, MAC_PRESETS, validateOutputSize } from '../src/presets';
import { parseProject } from '../src/projectValidation';
import { migrateProject } from '../src/projectMigration';

describe('Mac screenshot canvases', () => {
  it('provides the four accepted 16:10 sizes with 2880 × 1800 first', () => {
    expect(MAC_PRESETS.map(({ width, height }) => [width, height])).toEqual([
      [2880, 1800],
      [2560, 1600],
      [1440, 900],
      [1280, 800],
    ]);
    for (const preset of MAC_PRESETS) {
      expect(preset.maxPages).toBe(10);
      expect(validateOutputSize(preset.id, preset.width, preset.height)).toBe(true);
      expect(validateOutputSize(preset.id, preset.height, preset.width)).toBe(false);
      const document = createOutputDocument(preset.id);
      expect(document).toMatchObject({ layers: [], pageCount: 1, enabled: false });
      const project = { ...createDefaultProject(), documents: [document] };
      expect(parseProject(project)).toBe(project);
      document.pageCount = 10;
      expect(parseProject(project)).toBe(project);
      document.pageCount = 11;
      expect(() => parseProject(project)).toThrow('pageCount');
    }
  });

  it('adds sizes without changing existing projects and preserves independent layouts on round-trip', () => {
    const project = createDefaultProject();
    expect(project.documents.some((document) => isMacPreset(document.presetId))).toBe(false);
    const before = structuredClone(project);
    expect(migrateProject(parseProject(structuredClone(project)))).toEqual(before);
    for (const preset of MAC_PRESETS) project.documents.push(createOutputDocument(preset.id, false));
    project.documents.at(-1)!.background.color = '#ff0000';
    const restored = migrateProject(parseProject(JSON.parse(JSON.stringify(project))));
    expect(restored.documents.slice(0, before.documents.length)).toEqual(before.documents);
    expect(restored.copy).toEqual(before.copy);
    expect(restored.documents.at(-1)!.background.color).toBe('#ff0000');
    expect(restored.documents.at(-2)!.background.color).toBe('#f5f7fb');
    expect(new Set(restored.documents.map((document) => document.id)).size).toBe(restored.documents.length);
  });
});
