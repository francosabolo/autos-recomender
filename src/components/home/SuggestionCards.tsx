'use client'

export interface ModelSuggestion {
  marca: string
  modelo: string
  anios: string
  precio: string
  razon: string
  query: string
}

interface Props {
  suggestions: ModelSuggestion[]
  boardId?: string
  loading?: boolean
  onSelectModel: (s: ModelSuggestion) => void
  onVerTodo: () => void
  onReset: () => void
}

const BRAND_COLORS: Record<string, string> = {
  toyota: '#eb0a1e',
  volkswagen: '#001e50',
  honda: '#cc0000',
  chevrolet: '#d4af37',
  ford: '#003aa9',
  renault: '#efdf00',
  peugeot: '#003087',
  fiat: '#b22234',
  hyundai: '#002c5f',
  kia: '#c4172c',
}

function brandColor(marca: string): string {
  return BRAND_COLORS[marca.toLowerCase()] || '#334155'
}

export function SuggestionCards({ suggestions, boardId, loading, onSelectModel, onVerTodo, onReset }: Props) {
  if (loading) {
    return (
      <div className="suggestions-loading">
        <div className="spinner" style={{ width: 22, height: 22, borderColor: 'rgba(255,255,255,0.15)', borderTopColor: 'var(--primary)' }} />
        <span>El asesor está analizando el mercado…</span>
      </div>
    )
  }

  return (
    <div className="suggestions-wrap">
      <div className="suggestions-header">
        <div className="suggestions-title">El asesor recomienda</div>
        <div className="suggestions-sub">Seleccioná un modelo para ver las publicaciones disponibles, o abrí todos juntos.</div>
      </div>

      <div className="suggestions-grid">
        {suggestions.map((s, i) => (
          <div key={i} className="suggestion-card">
            <div className="suggestion-brand-bar" style={{ background: brandColor(s.marca) }} />
            <div className="suggestion-body">
              <div className="suggestion-name">
                {s.marca} <strong>{s.modelo}</strong>
              </div>
              <div className="suggestion-meta">
                <span className="suggestion-anios">{s.anios}</span>
                <span className="suggestion-sep">·</span>
                <span className="suggestion-precio">{s.precio}</span>
              </div>
              <p className="suggestion-razon">{s.razon}</p>
            </div>
            <button
              className="btn btn-primary suggestion-cta"
              onClick={() => onSelectModel(s)}
            >
              Ver ofertas →
            </button>
          </div>
        ))}
      </div>

      <div className="suggestions-actions">
        <button className="btn btn-yellow" onClick={onVerTodo}>
          Ver todo junto ({suggestions.length} modelos) →
        </button>
        <button className="btn btn-ghost suggestions-reset" onClick={onReset}>
          Empezar de nuevo
        </button>
      </div>
    </div>
  )
}

// ─── Default mock suggestions (used when MOCK_MODE or when brief lacks models) ─

export const MOCK_SUGGESTIONS: ModelSuggestion[] = [
  {
    marca: 'Honda',
    modelo: 'Fit',
    anios: '2017–2020',
    precio: '$6M–$9M',
    razon: 'El más fácil de estacionar. Bajo consumo real en ciudad, porta cosas increíblemente. Muy confiable en Argentina.',
    query: 'Honda Fit 2017 a 2020',
  },
  {
    marca: 'Volkswagen',
    modelo: 'Polo',
    anios: '2018–2021',
    precio: '$9M–$14M',
    razon: 'Mejor equipado de los tres. Buena reventa, comportamiento seguro en ruta. Ideal como primer auto moderno.',
    query: 'Volkswagen Polo 2018 a 2021',
  },
  {
    marca: 'Toyota',
    modelo: 'Etios',
    anios: '2015–2019',
    precio: '$5M–$8M',
    razon: 'El más barato en mantenimiento. Repuestos en todos lados, mecánica simple. Para quien quiere pagar poco por kilómetro.',
    query: 'Toyota Etios 2015 a 2019',
  },
]
