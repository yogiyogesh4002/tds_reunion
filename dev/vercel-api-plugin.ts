import type { Plugin, ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Runs the `api/` serverless functions inside the Vite dev server.
 *
 * In production Vercel hosts these files for us. Locally this plugin maps a
 * request like /api/admin/photos onto api/admin/photos.ts, loads it through
 * Vite (so TypeScript and hot reload work), and gives the handler the small
 * Express-flavoured `req`/`res` surface that @vercel/node provides.
 */
type Handler = (req: unknown, res: unknown) => unknown | Promise<unknown>
interface ApiModule {
  default: Handler
  config?: { api?: { bodyParser?: boolean } }
}

function resolveApiFile(root: string, pathname: string): string | null {
  const relative = pathname.replace(/^\/api\//, '').replace(/\/+$/, '')
  if (!relative || relative.includes('..')) return null

  const candidates = [
    path.join(root, 'api', `${relative}.ts`),
    path.join(root, 'api', relative, 'index.ts'),
  ]
  return candidates.find((file) => fs.existsSync(file)) ?? null
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

export function vercelApiPlugin(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = req.url ?? ''
        if (!url.startsWith('/api/')) return next()

        const parsed = new URL(url, 'http://localhost')
        const file = resolveApiFile(server.config.root, parsed.pathname)

        if (!file) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json')
          return res.end(JSON.stringify({ error: `No API route for ${parsed.pathname}` }))
        }

        // The Vercel response helpers the handlers rely on.
        const shimmed = res as ServerResponse & {
          status: (code: number) => typeof shimmed
          json: (body: unknown) => void
          send: (body: unknown) => void
        }
        shimmed.status = (code: number) => {
          res.statusCode = code
          return shimmed
        }
        shimmed.json = (body: unknown) => {
          if (!res.headersSent) res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }
        shimmed.send = (body: unknown) => {
          if (Buffer.isBuffer(body)) return res.end(body)
          if (typeof body === 'string') return res.end(body)
          shimmed.json(body)
        }

        try {
          const mod = (await server.ssrLoadModule(file)) as ApiModule
          if (typeof mod.default !== 'function') {
            throw new Error(`${file} has no default export`)
          }

          const shimmedReq = req as IncomingMessage & {
            query: Record<string, string>
            body?: unknown
          }
          shimmedReq.query = Object.fromEntries(parsed.searchParams.entries())

          // Handlers that parse multipart themselves opt out of body parsing.
          if (mod.config?.api?.bodyParser !== false && req.method !== 'GET') {
            const raw = await readBody(req)
            if (raw.length > 0) {
              const type = req.headers['content-type'] ?? ''
              shimmedReq.body = type.includes('application/json')
                ? JSON.parse(raw.toString())
                : raw.toString()
            }
          }

          await mod.default(shimmedReq, shimmed)
        } catch (error) {
          server.config.logger.error(`[api] ${parsed.pathname} failed: ${String(error)}`)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
          }
          res.end(JSON.stringify({ error: (error as Error).message }))
        }
      })
    },
  }
}
