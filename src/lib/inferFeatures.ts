/**
 * Infer vehicle feature badges from listing data.
 * Priority: explicit `features` array → title/trim keywords → year-based defaults.
 */

export interface FeatureSeal {
  label: string
  category: 'safety' | 'assist' | 'comfort' | 'tech' | 'misc'
}

// ─── Keyword → feature maps ────────────────────────────────────────────────────

const TITLE_RULES: Array<{ pattern: RegExp; feature: string; category: FeatureSeal['category'] }> = [
  // Safety
  { pattern: /\besp\b/i,                      feature: 'ESP',           category: 'safety' },
  { pattern: /\babs\b/i,                      feature: 'ABS',           category: 'safety' },
  { pattern: /airbag/i,                       feature: 'Airbags',       category: 'safety' },
  { pattern: /isofix/i,                       feature: 'ISOFIX',        category: 'safety' },
  { pattern: /\bncap\b/i,                     feature: 'NCAP 5★',       category: 'safety' },

  // Driver assistance
  { pattern: /\badas\b/i,                     feature: 'ADAS',          category: 'assist' },
  { pattern: /cámara|camara|camera|cam\b/i,   feature: 'Cámara',        category: 'assist' },
  { pattern: /sensores?.*park|park.*sensor/i, feature: 'Sensores',      category: 'assist' },
  { pattern: /cruise\s*control|control\s*cru/i, feature: 'Cruise',      category: 'assist' },
  { pattern: /frenado.*auto|auto.*frenado|pre-?col/i, feature: 'Frenado auto', category: 'assist' },
  { pattern: /alerta.*carril|lane/i,          feature: 'Alerta carril', category: 'assist' },

  // Comfort
  { pattern: /climatiz/i,                     feature: 'Climatizador',  category: 'comfort' },
  { pattern: /\ba[\/.]*c\b|aire\s*acon/i,     feature: 'A/C',           category: 'comfort' },
  { pattern: /techo.*sol|sun.*roof|techo.*pan/i, feature: 'Techo solar', category: 'comfort' },
  { pattern: /asien.*cal|calef.*asien/i,      feature: 'Asientos cal.', category: 'comfort' },
  { pattern: /cuero|leather/i,                feature: 'Cuero',         category: 'comfort' },
  { pattern: /el[eé]ctric.*asien|asien.*el[eé]c/i, feature: 'Asiento eléc.', category: 'comfort' },

  // Tech / connectivity
  { pattern: /android\s*auto/i,               feature: 'Android Auto',  category: 'tech' },
  { pattern: /apple\s*car\s*play|carplay/i,   feature: 'CarPlay',       category: 'tech' },
  { pattern: /bluetooth/i,                    feature: 'Bluetooth',     category: 'tech' },
  { pattern: /\busb\b/i,                      feature: 'USB',           category: 'tech' },
  { pattern: /pantalla.*touch|touch.*pantalla|multimedia/i, feature: 'Pantalla touch', category: 'tech' },
  { pattern: /gps|navegad/i,                  feature: 'GPS',           category: 'tech' },
  { pattern: /keyless|sin\s*llave/i,          feature: 'Keyless',       category: 'tech' },
]

// Trim levels that imply a well-equipped car
const HIGH_TRIM = /\b(full|highline|hightech|summit|trailhawk|limited|premium|luxury|ultimate|platinum|elite|sport\+|rs|gts|sti|type[-\s]*r|exl|touring|technology|advance|executive|version\s*alta|techo)\b/i
const MID_TRIM  = /\b(ltz|ltz\+|titanium|titanium\+|trend|connect|allstar|design|sport(?!s|ster)|glamour|emotion|confort|comfort|impresion|versión\s*media)\b/i

// Year-based baseline features (newer cars have more)
function baselineByYear(year: number | null | undefined): FeatureSeal[] {
  if (!year) return []
  const out: FeatureSeal[] = []
  if (year >= 2010) out.push({ label: 'ABS', category: 'safety' }, { label: 'Airbags', category: 'safety' })
  if (year >= 2015) out.push({ label: 'ESP', category: 'safety' }, { label: 'A/C', category: 'comfort' })
  if (year >= 2018) out.push({ label: 'Bluetooth', category: 'tech' })
  if (year >= 2020) out.push({ label: 'Cámara', category: 'assist' })
  return out
}

// ─── Main function ─────────────────────────────────────────────────────────────

export function inferFeatures(listing: {
  features?: string[]
  titulo?: string
  title?: string
  brand?: string | null
  model?: string | null
  year?: number | null
  año?: number | null
  catalog_esp?: boolean
  transmission?: string | null
  transmision?: string | null
}): FeatureSeal[] {
  const seen = new Set<string>()
  const result: FeatureSeal[] = []

  function add(seal: FeatureSeal) {
    if (!seen.has(seal.label)) {
      seen.add(seal.label)
      result.push(seal)
    }
  }

  const year = listing.año ?? listing.year

  // 1. Explicit features array (from mock data or enriched listings)
  if (listing.features && listing.features.length > 0) {
    for (const f of listing.features) {
      // Map explicit string to category
      const matched = TITLE_RULES.find(r => r.feature.toLowerCase() === f.toLowerCase())
      add({ label: f, category: matched?.category || 'misc' })
    }
    return result // trust explicit data fully
  }

  // 2. Year baseline
  for (const s of baselineByYear(year)) add(s)

  // 3. catalog_esp flag
  if (listing.catalog_esp) add({ label: 'ESP', category: 'safety' })

  // 4. Scan title for keywords
  const text = [listing.titulo, listing.title, listing.brand, listing.model].filter(Boolean).join(' ')

  for (const { pattern, feature, category } of TITLE_RULES) {
    if (pattern.test(text)) add({ label: feature, category })
  }

  // 5. Trim-level inference
  if (HIGH_TRIM.test(text)) {
    add({ label: 'Climatizador', category: 'comfort' })
    add({ label: 'Pantalla touch', category: 'tech' })
    add({ label: 'Cámara', category: 'assist' })
    if ((year || 0) >= 2018) add({ label: 'Android Auto', category: 'tech' })
  } else if (MID_TRIM.test(text)) {
    add({ label: 'A/C', category: 'comfort' })
    add({ label: 'Bluetooth', category: 'tech' })
  }

  // Cap at 6 so the card doesn't overflow
  return result.slice(0, 6)
}

// ─── Category → style ──────────────────────────────────────────────────────────

export const FEATURE_STYLES: Record<FeatureSeal['category'], { bg: string; color: string }> = {
  safety:  { bg: '#FEF2F2', color: '#B91C1C' },
  assist:  { bg: '#F0FDF4', color: '#15803D' },
  comfort: { bg: '#EFF6FF', color: '#1D4ED8' },
  tech:    { bg: '#F5F3FF', color: '#6D28D9' },
  misc:    { bg: '#F9FAFB', color: '#374151' },
}
