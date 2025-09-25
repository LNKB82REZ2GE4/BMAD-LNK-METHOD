import Story from '../models/story.js';
import CoordinationContext from '../models/coordination-context.js';
import StoryDecompositionService from '../services/story-decomposition.js';
import SubagentSpawner from '../services/subagent-spawner.js';
import WorkAssignmentService from '../services/work-assignment.js';
import ConflictResolver from '../services/conflict-resolver.js';
import ResourceManager from '../services/resource-manager.js';

class StoryCoordinator {
  constructor() {
    this.stories = new Map(); // storyId -> Story
    this.contexts = new Map(); // storyId -> CoordinationContext

    // Initialize services
    this.decompositionService = new StoryDecompositionService();
    this.subagentSpawner = new SubagentSpawner();
    this.workAssignmentService = new WorkAssignmentService();
    this.conflictResolver = new ConflictResolver();
    this.resourceManager = new ResourceManager();

    this.eventLog = [];
  }

  async startStory(request) {
    this.validateStoryStartRequest(request);

    const { storyId, title, description, complexity, resourceConstraints } = request;

    // Check if story already exists
    if (this.stories.has(storyId)) {
      throw new Error(`Story ${storyId} already in progress`);
    }

    // Validate complexity
    if (complexity < 1 || complexity > 10) {
      throw new Error(`Complexity must be 1-10, got ${complexity}`);
    }

    try {
      // Create story
      const story = new Story({
        id: storyId,
        title,
        description,
        complexity,
        resourceAllocation: resourceConstraints || {},
      });

      // Create coordination context
      const context = new CoordinationContext({
        storyId,
        resourceLimits: story.resourceAllocation,
      });

      // Allocate resources
      await this.resourceManager.allocateResources({
        storyId,
        complexity,
        customLimits: resourceConstraints,
      });

      // Store story and context
      this.stories.set(storyId, story);
      this.contexts.set(storyId, context);

      this.logEvent('story_started', {
        storyId,
        complexity,
        title,
      });

      const estimatedWorkItems = Math.max(2, Math.ceil(complexity / 2));

      return {
        storyId,
        status: story.status,
        coordinationContext: context.storyId,
        estimatedWorkItems,
      };
    } catch (error) {
      throw new Error(`Failed to start story: ${error.message}`);
    }
  }

  validateStoryStartRequest(request) {
    if (!request.storyId) {
      throw new Error('Story ID is required');
    }

    if (!request.title) {
      throw new Error('Story title is required');
    }

    if (!request.description) {
      throw new Error('Story description is required');
    }

    if (typeof request.complexity !== 'number') {
      throw new TypeError('Story complexity must be a number');
    }
  }

  async decomposeStory(request) {
    const { storyId, analysisDepth = 'shallow' } = request;

    const story = this.stories.get(storyId);
    if (!story) {
      throw new Error(`Story ${storyId} not found`);
    }

    if (story.decompositionResults) {
      throw new Error(`Story ${storyId} already decomposed`);
    }

    const context = this.contexts.get(storyId);

    try {
      // Decompose the story into work items
      const decompositionResults = await this.decompositionService.decompose(story, analysisDepth);

      // Add work items to coordination context
      for (const workItem of story.workItems) {
        context.addWorkItem(workItem);
      }

      // Update dependency graph in context
      if (story.decompositionResults?.dependencyGraph) {
        context.dependencyGraph = story.decompositionResults.dependencyGraph;
        context.validateDependencyGraph();
      }

      this.logEvent('story_decomposed', {
        storyId,
        workItemsCreated: decompositionResults.workItemsCreated,
        analysisDepth,
      });

      return decompositionResults;
    } catch (error) {
      throw new Error(`Unable to decompose story: ${error.message}`);
    }
  }

  async assignWorkItem(request) {
    const { workItemId, subagentId, context, deliverables, dependenciesMet } = request;

    const result = await this.workAssignmentService.assign({
      workItemId,
      subagentId,
      context,
      deliverables,
      dependenciesMet,
    });

    // Update coordination context
    const storyId = this.findStoryByWorkItem(workItemId);
    if (storyId) {
      const coordinationContext = this.contexts.get(storyId);
      coordinationContext.moveToInProgress(workItemId);

      this.logEvent('work_item_assigned', {
        storyId,
        workItemId,
        subagentId,
      });
    }

    return result;
  }

  async completeWorkItem(completionReport) {
    const { subagentId, workItemId, status, duration, deliverables, error } = completionReport;

    // Find the story containing this work item
    const storyId = this.findStoryByWorkItem(workItemId);
    if (!storyId) {
      throw new Error(`Work item ${workItemId} not found`);
    }

    const coordinationContext = this.contexts.get(storyId);

    // Validate authorization
    const assignment = this.workAssignmentService.getAssignment(workItemId);
    if (!assignment || assignment.subagentId !== subagentId) {
      throw new Error(`Subagent ${subagentId} not authorized to complete work item ${workItemId}`);
    }

    // Update work item status based on completion
    if (status === 'completed') {
      coordinationContext.completeWorkItem(workItemId, {
        duration,
        deliverables,
        completedBy: subagentId,
      });
      await this.workAssignmentService.completeAssignment(workItemId, deliverables);
    } else if (status === 'failed') {
      coordinationContext.failWorkItem(workItemId, error || 'Unknown error');
      await this.workAssignmentService.failAssignment(workItemId, { error });
    }

    // Update subagent status
    const subagent = this.subagentSpawner.activeSubagents.get(subagentId);
    if (subagent) {
      if (status === 'completed') {
        subagent.completeWork();
      } else {
        subagent.failWork(error);
      }
    }

    // Check for newly available work items
    const nextAvailableWork = this.findNextAvailableWork(storyId);

    // Count unlocked dependencies
    let dependenciesUnlocked = 0;
    if (status === 'completed' && coordinationContext.dependencyGraph) {
      const dependents = coordinationContext.dependencyGraph.getDependents(workItemId);
      dependenciesUnlocked = dependents.length;
    }

    this.logEvent('work_item_completed', {
      storyId,
      workItemId,
      subagentId,
      status,
      dependenciesUnlocked,
    });

    return {
      workItemId,
      statusUpdated: status,
      subagentStatus: 'available',
      dependenciesUnlocked,
      nextAvailableWork: nextAvailableWork || 'none',
    };
  }

  findStoryByWorkItem(workItemId) {
    for (const [storyId, story] of this.stories) {
      if (story.workItems.some((item) => item.id === workItemId)) {
        return storyId;
      }
    }
    return null;
  }

  findNextAvailableWork(storyId) {
    const context = this.contexts.get(storyId);
    if (!context || !context.dependencyGraph) {
      return null;
    }

    const completedWorkItems = context.completedWork.map((item) => item.id);
    const readyWorkItems = context.dependencyGraph.getReadyWorkItems(completedWorkItems);

    // Return first ready work item that's not already assigned
    for (const workItemId of readyWorkItems) {
      const assignment = this.workAssignmentService.getAssignment(workItemId);
      if (!assignment || assignment.status === 'pending') {
        return workItemId;
      }
    }

    return null;
  }

  async getStoryStatus(storyId) {
    const story = this.stories.get(storyId);
    if (!story) {
      throw new Error(`Story ${storyId} not found`);
    }

    const context = this.contexts.get(storyId);
    const progress = context.getProgress();
    const resourceUsage = context.getResourceUtilization();

    // Get active work items
    const activeWorkItems = [];
    for (const workItem of context.workQueue) {
      if (workItem.status === 'assigned' || workItem.status === 'in_progress') {
        const assignment = this.workAssignmentService.getAssignment(workItem.id);
        activeWorkItems.push({
          itemId: workItem.id,
          status: workItem.status,
          subagentId: assignment?.subagentId || 'unassigned',
          started: assignment?.assignedAt?.toISOString() || '',
          estimatedCompletion: assignment
            ? this.workAssignmentService.calculateEstimatedCompletion(
                workItem.id,
                assignment.subagentId,
              )
            : '',
          progress: `Working on ${workItem.type} task`,
        });
      }
    }

    // Get completed work items
    const completedWorkItems = context.completedWork.map((workItem) => ({
      itemId: workItem.id,
      duration: workItem.completionData?.duration || 0,
      deliverables: workItem.completionData?.deliverables?.summary || 'No deliverables recorded',
    }));

    return {
      storyId,
      overallStatus: story.status,
      progress: `${progress.completed}/${progress.total} (${progress.percentage}%)`,
      activeSubagents: context.activeSubagents.length,
      resourceUsage: `${resourceUsage.current}/${resourceUsage.max}`,
      activeWorkItems,
      completedWorkItems,
    };
  }

  async updateWorkItemProgress(workItemId, progressUpdate) {
    const storyId = this.findStoryByWorkItem(workItemId);
    if (!storyId) {
      throw new Error(`Work item ${workItemId} not found`);
    }

    const context = this.contexts.get(storyId);
    const workItem = context.workQueue.find((item) => item.id === workItemId);

    if (workItem) {
      workItem.status = progressUpdate.status;
      workItem.progress = progressUpdate.progress;
      context.updatedAt = new Date();

      this.logEvent('work_item_progress_updated', {
        storyId,
        workItemId,
        progress: progressUpdate.progress,
      });
    }
  }

  async getDependencyGraph(storyId) {
    const context = this.contexts.get(storyId);
    if (!context) {
      throw new Error(`Story ${storyId} not found`);
    }

    return context.dependencyGraph;
  }

  async completeStory(storyId) {
    const story = this.stories.get(storyId);
    if (!story) {
      throw new Error(`Story ${storyId} not found`);
    }

    const context = this.contexts.get(storyId);
    const progress = context.getProgress();

    if (progress.percentage < 100) {
      throw new Error(
        `Cannot complete story ${storyId}: ${progress.remaining} work items remaining`,
      );
    }

    // Complete the story
    story.complete();

    // Terminate all active subagents for this story
    const activeSubagents = [...context.activeSubagents];
    for (const subagentId of activeSubagents) {
      try {
        await this.subagentSpawner.terminate(subagentId);
        context.removeSubagent(subagentId);
      } catch (error) {
        console.error(`Failed to terminate subagent ${subagentId}:`, error.message);
      }
    }

    // Deallocate resources
    await this.resourceManager.deallocateResources(storyId);

    this.logEvent('story_completed', {
      storyId,
      completionTime: story.completionTime,
      totalWorkItems: progress.total,
    });

    return {
      storyId,
      status: story.status,
      completedAt: story.completionTime,
      totalWorkItems: progress.total,
      actualDuration: story.actualDuration,
    };
  }

  logEvent(eventType, eventData) {
    const event = {
      timestamp: new Date(),
      type: eventType,
      data: eventData,
    };

    this.eventLog.push(event);

    // Keep only last 1000 events
    if (this.eventLog.length > 1000) {
      this.eventLog.shift();
    }
  }

  getEventLog(storyId = null, limit = 50) {
    let events = this.eventLog;

    if (storyId) {
      events = events.filter((event) => event.data.storyId === storyId);
    }

    return events.slice(-limit);
  }

  async cleanup() {
    // Complete or fail all active stories
    for (const [storyId, story] of this.stories) {
      if (story.status === 'in_progress') {
        try {
          story.fail();
        } catch (error) {
          console.error(`Failed to fail story ${storyId} during cleanup:`, error.message);
        }
      }
    }

    // Cleanup all services
    await this.subagentSpawner.cleanup();
    await this.resourceManager.cleanup();
    this.workAssignmentService.cleanup();
    this.conflictResolver.cleanup();

    // Clear data
    this.stories.clear();
    this.contexts.clear();
    this.eventLog = [];
  }

  getStatistics() {
    const totalStories = this.stories.size;
    const completedStories = [...this.stories.values()].filter((story) =>
      story.isCompleted(),
    ).length;
    const activeStories = [...this.stories.values()].filter((story) => story.isInProgress()).length;
    const failedStories = [...this.stories.values()].filter((story) => story.isFailed()).length;

    const totalWorkItems = [...this.contexts.values()].reduce(
      (sum, context) => sum + context.progressMetrics.totalWorkItems,
      0,
    );

    const completedWorkItems = [...this.contexts.values()].reduce(
      (sum, context) => sum + context.progressMetrics.completedWorkItems,
      0,
    );

    const activeSubagents = [...this.contexts.values()].reduce(
      (sum, context) => sum + context.activeSubagents.length,
      0,
    );

    return {
      stories: {
        total: totalStories,
        completed: completedStories,
        active: activeStories,
        failed: failedStories,
      },
      workItems: {
        total: totalWorkItems,
        completed: completedWorkItems,
        completionRate: totalWorkItems > 0 ? (completedWorkItems / totalWorkItems) * 100 : 0,
      },
      resources: {
        activeSubagents,
        systemUsage: this.resourceManager.getSystemUsage(),
      },
      assignments: this.workAssignmentService.getAssignmentStatistics(),
      conflicts: this.conflictResolver.getStatistics(),
    };
  }
}

export default StoryCoordinator;
