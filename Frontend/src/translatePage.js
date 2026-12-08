import sourceCopy from './locales/ui-copy-source.json'

const sourceStrings = new Set(sourceCopy.map((value) => normalize(value)))
const records = new Set()
const nodeRecords = new WeakMap()
const attributeRecords = new WeakMap()
const cache = new Map()
const skipSelector = [
  'script', 'style', 'noscript', 'svg', 'textarea', 'input', 'select',
  '[translate="no"]', '[data-no-translate]', '[data-user-content]', '[contenteditable="true"]',
  '#p04-sheet-title', '.p04-card-title', '.p04-card-address', '.place-title', '.place-name',
  '[class*="review"]', '[class*="comment"]', '[class*="user-content"]', '[class*="profile-name"]',
  '.user-name', '.trip-note', '.journal-entry', '.community-photo-caption', '.com-friend-row', '.com-friends-list',
].join(',')
let activeLanguage = 'es'
let observer
let pendingScan = false
let generation = 0

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim()
}

function getCached(language, source) {
  const key = `${language}:${source}`
  if (cache.has(key)) return cache.get(key)
  try {
    const stored = JSON.parse(localStorage.getItem(`rutea-ui-translations-${language}`) || '{}')
    for (const [original, translated] of Object.entries(stored)) cache.set(`${language}:${original}`, translated)
  } catch { /* ignore a damaged local translation cache */ }
  return cache.get(key)
}

function saveCached(language, source, translated) {
  cache.set(`${language}:${source}`, translated)
  try {
    const stored = JSON.parse(localStorage.getItem(`rutea-ui-translations-${language}`) || '{}')
    stored[source] = translated
    localStorage.setItem(`rutea-ui-translations-${language}`, JSON.stringify(stored))
  } catch { /* translation still works for this page if storage is full */ }
}

function resourceStrings(i18n, language) {
  const bundle = i18n.getResourceBundle(language, 'common') || {}
  const values = new Set()
  const visit = (value) => {
    if (typeof value === 'string') values.add(normalize(value))
    else if (value && typeof value === 'object') Object.values(value).forEach(visit)
  }
  visit(bundle)
  return values
}

function skipped(element) {
  return Boolean(element?.closest?.(skipSelector))
}

function addRecord(element, attribute, raw) {
  const storage = attribute ? attributeRecords : nodeRecords
  let map = storage.get(element)
  if (!map) {
    map = new Map()
    storage.set(element, map)
  }
  const key = attribute || 'text'
  if (map.has(key)) return null
  const source = normalize(raw)
  if (!sourceStrings.has(source)) return null
  const record = { element, attribute, source, raw, lastApplied: raw }
  map.set(key, record)
  records.add(record)
  return record
}

function scan(i18n) {
  if (!document.body) return false
  let changed = false
  const targetCopy = resourceStrings(i18n, i18n.resolvedLanguage || activeLanguage)
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.nodeValue?.trim() || skipped(node.parentElement)) continue
    const map = nodeRecords.get(node)
    const known = map?.get('text')
    if (known && node.nodeValue === known.lastApplied) continue
    if (known && targetCopy.has(normalize(node.nodeValue))) {
      records.delete(known)
      map.delete('text')
      continue
    }
    const source = normalize(node.nodeValue)
    if (known && !sourceStrings.has(source)) {
      records.delete(known)
      map.delete('text')
      continue
    }
    if (known) {
      known.source = source
      known.raw = node.nodeValue
      changed = true
    } else if (addRecord(node, '', node.nodeValue)) changed = true
  }

  for (const element of document.body.querySelectorAll('[alt], [title], [aria-label], [placeholder]')) {
    if (skipped(element)) continue
    for (const attribute of ['alt', 'title', 'aria-label', 'placeholder']) {
      const raw = element.getAttribute(attribute)
      if (!raw) continue
      const map = attributeRecords.get(element)
      const known = map?.get(attribute)
      if (known && raw === known.lastApplied) continue
      if (known && targetCopy.has(normalize(raw))) {
        records.delete(known)
        map.delete(attribute)
        continue
      }
      const source = normalize(raw)
      if (known && !sourceStrings.has(source)) {
        records.delete(known)
        map.delete(attribute)
        continue
      }
      if (known) {
        known.source = source
        known.raw = raw
        changed = true
      } else if (addRecord(element, attribute, raw)) changed = true
    }
  }
  return changed
}

function applyRecord(record, translated) {
  const { element, attribute, raw } = record
  if (!element.isConnected) return
  if (!translated || translated === record.source) {
    const current = attribute ? element.getAttribute(attribute) : element.nodeValue
    if (current !== raw) {
      if (attribute) element.setAttribute(attribute, raw)
      else element.nodeValue = raw
    }
    record.lastApplied = raw
    return
  }
  const leading = raw.match(/^\s*/)?.[0] || ''
  const trailing = raw.match(/\s*$/)?.[0] || ''
  const rendered = `${leading}${translated}${trailing}`
  const current = attribute ? element.getAttribute(attribute) : element.nodeValue
  if (current !== rendered) {
    if (attribute) element.setAttribute(attribute, rendered)
    else element.nodeValue = rendered
  }
  record.lastApplied = rendered
}

async function requestTranslations(language, strings, currentGeneration) {
  const unique = [...new Set(strings)]
  const translated = new Map()
  const uncached = []
  for (const source of unique) {
    const cached = getCached(language, source)
    if (cached) translated.set(source, cached)
    else uncached.push(source)
  }

  const batches = []
  for (let index = 0; index < uncached.length; index += 24) batches.push(uncached.slice(index, index + 24))
  let cursor = 0
  const worker = async () => {
    while (cursor < batches.length) {
      const batch = batches[cursor++]
      try {
        const response = await fetch('/api/ui-translation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Language': language },
          body: JSON.stringify({ lang: language, strings: batch }),
          signal: AbortSignal.timeout(35_000),
        })
        if (!response.ok) continue
        const result = await response.json()
        for (const item of result.items || []) {
          if (item.translatedAuto && item.text && item.text !== item.source) {
            translated.set(item.source, item.text)
            saveCached(language, item.source, item.text)
          }
        }
        // Apply each completed batch immediately so a large screen does not
        // remain in Spanish while unrelated strings are still being translated.
        if (currentGeneration === generation) {
          for (const record of [...records]) {
            if (record.element.isConnected && translated.has(record.source)) {
              applyRecord(record, translated.get(record.source))
            }
          }
        }
      } catch { /* keep original copy when translation is temporarily unavailable */ }
      if (currentGeneration !== generation) return
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, batches.length) }, worker))
  return translated
}

export async function translatePageToLanguage(i18n, language) {
  activeLanguage = language
  const currentGeneration = ++generation
  scan(i18n)
  for (const record of [...records]) {
    if (!record.element.isConnected) records.delete(record)
  }
  if (language === 'es') {
    for (const record of records) applyRecord(record, null)
    return
  }
  const targetCopy = resourceStrings(i18n, language)
  const toTranslate = [...records].filter((record) => !targetCopy.has(record.source))
  // Reuse known translations before making network requests.
  for (const record of toTranslate) {
    const cached = getCached(language, record.source)
    if (cached) applyRecord(record, cached)
  }
  const translated = await requestTranslations(language, toTranslate.map((record) => record.source), currentGeneration)
  if (currentGeneration !== generation) return
  toTranslate.forEach((record) => applyRecord(record, translated.get(record.source)))
}

export function observePageTranslations(i18n) {
  if (!document.body || observer) return
  activeLanguage = i18n.resolvedLanguage || i18n.language || 'es'
  observer = new MutationObserver(() => {
    if (pendingScan) return
    pendingScan = true
    queueMicrotask(() => {
      pendingScan = false
      const changed = scan(i18n)
      if (changed && activeLanguage !== 'es') void translatePageToLanguage(i18n, activeLanguage)
    })
  })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['alt', 'title', 'aria-label', 'placeholder'] })
  scan(i18n)
  if (activeLanguage !== 'es') void translatePageToLanguage(i18n, activeLanguage)
}
