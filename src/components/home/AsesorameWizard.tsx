'use client'
import { useState, useEffect } from 'react'

export interface WizardState {
  intent: string       // 'general' | 'cambio' | 'seguro' | 'potente' | 'primero'
  para: string
  presupuesto: string  // final budget string for query
  // trade-in sub-fields (only when intent === 'cambio')
  autoActual: string
  valorAuto: string
  extraCash: string
  prioridades: string[]
}

export interface WizardPreset {
  intent: 'general' | 'cambio' | 'seguro' | 'potente' | 'primero'
  para?: string
  prioridades?: string[]
}

interface Props {
  onComplete: (query: string, state: WizardState) => void
  onCancel: () => void
  preset?: WizardPreset
}

const PARA_OPTIONS = [
  { label: 'Para mí', icon: '👤' },
  { label: 'Mi pareja', icon: '👫' },
  { label: 'Mis hijos', icon: '👨‍👧' },
  { label: 'Uso laboral', icon: '🏢' },
]

const PRIORIDAD_OPTIONS = [
  { label: 'Bajo consumo', icon: '⛽' },
  { label: 'Fácil de estacionar', icon: '🅿️' },
  { label: 'Mucho espacio', icon: '📦' },
  { label: 'Buena reventa', icon: '💰' },
  { label: 'Precio bajo', icon: '🏷️' },
  { label: 'Fácil de mantener', icon: '🔧' },
  { label: 'Seguridad activa', icon: '🛡️' },
  { label: 'Potente / Deportivo', icon: '⚡' },
  { label: 'Buen equipamiento', icon: '🎛️' },
  { label: 'Automático', icon: '🔄' },
]

// ─── Money helpers ─────────────────────────────────────────────────────────────

function parseMoneyInput(s: string): number {
  const clean = s.replace(/[$\s.]/g, '').replace(',', '.')
  const mMatch = clean.match(/^(\d+(?:\.\d+)?)[mM]$/)
  if (mMatch) return parseFloat(mMatch[1]) * 1_000_000
  const kMatch = clean.match(/^(\d+(?:\.\d+)?)[kK]$/)
  if (kMatch) return parseFloat(kMatch[1]) * 1_000
  const num = parseFloat(clean)
  if (isNaN(num)) return 0
  return num < 1_000 ? num * 1_000_000 : num
}

function formatM(n: number): string {
  if (n <= 0) return '—'
  const m = n / 1_000_000
  return `$${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`
}

// ─── Query builder ─────────────────────────────────────────────────────────────

function buildQuery(s: WizardState): string {
  const parts: string[] = []

  if (s.intent === 'cambio') {
    const valorN = parseMoneyInput(s.valorAuto)
    const extraN = parseMoneyInput(s.extraCash)
    const total = valorN + extraN
    if (s.autoActual.trim()) parts.push(`Tengo un ${s.autoActual.trim()}`)
    else parts.push('Tengo un auto')
    if (valorN > 0) parts.push(`que vale ${formatM(valorN)}`)
    if (extraN > 0) parts.push(`y pongo ${formatM(extraN)} más en efectivo`)
    if (total > 0) parts.push(`con un presupuesto total de ${formatM(total)}`)
    parts.push('Buscame opciones para cambiar en ese rango')
  } else {
    if (s.para && s.para !== 'Para mí') parts.push(`El auto es para ${s.para.toLowerCase()}`)
    else parts.push('Busco un auto para mí')
    if (s.presupuesto.trim()) parts.push(`presupuesto hasta ${s.presupuesto.trim()}`)
  }

  if (s.prioridades.length > 0) parts.push(`prioridades: ${s.prioridades.join(', ')}`)

  return parts.join(', ') + '. Sugerime los mejores modelos para este caso.'
}

// ─── Component ─────────────────────────────────────────────────────────────────

export function AsesorameWizard({ onComplete, onCancel, preset }: Props) {
  const [step, setStep] = useState(preset ? 1 : 0)
  const [state, setState] = useState<WizardState>({
    intent: preset?.intent || 'general',
    para: preset?.para || '',
    presupuesto: '',
    autoActual: '',
    valorAuto: '',
    extraCash: '',
    prioridades: preset?.prioridades || [],
  })

  // When preset changes (e.g. user picks a shortcut), re-init
  useEffect(() => {
    if (!preset) return
    setState(s => ({
      ...s,
      intent: preset.intent,
      para: preset.para || s.para,
      prioridades: preset.prioridades ? [...preset.prioridades] : s.prioridades,
    }))
    setStep(1)
  }, [preset])

  const isCambio = state.intent === 'cambio'
  const valorN = parseMoneyInput(state.valorAuto)
  const extraN = parseMoneyInput(state.extraCash)
  const totalN = valorN + extraN

  function selectPara(label: string) {
    setState(s => ({ ...s, para: label }))
    setStep(1)
  }

  function nextFromBudget() {
    if (isCambio) {
      if (totalN <= 0) return
    } else {
      if (!state.presupuesto.trim()) return
    }
    setStep(2)
  }

  function togglePrioridad(p: string) {
    setState(s => ({
      ...s,
      prioridades: s.prioridades.includes(p)
        ? s.prioridades.filter(x => x !== p)
        : [...s.prioridades, p],
    }))
  }

  function finish() {
    // Build presupuesto string from trade-in total if in cambio mode
    const finalState = isCambio
      ? { ...state, presupuesto: totalN > 0 ? formatM(totalN) : state.presupuesto }
      : state
    onComplete(buildQuery(finalState), finalState)
  }

  const totalSteps = preset ? 2 : 3
  const stepLabel = step - (preset ? 1 : 0) + 1

  return (
    <div className="wizard">
      {/* Progress */}
      <div className="wizard-progress">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div key={i} className={`wizard-dot${i < stepLabel ? ' active' : ''}`} />
        ))}
        <span className="wizard-progress-label">Paso {stepLabel} de {totalSteps}</span>
      </div>

      {/* ─── Step 0: Para quién (only shown in general flow) ─── */}
      {step === 0 && (
        <div className="wizard-step">
          <div className="wizard-q">¿Para quién es el auto?</div>
          <div className="wizard-pills">
            {PARA_OPTIONS.map(({ label, icon }) => (
              <button
                key={label}
                className={`wizard-pill${state.para === label ? ' active' : ''}`}
                onClick={() => selectPara(label)}
              >
                <span className="wizard-pill-icon">{icon}</span>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Step 1: Budget (simple) or Trade-in calculator ─── */}
      {step === 1 && (
        <div className="wizard-step">
          {isCambio ? (
            <>
              <div className="wizard-q">
                ¿Cuánto vale tu auto y cuánto ponés encima?
              </div>
              <div className="wizard-tradein">
                <input
                  className="wizard-budget-input"
                  value={state.autoActual}
                  onChange={e => setState(s => ({ ...s, autoActual: e.target.value }))}
                  placeholder="Mi auto actual (ej: Toyota Corolla 2017, opcional)"
                />
                <div className="wizard-tradein-calc">
                  <div className="wizard-tradein-row">
                    <label>Mi auto vale</label>
                    <div className="wizard-tradein-input-wrap">
                      <span>$</span>
                      <input
                        value={state.valorAuto}
                        onChange={e => setState(s => ({ ...s, valorAuto: e.target.value }))}
                        placeholder="10M"
                        inputMode="decimal"
                      />
                    </div>
                    {valorN > 0 && <span className="wizard-tradein-parsed">{formatM(valorN)}</span>}
                  </div>
                  <div className="wizard-tradein-op">+</div>
                  <div className="wizard-tradein-row">
                    <label>Pongo encima</label>
                    <div className="wizard-tradein-input-wrap">
                      <span>$</span>
                      <input
                        value={state.extraCash}
                        onChange={e => setState(s => ({ ...s, extraCash: e.target.value }))}
                        placeholder="5M"
                        inputMode="decimal"
                      />
                    </div>
                    {extraN > 0 && <span className="wizard-tradein-parsed">{formatM(extraN)}</span>}
                  </div>
                  <div className="wizard-tradein-op">=</div>
                  <div className="wizard-tradein-total">
                    <label>Presupuesto total</label>
                    <span className={`wizard-tradein-total-val${totalN > 0 ? ' active' : ''}`}>
                      {formatM(totalN)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="wizard-q">¿Cuánto presupuesto tenés?</div>
              <div className="wizard-budget-row">
                <input
                  className="wizard-budget-input"
                  value={state.presupuesto}
                  onChange={e => setState(s => ({ ...s, presupuesto: e.target.value }))}
                  placeholder="Ej: $15M · $20 millones · USD 15.000"
                  autoFocus
                  onKeyDown={e => e.key === 'Enter' && nextFromBudget()}
                />
              </div>
            </>
          )}
          <button
            className="btn btn-primary wizard-next-btn"
            onClick={nextFromBudget}
            disabled={isCambio ? totalN <= 0 : !state.presupuesto.trim()}
          >
            {isCambio && totalN > 0
              ? `Buscar con ${formatM(totalN)} →`
              : 'Siguiente →'}
          </button>
          {step > 0 && !preset && (
            <button className="wizard-back" onClick={() => setStep(0)}>← Volver</button>
          )}
        </div>
      )}

      {/* ─── Step 2: Prioridades ─── */}
      {step === 2 && (
        <div className="wizard-step">
          <div className="wizard-q">
            ¿Qué prioridades tenés?{' '}
            <span className="wizard-q-sub">Elegí las que quieras</span>
          </div>
          <div className="wizard-pills">
            {PRIORIDAD_OPTIONS.map(({ label, icon }) => (
              <button
                key={label}
                className={`wizard-pill${state.prioridades.includes(label) ? ' active' : ''}`}
                onClick={() => togglePrioridad(label)}
              >
                <span className="wizard-pill-icon">{icon}</span>
                {state.prioridades.includes(label) && <span className="wizard-pill-check">✓ </span>}
                {label}
              </button>
            ))}
          </div>
          <button className="btn btn-primary wizard-finish-btn" onClick={finish}>
            Ver sugerencias →
          </button>
          <button className="wizard-back" onClick={() => setStep(1)}>← Volver</button>
        </div>
      )}

      <button className="wizard-cancel" onClick={onCancel}>Cancelar</button>
    </div>
  )
}
