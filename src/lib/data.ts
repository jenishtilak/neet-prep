import { assetUrl } from './assets'
import type { BotanyBank, Flashcard, PhysicsBank } from './types'

let botanyPromise: Promise<BotanyBank> | null = null
let physicsPromise: Promise<PhysicsBank> | null = null
let botanyCardsPromise: Promise<Flashcard[]> | null = null
let ecologyPromise: Promise<PhysicsBank> | null = null

export function loadBotany() {
  botanyPromise ??= fetch(assetUrl('/data/botany-questions.json')).then(async (res) => {
    if (!res.ok) throw new Error('Could not load Botany questions')
    const bank = (await res.json()) as BotanyBank
    for (const chapter of bank.chapters) {
      for (const question of chapter.questions) {
        if (question.figure) question.figure = assetUrl(question.figure)
      }
    }
    return bank
  })
  return botanyPromise
}

export function loadPhysics() {
  physicsPromise ??= fetch(assetUrl('/data/physics-notes.json')).then(async (res) => {
    if (!res.ok) throw new Error('Could not load Physics notes')
    const bank = (await res.json()) as PhysicsBank
    for (const chapter of bank.chapters) {
      chapter.pageImages = chapter.pageImages.map((path) => assetUrl(path))
    }
    return bank
  })
  return physicsPromise
}

export function loadEcology() {
  ecologyPromise ??= fetch(assetUrl('/data/ecology-notes.json')).then(async (res) => {
    if (!res.ok) throw new Error('Could not load Ecology notes')
    const bank = (await res.json()) as PhysicsBank
    for (const chapter of bank.chapters) {
      chapter.pageImages = chapter.pageImages.map((path) => assetUrl(path))
    }
    return bank
  })
  return ecologyPromise
}

export function loadBotanyFlashcards() {
  botanyCardsPromise ??= fetch(assetUrl('/data/botany-flashcards.json')).then(async (res) => {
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
