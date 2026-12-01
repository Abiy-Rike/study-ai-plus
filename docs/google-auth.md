# Google authentication

Auth.js v5 implements Google authorization code flow with PKCE, state, nonce, and openid/email/profile scopes. Sessions use encrypted HttpOnly cookies. The route normalizes headers only after verifying the exact configured tunnel or localhost origin. Set AUTH_PUBLIC_ORIGIN when the tunnel changes and register the new address in Google Cloud. Do not set AUTH_URL or NEXTAUTH_URL: this deployment supports two origins concurrently.

The existing email/password form is a local prototype, not a password authentication service. It remains on localhost only. Public study pages and AI endpoints require a verified Google session. Existing IndexedDB records remain untouched. Google users have an isolated ID namespace derived from Google sub; email addresses are never used to link local accounts. Authentication does not sync study records across browsers or origins.

SQLite stores users and Google account mappings in .data/auth.sqlite, with a unique provider/subject key and transactional creation/update. No database port is exposed. Use Node 22.13+ (Node 24 recommended) and persistent writable disk. Back up this database and keep AUTH_SECRET stable. For multiple application servers, migrate this registry to a shared database before deployment.

## Configuration

Copy .env.example to .env.local, preserving unrelated environment variables. Populate AUTH_GOOGLE_SECRET from the downloaded Google web credential, and generate AUTH_SECRET with a cryptographically secure generator (at least 32 random bytes). Never prefix secrets with NEXT_PUBLIC. Environment and client credential JSON files are ignored by Git. Restart the app after changes.

Register these JavaScript origins in Google Cloud project sturdy-willow-471715-r2:
- https://bq8wt13n-9002.eun1.devtunnels.ms
- http://localhost:9002

Register these exact callback URIs:
- https://bq8wt13n-9002.eun1.devtunnels.ms/api/auth/callback/google
- http://localhost:9002/api/auth/callback/google

If using 127.0.0.1 instead of localhost, register that origin and matching callback too. Add Google test users while the consent screen is in Testing. Forward only application port 9002 in VS Code and make the tunnel publicly reachable. A private tunnel can intercept the callback before it reaches the app.

Run npm run dev. Production: npm run build followed by npm start -- -p 9002. Do not use the old static build directory or output: export.

Live Google consent, first/returning account sign-in, refresh, logout and reauthentication require configured credentials and a browser user. Automated checks cannot prove that Google Cloud settings or tunnel visibility are correct.

## Implementation files

- src/auth.ts, src/app/api/auth/[...nextauth]/route.ts: Google provider, server token exchange, session callbacks and host normalization.
- src/lib/auth-origin.ts, src/middleware.ts: allowlisted origins, safe redirects, public-page/API/server-action protection.
- src/lib/auth-users.ts: SQLite users/accounts registry with transactional unique Google sub mapping.
- src/components/auth/google-button.tsx, session-bridge.tsx, login-form.tsx, signup-form.tsx: sign-in/sign-up controls, session-to-profile integration, local prototype access.
- src/lib/auth-logout.ts; main-nav.tsx, user-nav.tsx and profile/page.tsx: verified session logout, alongside existing Gemini disconnection.
- src/lib/db/index.ts, src/app/(main)/layout.tsx: Google study-data namespace and session initialization before rendering study pages.
- .env.example, .gitignore, next.config.ts, package.json/package-lock.json, .eslintrc.json, tsconfig.json: configuration, dependencies, callback-log suppression and checks. JSX text escaping was corrected on seven existing screens so ESLint can run.
- tests/google-auth.test.cjs, tests/google-oauth-flow.test.cjs: policy, identity and mocked OAuth flow regression tests.

## Verification on 2026-11-16

Five authentication tests cover trusted hosts, redirects, unique account mappings, signed sessions, mocked Google authorization/token exchange, PKCE/state/nonce, both callback origins, session cookies, canceled consent and logout. Twenty Gemini regression tests pass. TypeScript passes; ESLint passes with existing hook/font/image warnings. Production builds complete with existing Genkit telemetry/Handlebars warnings.

Chrome checks at 1440px and 390px confirmed login/signup Google buttons, layout and missing-configuration messages. Configured OAuth initiation was subsequently verified through the running server for both local and simulated forwarded-host requests using Google's discovery service. This confirms callback construction; it does not prove real tunnel connectivity or successful consent.

The configured client ID matches the requested Google application, a non-placeholder client secret is present, and the configured secrets were not found in generated client bundles. Values were not printed. Direct public tunnel requests timed out from this environment. Live Google consent and Google Cloud authorized-URI/test-user settings remain to be verified after the tunnel is reachable.

Configured Chrome checks also pass at 1440px and 390px: the Google button initiates navigation to Google with the expected callback and PKCE challenge, and canceled-consent messages render correctly. Navigation was intercepted before account selection; no live Google identity was used.

## Public visibility verification — 2026-11-16

VS Code Ports showed 9002 already set to Public at https://bq8wt13n-9002.eun1.devtunnels.ms/. Direct public checks now pass: login and provider discovery return 200, the dashboard redirects to the HTTPS login page (307), and anonymous AI API access is denied (401). Public OAuth initiation returns Google's authorization URL with the exact HTTPS callback, PKCE, state, nonce and Secure cookies.

Real proxy testing revealed that VS Code rewrites Origin to http://localhost:9002 while preserving the public x-forwarded-host. Auth POST validation now accepts that exact local rewrite only for the configured HTTPS tunnel; foreign origins remain rejected. Next server actions allow the local forwarding origins for the same reason. Six authentication tests and TypeScript pass.

A fresh browser displays Microsoft's one-time developer-tunnel warning before the app. The automated browser check stopped at that warning. Visitors need to acknowledge it themselves. This is separate from private/public visibility. Live Google account consent remains a user verification step. Keep VS Code forwarding and the app server running; the URL is not permanent production hosting.
