# Implementation Plan: BMAD Subagent Integration for Concurrent Development

**Branch**: `001-allow-the-bmad` | **Date**: 2025-09-25 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/home/jacob/Dev/BMAD-Subagents/BMAD-LNK-METHOD/specs/001-allow-the-bmad/spec.md`

## Execution Flow (/plan command scope)

```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from file system structure or context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Fill the Constitution Check section based on the content of the constitution document.
4. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
5. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
6. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, `GEMINI.md` for Gemini CLI, `QWEN.md` for Qwen Code or `AGENTS.md` for opencode).
7. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
8. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
9. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:

- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary

Enables BMAD dev agent to leverage Claude Code subagents for concurrent development work on complex stories. The system will coordinate multiple subagents working in parallel on implementation, testing, documentation, and analysis tasks, with smart conflict resolution and dependency management to significantly reduce development time for complex features.

## Technical Context

**Language/Version**: Node.js/JavaScript (ES2022+) based on package.json
**Primary Dependencies**: BMAD Method framework, Claude Code API, markdown processing
**Storage**: File system based (markdown documents, JSON configs)
**Testing**: Node.js testing framework (to be determined from codebase)
**Target Platform**: Cross-platform CLI/framework (Linux, macOS, Windows)
**Project Type**: single - CLI framework with modular components
**Performance Goals**: Efficient agent coordination with minimal latency overhead
**Constraints**: Must maintain natural language first principle, context efficiency for dev agents
**Scale/Scope**: Support concurrent coordination of 5-10 subagents per complex story
**Arguments**: @specs/001-allow-the-bmad/spec.md

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

### Natural Language First Compliance

- [x] All templates use natural language instructions, no code in core framework - Feature extends existing natural language framework
- [x] Agent communications via structured markdown only - Subagent coordination uses structured markdown
- [x] Templates self-contained with embedded LLM directives - Each subagent receives self-contained task specifications

### Agent Context Efficiency Compliance

- [x] Dev agents have minimal context overhead for IDE use - Subagents receive minimal, focused contexts per task
- [x] Planning agents can use richer contexts (web UI) - BMAD coordinator can use rich context for orchestration
- [x] Dependencies declared explicitly and minimally - Task dependencies explicitly defined in coordination layer

### Test-First Quality Assurance Compliance

- [x] TDD methodology: Tests → User approval → Tests fail → Implement - Each subagent follows TDD for their assigned work
- [x] Test Architect quality gates planned for lifecycle integration - Test subagents integrated into coordination workflow
- [x] Risk-based testing strategy defined for high-risk features (≥6 score) - Coordination complexity is high-risk, requires dedicated testing

### Modular Resource System Compliance

- [x] Small focused files preferred over large branching files - Each subagent task produces focused, single-purpose deliverables
- [x] Agent dependencies explicitly declared - Subagent capabilities and requirements explicitly declared
- [x] Resources dynamically loaded based on agent needs - Subagents receive only resources needed for their specific tasks

### Planning-to-Development Workflow Compliance

- [x] Clear planning phase (web UI) to development phase (IDE) transition - BMAD coordination layer manages this transition
- [x] Document sharding strategy planned - Work items sharded for parallel subagent execution
- [x] Handoff between planning and development teams defined - Coordination layer manages handoffs between subagents

## Project Structure

### Documentation (this feature)

```
specs/[###-feature]/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (repository root)

```
bmad-core/
├── agents/                 # Agent orchestration logic
├── coordinators/           # Subagent coordination mechanisms
├── tasks/                  # Task parsing and delegation
└── subagents/             # Subagent integration layer

common/
├── tasks/                  # Shared task definitions
└── utils/                 # Shared utilities

tools/
├── lib/                   # Tool libraries
├── shared/                # Shared tool components
└── builders/              # Build and deployment tools

tests/
├── unit/                  # Unit tests for coordination logic
├── integration/           # Integration tests for subagent workflows
└── contract/              # Contract tests for subagent interfaces
```

**Structure Decision**: Single project structure with modular components for subagent coordination. The feature will extend existing BMAD framework components in `bmad-core/` and leverage existing shared utilities in `common/` and `tools/`.

## Phase 0: Outline & Research

1. **Extract unknowns from Technical Context** above:
   - For each NEEDS CLARIFICATION → research task
   - For each dependency → best practices task
   - For each integration → patterns task

2. **Generate and dispatch research agents**:

   ```
   For each unknown in Technical Context:
     Task: "Research {unknown} for {feature context}"
   For each technology choice:
     Task: "Find best practices for {tech} in {domain}"
   ```

3. **Consolidate findings** in `research.md` using format:
   - Decision: [what was chosen]
   - Rationale: [why chosen]
   - Alternatives considered: [what else evaluated]

**Output**: research.md with all NEEDS CLARIFICATION resolved

## Phase 1: Design & Contracts

_Prerequisites: research.md complete_

1. **Extract entities from feature spec** → `data-model.md`:
   - Entity name, fields, relationships
   - Validation rules from requirements
   - State transitions if applicable

2. **Generate API contracts** from functional requirements:
   - For each user action → endpoint
   - Use standard REST/GraphQL patterns
   - Output OpenAPI/GraphQL schema to `/contracts/`

3. **Generate contract tests** from contracts:
   - One test file per endpoint
   - Assert request/response schemas
   - Tests must fail (no implementation yet)

4. **Extract test scenarios** from user stories:
   - Each story → integration test scenario
   - Quickstart test = story validation steps

5. **Update agent file incrementally** (O(1) operation):
   - Run `.specify/scripts/bash/update-agent-context.sh claude`
     **IMPORTANT**: Execute it exactly as specified above. Do not add or remove any arguments.
   - If exists: Add only NEW tech from current plan
   - Preserve manual additions between markers
   - Update recent changes (keep last 3)
   - Keep under 150 lines for token efficiency
   - Output to repository root

**Output**: data-model.md, /contracts/\*, failing tests, quickstart.md, agent-specific file

## Phase 2: Task Planning Approach

_This section describes what the /tasks command will do - DO NOT execute during /plan_

**Task Generation Strategy**:

- Load `.specify/templates/tasks-template.md` as base
- Generate tasks from Phase 1 design docs (contracts, data model, quickstart)
- Each coordination API endpoint → contract test task [P]
- Each subagent interface method → interface test task [P]
- Each data model entity → model creation task [P]
- Each user story from quickstart → integration test task
- Implementation tasks to make all tests pass
- Configuration and deployment tasks for subagent coordination

**Specific Task Categories**:

1. **Contract Tests** (Parallel):
   - Coordination API endpoint tests
   - Subagent interface compliance tests
   - Error handling and recovery tests

2. **Model Implementation** (Parallel):
   - Work Item model with state transitions
   - Subagent model with lifecycle management
   - Coordination Context with shared state
   - Story model with decomposition logic
   - Dependency Graph with cycle detection

3. **Core Services** (Sequential dependencies):
   - Story decomposition service (depends on models)
   - Subagent spawning service (depends on subagent model)
   - Coordination orchestrator (depends on all models)
   - Conflict resolution service (depends on coordination context)
   - Resource management service (depends on coordination context)

4. **Integration Tests** (After implementation):
   - End-to-end quickstart scenario validation
   - Concurrent subagent coordination tests
   - Resource management and cleanup tests
   - Error recovery and resilience tests

**Ordering Strategy**:

- TDD order: Contract tests → Model tests → Service tests → Integration tests → Implementation
- Dependency order: Models → Core services → Orchestration → Integration
- Mark [P] for parallel execution where files/components are independent
- Story decomposition and conflict resolution are critical path items

**Estimated Task Breakdown**:

- Contract tests: 8 tasks (parallel)
- Model implementation: 5 tasks (parallel after tests)
- Core services: 6 tasks (sequential dependencies)
- Integration tests: 4 tasks (after implementation)
- Configuration/deployment: 3 tasks (parallel)
- **Total**: 26 numbered, ordered tasks in tasks.md

**Quality Gates**:

- All contract tests must pass before implementation begins
- Each service must have unit tests passing before integration
- Full quickstart scenario must pass for completion
- Constitution compliance verified at each major milestone

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation

_These phases are beyond the scope of the /plan command_

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (run tests, execute quickstart.md, performance validation)

## Complexity Tracking

_Fill ONLY if Constitution Check has violations that must be justified_

| Violation                  | Why Needed         | Simpler Alternative Rejected Because |
| -------------------------- | ------------------ | ------------------------------------ |
| [e.g., 4th project]        | [current need]     | [why 3 projects insufficient]        |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient]  |

## Progress Tracking

_This checklist is updated during execution flow_

**Phase Status**:

- [x] Phase 0: Research complete (/plan command)
- [x] Phase 1: Design complete (/plan command)
- [x] Phase 2: Task planning complete (/plan command - describe approach only)
- [ ] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:

- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS
- [x] All NEEDS CLARIFICATION resolved
- [ ] Complexity deviations documented

---

_Based on Constitution v1.0.0 - See `/memory/constitution.md`_
