import React, { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Edit2, Phone, Mail, MapPin, Calendar, MessageSquare, TrendingUp, Send } from 'lucide-react'
import { DEMO_LEADS } from '@/lib/demo/data'
import { getLeadStageClass, getPropertyStatusClass, LEAD_STAGE_LABELS, LEAD_SOURCE_LABELS, PRIORITY_LABELS, PROPERTY_CATEGORY_LABELS, formatINR, formatDate, formatRelativeTime } from '@/lib/utils'
import type { LeadStage } from '@/types/database.types'

const STAGES: { key: LeadStage; label: string }[] = [
  { key: 'new', label: 'New' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'qualified', label: 'Qualified' },
  { key: 'site_visit', label: 'Site Visit' },
  { key: 'negotiation', label: 'Negotiation' },
  { key: 'converted', label: 'Converted' },
  { key: 'lost', label: 'Lost' },
]

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [note, setNote] = useState('')
  const [notes, setNotes] = useState<string[]>([])
  const lead = DEMO_LEADS.find(l => l.id === id)

  if (!lead) {
    return (
      <div className="empty-state card">
        <div className="font-semibold">Lead not found</div>
        <Link to="/leads" style={{ color: 'var(--color-emerald)' }}>← Back to Leads</Link>
      </div>
    )
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (note.trim()) {
      setNotes(prev => [note.trim(), ...prev])
      setNote('')
    }
  }

  const stageIndex = STAGES.findIndex(s => s.key === lead.stage)

  return (
    <div className="fade-in">
      <div className="flex items-center gap-2 mb-5">
        <Link to="/leads" className="flex items-center gap-1 text-sm hover:underline" style={{ color: 'var(--color-ink-muted)' }}>
          <ArrowLeft size={14} /> Leads
        </Link>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{lead.full_name}</span>
      </div>

      <div className="page-header">
        <div className="page-header-left">
          <div className="flex items-center gap-3">
            <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>{lead.full_name}</h1>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getLeadStageClass(lead.stage)}`}>
              {LEAD_STAGE_LABELS[lead.stage]}
            </span>
          </div>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Added {formatDate(lead.created_at)}</p>
        </div>
        <Link to={`/leads/${id}/edit`}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}>
          <Edit2 size={14} /> Edit
        </Link>
      </div>

      {/* Pipeline Progress */}
      <div className="card mb-5">
        <div className="text-xs font-semibold mb-3" style={{ color: 'var(--color-ink-muted)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Pipeline Stage</div>
        <div className="flex items-center gap-1">
          {STAGES.map((s, i) => {
            const isPast = i <= stageIndex
            const isCurrent = i === stageIndex
            return (
              <React.Fragment key={s.key}>
                <div className="flex flex-col items-center gap-1">
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{
                      background: isPast ? 'var(--color-emerald)' : 'var(--color-border)',
                      color: isPast ? 'white' : 'var(--color-ink-muted)',
                      outline: isCurrent ? '2px solid var(--color-emerald)' : 'none',
                      outlineOffset: 2,
                    }}
                  >
                    {i + 1}
                  </div>
                  <span className="text-xs text-center hidden sm:block" style={{ color: isCurrent ? 'var(--color-emerald)' : 'var(--color-ink-muted)', fontWeight: isCurrent ? 600 : 400 }}>
                    {s.label}
                  </span>
                </div>
                {i < STAGES.length - 1 && (
                  <div className="flex-1 h-0.5 mb-5" style={{ background: i < stageIndex ? 'var(--color-emerald)' : 'var(--color-border)', minWidth: 12 }} />
                )}
              </React.Fragment>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left */}
        <div className="lg:col-span-2 flex flex-col gap-5">
          {/* Notes */}
          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare size={16} style={{ color: 'var(--color-emerald)' }} />
              <span className="text-sm font-semibold">Notes</span>
            </div>
            <form onSubmit={addNote} className="flex gap-2 mb-4">
              <input
                value={note} onChange={e => setNote(e.target.value)}
                placeholder="Add a note…"
                style={{ flex: 1, padding: '0.5rem 0.75rem', fontSize: '0.875rem', border: '1px solid var(--color-border)', borderRadius: 8, background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none' }}
                onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
                onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
              />
              <button type="submit" className="p-2 rounded-lg" style={{ background: 'var(--color-emerald-light)', color: 'var(--color-emerald)' }}>
                <Send size={16} />
              </button>
            </form>
            {lead.notes && (
              <div className="p-3 rounded-lg mb-3" style={{ background: 'var(--color-ivory)' }}>
                <div className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>Initial Note</div>
                <div className="text-sm" style={{ color: 'var(--color-ink-secondary)' }}>{lead.notes}</div>
              </div>
            )}
            {notes.map((n, i) => (
              <div key={i} className="p-3 rounded-lg mb-2" style={{ background: 'var(--color-emerald-light)' }}>
                <div className="text-xs font-medium mb-1" style={{ color: 'var(--color-emerald)' }}>Just now</div>
                <div className="text-sm" style={{ color: 'var(--color-ink)' }}>{n}</div>
              </div>
            ))}
          </div>

          {/* Activity Timeline */}
          <div className="card">
            <div className="text-sm font-semibold mb-4">Activity Timeline</div>
            <div className="flex flex-col gap-4">
              {[
                { icon: TrendingUp, label: `Stage moved to ${LEAD_STAGE_LABELS[lead.stage]}`, time: lead.updated_at, color: 'var(--color-emerald)' },
                { icon: Calendar, label: 'Lead created', time: lead.created_at, color: 'var(--color-info)' },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'var(--color-ivory)' }}>
                    <item.icon size={13} style={{ color: item.color }} />
                  </div>
                  <div>
                    <div className="text-sm" style={{ color: 'var(--color-ink)' }}>{item.label}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{formatRelativeTime(item.time)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right */}
        <div className="flex flex-col gap-4">
          {/* Contact Info */}
          <div className="card">
            <div className="text-sm font-semibold mb-4">Contact Details</div>
            <div className="flex flex-col gap-3">
              {lead.phone && (
                <div className="flex items-center gap-2">
                  <Phone size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>{lead.phone}</span>
                </div>
              )}
              {lead.email && (
                <div className="flex items-center gap-2">
                  <Mail size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>{lead.email}</span>
                </div>
              )}
              {lead.preferred_location && (
                <div className="flex items-center gap-2">
                  <MapPin size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>{lead.preferred_location}</span>
                </div>
              )}
              {lead.next_follow_up && (
                <div className="flex items-center gap-2">
                  <Calendar size={14} style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-ink)' }}>Follow-up: {formatDate(lead.next_follow_up)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Lead Info */}
          <div className="card">
            <div className="text-sm font-semibold mb-4">Lead Information</div>
            <div className="flex flex-col gap-3">
              {[
                { label: 'Source', value: LEAD_SOURCE_LABELS[lead.source] },
                { label: 'Priority', value: PRIORITY_LABELS[lead.priority] },
                { label: 'Budget Min', value: lead.budget_min ? formatINR(lead.budget_min) : null },
                { label: 'Budget Max', value: lead.budget_max ? formatINR(lead.budget_max) : null },
                { label: 'Property Type', value: lead.preferred_property_type ? PROPERTY_CATEGORY_LABELS[lead.preferred_property_type] : null },
                { label: 'Assigned Agent', value: lead.assigned_agent?.full_name ?? null },
              ].filter(d => d.value).map(d => (
                <div key={d.label} className="flex justify-between">
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{d.label}</span>
                  <span className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interested Property */}
          {lead.property && (
            <div className="card">
              <div className="text-sm font-semibold mb-3">Interested Property</div>
              <Link to={`/properties/${lead.property.id}`}>
                <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--color-border)' }}>
                  <img
                    src={lead.property.images?.[0]?.url ?? 'https://images.unsplash.com/photo-1560184897-ae75f418493e?w=400'}
                    alt={lead.property.title}
                    className="w-full object-cover"
                    style={{ height: 100 }}
                  />
                  <div className="p-2">
                    <div className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>{lead.property.title}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-emerald)' }}>{formatINR(lead.property.price)}</div>
                  </div>
                </div>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
