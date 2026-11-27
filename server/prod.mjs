import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { pathToFileURL } from 'node:url'
import { createFetchRequest } from './fetch-request.mjs'
import {
  patchSpaIndexHtml,
  splitRequestUrl,
  stripViteBasePath,
} from '../scripts/injectIndexHtmlSeo.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const clientDir = path.join(root, 'dist', 'client')
const templatePath = path.join(clientDir, 'index.html')
const ssrPath = path.join(root, 'dist', 'server', 'entry-server.js')

function tryLoadDotEnv() {
  for (const name of ['.env.production', '.env.local', '.env']) {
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

const { render } = await import(pathToFileURL(ssrPath).href)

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
  const host = req.headers.host || 'localhost'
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

/** Prefer stylesheet before module scripts so first paint is not unstyled. */
function preferStylesheetsBeforeModules(html) {
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)
  if (!headMatch) return html
  const headInner = headMatch[1]
  const styleLinks = []
  const rest = []
  const re =
    /<link\b[^>]*rel=["']stylesheet["'][^>]*>|<script\b[^>]*type=["']module["'][^>]*><\/script>|<script\b[^>]*type=["']module["'][^>]*\/>/gi
  let last = 0
  let m
  const matches = []
  while ((m = re.exec(headInner)) !== null) {
    matches.push({ start: m.index, end: m.index + m[0].length, text: m[0] })
  }
  if (!matches.length) return html
  for (const item of matches) {
    rest.push(headInner.slice(last, item.start))
    if (/rel=["']stylesheet["']/i.test(item.text)) styleLinks.push(item.text)
    else rest.push(item.text)
    last = item.end
  }
  rest.push(headInner.slice(last))
  const rebuilt = `${styleLinks.join('\n')}\n${rest.join('')}`
  return html.replace(headMatch[0], `<head>${rebuilt}</head>`)
}

function applySsrToTemplate(template, result) {
  let html = preferStylesheetsBeforeModules(template)
  if (result.headFragment) {
    html = html.replace('</head>', `${result.headFragment}</head>`)
  }
  html = html.replace('<body>', `<body><script>${result.hydrationScript}</script>`)
  html = html.replace('<div id="root"></div>', `<div id="root">${result.appHtml}</div>`)
  return html
}

const app = express()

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
    res.status(200).type('application/xml').send(buildUrlsetXml(entries))
  } catch {
    res.status(200).type('application/xml').send(buildUrlsetXml([]))
  }
})

app.get('/sitemap-pages.xml', async (req, res) => {
  const origin = originFromReq(req)
  const apiBase = poolApiBase()
  try {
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
    res.status(200).type('application/xml').send(buildUrlsetXml(entries))
  } catch {
    res.status(200).type('application/xml').send(buildUrlsetXml([]))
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

    res.status(200).type('application/xml').send(buildUrlsetXml(entries))
  } catch {
    res.status(200).type('application/xml').send(buildUrlsetXml([]))
  }
})

app.use(
  express.static(clientDir, {
    index: false,
    fallthrough: true,
    maxAge: '1h',
  }),
)

app.use(async (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next()
    return
  }
  const raw = String(req.originalUrl || req.url || '')
  const pathOnly = raw.split('?')[0].split('#')[0] || ''
  if (path.extname(pathOnly)) {
    next()
    return
  }

  try {
    if (!fs.existsSync(templatePath)) {
      res.status(500).type('text/plain').send(`Missing ${templatePath}. Run npm run build first.`)
      return
    }
    let template = fs.readFileSync(templatePath, 'utf-8')
    const host = req.headers.host || 'localhost'
    const proto = req.headers['x-forwarded-proto'] || 'http'
    const originBase = `${proto}://${host}`
    const viteBase = (process.env.BASE_URL || '/').trim() || '/'
    const { pathname: pathOnlyRaw, query: queryString } = splitRequestUrl(raw)
    const pathOnly =
      stripViteBasePath(pathOnlyRaw, viteBase).replace(/\/+/g, '/') || '/'
    const fbAdminsEnv = String(process.env.VITE_FB_ADMINS ?? '').trim()
    template = await patchSpaIndexHtml(template, {
      pathOnly,
      queryString,
      apiUrl: poolApiBase(),
      siteBase: originFromReq(req),
      fbAdminsEnv,
    })
    const fetchRequest = createFetchRequest(req, originBase)
    const result = await render(fetchRequest)

    if (result.kind === 'response') {
      const r = result.response
      res.status(r.status)
      r.headers.forEach((v, k) => res.setHeader(k, v))
      if (req.method === 'HEAD') {
        res.end()
      } else {
        res.end(Buffer.from(await r.arrayBuffer()))
      }
      return
    }

    const html = applySsrToTemplate(template, result)
    res.status(result.statusCode).setHeader('Content-Type', 'text/html; charset=utf-8')
    if (req.method === 'HEAD') {
      res.end()
    } else {
      res.end(html)
    }
  } catch (e) {
    console.error(e)
    res.status(500).type('text/plain').send(String(e?.message || e))
  }
})

app.use((req, res) => {
  res.status(404).type('text/plain').send('Not found')
})

const basePort = Number(process.env.PORT || process.env.SEO_SERVER_PORT || 4173)
const maxPortTries = Number(process.env.SSR_PORT_TRIES || 30)

const server = http.createServer(app)

function listenOnce(port) {
  return new Promise((resolve, reject) => {
    const onErr = (err) => {
      cleanup()
      reject(err)
    }
    const onOk = () => {
      cleanup()
      resolve(port)
    }
    function cleanup() {
      server.off('error', onErr)
      server.off('listening', onOk)
    }
    server.once('error', onErr)
    server.once('listening', onOk)
    server.listen(port, '0.0.0.0')
  })
}

let boundPort = basePort
for (let i = 0; i < maxPortTries; i++) {
  try {
    boundPort = await listenOnce(basePort + i)
    if (i > 0) {
      console.warn(
        `[ssr-prod] Port ${basePort}–${basePort + i - 1} were busy; bound to ${boundPort} (set PORT=… to pick a fixed port).`,
      )
    }
    break
  } catch (err) {
    if (err?.code !== 'EADDRINUSE' || i === maxPortTries - 1) {
      console.error(
        `[ssr-prod] Could not bind (tried ${basePort}–${basePort + i}). Last error:`,
        err?.message || err,
      )
      process.exit(1)
    }
  }
}

console.log(`[ssr-prod] http://0.0.0.0:${boundPort}/  static=${clientDir}`)
