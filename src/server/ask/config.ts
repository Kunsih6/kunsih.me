/** Limits and model settings of the ask API. Keep the limits in line with the page's copy. */
export const ASK = {
  model: 'claude-haiku-5-5',
  maxTokens: 2048,
  questionMaxLength: 500,
  questionsPerConversation: 10,
  /** Per visitor. */
  questionsPerMinute: 5,
  /** Per visitor. */
  questionsPerDay: 20,
  /** All visitors together: caps the monthly cost (about $5 with the CV and notes in the prompt). */
  questionsPerDayGlobal: 90,
  suggestionMaxLength: 80,
  textMaxLength: 800,
} as const
