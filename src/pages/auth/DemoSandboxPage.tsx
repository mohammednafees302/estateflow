import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Shield, UserCheck, KeyRound, Sparkles, ArrowRight, ArrowLeft, Info } from 'lucide-react'
import type { UserRole } from '@/types/database.types'

export function DemoSandboxPage() {
  const { enterDemoSandbox } = useAuth()
  const navigate = useNavigate()

  function handleLaunch(role: UserRole) {
    enterDemoSandbox(role)
    navigate('/dashboard')
  }

  return (
    <div className="fade-in max-w-lg mx-auto">
      <Link
        to="/login"
        className="inline-flex items-center gap-1.5 text-xs font-semibold mb-6 hover:opacity-80 transition-opacity"
        style={{ color: '#168568' }}
      >
        <ArrowLeft size={14} /> Back to Production Sign In
      </Link>

      <div className="mb-6">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-2.5 border"
          style={{ backgroundColor: 'rgba(198, 168, 117, 0.15)', borderColor: 'rgba(198, 168, 117, 0.3)', color: 'var(--color-champagne)' }}>
          <Sparkles size={13} /> Offline Simulation
        </div>
        <h2 className="text-2xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-ink)' }}>
          EstateFlow Demo Sandbox
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          Experience the CRM features in an isolated environment with pre-seeded data for <strong>Nexus Realty Partners (Mumbai)</strong>.
        </p>
      </div>

      {/* Sandbox Disclaimer Box */}
      <div
        className="mb-6 p-4 rounded-xl border text-xs leading-relaxed flex items-start gap-3"
        style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}
      >
        <Info size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
        <div style={{ color: 'var(--color-ink-secondary)' }}>
          <strong>Decoupled from Production:</strong> This sandbox does not connect to live databases or persist changes to Supabase. You can explore agency workflows under any of the 3 pre-configured roles below.
        </div>
      </div>

      {/* Persona Selection Cards */}
      <div className="space-y-3 mb-6">
        {/* Admin Card */}
        <div
          onClick={() => handleLaunch('admin')}
          className="p-4 rounded-xl border transition-all cursor-pointer hover:border-[#168568] hover:translate-x-1"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-emerald-500/15 text-emerald-400">
                <Shield size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm" style={{ color: 'var(--color-ink)' }}>Arjun Krishnamurthy</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                    Agency Owner (Admin)
                  </span>
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                  Full executive control, commission policies, team invites, and RLS configurations.
                </div>
              </div>
            </div>
            <ArrowRight size={16} className="text-emerald-500" />
          </div>
        </div>

        {/* Agent Card */}
        <div
          onClick={() => handleLaunch('agent')}
          className="p-4 rounded-xl border transition-all cursor-pointer hover:border-[#168568] hover:translate-x-1"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-amber-500/15 text-amber-400">
                <UserCheck size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm" style={{ color: 'var(--color-ink)' }}>Priya Venkatesh</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
                    Senior Broker (Agent)
                  </span>
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                  Portfolio management, buyer negotiation, site visit scheduling, and deals pipeline.
                </div>
              </div>
            </div>
            <ArrowRight size={16} className="text-amber-400" />
          </div>
        </div>

        {/* Receptionist Card */}
        <div
          onClick={() => handleLaunch('receptionist')}
          className="p-4 rounded-xl border transition-all cursor-pointer hover:border-[#168568] hover:translate-x-1"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-blue-500/15 text-blue-400">
                <KeyRound size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm" style={{ color: 'var(--color-ink)' }}>Deepa Ramachandran</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400">
                    Front Desk (Receptionist)
                  </span>
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                  Visitor reception, incoming lead dispatch, property inquiries, and calendar booking.
                </div>
              </div>
            </div>
            <ArrowRight size={16} className="text-blue-400" />
          </div>
        </div>
      </div>

      <div className="text-center">
        <Link
          to="/login"
          className="text-xs underline hover:opacity-80 transition-opacity"
          style={{ color: 'var(--color-ink-muted)' }}
        >
          Return to Production Login
        </Link>
      </div>
    </div>
  )
}
