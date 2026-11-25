import React, { useState, useRef, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Bell, Search, LogOut, User, Moon, Sun, ChevronDown, Menu,
  Building2, Briefcase, Users, X
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getInitials, formatRelativeTime } from '@/lib/utils'
import { notificationsService } from '@/services'
import type { GlobalSearchResults } from '@/services/notifications.service'
import type { Notification } from '@/types/database.types'

interface TopNavProps {
  isLightMode: boolean
  onToggleTheme: () => void
  onOpenMobileMenu: () => void
}

export function TopNav({ isLightMode, onToggleTheme, onOpenMobileMenu }: TopNavProps) {
  const { user, signOut, isDemoSandbox, isConfigured } = useAuth()
  const navigate = useNavigate()

  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchResults, setSearchResults] = useState<GlobalSearchResults | null>(null)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)

  const notifRef = useRef<HTMLDivElement>(null)
  const userRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  const [notifications, setNotifications] = useState<Notification[]>([])
  const unreadCount = notifications.filter(n => !n.is_read).length

  useEffect(() => {
    let active = true
    notificationsService.fetchNotifications().then(data => {
      if (active) setNotifications(data)
    })
    return () => { active = false }
  }, [user?.id, isDemoSandbox])

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null)
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      try {
        const res = await notificationsService.globalSearch(searchQuery)
        if (active) setSearchResults(res)
      } catch {
        if (active) setSearchResults({ properties: [], leads: [], contacts: [] })
      }
    }, 180)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [searchQuery])

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false)
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setShowUserMenu(false)
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  async function markAllRead() {
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    await notificationsService.markAllNotificationsRead()
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <header
      className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4 border-b flex-shrink-0 select-none z-30 transition-colors"
      style={{
        backgroundColor: 'var(--color-sidebar)',
        borderColor: 'var(--color-border)',
      }}
    >
      {/* Mobile Hamburger & Brand Icon */}
      <div className="flex items-center gap-3 md:hidden">
        <button
          onClick={onOpenMobileMenu}
          className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:bg-[var(--color-surface-hover)] transition-colors"
          style={{ color: 'var(--color-ink)' }}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <span className="font-bold text-sm tracking-tight" style={{ color: 'var(--color-ink)' }}>EstateFlow</span>
      </div>

      {/* Global Search Bar */}
      <div className="relative flex-1 max-w-md hidden sm:block" ref={searchRef}>
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--color-ink-muted)' }}
          />
          <input
            type="text"
            placeholder="Search properties, leads, contacts… (Ctrl+K)"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value)
              setSearchOpen(true)
            }}
            onFocus={() => setSearchOpen(true)}
            className="w-full pl-9 pr-10 py-1.5 text-xs rounded-lg border transition-all"
            style={{
              backgroundColor: 'var(--color-surface-elevated)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-ink)',
            }}
          />
          {searchQuery && (
            <button
              onClick={() => { setSearchQuery(''); setSearchOpen(false) }}
              className="absolute right-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 text-xs"
              style={{ color: 'var(--color-ink)' }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Global Search Results Dropdown */}
        {searchOpen && searchResults && (
          <div
            className="absolute left-0 right-0 top-full mt-2 rounded-xl border shadow-2xl p-2 z-50 overflow-hidden"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-strong)' }}
          >
            {searchResults.properties.length === 0 &&
             searchResults.leads.length === 0 &&
             searchResults.contacts.length === 0 ? (
              <div className="p-4 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                No matching records found for "{searchQuery}"
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                {/* Properties */}
                {searchResults.properties.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--color-ink-muted)' }}>
                      <Building2 size={11} className="text-emerald-500" /> Properties
                    </div>
                    {searchResults.properties.map(p => (
                      <Link
                        key={p.id}
                        to={`/properties/${p.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between p-2 rounded-lg text-xs hover:bg-[var(--color-surface-hover)] transition-colors"
                      >
                        <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>{p.title}</span>
                        <span className="text-[10px] font-mono ml-2" style={{ color: 'var(--color-ink-muted)' }}>{p.ref_id}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Leads */}
                {searchResults.leads.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--color-ink-muted)' }}>
                      <Briefcase size={11} className="text-amber-500" /> Leads
                    </div>
                    {searchResults.leads.map(l => (
                      <Link
                        key={l.id}
                        to={`/leads/${l.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between p-2 rounded-lg text-xs hover:bg-[var(--color-surface-hover)] transition-colors"
                      >
                        <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>{l.full_name}</span>
                        <span className="text-[10px] capitalize text-emerald-500 ml-2">{l.stage}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Contacts */}
                {searchResults.contacts.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--color-ink-muted)' }}>
                      <Users size={11} className="text-blue-500" /> Contacts
                    </div>
                    {searchResults.contacts.map(c => (
                      <Link
                        key={c.id}
                        to={`/contacts/${c.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between p-2 rounded-lg text-xs hover:bg-[var(--color-surface-hover)] transition-colors"
                      >
                        <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>{c.full_name}</span>
                        <span className="text-[10px] ml-2" style={{ color: 'var(--color-ink-muted)' }}>{c.city}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5 ml-auto">
        {/* Backend Status Indicator */}
        <div
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
          style={{
            backgroundColor: isDemoSandbox
              ? 'rgba(198, 168, 117, 0.12)'
              : isConfigured
                ? 'rgba(16, 185, 129, 0.12)'
                : 'rgba(239, 68, 68, 0.12)',
            borderColor: isDemoSandbox
              ? 'rgba(198, 168, 117, 0.25)'
              : isConfigured
                ? 'rgba(16, 185, 129, 0.25)'
                : 'rgba(239, 68, 68, 0.25)',
            color: isDemoSandbox
              ? 'var(--color-champagne)'
              : isConfigured
                ? '#10B981'
                : '#F87171',
          }}
          title={isDemoSandbox ? 'Running in isolated Demo Sandbox' : isConfigured ? 'Connected to live Supabase database' : 'Supabase credentials missing'}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor: isDemoSandbox
                ? 'var(--color-champagne)'
                : isConfigured
                  ? '#10B981'
                  : '#EF4444',
            }}
          />
          {isDemoSandbox ? 'Demo Sandbox' : isConfigured ? 'Supabase Live' : 'Offline'}
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={onToggleTheme}
          className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors"
          style={{ color: 'var(--color-ink-muted)' }}
          aria-label={isLightMode ? 'Switch to Dark Mode (Midnight Emerald)' : 'Switch to Light Mode'}
          title={isLightMode ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        >
          {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              setShowNotifications(n => !n)
              setShowUserMenu(false)
            }}
            className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors relative"
            style={{ color: 'var(--color-ink-muted)' }}
            aria-label="View notifications"
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full text-white text-[9px] font-bold flex items-center justify-center shadow"
                style={{ backgroundColor: '#EF4444' }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-xl border shadow-2xl z-50 overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-strong)' }}
            >
              <div
                className="px-4 py-3 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-emerald-500/20 text-emerald-500">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-[11px] font-semibold text-emerald-500 hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                    You're all caught up — no notifications yet.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      className="p-3.5 hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer"
                      style={{ borderColor: 'var(--color-border)' }}
                      onClick={async () => {
                        if (!n.is_read) {
                          setNotifications(prev => prev.map(item => (item.id === n.id ? { ...item, is_read: true } : item)))
                          await notificationsService.markNotificationRead(n.id)
                        }
                        if (n.link) navigate(n.link)
                        setShowNotifications(false)
                      }}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>{n.title}</span>
                        {!n.is_read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs leading-relaxed mb-1" style={{ color: 'var(--color-ink-muted)' }}>{n.body}</p>
                      <span className="text-[10px]" style={{ color: 'var(--color-ink-muted)' }}>
                        {formatRelativeTime(n.created_at)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={userRef}>
          <button
            onClick={() => {
              setShowUserMenu(u => !u)
              setShowNotifications(false)
            }}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shadow"
              style={{ backgroundColor: '#168568' }}
            >
              {user ? getInitials(user.profile.full_name) : 'U'}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-semibold leading-tight" style={{ color: 'var(--color-ink)' }}>
                {user?.profile.full_name || 'Agency Member'}
              </span>
              <span className="text-[10px] capitalize" style={{ color: 'var(--color-ink-muted)' }}>
                {user?.role || 'agent'}
              </span>
            </div>
            <ChevronDown size={14} style={{ color: 'var(--color-ink-muted)' }} className="hidden sm:block" />
          </button>

          {showUserMenu && (
            <div
              className="absolute right-0 top-full mt-2 w-56 rounded-xl border shadow-2xl p-2 z-50"
              style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-strong)' }}
            >
              <div className="p-2 border-b mb-1" style={{ borderColor: 'var(--color-border)' }}>
                <div className="font-semibold text-xs truncate" style={{ color: 'var(--color-ink)' }}>
                  {user?.profile.full_name}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--color-ink-muted)' }}>{user?.email}</div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span
                    className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded"
                    style={{ backgroundColor: 'rgba(22, 133, 104, 0.25)', color: '#10B981' }}
                  >
                    {user?.role}
                  </span>
                  <span className="text-[10px] truncate" style={{ color: 'var(--color-ink-muted)' }}>
                    {user?.agency?.name}
                  </span>
                </div>
              </div>

              <Link
                to="/settings"
                onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors"
                style={{ color: 'var(--color-ink)' }}
              >
                <User size={14} /> Profile & Settings
              </Link>

              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg text-red-500 hover:bg-red-500/10 transition-colors mt-1"
              >
                <LogOut size={14} /> Sign Out of EstateFlow
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
