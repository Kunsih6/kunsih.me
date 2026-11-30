import type { Lang } from '@/i18n/ui'
import * as z from 'zod'
import { cv } from '@/data/cv'
import { ASK } from './config'

function nonEmpty<T extends string>(values: T[]): [T, ...T[]] {
  if (values.length === 0) {
    throw new Error('Expected at least one value')
  }
  return values as [T, ...T[]]
}

/** The roles, stack groups and stack items of the CV in `lang`, as enums. */
function cvEnums(lang: Lang) {
  const { experience, stack } = cv[lang]
  return {
    roleId: z.enum(nonEmpty(experience.roles.map(role => role.id))),
    groupId: z.enum(nonEmpty(stack.groups.map(group => group.id))),
    stackItem: z.enum(nonEmpty(stack.groups.flatMap(group => group.items))),
  }
}

/**
 * What the model returns. The enums keep it to roles, groups and items that exist in the CV;
 * size limits are left out (structured outputs support few of them) and applied in `sanitize.ts`.
 */
function buildModelAnswer(lang: Lang) {
  const { roleId, groupId, stackItem } = cvEnums(lang)
  return z.object({
    blocks: z.array(z.discriminatedUnion('type', [
      z.object({
        type: z.literal('text'),
        text: z.string().describe('One to three plain-text sentences.'),
      }),
      z.object({
        type: z.literal('roles'),
        ids: z.array(roleId).describe('The roles the answer is about.'),
      }),
      z.object({
        type: z.literal('highlight'),
        roleId,
        // Not `.int()`: the SDK would replace this description with its bounds. Checked in sanitize.ts.
        number: z.number().describe('The number of the highlight in that role, starting at 1.'),
      }),
      z.object({
        type: z.literal('stack'),
        groups: z.array(groupId),
        focus: z.array(stackItem).describe('The exact items of those groups that the answer mentions.'),
      }),
      z.object({
        type: z.literal('contact'),
      }),
      z.object({
        type: z.literal('suggestions'),
        questions: z.array(z.string()).describe('Up to three short follow-up questions.'),
      }),
    ])),
  })
}

/** What the API sends to the page, and the page sends back as history. Highlights are 0-based. */
function buildAnswerBlock(lang: Lang) {
  const { roleId, groupId, stackItem } = cvEnums(lang)
  return z.discriminatedUnion('type', [
    z.object({
      type: z.literal('text'),
      text: z.string().max(ASK.textMaxLength),
    }),
    z.object({
      type: z.literal('roles'),
      ids: z.array(roleId).max(10),
    }),
    z.object({
      type: z.literal('highlight'),
      roleId,
      index: z.number().int().min(0).max(50),
    }),
    z.object({
      type: z.literal('stack'),
      groups: z.array(groupId).max(4),
      focus: z.array(stackItem).max(40),
    }),
    z.object({
      type: z.literal('contact'),
    }),
    z.object({
      type: z.literal('suggestions'),
      questions: z.array(z.string().max(ASK.suggestionMaxLength)).max(3),
    }),
  ])
}

function buildRequest(lang: Lang) {
  const question = z.string().trim().min(1).max(ASK.questionMaxLength)
  return z.object({
    lang: z.literal(lang),
    question,
    history: z.array(z.object({
      question,
      blocks: z.array(buildAnswerBlock(lang)).max(20),
    })).max(ASK.questionsPerConversation),
  })
}

function memo<T>(build: (lang: Lang) => T): (lang: Lang) => T {
  const cache = new Map<Lang, T>()
  return (lang) => {
    let value = cache.get(lang)
    if (!value) {
      value = build(lang)
      cache.set(lang, value)
    }
    return value
  }
}

export const modelAnswerSchema = memo(buildModelAnswer)
export const requestSchema = memo(buildRequest)

export type ModelBlock = z.infer<ReturnType<typeof buildModelAnswer>>['blocks'][number]
export type AnswerBlock = z.infer<ReturnType<typeof buildAnswerBlock>>
export type AskRequest = z.infer<ReturnType<typeof buildRequest>>

/** An earlier answer, back in the shape the model wrote it. */
export function toModelBlocks(blocks: AnswerBlock[]): ModelBlock[] {
  return blocks.map(block => block.type === 'highlight'
    ? { type: 'highlight', roleId: block.roleId, number: block.index + 1 }
    : block)
}
