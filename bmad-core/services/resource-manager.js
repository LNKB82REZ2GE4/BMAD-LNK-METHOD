class ResourceManager {
  constructor() {
    this.systemLimits = {
      maxTotalSubagents: 20,
      maxTotalMemory: '16GB',
      maxTotalCpu: 4000,
    };

    this.storyAllocations = new Map(); // storyId -> allocation data
    this.currentUsage = {
      totalSubagents: 0,
      totalMemory: 0, // in MB
      totalCpu: 0,
    };

    this.performanceMetrics = new Map(); // storyId -> metrics
    this.resourceHistory = [];
  }

  async allocateResources(request) {
    this.validateAllocationRequest(request);

    const { storyId, complexity, customLimits } = request;

    // Check if story already has allocation
    if (this.storyAllocations.has(storyId)) {
      throw new Error(`Resources already allocated for story ${storyId}`);
    }

    // Calculate resource allocation based on complexity
    const baseAllocation = this.calculateBaseAllocation(complexity);

    // Apply custom limits if provided
    let allocation = customLimits ? { ...baseAllocation, ...customLimits } : baseAllocation;

    // Enforce system limits
    allocation = this.enforceSystemLimits(allocation);

    // Check if allocation is possible
    const availableResources = this.getAvailableResources();
    const warnings = [];

    if (allocation.maxSubagents > availableResources.subagents) {
      warnings.push('Resource allocation reduced due to system limits');
      allocation.maxSubagents = availableResources.subagents;
    }

    const requestedMemoryMB = this.parseMemoryToMB(allocation.memoryLimit);
    if (requestedMemoryMB > availableResources.memoryMB) {
      warnings.push('Memory allocation reduced due to system limits');
      allocation.memoryLimit = this.formatMemory(availableResources.memoryMB);
    }

    if (allocation.cpuShares > availableResources.cpu) {
      warnings.push('CPU allocation reduced due to system limits');
      allocation.cpuShares = availableResources.cpu;
    }

    // Create allocation record
    const allocationRecord = {
      storyId,
      complexity,
      originalAllocation: baseAllocation,
      finalAllocation: allocation,
      allocatedAt: new Date(),
      warnings,
      currentUsage: {
        subagents: 0,
        memoryMB: 0,
        cpu: 0,
      },
    };

    this.storyAllocations.set(storyId, allocationRecord);

    this.recordResourceEvent('allocation_created', {
      storyId,
      allocation,
      warnings,
    });

    return {
      storyId,
      maxSubagents: allocation.maxSubagents,
      memoryLimit: allocation.memoryLimit,
      cpuShares: allocation.cpuShares,
      warnings,
    };
  }

  validateAllocationRequest(request) {
    if (!request.storyId) {
      throw new Error('Story ID is required');
    }

    if (
      typeof request.complexity !== 'number' ||
      request.complexity < 1 ||
      request.complexity > 10
    ) {
      throw new Error('Complexity must be a number between 1 and 10');
    }

    if (request.customLimits && typeof request.customLimits !== 'object') {
      throw new Error('Custom limits must be an object');
    }
  }

  calculateBaseAllocation(complexity) {
    // Scale resources based on complexity
    const baseSubagents = Math.min(Math.ceil(complexity * 1.2), 10);
    const baseMemoryGB = Math.min(Math.ceil(complexity * 0.8), 8);
    const baseCpu = Math.min(complexity * 200, 2000);

    return {
      maxSubagents: baseSubagents,
      memoryLimit: `${baseMemoryGB}GB`,
      cpuShares: baseCpu,
    };
  }

  enforceSystemLimits(allocation) {
    const systemMaxMemoryMB = this.parseMemoryToMB(this.systemLimits.maxTotalMemory);
    const requestedMemoryMB = this.parseMemoryToMB(allocation.memoryLimit);

    return {
      maxSubagents: Math.min(allocation.maxSubagents, this.systemLimits.maxTotalSubagents),
      memoryLimit: this.formatMemory(Math.min(requestedMemoryMB, systemMaxMemoryMB)),
      cpuShares: Math.min(allocation.cpuShares, this.systemLimits.maxTotalCpu),
    };
  }

  getAvailableResources() {
    const systemMaxMemoryMB = this.parseMemoryToMB(this.systemLimits.maxTotalMemory);

    return {
      subagents: this.systemLimits.maxTotalSubagents - this.currentUsage.totalSubagents,
      memoryMB: systemMaxMemoryMB - this.currentUsage.totalMemory,
      cpu: this.systemLimits.maxTotalCpu - this.currentUsage.totalCpu,
    };
  }

  parseMemoryToMB(memoryString) {
    const value = Number.parseFloat(memoryString);
    const unit = memoryString.replaceAll(/[\d.]/g, '').toLowerCase();

    if (unit.includes('gb')) {
      return value * 1000;
    } else if (unit.includes('mb')) {
      return value;
    }

    return value; // Assume MB if no unit
  }

  formatMemory(memoryMB) {
    if (memoryMB >= 1000) {
      return `${Math.round((memoryMB / 1000) * 10) / 10}GB`;
    }
    return `${Math.round(memoryMB)}MB`;
  }

  async getCurrentUsage(storyId) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    // In a real implementation, this would query actual resource usage
    // For now, return the tracked usage
    const usage = allocation.currentUsage;
    const limits = allocation.finalAllocation;

    return {
      storyId,
      activeSubagents: usage.subagents,
      memoryUsage: this.formatMemory(usage.memoryMB),
      cpuUsage: usage.cpu,
      utilizationPercentage:
        limits.maxSubagents > 0 ? Math.round((usage.subagents / limits.maxSubagents) * 100) : 0,
      limits: {
        maxSubagents: limits.maxSubagents,
        memoryLimit: limits.memoryLimit,
        cpuShares: limits.cpuShares,
      },
    };
  }

  async updateResourceUsage(storyId, usageUpdate) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    const oldUsage = { ...allocation.currentUsage };

    // Update story-specific usage
    if (usageUpdate.subagents !== undefined) {
      allocation.currentUsage.subagents = usageUpdate.subagents;
    }

    if (usageUpdate.memoryMB !== undefined) {
      allocation.currentUsage.memoryMB = usageUpdate.memoryMB;
    }

    if (usageUpdate.cpu !== undefined) {
      allocation.currentUsage.cpu = usageUpdate.cpu;
    }

    // Update system-wide usage
    this.currentUsage.totalSubagents += allocation.currentUsage.subagents - oldUsage.subagents;
    this.currentUsage.totalMemory += allocation.currentUsage.memoryMB - oldUsage.memoryMB;
    this.currentUsage.totalCpu += allocation.currentUsage.cpu - oldUsage.cpu;

    // Ensure system usage doesn't go below zero
    this.currentUsage.totalSubagents = Math.max(0, this.currentUsage.totalSubagents);
    this.currentUsage.totalMemory = Math.max(0, this.currentUsage.totalMemory);
    this.currentUsage.totalCpu = Math.max(0, this.currentUsage.totalCpu);

    allocation.updatedAt = new Date();

    this.recordResourceEvent('usage_updated', {
      storyId,
      oldUsage,
      newUsage: allocation.currentUsage,
      systemUsage: this.currentUsage,
    });
  }

  async updatePerformanceMetrics(storyId, metrics) {
    const existingMetrics = this.performanceMetrics.get(storyId) || {
      averageTaskDuration: 0,
      queueLength: 0,
      resourceUtilization: 0,
      samples: 0,
    };

    // Update metrics with exponential moving average
    const alpha = 0.3; // Smoothing factor

    const updatedMetrics = {
      averageTaskDuration:
        alpha * metrics.averageTaskDuration + (1 - alpha) * existingMetrics.averageTaskDuration,
      queueLength: metrics.queueLength,
      resourceUtilization:
        alpha * metrics.resourceUtilization + (1 - alpha) * existingMetrics.resourceUtilization,
      samples: existingMetrics.samples + 1,
      lastUpdated: new Date(),
    };

    this.performanceMetrics.set(storyId, updatedMetrics);

    // Check if resource adjustment is needed
    if (this.shouldAdjustResources(storyId, updatedMetrics)) {
      return await this.adjustResources(storyId);
    }

    return { adjusted: false };
  }

  shouldAdjustResources(storyId, metrics) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) return false;

    // Criteria for resource adjustment
    const highUtilization = metrics.resourceUtilization > 85;
    const longQueues = metrics.queueLength > 5;
    const slowTasks = metrics.averageTaskDuration > 4;

    return (highUtilization && longQueues) || slowTasks;
  }

  async adjustResources(storyId) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    const metrics = this.performanceMetrics.get(storyId);
    const availableResources = this.getAvailableResources();

    const adjustments = [];
    let adjusted = false;

    // Increase subagent allocation if needed and possible
    if (metrics.resourceUtilization > 85 && availableResources.subagents > 0) {
      const increase = Math.min(2, availableResources.subagents);
      allocation.finalAllocation.maxSubagents += increase;
      adjustments.push(`Increased max subagents by ${increase}`);
      adjusted = true;
    }

    // Increase memory if tasks are slow
    if (metrics.averageTaskDuration > 4 && availableResources.memoryMB > 500) {
      const currentMemoryMB = this.parseMemoryToMB(allocation.finalAllocation.memoryLimit);
      const increaseMemoryMB = Math.min(1000, availableResources.memoryMB);
      const newMemoryMB = currentMemoryMB + increaseMemoryMB;
      allocation.finalAllocation.memoryLimit = this.formatMemory(newMemoryMB);
      adjustments.push(`Increased memory allocation by ${this.formatMemory(increaseMemoryMB)}`);
      adjusted = true;
    }

    // Increase CPU shares if queue is long
    if (metrics.queueLength > 5 && availableResources.cpu > 200) {
      const increase = Math.min(400, availableResources.cpu);
      allocation.finalAllocation.cpuShares += increase;
      adjustments.push(`Increased CPU shares by ${increase}`);
      adjusted = true;
    }

    if (adjusted) {
      allocation.adjustedAt = new Date();
      allocation.adjustmentReason = `Performance metrics: utilization=${metrics.resourceUtilization}%, queue=${metrics.queueLength}, avgDuration=${metrics.averageTaskDuration}h`;

      this.recordResourceEvent('resources_adjusted', {
        storyId,
        adjustments,
        newAllocation: allocation.finalAllocation,
        metrics,
      });
    }

    return {
      adjusted,
      changes: adjustments,
      newLimits: allocation.finalAllocation,
    };
  }

  getCurrentLimits(storyId) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    return allocation.finalAllocation;
  }

  getOriginalLimits(storyId) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    return allocation.originalAllocation;
  }

  async deallocateResources(storyId) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    // Update system usage
    this.currentUsage.totalSubagents -= allocation.currentUsage.subagents;
    this.currentUsage.totalMemory -= allocation.currentUsage.memoryMB;
    this.currentUsage.totalCpu -= allocation.currentUsage.cpu;

    // Ensure system usage doesn't go below zero
    this.currentUsage.totalSubagents = Math.max(0, this.currentUsage.totalSubagents);
    this.currentUsage.totalMemory = Math.max(0, this.currentUsage.totalMemory);
    this.currentUsage.totalCpu = Math.max(0, this.currentUsage.totalCpu);

    // Remove allocations
    this.storyAllocations.delete(storyId);
    this.performanceMetrics.delete(storyId);

    this.recordResourceEvent('resources_deallocated', {
      storyId,
      deallocatedAt: new Date(),
    });
  }

  async getEfficiencyMetrics(storyId) {
    const allocation = this.storyAllocations.get(storyId);
    if (!allocation) {
      throw new Error(`No allocation found for story ${storyId}`);
    }

    const metrics = this.performanceMetrics.get(storyId);
    if (!metrics) {
      throw new Error(`No performance metrics found for story ${storyId}`);
    }

    const totalDuration = allocation.deallocatedAt
      ? allocation.deallocatedAt - allocation.allocatedAt
      : Date.now() - allocation.allocatedAt;

    const resourceUtilizationAverage = metrics.resourceUtilization;

    // Calculate parallel efficiency (simplified)
    const maxPossibleSubagents = allocation.originalAllocation.maxSubagents;
    const actualAverageSubagents = allocation.currentUsage.subagents;
    const parallelizationFactor =
      maxPossibleSubagents > 0 ? actualAverageSubagents / maxPossibleSubagents : 0;

    // Subagent efficiency based on task completion rate
    const subagentEfficiency =
      metrics.averageTaskDuration > 0
        ? Math.min(100, (2 / metrics.averageTaskDuration) * 100) // Assume 2h is ideal task duration
        : 0;

    // Cost efficiency (resource usage vs. output)
    const costEfficiency =
      resourceUtilizationAverage > 0
        ? (subagentEfficiency * parallelizationFactor) / (resourceUtilizationAverage / 100)
        : 0;

    return {
      storyId,
      totalDuration: Math.round((totalDuration / (1000 * 60 * 60)) * 100) / 100, // hours
      resourceUtilizationAverage: Math.round(resourceUtilizationAverage * 100) / 100,
      subagentEfficiency: Math.round(subagentEfficiency * 100) / 100,
      parallelizationFactor: Math.round(parallelizationFactor * 100) / 100,
      costEfficiency: Math.round(costEfficiency * 100) / 100,
    };
  }

  setSystemLimits(limits) {
    this.systemLimits = {
      ...this.systemLimits,
      ...limits,
    };

    this.recordResourceEvent('system_limits_updated', {
      newLimits: this.systemLimits,
    });
  }

  getSystemLimits() {
    return { ...this.systemLimits };
  }

  getSystemUsage() {
    const systemMaxMemoryMB = this.parseMemoryToMB(this.systemLimits.maxTotalMemory);

    return {
      current: {
        subagents: this.currentUsage.totalSubagents,
        memory: this.formatMemory(this.currentUsage.totalMemory),
        cpu: this.currentUsage.totalCpu,
      },
      limits: this.systemLimits,
      utilization: {
        subagents: (this.currentUsage.totalSubagents / this.systemLimits.maxTotalSubagents) * 100,
        memory: (this.currentUsage.totalMemory / systemMaxMemoryMB) * 100,
        cpu: (this.currentUsage.totalCpu / this.systemLimits.maxTotalCpu) * 100,
      },
    };
  }

  recordResourceEvent(eventType, eventData) {
    const event = {
      timestamp: new Date(),
      type: eventType,
      data: eventData,
    };

    this.resourceHistory.push(event);

    // Keep only last 1000 events
    if (this.resourceHistory.length > 1000) {
      this.resourceHistory.shift();
    }
  }

  getResourceHistory(storyId = null, limit = 100) {
    let history = this.resourceHistory;

    if (storyId) {
      history = history.filter((event) => event.data.storyId === storyId);
    }

    return history.slice(-limit);
  }

  async cleanup() {
    // Deallocate all story resources
    const storyIds = [...this.storyAllocations.keys()];
    for (const storyId of storyIds) {
      try {
        await this.deallocateResources(storyId);
      } catch (error) {
        console.error(`Failed to deallocate resources for story ${storyId}:`, error.message);
      }
    }

    // Clear all data
    this.storyAllocations.clear();
    this.performanceMetrics.clear();
    this.resourceHistory = [];
    this.currentUsage = {
      totalSubagents: 0,
      totalMemory: 0,
      totalCpu: 0,
    };
  }
}

export default ResourceManager;
