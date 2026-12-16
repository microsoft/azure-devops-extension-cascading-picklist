import { beforeEach, describe, expect, it, vi } from 'vitest';

const validateCascades = vi.hoisted(() => vi.fn());

vi.mock('./cascading.service', () => ({
  CascadeValidationService: class {
    validateCascades = validateCascades;
  },
}));

vi.mock('./storage.service', () => ({
  ConfigurationStorage: class {},
  ConfigurationType: {
    Manifest: 'manifest',
  },
}));

import {
  ManifestValidationService,
  ValidationErrorCode,
} from './manifest.service';
describe('ManifestValidationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires version and cascades properties', async () => {
    const service = new ManifestValidationService();

    await expect(service.validate({})).resolves.toEqual([
      expect.objectContaining({
        code: ValidationErrorCode.MissingRequiredProperty,
      }),
    ]);
  });

  it('rejects non-object and array cascade configurations', async () => {
    const service = new ManifestValidationService();

    await expect(service.validate({ version: '1', cascades: 'invalid' })).resolves.toEqual([
      expect.objectContaining({
        code: ValidationErrorCode.InvalidCascadeType,
      }),
    ]);
    await expect(service.validate({ version: '1', cascades: [] })).resolves.toEqual([
      expect.objectContaining({
        code: ValidationErrorCode.InvalidCascadeType,
      }),
    ]);
  });

  it('rejects unsupported manifest versions', async () => {
    const service = new ManifestValidationService();

    await expect(service.validate({ version: '999', cascades: {} })).resolves.toEqual([
      expect.objectContaining({
        code: ValidationErrorCode.InvalidVersion,
      }),
    ]);
  });

  it('accepts a valid manifest', async () => {
    validateCascades.mockResolvedValue(null);
    const service = new ManifestValidationService();

    await expect(
      service.validate({
        version: '1',
        cascades: {
          'System.State': {
            Active: { 'System.Assignee': ['One'] },
          },
        },
      })
    ).resolves.toBeNull();
  });
});
