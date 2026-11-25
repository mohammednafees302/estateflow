import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, Search, Grid, List, Building2, MapPin, BedDouble, Bath, Ruler,
  ArrowRight, Loader2, AlertCircle
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { propertiesService } from '@/services'
import {
  formatINR, formatDate, getPropertyStatusClass,
  PROPERTY_STATUS_LABELS, LISTING_TYPE_LABELS, PROPERTY_CATEGORY_LABELS
} from '@/lib/utils'
import type { Property, PropertyStatus, ListingType, PropertyCategory } from '@/types/database.types'

const STATUS_OPTIONS: PropertyStatus[] = ['available', 'under_offer', 'sold', 'rented', 'archived']
const TYPE_OPTIONS: ListingType[] = ['sale', 'rent', 'lease']
const CATEGORY_OPTIONS: PropertyCategory[] = ['apartment', 'villa', 'plot', 'commercial', 'independent_house', 'farmhouse', 'studio']

export function PropertiesPage() {
  const { user, isDemoSandbox } = useAuth()
  const canCreate = user?.role === 'admin' || user?.role === 'agent'

  const [properties, setProperties] = useState<Property[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [typeFilter, setTypeFilter] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [cityFilter, setCityFilter] = useState('')

  const loadProperties = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await propertiesService.fetchProperties()
      setProperties(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load property inventory.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProperties()
    function handleSync() {
      if (isDemoSandbox) loadProperties()
    }
    window.addEventListener('estateflow_demo_sync', handleSync)
    return () => window.removeEventListener('estateflow_demo_sync', handleSync)
  }, [isDemoSandbox, loadProperties])

  const cities = useMemo(() => {
    const all = properties.map(p => p.city).filter(Boolean)
    return [...new Set(all)].sort()
  }, [properties])

  const filtered = useMemo(() => {
    return properties.filter(p => {
      if (search && !(
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.ref_id.toLowerCase().includes(search.toLowerCase()) ||
        p.city.toLowerCase().includes(search.toLowerCase())
      )) return false
      if (statusFilter && p.status !== statusFilter) return false
      if (typeFilter && p.listing_type !== typeFilter) return false
      if (categoryFilter && p.category !== categoryFilter) return false
      if (cityFilter && p.city !== cityFilter) return false
      return true
    })
  }, [properties, search, statusFilter, typeFilter, categoryFilter, cityFilter])

  const hasFilters = Boolean(search || statusFilter || typeFilter || categoryFilter || cityFilter)

  return (
    <div className="fade-in space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Property Inventory</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              {filtered.length} of {properties.length} Listings
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Manage residential, commercial, and land assets across all agency territories.
          </p>
        </div>

        {canCreate && (
          <Link
            to="/properties/new"
            className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg"
          >
            <Plus size={16} /> Add New Property
          </Link>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="card p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input
              type="text"
              placeholder="Search by title, ref ID, city…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="luxury-input text-xs pl-9"
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(s => (
              <option key={s} value={s}>{PROPERTY_STATUS_LABELS[s]}</option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Listing Types</option>
            {TYPE_OPTIONS.map(t => (
              <option key={t} value={t}>{LISTING_TYPE_LABELS[t]}</option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map(c => (
              <option key={c} value={c}>{PROPERTY_CATEGORY_LABELS[c]}</option>
            ))}
          </select>

          <select
            value={cityFilter}
            onChange={e => setCityFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Cities</option>
            {cities.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* View Toggle */}
          <div className="flex items-center gap-1 border rounded-lg p-0.5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-elevated)' }}>
            <button
              onClick={() => setView('grid')}
              className={`p-1.5 rounded transition-colors ${
                view === 'grid' ? 'bg-[#168568] text-white' : 'opacity-70 hover:opacity-100'
              }`}
              style={{ color: view === 'grid' ? '#FFFFFF' : 'var(--color-ink)' }}
              title="Grid view"
              aria-label="Grid view"
            >
              <Grid size={15} />
            </button>
            <button
              onClick={() => setView('list')}
              className={`p-1.5 rounded transition-colors ${
                view === 'list' ? 'bg-[#168568] text-white' : 'opacity-70 hover:opacity-100'
              }`}
              style={{ color: view === 'list' ? '#FFFFFF' : 'var(--color-ink)' }}
              title="Table view"
              aria-label="Table view"
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
          <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading property inventory…
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-state-icon">
            <Building2 size={26} />
          </div>
          <div className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>
            {properties.length === 0 ? 'No properties added yet' : 'No matching properties'}
          </div>
          <p className="text-xs max-w-sm" style={{ color: 'var(--color-ink-muted)' }}>
            {properties.length === 0
              ? 'Publish your agency’s first residential or commercial property listing to start tracking leads and visits.'
              : 'Try adjusting your search query, status filters, or category parameters.'}
          </p>
          {hasFilters ? (
            <button
              onClick={() => {
                setSearch('')
                setStatusFilter('')
                setTypeFilter('')
                setCategoryFilter('')
                setCityFilter('')
              }}
              className="btn-secondary text-xs px-3 py-1.5"
            >
              Clear Filters
            </button>
          ) : canCreate ? (
            <Link to="/properties/new" className="btn-primary text-xs px-4 py-2 font-semibold inline-flex items-center gap-1.5">
              <Plus size={14} /> Add First Property
            </Link>
          ) : null}
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map(p => (
            <LuxuryPropertyCard key={p.id} property={p} />
          ))}
        </div>
      ) : (
        <div className="table-container">
          <table className="luxury-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Asset Title</th>
                <th>Location</th>
                <th>Type</th>
                <th>Price (INR)</th>
                <th>Status</th>
                <th>Assigned Agent</th>
                <th>Listed Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id}>
                  <td className="font-mono text-xs font-semibold" style={{ color: 'var(--color-ink-muted)' }}>{p.ref_id}</td>
                  <td>
                    <Link
                      to={`/properties/${p.id}`}
                      className="font-semibold hover:text-emerald-500 transition-colors block max-w-xs truncate"
                      style={{ color: 'var(--color-ink)' }}
                    >
                      {p.title}
                    </Link>
                  </td>
                  <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{p.city}, {p.state}</td>
                  <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{LISTING_TYPE_LABELS[p.listing_type]}</td>
                  <td className="font-bold text-xs" style={{ color: 'var(--color-champagne)' }}>{formatINR(p.price)}</td>
                  <td>
                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${getPropertyStatusClass(p.status)}`}>
                      {PROPERTY_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{p.assigned_agent?.full_name || '—'}</td>
                  <td className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function LuxuryPropertyCard({ property: p }: { property: Property }) {
  const primaryImg = p.images?.[0]?.url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800'

  return (
    <div className="card card-hover p-0 overflow-hidden flex flex-col justify-between group">
      <div>
        {/* Photo with Overlay Badges */}
        <div className="relative h-48 overflow-hidden" style={{ backgroundColor: 'var(--color-surface-elevated)' }}>
          <img
            src={primaryImg}
            alt={p.title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

          {/* Status badge top-left */}
          <div className="absolute top-3 left-3">
            <span className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full shadow-md backdrop-blur-md ${getPropertyStatusClass(p.status)}`}>
              {PROPERTY_STATUS_LABELS[p.status]}
            </span>
          </div>

          {/* Listing Type & Ref ID top-right */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded bg-black/60 text-white backdrop-blur-md border border-white/10">
              {p.ref_id}
            </span>
          </div>

          {/* Price Tag overlay bottom */}
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
            <div>
              <span className="text-lg font-bold text-white tracking-tight leading-none drop-shadow">
                {formatINR(p.price)}
              </span>
              {p.listing_type === 'rent' && (
                <span className="text-[10px] text-gray-300 ml-1">/ month</span>
              )}
            </div>
            {p.negotiable && (
              <span className="text-[10px] font-semibold text-[#C6A875] bg-black/70 px-2 py-0.5 rounded border border-[#C6A875]/30 backdrop-blur-md">
                Negotiable
              </span>
            )}
          </div>
        </div>

        {/* Details Body */}
        <div className="p-4 space-y-3">
          <div>
            <Link to={`/properties/${p.id}`}>
              <h3 className="font-bold text-sm hover:text-emerald-500 transition-colors line-clamp-1" style={{ color: 'var(--color-ink)' }}>
                {p.title}
              </h3>
            </Link>
            <div className="flex items-center gap-1 text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              <MapPin size={12} className="text-emerald-500 flex-shrink-0" />
              <span className="truncate">{p.address}, {p.city}</span>
            </div>
          </div>

          {/* Specifications Pills */}
          <div className="flex items-center gap-3 pt-2 pb-1 border-t text-xs" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-secondary)' }}>
            {p.bedrooms !== undefined && p.bedrooms !== null && (
              <div className="flex items-center gap-1">
                <BedDouble size={13} style={{ color: 'var(--color-ink-muted)' }} />
                <span>{p.bedrooms} Beds</span>
              </div>
            )}
            {p.bathrooms !== undefined && p.bathrooms !== null && (
              <div className="flex items-center gap-1">
                <Bath size={13} style={{ color: 'var(--color-ink-muted)' }} />
                <span>{p.bathrooms} Baths</span>
              </div>
            )}
            {p.built_up_area && (
              <div className="flex items-center gap-1">
                <Ruler size={13} style={{ color: 'var(--color-ink-muted)' }} />
                <span>{p.built_up_area} sq.ft</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Card Footer: Agent Assignment */}
      <div className="px-4 py-3 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-elevated)' }}>
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] text-white flex-shrink-0"
            style={{ backgroundColor: '#168568' }}
          >
            {p.assigned_agent?.full_name?.charAt(0) || 'A'}
          </div>
          <span className="text-[11px] truncate" style={{ color: 'var(--color-ink-secondary)' }}>
            {p.assigned_agent?.full_name || 'Unassigned'}
          </span>
        </div>

        <Link
          to={`/properties/${p.id}`}
          className="text-emerald-500 hover:text-emerald-400 font-semibold text-xs flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
        >
          Details <ArrowRight size={12} />
        </Link>
      </div>
    </div>
  )
}
