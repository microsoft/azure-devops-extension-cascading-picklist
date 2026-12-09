const { expect, test } = require('@playwright/test');
const { mockAzureDevOps } = require('./host');

test('filters on load, clears an invalid selection on change, and restores options on unload', async ({
  page,
  baseURL,
}) => {
  const parent = 'Custom.Release';
  const child = 'Custom.Milestone';
  const allOptions = ['Blue 1', 'Blue 2', 'Red 1'];
  await mockAzureDevOps(page, baseURL, {
    manifest: {
      version: '1',
      cascades: {
        [parent]: { Blue: { [child]: ['Blue 1', 'Blue 2'] }, Red: { [child]: ['Red 1'] } },
      },
    },
    values: { [parent]: 'Blue', [child]: 'Blue 1' },
    allowed: { [child]: allOptions },
  });
  await page.goto('/observer.html');
  await page.waitForFunction(() => window.mockAzureDevOps.loaded);

  const childState = () =>
    page.evaluate((field) => {
      const { filtered, values } = window.mockAzureDevOps;
      return { options: filtered[field], value: values[field] };
    }, child);

  await page.evaluate(() => window.mockAzureDevOps.listener.onLoaded());
  await expect.poll(childState).toEqual({ options: ['Blue 1', 'Blue 2'], value: 'Blue 1' });

  await page.evaluate((field) => {
    const { listener, values } = window.mockAzureDevOps;
    values[field] = 'Red';
    return listener.onFieldChanged({ changedFields: { [field]: 'Red' } });
  }, parent);
  await expect.poll(childState).toEqual({ options: ['Red 1'], value: '' });

  await page.evaluate(() => window.mockAzureDevOps.listener.onUnloaded());
  await expect.poll(childState).toEqual({ options: allOptions, value: '' });
});
