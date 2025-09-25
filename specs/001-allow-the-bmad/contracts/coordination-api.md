# Coordination API Contract

## Overview

Defines the interface for BMAD subagent coordination system. All communication follows natural language structured markdown format.

## Endpoints

### POST /story/start

**Description**: Initialize a new story for subagent coordination
**Request Format**:

```markdown
# Story Initialization Request

**Story ID**: {unique-story-id}
**Title**: {story-title}
**Description**: {detailed-story-requirements}
**Complexity**: {1-10-scale}
**Resource Constraints**: {optional-constraints}
```

**Response Format**:

```markdown
# Story Started

**Story ID**: {story-id}
**Status**: planning
**Coordination Context**: {context-id}
**Estimated Work Items**: {count}
```

**Error Conditions**:

- Story ID already exists: Return `Story {id} already in progress`
- Invalid complexity score: Return `Complexity must be 1-10, got {value}`
- Resource constraints exceeded: Return `Insufficient resources for story complexity {score}`

### POST /story/{storyId}/decompose

**Description**: Decompose story into parallelizable work items
**Request Format**:

```markdown
# Work Decomposition Request

**Story ID**: {story-id}
**Analysis Depth**: {shallow|deep}
```

**Response Format**:

```markdown
# Work Decomposition Complete

**Story ID**: {story-id}
**Work Items Created**: {count}
**Parallelization Opportunities**: {count}
**Critical Path Duration**: {estimated-hours}

## Work Items

{for each work item}

- **Item {id}**: {type} - {scope} (Priority: {priority})
  - Dependencies: {list-of-dependencies}
  - Estimated Duration: {hours}
```

**Error Conditions**:

- Story not found: Return `Story {id} not found`
- Story already decomposed: Return `Story {id} already decomposed`
- Decomposition failed: Return `Unable to decompose story: {reason}`

### POST /subagent/spawn

**Description**: Spawn new Claude Code subagent for work assignment
**Request Format**:

```markdown
# Subagent Spawn Request

**Subagent Type**: {general-purpose|statusline-setup|output-style-setup}
**Story ID**: {story-id}
**Capabilities Required**: {list-of-capabilities}
**Work Item ID**: {optional-initial-work-item}
```

**Response Format**:

```markdown
# Subagent Spawned

**Subagent ID**: {unique-id}
**Type**: {subagent-type}
**Status**: available
**Capabilities**: {confirmed-capabilities}
**Resource Allocation**: {assigned-resources}
```

**Error Conditions**:

- Invalid subagent type: Return `Unknown subagent type: {type}`
- Resource limits exceeded: Return `Cannot spawn subagent: resource limit reached`
- Story not found: Return `Cannot assign to story {id}: not found`

### POST /work-item/{itemId}/assign

**Description**: Assign work item to available subagent
**Request Format**:

```markdown
# Work Item Assignment

**Work Item ID**: {item-id}
**Subagent ID**: {subagent-id}
**Context**: {minimal-task-context}
**Deliverables**: {expected-outputs}
**Dependencies Met**: {true|false}
```

**Response Format**:

```markdown
# Assignment Confirmed

**Work Item ID**: {item-id}
**Assigned To**: {subagent-id}
**Status**: assigned
**Estimated Completion**: {timestamp}
```

**Error Conditions**:

- Work item not found: Return `Work item {id} not found`
- Subagent not available: Return `Subagent {id} not available for assignment`
- Dependencies not met: Return `Cannot assign: dependencies {list} not completed`
- Context too large: Return `Context exceeds efficiency limits for subagent`

### GET /story/{storyId}/status

**Description**: Get real-time status of story and all subagents
**Response Format**:

```markdown
# Story Status Report

**Story ID**: {story-id}
**Overall Status**: {planning|in_progress|completed|failed}
**Progress**: {completed-items}/{total-items} ({percentage}%)
**Active Subagents**: {count}
**Resource Usage**: {current}/{allocated}

## Active Work Items

{for each active work item}

- **{item-id}**: {status} (Subagent: {subagent-id})
  - Started: {timestamp}
  - Estimated Completion: {timestamp}
  - Progress: {description}

## Completed Work Items

{for each completed work item}

- **{item-id}**: completed (Duration: {actual-hours})
  - Deliverables: {output-summary}
```

### POST /conflict/resolve

**Description**: Handle file modification conflicts between subagents
**Request Format**:

```markdown
# Conflict Resolution Request

**File Path**: {file-path}
**Requesting Subagent**: {subagent-id}
**Modification Type**: {create|update|delete}
**Current Lock Holder**: {subagent-id|none}
**Smart Merge Possible**: {true|false}
```

**Response Format**:

```markdown
# Conflict Resolution

**Resolution**: {granted|queued|merge_required|manual_required}
**File Lock**: {granted-to-subagent-id}
**Queue Position**: {number|N/A}
**Manual Intervention Required**: {true|false}
```

### POST /subagent/{subagentId}/complete

**Description**: Mark work item as completed by subagent
**Request Format**:

```markdown
# Work Completion Report

**Subagent ID**: {subagent-id}
**Work Item ID**: {work-item-id}
**Status**: {completed|failed}
**Duration**: {actual-hours}
**Deliverables**:
{structured-output-summary}

## Files Modified

- {file-path}: {modification-type}

## Tests Status

- Tests Created: {count}
- Tests Passing: {count}
- Tests Failing: {count}
```

**Response Format**:

```markdown
# Completion Acknowledged

**Work Item ID**: {work-item-id}
**Status Updated**: completed
**Subagent Status**: available
**Dependencies Unlocked**: {count}
**Next Available Work**: {work-item-id|none}
```

## Contract Tests

### Test Suite: Story Lifecycle

- **Test 1**: Story initialization with valid parameters
- **Test 2**: Story decomposition into work items
- **Test 3**: Work item assignment to subagents
- **Test 4**: Progress tracking throughout execution
- **Test 5**: Story completion and cleanup

### Test Suite: Subagent Management

- **Test 1**: Subagent spawn with different types
- **Test 2**: Work item assignment and status updates
- **Test 3**: Subagent failure and recovery
- **Test 4**: Resource limit enforcement
- **Test 5**: Concurrent subagent coordination

### Test Suite: Conflict Resolution

- **Test 1**: File lock acquisition and release
- **Test 2**: Smart merge conflict resolution
- **Test 3**: Manual conflict escalation
- **Test 4**: Queue management for blocked requests
- **Test 5**: Deadlock prevention

### Test Suite: Error Handling

- **Test 1**: Invalid request format handling
- **Test 2**: Resource exhaustion scenarios
- **Test 3**: Dependency violation detection
- **Test 4**: Timeout and recovery handling
- **Test 5**: Context efficiency validation

## Natural Language Compliance

All requests and responses use structured markdown format with no code generation in the coordination layer. Task specifications passed to subagents are self-contained natural language instructions.
