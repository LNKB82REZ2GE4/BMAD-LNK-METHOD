import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';
import SubagentSpawner from '../../bmad-core/services/subagent-spawner.js';
import ConflictResolver from '../../bmad-core/services/conflict-resolver.js';

describe('Concurrent Subagent Coordination Test', () => {
  let coordinator;
  let spawner;
  let conflictResolver;

  beforeEach(async () => {
    coordinator = new StoryCoordinator();
    spawner = new SubagentSpawner();
    conflictResolver = new ConflictResolver();
  });

  afterEach(async () => {
    await coordinator?.cleanup();
  });

  it('should coordinate 5 concurrent subagents effectively', async () => {
    const storyId = 'concurrent-coordination-test';

    // Initialize story with high complexity
    await coordinator.startStory({
      storyId,
      title: 'Concurrent Coordination Test',
      description:
        'Test coordination of multiple concurrent subagents with complex interdependencies',
      complexity: 9,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'deep',
    });

    // Spawn 5 concurrent subagents
    const subagents = [];
    for (let i = 1; i <= 5; i++) {
      const subagent = await spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code', 'test'],
      });
      subagents.push(subagent);
    }

    expect(subagents).toHaveLength(5);
    for (const subagent of subagents) {
      expect(subagent.status).toBe('available');
    }

    // Assign independent work items to all subagents simultaneously
    const assignments = subagents.map((subagent, index) => ({
      workItemId: `WI-CONCURRENT-${String(index + 1).padStart(3, '0')}`,
      subagentId: subagent.subagentId,
      context: `Concurrent task ${index + 1}: Implement independent service module`,
      deliverables: [`service-${index + 1}.js`, `tests`, `documentation`],
      dependenciesMet: true,
    }));

    // Execute all assignments concurrently
    const assignmentPromises = assignments.map((assignment) =>
      coordinator.assignWorkItem(assignment),
    );
    const assignmentResults = await Promise.all(assignmentPromises);

    for (const result of assignmentResults) {
      expect(result.status).toBe('assigned');
    }

    // Monitor coordination status
    const activeStatus = await coordinator.getStoryStatus(storyId);
    expect(activeStatus.activeSubagents).toBe(5);
    expect(activeStatus.overallStatus).toBe('in_progress');
  });

  it('should handle resource contention gracefully', async () => {
    const storyId = 'resource-contention-test';

    await coordinator.startStory({
      storyId,
      title: 'Resource Contention Test',
      description: 'Test resource management under high concurrent load',
      complexity: 8,
    });

    // Attempt to spawn more subagents than resource limit allows
    const spawnPromises = [];
    for (let i = 1; i <= 15; i++) {
      spawnPromises.push(
        spawner
          .spawn({
            subagentType: 'general-purpose',
            storyId,
            capabilitiesRequired: ['code'],
          })
          .catch((error) => ({ error: error.message })),
      );
    }

    const results = await Promise.all(spawnPromises);

    const successful = results.filter((result) => !result.error);
    const failed = results.filter((result) => result.error);

    expect(successful.length).toBeLessThan(15); // Some should be rejected
    expect(failed.length).toBeGreaterThan(0);

    for (const failure of failed) {
      expect(failure.error).toContain('resource limit reached');
    }
  });

  it('should coordinate file access across concurrent subagents', async () => {
    const storyId = 'file-coordination-test';

    await coordinator.startStory({
      storyId,
      title: 'File Coordination Test',
      description: 'Test file access coordination between concurrent subagents',
      complexity: 6,
    });

    // Spawn 3 subagents
    const subagents = await Promise.all([
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code'],
      }),
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code'],
      }),
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code'],
      }),
    ]);

    // All subagents attempt to modify the same file
    const filePath = 'src/shared/config.js';
    const conflictRequests = subagents.map((subagent) => ({
      filePath,
      requestingSubagent: subagent.subagentId,
      modificationType: 'update',
      currentLockHolder: 'none',
      smartMergePossible: false,
    }));

    // Submit all requests simultaneously
    const conflictPromises = conflictRequests.map((request) => conflictResolver.resolve(request));
    const conflictResults = await Promise.all(conflictPromises);

    // One should be granted, others queued
    const granted = conflictResults.filter((result) => result.resolution === 'granted');
    const queued = conflictResults.filter((result) => result.resolution === 'queued');

    expect(granted).toHaveLength(1);
    expect(queued).toHaveLength(2);

    // Verify queue ordering
    const queuePositions = queued.map((result) => result.queuePosition).sort();
    expect(queuePositions).toEqual([1, 2]);
  });

  it('should maintain performance under concurrent load', async () => {
    const storyId = 'performance-test';

    const startTime = Date.now();

    await coordinator.startStory({
      storyId,
      title: 'Performance Test',
      description: 'Measure coordination performance under concurrent load',
      complexity: 7,
    });

    const decompositionTime = Date.now();
    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'shallow',
    });

    const spawnStartTime = Date.now();
    const subagents = await Promise.all([
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code'],
      }),
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['test'],
      }),
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['documentation'],
      }),
    ]);

    const assignmentStartTime = Date.now();
    await Promise.all([
      coordinator.assignWorkItem({
        workItemId: 'WI-PERF-001',
        subagentId: subagents[0].subagentId,
        context: 'Performance test task 1',
        deliverables: ['output1'],
        dependenciesMet: true,
      }),
      coordinator.assignWorkItem({
        workItemId: 'WI-PERF-002',
        subagentId: subagents[1].subagentId,
        context: 'Performance test task 2',
        deliverables: ['output2'],
        dependenciesMet: true,
      }),
      coordinator.assignWorkItem({
        workItemId: 'WI-PERF-003',
        subagentId: subagents[2].subagentId,
        context: 'Performance test task 3',
        deliverables: ['output3'],
        dependenciesMet: true,
      }),
    ]);

    const endTime = Date.now();

    // Performance assertions (< 200ms as per NFR-001)
    const decompositionDuration = decompositionTime - startTime;
    const spawnDuration = spawnStartTime - decompositionTime;
    const assignmentDuration = assignmentStartTime - spawnStartTime;
    const totalDuration = endTime - startTime;

    expect(decompositionDuration).toBeLessThan(200);
    expect(spawnDuration).toBeLessThan(600); // 3 spawns, 200ms each max
    expect(assignmentDuration).toBeLessThan(600); // 3 assignments, 200ms each max
    expect(totalDuration).toBeLessThan(2000); // Total under 2 seconds
  });

  it('should handle subagent failures gracefully', async () => {
    const storyId = 'failure-handling-test';

    await coordinator.startStory({
      storyId,
      title: 'Failure Handling Test',
      description: 'Test graceful handling of subagent failures',
      complexity: 5,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'shallow',
    });

    // Spawn subagents
    const workingSubagent = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    const failingSubagent = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    // Assign work to both
    await coordinator.assignWorkItem({
      workItemId: 'WI-SUCCESS-001',
      subagentId: workingSubagent.subagentId,
      context: 'This task should complete successfully',
      deliverables: ['success-output'],
      dependenciesMet: true,
    });

    await coordinator.assignWorkItem({
      workItemId: 'WI-FAILURE-001',
      subagentId: failingSubagent.subagentId,
      context: 'This task will fail',
      deliverables: ['failure-output'],
      dependenciesMet: true,
    });

    // Complete one successfully and one with failure
    await coordinator.completeWorkItem({
      subagentId: workingSubagent.subagentId,
      workItemId: 'WI-SUCCESS-001',
      status: 'completed',
      duration: 1,
      deliverables: { summary: 'Successfully completed' },
    });

    await coordinator.completeWorkItem({
      subagentId: failingSubagent.subagentId,
      workItemId: 'WI-FAILURE-001',
      status: 'failed',
      duration: 0.5,
      deliverables: { summary: 'Failed due to external dependency' },
      error: 'External API not available',
    });

    // Verify story can continue despite failure
    const status = await coordinator.getStoryStatus(storyId);
    expect(status.completedWorkItems).toHaveLength(2);

    const successfulItem = status.completedWorkItems.find((item) => item.status === 'completed');
    const failedItem = status.completedWorkItems.find((item) => item.status === 'failed');

    expect(successfulItem).toBeTruthy();
    expect(failedItem).toBeTruthy();
    expect(failedItem.error).toContain('External API not available');
  });

  it('should coordinate dynamic work distribution', async () => {
    const storyId = 'dynamic-distribution-test';

    await coordinator.startStory({
      storyId,
      title: 'Dynamic Distribution Test',
      description: 'Test dynamic work redistribution based on subagent availability',
      complexity: 6,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'shallow',
    });

    // Spawn initial subagents
    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code', 'test'],
    });

    const subagent2 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code', 'test'],
    });

    expect(subagent2.subagentId).toBeTruthy();

    // Assign work to first subagent
    await coordinator.assignWorkItem({
      workItemId: 'WI-DYNAMIC-001',
      subagentId: subagent1.subagentId,
      context: 'First dynamic task',
      deliverables: ['output1'],
      dependenciesMet: true,
    });

    // Verify first subagent is busy
    let status = await coordinator.getStoryStatus(storyId);
    expect(status.activeSubagents).toBe(1);

    // Complete work and verify subagent becomes available
    await coordinator.completeWorkItem({
      subagentId: subagent1.subagentId,
      workItemId: 'WI-DYNAMIC-001',
      status: 'completed',
      duration: 1.5,
      deliverables: { summary: 'Dynamic task completed' },
    });

    // Assign new work to now-available subagent
    await coordinator.assignWorkItem({
      workItemId: 'WI-DYNAMIC-002',
      subagentId: subagent1.subagentId,
      context: 'Second dynamic task',
      deliverables: ['output2'],
      dependenciesMet: true,
    });

    // Verify coordination tracks the reassignment
    status = await coordinator.getStoryStatus(storyId);
    const activeWorkItem = status.activeWorkItems.find((item) => item.itemId === 'WI-DYNAMIC-002');

    expect(activeWorkItem).toBeTruthy();
    expect(activeWorkItem.subagentId).toBe(subagent1.subagentId);
  });
});
