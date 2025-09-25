import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';

describe('GET /story/{storyId}/status Contract Test', () => {
  let coordinator;

  beforeEach(async () => {
    coordinator = new StoryCoordinator();
    await coordinator.startStory({
      storyId: 'status-test-story',
      title: 'Story Status Test',
      description: 'Test story for status reporting',
      complexity: 6,
    });
    await coordinator.decomposeStory({
      storyId: 'status-test-story',
      analysisDepth: 'shallow',
    });
  });

  it('should return complete story status', async () => {
    const response = await coordinator.getStoryStatus('status-test-story');

    expect(response).toMatchObject({
      storyId: 'status-test-story',
      overallStatus: expect.stringMatching(/planning|in_progress|completed|failed/),
      progress: expect.stringMatching(/\d+\/\d+ \(\d+%\)/),
      activeSubagents: expect.any(Number),
      resourceUsage: expect.stringMatching(/\d+\/\d+/),
    });

    expect(response.activeWorkItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          itemId: expect.any(String),
          status: expect.stringMatching(/pending|assigned|in_progress|completed|failed/),
          subagentId: expect.any(String),
          started: expect.any(String),
          estimatedCompletion: expect.any(String),
          progress: expect.any(String),
        }),
      ]),
    );

    expect(response.completedWorkItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          itemId: expect.any(String),
          duration: expect.any(Number),
          deliverables: expect.any(String),
        }),
      ]),
    );
  });

  it('should handle non-existent story', async () => {
    await expect(coordinator.getStoryStatus('non-existent-story')).rejects.toThrow(
      'Story non-existent-story not found',
    );
  });

  it('should show real-time updates', async () => {
    const initialStatus = await coordinator.getStoryStatus('status-test-story');

    // Simulate work progress
    await coordinator.updateWorkItemProgress('WI-001', {
      status: 'in_progress',
      progress: 'Implementing core functionality',
    });

    const updatedStatus = await coordinator.getStoryStatus('status-test-story');

    expect(updatedStatus.progress).not.toBe(initialStatus.progress);
    expect(updatedStatus.activeWorkItems).toContainEqual(
      expect.objectContaining({
        itemId: 'WI-001',
        status: 'in_progress',
        progress: 'Implementing core functionality',
      }),
    );
  });

  it('should calculate accurate progress percentages', async () => {
    const status = await coordinator.getStoryStatus('status-test-story');
    const progressMatch = status.progress.match(/(\d+)\/(\d+) \((\d+)%\)/);

    expect(progressMatch).toBeTruthy();

    const [, completed, total, percentage] = progressMatch;
    const expectedPercentage = Math.round(
      (Number.parseInt(completed, 10) / Number.parseInt(total, 10)) * 100,
    );

    expect(Number.parseInt(percentage, 10)).toBe(expectedPercentage);
  });

  it('should track resource usage accurately', async () => {
    const status = await coordinator.getStoryStatus('status-test-story');
    const resourceMatch = status.resourceUsage.match(/(\d+)\/(\d+)/);

    expect(resourceMatch).toBeTruthy();

    const [, current, allocated] = resourceMatch;
    expect(Number.parseInt(current, 10)).toBeLessThanOrEqual(Number.parseInt(allocated, 10));
  });
});
