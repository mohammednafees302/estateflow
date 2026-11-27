import React, { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Edit2, Phone, Mail, MapPin, Calendar, MessageSquare,
  Send, Loader2, AlertCircle, Trash2, X
} from 'lucide-react'
import { leadsService, teamService, activityService } from '@/services'
import { useAuth } from '@/contexts/AuthContext'
import { PhoneNumberInput } from '@/components/ui/PhoneNumberInput'
import {
  formatPhoneWithCountryCode, isCompletePhoneNumber, splitPhoneNumber, validateTenDigitPhone
} from '@/lib/phone'
import {
  getLeadStageClass, LEAD_STAGE_LABELS, LEAD_SOURCE_LABELS,
  PRIORITY_LABELS, PROPERTY_CATEGORY_LABELS, formatINR, formatDate, formatRelativeTime
} from '@/lib/utils'
import type { AgencyMember, Lead, LeadPriority, LeadStage } from '@/types/database.types'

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
  const navigate = useNavigate()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [currentLead, setCurrentLead] = useState<Lead | undefined>(undefined)
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmittingNote, setIsSubmittingNote] = useState(false)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState('')

  // Edit form fields
  const [editName, setEditName] = useState('')
  const [editCountryCode, setEditCountryCode] = useState('+91')
  const [editPhone, setEditPhone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editPriority, setEditPriority] = useState<LeadPriority>('medium')
  const [editBudgetMax, setEditBudgetMax] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editAgentId, setEditAgentId] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const loadLead = useCallback(async () => {
    if (!id) {
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const [leadData, teamData] = await Promise.all([
        leadsService.fetchLeadById(id),
        teamService.fetchTeamMembers(),
      ])
      setCurrentLead(leadData)
      setMembers(teamData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load prospect details.')
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadLead()
  }, [loadLead])

  function openEditModal() {
    if (!currentLead) return
    const parsedPhone = splitPhoneNumber(currentLead.phone)
    setEditName(currentLead.full_name)
    setEditCountryCode(parsedPhone.countryCode)
    setEditPhone(parsedPhone.nationalDigits)
    setEditEmail(currentLead.email || '')
    setEditPriority(currentLead.priority)
    setEditBudgetMax(currentLead.budget_max ? String(currentLead.budget_max) : '')
    setEditLocation(currentLead.preferred_location || '')
    setEditAgentId(currentLead.assigned_agent_id || '')
    setEditNotes(currentLead.notes || '')
    setEditError(null)
    setShowEditModal(true)
  }

  if (isLoading) {
    return (
      <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading prospect dossier…
      </div>
    )
  }

  if (!currentLead) {
    return (
      <div className="empty-state card my-12">
        <h2 className="text-lg font-bold" style={{ color: 'var(--color-ink)' }}>Prospect Not Found</h2>
        <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>The lead record you requested could not be located.</p>
        <Link to="/leads" className="btn-primary text-xs mt-3">
          ← Back to Pipeline
        </Link>
      </div>
    )
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (!note.trim() || !id || !currentLead) return
    setIsSubmittingNote(true)
    setError(null)
    try {
      const newNote = await leadsService.addLeadNote(id, note.trim(), user?.profile?.full_name || 'Agent')
      if (newNote) {
        setCurrentLead(prev =>
          prev ? { ...prev, lead_notes: [newNote, ...(prev.lead_notes || [])] } : prev
        )
      }
      if (user?.agency?.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'lead',
          entity_id: id,
          action: 'note_added',
          description: `Added follow-up note on lead "${currentLead.full_name}"`,
        })
      }
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save note.')
    } finally {
      setIsSubmittingNote(false)
    }
  }

  async function advanceStage(newStage: LeadStage) {
    if (!id || !currentLead || currentLead.stage === newStage) return
    setError(null)
    try {
      const updated = await leadsService.updateLead(id, { stage: newStage })
      if (updated) {
        setCurrentLead(updated)
      }
      if (user?.agency?.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'lead',
          entity_id: id,
          action: 'stage_changed',
          description: `Moved lead "${currentLead.full_name}" to ${LEAD_STAGE_LABELS[newStage]}`,
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update stage.')
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault()
    setEditError(null)
    if (!id || editName.trim().length < 2) {
      setEditError('Please enter a valid prospect full name.')
      return
    }
    const phoneErr = validateTenDigitPhone(editPhone, true)
    if (phoneErr) {
      setEditError(phoneErr)
      return
    }
    const formattedPhone = formatPhoneWithCountryCode(editCountryCode, editPhone)
    if (!formattedPhone) {
      setEditError('Please enter a valid 10-digit mobile number.')
      return
    }

    setIsSavingEdit(true)
    setError(null)
    try {
      const updated = await leadsService.updateLead(id, {
        full_name: editName.trim(),
        phone: formattedPhone,
        email: editEmail.trim() || undefined,
        priority: editPriority,
        budget_max: editBudgetMax ? Number(editBudgetMax) : undefined,
        preferred_location: editLocation.trim() || undefined,
        assigned_agent_id: editAgentId || undefined,
        notes: editNotes.trim() || undefined,
      })
      if (updated) setCurrentLead(updated)
      setShowEditModal(false)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update lead details.')
    } finally {
      setIsSavingEdit(false)
    }
  }

  async function handleDeleteLead() {
    if (!id) return
    setError(null)
    try {
      await leadsService.deleteLead(id)
      navigate('/leads')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete lead.')
    }
  }

  const stageIndex = STAGES.findIndex(s => s.key === currentLead.stage)
  const leadNotes = currentLead.lead_notes || []

  return (
    <div className="fade-in space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Link to="/leads" className="hover:text-emerald-500 flex items-center gap-1 transition-colors">
          <ArrowLeft size={13} /> Pipeline
        </Link>
        <span>/</span>
        <span className="font-semibold" style={{ color: 'var(--color-ink-secondary)' }}>{currentLead.full_name}</span>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>{currentLead.full_name}</h1>
            <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${getLeadStageClass(currentLead.stage)}`}>
              {LEAD_STAGE_LABELS[currentLead.stage]}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Inquiry via {LEAD_SOURCE_LABELS[currentLead.source]}</span>
            <span>·</span>
            <span>Registered {formatDate(currentLead.created_at)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={currentLead.stage}
            onChange={e => advanceStage(e.target.value as LeadStage)}
            className="luxury-select text-xs font-semibold"
          >
            {STAGES.map(s => (
              <option key={s.key} value={s.key}>Move to: {s.label}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={openEditModal}
            className="btn-secondary text-xs px-3.5 py-2 font-semibold inline-flex items-center gap-1.5"
          >
            <Edit2 size={14} /> Edit Lead
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={handleDeleteLead}
              className="btn-secondary text-xs px-3 py-2 font-semibold text-red-500 border-red-500/20 hover:bg-red-500/10"
              title="Delete Lead (Admin Only)"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Pipeline Stage Progress Bar */}
      <div className="card p-5">
        <div className="text-[11px] font-bold uppercase tracking-wider mb-4" style={{ color: 'var(--color-ink-muted)' }}>
          Pipeline Progression
        </div>
        <div className="flex items-center justify-between gap-1 overflow-x-auto pb-2">
          {STAGES.map((s, idx) => {
            const isCompleted = idx < stageIndex
            const isCurrent = idx === stageIndex
            return (
              <React.Fragment key={s.key}>
                <div
                  onClick={() => advanceStage(s.key)}
                  className="flex flex-col items-center gap-1.5 cursor-pointer flex-shrink-0 group"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isCurrent
                        ? 'bg-[#168568] text-white shadow-lg ring-4 ring-[#168568]/20 scale-110'
                        : isCompleted
                        ? 'bg-[#10B981] text-white'
                        : 'border group-hover:border-[#168568]'
                    }`}
                    style={{
                      backgroundColor: !isCurrent && !isCompleted ? 'var(--color-surface-elevated)' : undefined,
                      borderColor: !isCurrent && !isCompleted ? 'var(--color-border)' : undefined,
                      color: !isCurrent && !isCompleted ? 'var(--color-ink-muted)' : undefined,
                    }}
                  >
                    {isCompleted ? '✓' : idx + 1}
                  </div>
                  <span
                    className="text-[11px] font-semibold transition-colors"
                    style={{
                      color: isCurrent ? '#10B981' : isCompleted ? 'var(--color-ink-secondary)' : 'var(--color-ink-muted)',
                    }}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < STAGES.length - 1 && (
                  <div
                    className="flex-1 h-0.5 mx-1 mb-5 rounded transition-all min-w-[20px]"
                    style={{
                      backgroundColor: idx < stageIndex ? '#10B981' : 'var(--color-border)',
                    }}
                  />
                )}
              </React.Fragment>
            )
          })}
        </div>
      </div>

      {/* Main Grid: Notes, Timeline & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Internal Communication Notes */}
          <div className="card space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-emerald-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Agent Follow-up Notes</h3>
            </div>

            <form onSubmit={addNote} className="flex gap-2">
              <input
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Log discussion notes, buyer feedback, or bank loan updates…"
                className="luxury-input text-xs flex-1"
                disabled={isSubmittingNote}
              />
              <button
                type="submit"
                disabled={!note.trim() || isSubmittingNote}
                className="btn-primary px-3 text-xs"
              >
                {isSubmittingNote ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              </button>
            </form>

            <div className="space-y-3 pt-2">
              {leadNotes.map((n, i) => (
                <div
                  key={n.id || i}
                  className="p-3.5 rounded-xl border"
                  style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold mb-1" style={{ color: 'var(--color-ink-muted)' }}>
                    <span className="text-emerald-500 font-semibold">{n.author?.full_name || 'Agent'}</span>
                    <span>{n.created_at ? formatRelativeTime(n.created_at) : 'Recent'}</span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink)' }}>{n.content}</p>
                </div>
              ))}

              {currentLead.notes && (
                <div className="p-3.5 rounded-xl border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
                  <div className="flex items-center justify-between text-[11px] font-semibold mb-1" style={{ color: 'var(--color-ink-muted)' }}>
                    <span>Initial Inquiry Notes</span>
                    <span>{formatDate(currentLead.created_at)}</span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-secondary)' }}>{currentLead.notes}</p>
                </div>
              )}

              {leadNotes.length === 0 && !currentLead.notes && (
                <p className="text-xs italic py-2" style={{ color: 'var(--color-ink-muted)' }}>No follow-up notes recorded yet.</p>
              )}
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="card space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Prospect Timeline</h3>
            <div className="space-y-4 border-l-2 ml-3 pl-4" style={{ borderColor: 'var(--color-border)' }}>
              <div className="relative">
                <div className="absolute -left-[23px] top-0 w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_0_4px_var(--color-surface)]" />
                <div className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>Stage changed to {LEAD_STAGE_LABELS[currentLead.stage]}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{formatRelativeTime(currentLead.updated_at)}</div>
              </div>

              <div className="relative">
                <div className="absolute -left-[23px] top-0 w-3 h-3 rounded-full shadow-[0_0_0_4px_var(--color-surface)]" style={{ backgroundColor: 'var(--color-champagne)' }} />
                <div className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>Lead registered through {LEAD_SOURCE_LABELS[currentLead.source]}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{formatDate(currentLead.created_at)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col */}
        <div className="space-y-6">
          <div className="card p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Contact Details</h3>
            <div className="space-y-3 text-xs">
              {currentLead.phone ? (
                isCompletePhoneNumber(currentLead.phone) ? (
                  <div className="flex items-center gap-2.5" style={{ color: 'var(--color-ink-secondary)' }}>
                    <Phone size={15} className="text-emerald-500 flex-shrink-0" />
                    <a href={`tel:${currentLead.phone}`} className="hover:text-emerald-500 font-semibold">
                      {currentLead.phone}
                    </a>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Phone size={13} /> {currentLead.phone} (incomplete)
                    </span>
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="text-[11px] font-bold underline hover:text-amber-300"
                    >
                      Add mobile
                    </button>
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="text-xs font-semibold text-emerald-500 hover:underline flex items-center gap-1.5"
                >
                  <Phone size={13} /> Add mobile number
                </button>
              )}
              {currentLead.email && (
                <div className="flex items-center gap-2.5" style={{ color: 'var(--color-ink-secondary)' }}>
                  <Mail size={15} className="text-emerald-500 flex-shrink-0" />
                  <a href={`mailto:${currentLead.email}`} className="hover:text-emerald-500 truncate font-semibold">
                    {currentLead.email}
                  </a>
                </div>
              )}
              {currentLead.preferred_location && (
                <div className="flex items-center gap-2.5" style={{ color: 'var(--color-ink-secondary)' }}>
                  <MapPin size={15} className="text-emerald-500 flex-shrink-0" />
                  <span>{currentLead.preferred_location}</span>
                </div>
              )}
              {currentLead.next_follow_up && (
                <div className="flex items-center gap-2.5 p-2 rounded-lg border text-amber-500" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
                  <Calendar size={14} />
                  <span className="font-semibold text-[11px]">Follow-up: {formatDate(currentLead.next_follow_up)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>Lead Specifications</h3>
            <div className="divide-y text-xs" style={{ borderColor: 'var(--color-border)' }}>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Priority Level</span>
                <span className="font-semibold capitalize" style={{ color: 'var(--color-ink)' }}>{PRIORITY_LABELS[currentLead.priority]}</span>
              </div>
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Budget Range</span>
                <span className="font-semibold" style={{ color: 'var(--color-champagne)' }}>
                  {currentLead.budget_max ? formatINR(currentLead.budget_max) : 'Unspecified'}
                </span>
              </div>
              {currentLead.preferred_property_type && (
                <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                  <span style={{ color: 'var(--color-ink-muted)' }}>Property Type</span>
                  <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {PROPERTY_CATEGORY_LABELS[currentLead.preferred_property_type]}
                  </span>
                </div>
              )}
              <div className="py-2 flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span style={{ color: 'var(--color-ink-muted)' }}>Assigned Agent</span>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                  {currentLead.assigned_agent?.full_name || 'Unassigned'}
                </span>
              </div>
            </div>
          </div>

          {currentLead.property && (
            <div className="card p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
                Interested Property
              </div>
              <Link to={`/properties/${currentLead.property.id}`} className="block group">
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-elevated)' }}>
                  <img
                    src={currentLead.property.images?.[0]?.url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600'}
                    alt={currentLead.property.title}
                    className="w-full h-28 object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="p-3">
                    <h4 className="text-xs font-bold group-hover:text-emerald-500 transition-colors line-clamp-1" style={{ color: 'var(--color-ink)' }}>
                      {currentLead.property.title}
                    </h4>
                    <span className="text-xs font-bold block mt-1" style={{ color: 'var(--color-champagne)' }}>
                      {formatINR(currentLead.property.price)}
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Edit Lead Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Edit Prospect Details</h3>
              <button onClick={() => setShowEditModal(false)} style={{ color: 'var(--color-ink-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="p-3 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Full Name *</label>
                  <input required value={editName} onChange={e => setEditName(e.target.value)} className="luxury-input text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Mobile Number *</label>
                  <PhoneNumberInput
                    countryCode={editCountryCode}
                    onCountryCodeChange={setEditCountryCode}
                    mobileNumber={editPhone}
                    onMobileNumberChange={val => {
                      setEditPhone(val)
                      if (editError) setEditError(null)
                    }}
                    disabled={isSavingEdit}
                    required
                    compact
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Email</label>
                  <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className="luxury-input text-xs" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Priority</label>
                  <select value={editPriority} onChange={e => setEditPriority(e.target.value as LeadPriority)} className="luxury-select text-xs w-full">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Max Budget (INR)</label>
                  <input type="number" value={editBudgetMax} onChange={e => setEditBudgetMax(e.target.value)} className="luxury-input text-xs" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Preferred Location</label>
                  <input value={editLocation} onChange={e => setEditLocation(e.target.value)} className="luxury-input text-xs" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Assigned Agent</label>
                  <select value={editAgentId} onChange={e => setEditAgentId(e.target.value)} className="luxury-select text-xs w-full">
                    <option value="">Unassigned</option>
                    {members.filter(m => m.is_active && (m.role === 'agent' || m.role === 'admin')).map(m => (
                      <option key={m.user_id} value={m.user_id}>{m.profile?.full_name}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Initial Requirements</label>
                  <textarea rows={2} value={editNotes} onChange={e => setEditNotes(e.target.value)} className="luxury-input text-xs resize-none" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary text-xs px-3 py-1.5">Cancel</button>
                <button type="submit" disabled={isSavingEdit} className="btn-primary text-xs px-4 py-1.5 font-semibold inline-flex items-center gap-1.5">
                  {isSavingEdit && <Loader2 size={12} className="animate-spin" />}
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
