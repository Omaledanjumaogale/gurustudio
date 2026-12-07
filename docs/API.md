# API

Public routes are stateless, JSON-only and safe to call from agents. They never mutate a workspace or spend credits. Authenticated routes are documented further down and always act on the signed-in account.

Base URL: `http://localhost:5173` in development, your Pages domain in production.

## `GET /api/health`

```bash
curl -s http://localhost:5173/api/health | jq
```

```json
{
  "ok": true,
  "service": "gurustudio",
  "version": "2.4.0",
  "time": "2026-12-01T19:42:00.000Z",
  "edge": true,
  "studios": 14,
  "models": 80,
  "routes": 960,
  "capabilities": ["generate", "storyboard", "shorts", "voice", "mcp", "sync"]
}
```

## `GET /api/youtube/oembed`

Returns public metadata for a YouTube watch, Shorts, live or `youtu.be` link. The upstream host is allowlisted; arbitrary URLs are rejected.

```bash
curl -s "http://localhost:5173/api/youtube/oembed?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ" | jq
```

```json
{
  "title": "…",
  "author_name": "…",
  "author_url": "https://www.youtube.com/@…",
  "thumbnail_url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
  "video_id": "dQw4w9WgXcQ",
  "canonical": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
}
```

Errors: `400` invalid link, `404` metadata unavailable, `502` upstream unreachable. Responses cache for one hour.

## `POST /api/agent/plan`

Creates a deterministic storyboard. `prompt` is required; `studio` defaults to `cinema`; `shots` is clamped to 1–30.

```bash
curl -s -X POST http://localhost:5173/api/agent/plan \
  -H 'content-type: application/json' \
  -d '{"prompt":"A perfume campaign shot at dusk in Lagos","studio":"marketing","shots":6}' | jq
```

```json
{
  "plan": {
    "title": "…",
    "logline": "…",
    "genre": "Fashion / Campaign",
    "characters": [{ "name": "…", "role": "…" }],
    "shots": [{ "index": 1, "title": "…", "camera": "…", "lighting": "…", "sound": "…" }],
    "directorNotes": "…",
    "estimatedCredits": 120,
    "accent": "#ff8caa",
    "seed": 123456
  }
}
```

## `POST /api/shorts/plan`

Plans 9:16 moments and captions for a known video. The client normally gets `videoId` from the oEmbed route first.

```bash
curl -s -X POST http://localhost:5173/api/shorts/plan \
  -H 'content-type: application/json' \
  -d '{"videoId":"dQw4w9WgXcQ","title":"Source","author":"Creator","duration":540,"moments":5}' | jq
```

Each clip includes `start`, `end`, `speakers`, `layout` (`stack`, `face-track`, `split`, `wide`), `layoutReason` and `caption`. The response also includes `subtitles.srt` and `subtitles.vtt`.

## `GET /api/mcp`

Returns the MCP manifest: server info, protocol version and tool schemas.

```bash
curl -s http://localhost:5173/api/mcp | jq '.tools[].name'
```

## `POST /api/mcp`

JSON-RPC 2.0. Supported methods: `initialize`, `ping`, `tools/list`, `tools/call`.

```bash
curl -s -X POST http://localhost:5173/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | jq
```

```bash
curl -s -X POST http://localhost:5173/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"guru_storyboard","arguments":{"prompt":"A short film about a signal from Europa","studio":"cinema","shots":5}}}' | jq
```

### Tools

| Tool | Arguments | Returns |
| --- | --- | --- |
| `guru_status` | none | studios, capabilities, model and route counts |
| `guru_storyboard` | `prompt`, `studio?`, `shots?` | full storyboard plan |
| `guru_generate` | `prompt`, `studio?`, `mode?`, `aspect?`, `duration?`, `audio?` | render envelope; never spends credits |
| `guru_clip` | `url`, `moments?` | detected clips with layouts |
| `guru_voice` | `text`, `voice?`, `language?` | delivery direction and render envelope |

Errors follow JSON-RPC (`-32700`, `-32600`, `-32601`). Tool failures return `isError: true` in the result content.

## CORS

`/api/mcp` allows `GET`, `POST` and `OPTIONS` from any origin for agent interoperability. Production deployments should replace the wildcard with an allowlist and require a bearer token.
---

## Authenticated routes

These routes require the `gs_session` cookie and act on the caller's own account. They never accept a workspace id from the client — the session decides whose ledger is touched.

## `GET /api/account`

Returns the signed-in account: profile, workspace name, plan and effective flags.

```bash
curl -s https://gurustudio.ewinproject.org/api/account -H "cookie: gs_session=<token>" | jq
```

## `PATCH /api/account`

Updates profile fields and persisted feature flags. Flags are written to `accounts.flags` so they survive a device change.

## `GET /api/wallet`

Wallet balance plus the ledger entries behind it. Amounts are integers in kobo; nothing is computed client-side.

## `POST /api/wallet/checkout`

Activates a plan and writes a real subscription receipt. The body carries the plan id; the server resolves the price, writes the ledger row and credits a referrer 25% of a first payment. Insufficient funds returns `402`.

## `GET /api/invoices`

Returns downloadable receipts derived from the same ledger. There is no separate invoice table to drift out of sync.

## `POST /api/generate`

The credit-gated generation envelope. The composer calls this before any local render.

- `402` — insufficient credits. The client must not fall back to a free offline render.
- The debit happens **once, server-side**, from the ledger row.
- The response describes the run; rendering stays on the device.

## `GET /api/ewin/status`

Live health of the two E-WIN pillars this product depends on. The app shell launcher and the footer read this; neither hardcodes a status string.

```json
{
  "ok": true,
  "portal": { "url": "https://ewinproject.org", "ok": true, "status": 200, "latencyMs": 303 },
  "gurubot": {
    "url": "https://gurubot.ewinproject.org",
    "ok": true, "status": 200, "latencyMs": 310,
    "service": { "status": "operational", "providers": { "configured": 5, "total": 30 } }
  },
  "apps": [{ "slug": "ewin", "name": "E-WIN Project", "url": "https://ewinproject.org", "role": "..." }]
}
```


## Limits

| Field | Limit |
| --- | --- |
| prompt | 1,600 characters |
| voice text | 5,000 characters |
| duration | 60s (generation), 14,400s (source metadata) |
| shots / moments | 30 / 10 |
| YouTube timeout | 6.5s |
