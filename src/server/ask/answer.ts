import type { AnswerBlock, AskRequest } from './schema'
import type { Lang } from '@/i18n/ui'
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { env } from 'cloudflare:workers'
import { ui } from '@/i18n/ui'
import { ASK } from './config'
import { loadKnowledge } from './knowledge'
import { systemPrompt } from './prompt'
import { sanitizeBlocks } from './sanitize'
import { modelAnswerSchema, toModelBlocks } from './schema'

/** The model returned no usable answer. Not counted against the visitor's limits. */
export class AnswerFailed extends Error {}

let client: Anthropic | undefined

export async function answer(lang: Lang, history: AskRequest['history'], question: string): Promise<AnswerBlock[]> {
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 25_000 })
  const knowledge = await loadKnowledge()

  const messages: Anthropic.MessageParam[] = [
    ...history.flatMap(exchange => [
      { role: 'user' as const, content: exchange.question },
      {
        role: 'assistant' as const,
        content: JSON.stringify({
          blocks: toModelBlocks(exchange.blocks),
        }),
      },
    ]),
    { role: 'user', content: question },
  ]

  const response = await client.messages.parse({
    model: ASK.model,
    max_tokens: ASK.maxTokens,
    // No thinking: short answers from the CV don't need it, and thinking tokens bill as output.
    thinking: { type: 'disabled' },
    output_config: {
      effort: 'low',
      format: zodOutputFormat(modelAnswerSchema(lang)),
    },
    // The CV and notes are the same for every visitor: cache them.
    system: [
      {
        type: 'text',
        text: systemPrompt(lang, knowledge),
        cache_control: { type: 'ephemeral' },
      },
    ],
    // And the conversation so far, for the visitor's next question.
    cache_control: { type: 'ephemeral' },
    messages,
  })

  // Token counts per answer, to compare the real cost with the estimate in Workers Logs.
  const { usage } = response
  // eslint-disable-next-line no-console -- Workers Logs collects it; there is no other log sink.
  console.info('ask: usage', {
    input: usage.input_tokens,
    cacheRead: usage.cache_read_input_tokens,
    cacheWrite: usage.cache_creation_input_tokens,
    output: usage.output_tokens,
  })

  if (response.stop_reason === 'refusal') {
    return [
      { type: 'text', text: ui[lang].ask.offTopic },
    ]
  }
  if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
    throw new AnswerFailed(`No usable answer (stop reason: ${response.stop_reason})`)
  }

  const asked = [
    ...history.map(exchange => exchange.question),
    question,
  ]
  const contactShown = history.some(exchange => exchange.blocks.some(block => block.type === 'contact'))
  const blocks = sanitizeBlocks(response.parsed_output.blocks, lang, { asked, contactShown })
  if (blocks.length === 0) {
    throw new AnswerFailed('Empty answer')
  }
  return blocks
}
