import type { AnswerBlock, ModelBlock } from './schema'
import type { Lang } from '@/i18n/ui'
import { cv } from '@/data/cv'
import { ASK } from './config'

/** Lowercase letters and digits only, so "What is CUI?" and "what is cui" match. */
function normalize(question: string): string {
  return question.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

/**
 * Applies the rules the schema can't express: highlights that exist, at most one highlight,
 * one contact block after the content, and up to three short suggestions at the end that
 * weren't asked before (`asked`). The contact block shows once per conversation: it stays on
 * screen, so an answer after one that showed it (`contactShown`) leaves it out.
 */
export function sanitizeBlocks(
  blocks: ModelBlock[],
  lang: Lang,
  { asked = [], contactShown = false }: { asked?: string[], contactShown?: boolean } = {},
): AnswerBlock[] {
  const { experience, stack } = cv[lang]
  const roles = new Map(experience.roles.map(role => [role.id, role]))
  const askedBefore = new Set(asked.map(normalize))

  const content: AnswerBlock[] = []
  let contact = false
  let highlighted = false
  let suggestions: string[] = []

  for (const block of blocks) {
    switch (block.type) {
      case 'text': {
        const text = block.text.trim().slice(0, ASK.textMaxLength)
        if (text) {
          content.push({ type: 'text', text })
        }
        break
      }
      case 'roles': {
        const ids = [
          ...new Set(block.ids),
        ].filter(id => roles.has(id))
        if (ids.length > 0) {
          content.push({ type: 'roles', ids })
        }
        break
      }
      case 'highlight': {
        const role = roles.get(block.roleId)
        const index = block.number - 1
        if (!highlighted && role && Number.isInteger(index) && index >= 0 && index < role.highlights.length) {
          highlighted = true
          content.push({ type: 'highlight', roleId: role.id, index })
        }
        break
      }
      case 'stack': {
        const groups = [
          ...new Set(block.groups),
        ]
          .map(id => stack.groups.find(group => group.id === id))
          .filter(group => group !== undefined)
        if (groups.length > 0) {
          const items = new Set(groups.flatMap(group => group.items))
          content.push({
            type: 'stack',
            groups: groups.map(group => group.id),
            focus: [
              ...new Set(block.focus),
            ].filter(item => items.has(item)),
          })
        }
        break
      }
      case 'contact':
        contact = true
        break
      case 'suggestions':
        suggestions = block.questions
          .map(question => question.trim())
          .filter(question => question.length > 0 && question.length <= ASK.suggestionMaxLength)
          .filter(question => !askedBefore.has(normalize(question)))
          .slice(0, 3)
        break
    }
  }

  if (contact && !contactShown) {
    content.push({ type: 'contact' })
  }
  if (suggestions.length > 0) {
    content.push({ type: 'suggestions', questions: suggestions })
  }
  return content
}
