# Architecture

## Product shape

GuruStudio is one workspace with fourteen specialised studio surfaces. A single prompt bar can route to any of them; the agent chooses the studio, model and shot grammar from the concept.

```text
Landing / login
      │
      ▼
  AppShell (rail, dock, palette, toasts, upgrade modal)
      │
      ├── Dashboard ── quick composer ── planner ── project
      ├── Studio/[slug] ── specialised panel ── run ── viewer
      ├── Projects ── shot list ── cast locks ── subtitles
      ├── Gallery ── masonry ── viewer
      ├── Queue ── jobs ── progress ── retry
      ├── Models ── catalog ── routes
      ├── MCP ── servers ── endpoint
      ├── Billing ── plans ── usage ── invoices
      ├── Settings ── profile ── sync ── keys ── privacy
      └── Admin ── health ── audit ── flags
```

## State

`src/lib/stores/studio.svelte.ts` is the only mutable application store. It is a Svelte 5 rune class with:

- seeded workspace hydration from `localStorage`
- projects, runs, queue, clips, voices, avatars, tracks, activities, MCP servers
- entitlement checks (`quote`, `canDownload`, `gateDownload`)
- run lifecycle (`createRun`, `beginSimulation`, `completeRun`, `cancelRun`, `retryRun`)
- project creation from a storyboard plan
- cloud status and snapshot application

State is serialised under `gurustudio.workspace.v1`. Cloud snapshots use the same shape, keyed by `sha256(syncCode)`.

## Agent loop

```text
concept
  → intent + studio selection
  → planStoryboard()
      genre, title, logline, cast, shots, camera, lighting, sound, credits
  → createProjectFromPlan()
  → per-shot quote + generate
  → queue job + checkpoints
  → local render (PNG / WebM / WAV / ZIP)
  → gate download
```

`planStoryboard` is deterministic: the same prompt and studio produce the same plan. This makes previews, tests and artwork reproducible.

## Model catalog

`src/lib/data/models.ts` defines 40 model families, each with base and turbo variants. Every variant expands into 12 routes across mode, aspect, resolution, duration and audio. `expandRoutes()` is the single source of truth for the route table.

Routing intent:

1. Prefer a studio default or the user's explicit model.
2. Fall back to the next healthy route if a provider fails.
3. Keep the credit envelope stable across fallbacks.

## Rendering engines

| Engine | Output | Implementation |
| --- | --- | --- |
| `artwork.ts` | SVG art, PNG | Seeded procedural geometry and palettes |
| `render.ts` | PNG, WebM, SRT, ZIP | Canvas 2D, MediaRecorder, `fflate` |
| `audio.ts` | WAV | PCM synthesis, WAV header, Web Speech |
| `shorts.ts` | Clip plan, SRT/VTT | Moment detection, captions, layouts |
| `layout.ts` | 9:16 composition | Stack, split, face-track, wide |

Every render is deterministic from `(seed, studio, aspect, duration)`, so retries reproduce the same frames.

## Shorts layout rules

- Two speakers → **stack** the two faces; captions sit on the seam, not over either face.
- One speaker → **face-track** crop, never a shrunk wide shot.
- Product beat → **split** presenter and object.
- Establishing beat → protected **wide** frame.

`chooseShortLayout` is shared by the Clipping panel, Shorts panel, API and tests.

## Cloud

```text
browser snapshot ──sha256(code)──► Convex workspaces.getByCode / save
                                         │
                                   workspaces by_code
```

`src/lib/sync/cloud.ts` uses string function references (`workspaces:getByCode`) so the app typechecks and builds without a generated Convex API. If the deployment is absent, sync reports an error and local work continues.

## PWA

- `static/manifest.webmanifest` defines install metadata and shortcuts.
- `static/sw.js` caches the shell, serves navigations network-first and static assets cache-first.
- The service worker is registered only in production.
- `/app` is client-rendered (`ssr = false`) because the workspace is device-local.

## API surface

Server routes are thin and stateless. They validate input, bound payloads, allowlist external hosts, and never mutate a workspace. See `docs/API.md`.

## Design system

- Canvas: ink `#07090b`, translucent-white panels, hairline borders, three-step elevation.
- Accent: green `#34d399` signal; the supporting accent ring is rose `#ff8caa`, sky `#38bdf8`, gold `#f4c76b`, orange `#f97316` and violet `#a78bfa`.
- Type: Sora for display, Inter for UI, tabular numerals and monospace for data. One ten-step scale (`--fs-2xs` … `--fs-4xl`) and one six-step radius ladder (`--r-xs` … `--r-pill`) defined in `src/app.css`; components never hardcode a size or radius.
- Theming: every colour is a semantic token (`--text-*`, `--surface*`, `--border*`, `--glass`) remapped by `html.light`, so light mode is a token swap rather than a second stylesheet.
- Layout: desktop rail + content; mobile topbar + bottom dock + drawer. A sticky header materialises only after scroll.
- Motion: short, reduced-motion aware; no decorative blocking.

## Extension points

- Add a model family in `models.ts`; routes and filters update automatically.
- Add a studio in `studios.ts`, a nav entry in `nav.ts`, a panel in `components/studio/`.
- Add a provider adapter behind the run envelope; the UI and gates stay unchanged.
- Add server-side billing webhooks to flip `usage.plan` and download entitlements.
