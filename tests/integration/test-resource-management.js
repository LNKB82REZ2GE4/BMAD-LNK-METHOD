import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';
import ResourceManager from '../../bmad-core/services/resource-manager.js';
import SubagentSpawner from '../../bmad-core/services/subagent-spawner.js';

describe('Resource Management and Cleanup Test', () => {
  let coordinator;
  let resourceManager;
  let spawner;

  beforeEach(async () => {
    coordinator = new StoryCoordinator();
    resourceManager = new ResourceManager();
    spawner = new SubagentSpawner();
  });

  afterEach(async () => {
    await coordinator?.cleanup();
    await resourceManager?.cleanup();
  });

  it('should manage resource allocation based on story complexity', async () => {
    // Test low complexity story
    const lowComplexityStoryId = 'low-complexity-resource-test';
    await coordinator.startStory({
      storyId: lowComplexityStoryId,
      title: 'Low Complexity Resource Test',
      description: 'Simple story with minimal resource requirements',
      complexity: 3,
    });

    const lowComplexityResources = await resourceManager.allocateResources({
      storyId: lowComplexityStoryId,
      complexity: 3,
    });

    // Test high complexity story
    const highComplexityStoryId = 'high-complexity-resource-test';
    await coordinator.startStory({
      storyId: highComplexityStoryId,
      title: 'High Complexity Resource Test',
      description: 'Complex story requiring significant resources',
      complexity: 9,
    });

    const highComplexityResources = await resourceManager.allocateResources({
      storyId: highComplexityStoryId,
      complexity: 9,
    });

    // Verify resource allocation scales with complexity
    expect(highComplexityResources.maxSubagents).toBeGreaterThan(
      lowComplexityResources.maxSubagents,
    );
    expect(highComplexityResources.memoryLimit).toBeGreaterThan(lowComplexityResources.memoryLimit);
    expect(highComplexityResources.cpuShares).toBeGreaterThan(lowComplexityResources.cpuShares);

    // Verify specific allocations
    expect(lowComplexityResources.maxSubagents).toBeLessThanOrEqual(3);
    expect(highComplexityResources.maxSubagents).toBeLessThanOrEqual(10);
  });

  it('should enforce resource limits during subagent spawning', async () => {
    const storyId = 'resource-limit-test';

    await coordinator.startStory({
      storyId,
      title: 'Resource Limit Test',
      description: 'Test resource limit enforcement',
      complexity: 5,
    });

    // Allocate resources with specific limits
    const resources = await resourceManager.allocateResources({
      storyId,
      complexity: 5,
      customLimits: {
        maxSubagents: 3,
        memoryLimit: '2GB',
        cpuShares: 1000,
      },
    });

    expect(resources.maxSubagents).toBe(3);

    // Try to spawn subagents up to the limit
    const subagents = [];
    for (let i = 0; i < 3; i++) {
      const subagent = await spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code'],
      });
      subagents.push(subagent);
      expect(subagent.status).toBe('available');
    }

    // Attempt to spawn beyond limit should fail
    await expect(
      spawner.spawn({
        subagentType: 'general-purpose',
        storyId,
        capabilitiesRequired: ['code'],
      }),
    ).rejects.toThrow('Cannot spawn subagent: resource limit reached');

    // Verify resource usage tracking
    const resourceUsage = await resourceManager.getCurrentUsage(storyId);
    expect(resourceUsage.activeSubagents).toBe(3);
    expect(resourceUsage.utilizationPercentage).toBe(100); // 3/3 = 100%
  });

  it('should monitor real-time resource usage', async () => {
    const storyId = 'resource-monitoring-test';

    await coordinator.startStory({
      storyId,
      title: 'Resource Monitoring Test',
      description: 'Test real-time resource usage monitoring',
      complexity: 6,
    });

    await resourceManager.allocateResources({
      storyId,
      complexity: 6,
    });

    // Spawn subagents and monitor usage
    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    let usage = await resourceManager.getCurrentUsage(storyId);
    expect(usage.activeSubagents).toBe(1);
    expect(usage.memoryUsage).toMatch(/^\d+(\.\d+)?\s*(MB|GB)$/);
    expect(usage.cpuUsage).toBeGreaterThanOrEqual(0);

    const subagent2 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['test'],
    });

    expect(subagent2.subagentId).toBeTruthy();

    usage = await resourceManager.getCurrentUsage(storyId);
    expect(usage.activeSubagents).toBe(2);

    // Simulate work completion and resource release
    await coordinator.completeWorkItem({
      subagentId: subagent1.subagentId,
      workItemId: 'WI-MONITORING-001',
      status: 'completed',
      duration: 1,
      deliverables: { summary: 'Monitoring test completed' },
    });

    // Terminate subagent and verify resource release
    await spawner.terminate(subagent1.subagentId);

    usage = await resourceManager.getCurrentUsage(storyId);
    expect(usage.activeSubagents).toBe(1);
  });

  it('should handle resource cleanup on story completion', async () => {
    const storyId = 'resource-cleanup-test';

    await coordinator.startStory({
      storyId,
      title: 'Resource Cleanup Test',
      description: 'Test automatic resource cleanup when story completes',
      complexity: 4,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'shallow',
    });

    await resourceManager.allocateResources({
      storyId,
      complexity: 4,
    });

    // Spawn multiple subagents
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

    // Verify resources are allocated
    let usage = await resourceManager.getCurrentUsage(storyId);
    expect(usage.activeSubagents).toBe(3);
    expect(usage.utilizationPercentage).toBeGreaterThan(0);

    // Complete all work items
    for (const [index, subagent] of subagents.entries()) {
      await coordinator.assignWorkItem({
        workItemId: `WI-CLEANUP-${index + 1}`,
        subagentId: subagent.subagentId,
        context: `Cleanup test work item ${index + 1}`,
        deliverables: [`output-${index + 1}.js`],
        dependenciesMet: true,
      });

      await coordinator.completeWorkItem({
        subagentId: subagent.subagentId,
        workItemId: `WI-CLEANUP-${index + 1}`,
        status: 'completed',
        duration: 1,
        deliverables: { summary: `Cleanup test ${index + 1} completed` },
      });
    }

    // Complete the story
    await coordinator.completeStory(storyId);

    // Verify automatic cleanup
    const finalUsage = await resourceManager.getCurrentUsage(storyId);
    expect(finalUsage.activeSubagents).toBe(0);
    expect(finalUsage.utilizationPercentage).toBe(0);

    // Verify subagents are terminated
    for (const subagent of subagents) {
      const subagentStatus = await spawner.getStatus(subagent.subagentId);
      expect(subagentStatus.status).toBe('terminated');
    }
  });

  it('should handle resource failures gracefully', async () => {
    const storyId = 'resource-failure-test';

    await coordinator.startStory({
      storyId,
      title: 'Resource Failure Test',
      description: 'Test graceful handling of resource allocation failures',
      complexity: 7,
    });

    // Simulate resource constraint
    await resourceManager.setSystemLimits({
      maxTotalSubagents: 2,
      maxTotalMemory: '1GB',
      maxTotalCpu: 500,
    });

    // Attempt resource allocation that would exceed system limits
    const allocationResult = await resourceManager.allocateResources({
      storyId,
      complexity: 7,
      requestedLimits: {
        maxSubagents: 10,
        memoryLimit: '5GB',
        cpuShares: 2000,
      },
    });

    // Should get reduced allocation within system limits
    expect(allocationResult.maxSubagents).toBeLessThanOrEqual(2);
    expect(allocationResult.memoryLimit).toMatch(/^\d+(\.\d+)?\s*MB$|^1(\.\d+)?\s*GB$/);
    expect(allocationResult.cpuShares).toBeLessThanOrEqual(500);

    // Verify warning about reduced allocation
    expect(allocationResult.warnings).toContainEqual(
      expect.stringContaining('Resource allocation reduced due to system limits'),
    );
  });

  it('should implement dynamic resource adjustment', async () => {
    const storyId = 'dynamic-resource-test';

    await coordinator.startStory({
      storyId,
      title: 'Dynamic Resource Test',
      description: 'Test dynamic resource adjustment based on performance metrics',
      complexity: 6,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'shallow',
    });

    await resourceManager.allocateResources({
      storyId,
      complexity: 6,
    });

    // Start with baseline resource usage
    const subagent1 = await spawner.spawn({
      subagentType: 'general-purpose',
      storyId,
      capabilitiesRequired: ['code'],
    });

    await coordinator.assignWorkItem({
      workItemId: 'WI-DYNAMIC-001',
      subagentId: subagent1.subagentId,
      context: 'First dynamic task',
      deliverables: ['output1'],
      dependenciesMet: true,
    });

    // Simulate performance metrics indicating resource pressure
    await resourceManager.updatePerformanceMetrics(storyId, {
      averageTaskDuration: 5.2, // Higher than expected
      queueLength: 8, // Growing queue
      resourceUtilization: 95, // High utilization
    });

    // Should trigger resource adjustment
    const adjustmentResult = await resourceManager.adjustResources(storyId);
    expect(adjustmentResult.adjusted).toBe(true);
    expect(adjustmentResult.changes).toContainEqual(
      expect.stringMatching(/Increased .* allocation/),
    );

    // Verify new limits are higher
    const newLimits = await resourceManager.getCurrentLimits(storyId);
    const originalLimits = await resourceManager.getOriginalLimits(storyId);

    expect(newLimits.maxSubagents).toBeGreaterThanOrEqual(originalLimits.maxSubagents);
  });

  it('should track resource efficiency metrics', async () => {
    const storyId = 'efficiency-metrics-test';

    await coordinator.startStory({
      storyId,
      title: 'Resource Efficiency Test',
      description: 'Test resource efficiency metrics tracking',
      complexity: 5,
    });

    await coordinator.decomposeStory({
      storyId,
      analysisDepth: 'shallow',
    });

    await resourceManager.allocateResources({
      storyId,
      complexity: 5,
    });

    // Spawn subagents and complete work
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
    ]);

    // Assign and complete work
    for (const [index, subagent] of subagents.entries()) {
      await coordinator.assignWorkItem({
        workItemId: `WI-EFFICIENCY-${index + 1}`,
        subagentId: subagent.subagentId,
        context: `Efficiency test work ${index + 1}`,
        deliverables: [`efficiency-output-${index + 1}`],
        dependenciesMet: true,
      });

      await coordinator.completeWorkItem({
        subagentId: subagent.subagentId,
        workItemId: `WI-EFFICIENCY-${index + 1}`,
        status: 'completed',
        duration: 2,
        deliverables: { summary: `Efficiency test ${index + 1} completed` },
      });
    }

    await coordinator.completeStory(storyId);

    // Get efficiency metrics
    const metrics = await resourceManager.getEfficiencyMetrics(storyId);

    expect(metrics).toMatchObject({
      storyId,
      totalDuration: expect.any(Number),
      resourceUtilizationAverage: expect.any(Number),
      subagentEfficiency: expect.any(Number),
      parallelizationFactor: expect.any(Number),
      costEfficiency: expect.any(Number),
    });

    // Verify efficiency calculations
    expect(metrics.resourceUtilizationAverage).toBeGreaterThan(0);
    expect(metrics.resourceUtilizationAverage).toBeLessThanOrEqual(100);
    expect(metrics.parallelizationFactor).toBeGreaterThan(1); // Should show parallel benefit
    expect(metrics.subagentEfficiency).toBeGreaterThan(0.8); // At least 80% efficiency
  });

  it('should handle resource contention between stories', async () => {
    // Story 1
    const story1Id = 'contention-story-1';
    await coordinator.startStory({
      storyId: story1Id,
      title: 'Contention Test Story 1',
      description: 'First story in resource contention test',
      complexity: 6,
    });

    // Story 2
    const story2Id = 'contention-story-2';
    await coordinator.startStory({
      storyId: story2Id,
      title: 'Contention Test Story 2',
      description: 'Second story in resource contention test',
      complexity: 7,
    });

    // Set system limits that force contention
    await resourceManager.setSystemLimits({
      maxTotalSubagents: 5,
      maxTotalMemory: '3GB',
      maxTotalCpu: 1000,
    });

    // Allocate resources for both stories
    const allocation1 = await resourceManager.allocateResources({
      storyId: story1Id,
      complexity: 6,
    });

    const allocation2 = await resourceManager.allocateResources({
      storyId: story2Id,
      complexity: 7,
    });

    // Total allocations should not exceed system limits
    expect(allocation1.maxSubagents + allocation2.maxSubagents).toBeLessThanOrEqual(5);

    // Verify fair resource distribution (higher complexity gets more)
    expect(allocation2.maxSubagents).toBeGreaterThanOrEqual(allocation1.maxSubagents);

    // Both stories should get some resources
    expect(allocation1.maxSubagents).toBeGreaterThan(0);
    expect(allocation2.maxSubagents).toBeGreaterThan(0);
  });
});
