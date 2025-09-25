# Data Model: BMAD Subagent Integration

## Core Entities

### Work Item

**Description**: Individual task that can be assigned to a subagent
**Fields**:

- `id`: Unique identifier for the work item
- `type`: Type of work (code, test, documentation, analysis)
- `scope`: Defined scope and deliverables
- `dependencies`: List of prerequisite work item IDs
- `priority`: Execution priority (1-10 scale)
- `estimatedDuration`: Expected completion time
- `status`: Current status (pending, assigned, in_progress, completed, failed)
- `assignedSubagent`: ID of subagent handling this work item
- `context`: Minimal context required for execution
- `deliverables`: Expected output specification

**Validation Rules**:

- `id` must be unique within a story
- `type` must be one of: code, test, documentation, analysis
- `dependencies` must reference valid work item IDs
- `priority` must be between 1-10
- `status` transitions must follow valid state machine

**State Transitions**:

- pending → assigned (when subagent assigned)
- assigned → in_progress (when subagent starts work)
- in_progress → completed (successful completion)
- in_progress → failed (failure or timeout)
- failed → pending (for retry)

### Subagent

**Description**: Claude Code agent instance responsible for executing specific work items
**Fields**:

- `id`: Unique subagent identifier
- `type`: Specialized capability (general-purpose, statusline-setup, output-style-setup)
- `status`: Current status (available, busy, failed, terminated)
- `currentWorkItem`: ID of currently assigned work item
- `capabilities`: List of work types this subagent can handle
- `maxConcurrentTasks`: Maximum parallel tasks (typically 1)
- `lastActivity`: Timestamp of last communication
- `resourceUsage`: Current resource consumption metrics

**Validation Rules**:

- `id` must be unique across all active subagents
- `type` must match available Claude Code subagent types
- `status` must follow valid lifecycle states
- `capabilities` must be non-empty array
- `maxConcurrentTasks` must be positive integer

**State Transitions**:

- available → busy (when assigned work)
- busy → available (when work completed)
- any → failed (on error or timeout)
- failed → terminated (permanent failure)
- available → terminated (graceful shutdown)

### Coordination Context

**Description**: Shared state and communication mechanism between BMAD agent and subagents
**Fields**:

- `storyId`: Unique identifier for the development story
- `activeSubagents`: List of currently active subagent IDs
- `workQueue`: Prioritized queue of pending work items
- `completedWork`: List of completed work item IDs
- `resourceLimits`: Current resource allocation constraints
- `conflictMap`: File-level locks and conflict tracking
- `dependencyGraph`: Representation of work item relationships
- `progressMetrics`: Real-time progress and performance metrics

**Validation Rules**:

- `storyId` must be unique and non-empty
- `activeSubagents` references must exist
- `workQueue` items must be valid work items
- `resourceLimits` must be within configured bounds
- `dependencyGraph` must be acyclic

### Story

**Description**: Complex development task that can be decomposed into multiple parallelizable work items
**Fields**:

- `id`: Unique story identifier
- `title`: Human-readable story title
- `description`: Detailed story requirements
- `complexity`: Complexity score (1-10 scale)
- `workItems`: List of decomposed work items
- `totalEstimatedDuration`: Sum of all work item estimates
- `status`: Overall story status (planning, in_progress, completed, failed)
- `startTime`: When story execution began
- `completionTime`: When story was completed
- `resourceAllocation`: Allocated resources for this story

**Validation Rules**:

- `id` must be unique across all stories
- `complexity` must be between 1-10
- `workItems` must contain at least one item
- `status` must follow valid story lifecycle
- `resourceAllocation` must be within system limits

**State Transitions**:

- planning → in_progress (when execution starts)
- in_progress → completed (all work items completed)
- in_progress → failed (critical failure or timeout)

### Dependency Graph

**Description**: Representation of relationships between work items that affects execution ordering
**Fields**:

- `storyId`: Associated story identifier
- `nodes`: List of work item IDs
- `edges`: List of dependency relationships (prerequisite → dependent)
- `criticalPath`: Longest path through dependencies
- `parallelizationOpportunities`: Sets of work items that can run concurrently

**Validation Rules**:

- Graph must be acyclic (no circular dependencies)
- All referenced work item IDs must exist
- `criticalPath` must be valid path through graph
- `parallelizationOpportunities` must contain independent work items

## Relationships

### Work Item ↔ Subagent

- **One-to-One**: Each work item assigned to exactly one subagent at a time
- **Constraint**: Subagent can only handle one work item concurrently

### Story ↔ Work Items

- **One-to-Many**: Each story contains multiple work items
- **Constraint**: Work items belong to exactly one story

### Coordination Context ↔ Story

- **One-to-One**: Each story has exactly one coordination context
- **Lifecycle**: Context created when story starts, destroyed when story completes

### Dependency Graph ↔ Work Items

- **One-to-Many**: Each dependency graph represents relationships for multiple work items
- **Constraint**: All work items in graph must belong to same story

## Data Flow

### Task Assignment Flow

1. Story decomposed into work items
2. Dependency graph computed
3. Available work items (no pending dependencies) added to work queue
4. Available subagents assigned work items from queue
5. Work item status updated to in_progress
6. Upon completion, dependent work items become available

### Conflict Resolution Flow

1. Subagent requests file modification
2. Coordination context checks conflict map
3. If no conflict, grant access and update conflict map
4. If conflict exists, queue request and notify subagent
5. When file released, process queued requests
6. Apply smart merge for compatible changes

### Resource Management Flow

1. Story complexity determines initial resource allocation
2. Resource usage monitored in real-time
3. Dynamic adjustment based on performance metrics
4. Resource limits enforced at subagent assignment
5. Failed subagents release resources immediately
