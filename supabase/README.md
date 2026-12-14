# Yume cloud service

Yume uses a private Supabase guest session for each installation. The `dream-voice` Edge Function verifies the session, applies per-user daily limits, and calls OpenAI from the server. Recordings and generated artwork use private buckets. Journal entries and media are scoped to their owners by row-level security.

## Server configuration

Set `OPENAI_API_KEY` in the Edge Function environment. Supabase supplies its own function credentials. The app only needs the project URL and publishable key from `.env.example`.

For the GitHub Android build, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as repository Actions variables. Deploy `dream-voice` after updating the function. Keep the OpenAI key and Supabase service key on the server.

| Operation | Default model | Optional server override |
| --- | --- | --- |
| English transcription | `gpt-transcribe` | |
| English follow-ups and dual-lens analysis | `gpt-5.4-mini` | `OPENAI_TEXT_MODEL` |
| Dream illustration | `gpt-image-2.6-flare` | `OPENAI_IMAGE_MODEL` |
| Greeting and pause prompts | `gpt-realtime-2.1-mini` with Shimmer | |

Choose overrides that support the existing endpoints and response formats. The text model needs Structured Outputs. The image model needs to support JPEG output. The function can transcribe a recorded turn and use the conversation so far to generate a follow-up. Yume saves a local reading before requesting cloud analysis. Automatic voice selection tries hosted speech for the greeting, preview, short English follow-up questions, and farewell. Choosing an installed voice uses the phone’s speech engine. Deploy the updated `dream-voice` function to enable the new script.

## Local development

With the Supabase CLI and Docker running, start the local stack and serve the function. Save the server key in an environment file outside the app folder.

```sh
supabase start
supabase status
supabase functions serve dream-voice --env-file PATH_TO_SERVER_SECRETS_ENV
```

Copy the local API URL and publishable key from the CLI into the app’s `.env` before building the app. Use a server address the device can reach. **Preview Morning Call** in **Rest** also works with the on-device interviewer.

The project configuration disables legacy gateway JWT verification for `dream-voice`. The function verifies the caller's access token with Supabase Auth, which also supports projects with asymmetric signing keys.
