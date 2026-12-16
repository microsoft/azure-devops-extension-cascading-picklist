import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('azure-devops-extension-sdk', () => ({
  getService: vi.fn(),
}));

vi.mock('azure-devops-extension-api/Common', () => ({
  CommonServiceIds: {
    ProjectPageService: 'ProjectPageService',
  },
  getClient: vi.fn(),
}));

vi.mock('azure-devops-extension-api/WorkItemTracking/WorkItemTracking', () => ({
  WorkItemField: class {},
}));

vi.mock(
  'azure-devops-extension-api/WorkItemTracking/WorkItemTrackingClient',
  () => ({
    WorkItemTrackingRestClient: class {},
  })
);

vi.mock(
  'azure-devops-extension-api/WorkItemTracking/WorkItemTrackingServices',
  () => ({})
);

import { getClient } from 'azure-devops-extension-api/Common';
import * as SDK from 'azure-devops-extension-sdk';
import { CascadingFieldsService, CascadeValidationService } from './cascading.service';
import { FieldOptionsFlags } from './types';

describe('CascadingFieldsService', () => {
  let workItemService: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(() => {
    workItemService = {
      getFieldValue: vi.fn(),
      getAllowedFieldValues: vi.fn(),
      filterAllowedFieldValues: vi.fn(),
      getFilteredAllowedFieldValues: vi.fn(),
      setFieldValue: vi.fn(),
    };
  });

  it('filters affected fields and cleans a value outside the cascade', async () => {
    workItemService.getFieldValue.mockImplementation(async (field: string) => {
      if (field === 'System.State') return 'Active';
      if (field === 'System.Assignee') return 'Removed';
      return '';
    });
    workItemService.getAllowedFieldValues.mockResolvedValue(['One', 'Two']);
    workItemService.getFilteredAllowedFieldValues.mockResolvedValue(['One', 'Two']);

    const service = new CascadingFieldsService(workItemService as any, {
      'System.State': {
        Active: {
          'System.Assignee': ['One', 'Two'],
          'System.Priority': FieldOptionsFlags.All,
        },
      },
    });

    await service.performCascading('System.State');

    expect(workItemService.filterAllowedFieldValues).toHaveBeenCalledWith(
      'System.Assignee',
      ['One', 'Two']
    );
    expect(workItemService.filterAllowedFieldValues).toHaveBeenCalledWith(
      'System.Priority',
      ['One', 'Two']
    );
    expect(workItemService.setFieldValue).toHaveBeenCalledWith('System.Assignee', '');
  });

  it('ignores changed fields that are not in the cascade map', async () => {
    const service = new CascadingFieldsService(workItemService as any, {
      'System.State': {
        Active: { 'System.Assignee': ['One'] },
      },
    });

    await expect(service.performCascading('System.Unknown')).resolves.toBeUndefined();
  });

  it('returns no affected fields for an unknown cascade value', async () => {
    workItemService.getFieldValue.mockResolvedValue('Inactive');
    const service = new CascadingFieldsService(workItemService as any, {
      'System.State': {
        Active: { 'System.Assignee': ['One'] },
      },
    });

    await expect(service.performCascading('System.State')).resolves.toBeUndefined();
  });

  it('resets each altered field once', async () => {
    workItemService.getAllowedFieldValues.mockResolvedValue(['A', 'B']);
    const service = new CascadingFieldsService(workItemService as any, {
      'System.State': {
        Active: {
          'System.Assignee': ['A'],
          'System.Priority': FieldOptionsFlags.All,
        },
        Closed: {
          'System.Assignee': ['B'],
        },
      },
    });

    await service.resetAllCascades();

    expect(workItemService.filterAllowedFieldValues).toHaveBeenCalledTimes(2);
    expect(workItemService.filterAllowedFieldValues).toHaveBeenCalledWith(
      'System.Assignee',
      ['A', 'B']
    );
  });
});

describe('CascadeValidationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when all root and nested field references exist', async () => {
    vi.mocked(SDK.getService).mockResolvedValue({
      getProject: vi.fn().mockResolvedValue({ id: 'project-id' }),
    } as any);
    vi.mocked(getClient).mockResolvedValue({
      getFields: vi.fn().mockResolvedValue([
        { referenceName: 'System.State' },
        { referenceName: 'System.Assignee' },
      ]),
    } as any);

    const service = new CascadeValidationService();

    await expect(
      service.validateCascades({
        'System.State': {
          Active: { 'System.Assignee': ['One'] },
        },
      })
    ).resolves.toBeNull();
  });

  it('returns invalid root and nested field references', async () => {
    vi.mocked(SDK.getService).mockResolvedValue({
      getProject: vi.fn().mockResolvedValue({ id: 'project-id' }),
    } as any);
    vi.mocked(getClient).mockResolvedValue({
      getFields: vi.fn().mockResolvedValue([{ referenceName: 'System.State' }]),
    } as any);

    const service = new CascadeValidationService();

    await expect(
      service.validateCascades({
        'System.Invalid': {
          Active: { 'System.Assignee': ['One'] },
        },
      })
    ).resolves.toEqual(['System.Invalid', 'System.Assignee']);
  });
});
