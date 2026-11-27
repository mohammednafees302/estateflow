import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Plus, Search, Users, Phone, Mail, MapPin, ArrowRight, X, Loader2, AlertCircle } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { contactsService, leadsService, activityService } from '@/services'
import { PhoneNumberInput } from '@/components/ui/PhoneNumberInput'
import { formatPhoneWithCountryCode, validateTenDigitPhone } from '@/lib/phone'
import type { Contact, ContactCategory, Lead } from '@/types/database.types'

const CATEGORIES: ContactCategory[] = ['buyer', 'seller', 'tenant', 'investor', 'owner', 'other']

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

export function ContactsPage() {
  const { user, isDemoSandbox } = useAuth()
  const location = useLocation()

  const [contacts, setContacts] = useState<Contact[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showModal, setShowModal] = useState(() => location.pathname === '/contacts/new')

  // New Contact form
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [phone, setPhone] = useState('')
  const [category, setCategory] = useState<ContactCategory>('buyer')
  const [city, setCity] = useState('Coimbatore')
  const [notes, setNotes] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)

  useEffect(() => {
    if (location.pathname === '/contacts/new') {
      setShowModal(true)
    }
  }, [location.pathname])

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [contactsData, leadsData] = await Promise.all([
        contactsService.fetchContacts(),
        leadsService.fetchLeads(),
      ])
      setContacts(contactsData)
      setLeads(leadsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contacts directory.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
    function handleSync() {
      if (isDemoSandbox) loadData()
    }
    window.addEventListener('estateflow_demo_sync', handleSync)
    return () => window.removeEventListener('estateflow_demo_sync', handleSync)
  }, [isDemoSandbox, loadData])

  const filtered = useMemo(() => contacts.filter(c => {
    if (search && !(
      c.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (c.email ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (c.phone ?? '').includes(search)
    )) return false
    if (categoryFilter && c.category !== categoryFilter) return false
    return true
  }), [contacts, search, categoryFilter])

  async function handleCreateContact(e: React.FormEvent) {
    e.preventDefault()
    setModalError(null)
    if (fullName.trim().length < 2) {
      setModalError('Please enter the client’s full name.')
      return
    }

    const phoneErr = validateTenDigitPhone(phone, false)
    if (phoneErr) {
      setModalError(phoneErr)
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      const created = await contactsService.createContact({
        agency_id: user?.agency?.id,
        full_name: fullName.trim(),
        email: email.trim() || undefined,
        phone: formatPhoneWithCountryCode(countryCode, phone),
        category,
        city: city.trim() || 'Coimbatore',
        notes: notes.trim() || undefined,
      })

      setContacts(prev => [created, ...prev])
      if (user?.agency?.id && created.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'contact',
          entity_id: created.id,
          action: 'created',
          description: `Added contact "${created.full_name}" (${created.category})`,
        })
      }

      setFullName('')
      setEmail('')
      setCountryCode('+91')
      setPhone('')
      setNotes('')
      setModalError(null)
      setShowModal(false)
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create contact.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Contacts & Client Directory</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              {filtered.length} Contacts
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Central customer relationship registry: buyers, sellers, landlords, and institutional investors.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg"
        >
          <Plus size={16} /> Add New Contact
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter toolbar */}
      <div className="card p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input
              type="text"
              placeholder="Search by client name, email, or telephone…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="luxury-input text-xs"
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Client Categories</option>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Grid */}
      {isLoading ? (
        <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
          <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading client contacts…
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-state-icon">
            <Users size={26} />
          </div>
          <div className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>
            {contacts.length === 0 ? 'No contacts added yet' : 'No contacts found'}
          </div>
          <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            {contacts.length === 0
              ? 'Add buyers, sellers, property owners, or investors to build your agency directory.'
              : 'Try modifying your search or adding a new client record.'}
          </p>
          {contacts.length === 0 && (
            <button onClick={() => setShowModal(true)} className="btn-primary text-xs px-4 py-2 font-semibold inline-flex items-center gap-1.5">
              <Plus size={14} /> Add First Contact
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(contact => {
            const linkedLeads = leads.filter(l => l.contact_id === contact.id)
            const color = CATEGORY_COLORS[contact.category] || '#168568'

            return (
              <div
                key={contact.id}
                className="card card-hover flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm text-white flex-shrink-0 shadow-md"
                        style={{ backgroundColor: color }}
                      >
                        {contact.full_name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <Link to={`/contacts/${contact.id}`}>
                          <h3 className="font-bold text-sm hover:text-emerald-500 transition-colors truncate" style={{ color: 'var(--color-ink)' }}>
                            {contact.full_name}
                          </h3>
                        </Link>
                        <span
                          className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.2 rounded mt-1"
                          style={{
                            backgroundColor: `${color}25`,
                            color: color,
                          }}
                        >
                          {CATEGORY_LABELS[contact.category]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs pt-2 border-t" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-secondary)' }}>
                    {contact.phone && (
                      <div className="flex items-center gap-2">
                        <Phone size={13} style={{ color: 'var(--color-ink-muted)' }} className="flex-shrink-0" />
                        <span>{contact.phone}</span>
                      </div>
                    )}
                    {contact.email && (
                      <div className="flex items-center gap-2">
                        <Mail size={13} style={{ color: 'var(--color-ink-muted)' }} className="flex-shrink-0" />
                        <span className="truncate">{contact.email}</span>
                      </div>
                    )}
                    {contact.city && (
                      <div className="flex items-center gap-2">
                        <MapPin size={13} style={{ color: 'var(--color-ink-muted)' }} className="flex-shrink-0" />
                        <span>{contact.city}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 mt-4 border-t text-xs" style={{ borderColor: 'var(--color-border)' }}>
                  <span className="font-medium text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>
                    {linkedLeads.length} active lead{linkedLeads.length !== 1 ? 's' : ''}
                  </span>
                  <Link
                    to={`/contacts/${contact.id}`}
                    className="text-emerald-500 hover:text-emerald-400 font-semibold text-xs flex items-center gap-1"
                  >
                    Profile <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add New Contact Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div>
                <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Add Client Contact</h3>
                <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Register a new buyer, investor, landlord or client.</p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-[var(--color-surface-hover)]"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateContact} className="space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. Ratan Tata"
                  className="luxury-input text-xs"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Mobile Number</label>
                <PhoneNumberInput
                  countryCode={countryCode}
                  onCountryCodeChange={setCountryCode}
                  mobileNumber={phone}
                  onMobileNumberChange={val => {
                    setPhone(val)
                    if (modalError) setModalError(null)
                  }}
                  disabled={isSubmitting}
                  compact
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as ContactCategory)}
                  className="luxury-select text-xs w-full"
                  disabled={isSubmitting}
                >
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
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="contact@domain.com"
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Dossier Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Client investment profile, wealth background, communication preferences…"
                  className="luxury-input text-xs resize-none"
                  disabled={isSubmitting}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary text-xs px-3 py-1.5"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary text-xs px-4 py-1.5 font-semibold inline-flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 size={12} className="animate-spin" />}
                  {isSubmitting ? 'Saving…' : 'Save Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
