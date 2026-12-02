import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs/promises';

async function fixture(page: Page) {
  await page.goto('/');
  const project = await page.evaluate(async () => {
    const path = '/src/defaultProject.ts';
    const { createDefaultProject } = await import(path);
    const project = createDefaultProject();
    project.name = 'Editor validation';
    project.documents = [project.documents[0]];
    project.documents[0].pageCount = 3;
    project.documents[0].layers = project.documents[0].layers.slice(0, 2);
    return project;
  });
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'editor.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(project)),
    });
  await expect(page.getByLabel('Project name')).toHaveValue('Editor validation');
  await expect(page.locator('.canvas-shell canvas').first()).toBeVisible();
  return project;
}

test('independent backgrounds use HEX and render the same pixels in exports', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await fixture(page);
  await page.getByRole('button', { name: 'Color', exact: true }).click();
  await page.getByRole('textbox', { name: 'HEX', exact: true }).fill('c0f');
  await page.getByRole('textbox', { name: 'HEX', exact: true }).press('Enter');
  await expect(page.getByRole('textbox', { name: 'HEX', exact: true })).toHaveValue('#CC00FF');
  await page.getByRole('button', { name: 'Screenshot 2', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Gradient', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Color', exact: true }).click();
  await page.getByRole('textbox', { name: 'HEX', exact: true }).fill('#113355');
  await page.getByRole('textbox', { name: 'HEX', exact: true }).press('Tab');
  await page.getByRole('button', { name: 'Screenshot 1', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'HEX', exact: true })).toHaveValue('#CC00FF');
  await page.screenshot({ path: testInfo.outputPath('studio.png'), fullPage: true });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Current panel', exact: true }).click();
  const bytes = [...(await fs.readFile((await (await event).path())!))];
  const pixel = await page.evaluate(async (data) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(data)], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    image.close();
    return [...ctx.getImageData(0, 0, 1, 1).data];
  }, bytes);
  expect(pixel).toEqual([204, 0, 255, 255]);
  expect(errors).toEqual([]);
});

test('font search, aspect lock, locale reset and clipboard preserve native text editing', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fixture(page);
  await page.locator('.layer-select').first().click();
  await page.getByRole('button', { name: 'Font family', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search fonts' }).fill('Didot');
  await expect(page.locator('.font-results > button')).toHaveCount(1);
  await page.locator('.font-results > button').click();
  await expect(page.getByRole('button', { name: 'Font family', exact: true })).toContainText('Didot');
  const override = page.getByRole('checkbox', { name: 'Override size and position for this language' });
  await override.check();
  await page.getByLabel('Width', { exact: true }).fill('700');
  await override.uncheck();
  await expect(override).not.toBeChecked();
  await expect(page.getByLabel('Width', { exact: true })).not.toHaveValue('700');
  await page.getByRole('checkbox', { name: 'Lock aspect ratio' }).check();
  const height = Number(await page.getByLabel('Height', { exact: true }).inputValue());
  const width = Number(await page.getByLabel('Width', { exact: true }).inputValue());
  await page.getByLabel('Width', { exact: true }).fill(String(width * 2));
  expect(Number(await page.getByLabel('Height', { exact: true }).inputValue())).toBeCloseTo(height * 2, 0);
  const count = await page
    .locator('.layer-row')
    .evaluateAll((rows) => new Set(rows.map((row) => row.getAttribute('data-layer-id'))).size);
  await page.getByRole('button', { name: 'Copy layer', exact: true }).click();
  await page.getByRole('button', { name: 'Paste layer', exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator('.layer-row')
        .evaluateAll((rows) => new Set(rows.map((row) => row.getAttribute('data-layer-id'))).size),
    )
    .toBe(count + 1);
  await page.getByRole('textbox', { name: 'Copy', exact: true }).fill('Native clipboard text');
  await page.getByRole('textbox', { name: 'Copy', exact: true }).press('ControlOrMeta+A');
  await page.getByRole('textbox', { name: 'Copy', exact: true }).press('ControlOrMeta+C');
  await expect
    .poll(() =>
      page
        .locator('.layer-row')
        .evaluateAll((rows) => new Set(rows.map((row) => row.getAttribute('data-layer-id'))).size),
    )
    .toBe(count + 1);
});

test('layers reorder with an exact insertion line and undo as one edit', async ({ page }) => {
  await fixture(page);
  const rows = page.locator('.layer-row');
  const before = await page.locator('.layer-name').allTextContents();
  const source = await rows.first().boundingBox(),
    target = await rows.last().boundingBox();
  if (!source || !target) throw new Error('Missing layer rows');
  await page.mouse.move(source.x + 7, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + 12, target.y + target.height - 3, { steps: 15 });
  await expect(rows.last()).toHaveClass(/drop-after/);
  await page.mouse.up();
  await expect(page.locator('.layer-name').first()).toHaveText(before[1]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.layer-name').first()).toHaveText(before[0]);
});
