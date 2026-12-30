import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function progressApi(): Plugin {
  const attach = (server: { middlewares: { use: (fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void) => void }; ssrLoadModule: (id: string) => Promise<Record<string, unknown>> }) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url ?? ''
      if (!url.startsWith('/api/progress')) {
        next()
        return
      }
      void (async () => {
        try {
          const mod = await server.ssrLoadModule('/api/progress.ts')
          const method = (req.method ?? 'GET').toUpperCase()
          const handler = mod[method]
          if (typeof handler !== 'function') {
            res.statusCode = 405
            res.end('Method not allowed')
            return
          }
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value)
            else if (Array.isArray(value)) headers.set(key, value.join(', '))
          }
          const host = req.headers.host ?? '127.0.0.1'
          const request = new Request(`http://${host}${url}`, {
            method,
            headers,
            body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
          })
          const response = (await handler(request)) as Response
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'server_error' }))
        }
      })()
    })
  }

  return {
    name: 'neet-progress-api',
    configureServer: attach,
  }
}

const pagesBase = process.env.VITE_BASE_PATH || (process.env.GITHUB_PAGES === 'true' ? '/neet-prep/' : '/')

export default defineConfig({
  base: pagesBase.endsWith('/') ? pagesBase : `${pagesBase}/`,
  plugins: [react(), tailwindcss(), progressApi()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-firestore',
              test: /node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore)/,
              maxSize: 140_000,
              priority: 40,
            },
            {
              name: 'firebase-auth',
              test: /node_modules[\\/](@firebase[\\/]auth|firebase[\\/]auth)/,
              maxSize: 140_000,
              priority: 40,
            },
            {
              name: 'firebase',
              test: /node_modules[\\/](@firebase|firebase)[\\/]/,
              maxSize: 140_000,
              priority: 30,
            },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              maxSize: 140_000,
              priority: 30,
            },
            {
              name: 'katex',
              test: /node_modules[\\/]katex[\\/]/,
              maxSize: 140_000,
              priority: 30,
            },
            {
              name: 'vendor',
              test: /node_modules/,
              maxSize: 140_000,
              priority: 20,
            },
            {
              name: 'app',
              test: /[\\/]src[\\/]/,
              maxSize: 140_000,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
