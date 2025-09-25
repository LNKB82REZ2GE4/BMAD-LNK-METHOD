import WorkAssignmentService from '../../bmad-core/services/work-assignment.js';

describe('POST /work-item/{itemId}/assign Contract Test', () => {
  let assignmentService;

  beforeEach(() => {
    assignmentService = new WorkAssignmentService();
  });

  it('should assign work item to available subagent', async () => {
    const request = {
      workItemId: 'WI-001',
      subagentId: 'sa_test_001',
      context: 'Implement user authentication service with JWT tokens',
      deliverables: ['auth-service.js', 'auth-middleware.js', 'unit tests'],
      dependenciesMet: true,
    };

    const response = await assignmentService.assign(request);

    expect(response).toMatchObject({
      workItemId: 'WI-001',
      assignedTo: 'sa_test_001',
      status: 'assigned',
      estimatedCompletion: expect.any(String),
    });

    // Validate timestamp format
    expect(new Date(response.estimatedCompletion)).toBeInstanceOf(Date);
  });

  it('should reject assignment when work item not found', async () => {
    const request = {
      workItemId: 'WI-NONEXISTENT',
      subagentId: 'sa_test_001',
      context: 'Test context',
      deliverables: ['test file'],
      dependenciesMet: true,
    };

    await expect(assignmentService.assign(request)).rejects.toThrow(
      'Work item WI-NONEXISTENT not found',
    );
  });

  it('should reject assignment to unavailable subagent', async () => {
    const request = {
      workItemId: 'WI-002',
      subagentId: 'sa_busy_001',
      context: 'Test context',
      deliverables: ['test file'],
      dependenciesMet: true,
    };

    await expect(assignmentService.assign(request)).rejects.toThrow(
      'Subagent sa_busy_001 not available for assignment',
    );
  });

  it('should enforce dependency requirements', async () => {
    const request = {
      workItemId: 'WI-003',
      subagentId: 'sa_test_002',
      context: 'Test context',
      deliverables: ['dependent file'],
      dependenciesMet: false,
    };

    await expect(assignmentService.assign(request)).rejects.toThrow(
      /Cannot assign: dependencies .* not completed/,
    );
  });

  it('should validate context size limits', async () => {
    const request = {
      workItemId: 'WI-004',
      subagentId: 'sa_test_003',
      context: 'A'.repeat(100_000), // Very large context
      deliverables: ['test file'],
      dependenciesMet: true,
    };

    await expect(assignmentService.assign(request)).rejects.toThrow(
      'Context exceeds efficiency limits for subagent',
    );
  });

  it('should handle concurrent assignment attempts', async () => {
    const request = {
      workItemId: 'WI-005',
      subagentId: 'sa_test_004',
      context: 'Concurrent test context',
      deliverables: ['concurrent file'],
      dependenciesMet: true,
    };

    // Attempt to assign same work item to two subagents simultaneously
    const promise1 = assignmentService.assign(request);
    const promise2 = assignmentService.assign({
      ...request,
      subagentId: 'sa_test_005',
    });

    const results = await Promise.allSettled([promise1, promise2]);

    // One should succeed, one should fail
    const successful = results.filter((result) => result.status === 'fulfilled');
    const failed = results.filter((result) => result.status === 'rejected');

    expect(successful).toHaveLength(1);
    expect(failed).toHaveLength(1);
  });
});
