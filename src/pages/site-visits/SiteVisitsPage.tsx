import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, Calendar as CalendarIcon, Clock, User, Building2,
  CheckCircle2, XCircle, RotateCcw, AlertCircle, Phone, MapPin, X
} from 'lucide-react'
import { DEMO_SITE_VISITS, DEMO_MEMBERS, DEMO_PROPERTIES, DEMO_CONTACTS } from '@/lib/demo/data'
import { formatDate, VISIT_STATUS_LABELS } from '@/lib/utils'
import type { SiteVisit, VisitStatus } from '@/types/database.types'

const STATUS_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All Visits' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'completed', label: 'Completed' },
  { key: 'rescheduled', label: 'Rescheduled' },
  { key: 'cancelled', label: 'Cancelled' },
]

export function SiteVisitsPage() {
  const [visits, setVisits] = useState<SiteVisit[]>(DEMO_SITE_VISITS)
  const [activeTab, setActiveTab] = useState('all')
  const [agentFilter, setAgentFilter] = useState('')
  const [propertyFilter, setPropertyFilter] = useState('')
  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [conflictWarning, setConflictWarning] = useState<string | null>(null)

  // Schedule modal form state
  const [contactId, setContactId] = useState(DEMO_CONTACTS[0]?.id || '')
  const [propertyId, setPropertyId] = useState(DEMO_PROPERTIES[0]?.id || '')
  const [agentId, setAgentId] = useState(DEMO_MEMBERS[0]?.user_id || '')
  const [visitDate, setVisitDate] = useState(new Date().toISOString().split('T')[0])
  const [startTime, setStartTime] = useState('11:00')
  const [endTime, setEndTime] = useState('12:00')
  const [notes, setNotes] = useState('')

  const todayStr = new Date().toISOString().split('T')[0]

  const filteredVisits = useMemo(() => {
    return visits.filter(v => {
      if (activeTab !== 'all' && v.status !== activeTab) return false
      if (agentFilter && v.agent_id !== agentFilter) return false
      if (propertyFilter && v.property_id !== propertyFilter) return false
      return true
    })
  }, [visits, activeTab, agentFilter, propertyFilter])

  // Conflict detection: Check if agent already has a visit on same date & overlapping time
  const checkAgentConflict = (selectedAgent: string, date: string, start: string, end: string) => {
    const conflict = visits.find(v => {
      if (v.agent_id !== selectedAgent || v.visit_date !== date) return false
      if (v.status === 'cancelled') return false
      // Overlapping check
      const vEnd = v.end_time || '23:59'
      return (start < vEnd && end > v.start_time)
    })
    return conflict
  }

  const handleAgentOrTimeChange = (newAgent: string, newDate: string, newStart: string, newEnd: string) => {
    const conflict = checkAgentConflict(newAgent, newDate, newStart, newEnd)
    if (conflict) {
      const agentName = DEMO_MEMBERS.find(m => m.user_id === newAgent)?.profile?.full_name || 'Agent'
      setConflictWarning(`Conflict Warning: ${agentName} already has a site visit scheduled on ${formatDate(newDate)} from ${conflict.start_time} to ${conflict.end_time || 'later'}.`)
    } else {
      setConflictWarning(null)
    }
  }

  const handleScheduleVisit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactId || !propertyId || !agentId || !visitDate || !startTime || !endTime) return

    // Final conflict check
    const conflict = checkAgentConflict(agentId, visitDate, startTime, endTime)
    if (conflict) {
      const agentName = DEMO_MEMBERS.find(m => m.user_id === agentId)?.profile?.full_name || 'Agent'
      if (!window.confirm(`${agentName} already has a booking during that slot (${conflict.start_time} - ${conflict.end_time || 'later'}). Do you want to proceed anyway?`)) {
        return
      }
    }

    const contact = DEMO_CONTACTS.find(c => c.id === contactId)
    const property = DEMO_PROPERTIES.find(p => p.id === propertyId)
    const agentProfile = DEMO_MEMBERS.find(m => m.user_id === agentId)?.profile

    const newVisit: SiteVisit = {
      id: `visit-${Date.now()}`,
      agency_id: 'agency-1',
      property_id: propertyId,
      property,
      contact_id: contactId,
      contact,
      agent_id: agentId,
      agent_profile: agentProfile,
      visit_date: visitDate,
      start_time: startTime,
      end_time: endTime,
      status: 'scheduled',
      notes: notes.trim() || undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setVisits(prev => [newVisit, ...prev])
    setShowScheduleModal(false)
    setNotes('')
    setConflictWarning(null)
  }

  const updateVisitStatus = (visitId: string, status: VisitStatus) => {
    setVisits(prev => prev.map(v => v.id === visitId ? { ...v, status, updated_at: new Date().toISOString() } : v))
  }

  const stats = useMemo(() => {
    const total = visits.length
    const scheduled = visits.filter(v => v.status === 'scheduled').length
    const completed = visits.filter(v => v.status === 'completed').length
    const today = visits.filter(v => v.visit_date === todayStr && v.status === 'scheduled').length
    return { total, scheduled, completed, today }
  }, [visits, todayStr])

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Site Visits & Tours</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Schedule property tours, prevent agent schedule collisions, and track client impressions
          </p>
        </div>
        <button
          onClick={() => setShowScheduleModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90 shadow-sm"
          style={{ background: 'var(--color-emerald)' }}
        >
          <Plus size={16} /> Schedule Visit
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card">
          <div className="text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>Total Visits</div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--color-ink)' }}>{stats.total}</div>
        </div>
        <div className="card">
          <div className="text-xs font-medium" style={{ color: '#2563EB' }}>Scheduled Upcoming</div>
          <div className="text-2xl font-bold mt-2 text-blue-600">{stats.scheduled}</div>
        </div>
        <div className="card">
          <div className="text-xs font-medium" style={{ color: 'var(--color-emerald)' }}>Completed Tours</div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--color-emerald)' }}>{stats.completed}</div>
        </div>
        <div className="card">
          <div className="text-xs font-medium" style={{ color: '#D97706' }}>Visits Today</div>
          <div className="text-2xl font-bold mt-2 text-amber-600">{stats.today}</div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="card space-y-4">
        <div className="flex border-b overflow-x-auto" style={{ borderColor: 'var(--color-border)' }}>
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 text-sm font-medium border-b-2 whitespace-nowrap transition-colors`}
              style={{
                borderColor: activeTab === tab.key ? 'var(--color-emerald)' : 'transparent',
                color: activeTab === tab.key ? 'var(--color-emerald)' : 'var(--color-ink-muted)',
                fontWeight: activeTab === tab.key ? 600 : 500,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={agentFilter}
            onChange={e => setAgentFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              fontSize: '0.8125rem',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              outline: 'none',
            }}
          >
            <option value="">All Agents</option>
            {DEMO_MEMBERS.map(m => (
              <option key={m.user_id} value={m.user_id}>{m.profile?.full_name ?? 'Agent'}</option>
            ))}
          </select>

          <select
            value={propertyFilter}
            onChange={e => setPropertyFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              fontSize: '0.8125rem',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              outline: 'none',
            }}
          >
            <option value="">All Properties</option>
            {DEMO_PROPERTIES.map(p => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Visits List */}
      {filteredVisits.length === 0 ? (
        <div className="card text-center py-12">
          <CalendarIcon size={28} className="mx-auto mb-3" style={{ color: 'var(--color-ink-muted)' }} />
          <h3 className="font-semibold text-base mb-1" style={{ color: 'var(--color-ink)' }}>No site visits found</h3>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Schedule a site visit to connect buyers and tenants directly with properties.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredVisits.map(visit => {
            const isToday = visit.visit_date === todayStr
            return (
              <div
                key={visit.id}
                className="card card-hover flex flex-col justify-between p-4"
                style={{
                  borderTop: isToday ? '3px solid #D97706' : '1px solid var(--color-border)'
                }}
              >
                <div>
                  {/* Top status & date row */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                      <CalendarIcon size={14} style={{ color: 'var(--color-ink-muted)' }} />
                      <span>{formatDate(visit.visit_date)}</span>
                      <span className="text-gray-400">•</span>
                      <Clock size={14} style={{ color: 'var(--color-ink-muted)' }} />
                      <span>{visit.start_time} - {visit.end_time}</span>
                    </div>

                    <span
                      className="text-xs px-2.5 py-0.5 rounded-full font-semibold capitalize"
                      style={{
                        background:
                          visit.status === 'scheduled' ? '#EFF6FF' :
                          visit.status === 'completed' ? '#ECFDF5' :
                          visit.status === 'rescheduled' ? '#FFFBEB' : '#FEF2F2',
                        color:
                          visit.status === 'scheduled' ? '#2563EB' :
                          visit.status === 'completed' ? '#16A34A' :
                          visit.status === 'rescheduled' ? '#D97706' : '#DC2626'
                      }}
                    >
                      {VISIT_STATUS_LABELS[visit.status]}
                    </span>
                  </div>

                  {/* Property Info */}
                  <div className="flex gap-3 mb-3">
                    <img
                      src={visit.property?.images?.[0]?.url ?? 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=400'}
                      alt={visit.property?.title ?? 'Property'}
                      className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/properties/${visit.property_id}`}
                        className="text-sm font-bold truncate block hover:underline"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        {visit.property?.title ?? 'Property Visit'}
                      </Link>
                      <div className="flex items-center gap-1 text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
                        <MapPin size={12} />
                        <span className="truncate">{visit.property?.city ?? 'Location'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Client & Agent Details */}
                  <div className="space-y-1.5 p-3 rounded-lg mb-3" style={{ background: 'var(--color-ivory)' }}>
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: 'var(--color-ink-muted)' }}>Client:</span>
                      <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {visit.contact?.full_name ?? 'Client'} {visit.contact?.phone && `(${visit.contact.phone})`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: 'var(--color-ink-muted)' }}>Assigned Agent:</span>
                      <span className="font-medium" style={{ color: 'var(--color-ink)' }}>
                        {visit.agent_profile?.full_name ?? 'Agent'}
                      </span>
                    </div>
                    {visit.notes && (
                      <div className="text-xs pt-1.5 border-t italic" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-secondary)' }}>
                        "{visit.notes}"
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
                  {visit.status === 'scheduled' && (
                    <>
                      <button
                        onClick={() => updateVisitStatus(visit.id, 'completed')}
                        className="flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors"
                      >
                        <CheckCircle2 size={13} /> Completed
                      </button>
                      <button
                        onClick={() => updateVisitStatus(visit.id, 'rescheduled')}
                        className="flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors"
                      >
                        <RotateCcw size={13} /> Reschedule
                      </button>
                      <button
                        onClick={() => updateVisitStatus(visit.id, 'cancelled')}
                        className="flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 transition-colors"
                      >
                        <XCircle size={13} /> Cancel
                      </button>
                    </>
                  )}
                  {visit.status === 'rescheduled' && (
                    <button
                      onClick={() => updateVisitStatus(visit.id, 'scheduled')}
                      className="flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
                    >
                      Confirm Schedule
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Schedule Visit Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card w-full max-w-lg shadow-xl animate-scale-in" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex items-center justify-between pb-3 border-b mb-4" style={{ borderColor: 'var(--color-border)' }}>
              <h2 className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>Schedule Site Visit</h2>
              <button
                onClick={() => { setShowScheduleModal(false); setConflictWarning(null); }}
                className="p-1 rounded text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Conflict alert banner */}
            {conflictWarning && (
              <div className="flex items-start gap-2 p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-red-600" />
                <div>
                  <div className="font-bold">Schedule Conflict Detected</div>
                  <div>{conflictWarning}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleScheduleVisit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Customer / Contact *</label>
                <select
                  required
                  value={contactId}
                  onChange={e => setContactId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                >
                  {DEMO_CONTACTS.map(c => (
                    <option key={c.id} value={c.id}>{c.full_name} ({c.phone || c.email})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Property to Visit *</label>
                <select
                  required
                  value={propertyId}
                  onChange={e => setPropertyId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                >
                  {DEMO_PROPERTIES.map(p => (
                    <option key={p.id} value={p.id}>{p.title} — {p.city}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Assigned Agent *</label>
                <select
                  required
                  value={agentId}
                  onChange={e => {
                    setAgentId(e.target.value)
                    handleAgentOrTimeChange(e.target.value, visitDate, startTime, endTime)
                  }}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                >
                  {DEMO_MEMBERS.map(m => (
                    <option key={m.user_id} value={m.user_id}>{m.profile?.full_name ?? 'Agent'} ({m.role})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Date *</label>
                  <input
                    type="date"
                    required
                    value={visitDate}
                    onChange={e => {
                      setVisitDate(e.target.value)
                      handleAgentOrTimeChange(agentId, e.target.value, startTime, endTime)
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Start Time *</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={e => {
                      setStartTime(e.target.value)
                      handleAgentOrTimeChange(agentId, visitDate, e.target.value, endTime)
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>End Time *</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={e => {
                      setEndTime(e.target.value)
                      handleAgentOrTimeChange(agentId, visitDate, startTime, e.target.value)
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Visit Notes</label>
                <textarea
                  rows={3}
                  placeholder="Client requirements, keys location, special instructions..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <button
                  type="button"
                  onClick={() => { setShowScheduleModal(false); setConflictWarning(null); }}
                  className="px-4 py-2 rounded-lg text-sm border font-medium text-gray-600 hover:bg-gray-50"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ background: 'var(--color-emerald)' }}
                >
                  Schedule Visit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
