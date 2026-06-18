'use client'
import { useState, useCallback, FormEvent, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAppStore } from '@/store/useAppStore'
import { AsesorameWizard, type WizardState, type WizardPreset } from '@/components/home/AsesorameWizard'
import { SuggestionCards, MOCK_SUGGESTIONS, type ModelSuggestion } from '@/components/home/SuggestionCards'

// ─── Page state ───────────────────────────────────────────────────────────────

type HomeMode =
  | 'idle'
  | 'wizard'
  | 'searching'
  | 'suggestions'
  | 'error'

// ─── Intent shortcuts shown on home ──────────────────────────────────────────

const INTENT_SHORTCUTS = [
  {
    id: 'cambio',
    label: 'Cambio de auto',
    sub: 'Calculá tu presupuesto',
    icon: '🔄',
    preset: { intent: 'cambio' } as WizardPreset,
  },
  {
    id: 'seguro',
    label: 'Auto seguro',
    sub: 'Airbags, ESP, NCAP',
    icon: '🛡️',
    preset: { intent: 'seguro', prioridades: ['Seguridad activa'] } as WizardPreset,
  },
  {
    id: 'potente',
    label: 'Auto potente',
    sub: 'Deportivo o con fuerza',
    icon: '⚡',
    preset: { intent: 'potente', prioridades: ['Potente / Deportivo'] } as WizardPreset,
  },
  {
    id: 'primero',
    label: 'Primer auto',
    sub: 'Económico y fácil',
    icon: '🚗',
    preset: { intent: 'primero', prioridades: ['Precio bajo', 'Fácil de mantener', 'Bajo consumo'] } as WizardPreset,
  },
]

const SEARCH_STEPS = [
  'Interpretando tu búsqueda…',
  'Consultando el mercado argentino…',
  'Buscando publicaciones reales…',
  'Analizando precios y modelos…',
  'Casi listo…',
]

// ─── Intent-aware mock suggestions ───────────────────────────────────────────

function getMockSuggestions(intent: string): ModelSuggestion[] {
  if (intent === 'seguro') return [
    { marca: 'Volvo', modelo: 'XC40', anios: '2019–2022', precio: '$28M–$40M', razon: 'El más seguro del mercado. 5 estrellas Euro NCAP, frenado autónomo de serie. Ningún otro auto usado compite en seguridad.', query: 'Volvo XC40 2019 2020 2021' },
    { marca: 'Toyota', modelo: 'RAV4', anios: '2018–2021', precio: '$22M–$30M', razon: 'Toyota Safety Sense de serie desde 2018. Alerta de carril, frenado automático, control de crucero adaptativo.', query: 'Toyota RAV4 2018 2019 2020' },
    { marca: 'Subaru', modelo: 'Impreza', anios: '2017–2020', precio: '$14M–$19M', razon: 'EyeSight de Subaru es uno de los mejores sistemas de asistencia. Tracción integral de serie. Muy seguro en ruta.', query: 'Subaru Impreza 2017 2018 2019' },
  ]
  if (intent === 'potente') return [
    { marca: 'Ford', modelo: 'Mustang', anios: '2015–2018', precio: '$28M–$38M', razon: 'V8 5.0L, 435 CV. El más potente por precio. Experiencia de conducción única, presencia garantizada.', query: 'Ford Mustang 2015 2016 2017' },
    { marca: 'Volkswagen', modelo: 'Golf GTI', anios: '2015–2019', precio: '$18M–$24M', razon: '230 CV, DSG de doble embrague. El hot hatch referencia en Argentina. Rápido, práctico y confiable.', query: 'Volkswagen Golf GTI 2015 2016 2017' },
    { marca: 'Honda', modelo: 'Civic Type R', anios: '2017–2020', precio: '$32M–$42M', razon: '320 CV tracción delantera. El sedán deportivo más extremo del mercado. Para quien quiere máxima adrenalina.', query: 'Honda Civic Type R 2017 2018' },
  ]
  if (intent === 'cambio' || intent === 'primero') return MOCK_SUGGESTIONS
  return MOCK_SUGGESTIONS
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function HomePage() {
  const router = useRouter()
  const { mockMode, loadBoards, showToast, boards } = useAppStore()

  const [mode, setMode] = useState<HomeMode>('idle')
  const [query, setQuery] = useState('')
  const [searchStep, setSearchStep] = useState(0)
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState<ModelSuggestion[]>([])
  const [pendingBoardId, setPendingBoardId] = useState<string | null>(null)
  const [pendingFullQuery, setPendingFullQuery] = useState('')
  const [wizardPreset, setWizardPreset] = useState<WizardPreset | undefined>()

  useEffect(() => { loadBoards() }, [])

  // ── Core search function (used by direct input + wizard model selection) ──
  const doSearch = useCallback(async (q: string) => {
    setMode('searching')
    setSearchStep(0)
    setError('')

    let step = 0
    const interval = setInterval(() => {
      step = Math.min(step + 1, SEARCH_STEPS.length - 1)
      setSearchStep(step)
    }, mockMode ? 500 : 6000)

    const controller = new AbortController()
    const timeout = !mockMode ? setTimeout(() => controller.abort(), 45000) : null

    try {
      const res = await fetch('/api/recommend-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
        signal: controller.signal,
      })
      clearInterval(interval)
      if (timeout) clearTimeout(timeout)

      const data = await res.json()
      if (!data.ok) throw new Error(data.error || 'Error al buscar')

      const boardId: string | undefined = data.board?.id
      loadBoards()
      if (boardId) {
        if (data.used_mock_listings) {
          showToast('Portales sin resultados — mostrando avisos de muestra', 'info')
        }
        router.push(`/resultados/${boardId}`)
      } else {
        throw new Error('No se creó el tablero')
      }
    } catch (e: any) {
      clearInterval(interval)
      if (timeout) clearTimeout(timeout)
      if (e.name === 'AbortError') {
        showToast('La búsqueda tardó demasiado — intentá de nuevo', 'info')
        setMode('idle')
      } else {
        setError(e.message || 'Error al buscar')
        setMode('error')
      }
    }
  }, [mockMode, router, loadBoards, showToast])

  // ── Direct search form submit ──
  const handleSearch = useCallback((e: FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    doSearch(q)
  }, [query, doSearch])

  // ── Wizard completed: show suggestions ──
  const handleWizardComplete = useCallback(async (q: string, state: WizardState) => {
    setPendingFullQuery(q)

    if (mockMode) {
      setSuggestions(getMockSuggestions(state.intent))
      setMode('suggestions')
      return
    }

    // Real mode: call API once, parse advisor_brief for model suggestions
    setMode('searching')
    setSearchStep(0)
    setError('')

    let step = 0
    const interval = setInterval(() => {
      step = Math.min(step + 1, SEARCH_STEPS.length - 1)
      setSearchStep(step)
    }, 6000)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 45000)

    try {
      const res = await fetch('/api/recommend-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
        signal: controller.signal,
      })
      clearInterval(interval)
      clearTimeout(timeout)

      const data = await res.json()
      if (!data.ok) throw new Error(data.error)

      const boardId: string | undefined = data.board?.id
      if (boardId) setPendingBoardId(boardId)
      loadBoards()

      // Build suggestions from advisor_brief.modelos_recomendados or listings
      const modelos: Array<{ marca: string; modelo: string; razon?: string }> =
        data.advisor_brief?.modelos_recomendados || []

      if (modelos.length > 0) {
        const mapped: ModelSuggestion[] = modelos.slice(0, 4).map(m => ({
          marca: m.marca,
          modelo: m.modelo,
          anios: '2016–2022',
          precio: state.presupuesto ? `hasta ${state.presupuesto}` : 'Según mercado',
          razon: (m as any).razon || 'Recomendado por el asesor para tu perfil',
          query: `${m.marca} ${m.modelo} ${state.presupuesto ? 'hasta ' + state.presupuesto : ''}`.trim(),
        }))
        setSuggestions(mapped)
        setMode('suggestions')
      } else if (boardId) {
        // No granular suggestions: go directly to results
        router.push(`/resultados/${boardId}`)
      } else {
        setSuggestions(MOCK_SUGGESTIONS)
        setMode('suggestions')
      }
    } catch (e: any) {
      clearInterval(interval)
      clearTimeout(timeout)
      if (e.name === 'AbortError') {
        showToast('Tardó demasiado — mostrando sugerencias de muestra', 'info')
        setSuggestions(MOCK_SUGGESTIONS)
        setMode('suggestions')
      } else {
        setError(e.message || 'Error al analizar')
        setMode('error')
      }
    }
  }, [mockMode, router, loadBoards, showToast])

  // ── User picks a specific model from suggestions ──
  const handleSelectModel = useCallback((s: ModelSuggestion) => {
    doSearch(s.query)
  }, [doSearch])

  // ── "Ver todo" from suggestions (use existing board or new search) ──
  const handleVerTodo = useCallback(() => {
    if (pendingBoardId) {
      router.push(`/resultados/${pendingBoardId}`)
    } else {
      doSearch(pendingFullQuery)
    }
  }, [pendingBoardId, pendingFullQuery, doSearch, router])

  return (
    <div className="home-page">

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <div className="home-hero">
        <div className="home-hero-inner">

          {/* Idle state */}
          {mode === 'idle' && (
            <>
              <div className="home-eyebrow">Buscador inteligente de autos usados · Argentina</div>
              <h1 className="home-headline">Encontrá el auto ideal.<br />Al precio justo.</h1>
              <p className="home-sub">
                Describí lo que buscás o dejá que el asesor te guíe con preguntas.
              </p>

              <form className="home-search-form" onSubmit={handleSearch}>
                <input
                  className="home-search-input"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Ej: Toyota Corolla 2018 automático hasta $18M…"
                  autoFocus
                />
                <button className="home-search-btn" type="submit" disabled={!query.trim()}>
                  Buscar
                </button>
              </form>

              <div className="home-or-row">
                <span className="home-or-line" />
                <span className="home-or-text">o</span>
                <span className="home-or-line" />
              </div>

              <button
                className="btn home-asesorame-btn"
                onClick={() => { setWizardPreset(undefined); setMode('wizard') }}
              >
                <SparkIcon />
                Asesorame — no sé qué auto quiero
              </button>

              {/* Intent shortcuts */}
              <div className="home-intents">
                {INTENT_SHORTCUTS.map(s => (
                  <button
                    key={s.id}
                    className="home-intent-card"
                    onClick={() => { setWizardPreset(s.preset); setMode('wizard') }}
                  >
                    <span className="home-intent-icon">{s.icon}</span>
                    <span className="home-intent-label">{s.label}</span>
                    <span className="home-intent-sub">{s.sub}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Wizard */}
          {mode === 'wizard' && (
            <AsesorameWizard
              onComplete={handleWizardComplete}
              onCancel={() => setMode('idle')}
              preset={wizardPreset}
            />
          )}

          {/* Searching */}
          {mode === 'searching' && (
            <div className="home-searching">
              <div
                className="spinner"
                style={{ width: 24, height: 24, borderColor: 'rgba(255,255,255,0.15)', borderTopColor: 'var(--primary)', flexShrink: 0 }}
              />
              <div>
                <div className="home-searching-step">{SEARCH_STEPS[searchStep]}</div>
                <div className="home-searching-hint">Esto puede demorar hasta 30 segundos</div>
              </div>
            </div>
          )}

          {/* Suggestions */}
          {mode === 'suggestions' && (
            <SuggestionCards
              suggestions={suggestions}
              boardId={pendingBoardId || undefined}
              onSelectModel={handleSelectModel}
              onVerTodo={handleVerTodo}
              onReset={() => { setMode('idle'); setSuggestions([]); setPendingBoardId(null) }}
            />
          )}

          {/* Error */}
          {mode === 'error' && (
            <div className="home-error">
              <p>{error}</p>
              <button className="btn btn-ghost" onClick={() => setMode('idle')}>
                Reintentar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── RECENT BOARDS ────────────────────────────────────────────────────── */}
      {mode === 'idle' && boards.length > 0 && (
        <div className="home-recents">
          <div className="home-recents-label">Búsquedas recientes</div>
          <div className="home-recents-list">
            {boards.slice(0, 6).map((b: any) => (
              <button
                key={b.id}
                className="home-recent-item"
                onClick={() => router.push(`/resultados/${b.id}`)}
              >
                <span className="home-recent-name">{b.name}</span>
                <span className="home-recent-count">
                  {b.listings?.length || b.listing_count || 0} avisos →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function SparkIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 16 16" fill="currentColor" style={{ flexShrink: 0 }}>
      <path d="M8 1l1.5 4.5L14 7l-4.5 1.5L8 13l-1.5-4.5L2 7l4.5-1.5L8 1z" />
    </svg>
  )
}
