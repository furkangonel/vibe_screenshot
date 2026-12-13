import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';
import JSZip from 'jszip';
import { openStudio, setInterfaceLanguage } from './ui';

const sizes = [
  [2880, 1800],
  [2560, 1600],
  [1440, 900],
  [1280, 800],
];

test('one Mac output preserves independent sizes, imported work and uploaded screenshots through save and export', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('heading', { name: 'Your workspace' }).waitFor();
  const legacy = await page.evaluate(async () => {
    const modulePath = '/src/defaultProject.ts';
    const { createDefaultProject } = await import(modulePath);
    const project = createDefaultProject();
    project.name = 'Mac upgrade check';
    project.notes = 'Keep all existing work';
    return project;
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'existing.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  });
  const output = page.getByRole('combobox', { name: 'Output', exact: true });
  await output.selectOption('mac');
  await expect(output.locator('option').filter({ hasText: /^Mac$/ })).toHaveCount(1);
  const size = page.getByRole('combobox', { name: /^Mac screenshot size/ });
  await expect(size.locator('option')).toHaveCount(4);
  await expect(size.locator('option:checked')).toHaveText('2880 × 1800 · Recommended');
  await expect(page.locator('.layer-row')).toHaveCount(0);
  const screenshot = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 500;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1266ee';
    context.fillRect(0, 0, 800, 500);
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('.tools-section input[type="file"]').setInputFiles({
    name: 'My window.png',
    mimeType: 'image/png',
    buffer: Buffer.from(screenshot, 'base64'),
  });
  await expect(page.locator('.layer-row')).toHaveCount(1);
  for (const [width, height] of sizes.slice(1)) {
    await size.selectOption({ label: `${width} × ${height}` });
    await expect(page.locator('.layer-row')).toHaveCount(0);
  }
  await page.getByRole('spinbutton', { name: /^Screenshot count/ }).fill('2');
  await size.selectOption({ label: '2880 × 1800 · Recommended' });
  await expect(page.locator('.layer-row')).toHaveCount(1);
  await output.selectOption({ label: 'iPhone 6.3″ · Portrait' });
  await expect(size).toHaveCount(0);
  await output.selectOption('mac');
  await expect(size.locator('option:checked')).toHaveText('2880 × 1800 · Recommended');
  await expect(page.locator('.layer-row')).toHaveCount(1);

  await page.getByRole('button', { name: 'Projects', exact: true }).click();
  // This controlled switch becomes checked only after its IndexedDB write commits.
  // Playwright's check() asserts immediately after clicking, before that async commit.
  const saveOnDevice = page.getByLabel('Save on this device');
  await saveOnDevice.click();
  await expect(saveOnDevice).toBeChecked();
  await openStudio(page);
  await expect(page.locator('.save-state')).toContainText('Saved on this device');
  await page.getByRole('button', { name: 'Project', exact: true }).click();
  const projectDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export project file', exact: true }).click();
  const saved = JSON.parse(await fs.readFile((await (await projectDownload).path())!, 'utf8'));
  expect(saved.documents.slice(0, legacy.documents.length)).toEqual(legacy.documents);
  expect(saved.copy).toEqual(legacy.copy);
  expect(saved.documents).toHaveLength(legacy.documents.length + 4);
  expect(saved.documents.at(-4).layers[0]).toMatchObject({
    type: 'image',
    fit: 'contain',
    src: `data:image/png;base64,${screenshot}`,
  });
  expect(saved.documents.at(-1).pageCount).toBe(2);

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const group = page.getByRole('group', { name: 'Mac', exact: true });
  await expect(group.getByRole('checkbox')).toHaveCount(4);
  for (const checkbox of await group.getByRole('checkbox').all()) await checkbox.check();
  const zipDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Create ZIP', exact: true }).click();
  const archive = await JSZip.loadAsync(await fs.readFile((await (await zipDownload).path())!));
  const pngs = Object.values(archive.files).filter((file) => file.name.endsWith('.png'));
  expect(pngs).toHaveLength(5);
  for (const file of pngs) {
    const png = await file.async('nodebuffer');
    const dimensions = sizes.find(([w, h]) => file.name.includes(`mac-${w}x${h}/`))!;
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(dimensions);
  }
  const manifest = JSON.parse(await archive.file('manifest.json')!.async('string'));
  expect(manifest.outputs).toHaveLength(4);
  expect(manifest.outputs.every((item: { alpha: boolean }) => item.alpha === false)).toBe(true);

  await page.reload();
  await openStudio(page);
  await output.selectOption('mac');
  await expect(page.locator('.layer-row')).toHaveCount(1);
  await size.selectOption({ label: '1280 × 800' });
  await expect(page.getByRole('spinbutton', { name: /^Screenshot count/ })).toHaveValue('2');
  await setInterfaceLanguage(page, 'tr');
  await expect(page.getByRole('combobox', { name: /^Mac görsel boyutu/ })).toBeVisible();
  await expect(page.getByText('Her boyut kendi görsellerini ve düzenini korur.')).toBeVisible();
});

test('all four Mac sizes render frameless localized screenshots at exact resolution with opaque pixels', async ({
  page,
}) => {
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const projectPath = '/src/defaultProject.ts',
      presetPath = '/src/presets.ts',
      exportPath = '/src/exporter.ts';
    const { createDefaultProject, createOutputDocument } = await import(projectPath);
    const { MAC_PRESETS } = await import(presetPath);
    const { renderPage } = await import(exportPath);
    const sample = document.createElement('canvas');
    sample.width = 80;
    sample.height = 50;
    const context = sample.getContext('2d')!;
    context.fillStyle = '#ef4056';
    context.fillRect(0, 0, 80, 50);
    const red = sample.toDataURL();
    context.fillStyle = '#1266ee';
    context.fillRect(0, 0, 80, 50);
    const blue = sample.toDataURL();
    const project = createDefaultProject();
    const results = [];
    for (const preset of MAC_PRESETS) {
      const document = createOutputDocument(preset.id, false);
      document.layers = [
        {
          id: 'window',
          name: 'Window screenshot',
          type: 'image',
          x: 0,
          y: 0,
          width: preset.width,
          height: preset.height,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          src: red,
          localeSources: { tr: blue },
          fit: 'contain',
          cornerRadius: 0,
        },
      ];
      for (const locale of ['en-US', 'tr']) {
        const canvas = await renderPage(project, document, locale, 0);
        const ctx = canvas.getContext('2d')!;
        results.push({
          width: canvas.width,
          height: canvas.height,
          locale,
          corners: [
            [0, 0],
            [canvas.width - 1, 0],
            [0, canvas.height - 1],
            [canvas.width - 1, canvas.height - 1],
          ].map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data)),
        });
        canvas.width = canvas.height = 1;
      }
    }
    return results;
  });
  expect(results).toHaveLength(8);
  for (const [index, result] of results.entries()) {
    expect([result.width, result.height]).toEqual(sizes[Math.floor(index / 2)]);
    for (const pixel of result.corners)
      expect(pixel).toEqual(result.locale === 'tr' ? [18, 102, 238, 255] : [239, 64, 86, 255]);
  }
});
