# lpm — LOOP Project Management CLI

Declarative YAML work workbench, profiled LOOP linter (`biz` / `dev`), dependency-graph engine,
and synchronization CLI for Plane Enterprise and OpenMetadata.

## What `lpm` solves

- **YAML workbench (`work/*.yaml`)**: plan and review work breakdowns as readable YAML files in Git
  with exact `file:line` diagnostics.
- **Profiled LOOP linter (`lpm lint`)**: enforce different rules for human business projects
  (`profile: biz` — 15m–3h atomicity, cognitive load, vertical parent links, Spike templates) and
  agent-driven engineering repos (`profile: dev` — Spike-not-parent, acceptance criteria, clean
  dependency graphs, OpenMetadata FQN checks).
- **Dependency graph (`lpm graph`)**: answer graph questions that flat search/PQL cannot —
  `ready`, `blocked`, `tree`, `neighborhood`, `impact`, `orphans`, and `mermaid`.
- **Sync (planned next slices)**: declarative Plane workspace/project schema sync, work item
  `pull`/`push` with ID write-back and conflict detection, `formula` graph templates, and
  OpenMetadata Action-domain glossary sync.

## Quick Start

```bash
mise install
bun install
mise run check

# Run against the bundled sample project
bun run start lint examples/sample-project --profile biz
bun run start graph ready examples/sample-project
bun run start graph tree examples/sample-project --root ASTRA-10
bun run start graph neighborhood examples/sample-project --id ASTRA-11 --depth 2
bun run start graph impact examples/sample-project --id ASTRA-11
bun run start graph orphans examples/sample-project
bun run start graph mermaid examples/sample-project --root ASTRA-10
```

## Build Standalone Binary

```bash
mise run build:local
./dist/lpm --help
```

## Architecture & Quality Gates

- **Architecture:** [docs/architecture.md](docs/architecture.md) and
  [docs/project-structure.md](docs/project-structure.md) (Feature-Sliced Design v2.1).
- **Code Style:** [docs/code-style.md](docs/code-style.md) (Google-style TypeScript via Biome).
- **Formal Spec:** [spec/lpm.qnt](spec/lpm.qnt) (Quint invariants for readiness, cycle-freedom,
  and sync state).
- **Full Gate:** `mise run check` (`lint:biome`, `lint:flint`, `lint:architecture`, `check:spec`,
  `typecheck`, `test`).
