import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Users, Phone, Mail } from 'lucide-react'
import { DEMO_CONTACTS, DEMO_LEADS } from '@/lib/demo/data'
import { formatDate } from '@/lib/utils'
import type { ContactCategory } from '@/types/database.types'

const CATEGORIES: ContactCategory[] = ['buyer', 'seller', 'tenant', 'investor', 'owner', 'other']
const CATEGORY_LABELS: Record<string, string> = {
  buyer: 'Buyer', seller: 'Seller', tenant: 'Tenant',
  investor: 'Investor', owner: 'Owner', other: 'Other'
}
const CATEGORY_COLORS: Record<string, string> = {
  buyer: '#2563EB', seller: '#D97706', tenant: '#7C3AED',
  investor: '#176B52', owner: '#EA580C', other: '#6B7280'
}

export function ContactsPage() {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const filtered = useMemo(() => DEMO_CONTACTS.filter(c => {
    if (search && !(
      c.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (c.email ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (c.phone ?? '').includes(search)
    )) return false
    if (categoryFilter && c.category !== categoryFilter) return false
    return true
  }), [search, categoryFilter])

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Contacts</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>{filtered.length} contacts</p>
        </div>
        <Link to="/contacts/new"
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
          style={{ background: 'var(--color-emerald)' }}>
          <Plus size={16} /> Add Contact
        </Link>
      </div>

      <div className="card mb-5">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1" style={{ minWidth: 200 }}>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input type="text" placeholder="Search contacts…" value={search} onChange={e => setSearch(e.target.value)}
              style={{ width: '100%', paddingLeft: '2.25rem', padding: '0.5rem 0.75rem 0.5rem 2.25rem', fontSize: '0.8125rem', border: '1px solid var(--color-border)', borderRadius: 8, background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none' }} />
          </div>
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
            style={{ padding: '0.5rem 0.75rem', fontSize: '0.8125rem', border: '1px solid var(--color-border)', borderRadius: 8, background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none' }}>
            <option value="">All Categories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-state-icon"><Users size={24} /></div>
          <div className="font-semibold">No contacts found</div>
          <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Try adjusting filters or add a new contact.</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(contact => {
            const leads = DEMO_LEADS.filter(l => l.contact_id === contact.id)
            return (
              <div key={contact.id} className="card card-hover">
                <div className="flex items-start gap-3 mb-4">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                    style={{ background: CATEGORY_COLORS[contact.category] }}
                  >
                    {contact.full_name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link to={`/contacts/${contact.id}`}>
                      <div className="font-semibold text-sm hover:underline" style={{ color: 'var(--color-ink)' }}>{contact.full_name}</div>
                    </Link>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: `${CATEGORY_COLORS[contact.category]}18`, color: CATEGORY_COLORS[contact.category] }}
                    >
                      {CATEGORY_LABELS[contact.category]}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {contact.phone && (
                    <div className="flex items-center gap-2">
                      <Phone size={12} style={{ color: 'var(--color-ink-muted)' }} />
                      <span className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{contact.phone}</span>
                    </div>
                  )}
                  {contact.email && (
                    <div className="flex items-center gap-2">
                      <Mail size={12} style={{ color: 'var(--color-ink-muted)' }} />
                      <span className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{contact.email}</span>
                    </div>
                  )}
                  {contact.city && (
                    <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{contact.city}</div>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 mt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{leads.length} lead{leads.length !== 1 ? 's' : ''}</span>
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(contact.created_at)}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
