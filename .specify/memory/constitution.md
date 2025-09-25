<!--
SYNC IMPACT REPORT
Version change: Initial constitution → 1.0.0
Added sections:
- Core Principles (5 principles established)
- Quality Assurance Standards
- Development Workflow Standards
- Governance structure
Templates requiring updates:
✅ plan-template.md - Constitution Check section references updated
✅ spec-template.md - Requirements validation aligned
✅ tasks-template.md - TDD and quality standards aligned
Follow-up TODOs: None - all placeholders resolved
-->

# BMad Method Constitution

## Core Principles

### I. Natural Language First (NON-NEGOTIABLE)

Everything in the BMad Method is expressed in natural language - agents, tasks, templates, and workflows are written in plain English. The framework itself contains no programming code, only natural language instructions. Templates are self-contained with embedded LLM processing directives, and all agents communicate through structured markdown documents.

**Rationale**: Natural language makes the system universally accessible, maintainable by non-programmers, and interpretable by any AI model without translation layers.

### II. Agent Context Efficiency (NON-NEGOTIABLE)

Development agents that work in IDEs MUST have minimal context overhead to maximize coding effectiveness. Every line of context counts - dev agents focus exclusively on coding, not documentation. Planning agents (PM, Architect, Analyst) used in web UI can have more complex tasks and dependencies as they're not context-constrained.

**Rationale**: IDE-based development agents need maximum context space for actual code understanding and generation. Context bloat directly reduces development effectiveness.

### III. Test-First Quality Assurance (NON-NEGOTIABLE)

All development follows strict TDD methodology: Tests written → User approved → Tests fail → Then implement. The Test Architect (QA agent) provides comprehensive quality gates throughout the development lifecycle using risk-based assessment and evidence-based validation. Quality gates are advisory but must be documented with clear PASS/CONCERNS/FAIL decisions.

**Rationale**: Test-first development prevents regressions, ensures requirements coverage, and maintains consistent quality standards across all development work.

### IV. Modular Resource System

Templates, tasks, checklists, and data files are modular components dynamically loaded by agents based on their dependencies. Agents declare only what they need through explicit dependency lists. Multiple small, focused files are preferred over large files with branching logic to minimize context overhead.

**Rationale**: Modular design allows precise context control, enables agent specialization, and prevents unnecessary context bloat while maintaining reusability.

### V. Planning-to-Development Workflow

BMad follows a structured two-phase approach: Planning phase (web UI with powerful models for PRD/Architecture creation) followed by Development phase (IDE-based with specialized SM/Dev/QA agents). The transition requires document sharding and explicit handoff between planning and development teams.

**Rationale**: Separates high-level strategic thinking from detailed implementation, optimizes tool usage for each phase, and ensures complete context transfer between phases.

## Quality Assurance Standards

### Risk-Based Testing Strategy

All features must be assessed for risk using the Test Architect's scoring system (Probability × Impact = 1-9 scale). High-risk features (score ≥6) require mandatory risk assessment and test design before development begins. Critical risks (score ≥9) trigger FAIL gates if inadequately tested.

### Test Quality Requirements

- No flaky tests - proper async handling and explicit waits only
- Stateless tests that run independently and in parallel
- Self-cleaning tests that manage their own test data
- Appropriate test levels: unit for logic, integration for interactions, E2E for journeys
- Clear assertions kept in tests, not buried in helper functions

### Quality Gate Process

The Test Architect enforces quality gates with deterministic rules:

- **PASS**: All critical requirements met, no blocking issues
- **CONCERNS**: Non-critical issues found, team review recommended
- **FAIL**: Critical issues requiring fixes (security risks, missing P0 tests)
- **WAIVED**: Issues acknowledged and explicitly accepted with documented reasoning

## Development Workflow Standards

### Story-Driven Development

Development follows the SM/Dev/QA cycle where the Scrum Master creates detailed stories containing complete implementation context, the Developer implements with full architectural guidance embedded in story files, and the Test Architect provides quality validation throughout.

### Documentation Requirements

All planning artifacts (PRD, Architecture) must be sharded into consumable pieces before development begins. Development agents automatically load project-specific documents defined in `devLoadAlwaysFiles` configuration. All documents follow the BMad Document Template specification using YAML format with clear separation between content and processing instructions.

### Expansion Pack Architecture

Domain-specific functionality beyond core software development must be implemented as expansion packs. Expansion packs cannot bloat dev agent contexts and must follow the same natural language, modular resource patterns as the core framework.

## Governance

### Amendment Process

Constitution amendments require documentation of the change, approval through the standard contribution process, and migration plan for affected templates and workflows. Version increments follow semantic versioning: MAJOR for backward incompatible changes, MINOR for new principles/sections, PATCH for clarifications and refinements.

### Compliance Review

All contributions must verify compliance with these principles. Dev agents must remain lean and focused on coding. Planning agents can have richer contexts for strategic work. The Test Architect's quality gates provide advisory authority but teams choose their quality standards.

### Template Consistency

Changes to core principles must be propagated to all dependent templates (spec-template.md, plan-template.md, tasks-template.md) to maintain consistency across the entire framework. The Constitution Check section in plan-template.md must reflect current principles.

**Version**: 1.0.0 | **Ratified**: 2025-01-25 | **Last Amended**: 2025-01-25
