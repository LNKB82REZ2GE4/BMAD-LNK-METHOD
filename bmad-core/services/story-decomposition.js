import Story from '../models/story.js';
import WorkItem from '../models/work-item.js';
import DependencyGraph from '../models/dependency-graph.js';

class StoryDecompositionService {
  constructor() {
    this.decompositionRules = new Map();
    this.loadDefaultRules();
  }

  loadDefaultRules() {
    // Default rules for different story types
    this.decompositionRules.set('authentication', {
      workTypes: ['code', 'test', 'documentation'],
      estimatedItems: 3,
      complexity: 5,
    });

    this.decompositionRules.set('crud-api', {
      workTypes: ['code', 'test', 'documentation'],
      estimatedItems: 4,
      complexity: 4,
    });

    this.decompositionRules.set('ui-component', {
      workTypes: ['code', 'test', 'documentation'],
      estimatedItems: 3,
      complexity: 3,
    });

    this.decompositionRules.set('integration', {
      workTypes: ['code', 'test', 'analysis', 'documentation'],
      estimatedItems: 5,
      complexity: 7,
    });
  }

  async decompose(story, analysisDepth = 'shallow') {
    if (!(story instanceof Story)) {
      throw new TypeError('Input must be a Story instance');
    }

    if (story.status !== 'planning') {
      throw new Error('Can only decompose stories in planning status');
    }

    if (!story.description || story.description.trim().length === 0) {
      throw new Error('Unable to decompose story: description is empty');
    }

    const decompositionResults = await this.performDecomposition(story, analysisDepth);

    // Create work items from decomposition
    const workItems = this.createWorkItems(decompositionResults);

    // Create dependency graph
    const dependencyGraph = this.createDependencyGraph(story.id, workItems);

    // Add work items to story
    for (const workItem of workItems) story.addWorkItem(workItem);

    // Set decomposition results on story
    story.decompose({
      workItemsCreated: workItems.length,
      parallelizationOpportunities: this.calculateParallelizationOpportunities(
        workItems,
        dependencyGraph,
      ),
      criticalPathDuration: this.calculateCriticalPathDuration(dependencyGraph),
      analysisDepth,
      dependencyGraph,
    });

    return {
      storyId: story.id,
      workItemsCreated: workItems.length,
      parallelizationOpportunities: this.calculateParallelizationOpportunities(
        workItems,
        dependencyGraph,
      ),
      criticalPathDuration: this.calculateCriticalPathDuration(dependencyGraph),
      workItems: workItems.map((item) => ({
        id: item.id,
        type: item.type,
        scope: item.scope,
        priority: item.priority,
        dependencies: item.dependencies,
        estimatedDuration: item.estimatedDuration,
      })),
    };
  }

  async performDecomposition(story, analysisDepth) {
    const storyType = this.identifyStoryType(story);
    const baseRules =
      this.decompositionRules.get(storyType) || this.getDefaultRules(story.complexity);

    const complexityMultiplier = Math.max(1, Math.floor(story.complexity / 3));
    const depthMultiplier = analysisDepth === 'deep' ? 1.5 : 1;

    const estimatedItems = Math.ceil(
      baseRules.estimatedItems * complexityMultiplier * depthMultiplier,
    );

    return {
      storyType,
      estimatedItems,
      workTypes: baseRules.workTypes,
      complexity: story.complexity,
      analysisDepth,
      dependencies: this.generateDependencies(estimatedItems, story.complexity),
    };
  }

  identifyStoryType(story) {
    const description = story.description.toLowerCase();
    const title = story.title.toLowerCase();
    const text = `${title} ${description}`;

    if (text.includes('authentication') || text.includes('login') || text.includes('auth')) {
      return 'authentication';
    }

    if (text.includes('api') || text.includes('endpoint') || text.includes('crud')) {
      return 'crud-api';
    }

    if (text.includes('component') || text.includes('ui') || text.includes('interface')) {
      return 'ui-component';
    }

    if (text.includes('integration') || text.includes('external') || text.includes('third-party')) {
      return 'integration';
    }

    return 'general';
  }

  getDefaultRules(complexity) {
    return {
      workTypes: ['code', 'test', 'documentation'],
      estimatedItems: Math.max(2, Math.ceil(complexity / 2)),
      complexity,
    };
  }

  createWorkItems(decompositionResults) {
    const workItems = [];
    const { estimatedItems, workTypes, complexity } = decompositionResults;

    // Generate work items based on decomposition results
    for (let i = 1; i <= estimatedItems; i++) {
      const workTypeIndex = (i - 1) % workTypes.length;
      const workType = workTypes[workTypeIndex];

      const workItem = new WorkItem({
        id: `WI-${String(i).padStart(3, '0')}`,
        type: workType,
        scope: this.generateWorkItemScope(workType, i),
        dependencies: this.getWorkItemDependencies(i),
        priority: this.calculatePriority(workType, i, complexity),
        estimatedDuration: this.estimateDuration(workType, complexity),
        context: this.generateWorkItemContext(workType, i),
        deliverables: this.generateDeliverables(workType),
      });

      workItems.push(workItem);
    }

    return workItems;
  }

  generateWorkItemScope(workType, index) {
    const scopeTemplates = {
      code: [
        'Implement core functionality',
        'Create service layer components',
        'Build API endpoints',
        'Develop business logic',
      ],
      test: [
        'Write unit tests',
        'Create integration tests',
        'Develop end-to-end tests',
        'Build test fixtures',
      ],
      documentation: [
        'Write API documentation',
        'Create user guides',
        'Document architecture',
        'Generate code documentation',
      ],
      analysis: [
        'Analyze requirements',
        'Research technical approaches',
        'Performance analysis',
        'Security review',
      ],
    };

    const templates = scopeTemplates[workType] || scopeTemplates.code;
    const templateIndex = (index - 1) % templates.length;

    return templates[templateIndex];
  }

  getWorkItemDependencies(itemIndex) {
    const dependencies = [];

    // Simple dependency rules:
    // - Tests depend on code
    // - Documentation comes after implementation
    // - Later items may depend on earlier ones

    if (itemIndex > 1 && itemIndex % 3 === 2) {
      // Test items
      const codeItemIndex = itemIndex - 1;
      dependencies.push(`WI-${String(codeItemIndex).padStart(3, '0')}`);
    }

    if (itemIndex > 3 && itemIndex % 4 === 0) {
      // Documentation items
      const codeItemIndex = itemIndex - 2;
      dependencies.push(`WI-${String(codeItemIndex).padStart(3, '0')}`);
    }

    return dependencies;
  }

  calculatePriority(workType, index, complexity) {
    const basePriority = {
      code: 8,
      test: 6,
      documentation: 4,
      analysis: 9,
    };

    let priority = basePriority[workType] || 5;

    // Adjust based on position and complexity
    if (index <= 3) priority += 1; // Early items get higher priority
    if (complexity >= 7) priority = Math.min(10, priority + 1);

    return Math.max(1, Math.min(10, priority));
  }

  estimateDuration(workType, complexity) {
    const baseDuration = {
      code: 4, // 4 hours
      test: 2, // 2 hours
      documentation: 1.5, // 1.5 hours
      analysis: 3, // 3 hours
    };

    const base = baseDuration[workType] || 2;
    const complexityMultiplier = 1 + (complexity - 5) * 0.2; // Scale with complexity

    return Math.max(0.5, Math.round(base * complexityMultiplier * 10) / 10);
  }

  generateWorkItemContext(workType, index) {
    const contextTemplates = {
      code: `Implement work item ${index} focusing on ${workType} deliverables`,
      test: `Create comprehensive tests for work item ${index}`,
      documentation: `Document the implementation for work item ${index}`,
      analysis: `Analyze and research requirements for work item ${index}`,
    };

    return contextTemplates[workType] || `Work item ${index} - ${workType}`;
  }

  generateDeliverables(workType) {
    const deliverableTemplates = {
      code: ['source code files', 'unit tests', 'configuration'],
      test: ['test files', 'test data', 'test reports'],
      documentation: ['technical documentation', 'user guides', 'API docs'],
      analysis: ['analysis report', 'recommendations', 'technical specifications'],
    };

    return deliverableTemplates[workType] || ['deliverable files'];
  }

  createDependencyGraph(storyId, workItems) {
    const nodes = workItems.map((item) => item.id);
    const edges = [];

    // Build edges from work item dependencies
    for (const workItem of workItems) {
      for (const depId of workItem.dependencies) {
        if (nodes.includes(depId)) {
          edges.push({
            prerequisite: depId,
            dependent: workItem.id,
          });
        }
      }
    }

    const graph = new DependencyGraph({
      storyId,
      nodes,
      edges,
    });

    // Add metadata for each node
    for (const workItem of workItems) {
      graph.nodeMetadata.set(workItem.id, {
        estimatedDuration: workItem.estimatedDuration,
        type: workItem.type,
        priority: workItem.priority,
      });
    }

    return graph;
  }

  generateDependencies(itemCount, complexity) {
    // Generate dependency relationships based on story complexity
    const dependencies = [];
    const dependencyDensity = Math.min(0.3, complexity / 20); // More complex = more dependencies

    for (let i = 2; i <= itemCount; i++) {
      if (Math.random() < dependencyDensity) {
        const dependsOn = Math.floor(Math.random() * (i - 1)) + 1;
        dependencies.push({
          dependent: i,
          prerequisite: dependsOn,
        });
      }
    }

    return dependencies;
  }

  calculateParallelizationOpportunities(workItems, dependencyGraph) {
    const opportunities = dependencyGraph.findParallelizationOpportunities();
    return opportunities.length;
  }

  calculateCriticalPathDuration(dependencyGraph) {
    const criticalPath = dependencyGraph.findCriticalPath();
    return criticalPath.duration;
  }

  validateDecomposition(story, workItems) {
    if (workItems.length === 0) {
      throw new Error('Decomposition must create at least one work item');
    }

    const totalEstimatedDuration = workItems.reduce((sum, item) => sum + item.estimatedDuration, 0);
    if (totalEstimatedDuration === 0) {
      throw new Error('Work items must have positive estimated duration');
    }

    // Check for unique IDs
    const ids = new Set(workItems.map((item) => item.id));
    if (ids.size !== workItems.length) {
      throw new Error('Work items must have unique IDs');
    }

    return true;
  }
}

export default StoryDecompositionService;
