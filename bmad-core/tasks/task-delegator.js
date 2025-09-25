import SubagentInterface from '../subagents/claude-integration.js';

class TaskDelegator {
  constructor() {
    this.subagentInterface = new SubagentInterface();
    this.activeDelegations = new Map(); // taskId -> delegation data
    this.delegationHistory = [];
    this.templateLibrary = new Map();

    this.initializeTemplates();
  }

  initializeTemplates() {
    // Code implementation task template
    this.templateLibrary.set('code', {
      objective:
        'Implement the specified functionality with clean, maintainable code following project conventions',
      deliverables: ['source code files', 'unit tests', 'inline documentation'],
      constraints: {
        timeLimit: '4 hours',
        contextEfficiency: 'Keep implementation focused and minimal',
        testingRequired: true,
      },
      successCriteria: [
        'Code follows existing style conventions',
        'All unit tests pass',
        'No lint errors or warnings',
        'Functionality meets requirements',
      ],
    });

    // Testing task template
    this.templateLibrary.set('test', {
      objective: 'Create comprehensive tests to ensure code quality and reliability',
      deliverables: ['test files', 'test data', 'coverage report'],
      constraints: {
        timeLimit: '2 hours',
        contextEfficiency: 'Focus on critical test scenarios',
        testingRequired: false,
      },
      successCriteria: [
        'Test coverage above 90%',
        'All tests pass',
        'Edge cases covered',
        'Performance tests included where applicable',
      ],
    });

    // Documentation task template
    this.templateLibrary.set('documentation', {
      objective: 'Create clear, comprehensive documentation for users and developers',
      deliverables: ['documentation files', 'API documentation', 'user guides'],
      constraints: {
        timeLimit: '1.5 hours',
        contextEfficiency: 'Keep documentation concise but complete',
        testingRequired: false,
      },
      successCriteria: [
        'Documentation is clear and well-structured',
        'All public APIs are documented',
        'Examples provided where helpful',
        'Documentation follows project standards',
      ],
    });

    // Analysis task template
    this.templateLibrary.set('analysis', {
      objective: 'Analyze requirements, performance, or technical approaches thoroughly',
      deliverables: ['analysis report', 'recommendations', 'technical specifications'],
      constraints: {
        timeLimit: '3 hours',
        contextEfficiency: 'Focus on key analysis points',
        testingRequired: false,
      },
      successCriteria: [
        'Analysis is thorough and well-researched',
        'Clear recommendations provided',
        'Trade-offs clearly explained',
        'Actionable next steps identified',
      ],
    });
  }

  async delegateTask(request) {
    this.validateDelegationRequest(request);

    const {
      taskId,
      taskType,
      subagentId,
      storyContext,
      specificInstructions = '',
      priority = 5,
      dependencies = [],
      fileScope = [],
      customConstraints = {},
    } = request;

    try {
      // Generate task specification
      const taskSpecification = this.generateTaskSpecification({
        taskId,
        taskType,
        storyContext,
        specificInstructions,
        priority,
        dependencies,
        fileScope,
        customConstraints,
      });

      // Create delegation record
      const delegation = {
        taskId,
        subagentId,
        taskType,
        specification: taskSpecification,
        delegatedAt: new Date(),
        status: 'delegated',
        attempts: 1,
        lastUpdate: new Date(),
      };

      this.activeDelegations.set(taskId, delegation);

      // Send task to subagent (in real implementation, this would be an API call)
      await this.sendTaskToSubagent(subagentId, taskSpecification);

      this.recordDelegation(delegation);

      return {
        taskId,
        subagentId,
        status: 'delegated',
        specification: taskSpecification,
        estimatedCompletion: this.calculateEstimatedCompletion(taskType, priority),
      };
    } catch (error) {
      throw new Error(`Task delegation failed: ${error.message}`);
    }
  }

  validateDelegationRequest(request) {
    if (!request.taskId) {
      throw new Error('Task ID is required');
    }

    if (!request.taskType) {
      throw new Error('Task type is required');
    }

    if (!request.subagentId) {
      throw new Error('Subagent ID is required');
    }

    if (!request.storyContext) {
      throw new Error('Story context is required');
    }

    const validTypes = ['code', 'test', 'documentation', 'analysis'];
    if (!validTypes.includes(request.taskType)) {
      throw new Error(`Task type must be one of: ${validTypes.join(', ')}`);
    }
  }

  generateTaskSpecification(taskData) {
    const {
      taskId,
      taskType,
      storyContext,
      specificInstructions,
      priority,
      dependencies,
      fileScope,
      customConstraints,
    } = taskData;

    const template = this.templateLibrary.get(taskType);
    if (!template) {
      throw new Error(`No template found for task type: ${taskType}`);
    }

    // Merge template constraints with custom constraints
    const constraints = {
      ...template.constraints,
      ...customConstraints,
    };

    // Build file scope list
    const fileScopeList =
      Array.isArray(fileScope) && fileScope.length > 0
        ? fileScope
        : this.getDefaultFileScope(taskType);

    // Generate the markdown specification
    let specification = `# Task Assignment
**Task ID**: ${taskId}
**Task Type**: ${taskType}
**Priority**: ${priority}
**Story Context**: ${storyContext}

## Objective
${template.objective}`;

    if (specificInstructions) {
      specification += `

### Specific Instructions
${specificInstructions}`;
    }

    specification += `

## Deliverables
${template.deliverables.map((d) => `- ${d}`).join('\n')}

## Dependencies
${dependencies.length > 0 ? dependencies.map((d) => `- ${d}`).join('\n') : 'None'}

## Constraints
- **Time Limit**: ${constraints.timeLimit}
- **Context Efficiency**: ${constraints.contextEfficiency}
- **File Scope**: ${fileScopeList.join(', ')}
- **Testing Required**: ${constraints.testingRequired}

## Resources Available
- **File Access**: ${fileScopeList.join(', ')}
- **Tool Access**: all Claude Code tools
- **External Resources**: project documentation, existing codebase

## Success Criteria
${template.successCriteria.map((c) => `- ${c}`).join('\n')}`;

    return specification;
  }

  getDefaultFileScope(taskType) {
    const defaultScopes = {
      code: ['src/', 'lib/'],
      test: ['tests/', 'spec/'],
      documentation: ['docs/', 'README.md'],
      analysis: ['src/', 'docs/', 'package.json'],
    };

    return defaultScopes[taskType] || ['./'];
  }

  async sendTaskToSubagent(subagentId, taskSpecification) {
    // In a real implementation, this would make an API call to Claude Code
    // For now, simulate the task sending
    if (process.env.NODE_ENV !== 'test') {
      // Simulated API call
      console.log(`Sending task to subagent ${subagentId}:`, taskSpecification.split('\n')[0]);
    }

    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  calculateEstimatedCompletion(taskType, priority) {
    const baseEstimates = {
      code: 4,
      test: 2,
      documentation: 1.5,
      analysis: 3,
    };

    const baseHours = baseEstimates[taskType] || 2;
    const priorityMultiplier = priority >= 8 ? 0.8 : priority <= 3 ? 1.3 : 1;

    const estimatedHours = baseHours * priorityMultiplier;
    const completionDate = new Date();
    completionDate.setHours(completionDate.getHours() + estimatedHours);

    return completionDate.toISOString();
  }

  async handleTaskCompletion(completionReport) {
    // Parse the completion report
    const parsedReport = this.subagentInterface.parseCompletionReport(completionReport);

    const delegation = this.activeDelegations.get(parsedReport.taskId);
    if (!delegation) {
      throw new Error(`No active delegation found for task ${parsedReport.taskId}`);
    }

    // Update delegation status
    delegation.status = parsedReport.status;
    delegation.completedAt = new Date();
    delegation.completionData = parsedReport;
    delegation.lastUpdate = new Date();

    // Calculate actual duration vs estimated
    const actualDuration = parsedReport.duration;
    const estimatedDuration = this.extractEstimatedDuration(delegation.specification);
    delegation.performanceMetrics = {
      actualDuration,
      estimatedDuration,
      efficiency: estimatedDuration > 0 ? (estimatedDuration / actualDuration) * 100 : 0,
    };

    // Remove from active delegations if completed or failed
    if (parsedReport.status === 'completed' || parsedReport.status === 'failed') {
      this.activeDelegations.delete(parsedReport.taskId);
    }

    this.recordDelegation({
      ...delegation,
      event: 'completed',
    });

    return {
      taskId: parsedReport.taskId,
      status: parsedReport.status,
      subagentId: delegation.subagentId,
      completionData: parsedReport,
      performanceMetrics: delegation.performanceMetrics,
    };
  }

  async handleTaskError(errorReport) {
    // Parse the error report
    const parsedError = this.subagentInterface.parseErrorReport(errorReport);

    const delegation = this.activeDelegations.get(parsedError.taskId);
    if (!delegation) {
      throw new Error(`No active delegation found for task ${parsedError.taskId}`);
    }

    // Update delegation with error information
    delegation.status = 'error';
    delegation.errorData = parsedError;
    delegation.lastUpdate = new Date();

    // Determine if retry is possible
    const retryRecommendation = this.analyzeRetryOptions(parsedError);

    this.recordDelegation({
      ...delegation,
      event: 'error',
      errorData: parsedError,
    });

    return {
      taskId: parsedError.taskId,
      errorType: parsedError.errorType,
      errorCategory: parsedError.errorCategory,
      retryRecommendation,
      escalationRequired: parsedError.errorType === 'non_recoverable',
    };
  }

  analyzeRetryOptions(parsedError) {
    if (parsedError.errorType === 'non_recoverable') {
      return {
        canRetry: false,
        reason: 'Error is non-recoverable',
        recommendedAction: 'Manual intervention required',
      };
    }

    if (parsedError.recoveryOptions && parsedError.recoveryOptions.length > 0) {
      return {
        canRetry: true,
        options: parsedError.recoveryOptions,
        recommendedAction: 'Retry with suggested recovery options',
      };
    }

    return {
      canRetry: true,
      reason: 'Error appears recoverable',
      recommendedAction: 'Retry task with same parameters',
    };
  }

  extractEstimatedDuration(specification) {
    const match = specification.match(/\*\*Time Limit\*\*:\s*([\d.]+)\s*hours?/);
    return match ? Number.parseFloat(match[1]) : 0;
  }

  async retryTask(taskId, modifications = {}) {
    const delegation = this.activeDelegations.get(taskId);
    if (!delegation) {
      throw new Error(`No active delegation found for task ${taskId}`);
    }

    if (delegation.attempts >= 3) {
      throw new Error(`Task ${taskId} has already been retried 3 times`);
    }

    // Apply modifications to the original specification
    let modifiedSpecification = delegation.specification;
    if (modifications.instructions) {
      modifiedSpecification += `\n\n### Retry Instructions\n${modifications.instructions}`;
    }

    if (modifications.constraints) {
      modifiedSpecification = this.updateConstraints(
        modifiedSpecification,
        modifications.constraints,
      );
    }

    // Update delegation
    delegation.attempts++;
    delegation.status = 'retry';
    delegation.specification = modifiedSpecification;
    delegation.lastUpdate = new Date();

    // Send modified task to subagent
    await this.sendTaskToSubagent(delegation.subagentId, modifiedSpecification);

    this.recordDelegation({
      ...delegation,
      event: 'retry',
    });

    return {
      taskId,
      attempt: delegation.attempts,
      status: 'retry',
      estimatedCompletion: this.calculateEstimatedCompletion(delegation.taskType, 8), // Higher priority for retries
    };
  }

  updateConstraints(specification, newConstraints) {
    let updated = specification;

    for (const [key, value] of Object.entries(newConstraints)) {
      const pattern = new RegExp(
        `(- \\*\\*${key.replaceAll(/([A-Z])/g, ' $1').trim()}\\*\\*:).*`,
        'i',
      );
      const replacement = `$1 ${value}`;
      updated = updated.replace(pattern, replacement);
    }

    return updated;
  }

  recordDelegation(delegation) {
    this.delegationHistory.push({
      ...delegation,
      recordedAt: new Date(),
    });

    // Keep only last 1000 delegations to prevent memory bloat
    if (this.delegationHistory.length > 1000) {
      this.delegationHistory.shift();
    }
  }

  getActiveDelegations() {
    return [...this.activeDelegations.values()];
  }

  getDelegationHistory(limit = 50) {
    return this.delegationHistory.slice(-limit);
  }

  getDelegationStatistics() {
    const total = this.delegationHistory.length;
    const completed = this.delegationHistory.filter((d) => d.status === 'completed').length;
    const failed = this.delegationHistory.filter((d) => d.status === 'failed').length;
    const retried = this.delegationHistory.filter((d) => d.attempts > 1).length;

    const successRate = total > 0 ? (completed / total) * 100 : 0;
    const retryRate = total > 0 ? (retried / total) * 100 : 0;

    // Calculate average performance metrics
    const completedWithMetrics = this.delegationHistory.filter(
      (d) => d.status === 'completed' && d.performanceMetrics,
    );

    const averageEfficiency =
      completedWithMetrics.length > 0
        ? completedWithMetrics.reduce((sum, d) => sum + d.performanceMetrics.efficiency, 0) /
          completedWithMetrics.length
        : 0;

    const taskTypeBreakdown = {};
    for (const delegation of this.delegationHistory) {
      taskTypeBreakdown[delegation.taskType] = (taskTypeBreakdown[delegation.taskType] || 0) + 1;
    }

    return {
      total,
      completed,
      failed,
      retried,
      successRate: Math.round(successRate * 100) / 100,
      retryRate: Math.round(retryRate * 100) / 100,
      averageEfficiency: Math.round(averageEfficiency * 100) / 100,
      taskTypeBreakdown,
      activeDelegations: this.activeDelegations.size,
    };
  }

  addCustomTemplate(taskType, template) {
    if (!template.objective || !template.deliverables || !template.successCriteria) {
      throw new Error('Template must include objective, deliverables, and success criteria');
    }

    this.templateLibrary.set(taskType, {
      objective: template.objective,
      deliverables: Array.isArray(template.deliverables)
        ? template.deliverables
        : [template.deliverables],
      constraints: template.constraints || {
        timeLimit: '2 hours',
        contextEfficiency: 'Keep focused and efficient',
        testingRequired: false,
      },
      successCriteria: Array.isArray(template.successCriteria)
        ? template.successCriteria
        : [template.successCriteria],
    });
  }

  cleanup() {
    this.activeDelegations.clear();
    this.delegationHistory = [];
  }
}

export default TaskDelegator;
