# Yume cloud service

Yume uses a private Supabase guest session for each installation. The `dream-voice` Edge Function verifies the session, applies per-user daily limits, and calls OpenAI from the server. Recordings and generated artwork use private buckets. Journal entries and media are scoped to their owners by row-level security.

## Server configuration

Set `OPENAI_API_KEY` in the Edge Function environment. Supabase supplies its own function credentials. The app only needs the project URL and publishable key from `.env.example`.

| Operation | Default model | Optional server override |
| --- | --- | --- |
| English transcription | `gpt-transcribe` | |
| English dual-lens analysis | `gpt-5.4-mini` | `OPENAI_TEXT_MODEL` |
| Dream illustration | `gpt-image-2.6-flare` | `OPENAI_IMAGE_MODEL` |
| Greeting and pause prompts | `gpt-realtime-2.1-mini` with Shimmer | |

Choose overrides that support the existing endpoints and response formats. The text model needs Structured Outputs. The image model needs to support JPEG output. Analysis can still complete when illustration generation fails, and the app can fall back to device speech when hosted speech is unavailable. The function voices only Yume’s fixed English call lines. Journal audio is transcribed after the call ends.

## Local development

With the Supabase CLI and Docker running, start the local stack and serve the function. Save the server key in an environment file outside the app folder.

```sh
supabase start
supabase status
supabase functions serve dream-voice --env-file PATH_TO_SERVER_SECRETS_ENV
```

Copy the local API URL and publishable key from the CLI into the app's `.env`, then restart Expo. For a physical device, use a server address reachable from the device. Without cloud configuration, use **Test Incoming Call** and **Use sample dream** to try the call and a sample reading.

The project configuration disables legacy gateway JWT verification for `dream-voice`. The function verifies the caller's access token with Supabase Auth, which also supports projects with asymmetric signing keys.
