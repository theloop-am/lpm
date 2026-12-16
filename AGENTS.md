# AGENTS.md

Shared engineering instructions for `lpm` (LOOP Project Management CLI).

## Purpose

`lpm` is the LOOP Project Management CLI: a declarative YAML workbench (`work/*.yaml` + `schema/`),
profiled LOOP linter (`biz`, `dev`, custom profiles), dependency-graph engine (`ready`, `blocked`,
`tree`, `neighborhood`, `impact`, `orphans`, `mermaid`), and synchronization bridge for Plane
Enterprise and OpenMetadata.

Read [docs/architecture.md](docs/architecture.md),
[docs/project-structure.md](docs/project-structure.md), and
[docs/code-style.md](docs/code-style.md) before changing code.

## Non-Negotiable Rules

1. **Use `mise` tasks, never ad-hoc invocations.** Run `mise run check` to execute every CI gate
   (`lint:biome`, `lint:flint`, `lint:architecture`, `check:spec`, `typecheck`, `test`).
2. **Feature-Sliced Design v2.1 is enforced by Steiger (`mise run lint:architecture`).**
   - Layers (top to bottom): `app`, `features`, `entities`, `shared`.
   - Every slice and every segment of `app`/`shared` exposes a narrow named `index.ts` (never
     `export *`).
   - Imports flow strictly downward; sibling slices never cross-import.
   - Cross-slice/layer imports use `@/<layer>/<slice>/index.ts`; same-slice imports and
     cross-segment imports inside `shared`/`app` use relative paths to the target `index.ts`.
   - Unit tests live co-located in `src/**/__tests__/*.test.ts`.
3. **Strict Google-style TypeScript enforced by Biome (`biome.jsonc`).**
   - Never loosen a Biome, Flint, or Steiger rule. Fix the code to satisfy the rule; if a single
     site truly needs an exception, add an inline `biome-ignore` with a concrete reason.
   - File names are `camelCase` by default, `PascalCase` for single-class modules, never kebab-case
     and never generic (`types.ts`, `utils.ts`, `helpers.ts`).
   - Function declarations (`function foo(...)`), explicit return types, max 4 parameters (use a
     named options object above 4), and `export { ... }` / `export type { ... }` at the bottom of
     the file (`useExportsLast`).
4. **Formal state-machine and graph-invariant changes start in Quint (`spec/`).**
   - Changes to readiness semantics, cycle invariants, sync conflict handling, or claim/lease
     state must update [spec/lpm.qnt](spec/lpm.qnt) and pass `mise run check:spec`.
5. **Clean-room licensing.**
   - Never copy source code from AGPL-3.0 (`plane-compose`) or BSL 1.1 (`skein`). Algorithms from
     MIT-licensed references (`beads`) or public REST APIs are implemented cleanly in TypeScript.
6. **Secrets stay out of git.** Credentials come from environment variables or secret managers only.
