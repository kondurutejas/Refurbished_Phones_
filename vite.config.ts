import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Serves /api/compare during `vite dev` / `vite preview` with the same engine
 * the Cloudflare Pages Function (functions/api/compare.ts) uses in production.
 */
interface Engine {
  REFURB_SPECS: unknown
  handleCompareBody: (body: unknown) => unknown
}

function compareApi(): Plugin {
  const attach = (server: { middlewares: { use: Function }; ssrLoadModule?: Function }, load: () => Promise<Engine>) => {
    server.middlewares.use('/api/compare', async (req: any, res: any) => {
      const send = (status: number, data: unknown) => {
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(data))
      }
      try {
        const engine = await load()
        if (req.method === 'GET') return send(200, { phones: engine.REFURB_SPECS })
        if (req.method !== 'POST') return send(405, { error: 'Method not allowed' })
        let raw = ''
        for await (const chunk of req) {
          raw += chunk
          if (raw.length > 10_000) return send(413, { error: 'Body too large' })
        }
        let body: unknown
        try {
          body = JSON.parse(raw)
        } catch {
          return send(400, { error: 'Body must be valid JSON' })
        }
        try {
          send(200, engine.handleCompareBody(body))
        } catch (err) {
          if ((err as Error)?.name === 'CompareInputError') {
            return send(400, { error: (err as Error).message })
          }
          send(500, { error: 'Comparison failed' })
        }
      } catch {
        send(500, { error: 'Comparison failed' })
      }
    })
  }
  return {
    name: 'benchcheck-compare-api',
    configureServer(server) {
      attach(server, () => server.ssrLoadModule('/src/lib/refurbEngine.ts') as Promise<Engine>)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), compareApi()],
})
