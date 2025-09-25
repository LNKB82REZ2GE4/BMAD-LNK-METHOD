class Subagent {
  constructor({
    id,
    type,
    status = 'available',
    currentWorkItem = null,
    capabilities = [],
    maxConcurrentTasks = 1,
    lastActivity = null,
    resourceUsage = {},
  }) {
    this.validateConstructorArgs({ id, type, status, capabilities, maxConcurrentTasks });

    this.id = id;
    this.type = type;
    this.status = status;
    this.currentWorkItem = currentWorkItem;
    this.capabilities = capabilities;
    this.maxConcurrentTasks = maxConcurrentTasks;
    this.lastActivity = lastActivity || new Date();
    this.resourceUsage = {
      cpu: resourceUsage.cpu || '0%',
      memory: resourceUsage.memory || '0MB',
      ...resourceUsage,
    };
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.completedTasks = [];
    this.failedTasks = [];
  }

  validateConstructorArgs({ id, type, status, capabilities, maxConcurrentTasks }) {
    if (!id || typeof id !== 'string') {
      throw new Error('Subagent ID must be a non-empty string');
    }

    const validTypes = ['general-purpose', 'statusline-setup', 'output-style-setup'];
    if (!validTypes.includes(type)) {
      throw new Error(`Subagent type must be one of: ${validTypes.join(', ')}`);
    }

    const validStatuses = ['available', 'busy', 'failed', 'terminated'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Status must be one of: ${validStatuses.join(', ')}`);
    }

    if (!Array.isArray(capabilities) || capabilities.length === 0) {
      throw new Error('Capabilities must be a non-empty array');
    }

    if (typeof maxConcurrentTasks !== 'number' || maxConcurrentTasks < 1) {
      throw new Error('Max concurrent tasks must be a positive integer');
    }
  }

  updateStatus(newStatus) {
    const validTransitions = {
      available: ['busy', 'terminated', 'failed'],
      busy: ['available', 'failed', 'terminated'],
      failed: ['terminated', 'available'],
      terminated: [],
    };

    if (!validTransitions[this.status].includes(newStatus)) {
      throw new Error(`Invalid status transition from ${this.status} to ${newStatus}`);
    }

    this.status = newStatus;
    this.lastActivity = new Date();
    this.updatedAt = new Date();
  }

  assignWork(workItemId) {
    if (this.status !== 'available') {
      throw new Error(`Cannot assign work to subagent with status: ${this.status}`);
    }

    this.currentWorkItem = workItemId;
    this.updateStatus('busy');
  }

  completeWork() {
    if (this.status !== 'busy') {
      throw new Error(`Cannot complete work for subagent with status: ${this.status}`);
    }

    if (this.currentWorkItem) {
      this.completedTasks.push({
        workItemId: this.currentWorkItem,
        completedAt: new Date(),
      });
      this.currentWorkItem = null;
    }

    this.updateStatus('available');
  }

  failWork(reason = 'Unknown error') {
    if (this.currentWorkItem) {
      this.failedTasks.push({
        workItemId: this.currentWorkItem,
        failedAt: new Date(),
        reason,
      });
      this.currentWorkItem = null;
    }

    this.updateStatus('failed');
  }

  recover() {
    if (this.status !== 'failed') {
      throw new Error(`Cannot recover subagent with status: ${this.status}`);
    }

    this.updateStatus('available');
  }

  terminate() {
    this.updateStatus('terminated');
    this.currentWorkItem = null;
  }

  isAvailable() {
    return this.status === 'available';
  }

  isBusy() {
    return this.status === 'busy';
  }

  isFailed() {
    return this.status === 'failed';
  }

  isTerminated() {
    return this.status === 'terminated';
  }

  canHandle(capability) {
    return this.capabilities.includes(capability);
  }

  hasCapabilities(requiredCapabilities) {
    return requiredCapabilities.every((cap) => this.capabilities.includes(cap));
  }

  updateResourceUsage(usage) {
    this.resourceUsage = {
      ...this.resourceUsage,
      ...usage,
    };
    this.lastActivity = new Date();
    this.updatedAt = new Date();
  }

  getPerformanceMetrics() {
    const totalTasks = this.completedTasks.length + this.failedTasks.length;
    const successRate = totalTasks > 0 ? (this.completedTasks.length / totalTasks) * 100 : 0;

    return {
      totalTasks,
      completedTasks: this.completedTasks.length,
      failedTasks: this.failedTasks.length,
      successRate,
      averageTaskDuration: this.calculateAverageTaskDuration(),
      uptime: this.calculateUptime(),
    };
  }

  calculateAverageTaskDuration() {
    if (this.completedTasks.length === 0) return 0;

    // This would require tracking start times in real implementation
    // For now, return a placeholder
    return 2.5; // hours
  }

  calculateUptime() {
    const now = new Date();
    const uptimeMs = now - this.createdAt;
    return Math.round(uptimeMs / (1000 * 60 * 60 * 24 * 100)) / 100; // days
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      status: this.status,
      currentWorkItem: this.currentWorkItem,
      capabilities: this.capabilities,
      maxConcurrentTasks: this.maxConcurrentTasks,
      lastActivity: this.lastActivity,
      resourceUsage: this.resourceUsage,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      completedTasks: this.completedTasks,
      failedTasks: this.failedTasks,
      performanceMetrics: this.getPerformanceMetrics(),
    };
  }

  static fromJSON(data) {
    const subagent = new Subagent({
      id: data.id,
      type: data.type,
      status: data.status || 'available',
      currentWorkItem: data.currentWorkItem,
      capabilities: data.capabilities || [],
      maxConcurrentTasks: data.maxConcurrentTasks || 1,
      lastActivity: data.lastActivity ? new Date(data.lastActivity) : null,
      resourceUsage: data.resourceUsage || {},
    });

    if (data.createdAt) subagent.createdAt = new Date(data.createdAt);
    if (data.updatedAt) subagent.updatedAt = new Date(data.updatedAt);
    if (data.completedTasks) subagent.completedTasks = data.completedTasks;
    if (data.failedTasks) subagent.failedTasks = data.failedTasks;

    return subagent;
  }
}

export default Subagent;
