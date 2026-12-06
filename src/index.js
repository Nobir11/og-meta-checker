'use strict';

// Fetch a URL and report which Open Graph / Twitter Card tags are present
// vs missing. Pure Node fetch, no API key, no dependencies.
//
// Required tags (a page fails without them): og:title, og:description,
// og:type, og:url, og:image, twitter:card.
// Recommended tags (a page passes without them, but they are flagged):
// twitter:title, twitter:description, twitter:image, og:site_name.

const REQUIRED_TAGS = [
  'og:title',
  'og:description',
  'og:type',
  'og:url',
  'og:image',
  'twitter:card',
];

const RECOMMENDED_TAGS = [
  'twitter:title',
  'twitter:description',
  'twitter:image',
  'og:site_name',
];

// Decode the handful of HTML entities that show up in titles and tag content.
function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/**
 * Parse Open Graph / Twitter Card meta tags out of an HTML string.
 * @param {string} html
 * @returns {{ title: string | null, tags: Record<string, string>, present: string[], missingRequired: string[], missingRecommended: string[] }}
 */
function parseMetaTags(html) {
  if (typeof html !== 'string') throw new TypeError('html must be a string');

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) || null : null;

  const tags = {};
  const metaRe = /<meta\s+[^>]*>/gi;
  let meta;
  while ((meta = metaRe.exec(html)) !== null) {
    const tag = meta[0];
    const keyMatch = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = tag.match(/content\s*=\s*["']([^"']*)["']/i);
    if (!keyMatch || !contentMatch) continue;
    const key = keyMatch[1].trim().toLowerCase();
    if (!key.startsWith('og:') && !key.startsWith('twitter:')) continue;
    if (!(key in tags)) tags[key] = decodeEntities(contentMatch[1]); // first occurrence wins
  }

  const present = [...REQUIRED_TAGS, ...RECOMMENDED_TAGS].filter((t) => t in tags);
  return {
    title,
    tags,
    present,
    missingRequired: REQUIRED_TAGS.filter((t) => !(t in tags)),
    missingRecommended: RECOMMENDED_TAGS.filter((t) => !(t in tags)),
  };
}

/**
 * Fetch a URL and check its social meta tags.
 * Never throws for network problems: they come back as { error }.
 * @param {string} url
 * @param {{ timeoutMs?: number }} [options]
 * @returns {Promise<{ url: string, status?: number, title?: string | null, tags?: Record<string, string>, present?: string[], missingRequired?: string[], missingRecommended?: string[], pass?: boolean, error?: string }>}
 */
async function checkUrl(url, options = {}) {
  const timeoutMs = options.timeoutMs ?? 10000;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { url, error: `invalid URL: ${url}` };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { url, error: `unsupported protocol: ${parsed.protocol}` };
  }

  let res;
  try {
    res = await fetch(url, {
      headers: {
        'user-agent': 'og-meta-checker/0.1.0 (+https://github.com/Nobir11/og-meta-checker)',
        accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    return { url, error: `fetch failed: ${err.message}` };
  }

  if (!res.ok) {
    return { url, status: res.status, error: `HTTP ${res.status} ${res.statusText}`.trim() };
  }
  const html = await res.text();
  const parsedTags = parseMetaTags(html);
  return {
    url,
    status: res.status,
    title: parsedTags.title,
    tags: parsedTags.tags,
    present: parsedTags.present,
    missingRequired: parsedTags.missingRequired,
    missingRecommended: parsedTags.missingRecommended,
    pass: parsedTags.missingRequired.length === 0,
  };
}

module.exports = { checkUrl, parseMetaTags, REQUIRED_TAGS, RECOMMENDED_TAGS };
