# 0004. ESLint (type-aware) + Prettier

Date: 2026-12-05 · Status: Accepted

**Context.** Type-aware rules (floating promises, unsafe `any` flows, unnecessary assertions) catch real bugs; formatting debates waste time.

**Decision.** ESLint 10 flat config at the repository root with `typescript-eslint` `recommendedTypeChecked` and `projectService`, plus `no-console` and `no-explicit-any`. Prettier 3 owns formatting; CI runs `format:check`.

**Alternatives.** Biome 2: one fast tool, but its type-aware rule coverage is smaller than typescript-eslint's [Provável]; it would be the choice if lint speed became a problem.

**Consequences.** Lint needs a TS program, so it is slower than a syntax-only linter; acceptable at this size.
