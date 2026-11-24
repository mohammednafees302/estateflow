import React, { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Edit2, Trash2, MapPin, BedDouble, Bath, Ruler,
  Tag, User, Calendar, CheckCircle, ChevronLeft, ChevronRight,
  Home, Building2
} from 'lucide-react'
import { DEMO_PROPERTIES, DEMO_LEADS, DEMO_ACTIVITY_LOGS } from '@/lib/demo/data'
import {
  formatINR, formatDate, formatRelativeTime, getPropertyStatusClass,
  PROPERTY_STATUS_LABELS, LISTING_TYPE_LABELS, PROPERTY_CATEGORY_LABELS,
  FURNISHING_STATUS_LABELS
} from '@/lib/utils'

const FURNISHING_STATUS_LABELS_LOCAL: Record<string, string> = {
  furnished: 'Furnished',
  semi_furnished: 'Semi-Furnished',
  unfurnished: 'Unfurnished',
}

export function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [imgIndex, setImgIndex] = useState(0)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const property = DEMO_PROPERTIES.find(p => p.id === id)
  const leads = DEMO_LEADS.filter(l => l.property_id === id)
  const logs = DEMO_ACTIVITY_LOGS.filter(a => a.entity_id === id)

  if (!property) {
    return (
      <div className="empty-state card">
        <Building2 size={40} style={{ color: 'var(--color-ink-subtle)' }} />
        <div className="font-semibold">Property not found</div>
        <Link to="/properties" className="text-sm" style={{ color: 'var(--color-emerald)' }}>← Back to Properties</Link>
      </div>
    )
  }

  const images = property.images ?? []
  const currentImg = images[imgIndex]?.url ?? 'https://images.unsplash.com/photo-1560184897-ae75f418493e?w=800'

  return (
    <div className="fade-in">
      <div className="flex items-center gap-2 mb-5">
        <Link to="/properties" className="flex items-center gap-1 text-sm hover:underline" style={{ color: 'var(--color-ink-muted)' }}>
          <ArrowLeft size={14} /> Properties
        </Link>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{property.ref_id}</span>
      </div>

      <div className="page-header">
        <div className="page-header-left">
          <div className="flex items-center gap-3">
            <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>{property.title}</h1>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getPropertyStatusClass(property.status)}`}>
              {PROPERTY_STATUS_LABELS[property.status]}
            </span>
          </div>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>{property.ref_id} · Added {formatDate(property.created_at)}</p>
        </div>
        <div className="flex gap-2">
          <Link to={`/properties/${id}/edit`}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border"
            style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}
          >
            <Edit2 size={14} /> Edit
          </Link>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium"
            style={{ background: 'var(--color-danger-bg)', color: 'var(--color-danger)' }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left — Images + Details */}
        <div className="lg:col-span-2 flex flex-col gap-5">
          {/* Image Gallery */}
          <div className="card p-0 overflow-hidden">
            <div className="relative" style={{ height: 360 }}>
              <img src={currentImg} alt={property.title} className="w-full h-full object-cover" />
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setImgIndex(i => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full"
                    style={{ background: 'rgba(23,32,29,0.6)', color: 'white' }}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={() => setImgIndex(i => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full"
                    style={{ background: 'rgba(23,32,29,0.6)', color: 'white' }}
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setImgIndex(i)}
                        className="w-2 h-2 rounded-full transition-colors"
                        style={{ background: i === imgIndex ? 'white' : 'rgba(255,255,255,0.4)' }}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 p-3" style={{ borderTop: '1px solid var(--color-border)' }}>
                {images.map((img, i) => (
                  <button key={i} onClick={() => setImgIndex(i)}
                    className="rounded overflow-hidden flex-shrink-0"
                    style={{ width: 64, height: 48, border: i === imgIndex ? '2px solid var(--color-emerald)' : '2px solid transparent' }}
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description */}
          {property.description && (
            <div className="card">
              <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--color-ink)' }}>Description</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-secondary)' }}>{property.description}</p>
            </div>
          )}

          {/* Amenities */}
          {property.amenities.length > 0 && (
            <div className="card">
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--color-ink)' }}>Amenities</h3>
              <div className="flex flex-wrap gap-2">
                {property.amenities.map(a => (
                  <span key={a} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
                    style={{ background: 'var(--color-emerald-light)', color: 'var(--color-emerald)' }}>
                    <CheckCircle size={11} /> {a}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Associated Leads */}
          {leads.length > 0 && (
            <div className="card">
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--color-ink)' }}>Associated Leads ({leads.length})</h3>
              <div className="flex flex-col gap-3">
                {leads.map(lead => (
                  <div key={lead.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'var(--color-ivory)' }}>
                    <div>
                      <div className="font-medium text-sm" style={{ color: 'var(--color-ink)' }}>{lead.full_name}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{lead.phone}</div>
                    </div>
                    <Link to={`/leads/${lead.id}`} className="text-xs font-medium hover:underline" style={{ color: 'var(--color-emerald)' }}>View Lead</Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right — Property Info */}
        <div className="flex flex-col gap-4">
          {/* Price */}
          <div className="card">
            <div className="text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>{formatINR(property.price)}</div>
            {property.listing_type === 'rent' && <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>per month</div>}
            {property.negotiable && (
              <div className="text-xs mt-1 font-medium" style={{ color: 'var(--color-champagne)' }}>Negotiable</div>
            )}
          </div>

          {/* Key Details */}
          <div className="card">
            <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Property Details</h3>
            <div className="flex flex-col gap-3">
              {[
                { label: 'Category', value: PROPERTY_CATEGORY_LABELS[property.category] },
                { label: 'Listing Type', value: LISTING_TYPE_LABELS[property.listing_type] },
                { label: 'Bedrooms', value: property.bedrooms != null ? `${property.bedrooms} BHK` : null },
                { label: 'Bathrooms', value: property.bathrooms != null ? `${property.bathrooms}` : null },
                { label: 'Built-up Area', value: property.built_up_area ? `${property.built_up_area.toLocaleString()} sq.ft` : null },
                { label: 'Land Area', value: property.land_area ? `${property.land_area.toLocaleString()} sq.ft` : null },
                { label: 'Furnishing', value: property.furnishing_status ? FURNISHING_STATUS_LABELS_LOCAL[property.furnishing_status] : null },
              ].filter(d => d.value).map(d => (
                <div key={d.label} className="flex justify-between items-center">
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{d.label}</span>
                  <span className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Location */}
          <div className="card">
            <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--color-ink)' }}>Location</h3>
            <div className="flex items-start gap-2">
              <MapPin size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--color-emerald)' }} />
              <div className="text-sm" style={{ color: 'var(--color-ink-secondary)' }}>
                {property.address}<br />
                {property.city}, {property.state}
                {property.postal_code && ` — ${property.postal_code}`}
              </div>
            </div>
          </div>

          {/* Assigned Agent */}
          <div className="card">
            <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--color-ink)' }}>Assigned Agent</h3>
            {property.assigned_agent ? (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-semibold" style={{ background: 'var(--color-emerald)' }}>
                  {property.assigned_agent.full_name.charAt(0)}
                </div>
                <div>
                  <div className="font-medium text-sm" style={{ color: 'var(--color-ink)' }}>{property.assigned_agent.full_name}</div>
                  {property.assigned_agent.phone && (
                    <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{property.assigned_agent.phone}</div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Not assigned</div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirm Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card max-w-sm w-full mx-4">
            <h3 className="font-semibold mb-2" style={{ color: 'var(--color-ink)' }}>Delete Property</h3>
            <p className="text-sm mb-5" style={{ color: 'var(--color-ink-muted)' }}>
              Are you sure you want to delete <strong>{property.title}</strong>? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-lg text-sm border"
                style={{ borderColor: 'var(--color-border)' }}
              >Cancel</button>
              <button
                onClick={() => { setShowDeleteConfirm(false); navigate('/properties') }}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                style={{ background: 'var(--color-danger)' }}
              >Delete Property</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
