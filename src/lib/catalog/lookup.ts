/**
 * Model feature catalog lookup.
 *
 * Architecture: static JSON → O(1) lookup per listing, zero runtime cost.
 * Source of truth is models.json — enrich it, never call an LLM per listing.
 *
 * Usage:
 *   const features = lookupFeatures({ brand: 'Toyota', model: 'Corolla', year: 2017, title: '...' })
 *   // → ['ABS', 'Airbags x6', 'ESP', 'A/C', 'Bluetooth', 'Crucero']
 */

import catalog from './models.json'

export interface FeatureSeal {
  label: string
  category: 'safety' | 'assist' | 'comfort' | 'tech' | 'misc'
}

// ─── Category mapping ─────────────────────────────────────────────────────────

const FEATURE_CATEGORIES: Record<string, FeatureSeal['category']> = {
  'ABS':                'safety',
  'ESP':                'safety',
  'Airbags x2':         'safety',
  'Airbags x4':         'safety',
  'Airbags x6':         'safety',
  'Airbags x8':         'safety',
  'ISOFIX':             'safety',
  'NCAP 5★':            'safety',
  'ADAS':               'assist',
  'Cámara':             'assist',
  'Cámara 360°':        'assist',
  'Sensores':           'assist',
  'Crucero':            'assist',
  'Crucero adaptativo': 'assist',
  'Frenado auto':       'assist',
  'Alerta carril':      'assist',
  'A/C':                'comfort',
  'Climatizador':       'comfort',
  'Techo solar':        'comfort',
  'Cuero':              'comfort',
  'Asientos cal.':      'comfort',
  'Asiento eléc.':      'comfort',
  'Android Auto':       'tech',
  'CarPlay':            'tech',
  'Bluetooth':          'tech',
  'USB':                'tech',
  'Pantalla touch':     'tech',
  'GPS':                'tech',
  'Keyless':            'tech',
  '4Motion':            'misc',
  '4x4':                'misc',
}

export const FEATURE_STYLES: Record<FeatureSeal['category'], { bg: string; color: string }> = {
  safety:  { bg: '#FEF2F2', color: '#B91C1C' },
  assist:  { bg: '#F0FDF4', color: '#15803D' },
  comfort: { bg: '#EFF6FF', color: '#1D4ED8' },
  tech:    { bg: '#F5F3FF', color: '#6D28D9' },
  misc:    { bg: '#F9FAFB', color: '#374151' },
}

function categorize(label: string): FeatureSeal['category'] {
  return FEATURE_CATEGORIES[label] || 'misc'
}

// ─── String normalization ─────────────────────────────────────────────────────

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

// ─── Trim detection from title ────────────────────────────────────────────────

function detectTrim(title: string, trimKeys: string[]): string | null {
  const lower = title.toLowerCase()
  // Sort by length descending so "se plus" matches before "se"
  const sorted = [...trimKeys].sort((a, b) => b.length - a.length)
  for (const trim of sorted) {
    if (lower.includes(trim.toLowerCase())) return trim
  }
  return null
}

// ─── Main lookup ──────────────────────────────────────────────────────────────

export function lookupFeatures(listing: {
  brand?: string | null
  model?: string | null
  year?: number | null
  año?: number | null
  title?: string | null
  titulo?: string | null
  features?: string[]   // explicit override (mock data or enriched listing)
}): FeatureSeal[] {
  // 1. Explicit features from listing (mock or pre-enriched) — trust them fully
  if (listing.features && listing.features.length > 0) {
    return listing.features.map(label => ({
      label,
      category: categorize(label),
    })).slice(0, 7)
  }

  const brandKey = slug(listing.brand || '')
  const modelKey = slug(listing.model || '')
  const year = listing.año ?? listing.year ?? 0
  const title = listing.titulo || listing.title || ''

  // 2. Brand lookup
  const brandData = (catalog as any)[brandKey]
  if (!brandData) return fallbackByYear(year)

  // 3. Model lookup (try exact, then fuzzy)
  let modelData = brandData[modelKey]
  if (!modelData) {
    const modelKeys = Object.keys(brandData)
    const fuzzy = modelKeys.find(k => k.includes(modelKey) || modelKey.includes(k))
    if (fuzzy) modelData = brandData[fuzzy]
  }
  if (!modelData) return fallbackByYear(year)

  // 4. Generation lookup by year
  const generations: any[] = modelData.generations || []
  const gen = generations.find((g: any) => year >= g.years[0] && year <= g.years[1])
  if (!gen) {
    // Use most recent generation as fallback
    const last = generations[generations.length - 1]
    if (!last) return fallbackByYear(year)
    return toSeals(last.base || [])
  }

  // 5. Trim detection from title
  const trimKeys = Object.keys(gen.trims || {})
  const detectedTrim = detectTrim(title, trimKeys)
  const trimFeatures: string[] = detectedTrim ? gen.trims[detectedTrim] : gen.base || []

  return toSeals(trimFeatures).slice(0, 7)
}

function toSeals(features: string[]): FeatureSeal[] {
  return features.map(label => ({ label, category: categorize(label) }))
}

function fallbackByYear(year: number): FeatureSeal[] {
  if (year <= 0) return []
  const out: string[] = ['ABS']
  if (year >= 2010) out.push('Airbags x2')
  if (year >= 2014) out.push('ESP', 'A/C')
  if (year >= 2018) out.push('Bluetooth')
  if (year >= 2021) out.push('Android Auto')
  return toSeals(out)
}
