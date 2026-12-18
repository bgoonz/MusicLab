---
name: ai-music
description: >-
  Reference for AI-generated music (backing tracks, jingles) with the ElevenLabs Music API, which
  Practice Lab does not use yet. Use only when Bryan asks about generating music with AI; it costs
  money and needs his OK and key first.
---

# AI music (ElevenLabs Music API)

**Not wired up.** Nothing in the app calls ElevenLabs, and there is no key. Before any code: Bryan's OK
for the spend and the design, and Bryan adds the key himself (`wrangler secret put ELEVENLABS_API_KEY`).
Never run ElevenLabs' CLI onboarding (it signs in and stores keys) and never put a key in the sandbox,
the browser or a doc.

## Try the free paths first

- **Backing tracks:** `lab.band` builds drums, bass, chords and a click from a chart, on the clock, in
  any tempo or key, and Stop works. Generated audio can't follow a tempo change, a loop range or a
  transposition the way the band does.
- **Parts of a real song:** stems separation on Modal (Song Studio; `apps/worker/src/stems.ts`).

Generated audio suits what the band can't do: a style or texture to play over, ear-training material.

## If Bryan says yes: the shape

Copy the stems service's shape ([song-studio.md](../../../docs/features/song-studio.md#stems-live-17-december-2026)):
the call goes through the Worker (key as a secret, App Check, a ticket); a per-account free allowance,
then a ledger hold on credits; nothing shows until the Worker says it's set up; each result is cached by
its request so the same prompt is never paid twice. It must fail soft: a failure falls back to the band
or to nothing, never blocks a tool. No dollar values in the UI.

## API essentials

REST: `POST https://api.elevenlabs.io/v1/music?output_format=mp3_48000_192`, header `xi-api-key`, JSON
body, audio bytes back. `POST /v1/music/detailed` also returns the composition plan and metadata. JS
SDK: `@elevenlabs/elevenlabs-js`, `client.music.compose({ prompt, musicLengthMs, modelId })`. In the
Worker plain `fetch` is simpler than the SDK's Node streams.

| Field | Notes |
|---|---|
| `model_id` | Pass `music_v2_5` (the API still defaults to `music_v1`) |
| `prompt` + `music_length_ms` | 3,000–600,000 ms. Or a `composition_plan`, never both |
| `force_instrumental` | `true` for backing tracks (prompt mode only) |
| `composition_plan.chunks[]` | Up to 30, 3 s–10 min in all; each `text` (`[Verse]`, lyrics, cues), `duration_ms` 3,000–120,000, `positive_styles`/`negative_styles` (English; genre and instruments go here, 6–7 on the first chunk), `context_adherence` `low`/`medium`/`high` |

For practice material, put the tempo in BPM, the key, the meter and "instrumental, steady tempo" in
the prompt, then **measure** the result's tempo before lining it up with `lab.clock` or the looper:
nothing guarantees it lands exactly.

Prompts can't name artists, bands or copyrighted lyrics: a `bad_prompt` (or `bad_composition_plan`)
error carries a `prompt_suggestion`. Other errors: 401 bad key, 422 bad parameters, 429 rate limit.
Streaming, inpainting, video-to-music and finetunes exist too; read
https://elevenlabs.io/docs/api-reference/music only if one is asked for.

Trimmed from elevenlabs/skills `music` (MIT).
