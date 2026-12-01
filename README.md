# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

### Gemini BYOK quota configuration

Set a stable server-side `ENCRYPTION_SECRET` in production. A student's key is read from their encrypted HTTP-only cookie. Users who previously depended solely on the shared server key file must reconnect.

The gateway uses exact standard-generation model IDs from Google's [pricing catalog](https://ai.google.dev/gemini-api/docs/pricing) intersected with the connected key's model discovery response. A free-tier-capable model can incur charges on a paid project. Use a free-tier project for free-tier operation.

Set `GEMINI_LOOKUP_PROJECT=true` to resolve project numbers using Google Application Default Credentials with API Keys lookup permission. Alternatively provision `GEMINI_QUOTA_PROJECTS` as a JSON object mapping SHA-256 hex key fingerprints to verified Google project numbers. Keys with unknown ownership share a conservative scheduling pool.

Set `GEMINI_QUOTA_LIMITS` from the project's AI Studio limits, for example `{"123456789":{"gemini-3.5-flash-lite":{"rpm":15,"rpd":500,"tpm":250000}}}`. The example is illustrative. Unconfigured models use application caps of 5 RPM, 20 RPD and 64,000 estimated input TPM. The scheduler reserves 10% headroom and allows two simultaneous requests per project and model. Counters and cooldowns are local to one running server process and reset on restart. Run `npm run test:quota` for mocked verification.

### Automatic Gemini routing

In AI Settings, enable Auto-Select & Rotate Free Models and choose Save Selection. Each server-verified eligible text model is tried at most once on quota or overload failures. Clicking a model selects manual mode. Test Auto-Pool reports the responding model. New preferences default to automatic routing; existing manual preferences are preserved. Pricing eligibility is maintained in `src/lib/ai/model-manager.ts` and intersected with key-specific discovery. See `docs/gemini-auto-rotation.md`.
