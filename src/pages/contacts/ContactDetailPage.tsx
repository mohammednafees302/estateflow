import React from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Phone, Mail, MapPin, Edit2 } from 'lucide-react'
import { DEMO_CONTACTS, DEMO_LEADS, DEMO_SITE_VISITS } from '@/lib/demo/data'
import { formatDate, getLeadStageClass, LEAD_STAGE_LABELS, LISTING_TYPE_LABELS, formatINR, VISIT_STATUS_LABELS } from '@/lib/utils'

const CATEGORY_LABELS: Record<string, string> = {
  buyer: 'Buyer', seller: 'Seller', tenant: 'Tenant',
  investor: 'Investor', owner: 'Owner', other: 'Other'
}

export function ContactDetailPage() {
  const { id } = useParams<{ id: string }>()
  const contact = DEMO_CONTACTS.find(c => c.id === id)
  const leads = DEMO_LEADS.filter(l => l.contact_id === id)
  const visits = DEMO_SITE_VISITS.filter(v => v.contact_id === id)

  if (!contact) {
    return (
      <div className="empty-state card">
        <div className="font-semibold">Contact not found</div>
        <Link to="/contacts" style={{ color: 'var(--color-emerald)' }}>← Back to Contacts</Link>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <div className="flex items-center gap-2 mb-5">
        <Link to="/contacts" className="flex items-center gap-1 text-sm hover:underline" style={{ color: 'var(--color-ink-muted)' }}>
          <ArrowLeft size={14} /> Contacts
        </Link>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{contact.full_name}</span>
      </div>

      <div className="page-header">
        <div className="page-header-left">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold" style={{ background: 'var(--color-emerald)' }}>
              {contact.full_name.charAt(0)}
            </div>
            <div>
              <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>{contact.full_name}</h1>
              <span className="text-sm capitalize" style={{ color: 'var(--color-ink-muted)' }}>{CATEGORY_LABELS[contact.category]}</span>
            </div>
          </div>
        </div>
        <Link to={`/contacts/${id}/edit`}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}>
          <Edit2 size={14} /> Edit
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 flex flex-col gap-5">
          {/* Leads */}
          <div className="card">
            <div className="text-sm font-semibold mb-4">Associated Leads ({leads.length})</div>
            {leads.length === 0 ? (
              <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>No leads linked to this contact.</div>
            ) : (
              <div className="flex flex-col gap-3">
                {leads.map(lead => (
                  <div key={lead.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'var(--color-ivory)' }}>
                    <div>
                      <Link to={`/leads/${lead.id}`} className="font-medium text-sm hover:underline" style={{ color: 'var(--color-emerald)' }}>{lead.full_name}</Link>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(lead.created_at)}</div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getLeadStageClass(lead.stage)}`}>
                      {LEAD_STAGE_LABELS[lead.stage]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Site Visits */}
          <div className="card">
            <div className="text-sm font-semibold mb-4">Site Visits ({visits.length})</div>
            {visits.length === 0 ? (
              <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>No site visits recorded.</div>
            ) : (
              <div className="flex flex-col gap-3">
                {visits.map(visit => (
                  <div key={visit.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'var(--color-ivory)' }}>
                    <div>
                      <div className="font-medium text-sm" style={{ color: 'var(--color-ink)' }}>{visit.property?.title ?? 'Property'}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(visit.visit_date)} at {visit.start_time}</div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'var(--color-info-bg)', color: 'var(--color-info)' }}>
                      {VISIT_STATUS_LABELS[visit.status]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          {contact.notes && (
            <div className="card">
              <div className="text-sm font-semibold mb-3">Notes</div>
              <p className="text-sm" style={{ color: 'var(--color-ink-secondary)' }}>{contact.notes}</p>
            </div>
          )}
        </div>

        {/* Right sidebar */}
        <div className="flex flex-col gap-4">
          <div className="card">
            <div className="text-sm font-semibold mb-4">Contact Info</div>
            <div className="flex flex-col gap-3">
              {contact.phone && (
                <div className="flex items-center gap-2">
                  <Phone size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>{contact.phone}</span>
                </div>
              )}
              {contact.email && (
                <div className="flex items-center gap-2">
                  <Mail size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>{contact.email}</span>
                </div>
              )}
              {contact.city && (
                <div className="flex items-center gap-2">
                  <MapPin size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>{contact.city}</span>
                </div>
              )}
            </div>
          </div>
          <div className="card">
            <div className="text-sm font-semibold mb-3">Summary</div>
            <div className="flex flex-col gap-2">
              <div className="flex justify-between">
                <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Leads</span>
                <span className="text-sm font-medium">{leads.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Site Visits</span>
                <span className="text-sm font-medium">{visits.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Added</span>
                <span className="text-sm font-medium">{formatDate(contact.created_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
