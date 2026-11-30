import { handle } from '@astrojs/cloudflare/handler'

export { AskLimiter } from './server/ask/limiter'

export default {
  fetch: (request, env, ctx) => handle(request, env, ctx),
} satisfies ExportedHandler<Env>
