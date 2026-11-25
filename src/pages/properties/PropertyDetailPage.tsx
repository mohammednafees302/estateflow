import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Edit2, Trash2, MapPin, CheckCircle2, ChevronLeft,
  ChevronRight, Building2, Loader2, AlertCircle
} from 'lucide-react'
import { propertiesService, leadsService, activityService } from '@/services'
import { useAuth } from '@/contexts/AuthContext'
import {
  formatINR, formatDate, getPropertyStatusClass,
  PROPERTY_STATUS_LABELS, LISTING_TYPE_LABELS, PROPERTY_CATEGORY_LABELS
} from '@/lib/utils'
import type { Property, Lead, ActivityLog } from '@/types/database.types'

export function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const canEdit = user?.role === 'admin' || user?.role === 'agent'

  const [property, setProperty] = useState<Property | undefined>(undefined)
  const [leads, setLeads] = useState<Lead[]>([])
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imgIndex, setImgIndex] = useState(0)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      if (!id) {
        setIsLoading(false)
        return
      }
      setIsLoading(true)
      try {
        const [prop, allLeads, propLogs] = await Promise.all([
          propertiesService.fetchPropertyById(id),
          leadsService.fetchLeads(),
          activityService.fetchActivityByEntity('property', id),
        ])
        if (!active) return
        setProperty(prop)
        setLeads(allLeads.filter(l => l.property_id === id))
        setLogs(propLogs)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load property details.')
      } finally {
        if (active) setIsLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [id])

  if (isLoading) {
    return (
      <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading property dossier…
      </div>
    )
  }

  if (!property) {
    return (
      <div className="empty-state card my-12">
        <Building2 size={36} className="mb-2" style={{ color: 'var(--color-ink-muted)' }} />
        <h2 className="text-lg font-bold" style={{ color: 'var(--color-ink)' }}>Property Not Found</h2>
        <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>The property record you requested does not exist or has been archived.</p>
        <Link to="/properties" className="btn-primary text-xs mt-3">
          ← Back to Properties Directory
        </Link>
      </div>
    )
  }

  const images = property.images && property.images.length > 0
    ? property.images
    : [{ id: 'default', property_id: property.id, url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200', is_primary: true, sort_order: 0, created_at: '' }]

  const currentImg = images[imgIndex]?.url || images[0].url

  async function handleConfirmDelete() {
    if (!property) return
    setIsDeleting(true)
    setError(null)
    try {
      await propertiesService.deleteProperty(property.id)
      setShowDeleteConfirm(false)
      navigate('/properties')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete property.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="fade-in space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Link to="/properties" className="hover:text-emerald-500 flex items-center gap-1 transition-colors">
          <ArrowLeft size={13} /> Properties Inventory
        </Link>
        <span>/</span>
        <span className="font-mono" style={{ color: 'var(--color-ink-secondary)' }}>{property.ref_id}</span>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>{property.title}</h1>
            <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${getPropertyStatusClass(property.status)}`}>
              {PROPERTY_STATUS_LABELS[property.status]}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <span className="font-mono font-semibold" style={{ color: 'var(--color-champagne)' }}>{property.ref_id}</span>
            <span>·</span>
            <span>Listed {formatDate(property.created_at)}</span>
            <span>·</span>
            <span>{PROPERTY_CATEGORY_LABELS[property.category]}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <Link
              to={`/properties/${id}/edit`}
              className="btn-secondary text-xs px-3.5 py-2 font-semibold"
            >
              <Edit2 size={14} /> Edit Listing
            </Link>
          )}
          {isAdmin && (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="btn-secondary text-xs px-3.5 py-2 font-semibold text-red-500 border-red-500/20 hover:bg-red-500/10"
              title="Delete property (Admin Only)"
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Gallery & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Images, Description, Amenities */}
        <div className="lg:col-span-2 space-y-6">
          {/* Gallery View */}
          <div className="card p-0 overflow-hidden">
            <div className="relative h-80 sm:h-96 w-full" style={{ backgroundColor: 'var(--color-surface-elevated)' }}>
              <img
                src={currentImg}
                alt={property.title}
                className="w-full h-full object-cover transition-all duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setImgIndex(i => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 backdrop-blur-md transition-colors"
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    onClick={() => setImgIndex(i => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 backdrop-blur-md transition-colors"
                    aria-label="Next image"
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}

              <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-black/70 text-white backdrop-blur-md border border-white/10">
                {imgIndex + 1} / {images.length}
              </div>
            </div>

            {images.length > 1 && (
              <div className="p-3 border-t flex gap-2 overflow-x-auto" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-elevated)' }}>
                {images.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    onClick={() => setImgIndex(idx)}
                    className={`relative w-20 h-14 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-all ${
                      idx === imgIndex ? 'border-[#168568] scale-105' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detailed Description */}
          <div className="card space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>About the Property</h3>
            <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--color-ink-secondary)' }}>
              {property.description || 'No detailed architectural overview provided for this listing.'}
            </p>
          </div>

          {/* Amenities & Highlights */}
          {property.amenities && property.amenities.length > 0 && (
            <div className="card space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Amenities & Features</h3>
              <div className="flex flex-wrap gap-2.5">
                {property.amenities.map(a => (
                  <div
                    key={a}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border"
                    style={{
                      backgroundColor: 'rgba(22, 133, 104, 0.12)',
                      borderColor: 'rgba(22, 133, 104, 0.3)',
                      color: '#10B981',
                    }}
                  >
                    <CheckCircle2 size={13} className="text-emerald-500" />
                    <span>{a}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Associated Client Opportunities */}
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>
                Associated Leads & Inquiries ({leads.length})
              </h3>
              <Link to="/leads/new" className="text-xs text-emerald-500 hover:underline">
                + Link New Lead
              </Link>
            </div>

            {leads.length === 0 ? (
              <p className="text-xs py-2" style={{ color: 'var(--color-ink-muted)' }}>No active prospective buyers currently assigned to this asset.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {leads.map(l => (
                  <div key={l.id} className="py-2.5 flex items-center justify-between gap-4" style={{ borderColor: 'var(--color-border)' }}>
                    <div>
                      <Link to={`/leads/${l.id}`} className="text-xs font-semibold hover:text-emerald-500" style={{ color: 'var(--color-ink)' }}>
                        {l.full_name}
                      </Link>
                      <span className="text-[11px] block" style={{ color: 'var(--color-ink-muted)' }}>{l.phone || l.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--color-champagne)' }}>
                        {l.budget_max ? formatINR(l.budget_max) : '—'}
                      </span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                        {l.stage}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Trail */}
          {logs.length > 0 && (
            <div className="card space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>
                Activity History
              </h3>
              <div className="divide-y text-xs" style={{ borderColor: 'var(--color-border)' }}>
                {logs.map(log => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--color-border)' }}>
                    <span style={{ color: 'var(--color-ink-secondary)' }}>{log.description}</span>
                    <span className="text-[11px] flex-shrink-0" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(log.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Price, Key Specs, Location, Agent */}
        <div className="space-y-6">
          <div className="card p-5 border">
            <span className="text-[11px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--color-ink-muted)' }}>
              {property.listing_type === 'rent' ? 'Monthly Rental' : 'Asking Price'}
            </span>
            <div className="text-3xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-ink)' }}>
              {formatINR(property.price)}
            </div>
            {property.negotiable && (
              <span className="inline-block text-[11px] font-semibold text-[#C6A875] bg-[#C6A875]/15 border border-[#C6A875]/30 px-2.5 py-0.5 rounded-full">
                Price Negotiable with Owner
              </span>
            )}
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Specifications</h3>
            <div className="divide-y text-xs" style={{ borderColor: 'var(--color-border)' }}>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Listing Type</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{LISTING_TYPE_LABELS[property.listing_type]}</span>
              </div>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Category</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{PROPERTY_CATEGORY_LABELS[property.category]}</span>
              </div>
              {property.bedrooms !== undefined && property.bedrooms !== null && (
                <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                  <span style={{ color: 'var(--color-ink-muted)' }}>Bedrooms</span>
                  <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{property.bedrooms} BHK</span>
                </div>
              )}
              {property.bathrooms !== undefined && property.bathrooms !== null && (
                <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                  <span style={{ color: 'var(--color-ink-muted)' }}>Bathrooms</span>
                  <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{property.bathrooms}</span>
                </div>
              )}
              {property.built_up_area && (
                <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                  <span style={{ color: 'var(--color-ink-muted)' }}>Built-Up Area</span>
                  <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{property.built_up_area} sq.ft</span>
                </div>
              )}
              {property.land_area && (
                <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                  <span style={{ color: 'var(--color-ink-muted)' }}>Plot / Land Area</span>
                  <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{property.land_area} sq.ft</span>
                </div>
              )}
              {property.furnishing_status && (
                <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                  <span style={{ color: 'var(--color-ink-muted)' }}>Furnishing</span>
                  <span className="font-semibold capitalize" style={{ color: 'var(--color-ink)' }}>
                    {property.furnishing_status.replace('_', ' ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Location</h3>
            <div className="flex items-start gap-2.5 text-xs" style={{ color: 'var(--color-ink-secondary)' }}>
              <MapPin size={16} className="text-emerald-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{property.address}</p>
                <p className="mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{property.city}, {property.state} {property.postal_code}</p>
              </div>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Listing Agent</h3>
            {property.assigned_agent ? (
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white flex-shrink-0 shadow"
                  style={{ backgroundColor: '#168568' }}
                >
                  {property.assigned_agent.full_name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold truncate" style={{ color: 'var(--color-ink)' }}>{property.assigned_agent.full_name}</h4>
                  <span className="text-[11px] block" style={{ color: 'var(--color-ink-muted)' }}>{property.assigned_agent.phone || 'Phone on file'}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>No designated agent assigned to this property.</p>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-6 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Confirm Asset Deletion</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-secondary)' }}>
              Are you sure you want to permanently delete listing <strong>{property.ref_id} ({property.title})</strong>? This action will remove all linked gallery images and history.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="btn-secondary text-xs px-3 py-1.5"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="btn-primary text-xs px-3 py-1.5 bg-red-600 hover:bg-red-700 inline-flex items-center gap-1"
              >
                {isDeleting && <Loader2 size={12} className="animate-spin" />}
                Delete Property
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
