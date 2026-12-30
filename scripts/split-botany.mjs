import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const source = path.join(root, 'content/botany-questions.json')
const outDir = path.join(root, 'public/data/botany')
const limit = 150_000

const bank = JSON.parse(await readFile(source, 'utf8'))
await rm(outDir, { recursive: true, force: true })
await mkdir(outDir, { recursive: true })

const chapters = []
for (const chapter of bank.chapters) {
  const file = `${chapter.id}.json`
  const body = `${JSON.stringify(chapter)}\n`
  const bytes = Buffer.byteLength(body)
  if (bytes >= limit) {
    throw new Error(`${file} is ${bytes} bytes, which is not under ${limit}`)
  }
  await writeFile(path.join(outDir, file), body)
  chapters.push({
    id: chapter.id,
    number: chapter.number,
    title: chapter.title,
    questionCount: chapter.questionCount,
    file: `/data/botany/${file}`,
  })
}

const index = {
  subject: bank.subject,
  source: bank.source,
  chapters,
}
const indexBody = `${JSON.stringify(index)}\n`
if (Buffer.byteLength(indexBody) >= limit) {
  throw new Error('botany index is not under the size limit')
}
await writeFile(path.join(outDir, 'index.json'), indexBody)
console.log(`split ${chapters.length} botany chapters`)
