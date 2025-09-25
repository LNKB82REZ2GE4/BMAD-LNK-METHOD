import SubagentInterface from '../../bmad-core/subagents/claude-integration.js';

describe('Subagent Error Handling Interface Test', () => {
  it('should format recoverable error report correctly', () => {
    const errorData = {
      taskId: 'TASK-ERROR-001',
      errorType: 'recoverable',
      errorCategory: 'dependency',
      description: 'Required database module not found during implementation',
      recoveryOptions: [
        {
          type: 'retry',
          conditions: 'After database module is installed and configured',
        },
        {
          type: 'modify_scope',
          options: 'Remove database dependency and use file storage instead',
        },
        {
          type: 'request_resources',
          needed: 'Access to database configuration and installation permissions',
        },
      ],
      partialWork: 'Core business logic implemented without persistence layer',
      filesModified: ['src/services/business-logic.js', 'src/models/user-model.js'],
      rollbackRequired: false,
    };

    const subagentInterface = new SubagentInterface();
    const errorReport = subagentInterface.generateErrorReport(errorData);

    expect(errorReport).toContain('# Task Error Report');
    expect(errorReport).toContain('**Task ID**: TASK-ERROR-001');
    expect(errorReport).toContain('**Error Type**: recoverable');
    expect(errorReport).toContain('**Error Category**: dependency');

    expect(errorReport).toContain('## Error Description');
    expect(errorReport).toContain('Required database module not found');

    expect(errorReport).toContain('## Recovery Options');
    expect(errorReport).toContain('1. **Retry**: After database module is installed');
    expect(errorReport).toContain('2. **Modify Scope**: Remove database dependency');
    expect(errorReport).toContain('3. **Request Resources**: Access to database configuration');

    expect(errorReport).toContain('## Current Status');
    expect(errorReport).toContain('**Partial Work Completed**: Core business logic implemented');
    expect(errorReport).toContain('**Files Modified**: src/services/business-logic.js');
    expect(errorReport).toContain('**Rollback Required**: false');
  });

  it('should format non-recoverable error report correctly', () => {
    const errorData = {
      taskId: 'TASK-FATAL-001',
      errorType: 'non_recoverable',
      failureCategory: 'context_exceeded',
      description: 'Task context requires processing 50MB of data which exceeds context limits',
      impact: {
        workCompleted: 15,
        filesAffected: ['src/data-processor.js'],
        dependenciesBlocked: ['TASK-002', 'TASK-003'],
      },
      escalation: {
        manualIntervention: 'Break down task into smaller chunks with separate contexts',
        alternativeApproach: 'Use streaming processing instead of loading all data at once',
      },
    };

    const subagentInterface = new SubagentInterface();
    const errorReport = subagentInterface.generateErrorReport(errorData);

    expect(errorReport).toContain('# Task Failure Report');
    expect(errorReport).toContain('**Task ID**: TASK-FATAL-001');
    expect(errorReport).toContain('**Error Type**: non_recoverable');
    expect(errorReport).toContain('**Failure Category**: context_exceeded');

    expect(errorReport).toContain('## Failure Description');
    expect(errorReport).toContain('50MB of data which exceeds context limits');

    expect(errorReport).toContain('## Impact Assessment');
    expect(errorReport).toContain('**Work Completed**: 15%');
    expect(errorReport).toContain('**Files Affected**: src/data-processor.js');
    expect(errorReport).toContain('**Dependencies Blocked**: TASK-002, TASK-003');

    expect(errorReport).toContain('## Escalation Required');
    expect(errorReport).toContain('**Manual Intervention**: Break down task into smaller chunks');
    expect(errorReport).toContain('**Alternative Approach**: Use streaming processing');
  });

  it('should parse recoverable error report correctly', () => {
    const errorReportText = `# Task Error Report
**Task ID**: TASK-PARSE-ERROR-001
**Error Type**: recoverable
**Error Category**: resource

## Error Description
Insufficient memory to process large dataset, current allocation is 512MB but requires 2GB.

## Recovery Options
1. **Retry**: After increasing memory allocation to 2GB minimum
2. **Modify Scope**: Process dataset in smaller batches of 100MB each
3. **Request Resources**: Additional memory allocation and processing time

## Current Status
**Partial Work Completed**: Data validation completed, processing pipeline setup
**Files Modified**: src/data-validator.js, src/pipeline-setup.js
**Rollback Required**: false`;

    const subagentInterface = new SubagentInterface();
    const parsed = subagentInterface.parseErrorReport(errorReportText);

    expect(parsed).toMatchObject({
      taskId: 'TASK-PARSE-ERROR-001',
      errorType: 'recoverable',
      errorCategory: 'resource',
      description: expect.stringContaining('Insufficient memory'),
      recoveryOptions: expect.arrayContaining([
        expect.objectContaining({
          type: 'retry',
          conditions: expect.stringContaining('increasing memory allocation'),
        }),
        expect.objectContaining({
          type: 'modify_scope',
          options: expect.stringContaining('smaller batches'),
        }),
        expect.objectContaining({
          type: 'request_resources',
          needed: expect.stringContaining('Additional memory allocation'),
        }),
      ]),
      partialWork: expect.stringContaining('Data validation completed'),
      filesModified: expect.arrayContaining(['src/data-validator.js', 'src/pipeline-setup.js']),
      rollbackRequired: false,
    });
  });

  it('should handle timeout errors specifically', () => {
    const timeoutErrorData = {
      taskId: 'TASK-TIMEOUT-001',
      errorType: 'recoverable',
      errorCategory: 'timeout',
      description: 'Task exceeded 4 hour time limit while waiting for external API responses',
      recoveryOptions: [
        {
          type: 'retry',
          conditions: 'With increased timeout limit or during off-peak hours',
        },
        {
          type: 'modify_scope',
          options: 'Implement async processing with callbacks instead of synchronous calls',
        },
      ],
      partialWork: 'Local processing completed, external integration partially done',
      filesModified: ['src/integration/api-client.js'],
      rollbackRequired: false,
    };

    const subagentInterface = new SubagentInterface();
    const errorReport = subagentInterface.generateErrorReport(timeoutErrorData);

    expect(errorReport).toContain('**Error Category**: timeout');
    expect(errorReport).toContain('exceeded 4 hour time limit');
    expect(errorReport).toContain('async processing with callbacks');
  });

  it('should handle tool unavailable errors', () => {
    const toolErrorData = {
      taskId: 'TASK-TOOL-ERROR-001',
      errorType: 'non_recoverable',
      failureCategory: 'tool_unavailable',
      description:
        'Required specialized tool for image processing not available in current environment',
      impact: {
        workCompleted: 0,
        filesAffected: [],
        dependenciesBlocked: ['TASK-IMAGE-002', 'TASK-IMAGE-003'],
      },
      escalation: {
        manualIntervention:
          'Install image processing tools or assign to environment with required tools',
        alternativeApproach: 'Use web-based image processing API instead of local tools',
      },
    };

    const subagentInterface = new SubagentInterface();
    const errorReport = subagentInterface.generateErrorReport(toolErrorData);

    expect(errorReport).toContain('**Failure Category**: tool_unavailable');
    expect(errorReport).toContain('image processing not available');
    expect(errorReport).toContain('**Work Completed**: 0%');
    expect(errorReport).toContain('web-based image processing API');
  });

  it('should validate error report required fields', () => {
    const invalidErrorData = {
      taskId: 'TASK-INVALID-001',
      errorType: 'recoverable',
      // Missing errorCategory
      description: 'Some error occurred',
    };

    const subagentInterface = new SubagentInterface();

    expect(() => {
      subagentInterface.generateErrorReport(invalidErrorData);
    }).toThrow(/Missing required field: errorCategory/);
  });

  it('should handle context efficiency violation errors', () => {
    const contextErrorData = {
      taskId: 'TASK-CONTEXT-001',
      errorType: 'non_recoverable',
      failureCategory: 'context_exceeded',
      description:
        'Task requires analyzing 500 files simultaneously which exceeds context efficiency limits',
      impact: {
        workCompleted: 5,
        filesAffected: ['src/analyzer.js'],
        dependenciesBlocked: ['TASK-ANALYSIS-002'],
      },
      escalation: {
        manualIntervention: 'Split analysis into multiple smaller tasks with 50 files maximum each',
        alternativeApproach: 'Implement incremental analysis with file-by-file processing',
      },
    };

    const subagentInterface = new SubagentInterface();
    const errorReport = subagentInterface.generateErrorReport(contextErrorData);

    expect(errorReport).toContain('context efficiency limits');
    expect(errorReport).toContain('Split analysis into multiple smaller tasks');
    expect(errorReport).toContain('incremental analysis');
  });
});
