import SubagentInterface from '../../bmad-core/subagents/claude-integration.js';

describe('Subagent Completion Report Interface Test', () => {
  it('should validate complete completion report format', () => {
    const completionReport = `# Task Completion Report
**Task ID**: TASK-COMPLETION-001
**Status**: completed
**Duration**: 2.5
**Subagent Type**: general-purpose

## Summary
Successfully implemented user registration system with email verification and password hashing using bcrypt.

## Deliverables Created
- **registration-service.js**: src/auth/registration-service.js
  - Status: completed
  - Details: Core registration logic with validation
- **email-verification.js**: src/utils/email-verification.js
  - Status: completed
  - Details: Email verification utilities
- **registration tests**: tests/auth/registration.test.js
  - Status: completed
  - Details: Comprehensive unit tests

## Files Modified
- **src/auth/registration-service.js**: created
  - Lines Changed: 185
  - Change Type: implementation
- **src/utils/email-verification.js**: created
  - Lines Changed: 67
  - Change Type: implementation
- **tests/auth/registration.test.js**: created
  - Lines Changed: 120
  - Change Type: test

## Tests
- **Tests Created**: 18
- **Tests Executed**: 18
- **Tests Passing**: 18
- **Tests Failing**: 0
- **Test Coverage**: 92%

## Issues Encountered
- **Issue**: Email service configuration initially missing
- **Resolution**: Used environment variables for SMTP configuration
- **Impact**: No impact on deliverables, resolved during development

## Next Steps
Integration with frontend registration form and end-to-end testing`;

    const subagentInterface = new SubagentInterface();
    const parsed = subagentInterface.parseCompletionReport(completionReport);

    expect(parsed).toMatchObject({
      taskId: 'TASK-COMPLETION-001',
      status: 'completed',
      duration: 2.5,
      subagentType: 'general-purpose',
      summary: expect.stringContaining('user registration system'),
      deliverables: expect.arrayContaining([
        expect.objectContaining({
          name: 'registration-service.js',
          path: 'src/auth/registration-service.js',
          status: 'completed',
          details: 'Core registration logic with validation',
        }),
        expect.objectContaining({
          name: 'email-verification.js',
          path: 'src/utils/email-verification.js',
          status: 'completed',
        }),
      ]),
      filesModified: expect.arrayContaining([
        expect.objectContaining({
          path: 'src/auth/registration-service.js',
          changeType: 'created',
          linesChanged: 185,
          changeCategory: 'implementation',
        }),
      ]),
      testsStatus: expect.objectContaining({
        testsCreated: 18,
        testsExecuted: 18,
        testsPassing: 18,
        testsFailing: 0,
        testCoverage: 92,
      }),
      issues: expect.arrayContaining([
        expect.objectContaining({
          issue: 'Email service configuration initially missing',
          resolution: 'Used environment variables for SMTP configuration',
          impact: 'No impact on deliverables, resolved during development',
        }),
      ]),
      nextSteps: expect.stringContaining('Integration with frontend'),
    });
  });

  it('should handle failed completion report', () => {
    const failedReport = `# Task Completion Report
**Task ID**: TASK-FAILED-001
**Status**: failed
**Duration**: 1.5
**Subagent Type**: general-purpose

## Summary
Failed to implement payment processing integration due to missing API credentials.

## Deliverables Created
- **payment-stub.js**: src/payments/payment-stub.js
  - Status: failed
  - Details: Incomplete implementation, missing actual integration

## Files Modified
- **src/payments/payment-stub.js**: created
  - Lines Changed: 25
  - Change Type: implementation

## Tests
- **Tests Created**: 0
- **Tests Executed**: 0
- **Tests Passing**: 0
- **Tests Failing**: 0
- **Test Coverage**: 0%

## Issues Encountered
- **Issue**: Payment gateway API credentials not available
- **Resolution**: Could not resolve, requires external configuration
- **Impact**: Complete failure to implement payment processing

## Next Steps
Obtain API credentials from payment provider and retry implementation`;

    const subagentInterface = new SubagentInterface();
    const parsed = subagentInterface.parseCompletionReport(failedReport);

    expect(parsed.status).toBe('failed');
    expect(parsed.testsStatus.testsCreated).toBe(0);
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0].impact).toContain('Complete failure');
  });

  it('should handle partially completed tasks', () => {
    const partialReport = `# Task Completion Report
**Task ID**: TASK-PARTIAL-001
**Status**: partially_completed
**Duration**: 3.0
**Subagent Type**: general-purpose

## Summary
Implemented core search functionality but advanced filtering features are incomplete.

## Deliverables Created
- **search-service.js**: src/search/search-service.js
  - Status: completed
  - Details: Basic search with text matching
- **advanced-filters.js**: src/search/advanced-filters.js
  - Status: partially_completed
  - Details: Date filtering works, category filtering incomplete

## Files Modified
- **src/search/search-service.js**: created
  - Lines Changed: 95
  - Change Type: implementation
- **src/search/advanced-filters.js**: created
  - Lines Changed: 40
  - Change Type: implementation

## Tests
- **Tests Created**: 12
- **Tests Executed**: 12
- **Tests Passing**: 8
- **Tests Failing**: 4
- **Test Coverage**: 65%

## Issues Encountered
- **Issue**: Category data structure more complex than expected
- **Resolution**: Implemented basic structure, complex cases need review
- **Impact**: Advanced filtering partially functional

## Next Steps
Review category data model and complete advanced filtering implementation`;

    const subagentInterface = new SubagentInterface();
    const parsed = subagentInterface.parseCompletionReport(partialReport);

    expect(parsed.status).toBe('partially_completed');
    expect(parsed.testsStatus.testsFailing).toBe(4);
    expect(parsed.testsStatus.testCoverage).toBe(65);

    const partialDeliverable = parsed.deliverables.find((d) => d.name === 'advanced-filters.js');
    expect(partialDeliverable.status).toBe('partially_completed');
  });

  it('should validate required report fields', () => {
    const incompleteReport = `# Task Completion Report
**Task ID**: TASK-INCOMPLETE-001
**Duration**: 1.0

## Summary
Missing status field`;

    const subagentInterface = new SubagentInterface();

    expect(() => {
      subagentInterface.parseCompletionReport(incompleteReport);
    }).toThrow(/Missing required field: Status/);
  });

  it('should handle reports with no issues', () => {
    const cleanReport = `# Task Completion Report
**Task ID**: TASK-CLEAN-001
**Status**: completed
**Duration**: 1.5
**Subagent Type**: general-purpose

## Summary
Clean implementation with no issues encountered.

## Deliverables Created
- **utility.js**: src/utils/utility.js
  - Status: completed
  - Details: Helper functions for data processing

## Files Modified
- **src/utils/utility.js**: created
  - Lines Changed: 50
  - Change Type: implementation

## Tests
- **Tests Created**: 8
- **Tests Executed**: 8
- **Tests Passing**: 8
- **Tests Failing**: 0
- **Test Coverage**: 100%

## Issues Encountered
None

## Next Steps
Ready for integration testing`;

    const subagentInterface = new SubagentInterface();
    const parsed = subagentInterface.parseCompletionReport(cleanReport);

    expect(parsed.issues).toEqual([]);
    expect(parsed.testsStatus.testCoverage).toBe(100);
    expect(parsed.nextSteps).toBe('Ready for integration testing');
  });

  it('should parse deliverable status variations correctly', () => {
    const report = `# Task Completion Report
**Task ID**: TASK-STATUS-TEST-001
**Status**: completed
**Duration**: 2.0
**Subagent Type**: general-purpose

## Summary
Testing different deliverable statuses.

## Deliverables Created
- **component-a.js**: src/components/a.js
  - Status: completed
  - Details: Fully implemented
- **component-b.js**: src/components/b.js
  - Status: failed
  - Details: Could not complete due to missing dependencies
- **component-c.js**: src/components/c.js
  - Status: partially_completed
  - Details: Basic structure complete, advanced features pending

## Files Modified
- **src/components/a.js**: created
  - Lines Changed: 80
  - Change Type: implementation

## Tests
- **Tests Created**: 5
- **Tests Executed**: 5
- **Tests Passing**: 3
- **Tests Failing**: 2
- **Test Coverage**: 60%`;

    const subagentInterface = new SubagentInterface();
    const parsed = subagentInterface.parseCompletionReport(report);

    expect(parsed.deliverables).toHaveLength(3);

    const completedDeliverable = parsed.deliverables.find((d) => d.name === 'component-a.js');
    const failedDeliverable = parsed.deliverables.find((d) => d.name === 'component-b.js');
    const partialDeliverable = parsed.deliverables.find((d) => d.name === 'component-c.js');

    expect(completedDeliverable.status).toBe('completed');
    expect(failedDeliverable.status).toBe('failed');
    expect(partialDeliverable.status).toBe('partially_completed');
  });
});
