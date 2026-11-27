/** Build a WHATWG `Request` from Node `IncomingMessage` (GET/HEAD only for SSR shell). */
export function createFetchRequest(req, originBase) {
  const origin = String(originBase).replace(/\/$/, '')
  const raw = String(req.originalUrl || req.url || '/')
  const url = new URL(raw, `${origin}/`)

  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v)
    } else {
      headers.set(key, value)
    }
  }

  return new Request(url.href, {
    method: req.method,
    headers,
  })
}
