# Subagent Interface Contract

## Overview

Defines the standardized interface for Claude Code subagents within the BMAD coordination system. Ensures consistent communication patterns and task execution protocols.

## Task Assignment Interface

### Input: Task Specification

**Format**: Structured markdown document

```markdown
# Task Assignment

**Task ID**: {unique-task-id}
**Task Type**: {code|test|documentation|analysis}
**Priority**: {1-10-scale}
**Story Context**: {minimal-story-background}

## Objective

{clear-natural-language-objective}

## Deliverables

{specific-expected-outputs}

## Dependencies

{list-of-completed-prerequisites}

## Constraints

- **Time Limit**: {maximum-duration}
- **Context Efficiency**: Keep responses focused and minimal
- **File Scope**: {specific-files-to-modify}
- **Testing Required**: {true|false}

## Resources Available

- **File Access**: {list-of-accessible-files}
- **Tool Access**: {list-of-available-tools}
- **External Resources**: {any-external-dependencies}

## Success Criteria

{measurable-completion-criteria}
```

### Output: Task Completion Report

**Format**: Structured markdown response

```markdown
# Task Completion Report

**Task ID**: {task-id}
**Status**: {completed|failed|partially_completed}
**Duration**: {actual-time-spent}
**Subagent Type**: {general-purpose|statusline-setup|output-style-setup}

## Summary

{concise-completion-summary}

## Deliverables Created

{for each deliverable}

- **{deliverable-name}**: {file-path|description}
  - Status: {completed|failed}
  - Details: {brief-description}

## Files Modified

{for each file}

- **{file-path}**: {created|modified|deleted}
  - Lines Changed: {count}
  - Change Type: {implementation|test|documentation|configuration}

## Tests

- **Tests Created**: {count}
- **Tests Executed**: {count}
- **Tests Passing**: {count}
- **Tests Failing**: {count}
- **Test Coverage**: {percentage}%

## Issues Encountered

{if any issues}

- **Issue**: {description}
- **Resolution**: {how-resolved-or-escalated}
- **Impact**: {impact-on-deliverables}

## Next Steps

{recommended-follow-up-actions-if-any}
```

## Error Handling Interface

### Recoverable Errors

**Format**: Error report with recovery options

```markdown
# Task Error Report

**Task ID**: {task-id}
**Error Type**: recoverable
**Error Category**: {dependency|resource|timeout|context}

## Error Description

{detailed-error-explanation}

## Recovery Options

1. **Retry**: {retry-conditions}
2. **Modify Scope**: {scope-reduction-options}
3. **Request Resources**: {additional-resources-needed}

## Current Status

**Partial Work Completed**: {what-was-accomplished}
**Files Modified**: {list-of-files-changed}
**Rollback Required**: {true|false}
```

### Non-Recoverable Errors

**Format**: Failure report with escalation

```markdown
# Task Failure Report

**Task ID**: {task-id}
**Error Type**: non_recoverable
**Failure Category**: {context_exceeded|invalid_task|tool_unavailable}

## Failure Description

{detailed-failure-explanation}

## Impact Assessment

**Work Completed**: {percentage}%
**Files Affected**: {list-of-files}
**Dependencies Blocked**: {list-of-blocked-tasks}

## Escalation Required

**Manual Intervention**: {description-of-required-intervention}
**Alternative Approach**: {suggested-alternative-if-any}
```

## Communication Protocols

### Status Update Interface

**Frequency**: Every 10 minutes during active work
**Format**: Structured status update

```markdown
# Status Update

**Task ID**: {task-id}
**Timestamp**: {current-timestamp}
**Status**: {starting|analyzing|implementing|testing|documenting|completing}
**Progress**: {percentage}%

## Current Activity

{what-subagent-is-currently-doing}

## Estimated Completion

**Time Remaining**: {minutes-or-hours}
**On Track**: {true|false}
**Blockers**: {any-current-blockers}
```

### Resource Request Interface

**Usage**: When subagent needs additional resources

```markdown
# Resource Request

**Task ID**: {task-id}
**Request Type**: {file_access|tool_access|context_expansion|time_extension}

## Request Details

**Resource Needed**: {specific-resource-description}
**Justification**: {why-resource-is-needed}
**Alternative**: {alternative-approach-if-denied}
**Impact if Denied**: {impact-on-task-completion}
```

## Quality Assurance Interface

### Test Creation Requirements

```markdown
# Test Specification

**Task ID**: {task-id}
**Test Type**: {unit|integration|contract}

## Test Requirements

- **Coverage Target**: {minimum-percentage}%
- **Test Framework**: {framework-to-use}
- **Mock Strategy**: {mocking-approach}
- **Assertions**: {key-assertions-required}

## Test Deliverables

- Test files created and passing
- Test documentation updated
- Coverage report generated
```

### Code Review Interface

**Self-Review Checklist**:

```markdown
# Self-Review Checklist

**Task ID**: {task-id}

## Code Quality

- [ ] Follows existing code conventions
- [ ] No hardcoded values or magic numbers
- [ ] Error handling implemented
- [ ] Performance considerations addressed

## Testing

- [ ] All tests passing
- [ ] Edge cases covered
- [ ] Error conditions tested
- [ ] Integration points validated

## Documentation

- [ ] Code comments where necessary
- [ ] API documentation updated
- [ ] User-facing documentation updated
- [ ] Change log entry added if required

## Constitutional Compliance

- [ ] Natural language instructions followed
- [ ] Context efficiency maintained
- [ ] Modular design principles applied
- [ ] TDD methodology followed
```

## Integration Requirements

### File System Interface

- **Read Access**: Subagents can read any project file
- **Write Access**: Only files specified in task assignment
- **Lock Acquisition**: Must request file locks before modification
- **Backup Creation**: Automatic backup before modification

### Tool Access Interface

- **Available Tools**: All Claude Code tools available
- **Tool Usage Logging**: All tool usage logged for coordination
- **Resource Limits**: Tool usage counts toward resource allocation
- **Error Propagation**: Tool errors reported to coordination layer

### Context Management

- **Context Size Limits**: Maximum context per task assignment
- **Context Validation**: Coordination layer validates context efficiency
- **Context Cleanup**: Subagents clean up temporary context after completion
- **Context Sharing**: No shared context between subagents

## Contract Validation Tests

### Interface Compliance Tests

- **Test 1**: Task assignment parsing and validation
- **Test 2**: Completion report format validation
- **Test 3**: Error report format validation
- **Test 4**: Status update frequency compliance
- **Test 5**: Resource request handling

### Communication Protocol Tests

- **Test 1**: Structured markdown input/output validation
- **Test 2**: Error handling and recovery protocols
- **Test 3**: Status update consistency
- **Test 4**: Resource request/response handling
- **Test 5**: Quality assurance compliance

### Integration Tests

- **Test 1**: File system access patterns
- **Test 2**: Tool usage and logging
- **Test 3**: Context management compliance
- **Test 4**: Lock acquisition and release
- **Test 5**: Concurrent subagent coordination
