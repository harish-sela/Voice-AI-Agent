FROM node:20-alpine AS deps
WORKDIR /repo

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
RUN npm ci --workspace=backend --include-workspace-root=false

FROM node:20-alpine AS builder
WORKDIR /repo

COPY --from=deps /repo/node_modules ./node_modules
COPY tsconfig.base.json ./
COPY apps/backend ./apps/backend

WORKDIR /repo/apps/backend
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /repo/apps/backend

ENV NODE_ENV=production \
    PORT=4000

RUN addgroup -S nestjs && adduser -S nestjs -G nestjs

COPY infra/docker/wait-for.js /usr/local/bin/wait-for.js
COPY infra/docker/backend-entrypoint.sh /usr/local/bin/backend-entrypoint.sh
COPY --from=deps /repo/node_modules /repo/node_modules
COPY --from=builder /repo/apps/backend/dist ./dist
COPY --from=builder /repo/apps/backend/package.json ./package.json

RUN chmod +x /usr/local/bin/backend-entrypoint.sh

USER nestjs
EXPOSE 4000

ENTRYPOINT ["backend-entrypoint.sh"]
CMD ["node", "dist/main.js"]
