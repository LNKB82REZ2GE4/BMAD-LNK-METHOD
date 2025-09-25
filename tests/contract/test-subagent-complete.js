import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';

describe('POST /subagent/{subagentId}/complete Contract Test', () => {
  let coordinator;

  beforeEach(async () => {
    coordinator = new StoryCoordinator();
    await coordinator.startStory({
      storyId: 'completion-test-story',
      title: 'Completion Test Story',
      description: 'Test story for completion workflow',
      complexity: 5,
    });
    await coordinator.decomposeStory({
      storyId: 'completion-test-story',
      analysisDepth: 'shallow',
    });
  });

  it('should mark work item as completed successfully', async () => {
    const completionReport = {
      subagentId: 'sa_test_001',
      workItemId: 'WI-001',
      status: 'completed',
      duration: 2.5,
      deliverables: {
        summary: 'Implemented authentication service with JWT tokens',
        filesCreated: ['src/auth/auth-service.js', 'src/auth/jwt-utils.js'],
        testsCreated: 15,
        testsPassing: 15,
        testsFailing: 0,
      },
      filesModified: [
        { path: 'src/auth/auth-service.js', type: 'created' },
        { path: 'src/auth/jwt-utils.js', type: 'created' },
        { path: 'tests/auth/auth-service.test.js', type: 'created' },
      ],
      testsStatus: {
        testsCreated: 15,
        testsExecuted: 15,
        testsPassing: 15,
        testsFailing: 0,
      },
    };

    const response = await coordinator.completeWorkItem(completionReport);

    expect(response).toMatchObject({
      workItemId: 'WI-001',
      statusUpdated: 'completed',
      subagentStatus: 'available',
      dependenciesUnlocked: expect.any(Number),
      nextAvailableWork: expect.any(String),
    });

    expect(response.dependenciesUnlocked).toBeGreaterThanOrEqual(0);
  });

  it('should handle failed work item completion', async () => {
    const completionReport = {
      subagentId: 'sa_test_002',
      workItemId: 'WI-002',
      status: 'failed',
      duration: 1,
      deliverables: {
        summary: 'Failed to implement due to missing dependencies',
        filesCreated: [],
        testsCreated: 0,
        testsPassing: 0,
        testsFailing: 0,
      },
      filesModified: [],
      testsStatus: {
        testsCreated: 0,
        testsExecuted: 0,
        testsPassing: 0,
        testsFailing: 0,
      },
      error: 'Missing required dependency: crypto module',
    };

    const response = await coordinator.completeWorkItem(completionReport);

    expect(response).toMatchObject({
      workItemId: 'WI-002',
      statusUpdated: 'failed',
      subagentStatus: 'available',
      dependenciesUnlocked: 0,
      nextAvailableWork: expect.any(String),
    });
  });

  it('should handle partial completion', async () => {
    const completionReport = {
      subagentId: 'sa_test_003',
      workItemId: 'WI-003',
      status: 'partially_completed',
      duration: 3,
      deliverables: {
        summary: 'Implemented core functionality, documentation pending',
        filesCreated: ['src/feature/core.js'],
        testsCreated: 8,
        testsPassing: 6,
        testsFailing: 2,
      },
      filesModified: [
        { path: 'src/feature/core.js', type: 'created' },
        { path: 'tests/feature/core.test.js', type: 'created' },
      ],
      testsStatus: {
        testsCreated: 8,
        testsExecuted: 8,
        testsPassing: 6,
        testsFailing: 2,
      },
      remainingWork: ['Add comprehensive documentation', 'Fix 2 failing tests'],
    };

    const response = await coordinator.completeWorkItem(completionReport);

    expect(response.statusUpdated).toBe('partially_completed');
    expect(response.subagentStatus).toBe('available');
  });

  it('should validate work item existence', async () => {
    const completionReport = {
      subagentId: 'sa_test_004',
      workItemId: 'WI-NONEXISTENT',
      status: 'completed',
      duration: 1,
      deliverables: { summary: 'Test deliverable' },
    };

    await expect(coordinator.completeWorkItem(completionReport)).rejects.toThrow(
      'Work item WI-NONEXISTENT not found',
    );
  });

  it('should validate subagent authorization', async () => {
    const completionReport = {
      subagentId: 'sa_unauthorized_001',
      workItemId: 'WI-001',
      status: 'completed',
      duration: 1,
      deliverables: { summary: 'Unauthorized completion attempt' },
    };

    await expect(coordinator.completeWorkItem(completionReport)).rejects.toThrow(
      /not authorized to complete work item/,
    );
  });

  it('should unlock dependent work items on completion', async () => {
    // Complete prerequisite work item
    const prerequisiteReport = {
      subagentId: 'sa_prereq_001',
      workItemId: 'WI-PREREQUISITE',
      status: 'completed',
      duration: 2,
      deliverables: { summary: 'Prerequisite completed' },
      filesModified: [],
      testsStatus: { testsCreated: 5, testsExecuted: 5, testsPassing: 5, testsFailing: 0 },
    };

    const response = await coordinator.completeWorkItem(prerequisiteReport);

    expect(response.dependenciesUnlocked).toBeGreaterThan(0);
    expect(response.nextAvailableWork).toMatch(/WI-\d+/);
  });

  it('should track deliverables correctly', async () => {
    const completionReport = {
      subagentId: 'sa_deliverable_001',
      workItemId: 'WI-DELIVERABLE',
      status: 'completed',
      duration: 4.5,
      deliverables: {
        summary: 'Complete feature implementation',
        filesCreated: ['feature.js', 'feature.test.js', 'feature.md'],
        testsCreated: 20,
        testsPassing: 18,
        testsFailing: 2,
      },
      filesModified: [
        { path: 'src/feature.js', type: 'created', linesChanged: 150 },
        { path: 'tests/feature.test.js', type: 'created', linesChanged: 75 },
        { path: 'docs/feature.md', type: 'created', linesChanged: 30 },
      ],
      testsStatus: {
        testsCreated: 20,
        testsExecuted: 20,
        testsPassing: 18,
        testsFailing: 2,
      },
    };

    const response = await coordinator.completeWorkItem(completionReport);

    expect(response.workItemId).toBe('WI-DELIVERABLE');
    expect(response.statusUpdated).toBe('completed');

    // Verify deliverables are tracked
    const storyStatus = await coordinator.getStoryStatus('completion-test-story');
    const completedItem = storyStatus.completedWorkItems.find(
      (item) => item.itemId === 'WI-DELIVERABLE',
    );

    expect(completedItem).toBeTruthy();
    expect(completedItem.deliverables).toContain('Complete feature implementation');
  });
});
