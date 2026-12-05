# 0003. Node 26 LTS and TypeScript 6.0

Date: 2026-12-05 · Status: Accepted

**Context.** The prompt requires the latest stable versions. On 2026-12-05: Node.js 26.14.0 is the current LTS ("Lithium") [Certeza: nodejs.org/dist/index.json]. TypeScript `latest` on npm is 7.0.2 [Certeza]. However, typescript-eslint 8.74.0 declares `typescript: ">=4.8.4 <6.1.0"` and @nestjs/swagger 12.1.3 declares `^5.5.0 || ^6.0.0` [Certeza: npm peerDependencies].

**Decision.** Node 26 LTS (`.nvmrc`, `engines`). TypeScript 6.0.x in `strict` mode with `noUncheckedIndexedAccess`, `noImplicitOverride`, ESM (`module: nodenext`).

**Alternatives.** TypeScript 7.0 (native compiler, faster): would lose type-aware linting, which the prompt requires. Revisit when typescript-eslint supports it [Provável: within months].

**Consequences.** Dependabot will propose TS 7; reject it until typescript-eslint's peer range accepts it.
