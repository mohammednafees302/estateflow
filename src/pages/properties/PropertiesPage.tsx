import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Grid, List, Building2, MapPin, BedDouble, Bath, Ruler } from 'lucide-react'
import { DEMO_PROPERTIES } from '@/lib/demo/data'
import {
  formatINR, formatDate, getPropertyStatusClass,
  PROPERTY_STATUS_LABELS, LISTING_TYPE_LABELS, PROPERTY_CATEGORY_LABELS
} from '@/lib/utils'
import type { Property, PropertyStatus, ListingType, PropertyCategory } from '@/types/database.types'

const STATUS_OPTIONS: PropertyStatus[] = ['available', 'under_offer', 'sold', 'rented', 'archived']
const TYPE_OPTIONS: ListingType[] = ['sale', 'rent', 'lease']
const CATEGORY_OPTIONS: PropertyCategory[] = ['apartment', 'villa', 'plot', 'commercial', 'independent_house', 'farmhouse', 'studio']

export function PropertiesPage() {
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [typeFilter, setTypeFilter] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [cityFilter, setCityFilter] = useState('')

  const cities = useMemo(() => {
    const all = DEMO_PROPERTIES.map(p => p.city)
    return [...new Set(all)].sort()
  }, [])

  const filtered = useMemo(() => {
    return DEMO_PROPERTIES.filter(p => {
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
  }, [search, statusFilter, typeFilter, categoryFilter, cityFilter])

  const selectStyle = {
    padding: '0.5rem 0.75rem',
    fontSize: '0.8125rem',
    border: '1px solid var(--color-border)',
    borderRadius: '8px',
    background: 'var(--color-surface)',
    color: 'var(--color-ink)',
    outline: 'none',
    cursor: 'pointer',
  } as React.CSSProperties

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Properties</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>{filtered.length} of {DEMO_PROPERTIES.length} properties</p>
        </div>
        <Link
          to="/properties/new"
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
          style={{ background: 'var(--color-emerald)' }}
        >
          <Plus size={16} />
          Add Property
        </Link>
      </div>

      {/* Filters */}
      <div className="card mb-5">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1" style={{ minWidth: 200 }}>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input
              type="text" placeholder="Search by title, ref ID, city…" value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ ...selectStyle, paddingLeft: '2.25rem', width: '100%' }}
            />
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={selectStyle}>
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{PROPERTY_STATUS_LABELS[s]}</option>)}
          </select>
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={selectStyle}>
            <option value="">All Types</option>
            {TYPE_OPTIONS.map(t => <option key={t} value={t}>{LISTING_TYPE_LABELS[t]}</option>)}
          </select>
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} style={selectStyle}>
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{PROPERTY_CATEGORY_LABELS[c]}</option>)}
          </select>
          <select value={cityFilter} onChange={e => setCityFilter(e.target.value)} style={selectStyle}>
            <option value="">All Cities</option>
            {cities.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="flex gap-1">
            <button onClick={() => setView('grid')} className="p-2 rounded-lg transition-colors"
              style={{ background: view === 'grid' ? 'var(--color-emerald-light)' : 'transparent', color: view === 'grid' ? 'var(--color-emerald)' : 'var(--color-ink-muted)' }}>
              <Grid size={16} />
            </button>
            <button onClick={() => setView('list')} className="p-2 rounded-lg transition-colors"
              style={{ background: view === 'list' ? 'var(--color-emerald-light)' : 'transparent', color: view === 'list' ? 'var(--color-emerald)' : 'var(--color-ink-muted)' }}>
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-state-icon"><Building2 size={24} /></div>
          <div className="font-semibold" style={{ color: 'var(--color-ink)' }}>No properties found</div>
          <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Try adjusting your filters or add a new property.</div>
          <Link to="/properties/new" className="px-4 py-2 rounded-lg text-sm font-medium text-white" style={{ background: 'var(--color-emerald)' }}>
            Add First Property
          </Link>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(p => <PropertyCard key={p.id} property={p} />)}
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--color-border)', background: 'var(--color-ivory)' }}>
                {['Ref', 'Property', 'City', 'Type', 'Price', 'Status', 'Agent', 'Date'].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-semibold" style={{ color: 'var(--color-ink-secondary)', fontSize: '0.75rem', letterSpacing: '0.03em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id} className="hover:bg-gray-50 transition-colors" style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--color-ink-muted)' }}>{p.ref_id}</td>
                  <td className="px-4 py-3">
                    <Link to={`/properties/${p.id}`} className="font-medium hover:underline" style={{ color: 'var(--color-emerald)' }}>
                      {p.title.length > 40 ? p.title.slice(0, 40) + '…' : p.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>{p.city}</td>
                  <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>{LISTING_TYPE_LABELS[p.listing_type]}</td>
                  <td className="px-4 py-3 font-semibold" style={{ color: 'var(--color-ink)' }}>{formatINR(p.price)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getPropertyStatusClass(p.status)}`}>
                      {PROPERTY_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>{p.assigned_agent?.full_name ?? '—'}</td>
                  <td className="px-4 py-3" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function PropertyCard({ property: p }: { property: Property }) {
  const img = p.images?.[0]?.url ?? 'https://images.unsplash.com/photo-1560184897-ae75f418493e?w=600'
  return (
    <div className="card card-hover overflow-hidden p-0">
      <div className="relative overflow-hidden" style={{ height: 192 }}>
        <img src={img} alt={p.title} className="w-full h-full object-cover" />
        <div className="absolute top-3 left-3">
          <span className={`text-xs px-2 py-1 rounded-full font-semibold ${getPropertyStatusClass(p.status)}`}>
            {PROPERTY_STATUS_LABELS[p.status]}
          </span>
        </div>
        <div className="absolute top-3 right-3">
          <span
            className="text-xs px-2 py-1 rounded-full font-semibold text-white"
            style={{ background: 'rgba(23,32,29,0.75)', backdropFilter: 'blur(4px)' }}
          >
            {LISTING_TYPE_LABELS[p.listing_type]}
          </span>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <div className="font-mono text-xs mb-1" style={{ color: 'var(--color-ink-muted)' }}>{p.ref_id}</div>
            <Link to={`/properties/${p.id}`}>
              <h3 className="font-semibold text-sm leading-snug hover:text-emerald-700 transition-colors" style={{ color: 'var(--color-ink)' }}>
                {p.title}
              </h3>
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-1.5 mb-3" style={{ color: 'var(--color-ink-muted)' }}>
          <MapPin size={12} />
          <span className="text-xs">{p.city}, {p.state}</span>
        </div>
        <div className="flex items-center gap-4 mb-3">
          {p.bedrooms != null && (
            <div className="flex items-center gap-1" style={{ color: 'var(--color-ink-secondary)' }}>
              <BedDouble size={13} />
              <span className="text-xs">{p.bedrooms} Beds</span>
            </div>
          )}
          {p.bathrooms != null && (
            <div className="flex items-center gap-1" style={{ color: 'var(--color-ink-secondary)' }}>
              <Bath size={13} />
              <span className="text-xs">{p.bathrooms} Baths</span>
            </div>
          )}
          {p.built_up_area && (
            <div className="flex items-center gap-1" style={{ color: 'var(--color-ink-secondary)' }}>
              <Ruler size={13} />
              <span className="text-xs">{p.built_up_area} sq.ft</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between pt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
          <div className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>{formatINR(p.price)}</div>
          <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            {p.assigned_agent?.full_name ?? 'Unassigned'}
          </div>
        </div>
      </div>
    </div>
  )
}
