import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ProgressProvider } from './lib/progress.tsx'
import { StudyBuddyGate } from './components/StudyBuddyGate.tsx'
import { studyBuddyAuth } from './lib/assets.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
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
  </StrictMode>,
)
