import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'

const HomePage = lazy(() => import('./pages/Home').then((mod) => ({ default: mod.HomePage })))
const BotanyPage = lazy(() => import('./pages/Botany').then((mod) => ({ default: mod.BotanyPage })))
const PracticePage = lazy(() => import('./pages/Practice').then((mod) => ({ default: mod.PracticePage })))
const PhysicsPage = lazy(() => import('./pages/Physics').then((mod) => ({ default: mod.PhysicsPage })))
const PhysicsChapterPage = lazy(() => import('./pages/PhysicsChapter').then((mod) => ({ default: mod.PhysicsChapterPage })))
const EcologyPage = lazy(() => import('./pages/Ecology').then((mod) => ({ default: mod.EcologyPage })))
const MockPage = lazy(() => import('./pages/Mock').then((mod) => ({ default: mod.MockPage })))
const FlashcardsPage = lazy(() => import('./pages/Flashcards').then((mod) => ({ default: mod.FlashcardsPage })))
const BookmarksPage = lazy(() => import('./pages/Bookmarks').then((mod) => ({ default: mod.BookmarksPage })))
const ProgressPage = lazy(() => import('./pages/Progress').then((mod) => ({ default: mod.ProgressPage })))
const SearchPage = lazy(() => import('./pages/Search').then((mod) => ({ default: mod.SearchPage })))
const MistakesPage = lazy(() => import('./pages/Mistakes').then((mod) => ({ default: mod.MistakesPage })))
const ReviewPage = lazy(() => import('./pages/Review').then((mod) => ({ default: mod.ReviewPage })))
const SprintPage = lazy(() => import('./pages/Sprint').then((mod) => ({ default: mod.SprintPage })))

export default function App() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/botany" element={<BotanyPage />} />
          <Route path="/practice/:chapterId" element={<PracticePage />} />
          <Route path="/physics" element={<PhysicsPage />} />
          <Route path="/physics/:chapterId" element={<PhysicsChapterPage />} />
          <Route path="/ecology" element={<EcologyPage />} />
          <Route path="/ecology/:chapterId" element={<PhysicsChapterPage subject="ecology" />} />
          <Route path="/mock" element={<MockPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/bookmarks" element={<BookmarksPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/mistakes" element={<MistakesPage />} />
          <Route path="/review" element={<ReviewPage />} />
          <Route path="/sprint" element={<SprintPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
