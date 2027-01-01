import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadBotany } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { BotanyQuestion } from '../lib/types'

export function BookmarksPage() {
  const { state, bookmark } = useProgress()
  const [questions, setQuestions] = useState<(BotanyQuestion & { chapterId: string; chapterTitle: string })[]>(
    [],
  )

  useEffect(() => {
    loadBotany().then((bank) => {
      setQuestions(
        bank.chapters.flatMap((chapter) =>
          chapter.questions.map((question) => ({
            ...question,
            chapterId: chapter.id,
            chapterTitle: chapter.title,
          })),
        ),
      )
    })
  }, [])

  const saved = questions.filter((question) => state.bookmarks.includes(question.id))

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-serif text-4xl">Bookmarked questions</h1>
        <p className="mt-2 text-muted">{saved.length} saved for another look.</p>
      </header>
      {saved.length === 0 && <p className="text-muted">Bookmark a tricky question while practising.</p>}
      <div className="space-y-3">
        {saved.map((question) => (
          <article key={question.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">{question.chapterTitle}</p>
            <p className="mt-1">
              Q{question.number}. {question.stem}
            </p>
            <div className="mt-3 flex gap-2">
              <Link
                to={`/practice/${question.chapterId}?q=${question.id}`}
                className="neet-tap inline-flex items-center rounded-full bg-leaf px-3 py-1.5 text-sm text-white"
              >
                Open
              </Link>
              <button
                onClick={() => bookmark(question.id)}
                className="neet-tap rounded-full border border-line px-3 py-1.5 text-sm"
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
