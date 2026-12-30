import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'

const limit = 150_000
const root = path.resolve(import.meta.dirname, '..', 'dist')

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(full)))
    else files.push(full)
  }
  return files
}

const files = await walk(root)
const sized = []
for (const file of files) {
  const info = await stat(file)
  sized.push({ file: path.relative(root, file), size: info.size })
}
sized.sort((a, b) => b.size - a.size)

const tooBig = sized.filter((item) => item.size >= limit)
console.log('Largest /neet output files:')
for (const item of sized.slice(0, 12)) {
  console.log(`${String(item.size).padStart(8)}  ${item.file}`)
}
if (tooBig.length) {
  console.error(`\n${tooBig.length} file(s) are ${limit} bytes or larger:`)
  for (const item of tooBig) console.error(`${item.size}  ${item.file}`)
  process.exit(1)
}
console.log(`\nAll ${sized.length} files are under ${limit} bytes.`)
