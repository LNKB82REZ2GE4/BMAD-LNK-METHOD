import ConflictResolver from '../../bmad-core/services/conflict-resolver.js';

describe('POST /conflict/resolve Contract Test', () => {
  let conflictResolver;

  beforeEach(() => {
    conflictResolver = new ConflictResolver();
  });

  it('should grant file access when no conflicts exist', async () => {
    const request = {
      filePath: 'src/components/auth.js',
      requestingSubagent: 'sa_backend_001',
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    };

    const response = await conflictResolver.resolve(request);

    expect(response).toMatchObject({
      resolution: 'granted',
      fileLock: 'sa_backend_001',
      queuePosition: 'N/A',
      manualInterventionRequired: false,
    });
  });

  it('should queue request when file is locked', async () => {
    // First request gets the lock
    await conflictResolver.resolve({
      filePath: 'src/utils/helpers.js',
      requestingSubagent: 'sa_first_001',
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    // Second request gets queued
    const request = {
      filePath: 'src/utils/helpers.js',
      requestingSubagent: 'sa_second_002',
      modificationType: 'update',
      currentLockHolder: 'sa_first_001',
      smartMergePossible: false,
    };

    const response = await conflictResolver.resolve(request);

    expect(response).toMatchObject({
      resolution: 'queued',
      fileLock: 'sa_first_001',
      queuePosition: expect.any(Number),
      manualInterventionRequired: false,
    });

    expect(response.queuePosition).toBeGreaterThan(0);
  });

  it('should attempt smart merge when possible', async () => {
    await conflictResolver.resolve({
      filePath: 'src/config/settings.js',
      requestingSubagent: 'sa_config_001',
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    const request = {
      filePath: 'src/config/settings.js',
      requestingSubagent: 'sa_config_002',
      modificationType: 'update',
      currentLockHolder: 'sa_config_001',
      smartMergePossible: true,
    };

    const response = await conflictResolver.resolve(request);

    expect(response.resolution).toBe('merge_required');
    expect(response.manualInterventionRequired).toBe(false);
  });

  it('should require manual intervention for complex conflicts', async () => {
    await conflictResolver.resolve({
      filePath: 'src/core/main.js',
      requestingSubagent: 'sa_core_001',
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    const request = {
      filePath: 'src/core/main.js',
      requestingSubagent: 'sa_core_002',
      modificationType: 'delete',
      currentLockHolder: 'sa_core_001',
      smartMergePossible: false,
    };

    const response = await conflictResolver.resolve(request);

    expect(response.resolution).toBe('manual_required');
    expect(response.manualInterventionRequired).toBe(true);
  });

  it('should handle file creation conflicts', async () => {
    const request = {
      filePath: 'src/new-feature/handler.js',
      requestingSubagent: 'sa_feature_001',
      modificationType: 'create',
      currentLockHolder: 'none',
      smartMergePossible: false,
    };

    const response = await conflictResolver.resolve(request);

    expect(response).toMatchObject({
      resolution: 'granted',
      fileLock: 'sa_feature_001',
      queuePosition: 'N/A',
      manualInterventionRequired: false,
    });
  });

  it('should track queue order correctly', async () => {
    // Lock the file
    await conflictResolver.resolve({
      filePath: 'src/shared/utils.js',
      requestingSubagent: 'sa_owner_001',
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    // Add multiple requests to queue
    const requests = [
      { subagent: 'sa_queue_001', position: 1 },
      { subagent: 'sa_queue_002', position: 2 },
      { subagent: 'sa_queue_003', position: 3 },
    ];

    const responses = await Promise.all(
      requests.map((req) =>
        conflictResolver.resolve({
          filePath: 'src/shared/utils.js',
          requestingSubagent: req.subagent,
          modificationType: 'update',
          currentLockHolder: 'sa_owner_001',
          smartMergePossible: false,
        }),
      ),
    );

    for (const [index, response] of responses.entries()) {
      expect(response.queuePosition).toBe(requests[index].position);
      expect(response.resolution).toBe('queued');
    }
  });
});
