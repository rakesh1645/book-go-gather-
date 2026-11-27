/**
 * Shared SPA index.html SEO injection — used by Vite dev `transformIndexHtml`
 * and by `scripts/spa-seo-server.mjs` in production.
 */

const CMS_ROOT_RESERVED_SEGMENTS = new Set(
  [
    'events',
    'event',
    'booking',
    'vendor',
    'admin',
    'login',
    'forgot-password',
    'register',
    'profile',
    'offers',
    'page',
    'blog',
    'src',
    'assets',
  ].map((s) => s.toLowerCase()),
)

let categoriesCache = null
let citiesCache = null

/** Admin “Site HTML” — merged into initial HTML so View Source / Ctrl+U shows it (not only after JS). */
let siteGlobalIndexCache = null
let siteGlobalIndexCacheAt = 0
const SITE_GLOBAL_INDEX_TTL_MS = 4000

async function fetchSiteGlobalForIndex(apiUrl) {
  const base = String(apiUrl ?? '').replace(/\/+$/, '')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 2500)
  try {
    const res = await fetch(`${base}/site-global-html`, {
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer))
    if (!res.ok) return null
    const data = await res.json()
    if (!data || data.success !== true) return null
    return {
      head: String(data.head_html ?? ''),
      header: String(data.header_html ?? ''),
      footer: String(data.footer_html ?? ''),
    }
  } catch {
    return null
  }
}

export async function mergeSiteGlobalHtmlIntoIndex(html, apiUrl) {
  const now = Date.now()
  let g
  if (
    siteGlobalIndexCache &&
    now - siteGlobalIndexCacheAt < SITE_GLOBAL_INDEX_TTL_MS
  ) {
    g = siteGlobalIndexCache
  } else {
    g = await fetchSiteGlobalForIndex(apiUrl)
    siteGlobalIndexCache = g
    siteGlobalIndexCacheAt = now
  }

  if (!g) return html

  let out = html
  const headTrim = g.head.trim()
  const headerTrim = g.header.trim()
  const footerTrim = g.footer.trim()

  if (headTrim) {
    out = appendBeforeHeadClose(out, `\n${headTrim}\n`)
  }
  /** Second admin field also goes in real &lt;head&gt; (not body / no wrapper div). */
  if (headerTrim) {
    out = appendBeforeHeadClose(out, `\n${headerTrim}\n`)
  }
  out = appendBeforeHeadClose(
    out,
    `\n  <meta name="ggh-site-global-injected" content="1" />\n`,
  )
  /** Footer: raw HTML/scripts immediately before &lt;/body&gt; — no wrapping div. */
  if (footerTrim) {
    out = out.replace(/<\/body>/i, `\n${footerTrim}\n</body>`)
  }
  return out
}

const BLOG_OG_TYPE = 'webpage'
const BLOG_SITE_NAME_OG = 'GoGatherHub'
const BLOG_TWITTER_HANDLE = '@gogatherhub'

function cmsRootSlugFromPath(pathOnly) {
  if (!pathOnly.startsWith('/') || pathOnly === '/') return null
  const rest = pathOnly.slice(1)
  if (!rest || rest.includes('/')) return null
  if (rest.includes('.')) return null
  const seg = decodeURIComponent(rest)
  if (!seg || CMS_ROOT_RESERVED_SEGMENTS.has(seg.toLowerCase())) return null
  return seg
}

function slugifyCategoryName(name) {
  const s = String(name ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return s || 'category'
}

function eventMatchesCategoryRowForHtml(eventCategory, row) {
  const ec = String(eventCategory ?? '').trim()
  if (!ec) return false
  const slug = row.slug && String(row.slug).trim().toLowerCase()
  if (slug && ec.toLowerCase() === slug) return true
  const name = String(row.name ?? '').trim()
  if (ec === name) return true
  const fromEvent = slugifyCategoryName(ec)
  if (slug && fromEvent === slug) return true
  if (fromEvent === slugifyCategoryName(name)) return true
  return false
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function upsertMetaByName(html, name, content) {
  const tag = `<meta name="${name}" content="${escapeHtml(content)}" />`
  const re = new RegExp(`<meta\\s+name=["']${name}["'][^>]*>`, 'i')
  if (re.test(html)) return html.replace(re, tag)
  return html.replace('</head>', `  ${tag}\n</head>`)
}

function upsertMetaByProperty(html, property, content) {
  const tag = `<meta property="${property}" content="${escapeHtml(content)}" />`
  const re = new RegExp(`<meta\\s+property=["']${property}["'][^>]*>`, 'i')
  if (re.test(html)) return html.replace(re, tag)
  return html.replace('</head>', `  ${tag}\n</head>`)
}

function upsertTitle(html, title) {
  const safe = escapeHtml(title)
  if (/<title>.*<\/title>/i.test(html)) {
    return html.replace(/<title>.*<\/title>/i, `<title>${safe}</title>`)
  }
  return html.replace('</head>', `  <title>${safe}</title>\n</head>`)
}

function upsertLinkCanonical(html, href) {
  const tag = `<link rel="canonical" href="${escapeHtml(href)}" />`
  const re = /<link\s+rel=["']canonical["'][^>]*>/i
  if (re.test(html)) return html.replace(re, tag)
  return html.replace('</head>', `  ${tag}\n</head>`)
}

function appendBeforeHeadClose(html, fragment) {
  return html.replace(/<\/head>/i, `${fragment}\n</head>`)
}

function appendWebpageSocialAndAppleHead(html, p) {
  const e = escapeHtml
  const { title, description, canonicalHref, ogImageAbs } = p
  const lines = [
    `  <meta name="twitter:card" content="summary_large_image" />`,
    `  <meta property="og:type" content="${e(BLOG_OG_TYPE)}" />`,
    `  <meta property="og:title" content="${e(title)}" />`,
    `  <meta property="og:description" content="${e(description)}" />`,
    `  <meta property="og:url" content="${e(canonicalHref)}" />`,
    `  <meta name="twitter:site" content="${e(BLOG_TWITTER_HANDLE)}" />`,
    `  <meta name="twitter:creator" content="${e(BLOG_TWITTER_HANDLE)}" />`,
    `  <meta property="og:image" content="${e(ogImageAbs)}" />`,
    `  <meta name="twitter:title" content="${e(title)}" />`,
    `  <meta name="twitter:description" content="${e(description)}" />`,
    `  <meta name="twitter:image" content="${e(ogImageAbs)}" />`,
    `  <meta name="twitter:image:alt" content="" />`,
    `  <meta name="color-scheme" content="light only" />`,
    `  <meta name="mobile-web-app-capable" content="yes" />`,
    `  <meta name="apple-mobile-web-app-capable" content="yes" />`,
    `  <meta name="apple-mobile-web-app-status-bar-style" content="white" />`,
    `  <meta name="apple-mobile-web-app-title" content="" />`,
    `  <meta name="theme-color" content="#FFFFFF" />`,
  ]
  return appendBeforeHeadClose(html, lines.join('\n'))
}

function poolApiOrigin(poolApiUrl) {
  return String(poolApiUrl).replace(/\/api\/pool\/?$/i, '')
}

function plainTextExcerpt(raw, max) {
  const t = String(raw ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return ''
  return t.length <= max ? t : `${t.slice(0, max).trim()}…`
}

function absoluteBlogOgImage(poolApiUrl, raw) {
  const s = String(raw ?? '').trim()
  if (!s) return null
  if (/^https?:\/\//i.test(s) || s.startsWith('//')) return s.startsWith('//') ? `https:${s}` : s
  const origin = poolApiOrigin(poolApiUrl)
  const path = s.startsWith('/') ? s : `/${s}`
  return `${origin.replace(/\/$/, '')}${path}`
}

async function getCategories(apiUrl) {
  const now = Date.now()
  if (categoriesCache && categoriesCache.expiresAt > now) {
    return categoriesCache.rows
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 1500)
  const res = await fetch(`${apiUrl}/categories`, { signal: ctrl.signal }).finally(() =>
    clearTimeout(timer),
  )
  if (!res.ok) return []
  const data = await res.json()
  const rows = Array.isArray(data.categories) ? data.categories : []
  categoriesCache = { expiresAt: now + 30_000, rows }
  return rows
}

function categoryListingOgImageRawFromRow(match) {
  if (!match) return ''
  const og = String(match.og_image ?? '').trim()
  if (og) return og
  const ic = String(match.icon ?? '').trim()
  if (!ic) return ''
  if (/^https?:\/\//i.test(ic) || ic.startsWith('//')) return ic
  if (ic.startsWith('/')) return ic
  if (/\.[a-z0-9]{2,4}(\?|#|$)/i.test(ic)) return ic
  return ''
}

function resolveCategoryOgImageAbs(apiUrl, siteBaseNorm, match) {
  const raw = categoryListingOgImageRawFromRow(match)
  if (!raw) return `${siteBaseNorm}/organization-logo.png`
  return absoluteBlogOgImage(apiUrl, raw) || `${siteBaseNorm}/organization-logo.png`
}

async function getCities(apiUrl) {
  const now = Date.now()
  if (citiesCache && citiesCache.expiresAt > now) {
    return citiesCache.rows
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 1500)
  const res = await fetch(`${apiUrl}/cities`, { signal: ctrl.signal }).finally(() =>
    clearTimeout(timer),
  )
  if (!res.ok) return []
  const data = await res.json()
  const rows = Array.isArray(data.cities) ? data.cities : []
  citiesCache = { expiresAt: now + 30_000, rows }
  return rows
}

function slugifyCityNameForEventsHtml(name) {
  return String(name ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function humanizeEventsCategorySlug(slug) {
  const s = String(slug ?? '')
    .trim()
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
  return s || 'Experiences'
}

function parseEventsListingPathSegment(rawPathSeg, cityFromQuery, cityRows) {
  const raw = String(rawPathSeg ?? '').trim()
  if (!raw) return { categoryId: '', cityDisplay: '' }
  const cityCandidates = new Set()
  const q = cityFromQuery?.trim()
  if (q) cityCandidates.add(q)
  for (const r of cityRows) {
    const n = String(r.city_name ?? '').trim()
    if (n) cityCandidates.add(n)
  }
  const candidates = Array.from(cityCandidates)
    .map((city) => ({ city, slug: slugifyCityNameForEventsHtml(city) }))
    .filter((x) => x.slug)
  for (const c of candidates) {
    const suffix = `-${c.slug}`
    if (raw.endsWith(suffix) && raw.length > suffix.length) {
      return { categoryId: raw.slice(0, -suffix.length), cityDisplay: c.city }
    }
  }
  return { categoryId: raw, cityDisplay: q || '' }
}

function buildEventsListingCanonicalPath(categoryId, cityName) {
  const baseCity = String(cityName ?? '').trim()
  const citySlug = baseCity ? slugifyCityNameForEventsHtml(baseCity) : ''
  const pathPart = citySlug ? `${categoryId}-${citySlug}` : categoryId
  return `/events/${encodeURIComponent(pathPart)}`
}

export function splitRequestUrl(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return { pathname: '/', query: '' }
  try {
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s)
      return { pathname: u.pathname || '/', query: u.search ? u.search.slice(1) : '' }
    }
  } catch {
    /* ignore */
  }
  const noHash = s.split('#')[0] ?? s
  const qIdx = noHash.indexOf('?')
  if (qIdx >= 0) {
    const path = noHash.slice(0, qIdx) || '/'
    return {
      pathname: path.startsWith('/') ? path : `/${path}`,
      query: noHash.slice(qIdx + 1),
    }
  }
  const path = noHash.startsWith('/') ? noHash : `/${noHash}`
  return { pathname: path || '/', query: '' }
}

export function stripViteBasePath(pathname, base) {
  let b = String(base ?? '/').trim()
  if (!b || b === '/') return pathname
  if (!b.startsWith('/')) b = `/${b}`
  const normalizedBase = b.replace(/\/$/, '') || ''
  if (normalizedBase === '') return pathname
  if (pathname === normalizedBase) return '/'
  if (pathname.startsWith(`${normalizedBase}/`)) {
    const rest = pathname.slice(normalizedBase.length)
    return rest.startsWith('/') ? rest : `/${rest}`
  }
  return pathname
}

/**
 * Patch `index.html` for a given pathname (and query) using the same rules as dev.
 * @param {string} html
 * @param {{ pathOnly: string; queryString: string; apiUrl: string; siteBase: string; fbAdminsEnv?: string }} opts
 */
export async function patchSpaIndexHtml(html, opts) {
  const { pathOnly: rawPath, queryString, apiUrl, siteBase, fbAdminsEnv = '' } = opts
  let pathOnly = String(rawPath ?? '/').replace(/\/+/g, '/') || '/'
  const siteBaseNorm = String(siteBase).replace(/\/$/, '')

  html = await mergeSiteGlobalHtmlIntoIndex(html, apiUrl)

  if (pathOnly.startsWith('/blog/')) {
    const slugPart = pathOnly.slice('/blog/'.length).split('/')[0]
    if (!slugPart) return html
    try {
      const slug = decodeURIComponent(slugPart)
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 2500)
      const res = await fetch(`${apiUrl}/blogs/${encodeURIComponent(slug)}`, {
        signal: ctrl.signal,
      }).finally(() => clearTimeout(timer))
      if (!res.ok) return html
      const data = await res.json()
      const blog = data.blog
      if (!blog) return html

      const title =
        (blog.meta_title && String(blog.meta_title).trim()) ||
        `${String(blog.title || 'Blog').trim() || 'Blog'} | GoGatherHub`
      const fromMeta = String(blog.meta_desc ?? '').trim()
      const fromBody =
        plainTextExcerpt(blog.content_text, 200) || plainTextExcerpt(blog.content_html, 200)
      const description =
        fromMeta || fromBody || `${String(blog.title || 'Blog').trim() || 'Blog'} — GoGatherHub blog`
      const keywords =
        (blog.meta_keywords && String(blog.meta_keywords).trim()) || 'events, GoGatherHub'
      const author = (blog.meta_author && String(blog.meta_author).trim()) || 'GoGatherHub Team'

      const canonicalSlug = String(blog.slug || slug).trim() || slug
      const canonicalHref = `${siteBaseNorm}/blog/${encodeURIComponent(canonicalSlug)}`
      const ogFromApi = absoluteBlogOgImage(apiUrl, blog.image)
      const ogImageAbs = ogFromApi || `${siteBaseNorm}/organization-logo.png`

      let next = html
      next = upsertTitle(next, title)
      next = upsertMetaByName(next, 'description', description)
      next = upsertMetaByName(next, 'keywords', keywords)
      next = upsertMetaByName(next, 'author', author)
      next = upsertMetaByProperty(next, 'og:type', BLOG_OG_TYPE)
      next = upsertMetaByProperty(next, 'og:url', canonicalHref)
      next = upsertMetaByProperty(next, 'og:title', title)
      next = upsertMetaByProperty(next, 'og:description', description)
      next = upsertMetaByProperty(next, 'og:image', ogImageAbs)
      next = upsertMetaByProperty(next, 'og:site_name', BLOG_SITE_NAME_OG)
      if (fbAdminsEnv) {
        next = upsertMetaByProperty(next, 'fb:admins', fbAdminsEnv)
      }
      next = upsertLinkCanonical(next, canonicalHref)
      next = appendWebpageSocialAndAppleHead(next, {
        title,
        description,
        canonicalHref,
        ogImageAbs,
      })
      return next
    } catch {
      return html
    }
  }

  const cmsSlug = cmsRootSlugFromPath(pathOnly)
  if (cmsSlug) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 2500)
      const res = await fetch(`${apiUrl}/cms-pages/${encodeURIComponent(cmsSlug)}`, {
        signal: ctrl.signal,
      }).finally(() => clearTimeout(timer))
      if (!res.ok) return html
      const data = await res.json()
      const cms = data.page
      if (!cms) return html

      const title =
        (cms.meta_title && String(cms.meta_title).trim()) ||
        `${String(cms.title || 'Page').trim() || 'Page'} | GoGatherHub`
      const fromMeta = String(cms.meta_desc ?? '').trim()
      const fromBody = plainTextExcerpt(cms.html_content, 200)
      const description =
        fromMeta || fromBody || `${String(cms.title || 'Page').trim() || 'Page'} on GoGatherHub.`
      const keywords =
        (cms.meta_keywords && String(cms.meta_keywords).trim()) || 'events, GoGatherHub'
      const author = (cms.meta_author && String(cms.meta_author).trim()) || 'GoGatherHub Team'

      const canonicalSlug = String(cms.slug || cmsSlug).trim() || cmsSlug
      const canonicalHref = `${siteBaseNorm}/${encodeURIComponent(canonicalSlug)}`
      const ogImageAbs = `${siteBaseNorm}/organization-logo.png`

      let next = html
      next = upsertTitle(next, title)
      next = upsertMetaByName(next, 'description', description)
      next = upsertMetaByName(next, 'keywords', keywords)
      next = upsertMetaByName(next, 'author', author)
      next = upsertMetaByProperty(next, 'og:type', BLOG_OG_TYPE)
      next = upsertMetaByProperty(next, 'og:url', canonicalHref)
      next = upsertMetaByProperty(next, 'og:title', title)
      next = upsertMetaByProperty(next, 'og:description', description)
      next = upsertMetaByProperty(next, 'og:image', ogImageAbs)
      next = upsertMetaByProperty(next, 'og:site_name', BLOG_SITE_NAME_OG)
      if (fbAdminsEnv) {
        next = upsertMetaByProperty(next, 'fb:admins', fbAdminsEnv)
      }
      next = upsertLinkCanonical(next, canonicalHref)
      next = appendWebpageSocialAndAppleHead(next, {
        title,
        description,
        canonicalHref,
        ogImageAbs,
      })
      return next
    } catch {
      return html
    }
  }

  if (pathOnly.startsWith('/events/')) {
    const segEnc = pathOnly.slice('/events/'.length).split('/')[0]
    if (segEnc && !segEnc.includes('.')) {
      try {
        const seg = decodeURIComponent(segEnc)
        const cityFromQuery = new URLSearchParams(queryString).get('city')
        const cities = await getCities(apiUrl)
        const { categoryId, cityDisplay } = parseEventsListingPathSegment(
          seg,
          cityFromQuery,
          cities,
        )
        const effectiveCategoryId = (categoryId || seg).trim()
        if (effectiveCategoryId) {
          const rows = await getCategories(apiUrl)
          const catKey = effectiveCategoryId.toLowerCase()
          const match = rows.find(
            (row) =>
              (row.slug && String(row.slug).trim().toLowerCase() === catKey) ||
              slugifyCategoryName(String(row.name || '')) === catKey,
          )
          const categoryName =
            (match?.name && String(match.name).trim()) || humanizeEventsCategorySlug(effectiveCategoryId)
          const seoCity =
            (cityDisplay && String(cityDisplay).trim()) ||
            (cityFromQuery && String(cityFromQuery).trim()) ||
            ''
          const metaTitlePrefix = (match?.meta_title && String(match.meta_title).trim()) || ''
          const keywords =
            (match?.meta_keywords && String(match.meta_keywords).trim()) || 'events, GoGatherHub'
          const author =
            (match?.meta_author && String(match.meta_author).trim()) || 'GoGatherHub Team'

          let title
          let description
          if (seoCity) {
            title = metaTitlePrefix
              ? `${metaTitlePrefix} ${categoryName} in ${seoCity} | GoGatherHub`
              : `Best ${categoryName} in ${seoCity} | GoGatherHub`
            description = `Looking for ${categoryName} in ${seoCity}. GoGatherHub. Book your ${categoryName} today.`
          } else {
            title = metaTitlePrefix
              ? `${metaTitlePrefix} ${categoryName} | GoGatherHub`
              : `Best ${categoryName} | GoGatherHub`
            description = `Looking for ${categoryName}? GoGatherHub. Book your ${categoryName} today.`
          }

          const canonicalPath = buildEventsListingCanonicalPath(effectiveCategoryId, seoCity || undefined)
          const canonicalHref = `${siteBaseNorm}${canonicalPath}`
          const ogImageAbs = resolveCategoryOgImageAbs(apiUrl, siteBaseNorm, match)

          let next = html
          next = upsertTitle(next, title)
          next = upsertMetaByName(next, 'description', description)
          next = upsertMetaByName(next, 'keywords', keywords)
          next = upsertMetaByName(next, 'author', author)
          next = upsertMetaByProperty(next, 'og:type', BLOG_OG_TYPE)
          next = upsertMetaByProperty(next, 'og:url', canonicalHref)
          next = upsertMetaByProperty(next, 'og:title', title)
          next = upsertMetaByProperty(next, 'og:description', description)
          next = upsertMetaByProperty(next, 'og:image', ogImageAbs)
          next = upsertMetaByProperty(next, 'og:site_name', BLOG_SITE_NAME_OG)
          if (fbAdminsEnv) {
            next = upsertMetaByProperty(next, 'fb:admins', fbAdminsEnv)
          }
          next = upsertLinkCanonical(next, canonicalHref)
          next = appendWebpageSocialAndAppleHead(next, {
            title,
            description,
            canonicalHref,
            ogImageAbs,
          })
          return next
        }
      } catch {
        return html
      }
    }
  }

  if (pathOnly.startsWith('/event/')) {
    const eventSegments = pathOnly.slice('/event/'.length).split('/').filter(Boolean)
    // The numeric event id is always the LAST segment, regardless of whether
    // the URL is `/event/:id`, `/event/:slug/:id`, or
    // `/event/:slug/:title/:id`.
    const idPart = eventSegments[eventSegments.length - 1]
    if (idPart && !idPart.includes('.')) {
      try {
        const eventId = decodeURIComponent(idPart)
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 2500)
        const eventRes = await fetch(`${apiUrl}/event-by-id/${encodeURIComponent(eventId)}`, {
          signal: ctrl.signal,
        }).finally(() => clearTimeout(timer))
        if (!eventRes.ok) return html
        const data = await eventRes.json()
        const ev = data.event
        if (!ev) return html

        const rows = await getCategories(apiUrl)
        const rawCat = String(ev.category ?? '').trim()
        const match = rows.find((row) => eventMatchesCategoryRowForHtml(rawCat, row))
        const categoryName =
          (match?.name && String(match.name).trim()) || humanizeEventsCategorySlug(rawCat || 'experience')
        const loc = String(ev.location ?? '')
        const dbCity = String(ev.city ?? '').trim()
        const cityParts = loc.split(',')
        const fallbackCity =
          cityParts.length > 1 ? cityParts[cityParts.length - 1].trim() : loc
        const seoCity = (dbCity || String(fallbackCity ?? '').trim()).trim()
        const rawEventTitle = String(ev.title ?? '').trim() || 'Event'
        const keywords =
          (match?.meta_keywords && String(match.meta_keywords).trim()) || 'events, GoGatherHub'
        const author = (match?.meta_author && String(match.meta_author).trim()) || 'GoGatherHub Team'

        const title = seoCity
          ? `Best ${rawEventTitle} in ${seoCity} | GoGatherHub`
          : `Best ${rawEventTitle} | GoGatherHub`
        const description = seoCity
          ? `Looking for ${rawEventTitle} in ${seoCity}. GoGatherHub. Book your ${rawEventTitle} today.`
          : `Looking for ${rawEventTitle}? GoGatherHub. Book your ${rawEventTitle} today.`

        const canonicalId = String(ev.id ?? eventId).trim() || eventId
        const slugifyForUrl = (value) =>
          String(value ?? '')
            .trim()
            .toLowerCase()
            .normalize('NFKD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
        const canonicalCategorySlug = slugifyForUrl(rawCat || categoryName || 'experience')
        const canonicalCitySlug = slugifyForUrl(seoCity)
        const canonicalSlugCombined =
          canonicalCategorySlug && canonicalCitySlug
            ? `${canonicalCategorySlug}-${canonicalCitySlug}`
            : canonicalCategorySlug || canonicalCitySlug || 'event'
        const canonicalTitleSlug = slugifyForUrl(rawEventTitle)
        const canonicalEventPath = canonicalTitleSlug
          ? `/event/${encodeURIComponent(canonicalSlugCombined)}/${encodeURIComponent(canonicalTitleSlug)}/${encodeURIComponent(canonicalId)}`
          : `/event/${encodeURIComponent(canonicalSlugCombined)}/${encodeURIComponent(canonicalId)}`
        const canonicalHref = `${siteBaseNorm}${canonicalEventPath}`
        const ogFromEvent = absoluteBlogOgImage(apiUrl, ev.image)
        const ogImageAbs = ogFromEvent || `${siteBaseNorm}/organization-logo.png`

        let next = html
        next = upsertTitle(next, title)
        next = upsertMetaByName(next, 'description', description)
        next = upsertMetaByName(next, 'keywords', keywords)
        next = upsertMetaByName(next, 'author', author)
        next = upsertMetaByProperty(next, 'og:type', BLOG_OG_TYPE)
        next = upsertMetaByProperty(next, 'og:url', canonicalHref)
        next = upsertMetaByProperty(next, 'og:title', title)
        next = upsertMetaByProperty(next, 'og:description', description)
        next = upsertMetaByProperty(next, 'og:image', ogImageAbs)
        next = upsertMetaByProperty(next, 'og:site_name', BLOG_SITE_NAME_OG)
        if (fbAdminsEnv) {
          next = upsertMetaByProperty(next, 'fb:admins', fbAdminsEnv)
        }
        next = upsertLinkCanonical(next, canonicalHref)
        next = appendWebpageSocialAndAppleHead(next, {
          title,
          description,
          canonicalHref,
          ogImageAbs,
        })
        return next
      } catch {
        return html
      }
    }
  }

  if (!pathOnly.startsWith('/events')) return html

  const cat = new URLSearchParams(queryString).get('cat')
  if (!cat) return html

  try {
    const rows = await getCategories(apiUrl)
    const match = rows.find(
      (row) =>
        (row.slug && String(row.slug).trim() === cat) ||
        slugifyCategoryName(String(row.name || '')) === cat,
    )
    if (!match) return html

    const categoryName = String(match.name || 'Category').trim() || 'Category'
    const metaTitlePrefix = (match.meta_title && String(match.meta_title).trim()) || ''
    const title = metaTitlePrefix
      ? `${metaTitlePrefix} ${categoryName} | GoGatherHub`
      : `Best ${categoryName} | GoGatherHub`
    const description = `Looking for ${categoryName}? GoGatherHub. Book your ${categoryName} today.`
    const keywords = (match.meta_keywords && match.meta_keywords.trim()) || 'events, GoGatherHub'
    const author = (match.meta_author && match.meta_author.trim()) || 'GoGatherHub Team'
    const canonicalPath = buildEventsListingCanonicalPath(cat, undefined)
    const canonicalHref = `${siteBaseNorm}${canonicalPath}`
    const ogImageAbs = resolveCategoryOgImageAbs(apiUrl, siteBaseNorm, match)

    let next = html
    next = upsertTitle(next, title)
    next = upsertMetaByName(next, 'description', description)
    next = upsertMetaByName(next, 'keywords', keywords)
    next = upsertMetaByName(next, 'author', author)
    next = upsertMetaByProperty(next, 'og:type', BLOG_OG_TYPE)
    next = upsertMetaByProperty(next, 'og:url', canonicalHref)
    next = upsertMetaByProperty(next, 'og:title', title)
    next = upsertMetaByProperty(next, 'og:description', description)
    next = upsertMetaByProperty(next, 'og:image', ogImageAbs)
    next = upsertMetaByProperty(next, 'og:site_name', BLOG_SITE_NAME_OG)
    if (fbAdminsEnv) {
      next = upsertMetaByProperty(next, 'fb:admins', fbAdminsEnv)
    }
    next = upsertLinkCanonical(next, canonicalHref)
    next = appendWebpageSocialAndAppleHead(next, {
      title,
      description,
      canonicalHref,
      ogImageAbs,
    })
    return next
  } catch {
    return html
  }
}
