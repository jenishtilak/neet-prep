import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { HomePage } from './pages/Home'
import { BotanyPage } from './pages/Botany'
import { PracticePage } from './pages/Practice'
import { PhysicsPage } from './pages/Physics'
import { PhysicsChapterPage } from './pages/PhysicsChapter'
import { EcologyPage } from './pages/Ecology'
import { MockPage } from './pages/Mock'
import { FlashcardsPage } from './pages/Flashcards'
import { BookmarksPage } from './pages/Bookmarks'
import { ProgressPage } from './pages/Progress'
import { SearchPage } from './pages/Search'
import { MistakesPage } from './pages/Mistakes'
import { ReviewPage } from './pages/Review'
import { SprintPage } from './pages/Sprint'

export default function App() {
  return (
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
  )
}
