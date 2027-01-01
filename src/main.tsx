import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ProgressProvider } from './lib/progress.tsx'
import { StudyBuddyGate } from './components/StudyBuddyGate.tsx'
import { studyBuddyAuth } from './lib/assets.ts'
import { AdminPreview } from './pages/AdminPreview.tsx'

const adminPreview = import.meta.env.DEV && window.location.hash.startsWith('#/admin-preview')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {adminPreview ? (
      <AdminPreview />
    ) : (
      <HashRouter>
        {studyBuddyAuth ? (
          <StudyBuddyGate>
            <App />
          </StudyBuddyGate>
        ) : (
          <ProgressProvider>
            <App />
          </ProgressProvider>
        )}
      </HashRouter>
    )}
  </StrictMode>,
)
