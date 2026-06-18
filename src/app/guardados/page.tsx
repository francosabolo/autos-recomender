'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAppStore, MOCK_LISTINGS } from '@/store/useAppStore'
import { Card } from '@/components/cards/Card'
import { CompareStrip } from '@/components/workspace/CompareStrip'
import type { BoardListing } from '@/types'

export default function GuardadosPage() {
  const { mockMode, showToast } = useAppStore()
  const [listings, setListings] = useState<BoardListing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadGuardados() }, [])

  async function loadGuardados() {
    setLoading(true)
    if (mockMode) {
      await new Promise(r => setTimeout(r, 300))
      setListings(MOCK_LISTINGS.filter(l => l.shortlisted))
      setLoading(false)
      return
    }
    try {
      const res = await fetch('/api/boards')
      const data = await res.json()
      if (data.ok && Array.isArray(data.boards)) {
        const saved: BoardListing[] = []
        for (const board of data.boards) {
          const r = await fetch(`/api/boards/${board.id}`)
          const d = await r.json()
          if (d.ok && d.board?.listings) {
            const shortlisted = d.board.listings
              .filter((l: BoardListing) => l.shortlisted)
              .map((l: BoardListing) => ({ ...l, board_name: board.name, board_id: board.id }))
            saved.push(...shortlisted)
          }
        }
        setListings(saved)
      }
    } catch {
      setListings(MOCK_LISTINGS.filter(l => l.shortlisted))
    } finally {
      setLoading(false)
    }
  }

  async function handleRemove(id: string) {
    const l = listings.find(x => x.id === id)
    if (!l) return
    const boardId = (l as any).board_id
    if (boardId && !mockMode) {
      await fetch(`/api/boards/${boardId}/listings/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shortlisted: false }),
      })
    }
    setListings(prev => prev.filter(x => x.id !== id))
    showToast('Eliminado de guardados')
  }

  if (loading) {
    return (
      <div style={{ padding: 64, textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto 16px', width: 32, height: 32 }} />
        <p style={{ fontSize: 14, color: 'var(--mute)', fontWeight: 600 }}>Cargando guardados…</p>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="page-header" style={{ borderBottom: '1px solid var(--hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 'var(--t-h)', fontWeight: 800 }}>
              Guardados
              {listings.length > 0 && (
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--mute)', marginLeft: 10 }}>
                  {listings.length} auto{listings.length !== 1 ? 's' : ''}
                </span>
              )}
            </h1>
            <p style={{ fontSize: 13, color: 'var(--mute)', marginTop: 4 }}>
              Tus candidatos favoritos de todas las búsquedas
            </p>
          </div>
          <Link href="/" className="btn btn-primary">
            + Nueva búsqueda
          </Link>
        </div>
      </div>

      {listings.length === 0 ? (
        <div className="guardados-empty">
          <div style={{ fontSize: 48, marginBottom: 16 }}>★</div>
          <h2>Todavía no guardaste ningún auto</h2>
          <p>Hacé una búsqueda y usá el botón &ldquo;Guardar&rdquo; en los avisos que te interesen.</p>
          <Link href="/" className="btn btn-primary">
            Buscar autos
          </Link>
        </div>
      ) : (
        <div style={{ padding: 'var(--s5)' }}>
          {/* Compare strip when 2+ */}
          {listings.length >= 2 && (
            <div style={{ marginBottom: 'var(--s5)' }}>
              <CompareStrip listings={listings} />
            </div>
          )}

          {/* Grid */}
          <div className="plp-grid">
            {listings.map(l => (
              <Card
                key={l.id}
                listing={l}
                showBoardBadge
                onDiscard={() => handleRemove(l.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
