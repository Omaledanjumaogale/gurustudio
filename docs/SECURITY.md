# Security and privacy

## Principles

1. **Local by default.** Projects, prompts and renders live in the browser unless cloud sync is explicitly connected.
2. **No secret in the bundle.** Provider keys are entered at runtime and stored in this browser's localStorage; they are excluded from snapshots and sync.
3. **Least authority.** Server routes are stateless, validate every field and never mutate a workspace.
4. **Honest gating.** Trial download blocking is a product gate, not a security boundary. Real enforcement belongs on the server.

## Threat model

| Risk | Mitigation in this repository |
| --- | --- |
| XSS through prompt or metadata | Svelte escapes interpolations; no `{@html}` with user content; CSP restricts scripts |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| MIME sniffing | `X-Content-Type-Options: nosniff` |
| Referrer leakage | `Referrer-Policy: strict-origin-when-cross-origin` |
| SSRF via metadata proxy | YouTube host allowlist, fixed upstream URL, 6.5s timeout, no arbitrary fetch |
| Oversized JSON | Body fields bounded; Convex snapshot capped at 1.5 MB |
| CSRF | SvelteKit `checkOrigin`; JSON APIs reject non-JSON bodies |
| Secret exfiltration | Keys are never added to `snapshot()`; no `PUBLIC_*` secret |
| Supply chain | Small dependency set; lockfile committed; no postinstall scripts authored here |

## Headers

`static/_headers` sets hardening headers for Cloudflare Pages. `svelte.config.js` adds a SvelteKit CSP with hashed inline scripts.

Recommended production CSP:

```text
default-src 'self';
script-src 'self' 'nonce-…';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://i.ytimg.com https://img.youtube.com;
media-src 'self' data: blob:;
connect-src 'self' https://*.convex.cloud wss://*.convex.cloud;
font-src 'self' data:;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
```

## Authentication and authorization

Identity is real: D1 accounts with PBKDF2 password hashing, server-issued `gs_session` cookies, Google/GitHub OAuth and E-WIN identity codes. `hooks.server.ts` redirects every `/app*` request to `/login` when there is no session, and `/app/admin` additionally requires `role = superadmin`.

Credit spending is enforced server-side: `/api/generate` debits the ledger once and returns `402` when funds are short. The client never self-charges.

Still to add before multi-tenant scale:

- workspace membership checks for shared projects;
- rate limiting per identity and IP on generation and MCP endpoints (a `AUTH_LIMITER` binding is already wired for auth);
- short-lived signed URLs for media downloads.

**The current `gateDownload()` is UI entitlement, not cryptographic enforcement.** A determined user can read local state. Do not treat it as a paywall for valuable assets until downloads are served by an authorized backend.

## MCP endpoint

`/api/mcp` is intentionally read/plan-only: it returns plans and envelopes and never mutates a workspace or spends credits. It is public in this build for interoperability. In production, require a bearer token, bind it to a workspace, rate-limit `tools/call`, and disable CORS wildcard if the endpoint is not meant for browser clients.

## Billing

Plan changes in the demo are local. A production billing integration must:

- create checkout sessions server-side;
- verify webhook signatures (Stripe or Paystack);
- update entitlements in Convex, not in browser storage;
- reconcile failed renewals and refunds;
- keep an immutable audit log.

## Data handling

- Prompt text may contain personal or confidential material. It is stored locally and, if sync is on, in your Convex deployment.
- YouTube metadata is fetched server-side from the official oEmbed endpoint; only the video id and public metadata are used.
- Voice dictation uses the browser's SpeechRecognition; audio handling depends on the browser vendor.
- No analytics, trackers or third-party pixels are included.

## Dependency licences

Runtime dependencies are permissively licensed (MIT, ISC, Apache-2.0). Upstream projects studied for architecture are **not vendored**. `302ai/302_video_generator` (AGPL-3.0), `wide-trace/open-higgsfield` (no licence), `pttxgaf/openart` (no licence) and `yueai.ai` (proprietary) were not copied. See `docs/RESEARCH.md`.

## Reporting

Report a vulnerability privately to the repository owner. Do not open a public issue for an unpatched exploit.
