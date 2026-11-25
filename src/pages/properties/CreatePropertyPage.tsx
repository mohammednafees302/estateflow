import React, { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, X, CheckCircle2, AlertCircle } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { propertiesService, teamService, activityService } from '@/services'
import { PROPERTY_CATEGORY_LABELS, LISTING_TYPE_LABELS } from '@/lib/utils'
import type {
  AgencyMember,
  PropertyCategory,
  ListingType,
  PropertyStatus,
  FurnishingStatus,
} from '@/types/database.types'

const DEFAULT_PROPERTY_IMAGE = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200'

export function CreatePropertyPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const { user } = useAuth()

  const [members, setMembers] = useState<AgencyMember[]>([])
  const [isInitializing, setIsInitializing] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [amenity, setAmenity] = useState('')
  const [amenities, setAmenities] = useState<string[]>([
    'Covered Parking', '24/7 Security', 'Power Backup'
  ])
  const [imageUrl, setImageUrl] = useState(DEFAULT_PROPERTY_IMAGE)

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'apartment' as PropertyCategory,
    listing_type: 'sale' as ListingType,
    price: '',
    negotiable: false,
    address: '',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    postal_code: '641011',
    bedrooms: '3',
    bathrooms: '2',
    built_up_area: '1450',
    land_area: '',
    furnishing_status: 'semi_furnished' as FurnishingStatus,
    status: 'available' as PropertyStatus,
    assigned_agent_id: user?.id || '',
  })

  useEffect(() => {
    let active = true
    async function init() {
      setIsInitializing(true)
      try {
        const [team, existing] = await Promise.all([
          teamService.fetchTeamMembers(),
          isEdit && id ? propertiesService.fetchPropertyById(id) : Promise.resolve(undefined),
        ])
        if (!active) return
        setMembers(team)

        if (existing) {
          setForm({
            title: existing.title,
            description: existing.description || '',
            category: existing.category,
            listing_type: existing.listing_type,
            price: String(existing.price),
            negotiable: Boolean(existing.negotiable),
            address: existing.address,
            city: existing.city,
            state: existing.state,
            postal_code: existing.postal_code || '',
            bedrooms: existing.bedrooms !== undefined && existing.bedrooms !== null ? String(existing.bedrooms) : '',
            bathrooms: existing.bathrooms !== undefined && existing.bathrooms !== null ? String(existing.bathrooms) : '',
            built_up_area: existing.built_up_area !== undefined && existing.built_up_area !== null ? String(existing.built_up_area) : '',
            land_area: existing.land_area !== undefined && existing.land_area !== null ? String(existing.land_area) : '',
            furnishing_status: existing.furnishing_status || 'semi_furnished',
            status: existing.status,
            assigned_agent_id: existing.assigned_agent_id || user?.id || '',
          })
          if (existing.amenities && existing.amenities.length > 0) {
            setAmenities(existing.amenities)
          }
          if (existing.images?.[0]?.url) {
            setImageUrl(existing.images[0].url)
          }
        } else if (user?.id) {
          setForm(prev => ({ ...prev, assigned_agent_id: prev.assigned_agent_id || user.id }))
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to initialize property editor.')
        }
      } finally {
        if (active) setIsInitializing(false)
      }
    }
    init()
    return () => { active = false }
  }, [isEdit, id, user?.id])

  const assignableStaff = members.filter(m => m.is_active && (m.role === 'agent' || m.role === 'admin'))

  function set(field: string, value: string | boolean) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function addAmenity() {
    if (amenity.trim() && !amenities.includes(amenity.trim())) {
      setAmenities(a => [...a, amenity.trim()])
      setAmenity('')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const numPrice = Number(form.price) || 5000000
    const numBedrooms = form.bedrooms ? Number(form.bedrooms) : undefined
    const numBathrooms = form.bathrooms ? Number(form.bathrooms) : undefined
    const numBuiltUp = form.built_up_area ? Number(form.built_up_area) : undefined
    const numLand = form.land_area ? Number(form.land_area) : undefined
    const assignedAgent = members.find(m => m.user_id === form.assigned_agent_id)?.profile

    try {
      if (isEdit && id) {
        await propertiesService.updateProperty(id, {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          category: form.category,
          listing_type: form.listing_type,
          price: numPrice,
          negotiable: form.negotiable,
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postal_code: form.postal_code.trim() || undefined,
          bedrooms: numBedrooms,
          bathrooms: numBathrooms,
          built_up_area: numBuiltUp,
          land_area: numLand,
          furnishing_status: form.furnishing_status,
          status: form.status,
          amenities,
          assigned_agent_id: form.assigned_agent_id || undefined,
          assigned_agent: assignedAgent,
        })
        if (user?.agency?.id) {
          await activityService.logActivity({
            agency_id: user.agency.id,
            entity_type: 'property',
            entity_id: id,
            action: 'updated',
            description: `Updated property listing "${form.title.trim()}"`,
          })
        }
      } else {
        const created = await propertiesService.createProperty({
          agency_id: user?.agency?.id,
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          category: form.category,
          listing_type: form.listing_type,
          price: numPrice,
          negotiable: form.negotiable,
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postal_code: form.postal_code.trim() || undefined,
          bedrooms: numBedrooms,
          bathrooms: numBathrooms,
          built_up_area: numBuiltUp,
          land_area: numLand,
          furnishing_status: form.furnishing_status,
          status: form.status,
          amenities,
          assigned_agent_id: form.assigned_agent_id || undefined,
          assigned_agent: assignedAgent,
          images: [
            {
              id: `img-${Date.now()}`,
              property_id: '',
              url: imageUrl.trim() || DEFAULT_PROPERTY_IMAGE,
              is_primary: true,
              sort_order: 0,
              created_at: new Date().toISOString(),
            },
          ],
        })
        if (user?.agency?.id && created.id) {
          await activityService.logActivity({
            agency_id: user.agency.id,
            entity_type: 'property',
            entity_id: created.id,
            action: 'created',
            description: `Published property "${created.title}" (${created.ref_id})`,
          })
        }
      }

      setSuccess(true)
      setTimeout(() => navigate(isEdit && id ? `/properties/${id}` : '/properties'), 900)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save property listing.')
    } finally {
      setIsLoading(false)
    }
  }

  if (isInitializing) {
    return (
      <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading property form…
      </div>
    )
  }

  if (success) {
    return (
      <div className="fade-in max-w-md mx-auto my-16 text-center card p-8">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border"
          style={{ backgroundColor: 'rgba(22, 133, 104, 0.2)', borderColor: '#168568', color: '#168568' }}
        >
          <CheckCircle2 size={32} />
        </div>
        <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--color-ink)' }}>
          {isEdit ? 'Listing Successfully Updated!' : 'Listing Successfully Added!'}
        </h2>
        <p className="text-xs mb-6 leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          {isEdit ? 'Your modifications have been saved into the portfolio.' : 'The property has been registered into the portfolio.'} Redirecting…
        </p>
      </div>
    )
  }

  return (
    <div className="fade-in max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Link to="/properties" className="hover:text-emerald-500 flex items-center gap-1 transition-colors">
          <ArrowLeft size={13} /> Properties
        </Link>
        <span>/</span>
        <span style={{ color: 'var(--color-ink-secondary)' }}>{isEdit ? 'Edit Listing' : 'New Listing'}</span>
      </div>

      <div className="pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>
          {isEdit ? 'Edit Property Listing' : 'Register New Property'}
        </h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
          {isEdit
            ? 'Update specification, pricing, or assignment details for this asset.'
            : 'Provide complete specification and pricing details to publish this asset into the agency directory.'}
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <div className="card space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Basic Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Property Title *</label>
              <input
                required
                value={form.title}
                onChange={e => set('title', e.target.value)}
                placeholder="e.g. 4 BHK Ultra-Luxury Villa on Race Course Extension"
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Category *</label>
              <select
                required
                value={form.category}
                onChange={e => set('category', e.target.value)}
                className="luxury-select w-full"
              >
                {Object.entries(PROPERTY_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Listing Type *</label>
              <select
                required
                value={form.listing_type}
                onChange={e => set('listing_type', e.target.value)}
                className="luxury-select w-full"
              >
                {Object.entries(LISTING_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Asking Price (INR) *</label>
              <input
                type="number"
                required
                min={1}
                value={form.price}
                onChange={e => set('price', e.target.value)}
                placeholder="e.g. 25000000"
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Furnishing Status</label>
              <select
                value={form.furnishing_status}
                onChange={e => set('furnishing_status', e.target.value)}
                className="luxury-select w-full"
              >
                <option value="furnished">Furnished</option>
                <option value="semi_furnished">Semi-Furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>

            {!isEdit && (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Primary Photo URL</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="luxury-input text-xs"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Property Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={e => set('description', e.target.value)}
                placeholder="Architectural features, views, society amenities, and nearby transport links…"
                className="luxury-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs" style={{ color: 'var(--color-ink-secondary)' }}>
                <input
                  type="checkbox"
                  checked={form.negotiable}
                  onChange={e => set('negotiable', e.target.checked)}
                  className="rounded accent-[#168568]"
                />
                Price is negotiable upon earnest buyer token advance
              </label>
            </div>
          </div>
        </div>

        {/* Location */}
        <div className="card space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Location Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Street Address *</label>
              <input
                required
                value={form.address}
                onChange={e => set('address', e.target.value)}
                placeholder="Plot / Door No, Street, Landmark"
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>City *</label>
              <input
                required
                value={form.city}
                onChange={e => set('city', e.target.value)}
                placeholder="Coimbatore"
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>State *</label>
              <input
                required
                value={form.state}
                onChange={e => set('state', e.target.value)}
                placeholder="Tamil Nadu"
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Postal Code</label>
              <input
                value={form.postal_code}
                onChange={e => set('postal_code', e.target.value)}
                placeholder="641018"
                className="luxury-input"
              />
            </div>
          </div>
        </div>

        {/* Specifications */}
        <div className="card space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Dimensions & Rooms</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Bedrooms</label>
              <input
                type="number"
                min={0}
                value={form.bedrooms}
                onChange={e => set('bedrooms', e.target.value)}
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Bathrooms</label>
              <input
                type="number"
                min={0}
                value={form.bathrooms}
                onChange={e => set('bathrooms', e.target.value)}
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Built-up (sq.ft)</label>
              <input
                type="number"
                value={form.built_up_area}
                onChange={e => set('built_up_area', e.target.value)}
                className="luxury-input"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Land Area (sq.ft)</label>
              <input
                type="number"
                value={form.land_area}
                onChange={e => set('land_area', e.target.value)}
                placeholder="Optional"
                className="luxury-input"
              />
            </div>
          </div>
        </div>

        {/* Amenities */}
        <div className="card space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Amenities & Features</h3>
          <div className="flex gap-2">
            <input
              value={amenity}
              onChange={e => setAmenity(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addAmenity()
                }
              }}
              placeholder="e.g. Italian Marble, Private Elevator, Solar Backup…"
              className="luxury-input flex-1"
            />
            <button
              type="button"
              onClick={addAmenity}
              className="btn-secondary text-xs px-4"
            >
              <Plus size={14} /> Add
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {amenities.map(a => (
              <span
                key={a}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border"
                style={{ backgroundColor: 'rgba(22, 133, 104, 0.15)', borderColor: '#168568', color: '#10B981' }}
              >
                {a}
                <button
                  type="button"
                  onClick={() => setAmenities(arr => arr.filter(x => x !== a))}
                  className="hover:text-red-400 transition-colors ml-1"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Agency Assignment */}
        <div className="card space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Listing Assignment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Listing Status</label>
              <select
                value={form.status}
                onChange={e => set('status', e.target.value)}
                className="luxury-select w-full"
              >
                <option value="available">Available</option>
                <option value="under_offer">Under Offer</option>
                <option value="sold">Sold</option>
                <option value="rented">Rented</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Designated Agent</label>
              <select
                value={form.assigned_agent_id}
                onChange={e => set('assigned_agent_id', e.target.value)}
                className="luxury-select w-full"
              >
                <option value="">Unassigned</option>
                {assignableStaff.map(a => (
                  <option key={a.user_id} value={a.user_id}>
                    {a.profile?.full_name} ({a.role})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link to="/properties" className="btn-secondary text-xs px-4 py-2.5">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary text-xs px-6 py-2.5 font-semibold"
          >
            {isLoading ? (
              <>
                <Loader2 size={15} className="animate-spin" /> {isEdit ? 'Saving Changes…' : 'Publishing Property…'}
              </>
            ) : (
              isEdit ? 'Save Changes' : 'Publish Property'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
