import { readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

const partSize = 140_000
const dist = path.resolve(import.meta.dirname, '..', 'dist')
const assets = path.join(dist, 'assets')
const base = '/neet/'

const files = (await readdir(assets)).filter((name) => name.endsWith('.js'))
const manifest = {}

for (const name of files) {
  const file = path.join(assets, name)
  const info = await stat(file)
  if (info.size < 150_000) continue
  const source = await readFile(file)
  const parts = []
  for (let offset = 0, index = 0; offset < source.length; offset += partSize, index += 1) {
    const part = `${name.slice(0, -3)}.part${index}.bin`
    await writeFile(path.join(assets, part), source.subarray(offset, offset + partSize))
    parts.push(`${base}assets/${part}`)
  }
  await unlink(file)
  manifest[`${base}assets/${name}`] = parts
  console.log(`split ${name} into ${parts.length} parts`)
}

const worker = `const parts = ${JSON.stringify(manifest)};
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const path = new URL(event.request.url).pathname;
  const list = parts[path];
  if (!list) return;
  event.respondWith((async () => {
    const buffers = await Promise.all(list.map(async (part) => {
      const response = await fetch(part);
      if (!response.ok) throw new Error('Could not load ' + part);
      return response.arrayBuffer();
    }));
    const bytes = new Uint8Array(buffers.reduce((sum, buffer) => sum + buffer.byteLength, 0));
    let offset = 0;
    for (const buffer of buffers) {
      bytes.set(new Uint8Array(buffer), offset);
      offset += buffer.byteLength;
    }
    return new Response(bytes, { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
  })());
});
`
await writeFile(path.join(dist, 'sw.js'), worker)

const indexPath = path.join(dist, 'index.html')
let html = await readFile(indexPath, 'utf8')
const entry = html.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/)
if (!entry) throw new Error('Could not find the /neet entry script')
html = html.replace(entry[0], '')
html = html.replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
html = html.replace(
  '</body>',
  `    <script type="module">
      const registration = await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      }
      await import(${JSON.stringify(entry[1])});
    </script>
  </body>`,
)
await writeFile(indexPath, html)
if ((await stat(indexPath)).size >= 150_000) throw new Error('index.html is too large')
if ((await stat(path.join(dist, 'sw.js'))).size >= 150_000) throw new Error('sw.js is too large')
