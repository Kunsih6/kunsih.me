import type { APIRoute } from 'astro'
import type { Lang } from '@/i18n/ui'
import Anthropic from '@anthropic-ai/sdk'
import { env } from 'cloudflare:workers'
import * as z from 'zod'
import { locales } from '@/i18n/ui'
import { answer } from '@/server/ask/answer'
import { ASK } from '@/server/ask/config'
import { requestSchema } from '@/server/ask/schema'

export const prerender = false

const MAX_BODY_LENGTH = 64 * 1024

const langSchema = z.object({
  lang: z.enum(locales as [Lang, ...Lang[]]),
})

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

/**
 * Answers a question about the CV with blocks the ask page renders.
 * Errors: 403 from another site, 400 invalid body, 429 `{ reason }` over a limit,
 * 503 unavailable (global limit or the Claude API refusing the key), 502 failed (try again).
 */
export const POST: APIRoute = async ({ request }) => {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return json({ error: 'forbidden' }, 403)
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_LENGTH) {
    return json({ error: 'invalid' }, 413)
  }
  let data: unknown
  try {
    data = JSON.parse(raw)
  }
  catch {
    return json({ error: 'invalid' }, 400)
  }

  const lang = langSchema.safeParse(data)
  if (!lang.success) {
    return json({ error: 'invalid' }, 400)
  }
  const parsed = requestSchema(lang.data.lang).safeParse(data)
  if (!parsed.success) {
    return json({ error: 'invalid' }, 400)
  }
  const { question, history } = parsed.data
  if (history.length >= ASK.questionsPerConversation) {
    return json({ error: 'limit', reason: 'conversation' }, 429)
  }

  // `ASK_LIMITS=off` in `.dev.vars` lifts the per-visitor and global limits, only under `astro dev`.
  const limited = !import.meta.env.DEV || env.ASK_LIMITS !== 'off'
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local'
  const limiter = env.ASK_LIMITER.get(env.ASK_LIMITER.idFromName('ask'))
  if (limited) {
    const check = await limiter.check(ip)
    if (!check.ok) {
      return check.reason === 'global'
        ? json({ error: 'unavailable' }, 503)
        : json({ error: 'limit', reason: check.reason }, 429)
    }
  }

  try {
    const blocks = await answer(lang.data.lang, history, question)
    const remainingToday = limited
      ? (await limiter.record(ip)).remainingToday
      : ASK.questionsPerDay
    return json({
      blocks,
      remaining: {
        conversation: ASK.questionsPerConversation - history.length - 1,
        today: remainingToday,
      },
    })
  }
  catch (error) {
    console.error('ask: no answer', error)
    // A rejected key, an exhausted balance or a spend limit: nothing to retry until it's fixed.
    if (error instanceof Anthropic.APIError && (error.status === 400 || error.status === 401 || error.status === 403)) {
      return json({ error: 'unavailable' }, 503)
    }
    return json({ error: 'failed' }, 502)
  }
}
