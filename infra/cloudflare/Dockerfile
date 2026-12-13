# syntax=docker/dockerfile:1
# One image for Cloudflare Containers (ADR-0036): the api and the Next.js site in the same container,
# so the site still reaches the api on localhost, as in the self-hosted stack (ADR-0017).
# Build from the repository root:  docker build -f infra/cloudflare/Dockerfile -t w2f-cloudflare .
FROM node:26-alpine AS base
RUN npm install -g pnpm@12.26.0
WORKDIR /repo

FROM base AS build
# The /v1 and /api/auth rewrites are compiled into the site build (next.config.ts).
ENV API_INTERNAL_URL=http://127.0.0.1:3001 NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @w2f/api... build && pnpm --filter @w2f/web... build
RUN pnpm --filter @w2f/api deploy --prod --legacy /out/api \
 && cp -r apps/api/dist apps/api/drizzle /out/api/

FROM node:26-alpine AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 API_INTERNAL_URL=http://127.0.0.1:3001
WORKDIR /app
COPY --from=build --chown=node:node /out/api /app/api
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone /app/web
COPY --chown=node:node infra/cloudflare/start.sh /app/start.sh
USER node
EXPOSE 3000
CMD ["sh", "/app/start.sh"]
