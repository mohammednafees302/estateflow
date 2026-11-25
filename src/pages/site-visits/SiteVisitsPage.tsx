import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, Calendar as CalendarIcon, Clock, User,
  CheckCircle2, XCircle, AlertCircle, X, Loader2
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import {
  visitsService, teamService, propertiesService, contactsService, activityService
} from '@/services'
import { formatDate, VISIT_STATUS_LABELS } from '@/lib/utils'
import type {
  AgencyMember, Contact, Property, SiteVisit, VisitStatus
} from '@/types/database.types'

const STATUS_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All Appointments' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'completed', label: 'Completed' },
  { key: 'rescheduled', label: 'Rescheduled' },
  { key: 'cancelled', label: 'Cancelled' },
]

export function SiteVisitsPage() {
  const { user, isDemoSandbox } = useAuth()

  const [visits, setVisits] = useState<SiteVisit[]>([])
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState('all')
  const [agentFilter, setAgentFilter] = useState('')
  const [propertyFilter, setPropertyFilter] = useState('')
  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [conflictWarning, setConflictWarning] = useState<string | null>(null)

  // Schedule modal form state
  const [contactId, setContactId] = useState('')
  const [propertyId, setPropertyId] = useState('')
  const [agentId, setAgentId] = useState(user?.id || '')
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().split('T')[0])
  const [startTime, setStartTime] = useState('11:00')
  const [endTime, setEndTime] = useState('12:30')
  const [notes, setNotes] = useState('')

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [visitsData, teamData, propsData, contactsData] = await Promise.all([
        visitsService.fetchVisits(),
        teamService.fetchTeamMembers(),
        propertiesService.fetchProperties(),
        contactsService.fetchContacts(),
      ])
      setVisits(visitsData)
      setMembers(teamData)
      setProperties(propsData)
      setContacts(contactsData)

      setPropertyId(prev => prev || propsData[0]?.id || '')
      setContactId(prev => prev || contactsData[0]?.id || '')
      setAgentId(prev => prev || teamData[0]?.user_id || user?.id || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load site visits.')
    } finally {
      setIsLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    loadData()
    function handleSync() {
      if (isDemoSandbox) loadData()
    }
    window.addEventListener('estateflow_demo_sync', handleSync)
    return () => window.removeEventListener('estateflow_demo_sync', handleSync)
  }, [isDemoSandbox, loadData])

  const filteredVisits = useMemo(() => {
    return visits.filter(v => {
      if (activeTab !== 'all' && v.status !== activeTab) return false
      if (agentFilter && v.agent_id !== agentFilter) return false
      if (propertyFilter && v.property_id !== propertyFilter) return false
      return true
    })
  }, [visits, activeTab, agentFilter, propertyFilter])

  function checkAgentConflict(selectedAgent: string, date: string, start: string, end: string) {
    return visits.find(v => {
      if (v.agent_id !== selectedAgent || v.visit_date !== date) return false
      if (v.status === 'cancelled') return false
      const vEnd = v.end_time || '23:59'
      return start < vEnd && end > v.start_time
    })
  }

  function handleAgentOrTimeChange(newAgent: string, newDate: string, newStart: string, newEnd: string) {
    const conflict = checkAgentConflict(newAgent, newDate, newStart, newEnd)
    if (conflict) {
      const agentName = members.find(m => m.user_id === newAgent)?.profile?.full_name || 'Agent'
      setConflictWarning(
        `Conflict Alert: ${agentName} already has an inspection scheduled on ${formatDate(newDate)} between ${conflict.start_time} - ${conflict.end_time || 'later'}.`
      )
    } else {
      setConflictWarning(null)
    }
  }

  async function handleScheduleVisit(e: React.FormEvent) {
    e.preventDefault()
    if (!contactId || !propertyId || !agentId || !visitDate || !startTime || !endTime) return

    setIsSubmitting(true)
    setError(null)

    try {
      const created = await visitsService.createVisit({
        agency_id: user?.agency?.id,
        property_id: propertyId,
        contact_id: contactId,
        agent_id: agentId,
        visit_date: visitDate,
        start_time: startTime,
        end_time: endTime,
        status: 'scheduled',
        notes: notes.trim() || undefined,
      })

      setVisits(prev => [...prev, created])
      if (user?.agency?.id && created.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'site_visit',
          entity_id: created.id,
          action: 'scheduled',
          description: `Scheduled property inspection on ${visitDate} at ${startTime}`,
        })
      }

      setShowScheduleModal(false)
      setNotes('')
      setConflictWarning(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule inspection.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function updateVisitStatus(visitId: string, status: VisitStatus) {
    const prevVisit = visits.find(v => v.id === visitId)
    if (!prevVisit) return

    setError(null)
    setVisits(prev => prev.map(v => (v.id === visitId ? { ...v, status } : v)))

    try {
      const updated = await visitsService.updateVisit(visitId, { status })
      if (updated) {
        setVisits(prev => prev.map(v => (v.id === visitId ? updated : v)))
      }
      if (user?.agency?.id && status === 'completed') {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'site_visit',
          entity_id: visitId,
          action: 'completed',
          description: `Completed site visit for ${prevVisit.property?.title || 'property'}`,
        })
      }
    } catch (err) {
      setVisits(prev => prev.map(v => (v.id === visitId ? prevVisit : v)))
      setError(err instanceof Error ? err.message : 'Unable to update visit status.')
    }
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Property Site Visits</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              {visits.length} Appointments
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Coordinate physical walk-throughs, manage agent schedules, and avoid overlapping appointments.
          </p>
        </div>

        <button
          onClick={() => setShowScheduleModal(true)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg"
        >
          <Plus size={16} /> Schedule Inspection
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs & Filters */}
      <div className="card p-4 space-y-4">
        <div className="flex border-b overflow-x-auto gap-2" style={{ borderColor: 'var(--color-border)' }}>
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? 'border-[#168568] text-emerald-500'
                  : 'border-transparent hover:text-emerald-500'
              }`}
              style={{ color: activeTab === tab.key ? '#10B981' : 'var(--color-ink-muted)' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={agentFilter}
            onChange={e => setAgentFilter(e.target.value)}
            className="luxury-select text-xs min-w-[180px]"
          >
            <option value="">All Showing Agents</option>
            {members.map(m => (
              <option key={m.user_id} value={m.user_id}>
                {m.profile?.full_name}
              </option>
            ))}
          </select>

          <select
            value={propertyFilter}
            onChange={e => setPropertyFilter(e.target.value)}
            className="luxury-select text-xs min-w-[220px]"
          >
            <option value="">All Properties</option>
            {properties.map(p => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Visits List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading inspection schedule…
          </div>
        ) : filteredVisits.length === 0 ? (
          <div className="empty-state card">
            <div className="empty-state-icon">
              <CalendarIcon size={26} />
            </div>
            <div className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>
              {visits.length === 0 ? 'No site visits scheduled yet' : 'No site inspections found'}
            </div>
            <p className="text-xs max-w-sm" style={{ color: 'var(--color-ink-muted)' }}>
              {visits.length === 0
                ? 'Book an upcoming walk-through for your client and showing agent with conflict alerts.'
                : 'No site inspections found matching the current filters.'}
            </p>
            {visits.length === 0 && (
              <button onClick={() => setShowScheduleModal(true)} className="btn-primary text-xs px-4 py-2 font-semibold inline-flex items-center gap-1.5">
                <Plus size={14} /> Schedule First Inspection
              </button>
            )}
          </div>
        ) : (
          filteredVisits.map(visit => {
            const agent = visit.agent_profile || visit.agent
            const parsedDate = new Date(`${visit.visit_date}T00:00:00`)

            return (
              <div
                key={visit.id}
                className="card card-hover p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    className="w-14 h-14 rounded-xl flex flex-col items-center justify-center flex-shrink-0 border"
                    style={{
                      backgroundColor: 'rgba(22, 133, 104, 0.15)',
                      borderColor: 'rgba(22, 133, 104, 0.35)',
                    }}
                  >
                    <span className="text-[10px] uppercase font-bold text-emerald-500">
                      {parsedDate.toLocaleString('en-IN', { month: 'short' })}
                    </span>
                    <span className="text-lg font-bold leading-none" style={{ color: 'var(--color-ink)' }}>
                      {parsedDate.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={`/properties/${visit.property_id}`}
                        className="text-xs font-bold hover:text-emerald-500 transition-colors truncate"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        {visit.property?.title || 'Property Inspection'}
                      </Link>
                      <span
                        className="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: visit.status === 'completed'
                            ? 'rgba(16, 185, 129, 0.2)'
                            : visit.status === 'cancelled'
                            ? 'rgba(239, 68, 68, 0.2)'
                            : 'rgba(59, 130, 246, 0.2)',
                          color: visit.status === 'completed'
                            ? '#10B981'
                            : visit.status === 'cancelled'
                            ? '#EF4444'
                            : '#3B82F6',
                        }}
                      >
                        {VISIT_STATUS_LABELS[visit.status]}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs flex-wrap" style={{ color: 'var(--color-ink-secondary)' }}>
                      <span className="flex items-center gap-1.5 text-emerald-500 font-semibold">
                        <Clock size={12} /> {visit.start_time} - {visit.end_time || 'Done'}
                      </span>
                      {visit.contact && (
                        <span className="flex items-center gap-1" style={{ color: 'var(--color-ink-muted)' }}>
                          <User size={12} /> {visit.contact.full_name}
                        </span>
                      )}
                      {agent && (
                        <span style={{ color: 'var(--color-ink-muted)' }}>
                          Showing Agent: <strong style={{ color: 'var(--color-ink)' }}>{agent.full_name}</strong>
                        </span>
                      )}
                    </div>

                    {visit.notes && (
                      <p className="text-xs italic px-2.5 py-1 rounded border mt-1" style={{ color: 'var(--color-ink-muted)', backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
                        "{visit.notes}"
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center flex-shrink-0">
                  {visit.status === 'scheduled' && (
                    <>
                      <button
                        onClick={() => updateVisitStatus(visit.id, 'completed')}
                        className="btn-secondary text-[11px] px-2.5 py-1.5 text-emerald-500 hover:bg-emerald-500/10 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 size={13} /> Complete
                      </button>
                      <button
                        onClick={() => updateVisitStatus(visit.id, 'cancelled')}
                        className="btn-secondary text-[11px] px-2.5 py-1.5 text-red-500 hover:bg-red-500/10 inline-flex items-center gap-1"
                      >
                        <XCircle size={13} /> Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Schedule Inspection Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Schedule Showing Appointment</h3>
              <button
                onClick={() => {
                  setShowScheduleModal(false)
                  setConflictWarning(null)
                }}
                className="hover:opacity-100"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                <X size={18} />
              </button>
            </div>

            {conflictWarning && (
              <div className="p-3 rounded-xl border text-xs bg-amber-500/10 border-amber-500/30 text-amber-300 flex items-start gap-2">
                <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-amber-400" />
                <span>{conflictWarning}</span>
              </div>
            )}

            {properties.length === 0 || contacts.length === 0 ? (
              <div className="p-4 rounded-xl border text-xs space-y-3" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
                <p style={{ color: 'var(--color-ink-secondary)' }}>
                  To schedule a site visit, you need at least one <strong>Property</strong> and one <strong>Client Contact</strong> in your agency workspace.
                </p>
                <div className="flex flex-wrap gap-2">
                  {properties.length === 0 && (
                    <Link to="/properties/new" className="btn-primary text-xs px-3 py-1.5">
                      + Add Property
                    </Link>
                  )}
                  {contacts.length === 0 && (
                    <Link to="/contacts/new" className="btn-secondary text-xs px-3 py-1.5">
                      + Add Contact
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleScheduleVisit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Property *</label>
                  <select
                    required
                    value={propertyId}
                    onChange={e => setPropertyId(e.target.value)}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    {properties.map(p => (
                      <option key={p.id} value={p.id}>{p.title} ({p.ref_id})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Prospective Buyer *</label>
                  <select
                    required
                    value={contactId}
                    onChange={e => setContactId(e.target.value)}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    {contacts.map(c => (
                      <option key={c.id} value={c.id}>{c.full_name} ({c.phone || c.email || c.category})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Assigned Showing Agent *</label>
                  <select
                    required
                    value={agentId}
                    onChange={e => {
                      setAgentId(e.target.value)
                      handleAgentOrTimeChange(e.target.value, visitDate, startTime, endTime)
                    }}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    {members.filter(m => m.is_active).map(m => (
                      <option key={m.user_id} value={m.user_id}>{m.profile?.full_name} ({m.role})</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Date *</label>
                    <input
                      type="date"
                      required
                      value={visitDate}
                      onChange={e => {
                        setVisitDate(e.target.value)
                        handleAgentOrTimeChange(agentId, e.target.value, startTime, endTime)
                      }}
                      className="luxury-input text-xs"
                      disabled={isSubmitting}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Start Time *</label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={e => {
                        setStartTime(e.target.value)
                        handleAgentOrTimeChange(agentId, visitDate, e.target.value, endTime)
                      }}
                      className="luxury-input text-xs"
                      disabled={isSubmitting}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>End Time *</label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={e => {
                        setEndTime(e.target.value)
                        handleAgentOrTimeChange(agentId, visitDate, startTime, e.target.value)
                      }}
                      className="luxury-input text-xs"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Special Instructions / Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="e.g. Buyer bringing personal civil engineer to verify column foundations…"
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(false)}
                    className="btn-secondary text-xs px-3.5 py-2"
                    disabled={isSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary text-xs px-5 py-2 font-semibold inline-flex items-center gap-1.5"
                  >
                    {isSubmitting && <Loader2 size={12} className="animate-spin" />}
                    {isSubmitting ? 'Scheduling…' : 'Confirm Appointment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
