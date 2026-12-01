# API

All routes are stateless, JSON-only and safe to call from agents. They never mutate a workspace or spend credits.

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

## Limits

| Field | Limit |
| --- | --- |
| prompt | 1,600 characters |
| voice text | 5,000 characters |
| duration | 60s (generation), 14,400s (source metadata) |
| shots / moments | 30 / 10 |
| YouTube timeout | 6.5s |
