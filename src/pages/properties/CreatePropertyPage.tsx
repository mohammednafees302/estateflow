import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, X } from 'lucide-react'
import { DEMO_MEMBERS } from '@/lib/demo/data'
import { generateRefId, PROPERTY_CATEGORY_LABELS, LISTING_TYPE_LABELS } from '@/lib/utils'

export function CreatePropertyPage() {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [amenity, setAmenity] = useState('')
  const [amenities, setAmenities] = useState<string[]>([])

  const [form, setForm] = useState({
    title: '', description: '', category: 'apartment', listing_type: 'sale',
    price: '', negotiable: false, address: '', city: '', state: 'Tamil Nadu',
    postal_code: '', bedrooms: '', bathrooms: '', built_up_area: '', land_area: '',
    furnishing_status: 'unfurnished', status: 'available', assigned_agent_id: '',
  })

  const agents = DEMO_MEMBERS.filter(m => m.role === 'agent')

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
    // In demo mode — simulate save
    await new Promise(r => setTimeout(r, 1000))
    setIsLoading(false)
    setSuccess(true)
    setTimeout(() => navigate('/properties'), 1500)
  }

  const inputStyle = {
    width: '100%', padding: '0.5625rem 0.75rem', fontSize: '0.875rem',
    border: '1px solid var(--color-border)', borderRadius: 8,
    background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none',
  } as React.CSSProperties

  const labelStyle = { fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-ink)', display: 'block', marginBottom: 6 } as React.CSSProperties

  if (success) {
    return (
      <div className="empty-state card max-w-sm mx-auto mt-20">
        <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: 'var(--color-emerald-light)' }}>
          <span style={{ color: 'var(--color-emerald)', fontSize: 28 }}>✓</span>
        </div>
        <div className="font-semibold">Property added!</div>
        <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Redirecting to properties list…</div>
      </div>
    )
  }

  return (
    <div className="fade-in max-w-4xl">
      <div className="flex items-center gap-2 mb-5">
        <Link to="/properties" className="flex items-center gap-1 text-sm hover:underline" style={{ color: 'var(--color-ink-muted)' }}>
          <ArrowLeft size={14} /> Properties
        </Link>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>Add Property</span>
      </div>

      <div className="page-header">
        <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Add New Property</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="card">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Basic Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label style={labelStyle}>Property Title *</label>
              <input required value={form.title} onChange={e => set('title', e.target.value)} style={inputStyle} placeholder="e.g. 3 BHK Premium Apartment in Saibaba Colony" />
            </div>
            <div>
              <label style={labelStyle}>Category *</label>
              <select required value={form.category} onChange={e => set('category', e.target.value)} style={inputStyle}>
                {Object.entries(PROPERTY_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Listing Type *</label>
              <select required value={form.listing_type} onChange={e => set('listing_type', e.target.value)} style={inputStyle}>
                {Object.entries(LISTING_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Price (INR) *</label>
              <input type="number" required value={form.price} onChange={e => set('price', e.target.value)} style={inputStyle} placeholder="e.g. 7500000" />
            </div>
            <div>
              <label style={labelStyle}>Furnishing Status</label>
              <select value={form.furnishing_status} onChange={e => set('furnishing_status', e.target.value)} style={inputStyle}>
                <option value="furnished">Furnished</option>
                <option value="semi_furnished">Semi-Furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label style={labelStyle}>Description</label>
              <textarea value={form.description} onChange={e => set('description', e.target.value)}
                rows={4} style={{ ...inputStyle, resize: 'vertical' }}
                placeholder="Describe the property in detail…" />
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.negotiable} onChange={e => set('negotiable', e.target.checked)} />
                <span style={{ fontSize: '0.875rem' }}>Price is negotiable</span>
              </label>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Location</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label style={labelStyle}>Address *</label>
              <input required value={form.address} onChange={e => set('address', e.target.value)} style={inputStyle} placeholder="Street address" />
            </div>
            <div>
              <label style={labelStyle}>City *</label>
              <input required value={form.city} onChange={e => set('city', e.target.value)} style={inputStyle} placeholder="Coimbatore" />
            </div>
            <div>
              <label style={labelStyle}>State *</label>
              <input required value={form.state} onChange={e => set('state', e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Postal Code</label>
              <input value={form.postal_code} onChange={e => set('postal_code', e.target.value)} style={inputStyle} placeholder="641011" />
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Specifications</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label style={labelStyle}>Bedrooms</label>
              <input type="number" min={0} value={form.bedrooms} onChange={e => set('bedrooms', e.target.value)} style={inputStyle} placeholder="3" />
            </div>
            <div>
              <label style={labelStyle}>Bathrooms</label>
              <input type="number" min={0} value={form.bathrooms} onChange={e => set('bathrooms', e.target.value)} style={inputStyle} placeholder="2" />
            </div>
            <div>
              <label style={labelStyle}>Built-up Area (sq.ft)</label>
              <input type="number" value={form.built_up_area} onChange={e => set('built_up_area', e.target.value)} style={inputStyle} placeholder="1480" />
            </div>
            <div>
              <label style={labelStyle}>Land Area (sq.ft)</label>
              <input type="number" value={form.land_area} onChange={e => set('land_area', e.target.value)} style={inputStyle} placeholder="2400" />
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Amenities</h3>
          <div className="flex gap-2 mb-3">
            <input value={amenity} onChange={e => setAmenity(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAmenity() } }}
              style={{ ...inputStyle, flex: 1 }} placeholder="e.g. Swimming Pool" />
            <button type="button" onClick={addAmenity}
              className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium"
              style={{ background: 'var(--color-emerald-light)', color: 'var(--color-emerald)' }}>
              <Plus size={14} /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {amenities.map(a => (
              <div key={a} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
                style={{ background: 'var(--color-emerald-light)', color: 'var(--color-emerald)' }}>
                {a}
                <button onClick={() => setAmenities(arr => arr.filter(x => x !== a))} type="button">
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Assignment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label style={labelStyle}>Status</label>
              <select value={form.status} onChange={e => set('status', e.target.value)} style={inputStyle}>
                <option value="available">Available</option>
                <option value="under_offer">Under Offer</option>
                <option value="sold">Sold</option>
                <option value="rented">Rented</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Assigned Agent</label>
              <select value={form.assigned_agent_id} onChange={e => set('assigned_agent_id', e.target.value)} style={inputStyle}>
                <option value="">Unassigned</option>
                {agents.map(a => <option key={a.user_id} value={a.user_id}>{a.profile?.full_name}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end">
          <Link to="/properties" className="px-4 py-2 rounded-lg text-sm border" style={{ borderColor: 'var(--color-border)' }}>Cancel</Link>
          <button type="submit" disabled={isLoading}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'var(--color-emerald)', cursor: isLoading ? 'not-allowed' : 'pointer' }}>
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            {isLoading ? 'Saving…' : 'Add Property'}
          </button>
        </div>
      </form>
    </div>
  )
}
