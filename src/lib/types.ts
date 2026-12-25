export type Choice = 'A' | 'B' | 'C' | 'D'

export type BotanyQuestion = {
  id: string
  number: number
  stem: string
  options: string[]
  answer: Choice
  pageRef?: string
  difficulty?: string
  figure?: string
}

export type BotanyChapter = {
  id: string
  number: number
  title: string
  questionCount: number
  questions: BotanyQuestion[]
}

export type BotanyBank = {
  subject: string
  source: string
  chapters: BotanyChapter[]
}

export type Formula = {
  name: string
  latex: string
  note: string
}

export type Flashcard = {
  id?: string
  subject?: string
  chapterId?: string
  front: string
  back: string
}

export type PhysicsChapter = {
  id: string
  title: string
  unit: string
  pages: number
  summary: string
  sections: { heading: string; body: string }[]
  formulas: Formula[]
  traps: string[]
  flashcards: Flashcard[]
  pageImages: string[]
}

export type PhysicsBank = {
  subject: string
  source: string
  chapters: PhysicsChapter[]
}

export type Attempt = {
  chosen: Choice
  correct: boolean
  at: number
}

export type MockResult = {
  id: string
  at: number
  score: number
  max: number
  correct: number
  incorrect: number
  unattempted: number
  total: number
  durationSec: number
}

export type ProgressState = {
  bookmarks: string[]
  attempts: Record<string, Attempt>
  notesRead: Record<string, number[]>
  flashKnown: string[]
  mockHistory: MockResult[]
}
