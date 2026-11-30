import { env } from 'cloudflare:workers'

let cached: Promise<string> | undefined

/**
 * The experience notes from KV, read once per Worker instance. An empty string when none were
 * uploaded: the API then answers from the CV alone.
 */
export function loadKnowledge(): Promise<string> {
  cached ??= env.KNOWLEDGE.get('experience', 'text')
    .then(text => text?.trim() ?? '')
    .catch((error: unknown) => {
      cached = undefined
      throw error
    })
  return cached
}
