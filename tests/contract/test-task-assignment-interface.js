import SubagentInterface from '../../bmad-core/subagents/claude-integration.js';

describe('Subagent Task Assignment Interface Test', () => {
  it('should parse valid task assignment markdown', () => {
    const taskMarkdown = `# Task Assignment
**Task ID**: TASK-001
**Task Type**: code
**Priority**: 8
**Story Context**: Implement user authentication system

## Objective
Create a secure JWT-based authentication service that handles user login and token validation.

## Deliverables
- auth-service.js with login/logout methods
- JWT token validation middleware
- Unit tests with 90%+ coverage
- API documentation

## Dependencies
- Database schema migration completed (TASK-PREREQ-001)
- Security configuration updated (TASK-PREREQ-002)

## Constraints
- **Time Limit**: 4 hours
- **Context Efficiency**: Keep responses focused and minimal
- **File Scope**: src/auth/, tests/auth/, docs/auth/
- **Testing Required**: true

## Resources Available
- **File Access**: src/, tests/, docs/
- **Tool Access**: all Claude Code tools
- **External Resources**: JWT library documentation

## Success Criteria
- All unit tests pass with 90%+ coverage
- Authentication flow works end-to-end
- Code follows existing style conventions
- Documentation is complete and clear`;

    const subagentInterface = new SubagentInterface();
    const parsedTask = subagentInterface.parseTaskAssignment(taskMarkdown);

    expect(parsedTask).toMatchObject({
      taskId: 'TASK-001',
      taskType: 'code',
      priority: 8,
      storyContext: 'Implement user authentication system',
      objective: expect.stringContaining('JWT-based authentication service'),
      deliverables: expect.arrayContaining([
        'auth-service.js with login/logout methods',
        'JWT token validation middleware',
        'Unit tests with 90%+ coverage',
        'API documentation',
      ]),
      dependencies: expect.arrayContaining([
        'Database schema migration completed (TASK-PREREQ-001)',
        'Security configuration updated (TASK-PREREQ-002)',
      ]),
      constraints: expect.objectContaining({
        timeLimit: '4 hours',
        contextEfficiency: 'Keep responses focused and minimal',
        fileScope: 'src/auth/, tests/auth/, docs/auth/',
        testingRequired: true,
      }),
      resources: expect.objectContaining({
        fileAccess: expect.arrayContaining(['src/', 'tests/', 'docs/']),
        toolAccess: expect.arrayContaining(['all Claude Code tools']),
        externalResources: expect.arrayContaining(['JWT library documentation']),
      }),
      successCriteria: expect.arrayContaining([
        'All unit tests pass with 90%+ coverage',
        'Authentication flow works end-to-end',
        'Code follows existing style conventions',
        'Documentation is complete and clear',
      ]),
    });
  });

  it('should validate required fields in task assignment', () => {
    const incompleteTaskMarkdown = `# Task Assignment
**Task ID**: TASK-INCOMPLETE
**Priority**: 5

## Objective
Do something undefined`;

    const subagentInterface = new SubagentInterface();

    expect(() => {
      subagentInterface.parseTaskAssignment(incompleteTaskMarkdown);
    }).toThrow(/Missing required field: Task Type/);
  });

  it('should generate completion report in correct format', () => {
    const taskData = {
      taskId: 'TASK-002',
      subagentType: 'general-purpose',
      status: 'completed',
      duration: 3.5,
      summary: 'Successfully implemented user authentication with JWT tokens',
      deliverables: [
        { name: 'auth-service.js', path: 'src/auth/auth-service.js', status: 'completed' },
        { name: 'auth middleware', path: 'src/middleware/auth.js', status: 'completed' },
        { name: 'unit tests', path: 'tests/auth/', status: 'completed' },
      ],
      filesModified: [
        { path: 'src/auth/auth-service.js', changeType: 'created', linesChanged: 120 },
        { path: 'src/middleware/auth.js', changeType: 'created', linesChanged: 45 },
        { path: 'tests/auth/auth-service.test.js', changeType: 'created', linesChanged: 80 },
      ],
      testsStatus: {
        testsCreated: 15,
        testsExecuted: 15,
        testsPassing: 15,
        testsFailing: 0,
        testCoverage: 95,
      },
    };

    const subagentInterface = new SubagentInterface();
    const report = subagentInterface.generateCompletionReport(taskData);

    expect(report).toContain('# Task Completion Report');
    expect(report).toContain('**Task ID**: TASK-002');
    expect(report).toContain('**Status**: completed');
    expect(report).toContain('**Duration**: 3.5');
    expect(report).toContain('**Subagent Type**: general-purpose');

    expect(report).toContain('## Summary');
    expect(report).toContain('Successfully implemented user authentication with JWT tokens');

    expect(report).toContain('## Deliverables Created');
    expect(report).toContain('- **auth-service.js**: src/auth/auth-service.js');
    expect(report).toContain('  - Status: completed');

    expect(report).toContain('## Files Modified');
    expect(report).toContain('- **src/auth/auth-service.js**: created');
    expect(report).toContain('  - Lines Changed: 120');

    expect(report).toContain('## Tests');
    expect(report).toContain('- **Tests Created**: 15');
    expect(report).toContain('- **Tests Executed**: 15');
    expect(report).toContain('- **Tests Passing**: 15');
    expect(report).toContain('- **Tests Failing**: 0');
    expect(report).toContain('- **Test Coverage**: 95%');
  });

  it('should handle task assignment with minimal context', () => {
    const minimalTaskMarkdown = `# Task Assignment
**Task ID**: TASK-MINIMAL
**Task Type**: test
**Priority**: 3
**Story Context**: Basic testing task

## Objective
Write simple unit tests

## Deliverables
- Basic test file

## Dependencies
None

## Constraints
- **Time Limit**: 1 hour
- **Testing Required**: true

## Resources Available
- **File Access**: tests/
- **Tool Access**: jest

## Success Criteria
- Tests pass`;

    const subagentInterface = new SubagentInterface();
    const parsedTask = subagentInterface.parseTaskAssignment(minimalTaskMarkdown);

    expect(parsedTask.taskId).toBe('TASK-MINIMAL');
    expect(parsedTask.taskType).toBe('test');
    expect(parsedTask.constraints.timeLimit).toBe('1 hour');
    expect(parsedTask.dependencies).toEqual(['None']);
  });
});
