import React, { useState, useEffect } from 'react'
import {
  Building2, User, Bell, Database, Save, CheckCircle2, ShieldCheck, AlertCircle, Loader2
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { settingsService } from '@/services'

export function SettingsPage() {
  const { user, isConfigured, isDemoSandbox, refreshUser } = useAuth()
  const [activeTab, setActiveTab] = useState<'agency' | 'profile' | 'notifications' | 'database'>('agency')

  const isAdmin = user?.role === 'admin'

  // Agency state
  const [agencyName, setAgencyName] = useState(user?.agency?.name || '')
  const [agencyEmail, setAgencyEmail] = useState(user?.agency?.email || '')
  const [agencyPhone, setAgencyPhone] = useState(user?.agency?.phone || '')
  const [agencyCity, setAgencyCity] = useState(user?.agency?.city || '')
  const [agencyAddress, setAgencyAddress] = useState(user?.agency?.address || '')

  // User state
  const [fullName, setFullName] = useState(user?.profile?.full_name || '')
  const [userEmail, setUserEmail] = useState(user?.email || '')
  const [userPhone, setUserPhone] = useState(user?.profile?.phone || '')

  // Notification state
  const agencySettings = (user?.agency?.settings as Record<string, unknown> | undefined) || {}
  const [notifyNewLead, setNotifyNewLead] = useState<boolean>(agencySettings.notify_new_lead !== false)
  const [notifyTour, setNotifyTour] = useState<boolean>(agencySettings.notify_tour !== false)
  const [notifyTaskOverdue, setNotifyTaskOverdue] = useState<boolean>(agencySettings.notify_task_overdue !== false)

  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Keep form synced whenever user context updates
  useEffect(() => {
    if (!user) return
    setAgencyName(user.agency?.name || '')
    setAgencyEmail(user.agency?.email || '')
    setAgencyPhone(user.agency?.phone || '')
    setAgencyCity(user.agency?.city || '')
    setAgencyAddress(user.agency?.address || '')

    setFullName(user.profile?.full_name || '')
    setUserEmail(user.email || '')
    setUserPhone(user.profile?.phone || '')

    const s = (user.agency?.settings as Record<string, unknown> | undefined) || {}
    setNotifyNewLead(s.notify_new_lead !== false)
    setNotifyTour(s.notify_tour !== false)
    setNotifyTaskOverdue(s.notify_task_overdue !== false)
  }, [user])

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'Not configured'
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'Not configured'

  function showBanner(type: 'success' | 'error', message: string) {
    setFeedback({ type, message })
    if (type === 'success') {
      setTimeout(() => setFeedback(null), 3500)
    }
  }

  async function handleSaveAgency(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.agency?.id) return
    setIsSaving(true)
    setFeedback(null)
    try {
      await settingsService.updateAgencySettings(user.agency.id, {
        name: agencyName,
        email: agencyEmail,
        phone: agencyPhone,
        city: agencyCity,
        address: agencyAddress,
      })
      await refreshUser()
      showBanner('success', 'Agency organization details saved to workspace.')
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Failed to save agency settings.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.id) return
    setIsSaving(true)
    setFeedback(null)
    try {
      await settingsService.updateUserProfile(user.id, {
        full_name: fullName,
        phone: userPhone,
      })
      await refreshUser()
      showBanner('success', 'Personal profile details updated.')
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Failed to update personal profile.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleSaveNotifications(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.agency?.id) return
    setIsSaving(true)
    setFeedback(null)
    try {
      const nextPrefs = {
        ...((user.agency.settings as Record<string, unknown>) || {}),
        notify_new_lead: notifyNewLead,
        notify_tour: notifyTour,
        notify_task_overdue: notifyTaskOverdue,
      }
      if (isAdmin && !isDemoSandbox) {
        await settingsService.updateAgencySettings(user.agency.id, {
          name: user.agency.name,
          settings: nextPrefs,
        })
        await refreshUser()
      } else {
        localStorage.setItem('estateflow_alert_prefs', JSON.stringify(nextPrefs))
      }
      showBanner('success', 'Operational alert preferences saved.')
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Failed to save alert rules.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fade-in space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>System Settings</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              Workspace Configuration
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Configure agency profile, agent identity, notifications, and Supabase database connection.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b overflow-x-auto gap-2" style={{ borderColor: 'var(--color-border)' }}>
        {[
          { key: 'agency', label: 'Agency Profile', icon: Building2 },
          { key: 'profile', label: 'Personal Account', icon: User },
          { key: 'notifications', label: 'Alert Preferences', icon: Bell },
          { key: 'database', label: 'Database & Supabase', icon: Database },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key as typeof activeTab); setFeedback(null) }}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? 'border-[#168568] text-emerald-500'
                : 'border-transparent hover:text-emerald-500'
            }`}
            style={{ color: activeTab === tab.key ? '#10B981' : 'var(--color-ink-muted)' }}
          >
            <tab.icon size={15} />
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className="flex items-center gap-2 p-3.5 rounded-xl border text-xs font-semibold"
          style={{
            backgroundColor: feedback.type === 'success' ? 'rgba(22, 133, 104, 0.15)' : 'rgba(239, 68, 68, 0.12)',
            borderColor: feedback.type === 'success' ? '#168568' : 'rgba(239, 68, 68, 0.35)',
            color: feedback.type === 'success' ? '#10B981' : '#F87171',
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {feedback.message}
        </div>
      )}

      {/* Tab: Agency Profile */}
      {activeTab === 'agency' && (
        <form onSubmit={handleSaveAgency} className="card p-6 space-y-5">
          <div className="border-b pb-3 flex items-center justify-between gap-2" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Agency Organization Identity</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Primary brokerage branding displayed on listings and customer communications.</p>
            </div>
            {!isAdmin && (
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25 font-semibold">
                Admin Edit Only
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Agency Trading Name *</label>
              <input
                required
                disabled={!isAdmin || isSaving}
                value={agencyName}
                onChange={e => setAgencyName(e.target.value)}
                className="luxury-input text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Official Contact Email</label>
              <input
                type="email"
                disabled={!isAdmin || isSaving}
                value={agencyEmail}
                onChange={e => setAgencyEmail(e.target.value)}
                placeholder="contact@youragency.com"
                className="luxury-input text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Primary Switchboard Phone</label>
              <input
                type="tel"
                disabled={!isAdmin || isSaving}
                value={agencyPhone}
                onChange={e => setAgencyPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="luxury-input text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Primary City HQ</label>
              <input
                disabled={!isAdmin || isSaving}
                value={agencyCity}
                onChange={e => setAgencyCity(e.target.value)}
                placeholder="e.g. Coimbatore"
                className="luxury-input text-xs disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Registered Office Address</label>
              <input
                disabled={!isAdmin || isSaving}
                value={agencyAddress}
                onChange={e => setAgencyAddress(e.target.value)}
                placeholder="Street address, landmark, pin code"
                className="luxury-input text-xs disabled:opacity-60"
              />
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end pt-2">
              <button type="submit" disabled={isSaving} className="btn-primary text-xs px-5 py-2 font-semibold inline-flex items-center gap-1.5">
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {isSaving ? 'Saving…' : 'Save Agency Settings'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Tab: Personal Account */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="card p-6 space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Your Agent Profile</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Personal broker credentials and public inquiry contact details.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Full Name *</label>
              <input
                required
                disabled={isSaving}
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                className="luxury-input text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Login Email Address</label>
              <input
                type="email"
                disabled
                value={userEmail}
                className="luxury-input text-xs opacity-60 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Direct Mobile Line</label>
              <input
                type="tel"
                disabled={isSaving}
                value={userPhone}
                onChange={e => setUserPhone(e.target.value)}
                className="luxury-input text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Assigned Role</label>
              <input
                disabled
                value={user?.role?.toUpperCase() || 'AGENT'}
                className="luxury-input text-xs opacity-60 font-bold"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={isSaving} className="btn-primary text-xs px-5 py-2 font-semibold inline-flex items-center gap-1.5">
              {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {isSaving ? 'Updating…' : 'Update Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Tab: Notifications */}
      {activeTab === 'notifications' && (
        <form onSubmit={handleSaveNotifications} className="card p-6 space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Operational Alert Preferences</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Control browser and system triggers for incoming agency events.</p>
          </div>

          <div className="space-y-4">
            <label className="flex items-center justify-between p-3.5 rounded-xl border cursor-pointer" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
              <div>
                <span className="text-xs font-semibold block" style={{ color: 'var(--color-ink)' }}>New Customer Enquiry</span>
                <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>Receive real-time notifications when a website or portal lead arrives</span>
              </div>
              <input
                type="checkbox"
                checked={notifyNewLead}
                onChange={e => setNotifyNewLead(e.target.checked)}
                className="rounded accent-[#168568] scale-125"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border cursor-pointer" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
              <div>
                <span className="text-xs font-semibold block" style={{ color: 'var(--color-ink)' }}>Site Visit Reminders</span>
                <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>Alert showing agents 2 hours before confirmed property inspections</span>
              </div>
              <input
                type="checkbox"
                checked={notifyTour}
                onChange={e => setNotifyTour(e.target.checked)}
                className="rounded accent-[#168568] scale-125"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border cursor-pointer" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
              <div>
                <span className="text-xs font-semibold block" style={{ color: 'var(--color-ink)' }}>Overdue Follow-up Escalation</span>
                <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>Flag tasks past their due date to agency management</span>
              </div>
              <input
                type="checkbox"
                checked={notifyTaskOverdue}
                onChange={e => setNotifyTaskOverdue(e.target.checked)}
                className="rounded accent-[#168568] scale-125"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={isSaving} className="btn-primary text-xs px-5 py-2 font-semibold inline-flex items-center gap-1.5">
              {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {isSaving ? 'Saving…' : 'Save Notification Rules'}
            </button>
          </div>
        </form>
      )}

      {/* Tab: Database & Supabase */}
      {activeTab === 'database' && (
        <div className="card p-6 space-y-5">
          <div className="border-b pb-3 flex items-center justify-between" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Supabase Cloud Database & RLS</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Manage live connection parameters and tenant isolation policies.</p>
            </div>
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor: isConfigured && !isDemoSandbox ? 'rgba(16, 185, 129, 0.15)' : 'rgba(198, 168, 117, 0.15)',
                borderColor: isConfigured && !isDemoSandbox ? '#10B981' : 'var(--color-champagne)',
                color: isConfigured && !isDemoSandbox ? '#10B981' : 'var(--color-champagne)',
              }}
            >
              <ShieldCheck size={14} />
              {isDemoSandbox ? 'Demo Sandbox Active' : isConfigured ? 'Connected to Remote Supabase' : 'Supabase Unconfigured'}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>VITE_SUPABASE_URL</label>
              <input
                readOnly
                value={supabaseUrl}
                className="luxury-input text-xs font-mono"
                style={{ color: 'var(--color-ink)' }}
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>VITE_SUPABASE_ANON_KEY (Public)</label>
              <input
                readOnly
                value={supabaseKey}
                className="luxury-input text-xs font-mono"
                style={{ color: 'var(--color-ink)' }}
              />
            </div>

            <div className="p-4 rounded-xl border text-xs space-y-2" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: 'var(--color-ink-secondary)' }}>
              <div className="font-semibold flex items-center gap-2" style={{ color: 'var(--color-ink)' }}>
                <Database size={15} className="text-emerald-500" />
                Database Schema Migrations
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
                Database migrations are stored in <code className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-black/40 text-emerald-500 font-mono">supabase/migrations</code>:
              </p>
              <ul className="list-disc list-inside space-y-1 text-[11px] font-mono" style={{ color: 'var(--color-ink-secondary)' }}>
                <li>001_initial_schema.sql — 12 tables, indexes & enums</li>
                <li>002_rls_policies.sql — Multi-tenant tenant-level Row Level Security</li>
                <li>003_seed_demo.sql — 2026 realistic Indian real estate seed data</li>
                <li>004_agency_onboarding.sql — Multi-tenant onboarding, team invitations & RPCs</li>
                <li>005_auth_trigger_and_tenant_security.sql — Atomic registration trigger & anti-tampering</li>
                <li>006_account_recovery_rpc.sql — Privacy-preserving account lookup hint RPC</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
