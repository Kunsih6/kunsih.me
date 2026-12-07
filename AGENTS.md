## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Components

Group components in `src/components/` by role:

- `views/`: one per page. Files in `src/pages/` only render a view, so every locale route reuses it. The page's `<h1>` has `id="content"` and `tabindex="-1"`: it is the target of the skip link in `BaseLayout.astro`.
- `layouts/`: the page shell, and `SectionLayout`, the `<section>` every content section renders in.
- `layouts/header/`: the pieces of the header, each with its own markup, script and styles.
- `common/`: reusable UI building blocks.
- `sections/`: the content sections a view is made of.
- `sections/ask/answer/`: the blocks of an answer on the ask page, one component per kind, each with its own `<template>`s and styles. `src/scripts/ask.ts` clones them by their `data-tpl` name; `AnswerTemplates.astro` puts them all on the page.

## Imports

Use the `@/` alias (`src/`) instead of `../` imports; same-folder imports may stay `./`.

## Styles

- `src/styles/` holds only styles shared by several components. A style that a single component uses lives in that component's `<style>`. Use `<style is:global>` only for elements it creates from a script or for `<html>` pseudo-elements.
- The content is at most `--page-max` wide and centred, while backgrounds and divider lines span the window: a band that spans the page sets `padding-inline: var(--page-pad)` rather than wrapping its content in a max-width box.

## i18n

- The URL sets the language. Never redirect by browser language: a visitor without a saved pick, and every crawler, gets the page at its URL.
- Never change `<html lang>` from a script: the language switch reads it to detect a browser translation, and would hide.
- Don't add plural variants of units (years, months, ...) to the message files. Format them with `Intl.NumberFormat` (`style: 'unit'`), which picks the plural form per locale (see `src/utils/date.ts`).

## Motion

- Content must be readable without motion or JavaScript: render every element in its final state and only hide it right before it animates.
- Animate on page load with CSS keyframes inside `@media (prefers-reduced-motion: no-preference)`.
- For scroll reveals, use the `data-reveal` hooks of `src/scripts/motion.ts`.
- Effects that follow the scroll position are CSS scroll-driven animations (`animation-timeline`) inside `@media (prefers-reduced-motion: no-preference)` and `@supports`. They are decorative, so browsers without support show the static state and get no JS fallback.
- A `clip-path` keyframe needs `inset()` at both ends: `none` cannot be interpolated, so the animation would jump.

## Share images

- Preview the Open Graph card in dev at `/og/en.png`.
- Satori reads only static TTF/OTF fonts, so `src/assets/og/` holds static instances. Each font's SIL OFL license must stay next to it.
- The card's colors copy the dark tokens of `src/styles/tokens.css`; change both together.

## Ask API

- Pages stay prerendered; only routes with `export const prerender = false` (the ask API) run in the Worker. Server-only code lives in `src/server/`, and `src/worker.ts`, the Worker entry, must export every Durable Object class.
- After changing bindings in `wrangler.jsonc`, run `pnpm cf:types` and commit `worker-configuration.d.ts`: CI has no `.dev.vars`, so it can't regenerate the secret's type.
- Browser scripts (`src/scripts/`) are type-checked as a separate project: the Worker types redeclare `Element` and hide DOM methods such as `append()`.
- The Claude API key is the Worker secret `ANTHROPIC_API_KEY`, and `.dev.vars` locally. The experience notes are `private/experience.md`, uploaded to KV with `pnpm knowledge:push` and `pnpm knowledge:push:local`. Git ignores both files, and anything in the notes can be quoted back to a visitor.
- The model picks role ids, highlight numbers and stack items; their text always comes from `cv.ts`, rendered as templates in `AnswerTemplates.astro`. A new block type needs its schema (`schema.ts`), its cleanup (`sanitize.ts`) and a template component in `sections/ask/answer/`.
- `TechIcon.astro` gives each stack item its icon, looked up by its name in either language: a Simple Icons logo, or a line icon from `Icon.astro` for a concept. An item it doesn't list gets a generic code icon, so add new technologies there.
- Keep the global daily limit in `src/server/ask/config.ts` low enough that a month of it stays under the Claude Console spend limit.
- `ASK_LIMITS=off` in `.dev.vars` lifts the per-visitor and global limits under `astro dev`, so local questions are capped only by the Console spend limit; a build ignores it. Set it to `on` instead of deleting the line: `pnpm cf:types` types it from `.dev.vars`.

## Deployment

- In `public/_headers`, only fingerprinted files (`/_astro/`) may get the immutable cache: rules match by path, so a file whose name stays the same when its content changes would stay stale for a year. Responses from Worker code don't get these headers: the ask API sets its own.
- The `workers.dev` URL and the preview URLs are public. Preview URLs are served with `X-Robots-Tag: noindex`; the `workers.dev` copy of the site is not, and only its canonical links point search engines to `https://kunsih.me`. Once the custom domain serves the site, set `workers_dev: false`.
- `pnpm preview` serves the build with Wrangler at `http://localhost:8787`, the way Cloudflare does (404 pages, trailing-slash redirects, headers). `pnpm cf:deploy` needs `wrangler login` once. Don't name a script `deploy`: `pnpm deploy` is a built-in pnpm command.
- CI/CD is Cloudflare Workers Builds, connected to the GitHub repository. Every push to `main` runs the build command `pnpm check && pnpm build` and then the deploy command `npx wrangler deploy`, so a lint or type error fails the build and nothing is deployed. With "Enable Preview Builds" on (Settings > Build > Branch control), pushes to other branches get a preview build, and its URL is posted on the pull request.
- The Worker in the Cloudflare dashboard must be named `kunsih-me`, like `name` in `wrangler.jsonc`, or the build fails. The build reads the Node version from `.nvmrc` and the pnpm version from `packageManager` in `package.json`; keep both in line with local development.
- A new dependency with install scripts needs an entry in `allowBuilds` (`pnpm-workspace.yaml`), or `pnpm install` fails.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
