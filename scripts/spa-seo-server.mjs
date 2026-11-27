#!/usr/bin/env node
/**
 * Production: serve `dist/` like `vite preview`, but every non-file GET returns
 * `index.html` with `<head>` patched from the pool API (same logic as dev).
 *
 * Usage (from Ticketing/, after `vite build`):
 *   VITE_API_URL=https://book.gogatherhub.com/api/pool \
 *   VITE_SITE_URL=https://book.gogatherhub.com \
 *   node ./scripts/spa-seo-server.mjs
 *
 * Env: SEO_SERVER_PORT (default 4173), STATIC_ROOT (default ./dist).
 * Loads `.env.production` then `.env` from project root if present.
 */

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { patchSpaIndexHtml } from './injectIndexHtmlSeo.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')

function tryLoadDotEnv() {
  for (const name of ['.env.production', '.env']) {
    const p = path.join(projectRoot, name)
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

const PORT = Number(process.env.SEO_SERVER_PORT || process.env.PORT || 4173)
const STATIC_ROOT = path.resolve(
  process.env.STATIC_ROOT || path.join(projectRoot, 'dist', 'client'),
)
const apiUrl = process.env.VITE_API_URL || 'http://localhost:5000/api/pool'
const siteBase = (process.env.VITE_SITE_URL || `http://127.0.0.1:${PORT}`).replace(/\/$/, '')
const fbAdminsEnv = String(process.env.VITE_FB_ADMINS ?? '').trim()

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.map': 'application/json',
}

let indexHtmlCache = null

function getIndexHtml() {
  if (indexHtmlCache) return indexHtmlCache
  const p = path.join(STATIC_ROOT, 'index.html')
  if (!fs.existsSync(p)) {
    throw new Error(`Missing ${p}. Run vite build first.`)
  }
  indexHtmlCache = fs.readFileSync(p, 'utf8')
  return indexHtmlCache
}

function safeJoinStatic(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0] || '/')
  const rel = decoded.replace(/^\/+/, '') || '.'
  const abs = path.resolve(STATIC_ROOT, rel)
  const rootNorm = path.resolve(STATIC_ROOT)
  if (!abs.startsWith(rootNorm)) return null
  return abs
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405)
    res.end()
    return
  }

  const host = req.headers.host || 'localhost'
  const u = new URL(req.url || '/', `http://${host}`)
  const abs = safeJoinStatic(u.pathname)

  if (abs && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
    const ext = path.extname(abs).toLowerCase()
    const type = MIME[ext] || 'application/octet-stream'
    const body = fs.readFileSync(abs)
    res.writeHead(200, { 'Content-Type': type })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    res.end(body)
    return
  }

  let html
  try {
    html = getIndexHtml()
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(String(e?.message || e))
    return
  }

  try {
    html = await patchSpaIndexHtml(html, {
      pathOnly: u.pathname || '/',
      queryString: u.search ? u.search.slice(1) : '',
      apiUrl,
      siteBase,
      fbAdminsEnv,
    })
  } catch (e) {
    console.error('patchSpaIndexHtml', e)
  }

  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  res.end(html)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(
    `[spa-seo-server] http://127.0.0.1:${PORT}/  static=${STATIC_ROOT}  api=${apiUrl}  site=${siteBase}`,
  )
})
