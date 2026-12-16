# Code Style

`lpm` uses Google-style TypeScript enforced by Biome (`biome.jsonc`) and strict TypeScript
(`tsconfig.json`).

## Rules

- **Quotes & formatting:** Single quotes, 2-space indent, LF endings, 100-char line width,
  trailing commas everywhere, semicolons always.
- **File names:** `camelCase` by default (`workItemLoader.ts`, `graphBuilder.ts`), `PascalCase`
  for files exporting a single class (`LpmError.ts`). Never kebab-case and never generic role
  names (`types.ts`, `utils.ts`, `helpers.ts`).
- **Identifiers:** `PascalCase` for types/interfaces/classes, `camelCase` for functions and
  variables, `SCREAMING_SNAKE_CASE` for module constants. No `I` prefix on interfaces.
- **Functions:** Use function declarations (`function buildGraph(...)`) with explicit return types.
  Maximum 4 parameters; use a named params interface above 4.
- **Exports:** Place `export { ... }` / `export type { ... }` at the bottom of the file
  (`useExportsLast`). Never use default exports (except tool configs like `steiger.config.js`)
  and never use `export *`.
- **Errors & control flow:** Early returns, no `else` after `return`, no ternaries (`noTernary`),
  typed `LpmError` with `{ cause }`, explicit switch `default` / exhaustive checks, `zod/mini` for
  all external input parsing.
- **No `console.*` in library code:** Use explicit `stdout`/`stderr` writers in `app/entrypoint`.
- **Never loosen linter rules:** Fix the code; only suppress a single line with a concrete reason
  when strictly required by platform/runtime seams.
