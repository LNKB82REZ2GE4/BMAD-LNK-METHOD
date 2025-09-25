class Story {
  constructor({
    id,
    title,
    description,
    complexity,
    workItems = [],
    totalEstimatedDuration = 0,
    status = 'planning',
    startTime = null,
    completionTime = null,
    resourceAllocation = {},
  }) {
    this.validateConstructorArgs({ id, title, description, complexity, status });

    this.id = id;
    this.title = title;
    this.description = description;
    this.complexity = complexity;
    this.workItems = workItems;
    this.totalEstimatedDuration = totalEstimatedDuration;
    this.status = status;
    this.startTime = startTime;
    this.completionTime = completionTime;
    this.resourceAllocation = {
      maxSubagents: this.calculateMaxSubagents(complexity),
      memoryLimit: this.calculateMemoryLimit(complexity),
      cpuShares: this.calculateCpuShares(complexity),
      ...resourceAllocation,
    };
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.decompositionResults = null;
    this.actualDuration = null;
  }

  validateConstructorArgs({ id, title, description, complexity, status }) {
    if (!id || typeof id !== 'string') {
      throw new Error('Story ID must be a non-empty string');
    }

    if (!title || typeof title !== 'string') {
      throw new Error('Story title must be a non-empty string');
    }

    if (!description || typeof description !== 'string') {
      throw new Error('Story description must be a non-empty string');
    }

    if (typeof complexity !== 'number' || complexity < 1 || complexity > 10) {
      throw new Error('Complexity must be a number between 1 and 10');
    }

    const validStatuses = ['planning', 'in_progress', 'completed', 'failed'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Status must be one of: ${validStatuses.join(', ')}`);
    }
  }

  calculateMaxSubagents(complexity) {
    // Scale subagents based on complexity: 1-2 for simple, up to 10 for complex
    return Math.min(Math.ceil(complexity * 1.2), 10);
  }

  calculateMemoryLimit(complexity) {
    // Scale memory based on complexity: 512MB to 8GB
    const baseMemoryMB = 512;
    const memoryMB = baseMemoryMB * Math.pow(1.5, complexity - 1);
    return memoryMB >= 1024
      ? `${Math.round((memoryMB / 1024) * 10) / 10}GB`
      : `${Math.round(memoryMB)}MB`;
  }

  calculateCpuShares(complexity) {
    // Scale CPU shares based on complexity: 100 to 2000
    return Math.min(100 * complexity, 2000);
  }

  updateStatus(newStatus) {
    const validTransitions = {
      planning: ['in_progress', 'failed'],
      in_progress: ['completed', 'failed'],
      completed: [],
      failed: ['planning'], // Allow retry
    };

    if (!validTransitions[this.status].includes(newStatus)) {
      throw new Error(`Invalid status transition from ${this.status} to ${newStatus}`);
    }

    this.status = newStatus;

    if (newStatus === 'in_progress' && !this.startTime) {
      this.startTime = new Date();
    }

    if (newStatus === 'completed' && !this.completionTime) {
      this.completionTime = new Date();
      this.calculateActualDuration();
    }

    this.updatedAt = new Date();
  }

  start() {
    this.updateStatus('in_progress');
  }

  complete() {
    this.updateStatus('completed');
  }

  fail() {
    this.updateStatus('failed');
  }

  retry() {
    if (this.status !== 'failed') {
      throw new Error('Can only retry failed stories');
    }
    this.updateStatus('planning');
    this.startTime = null;
    this.completionTime = null;
    this.actualDuration = null;
  }

  addWorkItem(workItem) {
    if (!workItem || !workItem.id) {
      throw new Error('Work item must have an ID');
    }

    // Check for duplicate IDs
    const exists = this.workItems.some((item) => item.id === workItem.id);
    if (exists) {
      throw new Error(`Work item with ID ${workItem.id} already exists`);
    }

    this.workItems.push(workItem);
    this.updateTotalEstimatedDuration();
    this.updatedAt = new Date();
  }

  removeWorkItem(workItemId) {
    const index = this.workItems.findIndex((item) => item.id === workItemId);
    if (index === -1) {
      throw new Error(`Work item ${workItemId} not found`);
    }

    this.workItems.splice(index, 1);
    this.updateTotalEstimatedDuration();
    this.updatedAt = new Date();
  }

  updateTotalEstimatedDuration() {
    this.totalEstimatedDuration = this.workItems.reduce((total, item) => {
      return total + (item.estimatedDuration || 0);
    }, 0);
  }

  calculateActualDuration() {
    if (this.startTime && this.completionTime) {
      const durationMs = this.completionTime - this.startTime;
      this.actualDuration = Math.round((durationMs / (1000 * 60 * 60)) * 100) / 100; // hours
    }
  }

  decompose(decompositionResults) {
    if (this.status !== 'planning') {
      throw new Error('Can only decompose stories in planning status');
    }

    this.decompositionResults = {
      workItemsCreated: decompositionResults.workItemsCreated ?? this.workItems.length,
      parallelizationOpportunities: decompositionResults.parallelizationOpportunities ?? 0,
      criticalPathDuration:
        decompositionResults.criticalPathDuration ?? this.totalEstimatedDuration,
      analysisDepth: decompositionResults.analysisDepth ?? 'shallow',
      decomposedAt: new Date(),
      ...decompositionResults,
    };

    this.updatedAt = new Date();
  }

  getProgress() {
    if (this.workItems.length === 0) {
      return { completed: 0, total: 0, percentage: 0 };
    }

    const completed = this.workItems.filter((item) => item.status === 'completed').length;
    const total = this.workItems.length;
    const percentage = Math.round((completed / total) * 100);

    return { completed, total, percentage };
  }

  getActiveWorkItems() {
    return this.workItems.filter(
      (item) => item.status === 'assigned' || item.status === 'in_progress',
    );
  }

  getCompletedWorkItems() {
    return this.workItems.filter((item) => item.status === 'completed');
  }

  getFailedWorkItems() {
    return this.workItems.filter((item) => item.status === 'failed');
  }

  getPendingWorkItems() {
    return this.workItems.filter((item) => item.status === 'pending');
  }

  canStart() {
    return this.status === 'planning' && this.workItems.length > 0;
  }

  isCompleted() {
    return this.status === 'completed';
  }

  isFailed() {
    return this.status === 'failed';
  }

  isInProgress() {
    return this.status === 'in_progress';
  }

  getPerformanceMetrics() {
    const progress = this.getProgress();
    const timeEfficiency =
      this.actualDuration && this.totalEstimatedDuration
        ? (this.totalEstimatedDuration / this.actualDuration) * 100
        : null;

    return {
      progress,
      totalWorkItems: this.workItems.length,
      activeWorkItems: this.getActiveWorkItems().length,
      completedWorkItems: this.getCompletedWorkItems().length,
      failedWorkItems: this.getFailedWorkItems().length,
      estimatedDuration: this.totalEstimatedDuration,
      actualDuration: this.actualDuration,
      timeEfficiency,
      resourceAllocation: this.resourceAllocation,
      complexity: this.complexity,
    };
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      complexity: this.complexity,
      workItems: this.workItems,
      totalEstimatedDuration: this.totalEstimatedDuration,
      status: this.status,
      startTime: this.startTime,
      completionTime: this.completionTime,
      resourceAllocation: this.resourceAllocation,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      decompositionResults: this.decompositionResults,
      actualDuration: this.actualDuration,
      performanceMetrics: this.getPerformanceMetrics(),
    };
  }

  static fromJSON(data) {
    const story = new Story({
      id: data.id,
      title: data.title,
      description: data.description,
      complexity: data.complexity,
      workItems: data.workItems || [],
      totalEstimatedDuration: data.totalEstimatedDuration || 0,
      status: data.status || 'planning',
      startTime: data.startTime ? new Date(data.startTime) : null,
      completionTime: data.completionTime ? new Date(data.completionTime) : null,
      resourceAllocation: data.resourceAllocation || {},
    });

    if (data.createdAt) story.createdAt = new Date(data.createdAt);
    if (data.updatedAt) story.updatedAt = new Date(data.updatedAt);
    if (data.decompositionResults) story.decompositionResults = data.decompositionResults;
    if (data.actualDuration) story.actualDuration = data.actualDuration;

    return story;
  }
}

export default Story;
