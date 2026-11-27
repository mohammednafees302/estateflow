import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  UserPlus, Shield, Key, UserCheck, AlertCircle, X, ShieldAlert,
  ArrowLeft, Loader2, CheckCircle2, Copy, Trash2, Clock, Mail
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { teamService } from '@/services'
import { PhoneNumberInput } from '@/components/ui/PhoneNumberInput'
import { formatPhoneWithCountryCode, validateTenDigitPhone } from '@/lib/phone'
import { formatDate, getInitials } from '@/lib/utils'
import type { AgencyInvitation, AgencyMember, UserRole } from '@/types/database.types'

export function TeamPage() {
  const { user, isDemoSandbox } = useAuth()
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [invitations, setInvitations] = useState<AgencyInvitation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [roleFilter, setRoleFilter] = useState('')
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string; inviteLink?: string } | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Invite modal state (kept before any early return to preserve hook order)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<UserRole>('agent')
  const [inviteError, setInviteError] = useState<string | null>(null)

  const loadTeamData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [membersData, invitesData] = await Promise.all([
        teamService.fetchTeamMembers(),
        teamService.fetchPendingInvitations(),
      ])
      setMembers(membersData)
      setInvitations(invitesData)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load agency team directory.'
      setFeedback({ type: 'error', message: msg })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.role === 'admin') {
      loadTeamData()
    } else {
      setIsLoading(false)
    }
  }, [user?.role, isDemoSandbox, loadTeamData])

  // Role Protection Guard
  if (user && user.role !== 'admin') {
    return (
      <div className="fade-in max-w-md mx-auto my-16 text-center card p-8 border-red-500/20">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4 border"
          style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#EF4444' }}
        >
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--color-ink)' }}>Access Restricted</h2>
        <p className="text-xs mb-6 leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          The Agency Staff Directory and Permission Management module requires <strong>Administrator</strong> privileges. Your active role is <span className="uppercase font-semibold text-amber-500">{user.role}</span>.
        </p>
        <Link to="/dashboard" className="btn-primary text-xs w-full py-2.5 font-semibold">
          <ArrowLeft size={14} /> Return to Dashboard
        </Link>
      </div>
    )
  }

  const filteredMembers = members.filter(m => {
    if (roleFilter && m.role !== roleFilter) return false
    return true
  })

  function buildInviteLink(invitedEmail: string): string {
    return `${window.location.origin}/signup?mode=join&email=${encodeURIComponent(invitedEmail)}`
  }

  async function copyInviteLink(link: string, key: string) {
    try {
      await navigator.clipboard.writeText(link)
      setCopiedId(key)
      setTimeout(() => setCopiedId(null), 2500)
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  async function toggleMemberActive(member: AgencyMember) {
    if (member.user_id === user?.id) {
      setFeedback({ type: 'error', message: 'You cannot suspend your own active Administrator session.' })
      return
    }
    setFeedback(null)
    try {
      const updated = await teamService.updateTeamMember(member.id, { is_active: !member.is_active })
      setMembers(prev => prev.map(m => (m.id === member.id ? { ...m, is_active: updated.is_active } : m)))
      setFeedback({
        type: 'success',
        message: `${member.profile?.full_name || 'Member'} has been ${updated.is_active ? 'reactivated' : 'deactivated'}.`,
      })
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Unable to update member status.' })
    }
  }

  async function handleRoleChange(member: AgencyMember, newRole: UserRole) {
    if (member.user_id === user?.id && newRole !== 'admin') {
      setFeedback({ type: 'error', message: 'Cannot demote the currently signed-in Administrator.' })
      return
    }
    setFeedback(null)
    try {
      const updated = await teamService.updateTeamMember(member.id, { role: newRole })
      setMembers(prev => prev.map(m => (m.id === member.id ? { ...m, role: updated.role } : m)))
      setFeedback({
        type: 'success',
        message: `Updated ${member.profile?.full_name || 'member'} role to ${newRole}.`,
      })
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Unable to change role.' })
    }
  }

  async function handleRevokeInvitation(invitation: AgencyInvitation) {
    setFeedback(null)
    try {
      await teamService.revokeAgencyInvitation(invitation.id)
      setInvitations(prev => prev.filter(inv => inv.id !== invitation.id))
      setFeedback({ type: 'success', message: `Revoked pending invitation for ${invitation.email}.` })
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Failed to revoke invitation.' })
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    setInviteError(null)
    if (!fullName.trim() || !email.trim()) return

    const phoneErr = validateTenDigitPhone(phone, false)
    if (phoneErr) {
      setInviteError(phoneErr)
      return
    }

    const formattedPhone = formatPhoneWithCountryCode(countryCode, phone)
    setIsSubmitting(true)
    setFeedback(null)
    const invitedEmail = email.trim().toLowerCase()

    try {
      const result = await teamService.inviteAgencyMember({
        email: invitedEmail,
        fullName: fullName.trim(),
        role,
        phone: formattedPhone,
      })

      if (isDemoSandbox) {
        const newMember: AgencyMember = {
          id: result.member_id || `member-${Date.now()}`,
          agency_id: 'demo-agency-001',
          user_id: `user-${Date.now()}`,
          role,
          is_active: true,
          joined_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          profile: {
            id: `user-${Date.now()}`,
            full_name: fullName.trim(),
            email: invitedEmail,
            phone: formattedPhone,
            created_at: new Date().toISOString(),
          },
        }
        setMembers(prev => [...prev, newMember])
        setFeedback({ type: 'success', message: `${fullName.trim()} added to Demo team as ${role}.` })
      } else {
        await loadTeamData()
        if (result.status === 'added') {
          setFeedback({
            type: 'success',
            message: `${fullName.trim()} (${invitedEmail}) was already verified and has been added directly as ${role}.`,
          })
        } else {
          setFeedback({
            type: 'success',
            message: `Pending invitation created for ${invitedEmail} as ${role}. Share their staff signup link below so they join your agency instead of creating a new one.`,
            inviteLink: buildInviteLink(invitedEmail),
          })
        }
      }

      setShowInviteModal(false)
      setFullName('')
      setEmail('')
      setPhone('')
      setRole('agent')
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to send invitation.',
      })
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
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Agency Team & Access Control</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              {members.length} {members.length === 1 ? 'Member' : 'Members'}
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Role-based permissions (Admin, Agent, Receptionist) and agency workspace member invitations.
          </p>
        </div>

        <button
          onClick={() => setShowInviteModal(true)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg"
        >
          <UserPlus size={16} /> Invite Colleague
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className="p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: feedback.type === 'success' ? 'rgba(22, 133, 104, 0.14)' : 'rgba(239, 68, 68, 0.12)',
            borderColor: feedback.type === 'success' ? '#168568' : 'rgba(239, 68, 68, 0.35)',
            color: feedback.type === 'success' ? '#10B981' : '#F87171',
          }}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'success' ? <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" /> : <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          {feedback.inviteLink && (
            <button
              type="button"
              onClick={() => copyInviteLink(feedback.inviteLink!, 'banner')}
              className="btn-secondary text-[11px] px-3 py-1.5 flex items-center gap-1.5 flex-shrink-0"
            >
              <Copy size={12} />
              {copiedId === 'banner' ? 'Link Copied!' : 'Copy Staff Join Link'}
            </button>
          )}
        </div>
      )}

      {/* Role Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
              <Shield size={14} /> Agency Owners & Admins
            </span>
            <span className="text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
              {members.filter(m => m.role === 'admin').length}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
            Full authority over agency settings, reports, financial commissions, and team invitations.
          </p>
        </div>

        <div className="card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--color-champagne)' }}>
              <UserCheck size={14} /> Real Estate Agents
            </span>
            <span className="text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
              {members.filter(m => m.role === 'agent').length}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
            Manage assigned listings, site visits, prospective buyers, and operational deliverables.
          </p>
        </div>

        <div className="card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
              <Key size={14} /> Reception & Enquiries
            </span>
            <span className="text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
              {members.filter(m => m.role === 'receptionist').length}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
            Register walk-in inquiries, schedule property showings, and record contact dossier logs.
          </p>
        </div>
      </div>

      {/* Member Directory Table */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Team Directory</h3>
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Roles</option>
            <option value="admin">Administrators</option>
            <option value="agent">Agents</option>
            <option value="receptionist">Receptionists</option>
          </select>
        </div>

        {isLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading team members…
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            No team members match the selected filter.
          </div>
        ) : (
          <div className="table-container">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role Assignment</th>
                  <th>Contact Details</th>
                  <th>Account Status</th>
                  <th>Joined Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map(member => {
                  const isSelf = member.user_id === user?.id
                  const displayEmail = member.profile?.email || (isSelf ? user?.email : undefined)
                  return (
                    <tr key={member.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shadow"
                            style={{ backgroundColor: '#168568' }}
                          >
                            {member.profile?.full_name ? getInitials(member.profile.full_name) : 'U'}
                          </div>
                          <div>
                            <span className="font-bold text-xs block" style={{ color: 'var(--color-ink)' }}>
                              {member.profile?.full_name || 'Agency Member'}
                              {isSelf && <span className="ml-1.5 text-[10px] text-emerald-500 font-semibold">(You)</span>}
                            </span>
                            <span className="text-[10px] block font-mono" style={{ color: 'var(--color-ink-muted)' }}>
                              ID: {member.user_id.slice(0, 10)}…
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <select
                          value={member.role}
                          disabled={isSelf}
                          onChange={e => handleRoleChange(member, e.target.value as UserRole)}
                          className="luxury-select text-xs font-semibold disabled:opacity-60"
                        >
                          <option value="admin">Admin</option>
                          <option value="agent">Agent</option>
                          <option value="receptionist">Receptionist</option>
                        </select>
                      </td>
                      <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>
                        <div>{displayEmail || 'Verified Workspace Member'}</div>
                        <div className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>{member.profile?.phone || '—'}</div>
                      </td>
                      <td>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            member.is_active
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                              : 'bg-red-500/15 text-red-400 border border-red-500/25'
                          }`}
                        >
                          {member.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                        {formatDate(member.joined_at)}
                      </td>
                      <td>
                        <button
                          onClick={() => toggleMemberActive(member)}
                          disabled={isSelf}
                          className="btn-secondary text-[11px] px-2.5 py-1 disabled:opacity-50"
                        >
                          {member.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending Invitations Table (Live Supabase) */}
      {invitations.length > 0 && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={15} className="text-amber-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>
                Pending Staff Invitations ({invitations.length})
              </h3>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>
              Auto-linked once invitee verifies their email via Invited Staff signup
            </span>
          </div>

          <div className="table-container">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Invited Email</th>
                  <th>Assigned Role</th>
                  <th>Status</th>
                  <th>Expires</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map(inv => {
                  const link = buildInviteLink(inv.email)
                  return (
                    <tr key={inv.id}>
                      <td className="text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
                        <div className="flex items-center gap-2">
                          <Mail size={13} className="text-emerald-500" />
                          {inv.email}
                        </div>
                      </td>
                      <td>
                        <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {inv.role}
                        </span>
                      </td>
                      <td>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25">
                          {inv.status}
                        </span>
                      </td>
                      <td className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                        {formatDate(inv.expires_at)}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyInviteLink(link, inv.id)}
                            className="btn-secondary text-[11px] px-2.5 py-1 inline-flex items-center gap-1"
                          >
                            <Copy size={12} />
                            {copiedId === inv.id ? 'Copied' : 'Copy Join Link'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevokeInvitation(inv)}
                            className="btn-secondary text-[11px] px-2.5 py-1 text-red-400 border-red-500/20 hover:bg-red-500/10 inline-flex items-center gap-1"
                          >
                            <Trash2 size={12} /> Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Invite Team Colleague</h3>
              <button
                onClick={() => setShowInviteModal(false)}
                className="hover:opacity-100"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleInvite} className="space-y-4">
              {inviteError && (
                <div className="p-3 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span>{inviteError}</span>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. Sangeetha Natarajan"
                  className="luxury-input text-xs"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Work Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="sangeetha@agency.com"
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
                    if (inviteError) setInviteError(null)
                  }}
                  disabled={isSubmitting}
                  compact
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Role *</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as UserRole)}
                  className="luxury-select text-xs w-full"
                  disabled={isSubmitting}
                >
                  <option value="agent">Real Estate Agent</option>
                  <option value="receptionist">Receptionist / Front Desk</option>
                  <option value="admin">Administrator / Broker</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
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
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : null}
                  {isSubmitting ? 'Dispatching…' : 'Dispatch Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
