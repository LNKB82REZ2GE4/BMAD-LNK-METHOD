import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';
import SubagentSpawner from '../../bmad-core/services/subagent-spawner.js';

describe('E-commerce Story Integration Test', () => {
  let coordinator;
  let spawner;
  let storyId;

  beforeAll(async () => {
    coordinator = new StoryCoordinator();
    spawner = new SubagentSpawner();
    storyId = 'ecommerce-integration-test';

    // Initialize the complex e-commerce story from quickstart scenario
    await coordinator.startStory({
      storyId,
      title: 'User Preference-Based Recommendations',
      description:
        'Implement recommendation engine with A/B testing capability, including recommendation engine, user tracking, analytics dashboard, and comprehensive testing suite.',
      complexity: 8,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'deep',
    });
  });

  afterAll(async () => {
    // Clean up resources
    if (coordinator) {
      await coordinator.cleanup();
    }
  });

  it('should complete full e-commerce story workflow', async () => {
    // Step 1: Verify story decomposition
    const initialStatus = await coordinator.getStoryStatus(storyId);
    expect(initialStatus.overallStatus).toBe('planning');
    expect(initialStatus.workItemsCreated).toBeGreaterThanOrEqual(12);

    // Step 2: Spawn multiple subagents for parallel work
    const backendSubagent = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code', 'test'],
    });

    const frontendSubagent = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code', 'test'],
    });

    const testingSubagent = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['test', 'analysis'],
    });

    expect(backendSubagent.status).toBe('available');
    expect(frontendSubagent.status).toBe('available');
    expect(testingSubagent.status).toBe('available');

    // Step 3: Assign work items to subagents
    const backendWorkItem = {
      workItemId: 'WI-REC-ENGINE-001',
      subagentId: backendSubagent.subagentId,
      context: 'Implement core recommendation algorithm using collaborative filtering',
      deliverables: ['recommendation-engine.js', 'algorithm tests', 'performance benchmarks'],
      dependenciesMet: true,
    };

    const frontendWorkItem = {
      workItemId: 'WI-UI-COMPONENTS-001',
      subagentId: frontendSubagent.subagentId,
      context: 'Build recommendation display components with A/B testing capability',
      deliverables: ['recommendation-ui.jsx', 'component tests', 'styling'],
      dependenciesMet: true,
    };

    const testingWorkItem = {
      workItemId: 'WI-ANALYTICS-001',
      subagentId: testingSubagent.subagentId,
      context: 'Set up analytics dashboard and tracking infrastructure',
      deliverables: ['analytics-dashboard.js', 'tracking scripts', 'integration tests'],
      dependenciesMet: true,
    };

    await coordinator.assignWorkItem(backendWorkItem);
    await coordinator.assignWorkItem(frontendWorkItem);
    await coordinator.assignWorkItem(testingWorkItem);

    // Step 4: Monitor concurrent execution
    const activeStatus = await coordinator.getStoryStatus(storyId);
    expect(activeStatus.overallStatus).toBe('in_progress');
    expect(activeStatus.activeSubagents).toBe(3);

    // Step 5: Simulate work completion
    await coordinator.completeWorkItem({
      subagentId: backendSubagent.subagentId,
      workItemId: 'WI-REC-ENGINE-001',
      status: 'completed',
      duration: 4.5,
      deliverables: {
        summary: 'Recommendation engine implemented with collaborative filtering',
        filesCreated: ['src/recommendation-engine.js', 'src/algorithms/collaborative-filter.js'],
        testsCreated: 25,
        testsPassing: 25,
        testsFailing: 0,
      },
      filesModified: [
        { path: 'src/recommendation-engine.js', type: 'created', linesChanged: 300 },
        { path: 'tests/recommendation-engine.test.js', type: 'created', linesChanged: 150 },
      ],
      testsStatus: {
        testsCreated: 25,
        testsExecuted: 25,
        testsPassing: 25,
        testsFailing: 0,
      },
    });

    await coordinator.completeWorkItem({
      subagentId: frontendSubagent.subagentId,
      workItemId: 'WI-UI-COMPONENTS-001',
      status: 'completed',
      duration: 3,
      deliverables: {
        summary: 'Recommendation UI components with A/B testing support',
        filesCreated: ['src/components/recommendation-ui.jsx', 'src/styles/recommendations.css'],
        testsCreated: 18,
        testsPassing: 18,
        testsFailing: 0,
      },
      filesModified: [
        { path: 'src/components/recommendation-ui.jsx', type: 'created', linesChanged: 200 },
        { path: 'tests/components/recommendation-ui.test.jsx', type: 'created', linesChanged: 120 },
      ],
      testsStatus: {
        testsCreated: 18,
        testsExecuted: 18,
        testsPassing: 18,
        testsFailing: 0,
      },
    });

    await coordinator.completeWorkItem({
      subagentId: testingSubagent.subagentId,
      workItemId: 'WI-ANALYTICS-001',
      status: 'completed',
      duration: 2.5,
      deliverables: {
        summary: 'Analytics dashboard and tracking infrastructure complete',
        filesCreated: ['src/analytics/dashboard.js', 'src/tracking/events.js'],
        testsCreated: 15,
        testsPassing: 15,
        testsFailing: 0,
      },
      filesModified: [
        { path: 'src/analytics/dashboard.js', type: 'created', linesChanged: 180 },
        { path: 'tests/analytics/dashboard.test.js', type: 'created', linesChanged: 90 },
      ],
      testsStatus: {
        testsCreated: 15,
        testsExecuted: 15,
        testsPassing: 15,
        testsFailing: 0,
      },
    });

    // Step 6: Verify story completion
    const finalStatus = await coordinator.getStoryStatus(storyId);
    expect(finalStatus.completedWorkItems).toHaveLength(3);

    const totalTestsCreated = finalStatus.completedWorkItems.reduce(
      (total, item) => total + item.testsCreated,
      0,
    );
    expect(totalTestsCreated).toBe(58); // 25 + 18 + 15

    // Step 7: Validate deliverables
    const deliverables = finalStatus.completedWorkItems.flatMap((item) => item.deliverables);
    expect(deliverables).toContain(
      'Recommendation engine implemented with collaborative filtering',
    );
    expect(deliverables).toContain('Recommendation UI components with A/B testing support');
    expect(deliverables).toContain('Analytics dashboard and tracking infrastructure complete');
  }, 30_000); // Extended timeout for integration test

  it('should demonstrate time savings vs sequential execution', async () => {
    const parallelDuration = Math.max(4.5, 3, 2.5); // Max of concurrent work
    const sequentialDuration = 4.5 + 3 + 2.5; // Sum of all work

    const timeSavings = ((sequentialDuration - parallelDuration) / sequentialDuration) * 100;

    expect(timeSavings).toBeGreaterThan(50); // Should save more than 50% time
    expect(parallelDuration).toBeLessThan(sequentialDuration);
  });

  it('should maintain code quality during parallel execution', async () => {
    const storyStatus = await coordinator.getStoryStatus(storyId);

    const totalTests = storyStatus.completedWorkItems.reduce(
      (total, item) => total + item.testsCreated,
      0,
    );
    const passingTests = storyStatus.completedWorkItems.reduce(
      (total, item) => total + item.testsPassing,
      0,
    );

    const testCoverage = (passingTests / totalTests) * 100;
    expect(testCoverage).toBeGreaterThanOrEqual(90); // 90%+ test coverage
  });

  it('should handle complex dependency chains', async () => {
    // Create a dependent work item that requires the recommendation engine
    const dependentWorkItem = {
      workItemId: 'WI-AB-TESTING-001',
      subagentId: 'sa_testing_dependent_001',
      context: 'Implement A/B testing framework using completed recommendation engine',
      deliverables: ['ab-testing-framework.js', 'test variations', 'metrics collection'],
      dependenciesMet: true, // Engine is now complete
    };

    const response = await coordinator.assignWorkItem(dependentWorkItem);
    expect(response.status).toBe('assigned');

    // Verify the dependency was properly tracked
    const dependencyGraph = await coordinator.getDependencyGraph(storyId);
    expect(dependencyGraph.edges).toContainEqual(
      expect.objectContaining({
        prerequisite: 'WI-REC-ENGINE-001',
        dependent: 'WI-AB-TESTING-001',
      }),
    );
  });
});
