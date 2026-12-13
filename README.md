# GuruStudio

[![CI](https://github.com/Omaledanjumaogale/gurustudio/actions/workflows/ci.yml/badge.svg)](https://github.com/Omaledanjumaogale/gurustudio/actions/workflows/ci.yml)

**The agentic AI production studio.** Input a concept. GuruStudio's agent handles the script, storyboard, cast, shot list, sound and final cut — across 16 studios and a unified model catalog.

GuruStudio is a local-first, installable studio for directors, editors and small production teams. It combines an agentic planning loop with real client-side rendering engines, an optional Convex cloud workspace and a Model Context Protocol surface for automation.

![GuruStudio dashboard](docs/media/dashboard.png)

*The workspace dashboard — director greeting, agent composer, live credits and the production queue.*

---

## What is inside

| Area | What you get |
| --- | --- |
| **16 studios** | Cinema, Shorts, Image, Art, Marketing, Vibe Motion, Lip Sync, Body Swap, Clipping, Podcast, Music, Voice, Avatars, Workflows, HyperFrames and Montage. |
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

Open `http://localhost:5173`. The landing page is public; `/app` is the authenticated workspace. New accounts start empty: every studio ships empty states that guide the first render, and nothing is pre-populated with demo content.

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
| `/login` | Split-screen entry: email/password, Google, GitHub and E-WIN identity |
| `/app` | Dashboard, quick composer, projects, queue |
| `/app/studio/[slug]` | All 16 studio workspaces |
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

Bindings (`DB`, `MEDIA_KV`, `R2_BUCKET`, `AI`, `AUTH_LIMITER`) are declared in `wrangler.toml`; secrets (`AGNES_AI_KEY`, `RESEND_API_KEY`, `SUPER_ADMIN_EMAIL`, `VAPID_*`, `MEDIA_SIGNING_KEY`, OAuth client pairs) are set with `wrangler pages secret put`. See [`.env.example`](.env.example) for the full list. Keep provider secrets server-side; never expose them as `PUBLIC_*`.

## API

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | GET | Service and catalog status |
| `/api/ewin/status` | GET | Live health of the E-WIN hub and GuruBot |
| `/api/auth/login` | POST | Password sign-in and session cookie |
| `/api/auth/register` | POST | Create an account and referral code |
| `/api/account` | GET/PATCH | Profile, flags and preferences |
| `/api/wallet` | GET | Wallet balance and ledger |
| `/api/wallet/checkout` | POST | Activate a plan and credit the referrer |
| `/api/invoices` | GET | Subscription receipts from the ledger |
| `/api/generate` | POST | Credit-gated generation envelope |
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

Ink `#07090b` canvas, bone `#f4f0e7` type, green `#34d399` signal, orange `#f97316` for destructive moments. Sora for display, Inter for interface, and a six-token accent ring (green, rose, sky, gold, orange, violet) so every studio has a stable identity. All type sizes, radii and elevations come from one ladder in `src/app.css` — see the `--fs-*`, `--r-*` and `--shadow-*` tokens.

## Testing

```bash
npm run check
npm run test
npm run build
```

## Upstream research

GuruStudio's architecture was informed by a study of ViMax, LTX-Video, Wan 2.2, Mochi, Open-Sora, FreeVideo, OpenShorts, Automated-Video-Generator, Agnes, Open-Generative-AI, Voicebox, REA and related projects. No source code was copied from copyleft or unlicensed repositories. See [`docs/RESEARCH.md`](docs/RESEARCH.md) for the full matrix and [`docs/SECURITY.md`](docs/SECURITY.md) for licensing and security notes.

## Status

Production-ready for the current scope, with every claim below verifiable against the live deployment:

- **Auth** — D1-backed accounts with PBKDF2 password hashing, session cookies, Google/GitHub OAuth and E-WIN identity codes. The super admin is promoted automatically and can optionally use a break-glass password.
- **Billing** — E-WIN wallet checkout writes a real subscription ledger row in D1, activates the plan and credits a referrer 25% of the first payment. Invoices and receipts are generated from that ledger and downloadable.
- **Credit enforcement** — `/api/generate` debits the server ledger only and returns `402` when funds are insufficient; the client never self-charges.
- **Ecosystem** — the app shell and footer read live health from `/api/ewin/status` for the E-WIN hub and GuruBot; there are no hardcoded "operational" strings.

Still honest adapter points: remote provider routing beyond Workers AI and Agnes AI needs the corresponding keys, OAuth needs the callbacks registered in the Google and GitHub consoles, and Resend mail to non-owner addresses needs a verified sending domain.

More views: [landing page](docs/media/landing.png) · [Cinema Studio](docs/media/cinema.png).

## License

MIT © 2026 Omale Danjuma Ogale. See [LICENSE](LICENSE).
