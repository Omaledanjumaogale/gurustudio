# Upstream audit — concepts adopted into GuruStudio

GuruStudio's brief: one harmonized, enterprise-grade content studio where the
**engine and pipeline are free** (local, browser-side rendering/assembly) and
**credits are spent only when paid models generate media**. The repos below
were audited (REA source audit, shallow clones) for tools, engines, features,
dashboards and pipelines worth adopting. Everything shipped here is a
**clean-room reimplementation** in GuruStudio's own stack (SvelteKit +
Cloudflare + browser canvas). No upstream code was copied.

| Upstream | License | What it is | Adopted into GuruStudio (clean-room) |
|---|---|---|---|
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | Apache-2.0 | "Write HTML. Render video." Composition engine: timed HTML scenes (`data-start`/`data-duration`/`data-track-index`), templates/catalog, player, studio/inspector editors, lint, shader transitions, producer render (headless Chrome + ffmpeg), SDK, share links, Lambda/CloudRun renderers. | **HyperFrames Studio** (`src/lib/engine/hyperframes.ts`, `HyperframesPanel.svelte`): composition model with timed layers (background/brand/headline/subhead/caption/CTA), 4 templates, staggered easing sampler, lint-style quality gate, standalone HTML scene export in the same data-attribute contract, and in-browser canvas + `MediaRecorder` rendering (free engine; the upstream producer's Chrome/ffmpeg server render does not fit Workers, so the browser is the renderer). |
| [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | **AGPL-3.0** | Agentic video production: pipeline loader, scored provider selection, checkpointing, Backlot living-storyboard dashboard, reference-video remake ("paste a video"), style system, platform output profiles, quality gates, budget controls, decision audit trail, many provider integrations. | **Montage Studio** (`src/lib/engine/montage.ts`, `MontagePanel.svelte`): multi-source timeline assembly (gallery runs, uploads, remote URLs, YouTube reference/remake seeds), SRT caption track, pacing quality gates, generation-credit estimates (scored-selection/budget *concepts*), delivery manifest + SRT export, canvas sequencer with fades and local WebM export. AGPL code was **not** copied — adopting it would force GuruStudio itself to be AGPL. |
| [hypit-ai/hypit](https://github.com/hypit-ai/hypit) | Modified Apache-2.0 (**multi-tenant SaaS use requires a commercial licence**; logo retention) | "Clone any viral video with AI agents — 1 command, 100 variants." Agent pipeline (kernel/compiler/composition), caption engine, provider packages (image/speech/video), format examples (UGC ads, podcast repurposing, street interviews). | **Variant Lab** in the Shorts studio (`src/lib/engine/variants.ts`, `VariantLab.svelte`): from a topic/transcript, generate up to 100 scored variants (6 angles × hook/beats/caption/CTA) with transparent scoring reasons, optional Agnes hook rewrite via the existing agent endpoint, pack export, and one-click render through GuruStudio's credit-metered pipeline. Hypit code was **not** used — its licence bars multi-tenant hosted derivatives without a commercial licence. |
| [kalil0321/reverse-api-engineer](https://github.com/kalil0321/reverse-api-engineer) | MIT | Turn websites into APIs: browse/agent browsing captures HAR traffic, then an LLM writes typed clients (Python/TS/Go/Java/C#/PHP/Ruby/C/PowerShell); CLI with `agent --json` schema and exit codes. | **Connector Lab** in the Workflows studio (`src/lib/engine/connectors.ts`, `ConnectorLab.svelte`, `src/routes/api/connectors/probe/+server.ts`): HAR/OpenAPI import → deduplicated endpoint inventory with auth detection → typed TypeScript client, cURL, and a GuruStudio `ModelBinding` draft (secret references only, never values). Test calls run through an SSRF-hardened server probe (HTTPS/443 only, private-host and redirect-escape blocking, 15 s timeout, 32 KB cap). MIT attribution applies to the concept; implementation is original TypeScript. |

## Deliberately not adopted

- **Server-side render farms** (HyperFrames producer/Lambda/CloudRun, Hypit's
  executor/compiler): incompatible with Cloudflare Workers and unnecessary —
  the browser canvas + `MediaRecorder` path renders the same compositions
  locally for free.
- **Provider SDKs** from any upstream: GuruStudio keeps its own model catalog
  and credit-metered routing (`/api/generate`); new providers enter through
  Connector Lab drafts + maintainer-wired bindings.
- **AGPL / modified-Apache code**: see license column above. Concepts were
  reimplemented; no source files, assets, or branding were copied.

## Cost model (unchanged)

- Free: HyperFrames rendering, Montage assembly/rendering, Variant Lab
  generation/scoring, Connector Lab parsing/probing, all local previews.
- Credits: only actual model generation (image/video/voice/music via the
  existing wallet-metered routes). Local exports register runs with the
  `Browser engine (free)` model label so the gallery stays honest.
