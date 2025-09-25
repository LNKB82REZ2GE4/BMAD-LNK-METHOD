# Quickstart: BMAD Subagent Integration

## Overview

This quickstart guide validates the core user stories for BMAD subagent integration by walking through a typical complex development story from start to finish.

## Prerequisites

- BMAD Method framework installed and configured
- Claude Code access with subagent capabilities
- Development environment with testing framework
- Git repository for code changes

## Scenario: Complex E-commerce Feature Development

**Story**: "Implement user preference-based product recommendations with A/B testing capability, including recommendation engine, user tracking, analytics dashboard, and comprehensive testing suite."

This complex story demonstrates the key capabilities:

- Multiple parallel work streams (backend API, frontend UI, analytics, testing)
- Interdependent components requiring coordination
- File modification conflicts requiring resolution
- Resource management across multiple subagents

## Step 1: Initialize Story for Subagent Coordination

```bash
bmad-coordinate story start \
  --id "rec-engine-v2" \
  --title "User Preference-Based Recommendations" \
  --description "Implement recommendation engine with A/B testing" \
  --complexity 8
```

**Expected Output**:

```markdown
# Story Started

**Story ID**: rec-engine-v2
**Status**: planning
**Coordination Context**: ctx_rec_engine_001
**Estimated Work Items**: 12-15
```

**Validation**: ✅ Story initialized with high complexity score (8/10) indicating need for subagent coordination

## Step 2: Decompose Story into Work Items

```bash
bmad-coordinate story decompose \
  --story-id "rec-engine-v2" \
  --analysis-depth deep
```

**Expected Output**:

```markdown
# Work Decomposition Complete

**Story ID**: rec-engine-v2
**Work Items Created**: 14
**Parallelization Opportunities**: 8
**Critical Path Duration**: 16 hours

## Work Items

- **WI-001**: code - Recommendation algorithm implementation (Priority: 9)
  - Dependencies: none
  - Estimated Duration: 4 hours
- **WI-002**: test - Unit tests for recommendation algorithm (Priority: 8)
  - Dependencies: WI-001
  - Estimated Duration: 2 hours
- **WI-003**: code - User preference tracking service (Priority: 7)
  - Dependencies: none
  - Estimated Duration: 3 hours
- **WI-004**: code - A/B testing framework (Priority: 8)
  - Dependencies: WI-001, WI-003
  - Estimated Duration: 4 hours
    [... additional work items ...]
```

**Validation**: ✅ Story decomposed into manageable work items with clear dependencies and parallelization opportunities

## Step 3: Spawn Subagents for Parallel Work

```bash
# Spawn backend development subagent
bmad-coordinate subagent spawn \
  --type general-purpose \
  --story-id "rec-engine-v2" \
  --capabilities "code,test" \
  --initial-work-item "WI-001"

# Spawn frontend development subagent
bmad-coordinate subagent spawn \
  --type general-purpose \
  --story-id "rec-engine-v2" \
  --capabilities "code,test" \
  --initial-work-item "WI-005"

# Spawn testing specialist subagent
bmad-coordinate subagent spawn \
  --type general-purpose \
  --story-id "rec-engine-v2" \
  --capabilities "test,analysis" \
  --initial-work-item "WI-008"
```

**Expected Output** (for each spawn):

```markdown
# Subagent Spawned

**Subagent ID**: sa_backend_001
**Type**: general-purpose
**Status**: available
**Capabilities**: code, test
**Resource Allocation**: 25% CPU, 512MB memory
```

**Validation**: ✅ Multiple subagents spawned successfully with appropriate capability assignments

## Step 4: Monitor Concurrent Execution

```bash
bmad-coordinate story status --story-id "rec-engine-v2" --watch
```

**Expected Output** (updating in real-time):

```markdown
# Story Status Report

**Story ID**: rec-engine-v2
**Overall Status**: in_progress
**Progress**: 3/14 (21%)
**Active Subagents**: 3
**Resource Usage**: 75%/100%

## Active Work Items

- **WI-001**: in_progress (Subagent: sa_backend_001)
  - Started: 2025-09-25 14:30:00
  - Estimated Completion: 2025-09-25 18:30:00
  - Progress: Implementing core recommendation algorithm

- **WI-005**: in_progress (Subagent: sa_frontend_002)
  - Started: 2025-09-25 14:35:00
  - Estimated Completion: 2025-09-25 17:35:00
  - Progress: Building recommendation display components

- **WI-008**: assigned (Subagent: sa_testing_003)
  - Started: 2025-09-25 14:40:00
  - Estimated Completion: 2025-09-25 16:40:00
  - Progress: Setting up test infrastructure

## Completed Work Items

[Initially empty, fills as work completes]
```

**Validation**: ✅ Real-time visibility into concurrent subagent progress

## Step 5: Handle File Conflicts (Automatic)

**Scenario**: Both backend and frontend subagents need to modify `shared/types.ts`

**System Behavior**:

1. Backend subagent requests file modification first → granted
2. Frontend subagent requests same file → queued
3. Backend subagent completes → releases file lock
4. System attempts smart merge → succeeds (non-conflicting changes)
5. Frontend subagent proceeds with modifications

**Observable Output**:

```bash
bmad-coordinate conflict-log --story-id "rec-engine-v2"
```

```markdown
# Conflict Resolution Log

**File**: shared/types.ts
**Timeline**:

- 14:45:00 - Lock granted to sa_backend_001
- 14:52:00 - Lock requested by sa_frontend_002 (queued)
- 15:15:00 - sa_backend_001 releases lock
- 15:15:01 - Smart merge attempted: SUCCESS
- 15:15:02 - Lock granted to sa_frontend_002
  **Resolution**: automatic_merge
```

**Validation**: ✅ Smart conflict resolution working without manual intervention

## Step 6: Validate Dependency Management

**Scenario**: Testing subagent attempts to start WI-002 (unit tests) before WI-001 (implementation) completes

**System Behavior**:

1. Testing subagent requests WI-002 assignment
2. System checks dependencies: WI-001 still in_progress
3. Assignment rejected with dependency explanation
4. Testing subagent reassigned to independent work item WI-008

**Observable Behavior**:

```markdown
# Assignment Rejected

**Work Item**: WI-002
**Reason**: Dependencies not met
**Missing**: WI-001 (status: in_progress)
**Alternative**: WI-008 assigned instead
```

**Validation**: ✅ Dependency enforcement preventing premature task execution

## Step 7: Complete Story and Aggregate Results

**Final Status** (after all work items completed):

```bash
bmad-coordinate story status --story-id "rec-engine-v2"
```

```markdown
# Story Status Report

**Story ID**: rec-engine-v2
**Overall Status**: completed
**Progress**: 14/14 (100%)
**Active Subagents**: 0
**Total Duration**: 14.5 hours (vs 16 hour estimate)
**Resource Usage**: 0%/100%

## Completed Work Items

- **WI-001**: completed (Duration: 3.5 hours) - Recommendation algorithm
- **WI-002**: completed (Duration: 1.8 hours) - Algorithm unit tests
- **WI-003**: completed (Duration: 2.9 hours) - User preference tracking
  [... all 14 items completed ...]

## Final Deliverables

- **Code Files**: 23 files created/modified
- **Test Coverage**: 94%
- **Documentation**: API docs, user guide, deployment guide
- **Performance**: All benchmarks passing
```

**Validation**: ✅ All work items completed successfully with time savings vs. sequential development

## Success Criteria Validation

### Primary Requirements Met

- ✅ **FR-001**: Complex story analyzed and decomposed into parallel tasks
- ✅ **FR-002**: Multiple Claude Code subagents spawned and coordinated
- ✅ **FR-003**: Work coordination prevented conflicts and managed dependencies
- ✅ **FR-004**: Results aggregated into cohesive deliverables
- ✅ **FR-005**: No subagent failures occurred, graceful handling verified in logs
- ✅ **FR-006**: Real-time visibility into all subagent progress
- ✅ **FR-007**: Full development cycle delegated (code, tests, docs, analysis)
- ✅ **FR-008**: Dynamic resource management based on story complexity
- ✅ **FR-009**: Smart merge conflict resolution demonstrated
- ✅ **FR-010**: Hybrid dependency management enforced execution order

### Performance Validation

- ✅ **Time Savings**: 14.5 hours actual vs ~28 hours estimated sequential
- ✅ **Resource Efficiency**: Peak 75% utilization, clean resource release
- ✅ **Quality Maintained**: 94% test coverage, all quality gates passed
- ✅ **Correctness Priority**: Smart merge prioritized correctness over speed

## Troubleshooting Common Issues

### Issue: Subagent Spawn Failures

**Symptom**: `Cannot spawn subagent: resource limit reached`
**Solution**: Check resource allocation, terminate idle subagents
**Command**: `bmad-coordinate resources status --cleanup`

### Issue: Dependency Deadlocks

**Symptom**: Work items stuck in "assigned" state
**Solution**: Review dependency graph for cycles
**Command**: `bmad-coordinate dependencies validate --story-id <id>`

### Issue: Context Efficiency Violations

**Symptom**: `Context exceeds efficiency limits for subagent`
**Solution**: Reduce task scope or break into smaller work items
**Command**: `bmad-coordinate task split --work-item-id <id>`

## Next Steps

- Review generated code and run integration tests
- Execute performance benchmarks
- Deploy to staging environment for user acceptance testing
- Document lessons learned for future complex story coordination

**Estimated Total Setup to Completion**: 15 minutes setup + 14.5 hours parallel execution = significant time savings over sequential development approach.
