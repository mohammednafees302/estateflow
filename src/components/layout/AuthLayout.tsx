import React, { useState, useEffect } from 'react'
import { Outlet, Navigate, Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Building2, ShieldCheck, Award, Moon, Sun } from 'lucide-react'

export function AuthLayout() {
  const { user, isLoading, isConfigured } = useAuth()
  const location = useLocation()
  const isWideAuthForm = location.pathname === '/signup' || location.pathname === '/forgot-password'

  const [isLightMode, setIsLightMode] = useState(() => {
    return localStorage.getItem('estateflow_theme') === 'light'
  })

  useEffect(() => {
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
            className="w-12 h-12 rounded-xl flex items-center justify-center animate-pulse"
            style={{ backgroundColor: '#168568' }}
          >
            <Building2 size={24} color="#FFFFFF" />
          </div>
          <span className="text-sm font-medium" style={{ color: 'var(--color-ink-secondary)' }}>Authenticating EstateFlow…</span>
        </div>
      </div>
    )
  }

  // If already authenticated, redirect to /dashboard (except during active recovery/reset flows)
  if (user && location.pathname !== '/reset-password' && location.pathname !== '/forgot-password') {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div
      className="min-h-screen w-full relative flex flex-col justify-between overflow-x-hidden transition-colors"
      style={{ backgroundColor: '#0C1712', color: 'var(--color-ink)' }}
    >
      {/* Full-Viewport Architectural Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center scale-105 pointer-events-none"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1600&auto=format&fit=crop')`,
        }}
      />

      {/* Full-Page Midnight Emerald Green Gradient Overlay */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: isLightMode
            ? 'linear-gradient(135deg, rgba(16, 48, 36, 0.90) 0%, rgba(22, 82, 62, 0.84) 50%, rgba(14, 34, 26, 0.94) 100%)'
            : 'linear-gradient(135deg, rgba(10, 23, 18, 0.93) 0%, rgba(16, 48, 36, 0.86) 50%, rgba(11, 21, 17, 0.96) 100%)',
        }}
      />

      {/* Ambient Emerald & Champagne Glow Accents */}
      <div
        className="fixed -top-24 -left-24 w-96 h-96 rounded-full blur-3xl opacity-25 pointer-events-none"
        style={{ backgroundColor: '#168568' }}
      />
      <div
        className="fixed top-1/3 right-[-6rem] w-96 h-96 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ backgroundColor: '#10B981' }}
      />
      <div
        className="fixed -bottom-24 left-1/3 w-80 h-80 rounded-full blur-3xl opacity-15 pointer-events-none"
        style={{ backgroundColor: '#C6A875' }}
      />

      {/* Top Full-Width Header Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-4 pb-2 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 group">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-105"
            style={{ backgroundColor: '#168568' }}
          >
            <Building2 size={22} color="#FFFFFF" />
          </div>
          <div>
            <span className="font-bold text-xl tracking-tight text-white">EstateFlow</span>
            <span className="block text-[10px] uppercase font-semibold tracking-widest" style={{ color: '#C6A875' }}>
              Agency Management
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-md"
            style={{
              backgroundColor: isConfigured ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
              borderColor: isConfigured ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)',
              color: isConfigured ? '#34D399' : '#F59E0B',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: isConfigured ? '#10B981' : '#F59E0B' }} />
            {isConfigured ? 'Supabase Live' : 'Backend Unconfigured'}
          </div>

          <button
            onClick={() => setIsLightMode(l => !l)}
            className="p-2 rounded-lg text-gray-200 hover:text-white hover:bg-white/10 transition-colors backdrop-blur-md border border-white/10"
            title={isLightMode ? 'Switch to Midnight Emerald' : 'Switch to Warm Ivory'}
            aria-label="Toggle theme"
          >
            {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      {/* Full-Page Centered Authentication Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4">
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-3 border backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(22, 133, 104, 0.22)',
            borderColor: 'rgba(52, 211, 153, 0.35)',
            color: '#6EE7B7',
          }}
        >
          <Award size={13} /> Premium Real Estate Operations
        </div>

        <div
          className={`w-full ${isWideAuthForm ? 'max-w-lg' : 'max-w-md'} rounded-2xl border p-5 sm:p-7 backdrop-blur-xl transition-all`}
          style={{
            backgroundColor: isLightMode ? 'rgba(255, 255, 255, 0.96)' : 'rgba(14, 24, 19, 0.88)',
            borderColor: isLightMode ? 'rgba(22, 133, 104, 0.25)' : 'rgba(36, 72, 55, 0.75)',
            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.65), 0 0 40px -10px rgba(22, 133, 104, 0.25)',
          }}
        >
          <Outlet />

          {!isConfigured && (
            <div
              className="mt-6 p-3.5 rounded-xl border text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--color-surface-elevated)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-ink-secondary)',
              }}
            >
              <div className="flex items-center gap-2 font-semibold mb-1" style={{ color: 'var(--color-champagne)' }}>
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                Production Authentication Notice
              </div>
              <p>
                Remote database credentials are not detected in <code className="px-1 py-0.5 rounded bg-black/10 dark:bg-black/40 text-emerald-500 font-mono">.env</code>. Arbitrary email logins are disabled in production. You can explore full features in the <Link to="/demo" className="underline font-semibold text-amber-400">Offline Demo Sandbox</Link> or connect your Supabase project.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Full-Width Bottom Security Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-5 pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-emerald-100/70">
        <div className="flex items-center gap-1.5">
          <ShieldCheck size={14} style={{ color: '#34D399' }} />
          <span>Enterprise-grade Row Level Security enforced · Multi-Tenant Architecture</span>
        </div>
        <span className="text-emerald-100/60">v2.4.0 · 2026 Production Edition</span>
      </footer>
    </div>
  )
}
