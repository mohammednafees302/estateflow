import React, { useState, useEffect } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'

export function AppLayout() {
  const { user, isLoading } = useAuth()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('estateflow_dark') === 'true'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('estateflow_dark', String(darkMode))
  }, [darkMode])

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center" style={{ background: 'var(--color-ivory)' }}>
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center"
            style={{ background: 'var(--color-emerald)' }}
          >
            <span className="text-white font-bold text-lg">E</span>
          </div>
          <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Loading EstateFlow…</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <div
        className="app-sidebar"
        style={{ width: sidebarCollapsed ? 64 : 260 }}
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(c => !c)}
        />
      </div>

      {/* Main area */}
      <main className="app-main min-w-0">
        <TopNav darkMode={darkMode} onToggleDark={() => setDarkMode(d => !d)} />
        <div className="app-content fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
