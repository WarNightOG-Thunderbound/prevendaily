/**
 * Prevendaily AI proxy — Cloudflare Worker (free tier).
 *
 * WHY THIS EXISTS: Firebase Spark has no server-side compute (Cloud
 * Functions require Blaze). The AI provider API key must never reach the
 * browser, so we need a minimal secure endpoint. A Cloudflare Worker is
 * free (100k requests/day) and sufficient for low-volume event generation.
 *
 * DEPLOY:
 *   cd worker
 *   npm install
 *   npx wrangler secret put AI_API_KEY        # provider key — never in code
 *   npx wrangler secret put AI_MODEL          # e.g. "gpt-4o-mini" or your model
 *   npx wrangler deploy
 *
 * Then set VITE_AI_ENDPOINT=https://<worker>.<subdomain>.workers.dev/api/ai/event
 * in .env.local (or configure a Firebase Hosting rewrite to the worker).
 *
 * The worker validates the request, rate-limits by IP, calls the provider's
 * OpenAI-compatible chat endpoint, extracts JSON, and returns it. The
 * FRONTEND additionally schema-validates the draft before use.
 */

interface Env {
  AI_API_KEY: string
  AI_MODEL?: string
  AI_BASE_URL?: string // OpenAI-compatible base, default https://api.openai.com/v1
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

// Naive per-IP rate limit: 20 requests / 10 min (in-memory; resets on isolate recycle).
const hits = new Map<string, number[]>()
const WINDOW_MS = 10 * 60 * 1000
const MAX_HITS = 20

function rateLimited(ip: string): boolean {
  const now = Date.now()
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (arr.length >= MAX_HITS) return true
  arr.push(now)
  hits.set(ip, arr)
  return false
}

const SYSTEM_PROMPT = `You convert public-health scenario requests into structured JSON event drafts for a disease simulator.

Return ONLY a JSON object (no markdown) with this shape:
{
  "name": string,
  "category": one of ["disease-introduction","mutation","environmental","population-movement","healthcare-capacity","intervention","vaccination-campaign","closure","custom"],
  "description": string,
  "regionIds": string[] (must be chosen ONLY from the provided availableRegionIds; empty array = all regions),
  "startDay": integer >= 0 and <= durationDays,
  "durationDays": positive integer or omit,
  "effects": { optional numeric keys: betaMultiplier, contactMultiplier, mobilityMultiplier, vectorCapacityMultiplier, vaccinationFraction (0-1), dailyExposedInflow, initialInfectious, healthcareCapacityIndex },
  "assumptions": string[],
  "fictional": boolean,
  "proposedDisease": optional { "id","name","pathogenCategory","modelType" ("seir"|"vector-host"),"beta","sigma","gamma","limitations": string[], "vector" optional }
}

Rules:
- All scenarios are HYPOTHETICAL. Set fictional=true unless the user cites a real evidence-based policy.
- Only use regionIds from availableRegionIds.
- Effects must be plausible multipliers/rates, not arbitrary.
- For disease-introduction, include proposedDisease with reasonable SEIR parameters.
- Keep descriptions concise and honest about assumptions.`

const PLAN_SYSTEM_PROMPT = `You are a public-health scenario planner for a disease transmission simulator. Convert the user's plain-language request into a structured JSON scenario draft.

Return ONLY a JSON object (no markdown) with this shape:
{
  "diseaseId": string (optional — one of the catalogue ids if provided in context, else omit),
  "disease": optional custom disease { "id","name","pathogenCategory","modelType" ("seir"|"vector-host"),"beta","sigma","gamma","limitations": string[], "vector" optional {mosquitoesPerHuman,bitingRate,mosquitoMortality,probVectorToHuman,probHumanToVector} },
  "regionIds": string[] (ONLY from context.availableRegionIds; empty = all),
  "originRegionId": string (one of regionIds),
  "initialInfectious": number,
  "initialExposed": number,
  "durationDays": integer 7–730,
  "policies": [{
    "name": string,
    "description": string,
    "category": one of ["movement","closure","capacity","vaccination","vector-control","healthcare","custom"],
    "target": one of ["general-population","commercial-stores","schools","public-transport","eligible-population","mosquito-vectors","healthcare","custom"],
    "regionIds": string[] (subset of scenario regions; empty = all scenario regions),
    "startDay": integer >= 0,
    "endDay": integer > startDay or omit,
    "schedule": { "daysOfWeek": [0-6, 0=Sunday] optional, "startHour": 0-23 optional, "endHour": 1-24 optional — endHour <= startHour means overnight wrap },
    "effects": { optional numeric keys: contactMultiplier, mobilityMultiplier, vectorCapacityMultiplier, isolationRate (0-1), vaccinationDailyCapacity (persons/day), vaccinationCoverageTarget (0-1) },
    "compliance": number 0-1,
    "priority": integer
  }],
  "assumptions": string[],
  "warnings": string[],
  "clarifications": string[] (questions you could not resolve — empty if none)
}

Rules:
- All scenarios are HYPOTHETICAL. You configure the scenario ONLY — you never produce simulation results or predictions.
- Use ONLY regionIds from context.availableRegionIds.
- Recurring schedules: "every Friday" → schedule.daysOfWeek [5]; "9 PM to 6 AM" → startHour 21, endHour 6 (overnight wrap); "every day" → omit daysOfWeek.
- "Close schools" → target "schools"; "stores/shops/markets" → "commercial-stores"; "transport/bus/metro" → "public-transport"; "vaccination" → "eligible-population" (use vaccinationDailyCapacity + vaccinationCoverageTarget); "mosquito/vector control" → "mosquito-vectors" (vectorCapacityMultiplier); lockdown/curfew/distancing → "general-population".
- Multipliers are fractions of normal activity: 0.5 = half. Capacity "70%" → multiplier 0.7.
- If the request is ambiguous, fill reasonable defaults AND list the assumption in "assumptions" or ask in "clarifications".
- Keep descriptions concise and honest about assumptions.`

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', ...CORS },
      })

    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })

    const url = new URL(request.url)
    // Accept /api/ai/plan, /api/ai/event, and bare worker root (defaults
    // to the event endpoint for backward compatibility with deployments
    // that set VITE_AI_ENDPOINT to the worker origin only).
    const isPlan = url.pathname.endsWith('/api/ai/plan') || url.pathname.endsWith('/plan')
    const isEvent = !isPlan && (
      url.pathname === '/' ||
      url.pathname.endsWith('/api/ai/event') ||
      url.pathname.endsWith('/event')
    )
    if (!isPlan && !isEvent) {
      return json({ error: 'Not found' }, 404)
    }
    // Health check for uptime monitors / debugging.
    if (request.method === 'GET') {
      return json({ ok: true, service: 'prevendaily-ai-proxy', plan: isPlan, event: isEvent })
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

    if (!env.AI_API_KEY) {
      return json({ error: 'AI backend not configured' }, 503)
    }

    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    if (rateLimited(ip)) {
      return json({ error: 'Rate limit exceeded — try again later' }, 429)
    }

    let payload: { prompt?: unknown; context?: unknown }
    try {
      payload = await request.json()
    } catch {
      return json({ error: 'Invalid JSON body' }, 400)
    }
    const prompt = typeof payload.prompt === 'string' ? payload.prompt.slice(0, 2000) : ''
    if (!prompt.trim()) return json({ error: 'prompt is required' }, 400)

    const baseUrl = (env.AI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, '')
    const model = env.AI_MODEL ?? 'gpt-4o-mini'

    try {
      const upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.AI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: isPlan ? PLAN_SYSTEM_PROMPT : SYSTEM_PROMPT },
            {
              role: 'user',
              content: JSON.stringify({ prompt, context: payload.context ?? {} }),
            },
          ],
        }),
      })

      if (!upstream.ok) {
        return json({ error: `AI provider error ${upstream.status}` }, 502)
      }

      const data = (await upstream.json()) as {
        choices?: { message?: { content?: string } }[]
      }
      const content = data.choices?.[0]?.message?.content
      if (!content) return json({ error: 'Empty AI response' }, 502)

      let draft: unknown
      try {
        draft = JSON.parse(content)
      } catch {
        // Some models wrap JSON in prose — try to extract the first {...} block.
        const match = content.match(/\{[\s\S]*\}/)
        if (!match) return json({ error: 'AI returned non-JSON output' }, 502)
        draft = JSON.parse(match[0])
      }

      // Return both keys so a bare worker-origin VITE_AI_ENDPOINT works
      // for either client regardless of which prompt was used.
      return json({ plan: draft, draft })
    } catch (e) {
      return json({ error: `Upstream failure: ${e instanceof Error ? e.message : 'unknown'}` }, 502)
    }
  },
}
