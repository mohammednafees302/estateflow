import React, { useState } from 'react'
import {
  UserPlus, Shield, User, Mail, Phone, CheckCircle,
  XCircle, MoreVertical, Key, UserCheck, AlertCircle, X
} from 'lucide-react'
import { DEMO_MEMBERS, DEMO_LEADS, DEMO_PROPERTIES } from '@/lib/demo/data'
import { formatDate, getInitials, ROLE_LABELS } from '@/lib/utils'
import type { AgencyMember, UserRole } from '@/types/database.types'

export function TeamPage() {
  const [members, setMembers] = useState<AgencyMember[]>(DEMO_MEMBERS)
  const [roleFilter, setRoleFilter] = useState('')
  const [showInviteModal, setShowInviteModal] = useState(false)

  // Invite state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<UserRole>('agent')

  const filteredMembers = members.filter(m => {
    if (roleFilter && m.role !== roleFilter) return false
    return true
  })

  const toggleMemberActive = (memberId: string) => {
    setMembers(prev => prev.map(m => {
      if (m.id === memberId) {
        return { ...m, is_active: !m.is_active }
      }
      return m
    }))
  }

  const handleRoleChange = (memberId: string, newRole: UserRole) => {
    setMembers(prev => prev.map(m => {
      if (m.id === memberId) {
        return { ...m, role: newRole }
      }
      return m
    }))
  }

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName || !email) return

    const newMember: AgencyMember = {
      id: `member-${Date.now()}`,
      agency_id: 'agency-1',
      user_id: `user-${Date.now()}`,
      role,
      is_active: true,
      joined_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      profile: {
        id: `user-${Date.now()}`,
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        created_at: new Date().toISOString(),
      }
    }

    setMembers(prev => [...prev, newMember])
    setShowInviteModal(false)
    setFullName('')
    setEmail('')
    setPhone('')
    setRole('agent')
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Team & Permissions</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Manage agency brokers, agents, receptionist credentials, and role-based permissions
          </p>
        </div>
        <button
          onClick={() => setShowInviteModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90 shadow-sm"
          style={{ background: 'var(--color-emerald)' }}
        >
          <UserPlus size={16} /> Invite Member
        </button>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card">
          <div className="flex items-center gap-2 mb-2">
            <Shield size={18} className="text-emerald-700" />
            <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Administrators</h3>
          </div>
          <div className="text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
            {members.filter(m => m.role === 'admin').length}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>Full system access, reports & settings</p>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-2">
            <UserCheck size={18} className="text-blue-600" />
            <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Real Estate Agents</h3>
          </div>
          <div className="text-2xl font-bold text-blue-600">
            {members.filter(m => m.role === 'agent').length}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>Assigned leads, tours & property management</p>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-2">
            <User size={18} className="text-amber-600" />
            <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Front Desk / Reception</h3>
          </div>
          <div className="text-2xl font-bold text-amber-600">
            {members.filter(m => m.role === 'receptionist').length}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>Lead intake, visitor logs & visit scheduling</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card flex items-center justify-between flex-wrap gap-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold" style={{ color: 'var(--color-ink-muted)' }}>Filter by Role:</span>
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            style={{
              padding: '0.4rem 0.75rem',
              fontSize: '0.8125rem',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              outline: 'none',
            }}
          >
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="agent">Agent</option>
            <option value="receptionist">Receptionist</option>
          </select>
        </div>
        <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
          Showing {filteredMembers.length} active team members
        </div>
      </div>

      {/* Members Directory */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMembers.map(member => {
          const leadsAssigned = DEMO_LEADS.filter(l => l.assigned_agent_id === member.user_id).length
          const propertiesManaged = DEMO_PROPERTIES.filter(p => p.assigned_agent_id === member.user_id).length

          return (
            <div
              key={member.id}
              className="card card-hover flex flex-col justify-between p-4"
              style={{
                opacity: member.is_active ? 1 : 0.6,
                borderTop: member.role === 'admin' ? '3px solid var(--color-emerald)' : '3px solid #2563EB'
              }}
            >
              <div>
                {/* Header row with avatar */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-sm"
                      style={{ background: member.role === 'admin' ? 'var(--color-emerald)' : '#2563EB' }}
                    >
                      {getInitials(member.profile?.full_name ?? 'U')}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>
                        {member.profile?.full_name ?? 'Member'}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <select
                          value={member.role}
                          onChange={e => handleRoleChange(member.id, e.target.value as UserRole)}
                          className="text-xs px-2 py-0.5 rounded font-medium border"
                          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)' }}
                        >
                          <option value="admin">Admin</option>
                          <option value="agent">Agent</option>
                          <option value="receptionist">Receptionist</option>
                        </select>

                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            member.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {member.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Contact info */}
                <div className="space-y-1.5 text-xs mb-4" style={{ color: 'var(--color-ink-secondary)' }}>
                  <div className="flex items-center gap-2">
                    <Mail size={13} style={{ color: 'var(--color-ink-muted)' }} />
                    <span>{member.profile?.email ?? 'N/A'}</span>
                  </div>
                  {member.profile?.phone && (
                    <div className="flex items-center gap-2">
                      <Phone size={13} style={{ color: 'var(--color-ink-muted)' }} />
                      <span>{member.profile.phone}</span>
                    </div>
                  )}
                </div>

                {/* Activity summary */}
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg mb-3 text-center" style={{ background: 'var(--color-ivory)' }}>
                  <div>
                    <div className="text-xs text-gray-500">Assigned Leads</div>
                    <div className="text-sm font-bold text-emerald-800">{leadsAssigned}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Properties</div>
                    <div className="text-sm font-bold text-emerald-800">{propertiesManaged}</div>
                  </div>
                </div>
              </div>

              {/* Status toggle action */}
              <div className="pt-3 border-t flex items-center justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                  Joined {formatDate(member.joined_at || member.created_at || new Date().toISOString())}
                </span>
                <button
                  type="button"
                  onClick={() => toggleMemberActive(member.id)}
                  className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                    member.is_active
                      ? 'text-red-700 bg-red-50 hover:bg-red-100'
                      : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                  }`}
                >
                  {member.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Permissions Matrix */}
      <div className="card space-y-4">
        <div>
          <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Role Permission Matrix</h3>
          <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            System-enforced access boundaries across modules and data actions
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}>
                <th className="py-2.5 px-3 font-semibold">Module / Capability</th>
                <th className="py-2.5 px-3 font-semibold text-center">Admin</th>
                <th className="py-2.5 px-3 font-semibold text-center">Agent</th>
                <th className="py-2.5 px-3 font-semibold text-center">Receptionist</th>
              </tr>
            </thead>
            <tbody>
              {[
                { feature: 'Property Inventory (Create, Edit, Delete)', admin: 'Full', agent: 'Assigned / View All', rec: 'View Only' },
                { feature: 'Sales Leads & CRM Pipeline', admin: 'Full', agent: 'Assigned Leads', rec: 'Register Enquiries' },
                { feature: 'Site Visit Booking & Tours', admin: 'Full', agent: 'Conduct & Reschedule', rec: 'Schedule & Intake' },
                { feature: 'Contacts Directory', admin: 'Full', agent: 'View & Create', rec: 'Create & View' },
                { feature: 'Reports & Revenue Analytics', admin: 'Full Access', agent: 'Personal Stats', rec: 'No Access' },
                { feature: 'Team Management & Invitations', admin: 'Full Access', agent: 'No Access', rec: 'No Access' },
                { feature: 'Agency Settings & Database Keys', admin: 'Full Access', agent: 'No Access', rec: 'No Access' },
              ].map(row => (
                <tr key={row.feature} className="border-b hover:bg-gray-50/50" style={{ borderColor: 'var(--color-border)' }}>
                  <td className="py-2.5 px-3 font-medium" style={{ color: 'var(--color-ink)' }}>{row.feature}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-emerald-700">{row.admin}</td>
                  <td className="py-2.5 px-3 text-center text-blue-700">{row.agent}</td>
                  <td className="py-2.5 px-3 text-center text-amber-700">{row.rec}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Member Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card w-full max-w-md shadow-xl animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b mb-4" style={{ borderColor: 'var(--color-border)' }}>
              <h2 className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>Invite Team Member</h2>
              <button onClick={() => setShowInviteModal(false)} className="p-1 rounded text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Priya Sharma"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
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
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="priya@estateflow.in"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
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
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Phone Number</label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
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
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Assigned Role *</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as UserRole)}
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
                  <option value="agent">Real Estate Agent</option>
                  <option value="receptionist">Receptionist</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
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
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
