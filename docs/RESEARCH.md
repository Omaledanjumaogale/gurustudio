# Upstream research

GuruStudio is an independent implementation. This document records what was studied, which architectural patterns informed the build, and where code was deliberately **not** reused.

## Method and limits

- Analysis was performed against public source repositories and READMEs, not compiled binaries.
- **REA** was loaded as the reverse-engineering workflow reference. It was used to reason about app surfaces, state and integration seams.
- **Ghidra** was not available in this environment (no `ghidraRun`, and the targets here are source repositories rather than native binaries). No decompilation was performed.
- No repository was cloned wholesale into the product. Patterns were reimplemented in SvelteKit/TypeScript.
- The collected metadata, READMEs and tree summaries used for the audit were working notes and are not shipped in this repository; the matrix below is the record of what was studied.

## Repository matrix

| Repository | License | What was studied | What GuruStudio implements |
| --- | --- | --- | --- |
| `HKUDS/ViMax` | MIT | Agentic director/screenwriter/producer loop; concept-to-video pipeline | Storyboard planner, project creation, queue and studio routing |
| `Lightricks/LTX-Video` | Apache-2.0 | Synchronized audio/video, multi-keyframe conditioning, 3D camera language, extension, LoRA, 4K targets | LTX-2 family and route metadata; synchronized A/V flags; camera grammar in shots |
| `Wan-Video/Wan2.2` | Apache-2.0 | 4–12s 720p clips, multi-shot stories, checkpoint resume, manual mode | Wan family/routes; checkpointed queue; multi-shot story planning |
| `genmoai/mochi` | Apache-2.0 | Open video model packaging and inference ergonomics | Mochi family/routes; provider-adapter envelope |
| `hpcaitech/Open-Sora` | Apache-2.0 | Efficient video production, model routing | Open-Sora family; route expansion |
| `FlashML-org/FreeVideo` | Apache-2.0 | Low-VRAM local inference, hardware-adaptive acceleration | FreeVideo family; local-first positioning |
| `mutonby/openshorts` | MIT | AI moment detection, face tracking, 9:16 reframing, subtitles, dubbing, MCP | Clipping engine, layout rules, SRT/VTT, MCP surface |
| `itsPremkumar/Automated-Video-Generator` | MIT | Autonomous pipeline, free TTS, auto-editing, captions, single-task operations | Workflow pipeline toggles, local TTS, caption export |
| `lcy362/agnes-video-generator` | MIT | 4–12s 720p, multi-shot stories, free narration/subtitles, no watermark | Agnes family, narration and caption defaults |
| `Anil-matcha/Open-Generative-AI` | MIT | 800+ model catalog, one prompt bar, per-model settings | Unified model catalog and route picker |
| `jamiepine/voicebox` | MIT | Clone, dictate, create; local voice studio | Voice panel, dictation, voice library, WAV render |
| `kalil0321/reverse-api-engineer` | MIT | Typed client derivation, agent-driven app analysis | Research workflow only; no runtime dependency |
| `morluto/rea` | MIT | Agentic reverse engineering and evidence workflow | Research workflow only; no runtime dependency |
| `wide-trace/open-higgsfield` | **No license** | Prompt bar, per-model settings, gallery | High-level UX inspiration only; **no code reused** |
| `302ai/302_video_generator` | **AGPL-3.0** | Provider UI concepts | **No code reused**; independently implemented UI |
| `pttxgaf/openart` | **No license / effectively empty** | Metadata only | **No code reused** |
| `yueai.ai` | **Proprietary site** | Public product positioning | **No code reused** |

## Patterns that shaped the build

### 1. Agentic director loop
ViMax's strongest idea is that a single concept should produce a production plan, not just a prompt. GuruStudio makes `planStoryboard()` the first-class object: genre, logline, cast, shot list, camera, lighting, sound and estimated credits. A project can be created directly from that plan.

### 2. Model breadth without UI sprawl
Open-Generative-AI demonstrates the value of a single prompt bar over hundreds of models. GuruStudio keeps one composer but exposes a route table per model. Forty families × two variants × twelve routes yields 960 routes without 960 bespoke screens.

### 3. Shorts are a composition problem
OpenShorts' important insight is that a 9:16 cut is not a centre crop. GuruStudio encodes explicit layout decisions:

- two faces → stack vertically, captions on the seam;
- one face → face-tracked close crop;
- presenter + product → split;
- establishing shot → protected wide.

`chooseShortLayout()` is shared by the UI and the API so the rule cannot drift.

### 4. Local engines make the product legible
FreeVideo, Agnes and Voicebox all emphasise running with what you have. GuruStudio ships local procedural PNG, WebM, WAV and ZIP output so every workflow is demonstrable without keys. Remote providers plug into the same envelope.

### 5. Checkpointed production
Wan's long-task mode and resume behaviour informed the queue: each shot is a checkpoint, cancellation is safe, retries are deterministic, and a failed provider can be rerouted without losing finished frames.

### 6. MCP as a product surface
OpenShorts and REA treat agent access as a first-class API, not an afterthought. GuruStudio exposes both directions: it consumes MCP servers and publishes its own `/api/mcp` tools.

## Deliberate exclusions

- No AGPL code from `302ai/302_video_generator`.
- No code from unlicensed `wide-trace/open-higgsfield` or `pttxgaf/openart`.
- No attempts to bypass paywalls, DRM, rate limits or provider terms.
- No bundled model weights. The catalog describes routes; weights remain with their publishers.
- No copied visual assets. All artwork, icons and design are original and procedurally generated.

## Attribution

Model and project names remain the property of their authors. If you enable a remote route, comply with that provider's licence and terms. Apache-2.0 and MIT notices for upstream projects are available in their repositories; no upstream source is vendored here.
