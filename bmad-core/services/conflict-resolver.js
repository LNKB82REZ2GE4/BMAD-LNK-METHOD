import crypto from 'node:crypto';

class ConflictResolver {
  constructor() {
    this.fileLocks = new Map(); // filePath -> lockData
    this.lockQueues = new Map(); // filePath -> queue of waiting requests
    this.conflictLog = [];
    this.mergePolicies = new Map();
    this.backupDirectory = '/tmp/claude/backups';
    this.maxQueueSize = 10;

    this.setupDefaultMergePolicies();
  }

  setupDefaultMergePolicies() {
    // Default merge policies for different file types
    this.mergePolicies.set('.js', {
      canSmartMerge: true,
      conflictPatterns: ['function ', 'class ', 'const ', 'let ', 'var '],
      safeAreas: ['comments', 'imports', 'exports'],
    });

    this.mergePolicies.set('.json', {
      canSmartMerge: true,
      conflictPatterns: ['{', '}', '[', ']'],
      safeAreas: [],
    });

    this.mergePolicies.set('.md', {
      canSmartMerge: true,
      conflictPatterns: ['#', '##', '###'],
      safeAreas: ['code blocks', 'tables'],
    });

    this.mergePolicies.set('default', {
      canSmartMerge: false,
      conflictPatterns: [],
      safeAreas: [],
    });
  }

  async resolve(request) {
    this.validateConflictRequest(request);

    const { filePath, requestingSubagent, modificationType, smartMergePossible } = request;

    // Check if file is currently locked
    const lockData = this.fileLocks.get(filePath);

    if (!lockData) {
      // File is not locked, grant access
      return this.grantFileLock(filePath, requestingSubagent, modificationType);
    }

    // File is locked by another subagent
    if (lockData.subagentId === requestingSubagent) {
      // Same subagent already has the lock
      return {
        resolution: 'granted',
        fileLock: requestingSubagent,
        queuePosition: 'N/A',
        manualInterventionRequired: false,
      };
    }

    // Check for conflict type
    const conflictType = this.analyzeConflictType(modificationType, lockData.modificationType);

    if (conflictType === 'incompatible') {
      // Incompatible operations (e.g., modify vs delete)
      this.logConflict({
        filePath,
        conflictType: 'modify_vs_delete',
        requestingSubagent,
        lockHolder: lockData.subagentId,
        requiresManualIntervention: true,
      });

      return {
        resolution: 'manual_required',
        fileLock: lockData.subagentId,
        queuePosition: 'N/A',
        manualInterventionRequired: true,
      };
    }

    if (smartMergePossible && this.canAttemptSmartMerge(filePath, modificationType)) {
      // Attempt smart merge
      return {
        resolution: 'merge_required',
        fileLock: lockData.subagentId,
        queuePosition: 'N/A',
        manualInterventionRequired: false,
      };
    }

    // Queue the request
    return this.queueRequest(filePath, requestingSubagent, modificationType);
  }

  validateConflictRequest(request) {
    if (!request.filePath) {
      throw new Error('File path is required');
    }

    if (!request.requestingSubagent) {
      throw new Error('Requesting subagent ID is required');
    }

    const validModifications = ['create', 'update', 'delete'];
    if (!validModifications.includes(request.modificationType)) {
      throw new Error(`Modification type must be one of: ${validModifications.join(', ')}`);
    }

    if (typeof request.smartMergePossible !== 'boolean') {
      throw new TypeError('Smart merge possible flag must be a boolean');
    }
  }

  grantFileLock(filePath, subagentId, modificationType) {
    const lockData = {
      subagentId,
      modificationType,
      lockedAt: new Date(),
      lockId: this.generateLockId(),
    };

    this.fileLocks.set(filePath, lockData);

    this.logConflict({
      filePath,
      conflictType: 'lock_granted',
      requestingSubagent: subagentId,
      lockHolder: subagentId,
      requiresManualIntervention: false,
    });

    return {
      resolution: 'granted',
      fileLock: subagentId,
      queuePosition: 'N/A',
      manualInterventionRequired: false,
    };
  }

  analyzeConflictType(requestedOperation, currentOperation) {
    const incompatiblePairs = [
      ['delete', 'update'],
      ['delete', 'create'],
      ['update', 'delete'],
    ];

    for (const [op1, op2] of incompatiblePairs) {
      if (
        (requestedOperation === op1 && currentOperation === op2) ||
        (requestedOperation === op2 && currentOperation === op1)
      ) {
        return 'incompatible';
      }
    }

    return 'compatible';
  }

  canAttemptSmartMerge(filePath, modificationType) {
    const fileExtension = this.getFileExtension(filePath);
    const policy = this.mergePolicies.get(fileExtension) || this.mergePolicies.get('default');

    return policy.canSmartMerge && modificationType === 'update';
  }

  getFileExtension(filePath) {
    const lastDot = filePath.lastIndexOf('.');
    if (lastDot === -1) return '';
    return filePath.slice(Math.max(0, lastDot));
  }

  queueRequest(filePath, subagentId, modificationType) {
    let queue = this.lockQueues.get(filePath);
    if (!queue) {
      queue = [];
      this.lockQueues.set(filePath, queue);
    }

    if (queue.length >= this.maxQueueSize) {
      throw new Error(`File lock queue for ${filePath} is full`);
    }

    const queueEntry = {
      subagentId,
      modificationType,
      queuedAt: new Date(),
      requestId: this.generateRequestId(),
    };

    queue.push(queueEntry);

    this.logConflict({
      filePath,
      conflictType: 'queued',
      requestingSubagent: subagentId,
      lockHolder: this.fileLocks.get(filePath)?.subagentId,
      requiresManualIntervention: false,
    });

    return {
      resolution: 'queued',
      fileLock: this.fileLocks.get(filePath)?.subagentId,
      queuePosition: queue.length,
      manualInterventionRequired: false,
    };
  }

  async releaseFile(request) {
    const { filePath, subagentId } = request;

    const lockData = this.fileLocks.get(filePath);
    if (!lockData || lockData.subagentId !== subagentId) {
      throw new Error(`File ${filePath} is not locked by ${subagentId}`);
    }

    // Create backup before changes
    await this.createBackup({ filePath, subagentId });

    // Release the lock
    this.fileLocks.delete(filePath);

    // Process the queue
    const queue = this.lockQueues.get(filePath);
    if (queue && queue.length > 0) {
      const nextRequest = queue.shift();
      this.grantFileLock(filePath, nextRequest.subagentId, nextRequest.modificationType);
    }

    this.logConflict({
      filePath,
      conflictType: 'lock_released',
      requestingSubagent: subagentId,
      lockHolder: null,
      requiresManualIntervention: false,
    });
  }

  async processQueue(filePath) {
    const queue = this.lockQueues.get(filePath);
    if (!queue || queue.length === 0) {
      return { message: 'No pending requests' };
    }

    const nextRequest = queue.shift();
    this.grantFileLock(filePath, nextRequest.subagentId, nextRequest.modificationType);

    const newQueuePositions = queue.map((entry, index) => ({
      subagentId: entry.subagentId,
      position: index + 1,
    }));

    return {
      grantedTo: nextRequest.subagentId,
      newQueuePositions,
    };
  }

  async createBackup(request) {
    const { filePath, subagentId } = request;

    const timestamp = Date.now();
    const backupPath = `${filePath}.backup.${timestamp}`;

    // Simulate backup creation (in real implementation, would copy actual file)
    const checksumBefore = this.generateChecksum(filePath + 'content_placeholder');

    return {
      backupPath,
      checksumBefore,
      createdAt: new Date(),
      createdBy: subagentId,
    };
  }

  async processPendingMerge(request) {
    const { filePath, requestingSubagent, proposedChanges } = request;

    try {
      // Simulate smart merge logic
      const mergeResult = await this.performSmartMerge(filePath, proposedChanges);

      if (mergeResult.success) {
        // Grant lock to requesting subagent
        this.grantFileLock(filePath, requestingSubagent, 'update');
      }

      return mergeResult;
    } catch (error) {
      this.logConflict({
        filePath,
        conflictType: 'merge_failed',
        requestingSubagent,
        error: error.message,
        requiresManualIntervention: true,
      });

      throw error;
    }
  }

  async performSmartMerge(filePath, proposedChanges) {
    // Simulate smart merge implementation
    const fileExtension = this.getFileExtension(filePath);
    const policy = this.mergePolicies.get(fileExtension) || this.mergePolicies.get('default');

    if (!policy.canSmartMerge) {
      return {
        success: false,
        conflicts: ['File type does not support smart merge'],
        mergedContent: null,
      };
    }

    // Simulate successful merge
    const baseContent = this.getSimulatedFileContent(filePath);
    const mergedContent = this.applyChanges(baseContent, proposedChanges);

    const conflicts = this.detectConflicts(baseContent, mergedContent, policy);

    return {
      success: conflicts.length === 0,
      conflicts,
      mergedContent,
      integrityCheck: this.performIntegrityCheck(mergedContent, fileExtension),
    };
  }

  getSimulatedFileContent(filePath) {
    // Simulate existing file content based on file type
    const extension = this.getFileExtension(filePath);

    switch (extension) {
      case '.js': {
        return 'const existingFunction = () => { return "existing"; };\n';
      }
      case '.json': {
        return '{\n  "existing": "config"\n}\n';
      }
      case '.md': {
        return '# Existing Documentation\n\nExisting content.\n';
      }
      default: {
        return 'existing content\n';
      }
    }
  }

  applyChanges(baseContent, proposedChanges) {
    let content = baseContent;

    // Apply proposed changes
    if (proposedChanges.linesAdded) {
      for (const line of proposedChanges.linesAdded) {
        content += line + '\n';
      }
    }

    if (proposedChanges.linesModified) {
      // Simulate line modifications
      for (const modification of proposedChanges.linesModified) {
        content = content.replace(modification.from, modification.to);
      }
    }

    if (proposedChanges.linesDeleted) {
      // Simulate line deletions
      for (const line of proposedChanges.linesDeleted) {
        content = content.replace(line + '\n', '');
      }
    }

    return content;
  }

  detectConflicts(baseContent, mergedContent, policy) {
    const conflicts = [];

    // Check for syntax conflicts based on file type
    if (policy.conflictPatterns) {
      for (const pattern of policy.conflictPatterns) {
        const baseCount = (baseContent.match(new RegExp(pattern, 'g')) || []).length;
        const mergedCount = (mergedContent.match(new RegExp(pattern, 'g')) || []).length;

        if (mergedCount < baseCount) {
          conflicts.push(`Potential structural conflict with pattern: ${pattern}`);
        }
      }
    }

    return conflicts;
  }

  performIntegrityCheck(content, fileExtension) {
    const checksum = this.generateChecksum(content);

    let passed = true;
    const issues = [];

    try {
      switch (fileExtension) {
        case '.json': {
          JSON.parse(content);
          break;
        }
        case '.js': {
          // Basic syntax check simulation
          if (content.includes('function') && !content.includes('(')) {
            issues.push('Potential syntax error in function definition');
            passed = false;
          }
          break;
        }
        default: {
          // No specific integrity checks for other file types
          break;
        }
      }
    } catch (error) {
      passed = false;
      issues.push(error.message);
    }

    return {
      passed,
      checksumAfter: checksum,
      issues,
    };
  }

  generateChecksum(content) {
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  generateLockId() {
    return `lock_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  generateRequestId() {
    return `req_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  logConflict(conflictData) {
    const logEntry = {
      timestamp: new Date(),
      ...conflictData,
    };

    this.conflictLog.push(logEntry);

    // Keep only last 1000 entries
    if (this.conflictLog.length > 1000) {
      this.conflictLog.shift();
    }
  }

  getConflictLog(storyId = null, limit = 100) {
    let logs = this.conflictLog;

    if (storyId) {
      logs = logs.filter((entry) => entry.storyId === storyId);
    }

    return logs.slice(-limit);
  }

  getFileLocks() {
    const locks = [];
    for (const [filePath, lockData] of this.fileLocks) {
      locks.push({
        filePath,
        ...lockData,
      });
    }
    return locks;
  }

  getQueueStatus(filePath = null) {
    if (filePath) {
      const queue = this.lockQueues.get(filePath) || [];
      return {
        filePath,
        queueLength: queue.length,
        queue: queue.map((entry, index) => ({
          position: index + 1,
          subagentId: entry.subagentId,
          queuedAt: entry.queuedAt,
        })),
      };
    }

    const allQueues = {};
    for (const [path, queue] of this.lockQueues) {
      allQueues[path] = {
        queueLength: queue.length,
        oldestRequest: queue.length > 0 ? queue[0].queuedAt : null,
      };
    }

    return allQueues;
  }

  detectPotentialDeadlock() {
    // Simple deadlock detection based on circular wait conditions
    const waitingFor = new Map(); // subagent -> file they're waiting for
    const holdingFiles = new Map(); // subagent -> files they're holding

    // Build wait-for and holding maps
    for (const [filePath, lockData] of this.fileLocks) {
      let holders = holdingFiles.get(lockData.subagentId);
      if (!holders) {
        holders = [];
        holdingFiles.set(lockData.subagentId, holders);
      }
      holders.push(filePath);
    }

    for (const [filePath, queue] of this.lockQueues) {
      for (const entry of queue) {
        waitingFor.set(entry.subagentId, filePath);
      }
    }

    // Check for circular dependencies
    const deadlocks = [];
    for (const [waitingSubagent, waitingFile] of waitingFor) {
      const fileOwner = this.fileLocks.get(waitingFile)?.subagentId;
      if (fileOwner) {
        const ownerWaitingFile = waitingFor.get(fileOwner);
        if (ownerWaitingFile) {
          const ownerWaitingFileOwner = this.fileLocks.get(ownerWaitingFile)?.subagentId;
          if (ownerWaitingFileOwner === waitingSubagent) {
            deadlocks.push({
              cycle: [waitingSubagent, fileOwner],
              files: [waitingFile, ownerWaitingFile],
            });
          }
        }
      }
    }

    return deadlocks;
  }

  getStatistics() {
    const totalRequests = this.conflictLog.length;
    const grantedRequests = this.conflictLog.filter(
      (entry) => entry.conflictType === 'lock_granted',
    ).length;
    const queuedRequests = this.conflictLog.filter(
      (entry) => entry.conflictType === 'queued',
    ).length;
    const manualInterventions = this.conflictLog.filter(
      (entry) => entry.requiresManualIntervention,
    ).length;

    const currentLocks = this.fileLocks.size;
    const totalQueueLength = [...this.lockQueues.values()].reduce(
      (sum, queue) => sum + queue.length,
      0,
    );

    return {
      totalRequests,
      grantedRequests,
      queuedRequests,
      manualInterventions,
      currentLocks,
      totalQueueLength,
      averageQueueLength: this.lockQueues.size > 0 ? totalQueueLength / this.lockQueues.size : 0,
      conflictRate: totalRequests > 0 ? (queuedRequests / totalRequests) * 100 : 0,
    };
  }

  cleanup() {
    this.fileLocks.clear();
    this.lockQueues.clear();
    this.conflictLog = [];
  }
}

export default ConflictResolver;
