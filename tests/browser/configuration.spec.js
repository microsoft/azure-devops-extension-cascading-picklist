const { expect, test } = require('@playwright/test');
const { mockAzureDevOps } = require('./host');

const fields = [
  { name: 'Release', referenceName: 'Custom.Release', isPicklist: true },
  { name: 'Milestone', referenceName: 'Custom.Milestone', isPicklistSuggested: true },
  { name: 'Title', referenceName: 'System.Title' },
];

test('lists only picklist fields and saves a valid edited configuration', async ({
  page,
  baseURL,
}) => {
  await mockAzureDevOps(page, baseURL, { fields });
  await page.goto('/confighub.html');

  const table = page.getByRole('table');
  await expect(table.getByText('Custom.Release')).toBeVisible();
  await expect(table.getByText('Custom.Milestone')).toBeVisible();
  await expect(table.getByText('System.Title')).toHaveCount(0);
  await expect(page.locator('.view-lines')).toContainText(/"version":\s*"1"/);

  const manifest = {
    version: '1',
    cascades: { 'Custom.Release': { Blue: { 'Custom.Milestone': ['Blue 1'] } } },
  };
  const save = page.getByRole('button', { name: 'Save configuration' });
  await replaceConfiguration(page, JSON.stringify(manifest));
  await expect(page.locator('.view-lines')).toContainText('Blue 1');
  await expect(save).toBeEnabled();
  await save.click();

  await expect
    .poll(() => page.evaluate(() => window.mockAzureDevOps.saves))
    .toEqual([{ key: 'manifest|test-project', value: manifest, scopeType: 'Default' }]);
  await expect
    .poll(() => page.evaluate(() => window.mockAzureDevOps.toasts))
    .toEqual([expect.stringMatching(/configuration .* saved/i)]);
});

test('blocks saving malformed JSON and unknown field references', async ({ page, baseURL }) => {
  await mockAzureDevOps(page, baseURL, {
    fields,
    manifest: {
      version: '1',
      cascades: { 'Custom.Release': { Red: { 'Custom.Milestone': ['Red 1'] } } },
    },
  });
  await page.goto('/confighub.html');
  await expect(page.locator('.view-lines')).toContainText('Red 1');

  const save = page.getByRole('button', { name: 'Save configuration' });
  await expect(save).toBeEnabled();
  await replaceConfiguration(page, 'not JSON');
  await expect(save).toBeDisabled();

  await replaceConfiguration(page, '{"version":"1","cascades":{}}');
  await expect(save).toBeEnabled();

  await replaceConfiguration(page, '{"version":"1","cascades":{"Custom.Unknown":{}}}');
  await expect(save).toBeDisabled();
  expect(await page.evaluate(() => window.mockAzureDevOps.saves)).toEqual([]);
});

async function replaceConfiguration(page, text) {
  const editor = page.getByRole('textbox', { name: /editor content/i });
  await editor.press('ControlOrMeta+a');
  await editor.evaluate((element, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', value);
    element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData }));
  }, text);
}
