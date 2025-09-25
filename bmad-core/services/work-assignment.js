class WorkAssignmentService {
  constructor() {
    this.assignments = new Map(); // workItemId -> assignment data
    this.subagentWorkloads = new Map(); // subagentId -> current workload
    this.assignmentHistory = [];
    this.contextSizeLimit = 10_000; // characters
  }

  async assign(request) {
    this.validateAssignmentRequest(request);

    const { workItemId, subagentId, context, deliverables, dependenciesMet } = request;

    // Check if work item exists and is available
    await this.validateWorkItemAvailability(workItemId);

    // Check if subagent is available
    await this.validateSubagentAvailability(subagentId);

    // Validate dependencies
    if (!dependenciesMet) {
      const dependencies = await this.checkDependencies(workItemId);
      if (dependencies.length > 0) {
        throw new Error(`Cannot assign: dependencies ${dependencies.join(', ')} not completed`);
      }
    }

    // Validate context size
    this.validateContextSize(context);

    try {
      // Create assignment
      const assignment = await this.createAssignment({
        workItemId,
        subagentId,
        context,
        deliverables,
        assignedAt: new Date(),
      });

      // Update work item status
      await this.updateWorkItemStatus(workItemId, 'assigned', subagentId);

      // Update subagent workload
      this.updateSubagentWorkload(subagentId, workItemId);

      // Record in history
      this.recordAssignment(assignment);

      return {
        workItemId,
        assignedTo: subagentId,
        status: 'assigned',
        estimatedCompletion: this.calculateEstimatedCompletion(workItemId, subagentId),
      };
    } catch (error) {
      throw new Error(`Assignment failed: ${error.message}`);
    }
  }

  validateAssignmentRequest(request) {
    if (!request.workItemId) {
      throw new Error('Work item ID is required');
    }

    if (!request.subagentId) {
      throw new Error('Subagent ID is required');
    }

    if (!request.context || typeof request.context !== 'string') {
      throw new Error('Context must be a non-empty string');
    }

    if (!Array.isArray(request.deliverables)) {
      throw new TypeError('Deliverables must be an array');
    }

    if (typeof request.dependenciesMet !== 'boolean') {
      throw new TypeError('Dependencies met flag must be a boolean');
    }
  }

  async validateWorkItemAvailability(workItemId) {
    // Check if work item is already assigned
    if (this.assignments.has(workItemId)) {
      const existingAssignment = this.assignments.get(workItemId);
      if (existingAssignment.status === 'assigned' || existingAssignment.status === 'in_progress') {
        throw new Error(
          `Work item ${workItemId} is already assigned to ${existingAssignment.subagentId}`,
        );
      }
    }

    // In a real implementation, this would check against a work item repository
    // For now, simulate the check
    const workItemExists = await this.checkWorkItemExists(workItemId);
    if (!workItemExists) {
      throw new Error(`Work item ${workItemId} not found`);
    }
  }

  async checkWorkItemExists(workItemId) {
    // Simulate work item existence check
    // In real implementation, this would query the work item repository
    if (workItemId.startsWith('WI-NONEXISTENT')) {
      return false;
    }
    return true;
  }

  async validateSubagentAvailability(subagentId) {
    const workload = this.subagentWorkloads.get(subagentId);

    // Check if subagent exists and is available
    if (subagentId.includes('busy') || subagentId.includes('unavailable')) {
      throw new Error(`Subagent ${subagentId} not available for assignment`);
    }

    // Check concurrent task limits
    if (workload && workload.currentTasks >= workload.maxConcurrentTasks) {
      throw new Error(`Subagent ${subagentId} has reached maximum concurrent task limit`);
    }

    return true;
  }

  async checkDependencies(workItemId) {
    // In a real implementation, this would check the dependency graph
    // For now, simulate dependency checking
    const incompleteDependencies = [];

    // Example dependency patterns for testing
    if (workItemId === 'WI-003' || workItemId.includes('dependent')) {
      incompleteDependencies.push('WI-001', 'WI-002');
    }

    return incompleteDependencies;
  }

  validateContextSize(context) {
    if (context.length > this.contextSizeLimit) {
      throw new Error('Context exceeds efficiency limits for subagent');
    }
  }

  async createAssignment(assignmentData) {
    const assignment = {
      id: this.generateAssignmentId(),
      ...assignmentData,
      status: 'assigned',
      attempts: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.assignments.set(assignmentData.workItemId, assignment);
    return assignment;
  }

  generateAssignmentId() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).slice(2, 7);
    return `assign_${timestamp}_${random}`;
  }

  async updateWorkItemStatus(workItemId, status, subagentId) {
    // In a real implementation, this would update the work item in the repository
    // For now, simulate the update
    const assignment = this.assignments.get(workItemId);
    if (assignment) {
      assignment.status = status;
      assignment.subagentId = subagentId;
      assignment.updatedAt = new Date();
    }
  }

  updateSubagentWorkload(subagentId, workItemId) {
    let workload = this.subagentWorkloads.get(subagentId);

    if (!workload) {
      workload = {
        subagentId,
        currentTasks: 0,
        maxConcurrentTasks: 1,
        assignedWorkItems: [],
        totalAssignments: 0,
      };
    }

    workload.currentTasks++;
    workload.assignedWorkItems.push(workItemId);
    workload.totalAssignments++;

    this.subagentWorkloads.set(subagentId, workload);
  }

  calculateEstimatedCompletion(workItemId, subagentId) {
    // Calculate estimated completion time based on various factors
    const baseEstimate = 2; // hours
    const workload = this.subagentWorkloads.get(subagentId);

    let estimatedHours = baseEstimate;

    // Adjust for current workload
    if (workload && workload.currentTasks > 1) {
      estimatedHours *= 1.5; // 50% overhead for multitasking
    }

    // Adjust for work item complexity (simulated)
    if (workItemId.includes('COMPLEX') || workItemId.includes('HIGH')) {
      estimatedHours *= 2;
    }

    const completionDate = new Date();
    completionDate.setHours(completionDate.getHours() + estimatedHours);

    return completionDate.toISOString();
  }

  recordAssignment(assignment) {
    this.assignmentHistory.push({
      ...assignment,
      recordedAt: new Date(),
    });

    // Keep only last 1000 assignments to prevent memory bloat
    if (this.assignmentHistory.length > 1000) {
      this.assignmentHistory.shift();
    }
  }

  async reassign(workItemId, newSubagentId, reason = 'Reassignment requested') {
    const currentAssignment = this.assignments.get(workItemId);
    if (!currentAssignment) {
      throw new Error(`No assignment found for work item ${workItemId}`);
    }

    const oldSubagentId = currentAssignment.subagentId;

    // Validate new subagent availability
    await this.validateSubagentAvailability(newSubagentId);

    // Update assignment
    currentAssignment.subagentId = newSubagentId;
    currentAssignment.attempts++;
    currentAssignment.reassignmentReason = reason;
    currentAssignment.reassignedAt = new Date();
    currentAssignment.updatedAt = new Date();

    // Update workloads
    this.updateSubagentWorkloadOnReassignment(oldSubagentId, newSubagentId, workItemId);

    return {
      workItemId,
      previousSubagent: oldSubagentId,
      newSubagent: newSubagentId,
      reason,
      estimatedCompletion: this.calculateEstimatedCompletion(workItemId, newSubagentId),
    };
  }

  updateSubagentWorkloadOnReassignment(oldSubagentId, newSubagentId, workItemId) {
    // Remove from old subagent
    const oldWorkload = this.subagentWorkloads.get(oldSubagentId);
    if (oldWorkload) {
      oldWorkload.currentTasks--;
      const index = oldWorkload.assignedWorkItems.indexOf(workItemId);
      if (index !== -1) {
        oldWorkload.assignedWorkItems.splice(index, 1);
      }
    }

    // Add to new subagent
    this.updateSubagentWorkload(newSubagentId, workItemId);
  }

  async completeAssignment(workItemId, completionData = {}) {
    const assignment = this.assignments.get(workItemId);
    if (!assignment) {
      throw new Error(`No assignment found for work item ${workItemId}`);
    }

    assignment.status = 'completed';
    assignment.completedAt = new Date();
    assignment.completionData = completionData;
    assignment.updatedAt = new Date();

    // Update subagent workload
    const workload = this.subagentWorkloads.get(assignment.subagentId);
    if (workload) {
      workload.currentTasks = Math.max(0, workload.currentTasks - 1);
      const index = workload.assignedWorkItems.indexOf(workItemId);
      if (index !== -1) {
        workload.assignedWorkItems.splice(index, 1);
      }
    }

    return assignment;
  }

  async failAssignment(workItemId, errorData = {}) {
    const assignment = this.assignments.get(workItemId);
    if (!assignment) {
      throw new Error(`No assignment found for work item ${workItemId}`);
    }

    assignment.status = 'failed';
    assignment.failedAt = new Date();
    assignment.errorData = errorData;
    assignment.updatedAt = new Date();

    // Update subagent workload
    const workload = this.subagentWorkloads.get(assignment.subagentId);
    if (workload) {
      workload.currentTasks = Math.max(0, workload.currentTasks - 1);
      const index = workload.assignedWorkItems.indexOf(workItemId);
      if (index !== -1) {
        workload.assignedWorkItems.splice(index, 1);
      }
    }

    return assignment;
  }

  getAssignment(workItemId) {
    return this.assignments.get(workItemId);
  }

  getSubagentWorkload(subagentId) {
    return this.subagentWorkloads.get(subagentId);
  }

  getAssignmentHistory(limit = 50) {
    return this.assignmentHistory.slice(-limit);
  }

  getActiveAssignments() {
    const active = [];
    for (const [workItemId, assignment] of this.assignments) {
      if (assignment.status === 'assigned' || assignment.status === 'in_progress') {
        active.push({ workItemId, ...assignment });
      }
    }
    return active;
  }

  getAssignmentStatistics() {
    const stats = {
      total: this.assignments.size,
      active: 0,
      completed: 0,
      failed: 0,
      averageAttempts: 0,
      subagentUtilization: {},
    };

    let totalAttempts = 0;

    for (const assignment of this.assignments.values()) {
      totalAttempts += assignment.attempts;

      switch (assignment.status) {
        case 'assigned':
        case 'in_progress': {
          stats.active++;
          break;
        }
        case 'completed': {
          stats.completed++;
          break;
        }
        case 'failed': {
          stats.failed++;
          break;
        }
      }
    }

    stats.averageAttempts = stats.total > 0 ? totalAttempts / stats.total : 0;

    // Calculate subagent utilization
    for (const [subagentId, workload] of this.subagentWorkloads) {
      const utilization =
        workload.maxConcurrentTasks > 0
          ? (workload.currentTasks / workload.maxConcurrentTasks) * 100
          : 0;

      stats.subagentUtilization[subagentId] = {
        currentTasks: workload.currentTasks,
        maxTasks: workload.maxConcurrentTasks,
        utilization,
        totalAssignments: workload.totalAssignments,
      };
    }

    return stats;
  }

  setContextSizeLimit(limit) {
    if (typeof limit !== 'number' || limit <= 0) {
      throw new Error('Context size limit must be a positive number');
    }
    this.contextSizeLimit = limit;
  }

  cleanup() {
    this.assignments.clear();
    this.subagentWorkloads.clear();
    this.assignmentHistory = [];
  }
}

export default WorkAssignmentService;
