class CoordinationContext {
  constructor({
    storyId,
    activeSubagents = [],
    workQueue = [],
    completedWork = [],
    resourceLimits = {},
    conflictMap = new Map(),
    dependencyGraph = null,
    progressMetrics = {},
  }) {
    this.validateConstructorArgs({
      storyId,
      activeSubagents,
      workQueue,
      completedWork,
      resourceLimits,
    });

    this.storyId = storyId;
    this.activeSubagents = activeSubagents;
    this.workQueue = workQueue;
    this.completedWork = completedWork;
    this.resourceLimits = {
      maxSubagents: 10,
      maxMemory: '8GB',
      maxCpu: 2000,
      ...resourceLimits,
    };
    this.conflictMap = conflictMap;
    this.dependencyGraph = dependencyGraph;
    this.progressMetrics = {
      totalWorkItems: 0,
      completedWorkItems: 0,
      inProgressWorkItems: 0,
      failedWorkItems: 0,
      startTime: new Date(),
      ...progressMetrics,
    };
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.lockRegistry = new Map(); // file path -> subagent ID
    this.eventLog = [];
  }

  validateConstructorArgs({ storyId, activeSubagents, workQueue, completedWork, resourceLimits }) {
    if (!storyId || typeof storyId !== 'string') {
      throw new Error('Story ID must be a non-empty string');
    }

    if (!Array.isArray(activeSubagents)) {
      throw new TypeError('Active subagents must be an array');
    }

    if (!Array.isArray(workQueue)) {
      throw new TypeError('Work queue must be an array');
    }

    if (!Array.isArray(completedWork)) {
      throw new TypeError('Completed work must be an array');
    }

    if (resourceLimits && typeof resourceLimits !== 'object') {
      throw new Error('Resource limits must be an object');
    }
  }

  addSubagent(subagentId) {
    if (this.activeSubagents.includes(subagentId)) {
      throw new Error(`Subagent ${subagentId} is already active`);
    }

    if (this.activeSubagents.length >= this.resourceLimits.maxSubagents) {
      throw new Error(
        `Cannot add subagent: maximum limit of ${this.resourceLimits.maxSubagents} reached`,
      );
    }

    this.activeSubagents.push(subagentId);
    this.logEvent('subagent_added', { subagentId });
    this.updatedAt = new Date();
  }

  removeSubagent(subagentId) {
    const index = this.activeSubagents.indexOf(subagentId);
    if (index === -1) {
      throw new Error(`Subagent ${subagentId} is not active`);
    }

    this.activeSubagents.splice(index, 1);
    this.releaseSubagentLocks(subagentId);
    this.logEvent('subagent_removed', { subagentId });
    this.updatedAt = new Date();
  }

  addWorkItem(workItem) {
    if (!workItem || !workItem.id) {
      throw new Error('Work item must have an ID');
    }

    // Check if work item already exists
    const exists =
      this.workQueue.some((item) => item.id === workItem.id) ||
      this.completedWork.some((item) => item.id === workItem.id);

    if (exists) {
      throw new Error(`Work item ${workItem.id} already exists`);
    }

    this.workQueue.push(workItem);
    this.progressMetrics.totalWorkItems++;
    this.logEvent('work_item_added', { workItemId: workItem.id });
    this.updatedAt = new Date();
  }

  moveToInProgress(workItemId) {
    const index = this.workQueue.findIndex((item) => item.id === workItemId);
    if (index === -1) {
      throw new Error(`Work item ${workItemId} not found in queue`);
    }

    const workItem = this.workQueue.splice(index, 1)[0];
    workItem.status = 'in_progress';
    this.progressMetrics.inProgressWorkItems++;

    this.logEvent('work_item_started', { workItemId });
    this.updatedAt = new Date();

    return workItem;
  }

  completeWorkItem(workItemId, completionData = {}) {
    // Find in in-progress items or queue
    let workItem = this.workQueue.find((item) => item.id === workItemId);
    let fromQueue = true;

    if (!workItem) {
      // Check if it's already in completed (updating existing)
      const completedIndex = this.completedWork.findIndex((item) => item.id === workItemId);
      if (completedIndex !== -1) {
        workItem = this.completedWork[completedIndex];
        fromQueue = false;
      }
    }

    if (!workItem) {
      throw new Error(`Work item ${workItemId} not found`);
    }

    if (fromQueue) {
      // Remove from queue and add to completed
      const index = this.workQueue.findIndex((item) => item.id === workItemId);
      if (index !== -1) {
        this.workQueue.splice(index, 1);
      }

      workItem.status = 'completed';
      workItem.completedAt = new Date();
      workItem.completionData = completionData;

      this.completedWork.push(workItem);
      this.progressMetrics.completedWorkItems++;

      if (this.progressMetrics.inProgressWorkItems > 0) {
        this.progressMetrics.inProgressWorkItems--;
      }
    }

    this.logEvent('work_item_completed', { workItemId, completionData });
    this.updatedAt = new Date();

    return workItem;
  }

  failWorkItem(workItemId, error = 'Unknown error') {
    const index = this.workQueue.findIndex((item) => item.id === workItemId);
    if (index === -1) {
      throw new Error(`Work item ${workItemId} not found`);
    }

    const workItem = this.workQueue[index];
    workItem.status = 'failed';
    workItem.failedAt = new Date();
    workItem.error = error;

    this.progressMetrics.failedWorkItems++;

    if (this.progressMetrics.inProgressWorkItems > 0) {
      this.progressMetrics.inProgressWorkItems--;
    }

    this.logEvent('work_item_failed', { workItemId, error });
    this.updatedAt = new Date();

    return workItem;
  }

  acquireFileLock(filePath, subagentId) {
    if (this.lockRegistry.has(filePath)) {
      const currentHolder = this.lockRegistry.get(filePath);
      throw new Error(`File ${filePath} is already locked by ${currentHolder}`);
    }

    this.lockRegistry.set(filePath, subagentId);
    this.conflictMap.set(filePath, {
      lockedBy: subagentId,
      lockedAt: new Date(),
      queue: [],
    });

    this.logEvent('file_lock_acquired', { filePath, subagentId });
    this.updatedAt = new Date();
  }

  releaseFileLock(filePath, subagentId) {
    const currentHolder = this.lockRegistry.get(filePath);
    if (currentHolder !== subagentId) {
      throw new Error(`File ${filePath} is not locked by ${subagentId}`);
    }

    this.lockRegistry.delete(filePath);
    this.conflictMap.delete(filePath);

    this.logEvent('file_lock_released', { filePath, subagentId });
    this.updatedAt = new Date();
  }

  releaseSubagentLocks(subagentId) {
    const locksToRelease = [];
    for (const [filePath, holder] of this.lockRegistry.entries()) {
      if (holder === subagentId) {
        locksToRelease.push(filePath);
      }
    }

    for (const filePath of locksToRelease) {
      this.releaseFileLock(filePath, subagentId);
    }
  }

  getProgress() {
    const { totalWorkItems, completedWorkItems } = this.progressMetrics;
    const percentage =
      totalWorkItems > 0 ? Math.round((completedWorkItems / totalWorkItems) * 100) : 0;

    return {
      total: totalWorkItems,
      completed: completedWorkItems,
      percentage,
      remaining: totalWorkItems - completedWorkItems,
    };
  }

  getResourceUtilization() {
    const maxSubagents = this.resourceLimits.maxSubagents;
    const currentSubagents = this.activeSubagents.length;
    const utilizationPercentage =
      maxSubagents > 0 ? Math.round((currentSubagents / maxSubagents) * 100) : 0;

    return {
      current: currentSubagents,
      max: maxSubagents,
      percentage: utilizationPercentage,
      available: maxSubagents - currentSubagents,
    };
  }

  logEvent(eventType, eventData = {}) {
    this.eventLog.push({
      timestamp: new Date(),
      type: eventType,
      data: eventData,
      storyId: this.storyId,
    });

    // Keep only last 1000 events to prevent memory bloat
    if (this.eventLog.length > 1000) {
      this.eventLog.shift();
    }
  }

  getRecentEvents(limit = 50) {
    return this.eventLog.slice(-limit);
  }

  validateDependencyGraph() {
    if (!this.dependencyGraph) return true;

    // Cycle detection using DFS
    const visited = new Set();
    const recursionStack = new Set();

    const hasCycle = (node) => {
      if (recursionStack.has(node)) return true;
      if (visited.has(node)) return false;

      visited.add(node);
      recursionStack.add(node);

      const edges = this.dependencyGraph.edges || [];
      const dependencies = edges
        .filter((edge) => edge.dependent === node)
        .map((edge) => edge.prerequisite);

      for (const dep of dependencies) {
        if (hasCycle(dep)) return true;
      }

      recursionStack.delete(node);
      return false;
    };

    const nodes = this.dependencyGraph.nodes || [];
    for (const node of nodes) {
      if (hasCycle(node)) {
        throw new Error('Dependency graph contains cycles');
      }
    }

    return true;
  }

  toJSON() {
    return {
      storyId: this.storyId,
      activeSubagents: this.activeSubagents,
      workQueue: this.workQueue,
      completedWork: this.completedWork,
      resourceLimits: this.resourceLimits,
      conflictMap: [...this.conflictMap.entries()],
      dependencyGraph: this.dependencyGraph,
      progressMetrics: this.progressMetrics,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      lockRegistry: [...this.lockRegistry.entries()],
      recentEvents: this.getRecentEvents(10),
    };
  }

  static fromJSON(data) {
    const context = new CoordinationContext({
      storyId: data.storyId,
      activeSubagents: data.activeSubagents || [],
      workQueue: data.workQueue || [],
      completedWork: data.completedWork || [],
      resourceLimits: data.resourceLimits || {},
      dependencyGraph: data.dependencyGraph,
      progressMetrics: data.progressMetrics || {},
    });

    if (data.conflictMap) {
      context.conflictMap = new Map(data.conflictMap);
    }

    if (data.lockRegistry) {
      context.lockRegistry = new Map(data.lockRegistry);
    }

    if (data.createdAt) context.createdAt = new Date(data.createdAt);
    if (data.updatedAt) context.updatedAt = new Date(data.updatedAt);

    return context;
  }
}

export default CoordinationContext;
