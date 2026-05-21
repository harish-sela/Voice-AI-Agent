FROM node:22-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/package.json
RUN npm ci -w frontend --include-workspace-root

FROM deps AS build
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ARG NEXT_PUBLIC_WS_URL=ws://localhost:4000/ws
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
WORKDIR /repo/frontend
COPY frontend ./
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /repo/frontend
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build /repo ./
EXPOSE 3000
CMD ["npm", "run", "start"]
