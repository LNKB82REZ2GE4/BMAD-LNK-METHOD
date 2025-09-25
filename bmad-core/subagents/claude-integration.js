class SubagentInterface {
  constructor() {
    this.taskTemplates = new Map();
    this.reportTemplates = new Map();
    this.errorTemplates = new Map();

    this.initializeTemplates();
  }

  initializeTemplates() {
    // Task assignment template structure
    this.taskTemplates.set('standard', {
      requiredFields: ['taskId', 'taskType', 'priority', 'storyContext'],
      optionalFields: [
        'objective',
        'deliverables',
        'dependencies',
        'constraints',
        'resources',
        'successCriteria',
      ],
    });

    // Completion report template structure
    this.reportTemplates.set('completion', {
      requiredFields: ['taskId', 'status', 'duration', 'subagentType'],
      optionalFields: [
        'summary',
        'deliverables',
        'filesModified',
        'testsStatus',
        'issues',
        'nextSteps',
      ],
    });

    // Error report template structure
    this.errorTemplates.set('recoverable', {
      requiredFields: ['taskId', 'errorType', 'errorCategory', 'description'],
      optionalFields: ['recoveryOptions', 'partialWork', 'filesModified', 'rollbackRequired'],
    });

    this.errorTemplates.set('non_recoverable', {
      requiredFields: ['taskId', 'errorType', 'failureCategory', 'description'],
      optionalFields: ['impact', 'escalation'],
    });
  }

  parseTaskAssignment(markdownContent) {
    const lines = markdownContent
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const parsedTask = {};

    // Parse header fields
    for (const line of lines) {
      if (line.startsWith('**') && line.endsWith('**') && line.includes(':')) {
        const [key, ...valueParts] = line.replaceAll('**', '').split(':');
        const value = valueParts.join(':').trim();

        switch (key.trim()) {
          case 'Task ID': {
            parsedTask.taskId = value;
            break;
          }
          case 'Task Type': {
            parsedTask.taskType = value;
            break;
          }
          case 'Priority': {
            parsedTask.priority = Number.parseInt(value, 10);
            break;
          }
          case 'Story Context': {
            parsedTask.storyContext = value;
            break;
          }
        }
      }
    }

    // Parse sections
    let currentSection = '';
    let sectionContent = [];

    for (const line of lines) {
      if (line.startsWith('##')) {
        // Process previous section
        if (currentSection && sectionContent.length > 0) {
          this.parseSection(parsedTask, currentSection, sectionContent);
        }

        // Start new section
        currentSection = line.replace('## ', '').toLowerCase();
        sectionContent = [];
      } else if (currentSection) {
        sectionContent.push(line);
      }
    }

    // Process final section
    if (currentSection && sectionContent.length > 0) {
      this.parseSection(parsedTask, currentSection, sectionContent);
    }

    // Validate required fields
    this.validateTaskAssignment(parsedTask);

    return parsedTask;
  }

  parseSection(parsedTask, sectionName, content) {
    switch (sectionName) {
      case 'objective': {
        parsedTask.objective = content.join(' ');
        break;
      }

      case 'deliverables': {
        parsedTask.deliverables = content
          .filter((line) => line.startsWith('-'))
          .map((line) => line.slice(1).trim());
        break;
      }

      case 'dependencies': {
        parsedTask.dependencies = content
          .filter((line) => line.startsWith('-'))
          .map((line) => line.slice(1).trim());
        break;
      }

      case 'constraints': {
        parsedTask.constraints = {};
        for (const line of content) {
          if (line.includes('**') && line.includes(':')) {
            const [key, value] = line.split(':');
            const cleanKey = key.replaceAll('**', '').trim().toLowerCase().replaceAll(/\s+/g, '');
            const cleanValue = value.replaceAll('**', '').trim();

            switch (cleanKey) {
              case 'timelimit': {
                parsedTask.constraints.timeLimit = cleanValue;

                break;
              }
              case 'contextefficiency': {
                parsedTask.constraints.contextEfficiency = cleanValue;

                break;
              }
              case 'filescope': {
                parsedTask.constraints.fileScope = cleanValue;

                break;
              }
              case 'testingrequired': {
                parsedTask.constraints.testingRequired = cleanValue.toLowerCase() === 'true';

                break;
              }
              // No default
            }
          }
        }
        break;
      }

      case 'resources available': {
        parsedTask.resources = {};
        for (const line of content) {
          if (line.includes('**') && line.includes(':')) {
            const [key, value] = line.split(':');
            const cleanKey = key.replaceAll('**', '').trim().toLowerCase().replaceAll(/\s+/g, '');
            const cleanValue = value.replaceAll('**', '').trim();

            switch (cleanKey) {
              case 'fileaccess': {
                parsedTask.resources.fileAccess = cleanValue.split(',').map((f) => f.trim());

                break;
              }
              case 'toolaccess': {
                parsedTask.resources.toolAccess = cleanValue.split(',').map((t) => t.trim());

                break;
              }
              case 'externalresources': {
                parsedTask.resources.externalResources = cleanValue.split(',').map((r) => r.trim());

                break;
              }
              // No default
            }
          }
        }
        break;
      }

      case 'success criteria': {
        parsedTask.successCriteria = content
          .filter((line) => line.startsWith('-'))
          .map((line) => line.slice(1).trim());
        break;
      }
    }
  }

  validateTaskAssignment(parsedTask) {
    const template = this.taskTemplates.get('standard');

    for (const field of template.requiredFields) {
      if (!parsedTask[field]) {
        throw new Error(
          `Missing required field: ${field.charAt(0).toUpperCase() + field.slice(1).replaceAll(/([A-Z])/g, ' $1')}`,
        );
      }
    }
  }

  generateCompletionReport(taskData) {
    const {
      taskId,
      subagentType,
      status,
      duration,
      summary,
      deliverables = [],
      filesModified = [],
      testsStatus = {},
      issues = [],
      nextSteps,
    } = taskData;

    let report = `# Task Completion Report
**Task ID**: ${taskId}
**Status**: ${status}
**Duration**: ${duration}
**Subagent Type**: ${subagentType}

## Summary
${summary}

`;

    // Deliverables section
    if (deliverables.length > 0) {
      report += '## Deliverables Created\n';
      for (const deliverable of deliverables) {
        report += `- **${deliverable.name}**: ${deliverable.path}
  - Status: ${deliverable.status}`;
        if (deliverable.details) {
          report += `
  - Details: ${deliverable.details}`;
        }
        report += '\n';
      }
      report += '\n';
    }

    // Files modified section
    if (filesModified.length > 0) {
      report += '## Files Modified\n';
      for (const file of filesModified) {
        report += `- **${file.path}**: ${file.changeType}`;
        if (file.linesChanged) {
          report += `
  - Lines Changed: ${file.linesChanged}`;
        }
        if (file.changeCategory) {
          report += `
  - Change Type: ${file.changeCategory}`;
        }
        report += '\n';
      }
      report += '\n';
    }

    // Tests section
    if (Object.keys(testsStatus).length > 0) {
      report += '## Tests\n';
      if (testsStatus.testsCreated !== undefined) {
        report += `- **Tests Created**: ${testsStatus.testsCreated}\n`;
      }
      if (testsStatus.testsExecuted !== undefined) {
        report += `- **Tests Executed**: ${testsStatus.testsExecuted}\n`;
      }
      if (testsStatus.testsPassing !== undefined) {
        report += `- **Tests Passing**: ${testsStatus.testsPassing}\n`;
      }
      if (testsStatus.testsFailing !== undefined) {
        report += `- **Tests Failing**: ${testsStatus.testsFailing}\n`;
      }
      if (testsStatus.testCoverage !== undefined) {
        report += `- **Test Coverage**: ${testsStatus.testCoverage}%\n`;
      }
      report += '\n';
    }

    // Issues section
    if (issues.length > 0) {
      report += '## Issues Encountered\n';
      for (const issue of issues) {
        report += `- **Issue**: ${issue.issue}
- **Resolution**: ${issue.resolution}
- **Impact**: ${issue.impact}

`;
      }
    }

    // Next steps section
    if (nextSteps) {
      report += `## Next Steps
${nextSteps}`;
    }

    return report;
  }

  parseCompletionReport(reportContent) {
    const lines = reportContent
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const parsedReport = {
      deliverables: [],
      filesModified: [],
      issues: [],
    };

    // Parse header fields
    for (const line of lines) {
      if (line.startsWith('**') && line.endsWith('**') && line.includes(':')) {
        const [key, ...valueParts] = line.replaceAll('**', '').split(':');
        const value = valueParts.join(':').trim();

        switch (key.trim()) {
          case 'Task ID': {
            parsedReport.taskId = value;
            break;
          }
          case 'Status': {
            parsedReport.status = value;
            break;
          }
          case 'Duration': {
            parsedReport.duration = Number.parseFloat(value);
            break;
          }
          case 'Subagent Type': {
            parsedReport.subagentType = value;
            break;
          }
        }
      }
    }

    // Parse sections
    let currentSection = '';
    let sectionContent = [];

    for (const line of lines) {
      if (line.startsWith('##')) {
        // Process previous section
        if (currentSection && sectionContent.length > 0) {
          this.parseReportSection(parsedReport, currentSection, sectionContent);
        }

        // Start new section
        currentSection = line.replace('## ', '').toLowerCase();
        sectionContent = [];
      } else if (currentSection) {
        sectionContent.push(line);
      }
    }

    // Process final section
    if (currentSection && sectionContent.length > 0) {
      this.parseReportSection(parsedReport, currentSection, sectionContent);
    }

    // Validate required fields
    this.validateCompletionReport(parsedReport);

    return parsedReport;
  }

  parseReportSection(parsedReport, sectionName, content) {
    switch (sectionName) {
      case 'summary': {
        parsedReport.summary = content.join(' ');
        break;
      }

      case 'deliverables created': {
        let currentDeliverable = null;
        for (const line of content) {
          if (line.startsWith('- **') && line.includes('**:')) {
            if (currentDeliverable) {
              parsedReport.deliverables.push(currentDeliverable);
            }
            const [name, path] = line.replace('- **', '').split('**:');
            currentDeliverable = {
              name: name.trim(),
              path: path.trim(),
            };
          } else if (currentDeliverable && line.includes('- Status:')) {
            currentDeliverable.status = line.replace('- Status:', '').trim();
          } else if (currentDeliverable && line.includes('- Details:')) {
            currentDeliverable.details = line.replace('- Details:', '').trim();
          }
        }
        if (currentDeliverable) {
          parsedReport.deliverables.push(currentDeliverable);
        }
        break;
      }

      case 'files modified': {
        let currentFile = null;
        for (const line of content) {
          if (line.startsWith('- **') && line.includes('**:')) {
            if (currentFile) {
              parsedReport.filesModified.push(currentFile);
            }
            const [path, changeType] = line.replace('- **', '').split('**:');
            currentFile = {
              path: path.trim(),
              changeType: changeType.trim(),
            };
          } else if (currentFile && line.includes('- Lines Changed:')) {
            currentFile.linesChanged = Number.parseInt(
              line.replace('- Lines Changed:', '').trim(),
              10,
            );
          } else if (currentFile && line.includes('- Change Type:')) {
            currentFile.changeCategory = line.replace('- Change Type:', '').trim();
          }
        }
        if (currentFile) {
          parsedReport.filesModified.push(currentFile);
        }
        break;
      }

      case 'tests': {
        parsedReport.testsStatus = {};
        for (const line of content) {
          if (line.includes('- **Tests Created**:')) {
            parsedReport.testsStatus.testsCreated = Number.parseInt(line.split(':')[1].trim(), 10);
          } else if (line.includes('- **Tests Executed**:')) {
            parsedReport.testsStatus.testsExecuted = Number.parseInt(line.split(':')[1].trim(), 10);
          } else if (line.includes('- **Tests Passing**:')) {
            parsedReport.testsStatus.testsPassing = Number.parseInt(line.split(':')[1].trim(), 10);
          } else if (line.includes('- **Tests Failing**:')) {
            parsedReport.testsStatus.testsFailing = Number.parseInt(line.split(':')[1].trim(), 10);
          } else if (line.includes('- **Test Coverage**:')) {
            parsedReport.testsStatus.testCoverage = Number.parseInt(
              line.split(':')[1].replace('%', '').trim(),
              10,
            );
          }
        }
        break;
      }

      case 'issues encountered': {
        let currentIssue = null;
        for (const line of content) {
          if (line.includes('- **Issue**:')) {
            if (currentIssue) {
              parsedReport.issues.push(currentIssue);
            }
            currentIssue = {
              issue: line.replace('- **Issue**:', '').trim(),
            };
          } else if (currentIssue && line.includes('- **Resolution**:')) {
            currentIssue.resolution = line.replace('- **Resolution**:', '').trim();
          } else if (currentIssue && line.includes('- **Impact**:')) {
            currentIssue.impact = line.replace('- **Impact**:', '').trim();
          }
        }
        if (currentIssue) {
          parsedReport.issues.push(currentIssue);
        }
        break;
      }

      case 'next steps': {
        parsedReport.nextSteps = content.join(' ');
        break;
      }
    }
  }

  validateCompletionReport(parsedReport) {
    const template = this.reportTemplates.get('completion');

    for (const field of template.requiredFields) {
      if (parsedReport[field] === undefined || parsedReport[field] === null) {
        throw new Error(
          `Missing required field: ${field.charAt(0).toUpperCase() + field.slice(1).replaceAll(/([A-Z])/g, ' $1')}`,
        );
      }
    }
  }

  generateErrorReport(errorData) {
    const { errorType } = errorData;

    if (errorType === 'recoverable') {
      return this.generateRecoverableErrorReport(errorData);
    } else if (errorType === 'non_recoverable') {
      return this.generateNonRecoverableErrorReport(errorData);
    }

    throw new Error(`Unknown error type: ${errorType}`);
  }

  generateRecoverableErrorReport(errorData) {
    const {
      taskId,
      errorType,
      errorCategory,
      description,
      recoveryOptions = [],
      partialWork,
      filesModified = [],
      rollbackRequired = false,
    } = errorData;

    if (!errorCategory) {
      throw new Error('Missing required field: errorCategory');
    }

    let report = `# Task Error Report
**Task ID**: ${taskId}
**Error Type**: ${errorType}
**Error Category**: ${errorCategory}

## Error Description
${description}

## Recovery Options
`;

    for (const [i, option] of recoveryOptions.entries()) {
      report += `${i + 1}. **${option.type.charAt(0).toUpperCase() + option.type.slice(1).replace('_', ' ')}**: `;

      switch (option.type) {
        case 'retry': {
          report += option.conditions || 'Retry the task';

          break;
        }
        case 'modify_scope': {
          report += option.options || 'Modify task scope';

          break;
        }
        case 'request_resources': {
          report += option.needed || 'Request additional resources';

          break;
        }
        // No default
      }
      report += '\n';
    }

    report += `
## Current Status
**Partial Work Completed**: ${partialWork || 'None'}
**Files Modified**: ${filesModified.join(', ') || 'None'}
**Rollback Required**: ${rollbackRequired}`;

    return report;
  }

  generateNonRecoverableErrorReport(errorData) {
    const {
      taskId,
      errorType,
      failureCategory,
      description,
      impact = {},
      escalation = {},
    } = errorData;

    if (!failureCategory) {
      throw new Error('Missing required field: failureCategory');
    }

    let report = `# Task Failure Report
**Task ID**: ${taskId}
**Error Type**: ${errorType}
**Failure Category**: ${failureCategory}

## Failure Description
${description}

## Impact Assessment
**Work Completed**: ${impact.workCompleted || 0}%
**Files Affected**: ${(impact.filesAffected || []).join(', ') || 'None'}
**Dependencies Blocked**: ${(impact.dependenciesBlocked || []).join(', ') || 'None'}

## Escalation Required
**Manual Intervention**: ${escalation.manualIntervention || 'Required'}
**Alternative Approach**: ${escalation.alternativeApproach || 'To be determined'}`;

    return report;
  }

  parseErrorReport(errorReportContent) {
    const lines = errorReportContent
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const parsedError = {};

    // Parse header fields
    for (const line of lines) {
      if (line.startsWith('**') && line.endsWith('**') && line.includes(':')) {
        const [key, ...valueParts] = line.replaceAll('**', '').split(':');
        const value = valueParts.join(':').trim();

        switch (key.trim()) {
          case 'Task ID': {
            parsedError.taskId = value;
            break;
          }
          case 'Error Type': {
            parsedError.errorType = value;
            break;
          }
          case 'Error Category': {
            parsedError.errorCategory = value;
            break;
          }
          case 'Failure Category': {
            parsedError.failureCategory = value;
            break;
          }
        }
      }
    }

    // Parse sections
    let currentSection = '';
    let sectionContent = [];

    for (const line of lines) {
      if (line.startsWith('##')) {
        // Process previous section
        if (currentSection && sectionContent.length > 0) {
          this.parseErrorSection(parsedError, currentSection, sectionContent);
        }

        // Start new section
        currentSection = line.replace('## ', '').toLowerCase();
        sectionContent = [];
      } else if (currentSection) {
        sectionContent.push(line);
      }
    }

    // Process final section
    if (currentSection && sectionContent.length > 0) {
      this.parseErrorSection(parsedError, currentSection, sectionContent);
    }

    return parsedError;
  }

  parseErrorSection(parsedError, sectionName, content) {
    switch (sectionName) {
      case 'error description':
      case 'failure description': {
        parsedError.description = content.join(' ');
        break;
      }

      case 'recovery options': {
        parsedError.recoveryOptions = [];
        let currentOption = null;
        for (const line of content) {
          if (/^\d+\./.test(line)) {
            if (currentOption) {
              parsedError.recoveryOptions.push(currentOption);
            }
            const match = line.match(/^\d+\.\s*\*\*(\w+.*?)\*\*:\s*(.*)$/);
            if (match) {
              currentOption = {
                type: match[1].toLowerCase().replaceAll(/\s+/g, '_'),
                conditions: match[2] || '',
                options: match[2] || '',
                needed: match[2] || '',
              };
            }
          }
        }
        if (currentOption) {
          parsedError.recoveryOptions.push(currentOption);
        }
        break;
      }

      case 'current status': {
        for (const line of content) {
          if (line.includes('**Partial Work Completed**:')) {
            parsedError.partialWork = line.split(':')[1].trim();
          } else if (line.includes('**Files Modified**:')) {
            const filesStr = line.split(':')[1].trim();
            parsedError.filesModified =
              filesStr === 'None' ? [] : filesStr.split(',').map((f) => f.trim());
          } else if (line.includes('**Rollback Required**:')) {
            parsedError.rollbackRequired = line.split(':')[1].trim().toLowerCase() === 'true';
          }
        }
        break;
      }
    }
  }
}

export default SubagentInterface;
