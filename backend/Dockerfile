FROM node:22-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
RUN npm ci -w backend --include-workspace-root

FROM deps AS build
WORKDIR /repo/backend
COPY backend ./
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /repo/backend
ENV NODE_ENV=production
ENV PORT=4000
COPY --from=build /repo ./
EXPOSE 4000
CMD ["npm", "run", "start:prod"]
