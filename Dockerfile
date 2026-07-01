# Build Vite app (pnpm workspace)
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json web/
COPY packages/core/package.json packages/core/
COPY packages/ui/package.json packages/ui/

RUN pnpm install --frozen-lockfile

COPY packages/ packages/
COPY web/ web/

ARG VITE_DISCOVERY_URL=http://localhost:8090
ARG VITE_API_URL=http://localhost:8090
ARG VITE_WS_URL=ws://localhost:8090
ENV VITE_DISCOVERY_URL=$VITE_DISCOVERY_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_WS_URL=$VITE_WS_URL

WORKDIR /app/web
RUN pnpm exec vite build

# Serve static build
FROM nginx:1.27-alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/web/dist /usr/share/nginx/html

EXPOSE 80
