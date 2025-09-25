import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';
import ConflictResolver from '../../bmad-core/services/conflict-resolver.js';
import SubagentSpawner from '../../bmad-core/services/subagent-spawner.js';

describe('Conflict Resolution Workflow Test', () => {
  let coordinator;
  let conflictResolver;
  let spawner;

  beforeEach(async () => {
    coordinator = new StoryCoordinator();
    conflictResolver = new ConflictResolver();
    spawner = new SubagentSpawner();
  });

  afterEach(async () => {
    await coordinator?.cleanup();
  });

  it('should resolve simple file conflicts with smart merge', async () => {
    const storyId = 'smart-merge-test';

    await coordinator.startStory({
      storyId,
      title: 'Smart Merge Test',
      description: 'Test smart merge capabilities for non-conflicting changes',
      complexity: 5,
    });

    // Spawn two subagents that will modify the same file
    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const subagent2 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const sharedFilePath = 'src/shared/utils.js';

    // First subagent gets lock
    const firstRequest = {
      filePath: sharedFilePath,
      requestingSubagent: subagent1.subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    };

    const firstResponse = await conflictResolver.resolve(firstRequest);
    expect(firstResponse.resolution).toBe('granted');
    expect(firstResponse.fileLock).toBe(subagent1.subagentId);

    // Second subagent requests same file - should be queued
    const secondRequest = {
      filePath: sharedFilePath,
      requestingSubagent: subagent2.subagentId,
      modificationType: 'update',
      currentLockHolder: subagent1.subagentId,
      smartMergePossible: true, // Non-conflicting changes
    };

    const secondResponse = await conflictResolver.resolve(secondRequest);
    expect(secondResponse.resolution).toBe('merge_required');
    expect(secondResponse.manualInterventionRequired).toBe(false);

    // Simulate first subagent completing work
    await conflictResolver.releaseFile({
      filePath: sharedFilePath,
      subagentId: subagent1.subagentId,
      changes: {
        linesAdded: ['function utilityFunction1() { return "util1"; }'],
        linesModified: [],
        linesDeleted: [],
      },
    });

    // Verify smart merge processes successfully
    const mergeResult = await conflictResolver.processPendingMerge({
      filePath: sharedFilePath,
      requestingSubagent: subagent2.subagentId,
      proposedChanges: {
        linesAdded: ['function utilityFunction2() { return "util2"; }'],
        linesModified: [],
        linesDeleted: [],
      },
    });

    expect(mergeResult.success).toBe(true);
    expect(mergeResult.conflicts).toHaveLength(0);
    expect(mergeResult.mergedContent).toContain('utilityFunction1');
    expect(mergeResult.mergedContent).toContain('utilityFunction2');
  });

  it('should escalate conflicts requiring manual intervention', async () => {
    const storyId = 'manual-conflict-test';

    await coordinator.startStory({
      storyId,
      title: 'Manual Conflict Resolution Test',
      description: 'Test escalation of complex conflicts requiring manual intervention',
      complexity: 6,
    });

    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const subagent2 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const conflictingFilePath = 'src/core/main.js';

    // First subagent modifies core function
    await conflictResolver.resolve({
      filePath: conflictingFilePath,
      requestingSubagent: subagent1.subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    // Second subagent wants to delete the same file
    const conflictResponse = await conflictResolver.resolve({
      filePath: conflictingFilePath,
      requestingSubagent: subagent2.subagentId,
      modificationType: 'delete',
      currentLockHolder: subagent1.subagentId,
      smartMergePossible: false,
    });

    expect(conflictResponse.resolution).toBe('manual_required');
    expect(conflictResponse.manualInterventionRequired).toBe(true);

    // Verify conflict is logged for manual review
    const conflictLog = await conflictResolver.getConflictLog(storyId);
    expect(conflictLog).toContainEqual(
      expect.objectContaining({
        filePath: conflictingFilePath,
        conflictType: 'modify_vs_delete',
        requiresManualIntervention: true,
      }),
    );
  });

  it('should handle queue management correctly', async () => {
    const storyId = 'queue-management-test';

    await coordinator.startStory({
      storyId,
      title: 'Queue Management Test',
      description: 'Test proper queue ordering and processing for file conflicts',
      complexity: 4,
    });

    // Spawn 4 subagents
    const subagents = await Promise.all([
      spawner.spawn({ subagentType: 'general-purpose', storyId, capabilitiesRequired: ['code'] }),
      spawner.spawn({ subagentType: 'general-purpose', storyId, capabilitiesRequired: ['code'] }),
      spawner.spawn({ subagentType: 'general-purpose', storyId, capabilitiesRequired: ['code'] }),
      spawner.spawn({ subagentType: 'general-purpose', storyId, capabilitiesRequired: ['code'] }),
    ]);

    const queuedFilePath = 'src/services/shared-service.js';

    // First subagent gets the lock
    const lockResponse = await conflictResolver.resolve({
      filePath: queuedFilePath,
      requestingSubagent: subagents[0].subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });
    expect(lockResponse.resolution).toBe('granted');

    // Other three subagents get queued
    const queueResponses = await Promise.all([
      conflictResolver.resolve({
        filePath: queuedFilePath,
        requestingSubagent: subagents[1].subagentId,
        modificationType: 'update',
        currentLockHolder: subagents[0].subagentId,
        smartMergePossible: false,
      }),
      conflictResolver.resolve({
        filePath: queuedFilePath,
        requestingSubagent: subagents[2].subagentId,
        modificationType: 'update',
        currentLockHolder: subagents[0].subagentId,
        smartMergePossible: false,
      }),
      conflictResolver.resolve({
        filePath: queuedFilePath,
        requestingSubagent: subagents[3].subagentId,
        modificationType: 'update',
        currentLockHolder: subagents[0].subagentId,
        smartMergePossible: false,
      }),
    ]);

    // Verify queue positions
    expect(queueResponses[0].queuePosition).toBe(1);
    expect(queueResponses[1].queuePosition).toBe(2);
    expect(queueResponses[2].queuePosition).toBe(3);

    for (const response of queueResponses) {
      expect(response.resolution).toBe('queued');
    }

    // Release file and verify next in queue gets it
    await conflictResolver.releaseFile({
      filePath: queuedFilePath,
      subagentId: subagents[0].subagentId,
      changes: { linesAdded: ['// First subagent changes'], linesModified: [], linesDeleted: [] },
    });

    const nextLockResponse = await conflictResolver.processQueue(queuedFilePath);
    expect(nextLockResponse.grantedTo).toBe(subagents[1].subagentId);
    expect(nextLockResponse.newQueuePositions).toEqual([
      { subagentId: subagents[2].subagentId, position: 1 },
      { subagentId: subagents[3].subagentId, position: 2 },
    ]);
  });

  it('should prevent deadlocks in complex dependency chains', async () => {
    const storyId = 'deadlock-prevention-test';

    await coordinator.startStory({
      storyId,
      title: 'Deadlock Prevention Test',
      description: 'Test deadlock detection and prevention in complex file dependency chains',
      complexity: 7,
    });

    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const subagent2 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    // Create potential deadlock scenario
    // Subagent1 locks fileA, wants fileB
    // Subagent2 locks fileB, wants fileA

    const fileA = 'src/module-a/main.js';
    const fileB = 'src/module-b/main.js';

    // Subagent1 gets fileA
    await conflictResolver.resolve({
      filePath: fileA,
      requestingSubagent: subagent1.subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    // Subagent2 gets fileB
    await conflictResolver.resolve({
      filePath: fileB,
      requestingSubagent: subagent2.subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    // Now create potential deadlock
    // Subagent1 wants fileB (held by subagent2)
    const request1 = conflictResolver.resolve({
      filePath: fileB,
      requestingSubagent: subagent1.subagentId,
      modificationType: 'update',
      currentLockHolder: subagent2.subagentId,
      smartMergePossible: false,
    });

    // Subagent2 wants fileA (held by subagent1)
    const request2 = conflictResolver.resolve({
      filePath: fileA,
      requestingSubagent: subagent2.subagentId,
      modificationType: 'update',
      currentLockHolder: subagent1.subagentId,
      smartMergePossible: false,
    });

    const [response1, response2] = await Promise.all([request1, request2]);

    // System should detect potential deadlock and handle it
    const deadlockDetected =
      response1.resolution === 'deadlock_prevention' ||
      response2.resolution === 'deadlock_prevention';

    if (deadlockDetected) {
      expect(deadlockDetected).toBe(true);
    } else {
      // Alternative: one should be queued, other should get timeout warning
      expect([response1.resolution, response2.resolution]).toContain('queued');
    }

    // Verify deadlock log entry
    const conflictLog = await conflictResolver.getConflictLog(storyId);
    const deadlockEntry = conflictLog.find((entry) => entry.type === 'potential_deadlock');
    expect(deadlockEntry).toBeTruthy();
  });

  it('should maintain file integrity during conflict resolution', async () => {
    const storyId = 'file-integrity-test';

    await coordinator.startStory({
      storyId,
      title: 'File Integrity Test',
      description: 'Test that file integrity is maintained during conflict resolution',
      complexity: 5,
    });

    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const subagent2 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const integrityFilePath = 'src/data/important-config.json';

    // First subagent modifies config
    await conflictResolver.resolve({
      filePath: integrityFilePath,
      requestingSubagent: subagent1.subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    });

    // Simulate file backup creation
    const backupResult = await conflictResolver.createBackup({
      filePath: integrityFilePath,
      subagentId: subagent1.subagentId,
    });

    expect(backupResult.backupPath).toMatch(/\.backup\.\d{13}$/);
    expect(backupResult.checksumBefore).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash

    // Second subagent attempts modification
    const conflictResponse = await conflictResolver.resolve({
      filePath: integrityFilePath,
      requestingSubagent: subagent2.subagentId,
      modificationType: 'update',
      currentLockHolder: subagent1.subagentId,
      smartMergePossible: true,
    });

    expect(conflictResponse.resolution).toBe('merge_required');

    // Release with changes and verify integrity
    await conflictResolver.releaseFile({
      filePath: integrityFilePath,
      subagentId: subagent1.subagentId,
      changes: {
        linesAdded: ['  "newConfig": "value1"'],
        linesModified: [],
        linesDeleted: [],
      },
    });

    // Process merge and verify integrity
    const mergeResult = await conflictResolver.processPendingMerge({
      filePath: integrityFilePath,
      requestingSubagent: subagent2.subagentId,
      proposedChanges: {
        linesAdded: ['  "anotherConfig": "value2"'],
        linesModified: [],
        linesDeleted: [],
      },
    });

    expect(mergeResult.success).toBe(true);
    expect(mergeResult.integrityCheck.passed).toBe(true);
    expect(mergeResult.integrityCheck.checksumAfter).toMatch(/^[a-f0-9]{64}$/);

    // Verify final content is valid JSON
    expect(() => JSON.parse(mergeResult.mergedContent)).not.toThrow();

    const parsedContent = JSON.parse(mergeResult.mergedContent);
    expect(parsedContent.newConfig).toBe('value1');
    expect(parsedContent.anotherConfig).toBe('value2');
  });

  it('should handle high-frequency conflict scenarios', async () => {
    const storyId = 'high-frequency-conflict-test';

    await coordinator.startStory({
      storyId,
      title: 'High Frequency Conflict Test',
      description: 'Test system performance under high-frequency conflict scenarios',
      complexity: 8,
    });

    // Spawn 10 subagents for high-contention scenario
    const subagents = await Promise.all(
      Array.from({ length: 10 }, () =>
        spawner.spawn({
          subagentType: 'general-purpose',
          storyId,
          capabilitiesRequired: ['code'],
        }),
      ),
    );

    const highContentionFile = 'src/shared/constants.js';

    // All subagents simultaneously request the same file
    const startTime = Date.now();
    const conflictPromises = subagents.map((subagent) =>
      conflictResolver.resolve({
        filePath: highContentionFile,
        requestingSubagent: subagent.subagentId,
        modificationType: 'update',
        currentLockHolder: 'none',
        smartMergePossible: false,
      }),
    );

    const conflictResults = await Promise.all(conflictPromises);
    const endTime = Date.now();

    // Performance assertion
    const totalTime = endTime - startTime;
    expect(totalTime).toBeLessThan(1000); // Under 1 second for 10 concurrent requests

    // One should be granted, others queued
    const granted = conflictResults.filter((result) => result.resolution === 'granted');
    const queued = conflictResults.filter((result) => result.resolution === 'queued');

    expect(granted).toHaveLength(1);
    expect(queued).toHaveLength(9);

    // Verify queue positions are sequential
    const positions = queued.map((result) => result.queuePosition).sort((a, b) => a - b);
    expect(positions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
