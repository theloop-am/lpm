# Architecture

`lpm` is the LOOP Project Management CLI for the Action contour (`PPM / BPM`). It treats
**Plane Enterprise** as the operational system of record for live work items, while giving humans
and AI agents a local, Git-friendly YAML workbench, a profiled LOOP linter, and a dependency-graph
engine.

## Core Design Principles

1. **Flexible entry points:** teams may plan batches via `work/*.yaml`, create items in Plane UI,
   or work through Plane MCP. `lpm` never assumes exclusive ownership of live work items.
2. **Profiled rules (`biz` vs `dev`):** human work and agent-executed engineering work have
   different granularity rules. Profiles configure which LOOP rules are errors, warnings, or off.
3. **Graph over flat text:** agents inspect compact graph queries (`ready`, `blocked`, `tree`,
   `neighborhood`, `impact`, `orphans`, `mermaid`) instead of loading thousands of YAML lines.
4. **Formal invariants first:** readiness, transitive blocking, and sync state transitions are
   modeled in [spec/lpm.qnt](../spec/lpm.qnt) before implementation.

## MVP Scope (v0.1)

- `entities/workItem`: YAML AST loader preserving exact `file:line` locations, schema validation
  via `zod/mini`, and normalized `WorkItem` + `ProjectConfig` models.
- `entities/workGraph`: directed typed graph (`parent`, `blocked_by`, `blocking`, `implements`,
  `implemented_by`, `relates_to`, `duplicate`, custom relations) with transitive readiness, cycle
  detection, neighborhood BFS, downstream impact, orphan detection, and Mermaid rendering.
- `features/workLint`: profiled LOOP linter (`biz`, `dev`) reporting `file:line` diagnostics.
- `features/workGraph`: CLI query handlers with human-readable and `--json` output.
- `app/entrypoint`: clean CLI command dispatcher (`lpm lint`, `lpm graph <subcommand>`).

## Planned Next Slices

- `features/planeSync`: Plane REST API client, `pull`/`push`/`diff` with `IdentityKey`/`MatchKey`,
  SHA-256 hashes, conflict detection, and YAML ID write-back.
- `features/schemaSync`: workspace & project declarative schema push/diff/import.
- `features/formula`: parameterized graph recipes rendered into `work/plan-*.yaml`.
- `features/openmetadataSync`: Action-domain glossary synchronization and live FQN validation.
