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
  explanation?: string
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
  chapterId?: string
  timeMs?: number
  source?: 'practice' | 'mock' | 'sprint' | 'review'
}

export type Mistake = {
  questionId: string
  chapterId: string
  firstWrongAt: number
  lastWrongAt: number
  nextReviewAt: number
  intervalDays: 1 | 3 | 7
  stage: 0 | 1 | 2
  cleared: boolean
}

export type DayActivity = {
  questions: number
  minutes: number
  notes: number
  flashcards: number
  /** Correct answers recorded for this day. Absent on days saved before analytics. */
  correct?: number
}

export type StudySession = {
  id: string
  startedAt: number
  lastAt: number
  questions: number
  minutes: number
}

export type SprintState = {
  date: string
  questionIds: string[]
  answers: Record<string, Choice>
  completed: boolean
  score: number
  correct: number
  incorrect: number
  unattempted: number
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
  mistakes: Record<string, Mistake>
  daily: Record<string, DayActivity>
  goal: number
  sprint: SprintState | null
  lastActiveAt?: number
  sessions?: StudySession[]
}
