/*
 * The ask page's conversation (src/components/sections/ask/AskConversation.astro). It sends each
 * question with the earlier ones to /api/ask and renders the answer's blocks by cloning the
 * <template>s of AnswerTemplates.astro. The server enforces every limit; this only mirrors them.
 */
import type { AnswerBlock } from '@/server/ask/schema'

interface Exchange {
  question: string
  blocks: AnswerBlock[]
}

interface Strings {
  questionCount: string
  questionsLeft: string
  started: string
  composing: string
  failed: string
  rateLimited: string
  limitConversation: string
  limitDaily: string
  unavailable: string
}

type State = 'composing' | 'failed' | 'rate' | 'limit' | 'unavailable'

interface AskResponse {
  blocks: AnswerBlock[]
  remaining: { conversation: number, today: number }
}

function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''))
}

const pad = (n: number) => String(n).padStart(2, '0')

function start(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'en'
  const max = Number(root.dataset.max)
  const questionMax = Number(root.dataset.questionMax)
  const strings = JSON.parse(root.dataset.strings ?? '{}') as Strings

  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
  const form = find<HTMLFormElement>('[data-composer]')
  const field = find<HTMLTextAreaElement>('textarea')
  const send = find<HTMLButtonElement>('[data-send]')
  const thread = find<HTMLOListElement>('[data-thread]')
  const starters = find<HTMLElement>('[data-starters]')
  const count = find<HTMLElement>('[data-count]')
  const left = find<HTMLElement>('[data-left]')
  const chars = find<HTMLElement>('[data-chars]')
  const status = find<HTMLElement>('[data-status]')
  const limitText = find<HTMLElement>('[data-limit-text]')
  const limitNew = find<HTMLButtonElement>('[data-limit-new]')
  const resets = [
    ...root.querySelectorAll<HTMLButtonElement>('[data-new]'),
  ]
  const states = new Map(
    [
      ...root.querySelectorAll<HTMLElement>('[data-state]'),
    ].map(el => [el.dataset.state as State, el]),
  )

  let history: Exchange[] = []
  let pending: { question: string, exchange: HTMLElement } | undefined
  let busy = false
  let remainingToday: number | undefined
  let regions = 0

  function clone(name: string): HTMLElement | undefined {
    const template = root.querySelector<HTMLTemplateElement>(`template[data-tpl="${CSS.escape(name)}"]`)
    return template?.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined
  }

  function show(state?: State) {
    for (const [name, el] of states) {
      el.hidden = name !== state
    }
  }

  /** Clears first, so the same message is announced again. */
  function announce(text: string) {
    status.textContent = ''
    requestAnimationFrame(() => {
      status.textContent = text
    })
  }

  function updateCounts() {
    const asked = history.length
    count.textContent = fill(strings.questionCount, {
      n: pad(Math.min(asked + 1, max)),
      total: max,
    })
    left.textContent = fill(strings.questionsLeft, { n: max - asked })
  }

  function updateChars() {
    chars.textContent = `${field.value.length} / ${questionMax}`
  }

  function setBusy(value: boolean) {
    busy = value
    root.toggleAttribute('data-busy', value)
    // Keep the focus out of the buttons before they're disabled, or it falls back to the page.
    if (value && root.contains(document.activeElement) && document.activeElement !== field) {
      field.focus()
    }
    field.readOnly = value
    send.disabled = value
    for (const button of [
      ...resets,
      ...root.querySelectorAll<HTMLButtonElement>('[data-question]'),
    ]) {
      button.disabled = value
    }
  }

  function renderBlocks(blocks: AnswerBlock[], container: HTMLElement) {
    const parts: (HTMLElement | undefined)[] = [
      clone('answer-head'),
    ]
    for (const block of blocks) {
      switch (block.type) {
        case 'text': {
          const text = clone('text')
          if (text) {
            text.textContent = block.text
          }
          parts.push(text)
          break
        }
        case 'roles': {
          if (block.ids.length === 1) {
            parts.push(clone(`role:${block.ids[0]}`))
          }
          else {
            const list = clone('roles')
            list?.append(...block.ids.map(id => clone(`role-row:${id}`)).filter(row => row !== undefined))
            parts.push(list)
          }
          break
        }
        case 'highlight':
          parts.push(clone(`highlight:${block.roleId}:${block.index}`))
          break
        case 'stack': {
          const stack = clone('stack')
          for (const id of block.groups) {
            const group = clone(`stack:${id}`)
            for (const item of group?.querySelectorAll<HTMLElement>('[data-item]') ?? []) {
              item.classList.toggle('is-focus', block.focus.includes(item.dataset.item ?? ''))
            }
            if (group) {
              stack?.append(group)
            }
          }
          parts.push(stack)
          break
        }
        case 'contact':
          parts.push(clone('contact'))
          break
        case 'suggestions': {
          const suggestions = clone('suggestions')
          const list = suggestions?.querySelector('[data-list]')
          for (const question of block.questions) {
            const button = clone('suggestion')
            if (button) {
              button.dataset.question = question
              button.querySelector('[data-slot="label"]')!.textContent = question
              list?.append(button)
            }
          }
          parts.push(suggestions)
          break
        }
      }
    }
    const rendered = parts.filter(part => part !== undefined)
    // Clones share their template's markup, so each role's details get their own id here.
    for (const button of rendered.flatMap(part => [
      ...part.querySelectorAll<HTMLElement>('[data-expand]'),
    ])) {
      const region = button.closest('[data-expandable]')?.querySelector<HTMLElement>('[data-more]')
      if (region) {
        region.id = `ask-more-${++regions}`
        button.setAttribute('aria-controls', region.id)
      }
    }
    container.append(...rendered)
  }

  /** Opens or closes a role's details in place. */
  function toggle(button: HTMLElement) {
    const region = document.getElementById(button.getAttribute('aria-controls') ?? '')
    if (region) {
      const open = button.getAttribute('aria-expanded') !== 'true'
      button.setAttribute('aria-expanded', String(open))
      region.hidden = !open
    }
  }

  /** Only the latest answer offers follow-up questions. */
  function clearSuggestions() {
    for (const el of thread.querySelectorAll('.suggestions')) {
      el.remove()
    }
  }

  function close(reason: 'conversation' | 'daily' | 'unavailable') {
    form.hidden = true
    if (reason === 'unavailable') {
      show('unavailable')
      announce(strings.unavailable)
      return
    }
    limitText.textContent = reason === 'daily'
      ? strings.limitDaily
      : strings.limitConversation
    limitNew.hidden = reason === 'daily' || remainingToday === 0
    show('limit')
    announce(limitText.textContent)
  }

  async function submit() {
    if (!pending) {
      return
    }
    const { question, exchange } = pending
    setBusy(true)
    show('composing')
    announce(strings.composing)

    let response: Response | undefined
    try {
      response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, question, history }),
      })
    }
    catch {
      response = undefined
    }
    setBusy(false)

    if (response?.ok) {
      const data = await response.json() as AskResponse
      renderBlocks(data.blocks, exchange.querySelector<HTMLElement>('[data-slot="answer"]')!)
      history.push({ question, blocks: data.blocks })
      remainingToday = data.remaining.today
      pending = undefined
      show()
      updateCounts()
      announce(data.blocks.flatMap(block => block.type === 'text'
        ? [block.text]
        : []).join(' '))
      exchange.scrollIntoView({ block: 'start' })
      if (history.length >= max) {
        close('conversation')
      }
      return
    }

    const body = await response?.json().catch(() => ({})) as { reason?: string } | undefined
    if (response?.status === 429 || response?.status === 503) {
      // Not answered, so the question leaves the thread; a rate limit gives it back to retry.
      exchange.remove()
      pending = undefined
      if (body?.reason === 'rate') {
        field.value = question
        updateChars()
        show('rate')
        announce(strings.rateLimited)
      }
      else {
        close(response.status === 503
          ? 'unavailable'
          : body?.reason === 'daily'
            ? 'daily'
            : 'conversation')
      }
      return
    }

    show('failed')
    announce(strings.failed)
  }

  function ask(text: string) {
    const question = text.trim().slice(0, questionMax)
    if (busy || !question || history.length >= max) {
      return
    }
    // A question that failed and wasn't retried gives way to the new one.
    pending?.exchange.remove()
    clearSuggestions()
    starters.hidden = true

    const exchange = clone('exchange')!
    exchange.querySelector('[data-slot="question"]')!.textContent = question
    thread.append(exchange)
    pending = { question, exchange }
    field.value = ''
    updateChars()
    void submit()
  }

  function startOver() {
    if (busy) {
      return
    }
    history = []
    pending = undefined
    thread.replaceChildren()
    starters.hidden = false
    form.hidden = false
    show()
    updateCounts()
    field.focus()
    announce(strings.started)
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    ask(field.value)
  })

  // Enter sends and Shift + Enter adds a line, except while an IME is composing a character.
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (event.isComposing || event.keyCode === 229) {
        return
      }
      form.requestSubmit()
    }
  })

  field.addEventListener('input', updateChars)

  root.addEventListener('click', (event) => {
    const target = event.target as Element
    const suggested = target.closest<HTMLElement>('[data-question]')
    const expand = target.closest<HTMLElement>('[data-expand]')
    if (suggested?.dataset.question) {
      ask(suggested.dataset.question)
    }
    else if (expand) {
      toggle(expand)
    }
    else if (target.closest('[data-new]')) {
      startOver()
    }
    else if (target.closest('[data-retry]')) {
      show()
      void submit()
    }
  })

  // The home page's form opens this page with its question filled in, but leaves sending to the
  // visitor: a crawler that runs scripts would otherwise spend questions.
  const prefill = new URLSearchParams(location.search).get('q')
  if (prefill) {
    field.value = prefill.slice(0, questionMax)
    field.focus()
  }
  updateChars()
  updateCounts()
}

const root = document.querySelector<HTMLElement>('[data-ask]')
if (root) {
  start(root)
}
