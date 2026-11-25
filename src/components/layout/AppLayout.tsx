import React, { useState, useEffect } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'
import { Sparkles, Clock, RefreshCw, LogOut } from 'lucide-react'

export function AppLayout() {
  const { user, isLoading, isDemoSandbox, exitDemoSandbox, refreshUser, signOut } = useAuth()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [checkingInvite, setCheckingInvite] = useState(false)
  const [inviteStatusMsg, setInviteStatusMsg] = useState<string | null>(null)

  // Default theme is DARK (Midnight Emerald)
  const [isLightMode, setIsLightMode] = useState(() => {
    return localStorage.getItem('estateflow_theme') === 'light'
  })

  useEffect(() => {
    // When isLightMode is true, add 'light' class to documentElement.
    // Otherwise, documentElement has dark tokens by default.
    if (isLightMode) {
      document.documentElement.classList.add('light')
      localStorage.setItem('estateflow_theme', 'light')
    } else {
      document.documentElement.classList.remove('light')
      localStorage.setItem('estateflow_theme', 'dark')
    }
  }, [isLightMode])

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center" style={{ backgroundColor: 'var(--color-bg)' }}>
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg"
            style={{ backgroundColor: '#168568' }}
          >
            <span className="text-white font-bold text-xl">E</span>
          </div>
          <div className="text-sm font-medium" style={{ color: 'var(--color-ink-secondary)' }}>
            Initializing EstateFlow…
          </div>
        </div>
      </div>
    )
  }

  // Route protection: unauthenticated users redirect to /login
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Multi-tenant safety gate: live users without an active agency membership wait here for an admin invite
  if (!isDemoSandbox && (!user.member?.is_active || !user.agency?.id)) {
    async function handleCheckInvite() {
      setCheckingInvite(true)
      setInviteStatusMsg(null)
      await refreshUser()
      setCheckingInvite(false)
      setInviteStatusMsg('No active invitation found yet. Confirm your Admin invited this exact email.')
    }

    return (
      <div className="min-h-screen w-screen flex items-center justify-center p-4" style={{ backgroundColor: 'var(--color-bg)' }}>
        <div className="max-w-md w-full card p-8 text-center space-y-5 border">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center mx-auto border"
            style={{ backgroundColor: 'rgba(198, 168, 117, 0.15)', borderColor: 'rgba(198, 168, 117, 0.35)', color: 'var(--color-champagne)' }}
          >
            <Clock size={28} />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
              Pending Workspace Assignment
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
              You are signed in as <strong style={{ color: 'var(--color-ink)' }}>{user.email}</strong>, but your account is not linked to an active agency workspace yet.
              Ask your Agency Administrator to send an invite to this exact email from their <strong>Team</strong> dashboard.
            </p>
          </div>

          {inviteStatusMsg && (
            <div className="p-3 rounded-lg border text-xs" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: 'var(--color-ink-secondary)' }}>
              {inviteStatusMsg}
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              onClick={handleCheckInvite}
              disabled={checkingInvite}
              className="btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw size={14} className={checkingInvite ? 'animate-spin' : ''} />
              {checkingInvite ? 'Checking Invitations…' : 'Check Invitation Status'}
            </button>
            <button
              onClick={() => signOut()}
              className="btn-secondary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app-layout">
      {/* Desktop Sidebar */}
      <div
        className="app-sidebar hidden md:block"
        style={{ width: sidebarCollapsed ? 68 : 260 }}
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(c => !c)}
        />
      </div>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ backgroundColor: 'var(--color-sidebar)' }}
      >
        <Sidebar
          collapsed={false}
          onToggle={() => setMobileMenuOpen(false)}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      </div>

      {/* Main Content Area */}
      <div className="app-main min-w-0">
        {/* Isolated Demo Sandbox Banner */}
        {isDemoSandbox && (
          <div
            className="px-4 py-2 text-xs flex items-center justify-between border-b z-20"
            style={{
              backgroundColor: 'rgba(198, 168, 117, 0.15)',
              borderColor: 'rgba(198, 168, 117, 0.3)',
              color: 'var(--color-champagne)',
            }}
          >
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="flex-shrink-0 animate-pulse text-amber-400" />
              <span>
                <strong>DEMO SANDBOX ACTIVE:</strong> Viewing simulated data for Nexus Realty (Persona: <span className="uppercase font-bold" style={{ color: 'var(--color-ink)' }}>{user?.role}</span>). No production changes will be saved.
              </span>
            </div>
            <button
              onClick={exitDemoSandbox}
              className="px-2.5 py-1 rounded text-[11px] font-semibold border hover:bg-black/10 transition-colors"
              style={{ borderColor: 'rgba(198, 168, 117, 0.4)', color: 'var(--color-ink)' }}
            >
              Exit Sandbox
            </button>
          </div>
        )}

        <TopNav
          isLightMode={isLightMode}
          onToggleTheme={() => setIsLightMode(l => !l)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main className="app-content fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
