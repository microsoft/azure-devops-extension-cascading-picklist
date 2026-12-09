async function mockAzureDevOps(
  page,
  baseURL,
  { manifest = null, fields = [], values = {}, allowed = {} } = {}
) {
  const projectId = 'test-project';
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      return route.abort();
    }
    if (url.pathname.replace(/\/$/, '') === `/${projectId}/_apis/wit/fields`) {
      return route.fulfill({ json: fields });
    }
    return route.continue();
  });

  await page.addInitScript(
    ({ projectId, manifest, values, allowed }) => {
      const saves = [];
      const toasts = [];
      const filtered = { ...allowed };
      const dataManager = {
        getValue: async (key, options) => {
          if (key !== `manifest|${projectId}` || options.scopeType !== 'Default') {
            throw new Error(`Unexpected configuration key or scope: ${key}`);
          }
          return manifest;
        },
        setValue: async (key, value, options) => {
          saves.push({ key, value, scopeType: options.scopeType });
          return value;
        },
      };

      window.mockAzureDevOps = {
        loaded: false,
        values,
        filtered,
        saves,
        toasts,
        services: {
          'ms.vss-tfs-web.tfs-page-data-service': {
            getProject: async () => ({ id: projectId }),
          },
          'ms.vss-features.extension-data-service': {
            getExtensionDataManager: async () => dataManager,
          },
          'ms.vss-features.location-service': {
            getResourceAreaLocation: async () => `${window.location.origin}/`,
          },
          'ms.vss-tfs-web.tfs-global-messages-service': {
            addToast: ({ message }) => toasts.push(message),
          },
          'ms.vss-work-web.work-item-form': {
            getFieldValue: async (field) => values[field],
            setFieldValue: async (field, value) => {
              values[field] = value;
              return true;
            },
            getAllowedFieldValues: async (field) => allowed[field],
            getFilteredAllowedFieldValues: async (field) => filtered[field],
            filterAllowedFieldValues: async (field, options) => {
              await new Promise(resolve => setTimeout(resolve, 50));
              filtered[field] = options;
            },
          },
        },
      };
    },
    { projectId, manifest, values, allowed }
  );
}

module.exports = { mockAzureDevOps };
