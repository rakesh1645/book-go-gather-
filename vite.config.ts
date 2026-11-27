import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {
  mergeSiteGlobalHtmlIntoIndex,
  patchSpaIndexHtml,
  splitRequestUrl,
  stripViteBasePath,
} from './scripts/injectIndexHtmlSeo.mjs'

type ViteDevWithHtmlCapture = import('vite').ViteDevServer & { __gggLastDocRequest?: string }

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = env.VITE_API_URL || 'http://localhost:5000/api/pool'
  const siteBase = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '')
  const fbAdminsEnv = String(env.VITE_FB_ADMINS ?? '').trim()
  const viteBase = (env.BASE_URL || '/').trim() || '/'
  const skipSpaHtmlPatch = process.env.VITE_SSR_SERVER === '1'
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'dynamic-category-meta',
        configureServer(server: import('vite').ViteDevServer) {
          type StackLayer = {
            route: string
            handle: (req: unknown, res: unknown, next: () => void) => void
          }
          const capture: StackLayer['handle'] = (req, _res, next) => {
            const r = req as import('http').IncomingMessage & { originalUrl?: string }
            const raw = String(r.originalUrl || r.url || '')
            if (r.method !== 'GET' && r.method !== 'HEAD') {
              next()
              return
            }
            const pathname = raw.split('?')[0].split('#')[0] || ''
            if (pathname === '/index.html' || pathname.endsWith('/index.html')) {
              next()
              return
            }
            if (
              pathname.startsWith('/@') ||
              pathname.startsWith('/src') ||
              pathname.startsWith('/node_modules') ||
              pathname.startsWith('/.well-known')
            ) {
              next()
              return
            }
            if (
              /\.(css|js|mjs|cjs|ts|tsx|jsx|map|json|png|jpe?g|gif|webp|svg|ico|woff2?|txt|xml)$/i.test(
                pathname,
              )
            ) {
              next()
              return
            }
            ;(server as ViteDevWithHtmlCapture).__gggLastDocRequest = raw
            next()
          }
          const stack = (server.middlewares as unknown as { stack?: StackLayer[] }).stack
          if (Array.isArray(stack)) {
            stack.unshift({ route: '', handle: capture })
          } else {
            server.middlewares.use(capture)
          }
        },
        async transformIndexHtml(html, ctx) {
          /**
           * SSR dev sets VITE_SSR_SERVER=1 — we skip heavy SEO path patching but must still
           * merge admin “Site HTML” into index so View Source (Ctrl+U) matches the real response.
           */
          if (skipSpaHtmlPatch) {
            return mergeSiteGlobalHtmlIntoIndex(html, apiUrl)
          }
          /**
           * SPA fallback serves `/index.html` for deep links; `ctx.path` is often `/index.html`.
           * Prefer `ctx.originalUrl`, then last captured doc URL (see configureServer), then `ctx.path`.
           */
          const srv = ctx.server as ViteDevWithHtmlCapture | undefined
          const captured = srv?.__gggLastDocRequest?.trim()
          const rawInput =
            (typeof ctx?.originalUrl === 'string' && ctx.originalUrl.trim()) ||
            captured ||
            (typeof ctx?.path === 'string' ? ctx.path : '') ||
            '/'
          let { pathname: pathOnly, query: queryString } = splitRequestUrl(rawInput)
          pathOnly = stripViteBasePath(pathOnly, viteBase).replace(/\/+/g, '/') || '/'
          if (pathOnly === '/index.html' && captured) {
            const alt = splitRequestUrl(captured)
            const p2 = stripViteBasePath(alt.pathname, viteBase).replace(/\/+/g, '/') || '/'
            if (p2 && p2 !== '/index.html') {
              pathOnly = p2
              queryString = alt.query
            }
          }

          return patchSpaIndexHtml(html, {
            pathOnly,
            queryString,
            apiUrl,
            siteBase,
            fbAdminsEnv,
          })
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },

    ssr: {
      noExternal: ['react-helmet-async'],
    },

    build: {
      outDir: 'dist/client',
      emptyOutDir: true,
    },

    preview: {
      port: 4173,
    },

    assetsInclude: ['**/*.svg', '**/*.csv'],
  }
})
