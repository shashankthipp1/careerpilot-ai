# careerpilot-ai
AI-powered job search and recruiter outreach dashboard.

## Launch guide

The app uses Next.js App Router, TypeScript, Tailwind and Supabase. Use Node 24 and npm. For a local build run npm ci, npm run check, npm run lint, npm test, npm run build and npm start. For development use npm run dev. Copy .env.example to .env.local first and configure the values below. Keep .env.local private.

### 1. Database and authentication

Open project rgksuyfpvsdzazfzfwii in Supabase. In SQL Editor run supabase/migrations/202612210001_workspace.sql once on a project without conflicting tables. It creates tables in one transaction. If a name conflicts, stop and review the schema. Alternatively use the Supabase CLI from the repository root against a linked project with matching migration history.

    npx supabase login
    npx supabase link --project-ref rgksuyfpvsdzazfzfwii
    npx supabase db push --dry-run
    npx supabase db push

Enable email authentication. Under Authentication → URL Configuration set Site URL to the production origin. Add both /auth/callback and /auth/callback?reset=1 as full redirect URLs under that origin and under http://localhost:3000 for local testing. Use the same browser for signup or password recovery and opening the email link.

### 2. Hosting

In Vercel select Add New → Project, authorize GitHub and import shashankthipp1/careerpilot-ai. Use the repository root, Next.js preset and npm defaults. Ensure the production branch contains the build by merging careerpilot-build into main after review or choosing careerpilot-build as the production branch. Set these variables for production before deploying. Use separate projects and credentials for previews. If the assigned domain changes, update all origins and redeploy.

| Variable | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | https://rgksuyfpvsdzazfzfwii.supabase.co |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Supabase project publishable key |
| SUPABASE_SERVICE_ROLE_KEY | Private Supabase service role key for server operations including rate limits |
| APP_URL | Exact production origin with https and no trailing slash, or http://localhost:3000 locally |
| GEMINI_API_KEY | Sensitive Google AI Studio key for Gemini 3.5 Flash-Lite. A 404 or 503 retries with Gemini 3.1 Flash-Lite. Redeploy after saving. |
| OPENAI_API_KEY | Private key with Responses API access to gpt-4.1-mini |
| GOOGLE_CLIENT_ID | Google web client ID |
| GOOGLE_CLIENT_SECRET | Google web client secret |
| CRON_SECRET | Random private value of at least 32 bytes from a password manager |

Only the two NEXT_PUBLIC values belong in the browser. Enter all other values directly in the host settings. Never send secrets in chat. Click Deploy, check the build logs and open the production URL. Verify Vercel registered /api/cron daily at 03:00 UTC. Check the automation log after the first run. No scheduled job sends email.

### 3. Gmail

In Google Cloud enable Gmail API, configure the consent screen and add your account as a test user. Request gmail.readonly and gmail.send. Create a Web application OAuth client with the exact production APP_URL followed by /api/mail/callback as an authorized redirect URI. Add http://localhost:3000/api/mail/callback for development. Save the ID and secret in hosting settings and redeploy. Sign in, choose Settings → Connect Gmail and consent. The displayed address identifies the saved connection. A failed refresh requires reconnection. Disconnect removes the stored token. Revoke access separately in your Google account. Public distribution may require Google verification and a security assessment.

### 4. Acceptance checks

- Create two accounts. Save a private recruiter with one and check isolation with the other. Test password reset and sign-out.
- Enter profile and resume text. Settings accepts IANA time zones such as Asia/Kolkata. Job search links open external results. Save jobs manually and set Applied date only after applying.
- Message Studio defaults to Gemini. Only message type, style and job title go to Gemini. Keep personal details out of the title. Names and company are substituted in the browser. Selecting OpenAI shares form content, profile and latest saved resume text with OpenAI. No automatic provider switching. Review the result before saving. Use draft transfers the body. LinkedIn sending is manual. Mark a record Sent to begin tracking.
- Test Gmail only with an address you control. Review the recipient, subject and body before approving. A send attempt permanently claims the draft ID. On an uncertain result check Gmail Sent before making any new draft. Reply in the same thread from the original recipient and use Check replies. Verify that pending tasks close.
- Day zero is the initial send. Reminders for days 3, 7 and 14 use calendar dates. Additional custom dates create separate tasks. Reminders appear in the dashboard only.

### Scope and operational limits

Personal workspace scale. Lists load all owner records in batches and paginate locally. Associations use names and task source IDs. Resumes store text and optional links. For future job feeds, map authorized provider results to the job_opportunities fields in app/model.ts and deduplicate source URLs before user-approved import. No automatic applications.

Sync checks the 30 least recently updated open tracked threads per account per run, with retries for transient read errors. It does not import unrelated mail or match new threads. Cron processes accounts sequentially under a 60-second budget. Review batching and monitoring before increasing volume. Gmail refresh tokens are in a server-only database table without additional application-level encryption. Consider managed token encryption before public rollout. This repo does not provision external services or certify provider approval.


