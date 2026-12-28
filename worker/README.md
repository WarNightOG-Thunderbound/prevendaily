# Prevendaily AI proxy (Cloudflare Worker)

Minimal secure endpoint that lets the Prevendaily frontend generate
structured outbreak-scenario event drafts via an AI provider — **without
ever exposing the provider API key to the browser**.

## Why a Worker?

Firebase Spark has no server-side compute (Cloud Functions require the
Blaze plan). The AI key must stay server-side, so we need a tiny HTTPS
endpoint. Cloudflare Workers are free (100k requests/day) — no paid
services introduced.

## API

`POST /api/ai/event`

```json
{
  "prompt": "Start a vaccination campaign in Lahore",
  "context": {
    "availableRegionIds": ["lahore", "karachi"],
    "durationDays": 160,
    "existingDiseaseIds": ["influenza"]
  }
}
```

Response: `{ "draft": { ...EventDraft } }` — the frontend schema-validates
this again before showing it for review.

## Setup

```bash
npm install
npx wrangler login
npx wrangler secret put AI_API_KEY   # your provider key
npx wrangler secret put AI_MODEL     # e.g. gpt-4o-mini
npx wrangler deploy
```

Then set `VITE_AI_ENDPOINT=https://<worker>.<subdomain>.workers.dev/api/ai/event`
in the app's `.env.local`.

For local development: `npx wrangler dev` serves on `localhost:8787`; the
Vite dev server already proxies `/api` there.

## Notes

- Rate limit: 20 requests / 10 min / IP (in-memory; best-effort).
- `AI_BASE_URL`/`AI_MODEL` secrets allow switching providers without code changes.
- The worker never trusts model output blindly — the frontend re-validates
  against the event schema (`src/services/ai/validate.ts`).
