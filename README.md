# Cocina Web Client

SolidJS web client for the Cocina real-time chat platform. Monorepo with shared packages for API access, WebSocket messaging, and UI components.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  web/ (Vite + SolidJS app)                              │
│    └── uses @cocina/ui + @cocina/core                   │
├─────────────────────────────────────────────────────────┤
│  packages/core   API client, WebSocket, stores, types   │
│  packages/ui     Chat, channels, messages, presence   │
└─────────────────────────────────────────────────────────┘
         │ REST + WebSocket
         ▼
   Cocina Server (or Cocina Identity for discovery)
```

## Project Structure

```
client/
├── web/                 # Vite app entry (App.tsx, main.tsx)
├── packages/
│   ├── core/            # API client, WS manager, message store
│   └── ui/              # Chat UI components
├── docker/nginx.conf    # Production static server config
├── Dockerfile           # Multi-stage build (Vite → nginx)
├── pnpm-workspace.yaml
└── README.md
```

## Features

- Login and registration (including invite links via `?invite=` / `invite_token`)
- Organization, workspace, and channel navigation
- Real-time messaging over WebSocket (messages, presence, typing)
- Direct messages (DMs)
- Responsive layout for mobile (channel list ↔ chat, members overlay)
- Docker image with nginx for production static hosting

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm 9+ (`corepack enable`)
- [Cocina Server](https://github.com/montvlein/cocina-chat-local-server) running on port 8090 (for local chat-only mode)

### Local Development

1. Clone and install:

```bash
git clone <repository-url>
cd client
pnpm install
```

2. Configure environment:

```bash
cp web/.env.example web/.env.local
```

3. Start the dev server:

```bash
cd web
pnpm dev
```

The app opens at **http://localhost:3000**. Vite proxies `/api` and `/ws` to `http://localhost:8090`.

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_DISCOVERY_URL` | `http://localhost:8090` | Auth and org discovery base URL |
| `VITE_API_URL` | same as discovery | REST API base URL |
| `VITE_WS_URL` | `ws://localhost:8090` | WebSocket URL (`wss://` in production) |

**Chat-only mode (no Identity):** point all three variables to the Cocina Server (`http://localhost:8090` / `ws://localhost:8090`).

**With Cocina Identity:** set `VITE_DISCOVERY_URL` to the Identity URL; org chat URLs are resolved from each org's `serverUrl`.

Copy `web/.env.example` to `web/.env.local`. Never commit `.env.local`.

### Docker

Build and run the static production image:

```bash
docker build \
  --build-arg VITE_DISCOVERY_URL=http://localhost:8090 \
  --build-arg VITE_API_URL=http://localhost:8090 \
  --build-arg VITE_WS_URL=ws://localhost:8090 \
  -t cocina-web .
docker run -p 3000:80 cocina-web
```

For production, pass your public API and WebSocket URLs as build args (Vite bakes them at build time).

**Full stack** (server + web) from the monorepo root:

```bash
cd ..
docker compose up --build
```

Web client: **http://localhost:3000** · API server: **http://localhost:8090**

## Scripts

From `web/`:

| Command | Description |
|---------|-------------|
| `pnpm dev` | Development server (port 3000) |
| `pnpm build` | Typecheck and production build |
| `pnpm preview` | Preview production build locally |
| `pnpm typecheck` | Run TypeScript without emitting |

## Related Projects

- [Cocina Server](https://github.com/montvlein/cocina-chat-local-server) — Go backend (REST, WebSocket, admin panel)
