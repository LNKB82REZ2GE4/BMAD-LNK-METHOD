import StoryCoordinator from '../../bmad-core/coordinators/orchestrator.js';

describe('POST /story/start Contract Test', () => {
  let coordinator;

  beforeEach(() => {
    coordinator = new StoryCoordinator();
  });

  it('should initialize story with valid parameters', async () => {
    const request = {
      storyId: 'test-story-001',
      title: 'Test Story',
      description: 'A test story for validation',
      complexity: 7,
    };

    const response = await coordinator.startStory(request);

    expect(response).toMatchObject({
      storyId: 'test-story-001',
      status: 'planning',
      coordinationContext: expect.any(String),
      estimatedWorkItems: expect.any(Number),
    });
  });

  it('should reject duplicate story ID', async () => {
    const request = {
      storyId: 'duplicate-story',
      title: 'First Story',
      description: 'First story',
      complexity: 5,
    };

    await coordinator.startStory(request);

    await expect(coordinator.startStory(request)).rejects.toThrow(
      'Story duplicate-story already in progress',
    );
  });

  it('should validate complexity score range', async () => {
    const request = {
      storyId: 'invalid-complexity',
      title: 'Invalid Story',
      description: 'Story with invalid complexity',
      complexity: 15,
    };

    await expect(coordinator.startStory(request)).rejects.toThrow(
      'Complexity must be 1-10, got 15',
    );
  });

  it('should handle resource constraint validation', async () => {
    const request = {
      storyId: 'high-complexity-story',
      title: 'High Complexity Story',
      description: 'Story requiring many resources',
      complexity: 10,
    };

    // This test assumes resource limits are enforced
    // Implementation will need to track and validate available resources
    const response = await coordinator.startStory(request);
    expect(response.storyId).toBe('high-complexity-story');
  });
});
