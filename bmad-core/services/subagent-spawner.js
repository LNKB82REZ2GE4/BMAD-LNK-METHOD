import axios from 'axios';
import Subagent from '../models/subagent.js';

class SubagentSpawner {
  constructor() {
    this.activeSubagents = new Map();
    this.resourceLimits = {
      maxTotalSubagents: 20,
      maxPerStory: 10,
      maxMemory: '16GB',
      maxCpu: 4000,
    };
    this.currentResourceUsage = {
      totalSubagents: 0,
      totalMemory: 0,
      totalCpu: 0,
    };
    this.claudeCodeApiEndpoint = process.env.CLAUDE_CODE_API_ENDPOINT || 'http://localhost:8080';
    this.subagentCounter = 0;
  }

  async spawn(request) {
    this.validateSpawnRequest(request);

    const { subagentType, storyId, capabilitiesRequired, workItemId } = request;

    // Check resource limits
    this.enforceResourceLimits(storyId);

    // Generate unique subagent ID
    const subagentId = this.generateSubagentId(subagentType);

    try {
      // Create subagent instance
      const subagent = new Subagent({
        id: subagentId,
        type: subagentType,
        status: 'available',
        capabilities: this.mapCapabilities(subagentType, capabilitiesRequired),
        resourceUsage: this.allocateResources(subagentType),
      });

      // Initialize Claude Code subagent
      await this.initializeClaudeCodeSubagent(subagent, storyId, workItemId);

      // Register subagent
      this.activeSubagents.set(subagentId, subagent);
      this.updateResourceUsage();

      return {
        subagentId: subagent.id,
        type: subagent.type,
        status: subagent.status,
        capabilities: subagent.capabilities,
        resourceAllocation: {
          cpu: subagent.resourceUsage.cpu,
          memory: subagent.resourceUsage.memory,
        },
      };
    } catch (error) {
      throw new Error(`Failed to spawn subagent: ${error.message}`);
    }
  }

  validateSpawnRequest(request) {
    if (!request.subagentType) {
      throw new Error('Subagent type is required');
    }

    const validTypes = ['general-purpose', 'statusline-setup', 'output-style-setup'];
    if (!validTypes.includes(request.subagentType)) {
      throw new Error(`Unknown subagent type: ${request.subagentType}`);
    }

    if (!request.storyId) {
      throw new Error('Story ID is required');
    }

    if (!Array.isArray(request.capabilitiesRequired) || request.capabilitiesRequired.length === 0) {
      throw new Error('Capabilities required must be a non-empty array');
    }
  }

  enforceResourceLimits(storyId) {
    // Check total subagent limit
    if (this.currentResourceUsage.totalSubagents >= this.resourceLimits.maxTotalSubagents) {
      throw new Error('Cannot spawn subagent: resource limit reached');
    }

    // Check per-story limit
    const storySubagents = [...this.activeSubagents.values()].filter(
      (subagent) => subagent.storyId === storyId,
    );

    if (storySubagents.length >= this.resourceLimits.maxPerStory) {
      throw new Error(`Cannot spawn subagent: story ${storyId} has reached maximum subagent limit`);
    }
  }

  generateSubagentId(subagentType) {
    this.subagentCounter++;
    const typePrefix = {
      'general-purpose': 'sa_general',
      'statusline-setup': 'sa_statusline',
      'output-style-setup': 'sa_output',
    };

    const prefix = typePrefix[subagentType] || 'sa_unknown';
    const timestamp = Date.now().toString(36);
    const counter = this.subagentCounter.toString().padStart(3, '0');

    return `${prefix}_${timestamp}_${counter}`;
  }

  mapCapabilities(subagentType, requestedCapabilities) {
    const typeCapabilities = {
      'general-purpose': ['code', 'test', 'documentation', 'analysis', 'refactor'],
      'statusline-setup': ['configuration', 'setup', 'statusline'],
      'output-style-setup': ['styling', 'configuration', 'output-formatting'],
    };

    const availableCapabilities = typeCapabilities[subagentType] || [];
    const mappedCapabilities = requestedCapabilities.filter((cap) =>
      availableCapabilities.includes(cap),
    );

    // Always include the base capabilities for the type
    const baseCapabilities = availableCapabilities.slice(0, 2);
    const allCapabilities = [...new Set([...baseCapabilities, ...mappedCapabilities])];

    return allCapabilities;
  }

  allocateResources(subagentType) {
    const resourceAllocation = {
      'general-purpose': { cpu: '200', memory: '1GB' },
      'statusline-setup': { cpu: '100', memory: '512MB' },
      'output-style-setup': { cpu: '100', memory: '512MB' },
    };

    return resourceAllocation[subagentType] || { cpu: '100', memory: '512MB' };
  }

  async initializeClaudeCodeSubagent(subagent, storyId, workItemId) {
    // In a real implementation, this would make actual API calls to Claude Code
    // For now, simulate the initialization
    try {
      subagent.lastInitializationPayload = {
        subagentId: subagent.id,
        type: subagent.type,
        capabilities: subagent.capabilities,
        storyId,
        workItemId,
        resourceLimits: subagent.resourceUsage,
      };

      // Simulate Claude Code API call
      if (process.env.NODE_ENV !== 'test') {
        // In real implementation: await this.callClaudeCodeAPI('/subagent/initialize', subagent.lastInitializationPayload);
      }

      subagent.lastActivity = new Date();
    } catch (error) {
      throw new Error(`Failed to initialize Claude Code subagent: ${error.message}`);
    }
  }

  async callClaudeCodeAPI(endpoint, payload) {
    try {
      const response = await axios.post(`${this.claudeCodeApiEndpoint}${endpoint}`, payload, {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10_000,
      });

      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(
          `Claude Code API error: ${error.response.status} - ${error.response.data?.message || 'Unknown error'}`,
        );
      } else if (error.request) {
        throw new Error('Claude Code API not reachable');
      } else {
        throw new Error(`Request setup error: ${error.message}`);
      }
    }
  }

  async terminate(subagentId) {
    const subagent = this.activeSubagents.get(subagentId);
    if (!subagent) {
      throw new Error(`Subagent ${subagentId} not found`);
    }

    try {
      // Terminate Claude Code subagent
      if (process.env.NODE_ENV !== 'test') {
        // await this.callClaudeCodeAPI(`/subagent/${subagentId}/terminate`, {});
      }

      // Update subagent status
      subagent.terminate();

      // Remove from active subagents
      this.activeSubagents.delete(subagentId);
      this.updateResourceUsage();
    } catch (error) {
      throw new Error(`Failed to terminate subagent ${subagentId}: ${error.message}`);
    }
  }

  async getStatus(subagentId) {
    const subagent = this.activeSubagents.get(subagentId);
    if (!subagent) {
      throw new Error(`Subagent ${subagentId} not found`);
    }

    return {
      id: subagent.id,
      type: subagent.type,
      status: subagent.status,
      currentWorkItem: subagent.currentWorkItem,
      lastActivity: subagent.lastActivity,
      resourceUsage: subagent.resourceUsage,
      performanceMetrics: subagent.getPerformanceMetrics(),
    };
  }

  async getAllSubagents(storyId = null) {
    let subagents = [...this.activeSubagents.values()];

    if (storyId) {
      subagents = subagents.filter((subagent) => subagent.storyId === storyId);
    }

    return subagents.map((subagent) => ({
      id: subagent.id,
      type: subagent.type,
      status: subagent.status,
      capabilities: subagent.capabilities,
      currentWorkItem: subagent.currentWorkItem,
      lastActivity: subagent.lastActivity,
    }));
  }

  updateResourceUsage() {
    this.currentResourceUsage.totalSubagents = this.activeSubagents.size;

    let totalMemory = 0;
    let totalCpu = 0;

    for (const subagent of this.activeSubagents.values()) {
      // Parse memory usage (e.g., "1GB" -> 1000MB)
      const memoryStr = subagent.resourceUsage.memory;
      const memoryValue = Number.parseFloat(memoryStr);
      const memoryUnit = memoryStr.replaceAll(/[\d.]/g, '').toLowerCase();

      totalMemory += memoryUnit.includes('gb') ? memoryValue * 1000 : memoryValue;

      // Parse CPU usage
      const cpuStr = subagent.resourceUsage.cpu;
      const cpuValue = Number.parseInt(cpuStr, 10);
      totalCpu += cpuValue;
    }

    this.currentResourceUsage.totalMemory = totalMemory;
    this.currentResourceUsage.totalCpu = totalCpu;
  }

  getResourceUsage() {
    return {
      current: this.currentResourceUsage,
      limits: this.resourceLimits,
      utilization: {
        subagents:
          (this.currentResourceUsage.totalSubagents / this.resourceLimits.maxTotalSubagents) * 100,
        memory:
          (this.currentResourceUsage.totalMemory /
            this.parseMemoryLimit(this.resourceLimits.maxMemory)) *
          100,
        cpu: (this.currentResourceUsage.totalCpu / this.resourceLimits.maxCpu) * 100,
      },
    };
  }

  parseMemoryLimit(memoryLimit) {
    const value = Number.parseFloat(memoryLimit);
    const unit = memoryLimit.replaceAll(/[\d.]/g, '').toLowerCase();

    if (unit.includes('gb')) {
      return value * 1000; // Convert to MB
    }
    return value;
  }

  setResourceLimits(limits) {
    this.resourceLimits = {
      ...this.resourceLimits,
      ...limits,
    };
  }

  async cleanup() {
    const subagentIds = [...this.activeSubagents.keys()];

    for (const subagentId of subagentIds) {
      try {
        await this.terminate(subagentId);
      } catch (error) {
        console.error(`Failed to terminate subagent ${subagentId} during cleanup:`, error.message);
      }
    }

    this.activeSubagents.clear();
    this.currentResourceUsage = {
      totalSubagents: 0,
      totalMemory: 0,
      totalCpu: 0,
    };
  }

  // Health check methods
  async healthCheck() {
    const healthStatus = {
      totalSubagents: this.activeSubagents.size,
      resourceUtilization: this.getResourceUsage().utilization,
      unhealthySubagents: [],
    };

    // Check each subagent's health
    for (const [id, subagent] of this.activeSubagents) {
      const lastActivityAge = Date.now() - subagent.lastActivity.getTime();
      const isStale = lastActivityAge > 30 * 60 * 1000; // 30 minutes

      if (isStale || subagent.status === 'failed') {
        healthStatus.unhealthySubagents.push({
          id,
          status: subagent.status,
          lastActivity: subagent.lastActivity,
          issue: isStale ? 'stale' : 'failed',
        });
      }
    }

    return healthStatus;
  }
}

export default SubagentSpawner;
