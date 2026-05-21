FROM node:20-alpine AS deps
WORKDIR /repo

COPY package.json package-lock.json ./
COPY apps/frontend/package.json apps/frontend/package.json
RUN npm ci --workspace=frontend --include-workspace-root=false

FROM node:20-alpine AS builder
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WS_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_WS_URL=${NEXT_PUBLIC_WS_URL}

COPY --from=deps /repo/node_modules ./node_modules
COPY tsconfig.base.json ./
COPY apps/frontend ./apps/frontend

WORKDIR /repo/apps/frontend
RUN npm run build
RUN npm prune --omit=dev

FROM node:20-alpine AS runner
WORKDIR /repo/apps/frontend

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000

RUN addgroup -S nextjs && adduser -S nextjs -G nextjs

COPY infra/docker/wait-for.js /usr/local/bin/wait-for.js
COPY infra/docker/frontend-entrypoint.sh /usr/local/bin/frontend-entrypoint.sh
COPY --from=builder /repo/node_modules /repo/node_modules
COPY --from=builder /repo/apps/frontend ./

RUN chmod +x /usr/local/bin/frontend-entrypoint.sh

USER nextjs
EXPOSE 3000

ENTRYPOINT ["frontend-entrypoint.sh"]
CMD ["npm", "run", "start"]
