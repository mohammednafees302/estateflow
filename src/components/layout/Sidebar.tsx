import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Building2, Users, UserCheck, CheckSquare,
  Calendar, BarChart3, Settings, ChevronLeft, ChevronRight,
  Briefcase, X, LogOut, ShieldCheck
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { getInitials } from '@/lib/utils'

interface NavItem {
  label: string
  icon: React.ElementType
  to: string
  roles?: string[]
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', icon: LayoutDashboard, to: '/dashboard' },
  { label: 'Properties', icon: Building2, to: '/properties' },
  { label: 'Leads', icon: Briefcase, to: '/leads' },
  { label: 'Contacts', icon: Users, to: '/contacts' },
  { label: 'Tasks', icon: CheckSquare, to: '/tasks' },
  { label: 'Site Visits', icon: Calendar, to: '/site-visits' },
  { label: 'Reports', icon: BarChart3, to: '/reports', roles: ['admin'] },
  { label: 'Team', icon: UserCheck, to: '/team', roles: ['admin'] },
  { label: 'Settings', icon: Settings, to: '/settings' },
]

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  onCloseMobile?: () => void
}

export function Sidebar({ collapsed, onToggle, onCloseMobile }: SidebarProps) {
  const { user, signOut } = useAuth()
  const location = useLocation()

  const visibleItems = NAV_ITEMS.filter(item => {
    if (!item.roles) return true
    return user && item.roles.includes(user.role)
  })

  return (
    <aside
      className="h-full flex flex-col select-none"
      style={{ backgroundColor: 'var(--color-sidebar)', borderRight: '1px solid var(--color-border)' }}
    >
      {/* Brand & Agency Header */}
      <div
        className="h-16 px-4 flex items-center justify-between border-b flex-shrink-0"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md"
            style={{ backgroundColor: '#168568' }}
          >
            <Building2 size={19} color="#FFFFFF" />
          </div>
          {!collapsed && (
            <div className="min-w-0 truncate">
              <span className="font-bold text-sm tracking-tight block" style={{ color: 'var(--color-ink)' }}>EstateFlow</span>
              <span className="text-[11px] truncate block font-medium" style={{ color: 'var(--color-champagne)' }}>
                {user?.agency?.name || 'Nexus Realty'}
              </span>
            </div>
          )}
        </div>

        {/* Mobile close button or Desktop collapse toggle */}
        {onCloseMobile ? (
          <button
            onClick={onCloseMobile}
            className="p-1 rounded-lg opacity-70 hover:opacity-100 md:hidden"
            style={{ color: 'var(--color-ink-muted)' }}
            aria-label="Close mobile navigation"
          >
            <X size={18} />
          </button>
        ) : (
          <button
            onClick={onToggle}
            className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:bg-[var(--color-surface-hover)] transition-colors hidden md:block"
            style={{ color: 'var(--color-ink-muted)' }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 flex flex-col gap-1">
        {!collapsed && (
          <div className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            Agency Management
          </div>
        )}

        {visibleItems.map(item => {
          const isActive = location.pathname.startsWith(item.to)
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={cn(
                'sidebar-nav-item',
                isActive && 'active',
                collapsed && 'justify-center px-0'
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={18} className="flex-shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* User & Role Footer */}
      <div
        className="p-3 border-t flex-shrink-0"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-elevated)' }}
      >
        <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 text-white shadow"
            style={{ backgroundColor: '#168568' }}
          >
            {user ? getInitials(user.profile.full_name) : 'U'}
          </div>

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate" style={{ color: 'var(--color-ink)' }}>
                {user?.profile?.full_name || 'Agency Member'}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded"
                  style={{
                    backgroundColor: user?.role === 'admin' ? 'rgba(22, 133, 104, 0.25)' : 'rgba(198, 168, 117, 0.2)',
                    color: user?.role === 'admin' ? '#10B981' : 'var(--color-champagne)',
                  }}
                >
                  {user?.role || 'agent'}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--color-ink-muted)' }}>· Active</span>
              </div>
            </div>
          )}

          {!collapsed && (
            <button
              onClick={() => signOut()}
              className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:text-red-500 hover:bg-red-500/10 transition-colors ml-auto"
              style={{ color: 'var(--color-ink-muted)' }}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
