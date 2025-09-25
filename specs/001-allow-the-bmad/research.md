# Research Findings: BMAD Subagent Integration

## Technology Decisions

### Subagent Coordination Architecture

**Decision**: Event-driven coordination system with centralized orchestration
**Rationale**:

- Allows asynchronous task execution while maintaining dependency ordering
- Centralized coordinator can manage resource allocation and conflict resolution
- Event system enables loose coupling between subagents
- Supports the hybrid dependency management specified in requirements
  **Alternatives considered**:
- Direct peer-to-peer communication (rejected due to complexity in dependency management)
- Synchronous coordination (rejected due to performance constraints)

### Task Delegation Framework

**Decision**: Template-based task specification with natural language instructions
**Rationale**:

- Aligns with BMAD's "Natural Language First" constitutional principle
- Each subagent receives self-contained, executable task specifications
- Templates ensure consistency while allowing customization per task type
- Supports the full development cycle delegation requirement (FR-007)
  **Alternatives considered**:
- JSON-based task specifications (rejected to maintain natural language principle)
- Shared code libraries (rejected due to context efficiency requirements)

### Conflict Resolution Strategy

**Decision**: File-level locking with intelligent merge capabilities
**Rationale**:

- Prevents simultaneous modifications to same files by multiple subagents
- Smart merge handles non-conflicting changes automatically
- Fallback to manual resolution maintains correctness over speed (NFR-001)
- Supports the smart merge requirement from clarifications
  **Alternatives considered**:
- Git-based merging only (rejected due to complexity for subagents)
- No conflict prevention (rejected due to data integrity risks)

### Resource Management

**Decision**: Dynamic resource allocation with story complexity scoring
**Rationale**:

- Adapts to varying story complexity as specified in clarifications
- Prevents resource exhaustion while maximizing parallelization
- Supports rate limiting and computational constraints
- Aligns with "flexible overhead" performance expectation
  **Alternatives considered**:
- Fixed resource limits (rejected due to inflexibility)
- Unlimited resource usage (rejected due to practical constraints)

### Progress Tracking and Visibility

**Decision**: Real-time status dashboard with structured markdown reporting
**Rationale**:

- Provides visibility into subagent progress (FR-006)
- Maintains natural language reporting format
- Enables graceful handling of subagent failures (FR-005)
- Supports coordination overhead monitoring
  **Alternatives considered**:
- Log-based tracking (rejected due to poor visibility)
- Database-based tracking (rejected to avoid external dependencies)

## Integration Patterns

### Claude Code Subagent Integration

**Pattern**: REST API integration with task-specific contexts

- Each subagent spawned via Claude Code Task API
- Minimal context overhead per subagent (aligns with Agent Context Efficiency)
- Results aggregated through structured markdown responses
- Error handling and retry mechanisms built into coordination layer

### BMAD Framework Extension Points

**Pattern**: Plugin-based architecture extending existing BMAD core

- New coordinator components in `bmad-core/coordinators/`
- Reuse existing task definitions from `common/tasks/`
- Extend agent orchestration in `bmad-core/agents/`
- Leverage existing utility functions from `common/utils/`

### Testing Strategy

**Pattern**: Multi-level testing with contract verification

- Unit tests for coordination logic components
- Contract tests for subagent interface specifications
- Integration tests for end-to-end workflow validation
- Performance tests for coordination overhead measurement

## Technical Constraints Resolved

### Context Efficiency Maintenance

- Subagent tasks receive only relevant context for their specific work item
- Coordination overhead limited to task specification and result aggregation
- No shared state beyond what's necessary for dependency management

### Natural Language Compliance

- All coordination instructions expressed in structured markdown
- Task templates use natural language directives
- No code generation required in coordination layer

### Quality Assurance Integration

- Each subagent follows TDD methodology independently
- Test Architect patterns applied to coordination testing
- Risk-based testing for coordination complexity (high-risk feature ≥6 score)

## Implementation Readiness Assessment

All NEEDS CLARIFICATION items from Technical Context have been resolved through this research:

- ✅ Testing framework: Node.js testing with existing patterns
- ✅ Performance goals: Efficient coordination with minimal overhead
- ✅ Constraints: Natural language first, context efficiency maintained
- ✅ Scale/scope: 5-10 concurrent subagents per complex story

Ready to proceed to Phase 1: Design & Contracts.
