class WorkItem {
  constructor({
    id,
    type,
    scope,
    dependencies = [],
    priority,
    estimatedDuration,
    status = 'pending',
    assignedSubagent = null,
    context = '',
    deliverables = [],
  }) {
    this.validateConstructorArgs({
      id,
      type,
      scope,
      dependencies,
      priority,
      estimatedDuration,
      status,
    });

    this.id = id;
    this.type = type;
    this.scope = scope;
    this.dependencies = dependencies;
    this.priority = priority;
    this.estimatedDuration = estimatedDuration;
    this.status = status;
    this.assignedSubagent = assignedSubagent;
    this.context = context;
    this.deliverables = deliverables;
    this.createdAt = new Date();
    this.updatedAt = new Date();
  }

  validateConstructorArgs({ id, type, scope, dependencies, priority, estimatedDuration, status }) {
    if (!id || typeof id !== 'string') {
      throw new Error('Work item ID must be a non-empty string');
    }

    const validTypes = ['code', 'test', 'documentation', 'analysis'];
    if (!validTypes.includes(type)) {
      throw new Error(`Work item type must be one of: ${validTypes.join(', ')}`);
    }

    if (!scope || typeof scope !== 'string') {
      throw new Error('Work item scope must be a non-empty string');
    }

    if (!Array.isArray(dependencies)) {
      throw new TypeError('Dependencies must be an array');
    }

    if (typeof priority !== 'number' || priority < 1 || priority > 10) {
      throw new Error('Priority must be a number between 1 and 10');
    }

    if (typeof estimatedDuration !== 'number' || estimatedDuration <= 0) {
      throw new Error('Estimated duration must be a positive number');
    }

    const validStatuses = ['pending', 'assigned', 'in_progress', 'completed', 'failed'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Status must be one of: ${validStatuses.join(', ')}`);
    }
  }

  updateStatus(newStatus, assignedSubagent = null) {
    const validTransitions = {
      pending: ['assigned'],
      assigned: ['in_progress', 'pending'],
      in_progress: ['completed', 'failed'],
      failed: ['pending'],
      completed: [],
    };

    if (!validTransitions[this.status].includes(newStatus)) {
      throw new Error(`Invalid status transition from ${this.status} to ${newStatus}`);
    }

    this.status = newStatus;
    if (assignedSubagent !== null) {
      this.assignedSubagent = assignedSubagent;
    }
    this.updatedAt = new Date();
  }

  assign(subagentId) {
    this.updateStatus('assigned', subagentId);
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

  reset() {
    this.updateStatus('pending');
    this.assignedSubagent = null;
  }

  canBeAssigned() {
    return this.status === 'pending';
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

  getProgress() {
    const progressMap = {
      pending: 0,
      assigned: 10,
      in_progress: 50,
      completed: 100,
      failed: 0,
    };
    return progressMap[this.status];
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      scope: this.scope,
      dependencies: this.dependencies,
      priority: this.priority,
      estimatedDuration: this.estimatedDuration,
      status: this.status,
      assignedSubagent: this.assignedSubagent,
      context: this.context,
      deliverables: this.deliverables,
      progress: this.getProgress(),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static fromJSON(data) {
    const workItem = new WorkItem({
      id: data.id,
      type: data.type,
      scope: data.scope,
      dependencies: data.dependencies || [],
      priority: data.priority,
      estimatedDuration: data.estimatedDuration,
      status: data.status || 'pending',
      assignedSubagent: data.assignedSubagent,
      context: data.context || '',
      deliverables: data.deliverables || [],
    });

    if (data.createdAt) workItem.createdAt = new Date(data.createdAt);
    if (data.updatedAt) workItem.updatedAt = new Date(data.updatedAt);

    return workItem;
  }
}

export default WorkItem;
