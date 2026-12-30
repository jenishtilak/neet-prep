import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ProgressProvider } from './lib/progress.tsx'
import { studyBuddyAuth } from './lib/assets.ts'

const StudyBuddyGate = lazy(() => import('./components/StudyBuddyGate.tsx').then((mod) => ({ default: mod.StudyBuddyGate })))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      {studyBuddyAuth ? (
        <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
          <StudyBuddyGate>
            <App />
          </StudyBuddyGate>
        </Suspense>
      ) : (
        <ProgressProvider>
          <App />
        </ProgressProvider>
      )}
    </HashRouter>
  </StrictMode>,
)
