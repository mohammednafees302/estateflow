import React, { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Building2, Users, UserCheck, CheckSquare,
  Calendar, BarChart3, Settings, ChevronLeft, ChevronRight,
  Home, Briefcase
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
  { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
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
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { user } = useAuth()
  const location = useLocation()

  const visibleItems = NAV_ITEMS.filter(item => {
    if (!item.roles) return true
    return user && item.roles.includes(user.role)
  })

  return (
    <aside className="sidebar h-full flex flex-col" style={{ background: '#17201D' }}>
      {/* Logo */}
      <div className="sidebar-logo">
        <div
          className="flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ width: 36, height: 36, background: '#176B52' }}
        >
          <Home size={18} color="white" />
        </div>
        {!collapsed && (
          <div>
            <div className="font-bold text-white text-base leading-tight">EstateFlow</div>
            <div className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
              {user?.agency?.name ?? 'Demo Agency'}
            </div>
          </div>
        )}
        <button
          onClick={onToggle}
          className="ml-auto p-1 rounded transition-colors"
          style={{ color: 'rgba(255,255,255,0.4)' }}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav flex-1">
        {!collapsed && (
          <div className="sidebar-nav-label">Navigation</div>
        )}
        {visibleItems.map(item => {
          const isActive = location.pathname.startsWith(item.to)
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'sidebar-nav-item',
                isActive && 'active',
                collapsed && 'justify-center'
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* User Footer */}
      <div className="sidebar-footer">
        <div
          className={cn(
            'flex items-center gap-2',
            collapsed && 'justify-center'
          )}
        >
          <div
            className="flex items-center justify-center rounded-full text-white text-xs font-semibold flex-shrink-0"
            style={{ width: 32, height: 32, background: '#176B52' }}
          >
            {user ? getInitials(user.profile.full_name) : 'U'}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-white text-sm font-medium truncate">
                {user?.profile.full_name ?? 'Guest'}
              </div>
              <div className="text-xs capitalize" style={{ color: 'rgba(255,255,255,0.4)' }}>
                {user?.role ?? 'admin'}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
