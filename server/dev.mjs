process.env.VITE_SSR_SERVER = '1'

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createServer as createViteServer } from 'vite'
import { createFetchRequest } from './fetch-request.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

function tryLoadDotEnv() {
  for (const name of ['.env.local', '.env', '.env.development']) {
    const p = path.join(root, name)
    if (!fs.existsSync(p)) continue
    const text = fs.readFileSync(p, 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const t = line.trim()
      if (!t || t.startsWith('#')) continue
      const eq = t.indexOf('=')
      if (eq < 1) continue
      const key = t.slice(0, eq).trim()
      let val = t.slice(eq + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (process.env[key] === undefined) process.env[key] = val
    }
    break
  }
}

tryLoadDotEnv()

function escapeXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function toIsoDate(raw) {
  const t = String(raw ?? '').trim()
  if (!t) return null
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

function buildUrlsetXml(entries) {
  const rows = entries
    .map(({ loc, lastmod }) => {
      const lm = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''
      return `<url><loc>${escapeXml(loc)}</loc>${lm}</url>`
    })
    .join('')
  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    rows +
    `</urlset>`
  )
}

async function fetchJsonWithTimeout(url, ms = 12000, extraHeaders) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const headers = { Accept: 'application/json', ...(extraHeaders || {}) }
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers,
    })
    return res
  } finally {
    clearTimeout(t)
  }
}

function poolApiBase() {
  const raw = String(process.env.VITE_API_URL || '').trim()
  if (raw) return raw.replace(/\/+$/, '')
  return 'http://localhost:5000/api/pool'
}

function adminAuthHeader() {
  const t = String(process.env.SITEMAP_ADMIN_TOKEN || '').trim()
  if (!t) return null
  return t.toLowerCase().startsWith('bearer ') ? t : `Bearer ${t}`
}

function originFromReq(req) {
  const host = req.headers.host || 'localhost:5173'
  const proto = req.headers['x-forwarded-proto'] || 'http'
  return `${proto}://${host}`.replace(/\/$/, '')
}

function slugifyCityName(name) {
  return String(name ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function slugifyCategoryName(name) {
  return String(name ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function parseCategoryIdsFromJson(raw) {
  if (Array.isArray(raw)) {
    return raw.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0)
  }
  const s = String(raw ?? '').trim()
  if (!s) return []
  try {
    const parsed = JSON.parse(s)
    if (Array.isArray(parsed)) {
      return parsed.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0)
    }
  } catch {
    // ignore
  }
  return []
}

async function main() {
  const app = express()
  const vite = await createViteServer({
    root,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  app.get('/sitemap-blog.xml', async (req, res) => {
    const origin = originFromReq(req)
    const apiBase = poolApiBase()
    try {
      const r = await fetchJsonWithTimeout(`${apiBase}/blogs`)
      const data = r.ok ? await r.json() : {}
      const blogs = Array.isArray(data?.blogs) ? data.blogs : []
      const entries = blogs
        .map((b) => ({
          slug: String(b?.slug ?? '').trim(),
          lastmod: toIsoDate(b?.updatedAt || b?.createdAt),
        }))
        .filter((x) => x.slug)
        .map((x) => ({
          loc: `${origin}/blog/${encodeURIComponent(x.slug)}`,
          lastmod: x.lastmod,
        }))
      const xml = buildUrlsetXml(entries)
      res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.setHeader('Cache-Control', 'public, max-age=0')
      res.end(xml)
    } catch {
      res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.end(buildUrlsetXml([]))
    }
  })

  app.get('/sitemap-pages.xml', async (req, res) => {
    const origin = originFromReq(req)
    const apiBase = poolApiBase()
    try {
      // This project currently exposes CMS page list only via admin endpoint.
      // Use `SITEMAP_ADMIN_TOKEN` (admin JWT) to fetch it server-side.
      const auth = adminAuthHeader()
      const r = await fetchJsonWithTimeout(`${apiBase}/cms-pages-admin`, 12000, auth ? { Authorization: auth } : undefined)
      const data = r.ok ? await r.json() : {}
      const pages = Array.isArray(data?.pages) ? data.pages : []
      const entries = pages
        .map((p) => ({
          slug: String(p?.slug ?? '').trim(),
          status: String(p?.status ?? '').toLowerCase(),
          lastmod: toIsoDate(p?.updatedAt || p?.createdAt),
        }))
        .filter((x) => x.slug && (x.status === '' || x.status === 'active'))
        .map((x) => ({
          loc: `${origin}/${encodeURIComponent(x.slug)}`,
          lastmod: x.lastmod,
        }))
      const xml = buildUrlsetXml(entries)
      res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.setHeader('Cache-Control', 'public, max-age=0')
      res.end(xml)
    } catch {
      res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.end(buildUrlsetXml([]))
    }
  })

  app.get('/sitemap-events.xml', async (req, res) => {
    const origin = originFromReq(req)
    const apiBase = poolApiBase()
    try {
      const now = new Date().toISOString()
      const [citiesRes, categoriesRes] = await Promise.all([
        fetchJsonWithTimeout(`${apiBase}/cities`),
        fetchJsonWithTimeout(`${apiBase}/categories`),
      ])
      const citiesJson = citiesRes.ok ? await citiesRes.json() : {}
      const categoriesJson = categoriesRes.ok ? await categoriesRes.json() : {}

      const cities = Array.isArray(citiesJson?.cities) ? citiesJson.cities : []
      const cats = Array.isArray(categoriesJson?.categories) ? categoriesJson.categories : []

      const categorySlugById = new Map(
        cats
          .map((c) => {
            const id = Number(c?.id ?? 0)
            const slug =
              typeof c?.slug === 'string' && String(c.slug).trim() !== ''
                ? String(c.slug).trim().toLowerCase()
                : slugifyCategoryName(c?.name)
            return [id, slug]
          })
          .filter(([id, slug]) => Number.isFinite(id) && id > 0 && Boolean(slug)),
      )

      const entries = []
      for (const row of cities) {
        const cityName = String(row?.city_name ?? '').trim()
        if (!cityName) continue
        const citySlug = slugifyCityName(cityName)
        if (!citySlug) continue

        // City-only (All categories in city)
        entries.push({
          loc: `${origin}/events/${encodeURIComponent(citySlug)}?city=${encodeURIComponent(cityName)}`,
          lastmod: now,
        })

        const ids = parseCategoryIdsFromJson(row?.categories_json)
        for (const id of ids) {
          const catSlug = categorySlugById.get(Number(id))
          if (!catSlug) continue
          entries.push({
            loc: `${origin}/events/${encodeURIComponent(`${catSlug}-${citySlug}`)}?city=${encodeURIComponent(cityName)}`,
            lastmod: now,
          })
        }
      }

      const xml = buildUrlsetXml(entries)
      res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.setHeader('Cache-Control', 'public, max-age=0')
      res.end(xml)
    } catch {
      res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.end(buildUrlsetXml([]))
    }
  })

  // Keep Vite middleware after explicit routes (sitemap, etc.)
  app.use(vite.middlewares)

  app.use(async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    const raw = String(req.originalUrl || req.url || '')
    const pathOnly = raw.split('?')[0].split('#')[0] || ''
    if (
      pathOnly.startsWith('/@') ||
      pathOnly.startsWith('/src') ||
      pathOnly.startsWith('/node_modules') ||
      pathOnly.startsWith('/.well-known')
    ) {
      next()
      return
    }
    if (
      /\.(css|js|mjs|cjs|ts|tsx|jsx|map|json|png|jpe?g|gif|webp|svg|ico|woff2?|txt|xml)$/i.test(
        pathOnly,
      )
    ) {
      next()
      return
    }

    try {
      const url = req.originalUrl || '/'
      let template = fs.readFileSync(path.join(root, 'index.html'), 'utf-8')
      template = await vite.transformIndexHtml(url, template)

      const { render } = await vite.ssrLoadModule('/src/entry-server.tsx')
      const host = req.headers.host || 'localhost:5173'
      const proto = req.headers['x-forwarded-proto'] || 'http'
      const originBase = `${proto}://${host}`
      const fetchRequest = createFetchRequest(req, originBase)
      const result = await render(fetchRequest)

      if (result.kind === 'response') {
        const r = result.response
        res.status(r.status)
        r.headers.forEach((v, k) => {
          res.setHeader(k, v)
        })
        if (req.method === 'HEAD') {
          res.end()
        } else {
          const buf = Buffer.from(await r.arrayBuffer())
          res.end(buf)
        }
        return
      }

      let html = template
      // Ensure main CSS is linked in <head> even if transformIndexHtml omitted it
      // (SSR HTML otherwise paints unstyled until entry-client JS injects CSS).
      if (!/rel=["']stylesheet["'][^>]+index\.css|href=["'][^"']*styles\/index\.css/i.test(html)) {
        html = html.replace(
          '</head>',
          '<link rel="stylesheet" href="/src/styles/index.css" /></head>',
        )
      }
      if (result.headFragment) {
        html = html.replace('</head>', `${result.headFragment}</head>`)
      }
      html = html.replace('<body>', `<body><script>${result.hydrationScript}</script>`)
      html = html.replace('<div id="root"></div>', `<div id="root">${result.appHtml}</div>`)

      res.status(result.statusCode).setHeader('Content-Type', 'text/html; charset=utf-8')
      if (req.method === 'HEAD') {
        res.end()
      } else {
        res.end(html)
      }
    } catch (e) {
      vite.ssrFixStacktrace(e)
      console.error(e)
      res.status(500).end(String(e?.message || e))
    }
  })

  const port = Number(process.env.PORT || 5173)
  app.listen(port, () => {
    console.log(`[ssr-dev] http://localhost:${port}/  (SSR + Vite middleware)`)
  })
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
