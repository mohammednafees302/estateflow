import React, { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Phone, Mail, MapPin, Edit2, ArrowRight, Loader2, AlertCircle, Trash2, X
} from 'lucide-react'
import { contactsService, leadsService, visitsService } from '@/services'
import { useAuth } from '@/contexts/AuthContext'
import { PhoneNumberInput } from '@/components/ui/PhoneNumberInput'
import {
  formatPhoneWithCountryCode, splitPhoneNumber, validateTenDigitPhone
} from '@/lib/phone'
import {
  formatDate, getLeadStageClass, LEAD_STAGE_LABELS,
  formatINR, VISIT_STATUS_LABELS
} from '@/lib/utils'
import type { Contact, ContactCategory, Lead, SiteVisit } from '@/types/database.types'

const CATEGORY_LABELS: Record<string, string> = {
  buyer: 'Buyer',
  seller: 'Seller',
  tenant: 'Tenant',
  investor: 'Investor',
  owner: 'Property Owner',
  other: 'Other',
}

const CATEGORY_COLORS: Record<string, string> = {
  buyer: '#3B82F6',
  seller: '#D97706',
  tenant: '#8B5CF6',
  investor: '#168568',
  owner: '#F97316',
  other: '#6B7280',
}

export function ContactDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const canEdit = user?.role === 'admin' || user?.role === 'agent'

  const [contact, setContact] = useState<Contact | undefined>(undefined)
  const [leads, setLeads] = useState<Lead[]>([])
  const [visits, setVisits] = useState<SiteVisit[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Edit state
  const [editName, setEditName] = useState('')
  const [editCountryCode, setEditCountryCode] = useState('+91')
  const [editPhone, setEditPhone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editCategory, setEditCategory] = useState<ContactCategory>('buyer')
  const [editCity, setEditCity] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const loadContact = useCallback(async () => {
    if (!id) {
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const [c, allLeads, allVisits] = await Promise.all([
        contactsService.fetchContactById(id),
        leadsService.fetchLeads(),
        visitsService.fetchVisits(),
      ])
      setContact(c)
      setLeads(allLeads.filter(l => l.contact_id === id))
      setVisits(allVisits.filter(v => v.contact_id === id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load client profile.')
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadContact()
  }, [loadContact])

  function openEdit() {
    if (!contact) return
    const parsedPhone = splitPhoneNumber(contact.phone)
    setEditName(contact.full_name)
    setEditCountryCode(parsedPhone.countryCode)
    setEditPhone(parsedPhone.nationalDigits)
    setEditEmail(contact.email || '')
    setEditCategory(contact.category)
    setEditCity(contact.city || '')
    setEditAddress(contact.address || '')
    setEditNotes(contact.notes || '')
    setEditError(null)
    setShowEditModal(true)
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault()
    setEditError(null)
    if (!id || !editName.trim()) return

    const phoneErr = validateTenDigitPhone(editPhone, false)
    if (phoneErr) {
      setEditError(phoneErr)
      return
    }

    setIsSaving(true)
    setError(null)
    try {
      const updated = await contactsService.updateContact(id, {
        full_name: editName.trim(),
        phone: formatPhoneWithCountryCode(editCountryCode, editPhone),
        email: editEmail.trim() || undefined,
        category: editCategory,
        city: editCity.trim() || undefined,
        address: editAddress.trim() || undefined,
        notes: editNotes.trim() || undefined,
      })
      if (updated) setContact(updated)
      setShowEditModal(false)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save contact updates.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete() {
    if (!id) return
    setError(null)
    try {
      await contactsService.deleteContact(id)
      navigate('/contacts')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete contact.')
    }
  }

  if (isLoading) {
    return (
      <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading client dossier…
      </div>
    )
  }

  if (!contact) {
    return (
      <div className="empty-state card my-12">
        <h2 className="text-lg font-bold" style={{ color: 'var(--color-ink)' }}>Client Not Found</h2>
        <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>The contact record requested does not exist in the CRM directory.</p>
        <Link to="/contacts" className="btn-primary text-xs mt-3">
          ← Back to Directory
        </Link>
      </div>
    )
  }

  const color = CATEGORY_COLORS[contact.category] || '#168568'

  return (
    <div className="fade-in space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Link to="/contacts" className="hover:text-emerald-500 flex items-center gap-1 transition-colors">
          <ArrowLeft size={13} /> Directory
        </Link>
        <span>/</span>
        <span className="font-semibold" style={{ color: 'var(--color-ink-secondary)' }}>{contact.full_name}</span>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-xl text-white shadow-lg flex-shrink-0"
            style={{ backgroundColor: color }}
          >
            {contact.full_name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>{contact.full_name}</h1>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{ backgroundColor: `${color}25`, color: color }}
              >
                {CATEGORY_LABELS[contact.category]}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
              Client profile established on {formatDate(contact.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={openEdit}
              className="btn-secondary text-xs px-3.5 py-2 font-semibold inline-flex items-center gap-1.5"
            >
              <Edit2 size={14} /> Edit Contact
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={handleDelete}
              className="btn-secondary text-xs px-3 py-2 font-semibold text-red-500 border-red-500/20 hover:bg-red-500/10"
              title="Delete Contact (Admin Only)"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Linked Opportunities */}
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>
                Linked Sales Leads ({leads.length})
              </h3>
              <Link to="/leads/new" className="text-xs text-emerald-500 hover:underline">
                + Create Lead
              </Link>
            </div>

            {leads.length === 0 ? (
              <p className="text-xs py-2" style={{ color: 'var(--color-ink-muted)' }}>No active sales opportunities currently attached.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {leads.map(lead => (
                  <div key={lead.id} className="py-3 flex items-center justify-between gap-4" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="min-w-0">
                      <Link
                        to={`/leads/${lead.id}`}
                        className="text-xs font-semibold hover:text-emerald-500 truncate block"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        {lead.full_name}
                      </Link>
                      <span className="text-[11px] block mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                        Budget: {lead.budget_max ? formatINR(lead.budget_max) : 'Flexible'} · Agent: {lead.assigned_agent?.full_name || 'Unassigned'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${getLeadStageClass(lead.stage)}`}>
                        {LEAD_STAGE_LABELS[lead.stage]}
                      </span>
                      <Link to={`/leads/${lead.id}`} className="hover:text-emerald-500" style={{ color: 'var(--color-ink-muted)' }}>
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Site Visit Records */}
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>
                Property Visits ({visits.length})
              </h3>
              <Link to="/site-visits" className="text-xs text-emerald-500 hover:underline">
                Schedule Appointment
              </Link>
            </div>

            {visits.length === 0 ? (
              <p className="text-xs py-2" style={{ color: 'var(--color-ink-muted)' }}>No past or upcoming site visit appointments recorded.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {visits.map(visit => (
                  <div key={visit.id} className="py-3 flex items-center justify-between gap-4" style={{ borderColor: 'var(--color-border)' }}>
                    <div>
                      <h4 className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {visit.property?.title || 'Property Inspection'}
                      </h4>
                      <span className="text-[11px] block mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                        {formatDate(visit.visit_date)} at {visit.start_time} · Agent: {visit.agent?.full_name || 'Assigned Broker'}
                      </span>
                    </div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                      {VISIT_STATUS_LABELS[visit.status]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Client Relationship Notes */}
          {contact.notes && (
            <div className="card space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Client Dossier Notes</h3>
              <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--color-ink-secondary)' }}>{contact.notes}</p>
            </div>
          )}
        </div>

        {/* Right Col */}
        <div className="space-y-6">
          <div className="card p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Contact Information</h3>
            <div className="space-y-3 text-xs">
              {contact.phone && (
                <div className="flex items-center gap-2.5" style={{ color: 'var(--color-ink-secondary)' }}>
                  <Phone size={15} className="text-emerald-500 flex-shrink-0" />
                  <a href={`tel:${contact.phone}`} className="hover:text-emerald-500 font-semibold">
                    {contact.phone}
                  </a>
                </div>
              )}
              {contact.email && (
                <div className="flex items-center gap-2.5" style={{ color: 'var(--color-ink-secondary)' }}>
                  <Mail size={15} className="text-emerald-500 flex-shrink-0" />
                  <a href={`mailto:${contact.email}`} className="hover:text-emerald-500 truncate font-semibold">
                    {contact.email}
                  </a>
                </div>
              )}
              {contact.city && (
                <div className="flex items-center gap-2.5" style={{ color: 'var(--color-ink-secondary)' }}>
                  <MapPin size={15} className="text-emerald-500 flex-shrink-0" />
                  <span>{contact.address ? `${contact.address}, ` : ''}{contact.city}</span>
                </div>
              )}
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Relationship Summary</h3>
            <div className="divide-y text-xs" style={{ borderColor: 'var(--color-border)' }}>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Category</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{CATEGORY_LABELS[contact.category]}</span>
              </div>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Total Leads</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{leads.length}</span>
              </div>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Site Inspections</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{visits.length}</span>
              </div>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Member Since</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{formatDate(contact.created_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Contact Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Edit Client Contact</h3>
              <button onClick={() => setShowEditModal(false)} style={{ color: 'var(--color-ink-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {editError && (
                <div className="p-3 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Full Name *</label>
                <input required value={editName} onChange={e => setEditName(e.target.value)} className="luxury-input text-xs" />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Mobile Number</label>
                <PhoneNumberInput
                  countryCode={editCountryCode}
                  onCountryCodeChange={setEditCountryCode}
                  mobileNumber={editPhone}
                  onMobileNumberChange={val => {
                    setEditPhone(val)
                    if (editError) setEditError(null)
                  }}
                  disabled={isSaving}
                  compact
                />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Category</label>
                <select value={editCategory} onChange={e => setEditCategory(e.target.value as ContactCategory)} className="luxury-select text-xs w-full">
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                  <option value="investor">Investor</option>
                  <option value="tenant">Tenant</option>
                  <option value="owner">Property Owner</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Email</label>
                  <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className="luxury-input text-xs" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>City</label>
                  <input value={editCity} onChange={e => setEditCity(e.target.value)} className="luxury-input text-xs" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Address</label>
                <input value={editAddress} onChange={e => setEditAddress(e.target.value)} className="luxury-input text-xs" />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Dossier Notes</label>
                <textarea rows={2} value={editNotes} onChange={e => setEditNotes(e.target.value)} className="luxury-input text-xs resize-none" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary text-xs px-3 py-1.5">Cancel</button>
                <button type="submit" disabled={isSaving} className="btn-primary text-xs px-4 py-1.5 font-semibold inline-flex items-center gap-1.5">
                  {isSaving && <Loader2 size={12} className="animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
