import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';

describe('POST /story/{storyId}/decompose Contract Test', () => {
  let coordinator;

  beforeEach(async () => {
    coordinator = new StoryCoordinator();
    await coordinator.startStory({
      storyId: 'decompose-test-story',
      title: 'Story for Decomposition',
      description: 'Complex story to test decomposition logic',
      complexity: 8,
    });
  });

  it('should decompose story into work items', async () => {
    const request = {
      storyId: 'decompose-test-story',
      analysisDepth: 'deep',
    };

    const response = await coordinator.decomposeStory(request);

    expect(response).toMatchObject({
      storyId: 'decompose-test-story',
      workItemsCreated: expect.any(Number),
      parallelizationOpportunities: expect.any(Number),
      criticalPathDuration: expect.any(Number),
      workItems: expect.arrayContaining([
        expect.objectContaining({
          id: expect.any(String),
          type: expect.stringMatching(/code|test|documentation|analysis/),
          scope: expect.any(String),
          priority: expect.any(Number),
          dependencies: expect.any(Array),
          estimatedDuration: expect.any(Number),
        }),
      ]),
    });

    expect(response.workItemsCreated).toBeGreaterThan(0);
    expect(response.parallelizationOpportunities).toBeGreaterThanOrEqual(0);
  });

  it('should reject non-existent story', async () => {
    const request = {
      storyId: 'non-existent-story',
      analysisDepth: 'shallow',
    };

    await expect(coordinator.decomposeStory(request)).rejects.toThrow(
      'Story non-existent-story not found',
    );
  });

  it('should prevent double decomposition', async () => {
    const request = {
      storyId: 'decompose-test-story',
      analysisDepth: 'shallow',
    };

    await coordinator.decomposeStory(request);

    await expect(coordinator.decomposeStory(request)).rejects.toThrow(
      'Story decompose-test-story already decomposed',
    );
  });

  it('should handle decomposition failures gracefully', async () => {
    await coordinator.startStory({
      storyId: 'empty-story',
      title: 'Empty Story',
      description: '',
      complexity: 1,
    });

    const request = {
      storyId: 'empty-story',
      analysisDepth: 'deep',
    };

    // Test that inadequate story description fails decomposition
    await expect(coordinator.decomposeStory(request)).rejects.toThrow(/Unable to decompose story:/);
  });
});
