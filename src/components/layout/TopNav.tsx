import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Search, LogOut, User, Moon, Sun, ChevronDown } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getInitials, formatRelativeTime } from '@/lib/utils'
import { DEMO_NOTIFICATIONS } from '@/lib/demo/data'

interface TopNavProps {
  darkMode: boolean
  onToggleDark: () => void
}

export function TopNav({ darkMode, onToggleDark }: TopNavProps) {
  const { user, signOut, isDemo } = useAuth()
  const navigate = useNavigate()
  const [showNotifications, setShowNotifications] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const notifications = DEMO_NOTIFICATIONS
  const unreadCount = notifications.filter(n => !n.is_read).length

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <header className="app-topnav">
      {/* Search */}
      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--color-ink-muted)' }}
          />
          <input
            type="text"
            placeholder="Search properties, leads, contacts…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border transition-colors"
            style={{
              background: 'var(--color-ivory)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-ink)',
              outline: 'none',
            }}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {/* Demo mode badge */}
        {isDemo && (
          <span
            className="px-2 py-1 rounded text-xs font-semibold"
            style={{ background: 'var(--color-champagne-light)', color: 'var(--color-champagne)' }}
          >
            DEMO
          </span>
        )}

        {/* Dark mode toggle */}
        <button
          onClick={onToggleDark}
          className="p-2 rounded-lg transition-colors hover:bg-gray-100"
          aria-label="Toggle dark mode"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifications(!showNotifications); setShowUserMenu(false) }}
            className="p-2 rounded-lg transition-colors hover:bg-gray-100 relative"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span
                className="absolute top-1 right-1 w-4 h-4 rounded-full text-white text-xs flex items-center justify-center font-bold"
                style={{ background: 'var(--color-danger)', fontSize: 10 }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              className="absolute right-0 top-full mt-2 w-80 rounded-xl border shadow-lg z-50"
              style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              <div className="p-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">Notifications</span>
                  {unreadCount > 0 && (
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: 'var(--color-emerald-light)', color: 'var(--color-emerald)' }}
                    >
                      {unreadCount} new
                    </span>
                  )}
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto">
                {notifications.map(n => (
                  <div
                    key={n.id}
                    className="p-4 border-b last:border-b-0 cursor-pointer hover:bg-gray-50 transition-colors"
                    style={{ borderColor: 'var(--color-border)' }}
                    onClick={() => { setShowNotifications(false); if (n.link) navigate(n.link) }}
                  >
                    <div className="flex items-start gap-3">
                      {!n.is_read && (
                        <div
                          className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                          style={{ background: 'var(--color-emerald)' }}
                        />
                      )}
                      <div className={!n.is_read ? '' : 'ml-5'}>
                        <div className="font-medium text-sm">{n.title}</div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{n.body}</div>
                        <div className="text-xs mt-1" style={{ color: 'var(--color-ink-subtle)' }}>
                          {formatRelativeTime(n.created_at)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div className="relative">
          <button
            onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false) }}
            className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold"
              style={{ background: 'var(--color-emerald)' }}
            >
              {user ? getInitials(user.profile.full_name) : 'U'}
            </div>
            <div className="text-left hidden sm:block">
              <div className="text-sm font-medium leading-tight">{user?.profile.full_name ?? 'Guest'}</div>
              <div className="text-xs capitalize" style={{ color: 'var(--color-ink-muted)' }}>{user?.role}</div>
            </div>
            <ChevronDown size={14} style={{ color: 'var(--color-ink-muted)' }} />
          </button>

          {showUserMenu && (
            <div
              className="absolute right-0 top-full mt-2 w-48 rounded-xl border shadow-lg z-50 overflow-hidden"
              style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              <button
                onClick={() => { navigate('/settings'); setShowUserMenu(false) }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50 transition-colors"
              >
                <User size={15} />
                Profile & Settings
              </button>
              <div className="border-t" style={{ borderColor: 'var(--color-border)' }} />
              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-red-50 transition-colors"
                style={{ color: 'var(--color-danger)' }}
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
