import type { BotanyBank, Flashcard, PhysicsBank } from './types'

let botanyPromise: Promise<BotanyBank> | null = null
let physicsPromise: Promise<PhysicsBank> | null = null
let botanyCardsPromise: Promise<Flashcard[]> | null = null

export function loadBotany() {
  botanyPromise ??= fetch('/data/botany-questions.json').then((res) => {
    if (!res.ok) throw new Error('Could not load Botany questions')
    return res.json() as Promise<BotanyBank>
  })
  return botanyPromise
}

export function loadPhysics() {
  physicsPromise ??= fetch('/data/physics-notes.json').then((res) => {
    if (!res.ok) throw new Error('Could not load Physics notes')
    return res.json() as Promise<PhysicsBank>
  })
  return physicsPromise
}

export function loadBotanyFlashcards() {
  botanyCardsPromise ??= fetch('/data/botany-flashcards.json').then(async (res) => {
    if (!res.ok) throw new Error('Could not load flashcards')
    const data = (await res.json()) as { cards: Flashcard[] }
    return data.cards
  })
  return botanyCardsPromise
}

export const LETTERS = ['A', 'B', 'C', 'D'] as const

const CLASS_11 = new Set([
  'living-world',
  'biological-classification',
  'plant-kingdom',
  'morphology-flowering',
  'anatomy-flowering',
  'cell-unit-life',
  'cell-cycle',
  'photosynthesis',
  'respiration-plants',
  'plant-growth',
])

export function botanyClassLabel(chapterId: string, number: number) {
  const klass = CLASS_11.has(chapterId) ? 'Class 11' : 'Class 12'
  return `${klass} · Chapter ${number}`
}
