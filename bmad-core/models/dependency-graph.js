class DependencyGraph {
  constructor({
    storyId,
    nodes = [],
    edges = [],
    criticalPath = [],
    parallelizationOpportunities = [],
  }) {
    this.validateConstructorArgs({ storyId, nodes, edges });

    this.storyId = storyId;
    this.nodes = nodes; // Array of work item IDs
    this.edges = edges; // Array of { prerequisite, dependent } objects
    this.criticalPath = criticalPath;
    this.parallelizationOpportunities = parallelizationOpportunities;
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.adjacencyList = new Map();
    this.reverseAdjacencyList = new Map();
    this.nodeMetadata = new Map();

    this.buildAdjacencyLists();
    this.validateAcyclicity();
  }

  validateConstructorArgs({ storyId, nodes, edges }) {
    if (!storyId || typeof storyId !== 'string') {
      throw new Error('Story ID must be a non-empty string');
    }

    if (!Array.isArray(nodes)) {
      throw new TypeError('Nodes must be an array');
    }

    if (!Array.isArray(edges)) {
      throw new TypeError('Edges must be an array');
    }

    // Validate that all edges reference valid nodes
    const nodeSet = new Set(nodes);
    for (const edge of edges) {
      if (!edge.prerequisite || !edge.dependent) {
        throw new Error('Each edge must have prerequisite and dependent properties');
      }

      if (!nodeSet.has(edge.prerequisite) || !nodeSet.has(edge.dependent)) {
        throw new Error(
          `Edge references non-existent node: ${edge.prerequisite} -> ${edge.dependent}`,
        );
      }
    }
  }

  buildAdjacencyLists() {
    // Initialize adjacency lists
    for (const node of this.nodes) {
      this.adjacencyList.set(node, []);
      this.reverseAdjacencyList.set(node, []);
    }

    // Build adjacency lists from edges
    for (const edge of this.edges) {
      this.adjacencyList.get(edge.prerequisite).push(edge.dependent);
      this.reverseAdjacencyList.get(edge.dependent).push(edge.prerequisite);
    }
  }

  addNode(nodeId, metadata = {}) {
    if (this.nodes.includes(nodeId)) {
      throw new Error(`Node ${nodeId} already exists`);
    }

    this.nodes.push(nodeId);
    this.adjacencyList.set(nodeId, []);
    this.reverseAdjacencyList.set(nodeId, []);
    this.nodeMetadata.set(nodeId, metadata);
    this.updatedAt = new Date();
  }

  removeNode(nodeId) {
    const index = this.nodes.indexOf(nodeId);
    if (index === -1) {
      throw new Error(`Node ${nodeId} does not exist`);
    }

    // Remove all edges involving this node
    this.edges = this.edges.filter(
      (edge) => edge.prerequisite !== nodeId && edge.dependent !== nodeId,
    );

    // Remove from nodes array
    this.nodes.splice(index, 1);

    // Remove from adjacency lists
    this.adjacencyList.delete(nodeId);
    this.reverseAdjacencyList.delete(nodeId);
    this.nodeMetadata.delete(nodeId);

    // Rebuild adjacency lists
    this.buildAdjacencyLists();
    this.updatedAt = new Date();
  }

  addEdge(prerequisite, dependent) {
    if (!this.nodes.includes(prerequisite) || !this.nodes.includes(dependent)) {
      throw new Error('Both prerequisite and dependent must be existing nodes');
    }

    // Check for duplicate edge
    const existingEdge = this.edges.find(
      (edge) => edge.prerequisite === prerequisite && edge.dependent === dependent,
    );
    if (existingEdge) {
      throw new Error(`Edge ${prerequisite} -> ${dependent} already exists`);
    }

    // Check that adding this edge won't create a cycle
    if (this.wouldCreateCycle(prerequisite, dependent)) {
      throw new Error(`Adding edge ${prerequisite} -> ${dependent} would create a cycle`);
    }

    this.edges.push({ prerequisite, dependent });
    this.adjacencyList.get(prerequisite).push(dependent);
    this.reverseAdjacencyList.get(dependent).push(prerequisite);
    this.updatedAt = new Date();
  }

  removeEdge(prerequisite, dependent) {
    const edgeIndex = this.edges.findIndex(
      (edge) => edge.prerequisite === prerequisite && edge.dependent === dependent,
    );

    if (edgeIndex === -1) {
      throw new Error(`Edge ${prerequisite} -> ${dependent} does not exist`);
    }

    this.edges.splice(edgeIndex, 1);

    // Remove from adjacency lists
    const dependents = this.adjacencyList.get(prerequisite);
    const dependentIndex = dependents.indexOf(dependent);
    if (dependentIndex !== -1) {
      dependents.splice(dependentIndex, 1);
    }

    const prerequisites = this.reverseAdjacencyList.get(dependent);
    const prerequisiteIndex = prerequisites.indexOf(prerequisite);
    if (prerequisiteIndex !== -1) {
      prerequisites.splice(prerequisiteIndex, 1);
    }

    this.updatedAt = new Date();
  }

  wouldCreateCycle(prerequisite, dependent) {
    // Check if there's already a path from dependent to prerequisite
    return this.hasPath(dependent, prerequisite);
  }

  hasPath(fromNode, toNode) {
    if (fromNode === toNode) return true;

    const visited = new Set();
    const stack = [fromNode];

    while (stack.length > 0) {
      const current = stack.pop();
      if (current === toNode) return true;

      if (visited.has(current)) continue;
      visited.add(current);

      const neighbors = this.adjacencyList.get(current) || [];
      stack.push(...neighbors);
    }

    return false;
  }

  validateAcyclicity() {
    const visited = new Set();
    const recursionStack = new Set();

    const hasCycle = (node) => {
      if (recursionStack.has(node)) return true;
      if (visited.has(node)) return false;

      visited.add(node);
      recursionStack.add(node);

      const neighbors = this.adjacencyList.get(node) || [];
      for (const neighbor of neighbors) {
        if (hasCycle(neighbor)) return true;
      }

      recursionStack.delete(node);
      return false;
    };

    for (const node of this.nodes) {
      if (hasCycle(node)) {
        throw new Error('Dependency graph contains cycles');
      }
    }

    return true;
  }

  getTopologicalOrder() {
    const inDegree = new Map();
    const queue = [];
    const result = [];

    // Initialize in-degrees
    for (const node of this.nodes) {
      inDegree.set(node, 0);
    }

    // Calculate in-degrees
    for (const edge of this.edges) {
      inDegree.set(edge.dependent, inDegree.get(edge.dependent) + 1);
    }

    // Find nodes with no dependencies
    for (const [node, degree] of inDegree.entries()) {
      if (degree === 0) {
        queue.push(node);
      }
    }

    // Process nodes in topological order
    while (queue.length > 0) {
      const current = queue.shift();
      result.push(current);

      const neighbors = this.adjacencyList.get(current) || [];
      for (const neighbor of neighbors) {
        inDegree.set(neighbor, inDegree.get(neighbor) - 1);
        if (inDegree.get(neighbor) === 0) {
          queue.push(neighbor);
        }
      }
    }

    if (result.length !== this.nodes.length) {
      throw new Error('Graph contains cycles');
    }

    return result;
  }

  findCriticalPath() {
    const topologicalOrder = this.getTopologicalOrder();
    const distances = new Map();
    const predecessors = new Map();

    // Initialize distances
    for (const node of this.nodes) {
      distances.set(node, 0);
      predecessors.set(node, null);
    }

    // Calculate longest paths (critical path)
    for (const node of topologicalOrder) {
      const neighbors = this.adjacencyList.get(node) || [];
      for (const neighbor of neighbors) {
        const nodeWeight = this.getNodeWeight(node);
        const newDistance = distances.get(node) + nodeWeight;

        if (newDistance > distances.get(neighbor)) {
          distances.set(neighbor, newDistance);
          predecessors.set(neighbor, node);
        }
      }
    }

    // Find the node with maximum distance
    let maxDistance = 0;
    let endNode = null;
    for (const [node, distance] of distances.entries()) {
      if (distance > maxDistance) {
        maxDistance = distance;
        endNode = node;
      }
    }

    // Reconstruct path
    const path = [];
    let current = endNode;
    while (current !== null) {
      path.unshift(current);
      current = predecessors.get(current);
    }

    this.criticalPath = path;
    return { path, duration: maxDistance };
  }

  getNodeWeight(nodeId) {
    const metadata = this.nodeMetadata.get(nodeId);
    return metadata?.estimatedDuration || 1; // Default weight of 1
  }

  findParallelizationOpportunities() {
    const opportunities = [];
    const processed = new Set();

    // Find independent work items that can run in parallel
    for (const node of this.nodes) {
      if (processed.has(node)) continue;

      const independentGroup = this.findIndependentGroup(node, processed);
      if (independentGroup.length > 1) {
        opportunities.push({
          workItems: independentGroup,
          estimatedSavings: this.calculateParallelSavings(independentGroup),
        });
      }
    }

    this.parallelizationOpportunities = opportunities;
    return opportunities;
  }

  findIndependentGroup(startNode, processed) {
    const group = [startNode];
    processed.add(startNode);

    const startDeps = this.reverseAdjacencyList.get(startNode) || [];

    // Find other nodes with same dependencies and no conflicts
    for (const node of this.nodes) {
      if (processed.has(node)) continue;

      const nodeDeps = this.reverseAdjacencyList.get(node) || [];

      // Check if they have the same dependencies and don't conflict
      const sameDependencies = this.arraysEqual(startDeps.sort(), nodeDeps.sort());
      const noConflicts = !this.hasConflicts(startNode, node);

      if (sameDependencies && noConflicts) {
        group.push(node);
        processed.add(node);
      }
    }

    return group;
  }

  arraysEqual(arr1, arr2) {
    return arr1.length === arr2.length && arr1.every((val, index) => val === arr2[index]);
  }

  hasConflicts() {
    // In a real implementation, this would check for resource conflicts
    // For now, assume no conflicts
    return false;
  }

  calculateParallelSavings(group) {
    const totalSequentialTime = group.reduce((sum, node) => {
      return sum + this.getNodeWeight(node);
    }, 0);

    const parallelTime = Math.max(...group.map((node) => this.getNodeWeight(node)));
    return totalSequentialTime - parallelTime;
  }

  getReadyWorkItems(completedItems = []) {
    const ready = [];
    const completedSet = new Set(completedItems);

    for (const node of this.nodes) {
      if (completedSet.has(node)) continue;

      const prerequisites = this.reverseAdjacencyList.get(node) || [];
      const allPrerequisitesMet = prerequisites.every((prereq) => completedSet.has(prereq));

      if (allPrerequisitesMet) {
        ready.push(node);
      }
    }

    return ready;
  }

  getDependents(nodeId) {
    return this.adjacencyList.get(nodeId) || [];
  }

  getPrerequisites(nodeId) {
    return this.reverseAdjacencyList.get(nodeId) || [];
  }

  toJSON() {
    return {
      storyId: this.storyId,
      nodes: this.nodes,
      edges: this.edges,
      criticalPath: this.criticalPath,
      parallelizationOpportunities: this.parallelizationOpportunities,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      nodeMetadata: [...this.nodeMetadata.entries()],
    };
  }

  static fromJSON(data) {
    const graph = new DependencyGraph({
      storyId: data.storyId,
      nodes: data.nodes || [],
      edges: data.edges || [],
      criticalPath: data.criticalPath || [],
      parallelizationOpportunities: data.parallelizationOpportunities || [],
    });

    if (data.nodeMetadata) {
      graph.nodeMetadata = new Map(data.nodeMetadata);
    }

    if (data.createdAt) graph.createdAt = new Date(data.createdAt);
    if (data.updatedAt) graph.updatedAt = new Date(data.updatedAt);

    return graph;
  }
}

export default DependencyGraph;
