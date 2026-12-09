const { expect, test } = require('@playwright/test');
const { mockAzureDevOps } = require('./host');

const parent = 'Custom.Release';
const child = 'Custom.Milestone';
const blueOptions = ['Blue 1', 'Blue 2'];
const redOptions = ['Red 1'];
const allOptions = [...blueOptions, ...redOptions];

function createManifest() {
  return {
    version: '1',
    cascades: {
      [parent]: {
        Blue: { [child]: blueOptions },
        Red: { [child]: redOptions },
      },
    },
  };
}

async function loadNewWorkItem(page, baseURL, childValue = '') {
  await mockAzureDevOps(page, baseURL, {
    manifest: createManifest(),
    values: { [parent]: '', [child]: childValue },
    allowed: { [child]: allOptions },
  });
  await page.goto('/observer.html');
  await page.waitForFunction(() => window.mockAzureDevOps.loaded);
}

async function changeParent(page, value) {
  await page.evaluate(
    async ({ parent, value }) => {
      const { listener, values } = window.mockAzureDevOps;
      values[parent] = value;
      await listener.onFieldChanged({ changedFields: { [parent]: value } });
    },
    { parent, value }
  );
}

async function getChildState(page) {
  return page.evaluate(
    child => ({
      options: window.mockAzureDevOps.filtered[child],
      value: window.mockAzureDevOps.values[child],
    }),
    child
  );
}

test('filters on load, clears an invalid selection on change, and restores options on unload', async ({
  page,
  baseURL,
}) => {
  await mockAzureDevOps(page, baseURL, {
    manifest: {
      version: '1',
      cascades: {
        [parent]: { Blue: { [child]: blueOptions }, Red: { [child]: redOptions } },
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

test('filters child options immediately after choosing a parent on a new work item', async ({
  page,
  baseURL,
}) => {
  await loadNewWorkItem(page, baseURL);

  await changeParent(page, 'Blue');

  expect(await getChildState(page)).toEqual({ options: blueOptions, value: '' });
});

test('updates child options and clears an invalid child when the parent changes', async ({
  page,
  baseURL,
}) => {
  await loadNewWorkItem(page, baseURL, 'Blue 1');
  await changeParent(page, 'Blue');
  await expect.poll(() => getChildState(page)).toEqual({ options: blueOptions, value: 'Blue 1' });

  await changeParent(page, 'Red');

  expect(await getChildState(page)).toEqual({ options: redOptions, value: '' });
});
