import React from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Home } from 'lucide-react'

export function AuthLayout() {
  const { user, isLoading } = useAuth()

  if (isLoading) return null

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div
      className="min-h-screen flex"
      style={{ background: 'var(--color-ivory)' }}
    >
      {/* Left brand panel */}
      <div
        className="hidden lg:flex flex-col justify-between p-12 w-[480px] flex-shrink-0"
        style={{ background: '#17201D' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: '#176B52' }}
          >
            <Home size={20} color="white" />
          </div>
          <span className="text-white font-bold text-xl">EstateFlow</span>
        </div>

        <div>
          <h1 className="text-white text-heading-1 mb-4" style={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.2 }}>
            Manage your agency<br />with confidence.
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, fontSize: 15 }}>
            EstateFlow centralises your property listings, leads, contacts, and
            team operations into a single, professional platform built for Indian
            real estate agencies.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Properties Managed', value: '500+' },
            { label: 'Lead Conversion', value: '38%' },
            { label: 'Active Agents', value: '24' },
            { label: 'Cities Served', value: '8' },
          ].map(stat => (
            <div key={stat.label} className="rounded-lg p-4" style={{ background: 'rgba(255,255,255,0.05)' }}>
              <div className="text-white font-bold text-xl">{stat.value}</div>
              <div className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ background: '#176B52' }}
            >
              <Home size={16} color="white" />
            </div>
            <span className="font-bold text-lg" style={{ color: 'var(--color-ink)' }}>EstateFlow</span>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
