import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Plus, Search, Columns3, List, Phone, X, Loader2, AlertCircle, Briefcase,
  ArrowRight, GripVertical
} from 'lucide-react'
import { PhoneNumberInput } from '@/components/ui/PhoneNumberInput'
import {
  formatPhoneWithCountryCode, isCompletePhoneNumber, validateTenDigitPhone
} from '@/lib/phone'
import { useAuth } from '@/contexts/AuthContext'
import { leadsService, teamService, propertiesService, activityService } from '@/services'
import {
  getLeadStageClass, LEAD_STAGE_LABELS, LEAD_SOURCE_LABELS,
  PRIORITY_LABELS, formatINR, formatDate
} from '@/lib/utils'
import type {
  AgencyMember, Lead, LeadStage, LeadPriority, LeadSource, Property
} from '@/types/database.types'

const STAGES: LeadStage[] = ['new', 'contacted', 'qualified', 'site_visit', 'negotiation', 'converted', 'lost']

const STAGE_COLORS: Record<LeadStage, string> = {
  new: '#3B82F6',
  contacted: '#6366F1',
  qualified: '#D97706',
  site_visit: '#8B5CF6',
  negotiation: '#F97316',
  converted: '#10B981',
  lost: '#EF4444',
}

export function LeadsPage() {
  const { user, isDemoSandbox } = useAuth()
  const location = useLocation()

  const [view, setView] = useState<'kanban' | 'table'>('kanban')
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [leads, setLeads] = useState<Lead[]>([])
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(() => location.pathname === '/leads/new')

  // New Lead form state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [phone, setPhone] = useState('')
  const [source, setSource] = useState<LeadSource>('website')
  const [priority, setPriority] = useState<LeadPriority>('medium')
  const [budgetMin, setBudgetMin] = useState('5000000')
  const [budgetMax, setBudgetMax] = useState('15000000')
  const [propertyId, setPropertyId] = useState('')
  const [assignedAgentId, setAssignedAgentId] = useState(user?.id || '')
  const [requirements, setRequirements] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)

  useEffect(() => {
    if (location.pathname === '/leads/new') {
      setShowModal(true)
    }
  }, [location.pathname])

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [leadsData, teamData, propsData] = await Promise.all([
        leadsService.fetchLeads(),
        teamService.fetchTeamMembers(),
        propertiesService.fetchProperties(),
      ])
      setLeads(leadsData)
      setMembers(teamData)
      setProperties(propsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pipeline leads.')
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

  useEffect(() => {
    if (user?.id && !assignedAgentId) {
      setAssignedAgentId(user.id)
    }
  }, [user?.id, assignedAgentId])

  const assignableStaff = useMemo(
    () => members.filter(m => m.is_active && (m.role === 'agent' || m.role === 'admin')),
    [members]
  )

  const filtered = useMemo(() => leads.filter(l => {
    if (search && !(
      l.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (l.email ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (l.phone ?? '').includes(search)
    )) return false
    if (stageFilter && l.stage !== stageFilter) return false
    return true
  }), [leads, search, stageFilter])

  async function moveLeadToStage(leadId: string, newStage: LeadStage) {
    const previous = leads.find(l => l.id === leadId)
    if (!previous || previous.stage === newStage) return

    setError(null)
    // Optimistic UI move
    setLeads(prev => prev.map(l => (l.id === leadId ? { ...l, stage: newStage } : l)))

    try {
      const updated = await leadsService.updateLead(leadId, { stage: newStage })
      if (updated) {
        setLeads(prev => prev.map(l => (l.id === leadId ? updated : l)))
      }
      if (user?.agency?.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'lead',
          entity_id: leadId,
          action: 'stage_changed',
          description: `Moved lead "${previous.full_name}" to ${LEAD_STAGE_LABELS[newStage]}`,
        })
      }
    } catch (err) {
      // Revert optimistic move
      setLeads(prev => prev.map(l => (l.id === leadId ? previous : l)))
      setError(err instanceof Error ? err.message : 'Unable to update lead stage.')
    }
  }

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault()
    setModalError(null)
    if (fullName.trim().length < 2) {
      setModalError('Please enter the prospect’s full name (at least 2 characters).')
      return
    }

    const phoneError = validateTenDigitPhone(phone, true)
    if (phoneError) {
      setModalError(phoneError)
      return
    }

    const formattedPhone = formatPhoneWithCountryCode(countryCode, phone)
    if (!formattedPhone) {
      setModalError('Please enter a valid 10-digit mobile number.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      const created = await leadsService.createLead({
        agency_id: user?.agency?.id,
        full_name: fullName.trim(),
        email: email.trim() || undefined,
        phone: formattedPhone,
        stage: 'new',
        source,
        priority,
        budget_min: Number(budgetMin) || undefined,
        budget_max: Number(budgetMax) || undefined,
        property_id: propertyId || undefined,
        assigned_agent_id: assignedAgentId || user?.id || undefined,
        notes: requirements.trim() || 'Residential inquiry via agency CRM',
      })

      setLeads(prev => [created, ...prev])
      if (user?.agency?.id && created.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'lead',
          entity_id: created.id,
          action: 'created',
          description: `Registered new prospect "${created.full_name}"`,
        })
      }

      setFullName('')
      setEmail('')
      setCountryCode('+91')
      setPhone('')
      setPropertyId('')
      setRequirements('')
      setModalError(null)
      setShowModal(false)
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to register lead.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fade-in space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Sales Pipeline & Leads</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              {filtered.length} Active Prospects
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Track inquiries, manage stage progression, and monitor lead conversion velocity.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg"
        >
          <Plus size={16} /> Register New Lead
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="card p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input
              type="text"
              placeholder="Search by prospect name, email, or phone…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="luxury-input text-xs"
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>

          <select
            value={stageFilter}
            onChange={e => setStageFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Pipeline Stages</option>
            {STAGES.map(s => (
              <option key={s} value={s}>{LEAD_STAGE_LABELS[s]}</option>
            ))}
          </select>

          {/* Kanban / Table Toggle */}
          <div className="flex items-center gap-1 border rounded-lg p-0.5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-elevated)' }}>
            <button
              onClick={() => setView('kanban')}
              className={`p-1.5 rounded transition-colors ${
                view === 'kanban' ? 'bg-[#168568] text-white' : 'opacity-70 hover:opacity-100'
              }`}
              style={{ color: view === 'kanban' ? '#FFFFFF' : 'var(--color-ink)' }}
              title="Kanban Board view"
              aria-label="Kanban Board view"
            >
              <Columns3 size={15} />
            </button>
            <button
              onClick={() => setView('table')}
              className={`p-1.5 rounded transition-colors ${
                view === 'table' ? 'bg-[#168568] text-white' : 'opacity-70 hover:opacity-100'
              }`}
              style={{ color: view === 'table' ? '#FFFFFF' : 'var(--color-ink)' }}
              title="Table view"
              aria-label="Table view"
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
          <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading sales pipeline…
        </div>
      ) : leads.length === 0 && view === 'table' ? (
        <div className="empty-state card">
          <div className="empty-state-icon">
            <Briefcase size={26} />
          </div>
          <div className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>No leads registered yet</div>
          <p className="text-xs max-w-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Capture your agency’s first prospective buyer or tenant inquiry to track pipeline conversions.
          </p>
          <button onClick={() => setShowModal(true)} className="btn-primary text-xs px-4 py-2 font-semibold inline-flex items-center gap-1.5">
            <Plus size={14} /> Register First Lead
          </button>
        </div>
      ) : view === 'kanban' ? (
        <LuxuryKanbanBoard leads={filtered} onMoveStage={moveLeadToStage} />
      ) : (
        <LuxuryLeadsTable leads={filtered} />
      )}

      {/* Register New Lead Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div>
                <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Register New Lead Prospect</h3>
                <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Capture client requirements and add to the sales pipeline.</p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-[var(--color-surface-hover)]"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Prospect Full Name *</label>
                  <input
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="e.g. Anand Mahindra"
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Mobile Number *</label>
                  <PhoneNumberInput
                    countryCode={countryCode}
                    onCountryCodeChange={setCountryCode}
                    mobileNumber={phone}
                    onMobileNumberChange={val => {
                      setPhone(val)
                      if (modalError) setModalError(null)
                    }}
                    disabled={isSubmitting}
                    required
                    compact
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="client@domain.com"
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Lead Source</label>
                  <select
                    value={source}
                    onChange={e => setSource(e.target.value as LeadSource)}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    <option value="website">Website Inquiry</option>
                    <option value="referral">Referral / Client</option>
                    <option value="walk_in">Walk-in Office</option>
                    <option value="portal">Property Portal</option>
                    <option value="social_media">Social Media</option>
                    <option value="other">Other Channel</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value as LeadPriority)}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent / Hot Lead</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Min Budget (INR)</label>
                  <input
                    type="number"
                    value={budgetMin}
                    onChange={e => setBudgetMin(e.target.value)}
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Max Budget (INR)</label>
                  <input
                    type="number"
                    value={budgetMax}
                    onChange={e => setBudgetMax(e.target.value)}
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                {properties.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Interested Property (Optional)</label>
                    <select
                      value={propertyId}
                      onChange={e => setPropertyId(e.target.value)}
                      className="luxury-select text-xs w-full"
                      disabled={isSubmitting}
                    >
                      <option value="">General Requirement</option>
                      {properties.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.ref_id} — {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Assigned Broker</label>
                  <select
                    value={assignedAgentId}
                    onChange={e => setAssignedAgentId(e.target.value)}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    <option value="">Assign to me</option>
                    {assignableStaff.map(m => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.profile?.full_name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Specific Requirements</label>
                  <textarea
                    rows={2}
                    value={requirements}
                    onChange={e => setRequirements(e.target.value)}
                    placeholder="Preferred localities, square footage, ready-to-move status…"
                    className="luxury-input text-xs resize-none"
                    disabled={isSubmitting}
                  />
                </div>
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
                  {isSubmitting ? 'Saving…' : 'Add to Pipeline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function LuxuryKanbanBoard({
  leads,
  onMoveStage
}: {
  leads: Lead[]
  onMoveStage: (id: string, stage: LeadStage) => void
}) {
  const navigate = useNavigate()
  const didDragRef = useRef(false)
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null)

  function handleDragStart(e: React.DragEvent, leadId: string) {
    didDragRef.current = true
    e.dataTransfer.setData('leadId', leadId)
    setDragging(leadId)
  }

  function handleDrop(e: React.DragEvent, stage: LeadStage) {
    e.preventDefault()
    const id = e.dataTransfer.getData('leadId')
    if (id) onMoveStage(id, stage)
    setDragging(null)
    setDragOverStage(null)
  }

  return (
    <div className="kanban-board overflow-x-auto pb-4">
      {STAGES.map(stage => {
        const stageLeads = leads.filter(l => l.stage === stage)
        const isTarget = dragOverStage === stage
        const color = STAGE_COLORS[stage]

        return (
          <div
            key={stage}
            className="kanban-column flex-shrink-0"
            onDragOver={e => {
              e.preventDefault()
              setDragOverStage(stage)
            }}
            onDragLeave={() => setDragOverStage(null)}
            onDrop={e => handleDrop(e, stage)}
            style={{
              borderColor: isTarget ? color : 'var(--color-border)',
              borderWidth: isTarget ? 2 : 1,
            }}
          >
            {/* Column Header */}
            <div
              className="kanban-column-header justify-between"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                <span className="font-bold text-xs uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>
                  {LEAD_STAGE_LABELS[stage]}
                </span>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}>
                {stageLeads.length}
              </span>
            </div>

            {/* Column Body Cards */}
            <div className="kanban-column-body">
              {stageLeads.map(lead => {
                const completePhone = isCompletePhoneNumber(lead.phone)
                return (
                  <div
                    key={lead.id}
                    role="button"
                    tabIndex={0}
                    className="kanban-card space-y-2.5 group"
                    draggable
                    onDragStart={e => handleDragStart(e, lead.id)}
                    onDragEnd={() => {
                      setDragging(null)
                      setDragOverStage(null)
                      setTimeout(() => {
                        didDragRef.current = false
                      }, 0)
                    }}
                    onClick={() => {
                      if (!didDragRef.current) {
                        navigate(`/leads/${lead.id}`)
                      }
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        navigate(`/leads/${lead.id}`)
                      }
                    }}
                    style={{
                      opacity: dragging === lead.id ? 0.4 : 1,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="font-bold text-xs group-hover:text-emerald-400 transition-colors block truncate"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        {lead.full_name}
                      </span>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span
                          className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded"
                          style={{
                            backgroundColor: lead.priority === 'urgent' || lead.priority === 'high'
                              ? 'rgba(239, 68, 68, 0.2)'
                              : 'rgba(245, 158, 11, 0.2)',
                            color: lead.priority === 'urgent' || lead.priority === 'high'
                              ? '#EF4444'
                              : '#F59E0B',
                          }}
                        >
                          {PRIORITY_LABELS[lead.priority]}
                        </span>
                        <span
                          className="kanban-drag-handle p-0.5 rounded opacity-45 hover:opacity-100"
                          title="Drag card to change stage"
                          style={{ color: 'var(--color-ink-muted)' }}
                          onClick={e => e.stopPropagation()}
                        >
                          <GripVertical size={12} />
                        </span>
                      </div>
                    </div>

                    {lead.phone && (
                      <div
                        className="flex items-center gap-1.5 text-[11px]"
                        style={{ color: completePhone ? 'var(--color-ink-muted)' : '#F59E0B' }}
                      >
                        <Phone size={11} />
                        <span>
                          {completePhone ? lead.phone : `${lead.phone} · Add mobile number`}
                        </span>
                      </div>
                    )}

                    {lead.budget_max && (
                      <div className="text-xs font-semibold" style={{ color: 'var(--color-champagne)' }}>
                        Budget: {formatINR(lead.budget_max)}
                      </div>
                    )}

                    {lead.property && (
                      <div className="text-[11px] truncate px-2 py-1 rounded border" style={{ color: 'var(--color-ink-secondary)', backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
                        🎯 {lead.property.title}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t text-[10px]" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}>
                      <span className="truncate">{LEAD_SOURCE_LABELS[lead.source]}</span>
                      <span className="font-semibold text-emerald-500 inline-flex items-center gap-1 flex-shrink-0">
                        Open Details <ArrowRight size={10} />
                      </span>
                    </div>
                  </div>
                )
              })}

              {stageLeads.length === 0 && (
                <div className="text-center py-8 text-xs border border-dashed rounded-lg" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}>
                  Drag leads here
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function LuxuryLeadsTable({ leads }: { leads: Lead[] }) {
  const navigate = useNavigate()

  return (
    <div className="table-container">
      <table className="luxury-table">
        <thead>
          <tr>
            <th>Prospect</th>
            <th>Contact Phone</th>
            <th>Channel</th>
            <th>Budget Limit</th>
            <th>Current Stage</th>
            <th>Priority</th>
            <th>Assigned Agent</th>
            <th>Next Follow-up</th>
          </tr>
        </thead>
        <tbody>
          {leads.map(l => (
            <tr
              key={l.id}
              onClick={() => navigate(`/leads/${l.id}`)}
              className="cursor-pointer"
            >
              <td>
                <Link
                  to={`/leads/${l.id}`}
                  onClick={e => e.stopPropagation()}
                  className="font-semibold hover:text-emerald-500 transition-colors block"
                  style={{ color: 'var(--color-ink)' }}
                >
                  {l.full_name}
                </Link>
                {l.email && <span className="text-[11px] block" style={{ color: 'var(--color-ink-muted)' }}>{l.email}</span>}
              </td>
              <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{l.phone || '—'}</td>
              <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{LEAD_SOURCE_LABELS[l.source]}</td>
              <td className="font-bold text-xs" style={{ color: 'var(--color-champagne)' }}>
                {l.budget_max ? formatINR(l.budget_max) : '—'}
              </td>
              <td>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${getLeadStageClass(l.stage)}`}>
                  {LEAD_STAGE_LABELS[l.stage]}
                </span>
              </td>
              <td>
                <span
                  className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: l.priority === 'urgent' || l.priority === 'high'
                      ? 'rgba(239, 68, 68, 0.2)'
                      : 'rgba(245, 158, 11, 0.2)',
                    color: l.priority === 'urgent' || l.priority === 'high'
                      ? '#EF4444'
                      : '#F59E0B',
                  }}
                >
                  {PRIORITY_LABELS[l.priority]}
                </span>
              </td>
              <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{l.assigned_agent?.full_name || '—'}</td>
              <td className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                {l.next_follow_up ? formatDate(l.next_follow_up) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
