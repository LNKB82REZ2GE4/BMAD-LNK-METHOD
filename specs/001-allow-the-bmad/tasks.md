# Tasks: BMAD Subagent Integration for Concurrent Development

**Input**: Design documents from `/home/jacob/Dev/BMAD-Subagents/BMAD-LNK-METHOD/specs/001-allow-the-bmad/`
**Prerequisites**: plan.md (✓), research.md (✓), data-model.md (✓), contracts/ (✓), quickstart.md (✓)

## Execution Flow (main)

```
✓ Loaded plan.md - Node.js/JavaScript, BMAD framework, CLI structure
✓ Loaded data-model.md - 5 core entities (WorkItem, Subagent, CoordinationContext, Story, DependencyGraph)
✓ Loaded contracts/ - 7 API endpoints, 2 interface contracts
✓ Loaded quickstart.md - Complex e-commerce scenario with concurrent workflows
✓ Generated 26 tasks across 5 phases following TDD methodology
✓ Applied parallel execution rules - [P] tasks operate on different files
✓ Validated completeness - all contracts tested, all entities modeled, all scenarios covered
```

## Format: `[ID] [P?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions

- **BMAD Structure**: `bmad-core/`, `common/`, `tools/`, `tests/` at repository root
- Tests organized by type: `tests/contract/`, `tests/integration/`, `tests/unit/`
- Core implementation in `bmad-core/coordinators/`, `bmad-core/subagents/`

## Phase 3.1: Setup

- [x] T001 Create subagent coordination directories in bmad-core/ (coordinators/, subagents/, tasks/)
- [x] T002 Initialize Node.js dependencies for Claude Code API integration and markdown processing
- [x] T003 [P] Configure ESLint and Prettier for BMAD natural language code style

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3

**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests (Coordination API)

- [x] T004 [P] Contract test POST /story/start in tests/contract/test_story_start.js
- [x] T005 [P] Contract test POST /story/{storyId}/decompose in tests/contract/test_story_decompose.js
- [x] T006 [P] Contract test POST /subagent/spawn in tests/contract/test_subagent_spawn.js
- [x] T007 [P] Contract test POST /work-item/{itemId}/assign in tests/contract/test_work_item_assign.js
- [x] T008 [P] Contract test GET /story/{storyId}/status in tests/contract/test_story_status.js
- [x] T009 [P] Contract test POST /conflict/resolve in tests/contract/test_conflict_resolve.js
- [x] T010 [P] Contract test POST /subagent/{subagentId}/complete in tests/contract/test_subagent_complete.js

### Interface Tests (Subagent Interface)

- [x] T011 [P] Subagent task assignment interface test in tests/contract/test_task_assignment_interface.js
- [x] T012 [P] Subagent completion report interface test in tests/contract/test_completion_report_interface.js
- [x] T013 [P] Subagent error handling interface test in tests/contract/test_error_handling_interface.js

### Integration Tests (End-to-End Scenarios)

- [x] T014 [P] E-commerce story initialization test in tests/integration/test_ecommerce_scenario.js
- [x] T015 [P] Concurrent subagent coordination test in tests/integration/test_concurrent_coordination.js
- [x] T016 [P] Conflict resolution workflow test in tests/integration/test_conflict_resolution.js
- [x] T017 [P] Resource management and cleanup test in tests/integration/test_resource_management.js

## Phase 3.3: Core Implementation (ONLY after tests are failing)

### Data Models

- [x] T018 [P] WorkItem model with state transitions in bmad-core/models/work-item.js
- [x] T019 [P] Subagent model with lifecycle management in bmad-core/models/subagent.js
- [x] T020 [P] CoordinationContext model with shared state in bmad-core/models/coordination-context.js
- [x] T021 [P] Story model with decomposition logic in bmad-core/models/story.js
- [x] T022 [P] DependencyGraph model with cycle detection in bmad-core/models/dependency-graph.js

### Core Services

- [x] T023 Story decomposition service in bmad-core/services/story-decomposition.js
- [x] T024 Subagent spawning service in bmad-core/services/subagent-spawner.js
- [x] T025 Work item assignment service in bmad-core/services/work-assignment.js
- [x] T026 Conflict resolution service in bmad-core/services/conflict-resolver.js
- [x] T027 Resource management service in bmad-core/services/resource-manager.js

### Coordination Layer

- [x] T028 Main coordination orchestrator in bmad-core/coordinators/orchestrator.js
- [ ] T029 Claude Code subagent integration in bmad-core/subagents/claude-integration.js
- [ ] T030 Task delegation system in bmad-core/tasks/task-delegator.js

## Phase 3.4: Integration

- [ ] T031 CLI commands for story management in common/tasks/story-commands.js
- [ ] T032 Real-time status monitoring in bmad-core/coordinators/status-monitor.js
- [ ] T033 Event-driven coordination system in bmad-core/coordinators/event-coordinator.js
- [ ] T034 Natural language task template processor in bmad-core/tasks/template-processor.js

## Phase 3.5: Polish

- [ ] T035 [P] Unit tests for state machine validation in tests/unit/test_state_transitions.js
- [ ] T036 [P] Performance tests for coordination overhead (<200ms response) in tests/unit/test_performance.js
- [ ] T037 [P] Update API documentation in docs/subagent-coordination-api.md
- [ ] T038 [P] Constitutional compliance validation in tests/unit/test_constitutional_compliance.js
- [ ] T039 Execute complete quickstart scenario validation in tests/integration/test_quickstart_validation.js

## Dependencies

- Setup (T001-T003) before all other tasks
- Contract tests (T004-T013) before implementation (T018-T034)
- Integration tests (T014-T017) before implementation
- Models (T018-T022) before Services (T023-T027)
- Services (T023-T027) before Coordination (T028-T030)
- Core implementation (T018-T030) before Integration (T031-T034)
- Implementation before Polish (T035-T039)

## Parallel Example

```bash
# Launch contract tests together (Phase 3.2):
Task: "Contract test POST /story/start in tests/contract/test_story_start.js"
Task: "Contract test POST /story/{storyId}/decompose in tests/contract/test_story_decompose.js"
Task: "Contract test POST /subagent/spawn in tests/contract/test_subagent_spawn.js"
Task: "Contract test POST /work-item/{itemId}/assign in tests/contract/test_work_item_assign.js"

# Launch model creation together (Phase 3.3):
Task: "WorkItem model with state transitions in bmad-core/models/work-item.js"
Task: "Subagent model with lifecycle management in bmad-core/models/subagent.js"
Task: "CoordinationContext model with shared state in bmad-core/models/coordination-context.js"
Task: "Story model with decomposition logic in bmad-core/models/story.js"
Task: "DependencyGraph model with cycle detection in bmad-core/models/dependency-graph.js"
```

## Notes

- [P] tasks = different files, no dependencies - can run concurrently
- Verify all tests fail before implementing (TDD requirement)
- Each task produces working, tested code following constitutional principles
- Natural language first - all coordination uses structured markdown
- Context efficiency - minimal overhead for subagent communications
- Commit after each task completion

## Task Generation Rules Applied

### From Coordination API Contract:

✓ 7 endpoints → 7 contract test tasks (T004-T010)
✓ 7 endpoints → 7 implementation components integrated into services layer
✓ Error handling patterns → dedicated error interface tests (T013)

### From Subagent Interface Contract:

✓ Task assignment interface → contract test task (T011)
✓ Completion reporting → contract test task (T012)
✓ Communication protocols → integration into coordination layer (T028-T030)

### From Data Model:

✓ 5 entities → 5 model creation tasks (T018-T022)
✓ State transitions → validation tests (T035)
✓ Relationships → service layer coordination (T023-T027)

### From Quickstart Scenario:

✓ E-commerce story → end-to-end integration test (T014)
✓ Concurrent workflow → coordination test (T015)
✓ Conflict resolution → dedicated workflow test (T016)
✓ Resource management → cleanup test (T017)
✓ Complete scenario → final validation test (T039)

## Validation Checklist

_GATE: Checked before execution_

- [✓] All 7 API contracts have corresponding tests (T004-T010)
- [✓] All 5 entities have model creation tasks (T018-T022)
- [✓] All tests come before implementation (Phase 3.2 before 3.3)
- [✓] Parallel tasks truly independent - different files, no shared dependencies
- [✓] Each task specifies exact file path in bmad-core/, common/, or tests/
- [✓] No [P] task modifies same file as another [P] task
- [✓] TDD methodology enforced - tests must fail before implementation
- [✓] Constitutional compliance maintained - natural language first, context efficiency
- [✓] Complete quickstart scenario validation included (T039)
