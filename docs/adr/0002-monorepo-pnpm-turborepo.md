# 0002. Monorepo with pnpm workspaces and Turborepo

Date: 2026-12-05 · Status: Accepted

**Context.** Web, api, worker and shared packages (domain primitives, HTTP contract) change together. Android lives in the same repository but builds with Gradle.

**Decision.** pnpm 12 workspaces (`apps/*`, `packages/*`) with Turborepo 2 for task ordering and caching. Android (`apps/android`, Phase 4) stays outside pnpm.
pnpm's defaults are kept on purpose: install scripts run only for packages listed in `allowBuilds` (pnpm-workspace.yaml) and new releases must age before they can be installed (`minimumReleaseAge`). Both reduce supply-chain risk. [Certeza: observed during setup — pnpm refused @swc/core published the same day.]

**Alternatives.** Nx: more features (generators, module boundaries) but more configuration and concepts for one maintainer; our boundaries are enforced by dependency-cruiser instead (ADR-0005). Separate repositories: contract changes would need coordinated releases.

**Consequences.** One lockfile, one CI. Workspace packages are built to `dist/` (Turbo builds dependencies first via `^build`).
