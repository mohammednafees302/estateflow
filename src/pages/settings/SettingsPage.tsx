import React, { useState } from 'react'
import {
  Building2, User, Bell, Database, Shield, Check,
  Save, Key, Globe, Mail, Phone, MapPin, Moon, Sun
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { DEMO_AGENCY } from '@/lib/demo/data'

export function SettingsPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<'agency' | 'profile' | 'notifications' | 'database'>('agency')

  // Agency state
  const [agencyName, setAgencyName] = useState(DEMO_AGENCY.name)
  const [agencyEmail, setAgencyEmail] = useState(DEMO_AGENCY.email ?? 'contact@apexrealty.in')
  const [agencyPhone, setAgencyPhone] = useState(DEMO_AGENCY.phone ?? '+91 422 234 5678')
  const [agencyCity, setAgencyCity] = useState(DEMO_AGENCY.city ?? 'Coimbatore')
  const [agencyAddress, setAgencyAddress] = useState(DEMO_AGENCY.address ?? '104, Avinashi Road, Race Course')

  // User state
  const [fullName, setFullName] = useState(user?.profile?.full_name ?? 'Vikramaditya Roy')
  const [userEmail, setUserEmail] = useState(user?.email ?? (user?.profile as any)?.email ?? 'vikram@estateflow.in')
  const [userPhone, setUserPhone] = useState(user?.profile?.phone ?? '+91 98401 23456')

  // Notification state
  const [notifyNewLead, setNotifyNewLead] = useState(true)
  const [notifyTour, setNotifyTour] = useState(true)
  const [notifyTaskOverdue, setNotifyTaskOverdue] = useState(true)
  const [notifyDailySummary, setNotifyDailySummary] = useState(false)

  // Supabase state
  const [supabaseUrl, setSupabaseUrl] = useState(import.meta.env.VITE_SUPABASE_URL ?? 'https://estateflow-demo.supabase.co')
  const [supabaseKey, setSupabaseKey] = useState(import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo-anon-key')

  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setSavedMessage('Settings successfully saved!')
    setTimeout(() => setSavedMessage(null), 3000)
  }

  const inputStyle = {
    width: '100%',
    padding: '0.5rem 0.75rem',
    fontSize: '0.8125rem',
    border: '1px solid var(--color-border)',
    borderRadius: 8,
    background: 'var(--color-surface)',
    color: 'var(--color-ink)',
    outline: 'none',
  }

  return (
    <div className="fade-in space-y-6 max-w-5xl">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Settings</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Configure agency credentials, profile attributes, notification preferences, and database parameters
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b overflow-x-auto" style={{ borderColor: 'var(--color-border)' }}>
        {[
          { key: 'agency', label: 'Agency Profile', icon: Building2 },
          { key: 'profile', label: 'Personal Profile', icon: User },
          { key: 'notifications', label: 'Notifications', icon: Bell },
          { key: 'database', label: 'Database & Supabase', icon: Database },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap`}
            style={{
              borderColor: activeTab === tab.key ? 'var(--color-emerald)' : 'transparent',
              color: activeTab === tab.key ? 'var(--color-emerald)' : 'var(--color-ink-muted)',
              fontWeight: activeTab === tab.key ? 600 : 500,
            }}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {savedMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold animate-fade-in">
          <Check size={16} className="text-emerald-600" />
          {savedMessage}
        </div>
      )}

      {/* Tab Contents */}
      {activeTab === 'agency' && (
        <form onSubmit={handleSave} className="card space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-ink)' }}>Agency Information</h2>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Organization identity displayed on invoices, listings, and customer emails</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Agency Legal Name *</label>
              <input type="text" required value={agencyName} onChange={e => setAgencyName(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>City / Region *</label>
              <input type="text" required value={agencyCity} onChange={e => setAgencyCity(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Contact Email *</label>
              <input type="email" required value={agencyEmail} onChange={e => setAgencyEmail(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Contact Phone *</label>
              <input type="tel" required value={agencyPhone} onChange={e => setAgencyPhone(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Headquarters Address</label>
            <input type="text" value={agencyAddress} onChange={e => setAgencyAddress(e.target.value)} style={inputStyle} />
          </div>

          <div className="flex justify-end pt-3">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--color-emerald)' }}
            >
              <Save size={15} /> Save Changes
            </button>
          </div>
        </form>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleSave} className="card space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-ink)' }}>Personal Account Details</h2>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Manage your staff credentials and personal info</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Full Name *</label>
              <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Email Address *</label>
              <input type="email" required value={userEmail} onChange={e => setUserEmail(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Mobile Phone</label>
              <input type="tel" value={userPhone} onChange={e => setUserPhone(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Assigned Role</label>
              <input type="text" disabled value={user?.role?.toUpperCase() ?? 'ADMIN'} style={{ ...inputStyle, background: 'var(--color-ivory)', cursor: 'not-allowed' }} />
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--color-emerald)' }}
            >
              <Save size={15} /> Save Profile
            </button>
          </div>
        </form>
      )}

      {activeTab === 'notifications' && (
        <form onSubmit={handleSave} className="card space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-ink)' }}>Notification Preferences</h2>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Choose when and how EstateFlow notifies you</p>
          </div>

          <div className="space-y-4">
            {[
              {
                id: 'lead',
                label: 'New Lead Assignment',
                desc: 'Receive alerts when a buyer enquiry is allocated to you',
                checked: notifyNewLead,
                set: setNotifyNewLead
              },
              {
                id: 'tour',
                label: 'Site Visit Reminders',
                desc: 'Alerts 1 hour before scheduled customer property visits',
                checked: notifyTour,
                set: setNotifyTour
              },
              {
                id: 'task',
                label: 'Overdue Task Alerts',
                desc: 'Immediate warning when follow-ups miss their deadline',
                checked: notifyTaskOverdue,
                set: setNotifyTaskOverdue
              },
              {
                id: 'summary',
                label: 'Daily Morning Executive Brief',
                desc: 'Email summary of deals in pipeline, tours today, and team KPIs',
                checked: notifyDailySummary,
                set: setNotifyDailySummary
              },
            ].map(item => (
              <label key={item.id} className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border hover:bg-gray-50/50 transition-colors" style={{ borderColor: 'var(--color-border)' }}>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={e => item.set(e.target.checked)}
                  className="mt-1 accent-emerald-700"
                />
                <div>
                  <div className="text-xs font-bold" style={{ color: 'var(--color-ink)' }}>{item.label}</div>
                  <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{item.desc}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end pt-3">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--color-emerald)' }}
            >
              <Save size={15} /> Save Preferences
            </button>
          </div>
        </form>
      )}

      {activeTab === 'database' && (
        <form onSubmit={handleSave} className="card space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-ink)' }}>Supabase PostgreSQL Backend</h2>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Configure connection strings and row-level-security credentials</p>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Check size={14} className="text-emerald-600" />
              Demo Environment Active
            </div>
            <p>
              When remote credentials are not specified, EstateFlow seamlessly loads realistic Indian real estate seed data with full local interactivity.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>VITE_SUPABASE_URL</label>
              <input
                type="text"
                value={supabaseUrl}
                onChange={e => setSupabaseUrl(e.target.value)}
                style={inputStyle}
                placeholder="https://xyz.supabase.co"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>VITE_SUPABASE_ANON_KEY</label>
              <input
                type="password"
                value={supabaseKey}
                onChange={e => setSupabaseKey(e.target.value)}
                style={inputStyle}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              />
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--color-emerald)' }}
            >
              <Save size={15} /> Update Connection
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
