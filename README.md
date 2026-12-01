# GuruStudio

[![CI](https://github.com/Omaledanjumaogale/gurustudio/actions/workflows/ci.yml/badge.svg)](https://github.com/Omaledanjumaogale/gurustudio/actions/workflows/ci.yml)

**The agentic AI production studio.** Input a concept. GuruStudio's agent handles the script, storyboard, cast, shot list, sound and final cut — across 14 studios and a unified model catalog.

GuruStudio is a local-first, installable studio for directors, editors and small production teams. It combines an agentic planning loop with real client-side rendering engines, an optional Convex cloud workspace and a Model Context Protocol surface for automation.

![GuruStudio dashboard](docs/media/dashboard.png)

*The seeded Northstar Pictures workspace — director greeting, agent composer, live credits and the production queue.*

---

## What is inside

| Area | What you get |
| --- | --- |
| **14 studios** | Cinema, Shorts, Image, Art, Marketing, Vibe Motion, Lip Sync, Body Swap, Clipping, Podcast, Music, Voice, Avatars and Workflows. |
| **960 model routes** | 40 model families in base and turbo variants, 12 routes each — aspect, resolution, duration, audio and credit cost. |
| **Storyboarding agent** | Concept → title, logline, genre, cast, shot list, camera, lighting, sound and credit estimate. |
| **Short-form intelligence** | Long video → moment detection → 9:16 cuts, automatic stack/split/face-track layouts, captions on the seam, SRT/VTT. |
| **Real local output** | Procedural art rendered to PNG, animated shots recorded to WebM, scores synthesised to WAV, voice packs, avatar ZIPs. |
| **Projects & continuity** | Shot planning, character locks, director notes, cover frames, per-project run history and subtitle export. |
| **Render queue** | Live progress, cancellation, retry, checkpoints and provider routing. |
| **Workspace sync** | SHA-256 sync code, Convex snapshot sync, local-first persistence, device pairing flow. |
| **MCP server** | JSON-RPC `tools/list` and `tools/call` for `guru_status`, `guru_storyboard`, `guru_generate`, `guru_clip`, `guru_voice`. |
| **Installable app** | PWA manifest, service worker offline shell, mobile dock, desktop rail, command palette. |
| **Plans** | Free trial previews, ₦5,000/week Studio, ₦20,000/week Enterprise. Downloads unlock on paid plans. |

## Stack

- **SvelteKit 2** + **Svelte 5** runes, TypeScript, Vite 7
- **Tailwind CSS 4** plus a bespoke cinematic design system
- **Cloudflare Pages** via `@sveltejs/adapter-cloudflare`
- **Convex** for optional realtime workspace sync
- **Vitest** for engine tests, `svelte-check` for types
- Canvas 2D, MediaRecorder, Web Audio and Web Speech APIs for local rendering

## Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The landing page is public; `/app` is the workspace. The workspace starts with a seeded demo production (`Northstar Pictures`, five projects, runs, clips, voices and avatar sets) so every screen is populated immediately.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build for Cloudflare Pages |
| `npm run preview` | Preview the production build |
| `npm run check` | `svelte-check` type and accessibility audit |
| `npm run test` | Vitest engine tests |
| `npm run convex:dev` | Run the Convex dev deployment |
| `npm run convex:deploy` | Deploy Convex functions |

## Workspace tour

| Route | Purpose |
| --- | --- |
| `/` | Marketing site, prompt lab and live preview |
| `/login` | Split-screen entry with demo workspace |
| `/app` | Dashboard, quick composer, projects, queue |
| `/app/studio/[slug]` | All 14 studio workspaces |
| `/app/projects` | Project board |
| `/app/projects/[id]` | Shot list, cast, continuity and subtitle export |
| `/app/gallery` | Finished renders |
| `/app/queue` | Live render queue |
| `/app/models` | Model catalog and route table |
| `/app/mcp` | MCP server connections and endpoint |
| `/app/billing` | Plans, usage and invoices |
| `/app/settings` | Profile, workspace, sync, provider keys, privacy |
| `/app/admin` | Health, usage, flags and audit trail |

## How generation works

1. **Quote** — the composer calculates credits from model base cost, duration, resolution, audio and batch.
2. **Gate** — `canGenerate` checks trial outputs, daily caps and weekly credits before a run starts.
3. **Plan** — the planner turns the prompt into genre, cast, shots, camera and sound direction.
4. **Run** — a queue job is created and simulated with checkpoints. The same envelope is ready for a real provider adapter.
5. **Render** — PNG, WebM, WAV and ZIP files are produced in the browser from seeded procedural engines.
6. **Gate downloads** — trial viewers can watch and listen, but `gateDownload()` opens the upgrade modal until a paid plan is active.

Local generation is deliberate: every route works without an API key, and no media leaves the device. Provider keys can be added in **Settings → Providers** for future server-side routing.

## Cloud sync

1. Create a Convex project and run `npx convex dev` once to configure the deployment.
2. Deploy the schema and functions in `convex/`.
3. Add `PUBLIC_CONVEX_URL` to `.env` (or paste the URL in **Settings → Sync**).
4. Connect sync. Snapshots are keyed by `sha256(syncCode)` and capped at 1.5 MB.

```bash
npx convex dev
npx convex deploy
```

Without Convex, the app remains fully functional with localStorage persistence.

## Deploy to Cloudflare Pages

```bash
npm run build
npx wrangler pages deploy .svelte-kit/cloudflare
```

Or connect the repository in the Cloudflare dashboard:

- **Build command:** `npm run build`
- **Build output directory:** `.svelte-kit/cloudflare`
- **Node version:** 20 or newer

Set `PUBLIC_APP_URL` and, if used, `PUBLIC_CONVEX_URL` in the Pages environment. Keep provider secrets server-side; never expose them as `PUBLIC_*`.

## API

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | GET | Service and catalog status |
| `/api/youtube/oembed` | GET | Allowlisted YouTube metadata proxy |
| `/api/agent/plan` | POST | Storyboard from a concept |
| `/api/shorts/plan` | POST | Moments, layouts and subtitles |
| `/api/mcp` | GET/POST | MCP manifest and JSON-RPC |

See [`docs/API.md`](docs/API.md) for request and response examples.

## Project structure

```text
src/
  lib/
    components/       shell, cards, viewer, studio panels
    data/             studios, models, plans, navigation, seed
    engine/           planner, layout, shorts, artwork, audio, render
    stores/           studio.svelte.ts (single reactive workspace)
    sync/             Convex client with string refs
    types.ts          domain model
  routes/
    app/              installable workspace
    api/              health, oembed, planning, MCP
    login/            demo entry
convex/               schema, workspaces, waitlist, events
docs/                 architecture, research, security, API
static/               manifest, service worker, icons
_headers              Cloudflare Pages security and cache headers
```

## Design

Ink `#08080a` canvas, bone `#f4f0e7` type, acid `#d7ff48` signal. Instrument Serif for editorial display, Inter for interface. Procedural artwork is seeded from the prompt, so every project, shot and gallery tile has a deterministic visual identity.

## Testing

```bash
npm run check
npm run test
npm run build
```

## Upstream research

GuruStudio's architecture was informed by a study of ViMax, LTX-Video, Wan 2.2, Mochi, Open-Sora, FreeVideo, OpenShorts, Automated-Video-Generator, Agnes, Open-Generative-AI, Voicebox, REA and related projects. No source code was copied from copyleft or unlicensed repositories. See [`docs/RESEARCH.md`](docs/RESEARCH.md) for the full matrix and [`docs/SECURITY.md`](docs/SECURITY.md) for licensing and security notes.

## Status

This repository is a complete, rendering front-end studio with local engines and optional cloud sync. Remote provider generation, live payments and multi-tenant authorization are adapter points: the UI, data model, API envelopes and gates are in place, but they require your provider keys and server-side billing before charging real customers.

More views: [landing page](docs/media/landing.png) · [Cinema Studio](docs/media/cinema.png).

## License

MIT © 2026 Omale Danjuma Ogale. See [LICENSE](LICENSE).
