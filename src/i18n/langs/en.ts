const en = {
  seo: {
    title: 'Estuardo Aguirre — Software Engineer, Full Stack Developer',
    description: 'Digital CV of Estuardo Aguirre, software engineer and full stack developer. More than 9 years building web and mobile applications with Vue.js, React and TypeScript.',
    jobTitle: 'Software Engineer',
  },
  a11y: {
    skip: 'Skip to content',
    newTab: '(opens in a new tab)',
    home: 'Home',
  },
  nav: {
    label: 'Sections',
    experience: 'Experience',
    stack: 'Stack',
    contact: 'Contact',
    ask: 'Ask',
    menu: 'Menu',
    close: 'Close',
  },
  status: {
    available: 'Available',
    mode: '— Remote or hybrid',
  },
  lang: {
    label: 'Language',
    switchTo: 'Ver en español',
  },
  theme: {
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    light: 'Light',
    dark: 'Dark',
    // Label on the scanner line that sweeps the screen when the theme changes.
    scan: {
      light: 'Scan // light',
      dark: 'Scan // dark',
    },
  },
  date: {
    present: 'Present',
  },
  footer: {
    backToTop: 'Back to top',
  },
  notFound: {
    title: 'Page not found',
    description: 'The page you are looking for does not exist or was moved.',
    cta: 'Go to the home page',
  },
  ask: {
    // The answer the API sends when the model declines a question.
    offTopic: 'I only answer questions about my professional background: my roles, my stack and how I work.',
    seo: {
      title: 'Ask about my experience — Estuardo Aguirre',
      description: 'Ask an AI model about Estuardo Aguirre\'s experience, stack and way of working. It answers from his CV.',
    },
    eyebrow: 'Ask',
    title: 'Ask about my experience, my stack or how I work.',
    intro: 'An AI model answers from my CV. When it can\'t answer something, it points you to my email.',
    source: 'Source',
    sourceValue: 'My CV and notes on my work',
    limit: 'Limit',
    // `{n}` is the number of questions.
    limitValue: 'Questions per conversation: {n}',
    disclaimer: 'Answers are generated and can be wrong. The experience section on the home page is the source of truth.',
    conversation: 'Conversation',
    questionCount: 'Question {n} / {total}',
    startersTitle: 'Start with one of these',
    starters: {
      experience: 'What did you build at ComparaOnline?',
      stack: 'How much React and Next.js experience do you have?',
      architecture: 'Have you worked with event-driven architecture?',
      next: 'What kind of role are you looking for?',
    },
    starterTags: {
      experience: 'Experience',
      stack: 'Stack',
      architecture: 'Architecture',
      next: 'Next step',
    },
    you: 'You',
    answer: 'AI answer // from my CV',
    composer: 'Your question',
    placeholder: 'Ask about a role, a technology or how I work',
    hint: 'Enter to send · Shift + Enter for a new line',
    send: 'Send',
    newConversation: 'New conversation',
    started: 'New conversation started.',
    questionsLeft: 'Questions left: {n}',
    composing: 'Composing answer',
    askNext: 'Ask next',
    seeExperience: 'See it in my experience',
    expandRole: 'See the whole role',
    collapseRole: 'Show less',
    stackLabel: 'Stack',
    mentioned: 'Mentioned in the answer',
    // `{company}` is the role's company, `{n}` the highlight's number.
    highlightSource: 'From my CV — {company} · highlight {n}',
    contactTitle: 'Let\'s keep talking by email.',
    failed: 'I couldn\'t get an answer this time.',
    notCounted: 'This question wasn\'t counted.',
    retry: 'Try again',
    rateLimited: 'Too many questions in a minute. Wait a moment and try again.',
    limitConversation: 'That\'s the limit for one conversation. If you\'d like to keep going, write to me.',
    limitDaily: 'You\'ve reached today\'s limit. If you\'d like to keep going, write to me.',
    offline: 'Offline',
    unavailable: 'The assistant isn\'t available right now.',
    unavailableText: 'My CV and my email still are.',
    noJs: 'The assistant needs JavaScript. These parts of the site answer the usual questions:',
    noJsLinks: {
      experience: 'Where have you worked, and what did you do?',
      stack: 'Which technologies do you use?',
      contact: 'How can I reach you?',
    },
    band: {
      title: 'Ask about my experience.',
      intro: 'An AI model answers from my CV, with the same roles and stack you see on this page.',
      submit: 'Ask',
      note: 'Opens the ask page · {n} questions per conversation',
    },
  },
}

export type Messages = typeof en

export default en
