import SubagentSpawner from '../../bmad-core/services/subagent-spawner.js';

describe('POST /subagent/spawn Contract Test', () => {
  let spawner;

  beforeEach(() => {
    spawner = new SubagentSpawner();
  });

  it('should spawn general-purpose subagent successfully', async () => {
    const request = {
      subagentType: 'general-purpose',
      storyId: 'test-story-001',
      capabilitiesRequired: ['code', 'test'],
      workItemId: 'WI-001',
    };

    const response = await spawner.spawn(request);

    expect(response).toMatchObject({
      subagentId: expect.any(String),
      type: 'general-purpose',
      status: 'available',
      capabilities: expect.arrayContaining(['code', 'test']),
      resourceAllocation: expect.objectContaining({
        cpu: expect.any(String),
        memory: expect.any(String),
      }),
    });
  });

  it('should spawn statusline-setup subagent successfully', async () => {
    const request = {
      subagentType: 'statusline-setup',
      storyId: 'test-story-002',
      capabilitiesRequired: ['configuration'],
    };

    const response = await spawner.spawn(request);

    expect(response).toMatchObject({
      subagentId: expect.any(String),
      type: 'statusline-setup',
      status: 'available',
      capabilities: expect.arrayContaining(['configuration']),
    });
  });

  it('should spawn output-style-setup subagent successfully', async () => {
    const request = {
      subagentType: 'output-style-setup',
      storyId: 'test-story-003',
      capabilitiesRequired: ['styling'],
    };

    const response = await spawner.spawn(request);

    expect(response).toMatchObject({
      subagentId: expect.any(String),
      type: 'output-style-setup',
      status: 'available',
      capabilities: expect.arrayContaining(['styling']),
    });
  });

  it('should reject invalid subagent type', async () => {
    const request = {
      subagentType: 'invalid-type',
      storyId: 'test-story-001',
      capabilitiesRequired: ['code'],
    };

    await expect(spawner.spawn(request)).rejects.toThrow('Unknown subagent type: invalid-type');
  });

  it('should enforce resource limits', async () => {
    const request = {
      subagentType: 'general-purpose',
      storyId: 'resource-test-story',
      capabilitiesRequired: ['code', 'test', 'documentation', 'analysis'],
    };

    // Spawn multiple subagents to exceed resource limit
    const promises = [];
    for (let i = 0; i < 20; i++) {
      promises.push(
        spawner.spawn({
          ...request,
          storyId: `resource-test-story-${i}`,
        }),
      );
    }

    // At least one should fail due to resource limits
    await expect(Promise.all(promises)).rejects.toThrow(
      'Cannot spawn subagent: resource limit reached',
    );
  });

  it('should validate story existence', async () => {
    const request = {
      subagentType: 'general-purpose',
      storyId: 'non-existent-story',
      capabilitiesRequired: ['code'],
    };

    await expect(spawner.spawn(request)).rejects.toThrow(
      'Cannot assign to story non-existent-story: not found',
    );
  });
});
