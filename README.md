# kristiyan-proxy

Relay service for Kristiyan Playground. Owns `/fq/` (Bare v2), `/a/` (Ultraviolet scope), `/assets/ultra/`, and `/health`. The Pages site stays static and points here.

## Deploy on Render (no local Node needed)

1. Render → **New** → **Blueprint**.
2. Pick the repo `kristiyanpremium-jpg/kristiyan-playground`, branch **proxy**.
3. Render reads `render.yaml`, builds `npm install`, starts `npm start`, health-checks `/health`.
4. Copy the service URL.
5. On the live site: header → **Proxy** (Alt+P) → **Serveur proxy distant** → paste URL → Enregistrer.

Free plan sleeps after idle; first proxied request after a sleep takes a few seconds.

## Deploy elsewhere

| host | how |
|---|---|
| Koyeb | Dockerfile, port 8080, health `/health` |
| Railway / Fly | `npm start`, same env |
| local | `npm install && npm start` → http://localhost:8080 |

## Env

| key | default | note |
|---|---|---|
| `PORT` | `8080` | hosts inject their own |
| `PROXY_USER` / `PROXY_PASS` | unset | set both to require Basic auth |

## Endpoints

- `GET /health` → `{ ok: true, bare, uv, uptime }`
- `/fq/` — Bare v2; CORS open by design, it is a fetch relay, not a file server
- `/a/*` — served by the service worker once the site registers it
