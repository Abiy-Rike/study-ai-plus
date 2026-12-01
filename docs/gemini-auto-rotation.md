# Gemini automatic model selection

Auto mode defaults on for new preferences. Explicit legacy preferences remain manual until changed. Save Selection persists the mode in an HTTP-only cookie. Model discovery supplies the server-verified free-tier-capable text generation pool, in priority order. Manual card selection disables automatic rotation. Refresh reads preferences without silently overwriting them.

The gateway tries each eligible model at most once on HTTP 429, HTTP 503, or a local quota denial, preserving the request payload. Manual mode uses only the selected model; legacy optional fallback remains supported. Invalid credentials, malformed requests and other failures stop immediately. Cooldowns remain enforced. Pool testing uses the same path and reports the actual responding model. Browser-supplied model lists cannot expand the verified pool.

Free-tier eligibility comes from the official pricing catalog intersected with models.list for the connected key. This is not billing-tier discovery. Specialized audio/image-output models are not compatible with these text/JSON features. Quotas remain project-scoped and local counts are estimates.

Validation: mocked multi-model 429 and 503 rotation, exhaustion, manual isolation, authentication stop, unchanged payloads, actual responding model, and TypeScript checks.

Pricing reviewed against https://aistudio.google.com/docs/pricing on 2026-11-15. The catalog must be maintained as Google changes availability. Discovery alone does not disclose pricing.
