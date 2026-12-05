// Architecture rules enforced in CI (`pnpm arch:check`). See docs/adr/0005-backend-architecture.md.
// Layers inside each api module: domain <- application <- infrastructure/interface.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'domain-package-is-pure',
      comment: 'packages/domain must not depend on any npm package or Node built-in.',
      severity: 'error',
      from: { path: '^packages/domain/src', pathNot: '\\.test\\.ts$' },
      to: { dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'core'] },
    },
    {
      name: 'module-domain-is-pure',
      comment: 'A module domain layer may only import itself, the shared kernel and @w2f/domain.',
      severity: 'error',
      from: { path: '^apps/api/src/modules/[^/]+/domain/', pathNot: '\\.test\\.ts$' },
      to: {
        pathNot: [
          '^apps/api/src/modules/[^/]+/domain/',
          '^apps/api/src/shared/kernel/',
          '^packages/domain/',
        ],
      },
    },
    {
      name: 'application-depends-only-inward',
      comment:
        'Use cases see domain, their own ports, the shared kernel and @w2f/domain; never frameworks or adapters.',
      severity: 'error',
      from: { path: '^apps/api/src/modules/([^/]+)/application/', pathNot: '\\.test\\.ts$' },
      to: {
        pathNot: [
          '^apps/api/src/modules/$1/(domain|application)/',
          '^apps/api/src/shared/kernel/',
          '^packages/domain/',
          '^packages/extractors/', // pure, framework-free (no I/O)
          '^apps/api/src/shared/mail/mailer\\.ts$', // the Mailer port: an interface, no I/O
        ],
      },
    },
    {
      name: 'kernel-is-pure',
      severity: 'error',
      from: { path: '^apps/api/src/shared/kernel/' },
      to: { pathNot: ['^apps/api/src/shared/kernel/', '^packages/domain/'] },
    },
    {
      name: 'no-cross-module-internals',
      comment:
        "Modules talk through domain events / public application APIs, not each other's adapters.",
      severity: 'error',
      from: { path: '^apps/api/src/modules/([^/]+)/' },
      to: {
        path: '^apps/api/src/modules/',
        pathNot: [
          '^apps/api/src/modules/$1/',
          // Exception: table definitions, so infrastructure can declare foreign keys and joins
          // across modules in the single Postgres database (ADR-0005).
          '^apps/api/src/modules/[^/]+/infrastructure/[^/]+\\.schema\\.ts$',
          // Exception: Nest composition roots may import another module's Nest module.
          '^apps/api/src/modules/[^/]+/[^/]+\\.module\\.ts$',
          // Exception: a module's public API file (<module>.public.ts), the only door to its use cases.
          '^apps/api/src/modules/[^/]+/[^/]+\\.public\\.ts$',
          // Exception: the identity module's public HTTP API (AuthGuard, @User) used by every controller.
          '^apps/api/src/modules/identity/interface/http/auth\\.guard\\.ts$',
        ],
      },
    },
    {
      name: 'no-test-code-in-production',
      severity: 'error',
      from: { path: '^(apps|packages)/[^/]+/src/', pathNot: '\\.test\\.ts$' },
      to: { path: '(\\.test\\.ts$|/test/)' },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules', '/dist/'] },
    exclude: { path: '(^|/)(\\.next|drizzle)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'apps/api/tsconfig.json' },
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.js', '.d.ts'],
    },
  },
};
