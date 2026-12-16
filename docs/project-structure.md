# Project Structure

`lpm` follows **Feature-Sliced Design (FSD) v2.1**, enforced by Steiger
(`mise run lint:architecture`) and `.biome-plugins/no-cross-segment-path.grit`.

## Layers (top to bottom)

1. `src/app/` — CLI entrypoint (`app/entrypoint/`) and argument routing. No slices.
2. `src/features/` — Vertical action slices:
   - `features/workLint/` — Profiled LOOP linter (`biz`, `dev`) and diagnostic formatters
   - `features/workGraph/` — Graph query commands (`ready`, `blocked`, `tree`, `neighborhood`,
     `impact`, `orphans`, `mermaid`)
3. `src/entities/` — Domain slices:
   - `entities/work/` — `WorkItem` / `ProjectConfig` models, YAML AST loader (`file:line`), typed
     dependency graph, cycle detector, readiness, traversal, and Mermaid renderer
4. `src/shared/` — Reusable infrastructure (`shared/lib/errors/`, `shared/lib/yaml/`). No slices.

## Import Rules

| From → To                                 | Import Path                                                   |
| ----------------------------------------- | ------------------------------------------------------------- |
| Inside the same slice or same segment     | Full relative path (`./workItemModel.ts`)                     |
| Between two segments of `shared` or `app` | Relative path to target `index.ts` (`../lib/errors/index.ts`) |
| Across slices / strictly lower layers     | `@/<layer>/<slice or segment>/index.ts`                       |

- Every slice and every unsliced segment exposes a narrow named `index.ts` (never `export *`).
- Unit tests live co-located inside their unit under `__tests__/*.test.ts` and import their
  subject directly by relative path without widening the slice's public `index.ts`.
