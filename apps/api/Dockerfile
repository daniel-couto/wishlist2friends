# syntax=docker/dockerfile:1
# One image for both roles (ADR-0006): ROLE=api (default) or ROLE=worker.
# Build from the repository root:  docker build -f apps/api/Dockerfile -t w2f-api .
FROM node:26-alpine AS base
RUN npm install -g pnpm@12.26.0
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @w2f/api... build
# Self-contained production folder with only runtime dependencies.
RUN pnpm --filter @w2f/api deploy --prod --legacy /out \
 && cp -r apps/api/dist apps/api/drizzle /out/

FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out /app
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD if [ "$ROLE" = "worker" ]; then exit 0; else wget -qO- "http://127.0.0.1:${PORT:-3001}/health" >/dev/null || exit 1; fi
CMD ["node", "dist/main.js"]
