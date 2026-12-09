// This replacement is bundled only by the browser test server.
export async function init() {}
export function getContributionId() {
  return 'test-observer';
}
export function getExtensionContext() {
  return { id: 'test-extension' };
}
export async function getAccessToken() {
  return '';
}
export async function getService(id) {
  const service = window.mockAzureDevOps.services[id];
  if (!service) {
    throw new Error(`Unexpected Azure DevOps service: ${id}`);
  }
  return service;
}
export function register(id, listener) {
  if (id !== getContributionId()) {
    throw new Error(`Unexpected contribution: ${id}`);
  }
  window.mockAzureDevOps.listener = listener;
}
export async function notifyLoadSucceeded() {
  window.mockAzureDevOps.loaded = true;
}
