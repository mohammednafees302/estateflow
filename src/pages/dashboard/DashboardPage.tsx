import React, { useState } from 'react'
import {
  Building2, Briefcase, Calendar, TrendingUp, CheckCircle,
  IndianRupee, ArrowUpRight, ArrowDownRight, Clock, AlertCircle,
  Users, Eye
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts'
import {
  DEMO_METRICS, DEMO_MONTHLY_REVENUE, DEMO_LEAD_FUNNEL,
  DEMO_LEADS, DEMO_TASKS, DEMO_SITE_VISITS, DEMO_MEMBERS, DEMO_PROPERTIES
} from '@/lib/demo/data'
import { formatINR, formatDate, formatRelativeTime, isOverdue, LEAD_STAGE_LABELS } from '@/lib/utils'

const PERIOD_OPTIONS = [
  { label: 'Last 7 days', value: '7d' },
  { label: 'Last 30 days', value: '30d' },
  { label: 'Last 90 days', value: '90d' },
]

const STAGE_COLORS: Record<string, string> = {
  new: '#3B82F6',
  contacted: '#6366F1',
  qualified: '#D97706',
  site_visit: '#7C3AED',
  negotiation: '#EA580C',
  converted: '#16A34A',
  lost: '#DC2626',
}

interface KpiCardProps {
  icon: React.ElementType
  label: string
  value: string
  change?: number
  iconBg?: string
  iconColor?: string
}

function KpiCard({ icon: Icon, label, value, change, iconBg = 'var(--color-emerald-light)', iconColor = 'var(--color-emerald)' }: KpiCardProps) {
  const isPositive = (change ?? 0) >= 0
  return (
    <div className="card card-hover">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium mb-2" style={{ color: 'var(--color-ink-muted)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            {label}
          </div>
          <div className="font-bold" style={{ fontSize: '1.625rem', color: 'var(--color-ink)', lineHeight: 1 }}>
            {value}
          </div>
          {change !== undefined && (
            <div className="flex items-center gap-1 mt-1.5">
              {isPositive
                ? <ArrowUpRight size={13} style={{ color: 'var(--color-success)' }} />
                : <ArrowDownRight size={13} style={{ color: 'var(--color-danger)' }} />
              }
              <span className="text-xs font-medium" style={{ color: isPositive ? 'var(--color-success)' : 'var(--color-danger)' }}>
                {Math.abs(change)}% vs last period
              </span>
            </div>
          )}
        </div>
        <div className="p-2.5 rounded-lg" style={{ background: iconBg }}>
          <Icon size={20} style={{ color: iconColor }} />
        </div>
      </div>
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg shadow-lg border p-3 text-sm" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
        <div className="font-medium mb-1">{label}</div>
        {payload.map(p => (
          <div key={p.name} style={{ color: p.color }}>
            {p.name}: {p.name.includes('evenue') ? formatINR(p.value) : p.value}
          </div>
        ))}
      </div>
    )
  }
  return null
}

export function DashboardPage() {
  const [period, setPeriod] = useState('30d')

  const metrics = DEMO_METRICS
  const leads = DEMO_LEADS
  const tasks = DEMO_TASKS
  const visits = DEMO_SITE_VISITS

  const overdueTasks = tasks.filter(t => t.status === 'pending' && t.due_date && isOverdue(t.due_date))
  const upcomingVisits = visits.filter(v => v.status === 'scheduled')
  const activePipelineLeads = leads.filter(l => !['converted', 'lost'].includes(l.stage))

  const leadFunnelData = DEMO_LEAD_FUNNEL
  const revenueData = DEMO_MONTHLY_REVENUE.map(m => ({
    ...m,
    revenue: m.revenue,
  }))

  const propertyStatusData = [
    { name: 'Available', value: DEMO_PROPERTIES.filter(p => p.status === 'available').length, color: '#16A34A' },
    { name: 'Under Offer', value: DEMO_PROPERTIES.filter(p => p.status === 'under_offer').length, color: '#D97706' },
    { name: 'Sold', value: DEMO_PROPERTIES.filter(p => p.status === 'sold').length, color: '#7C3AED' },
    { name: 'Rented', value: DEMO_PROPERTIES.filter(p => p.status === 'rented').length, color: '#2563EB' },
  ]

  return (
    <div className="fade-in">
      {/* Page Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Overview</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>Agency performance snapshot · Demo data</p>
        </div>
        <div className="flex gap-2">
          {PERIOD_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
              style={{
                background: period === opt.value ? 'var(--color-emerald)' : 'var(--color-surface)',
                color: period === opt.value ? 'white' : 'var(--color-ink-secondary)',
                border: `1px solid ${period === opt.value ? 'var(--color-emerald)' : 'var(--color-border)'}`,
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <KpiCard icon={Building2} label="Total Properties" value={String(metrics.total_properties)} change={12} />
        <KpiCard icon={Eye} label="Available" value={String(metrics.available_properties)} iconBg="#EFF6FF" iconColor="#2563EB" />
        <KpiCard icon={Briefcase} label="Active Leads" value={String(metrics.active_leads)} change={8} iconBg="#FFF7ED" iconColor="#EA580C" />
        <KpiCard icon={Calendar} label="Site Visits" value={String(metrics.site_visits)} iconBg="#F5F3FF" iconColor="#7C3AED" />
        <KpiCard icon={CheckCircle} label="Closed Deals" value={String(metrics.closed_deals)} change={25} iconBg="var(--color-success-bg)" iconColor="var(--color-success)" />
        <KpiCard icon={IndianRupee} label="Revenue" value={formatINR(metrics.revenue)} change={18} iconBg="var(--color-champagne-light)" iconColor="var(--color-champagne)" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Revenue Chart */}
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>Monthly Revenue</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Last 6 months revenue trend</div>
            </div>
            <TrendingUp size={18} style={{ color: 'var(--color-emerald)' }} />
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={revenueData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#176B52" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#176B52" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--color-ink-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => v === 0 ? '0' : formatINR(v)} tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} axisLine={false} tickLine={false} width={60} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#176B52" strokeWidth={2} fill="url(#revenueGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Property Status Pie */}
        <div className="card">
          <div className="text-sm font-semibold mb-5" style={{ color: 'var(--color-ink)' }}>Property Status</div>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={propertyStatusData} cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={3} dataKey="value">
                {propertyStatusData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-col gap-2 mt-3">
            {propertyStatusData.map(d => (
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                  <span className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{d.name}</span>
                </div>
                <span className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2 + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Lead Funnel */}
        <div className="card">
          <div className="text-sm font-semibold mb-5" style={{ color: 'var(--color-ink)' }}>Lead Pipeline</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={leadFunnelData} layout="vertical" margin={{ left: 0 }}>
              <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="stage" tick={{ fontSize: 12, fill: 'var(--color-ink-secondary)' }} axisLine={false} tickLine={false} width={72} />
              <Tooltip />
              <Bar dataKey="count" name="Leads" radius={[0, 4, 4, 0]}>
                {leadFunnelData.map((entry) => (
                  <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage.toLowerCase().replace(' ', '_')] ?? '#176B52'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Activity */}
        <div className="card lg:col-span-2">
          <div className="text-sm font-semibold mb-4" style={{ color: 'var(--color-ink)' }}>Active Pipeline</div>
          <div className="flex flex-col gap-3">
            {activePipelineLeads.slice(0, 5).map(lead => (
              <div key={lead.id} className="flex items-center gap-3 py-2 border-b last:border-b-0" style={{ borderColor: 'var(--color-border)' }}>
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0"
                  style={{ background: 'var(--color-emerald)' }}
                >
                  {lead.full_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: 'var(--color-ink)' }}>{lead.full_name}</div>
                  <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                    {lead.assigned_agent?.full_name ?? 'Unassigned'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {lead.budget_max && (
                    <span className="text-xs font-medium" style={{ color: 'var(--color-ink-secondary)' }}>
                      {formatINR(lead.budget_max)}
                    </span>
                  )}
                  <span
                    className="text-xs px-2 py-0.5 rounded-full font-medium"
                    style={{
                      background: 'var(--color-emerald-light)',
                      color: 'var(--color-emerald)',
                    }}
                  >
                    {LEAD_STAGE_LABELS[lead.stage]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Overdue Tasks */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle size={16} style={{ color: 'var(--color-danger)' }} />
            <span className="text-sm font-semibold">Overdue Tasks</span>
            {overdueTasks.length > 0 && (
              <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full text-white" style={{ background: 'var(--color-danger)' }}>
                {overdueTasks.length}
              </span>
            )}
          </div>
          {overdueTasks.length === 0 ? (
            <div className="text-center py-6">
              <CheckCircle size={28} className="mx-auto mb-2" style={{ color: 'var(--color-success)' }} />
              <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>No overdue tasks</div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {overdueTasks.map(task => (
                <div key={task.id} className="flex items-start gap-2">
                  <Clock size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--color-danger)' }} />
                  <div>
                    <div className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{task.title}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-danger)' }}>
                      Due {formatDate(task.due_date!)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Site Visits */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Calendar size={16} style={{ color: 'var(--color-emerald)' }} />
            <span className="text-sm font-semibold">Upcoming Visits</span>
          </div>
          {upcomingVisits.length === 0 ? (
            <div className="text-center py-6">
              <Calendar size={28} className="mx-auto mb-2" style={{ color: 'var(--color-ink-subtle)' }} />
              <div className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>No upcoming visits</div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {upcomingVisits.map(visit => (
                <div key={visit.id} className="flex items-start gap-3 pb-3 border-b last:border-b-0" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="text-center flex-shrink-0">
                    <div className="text-xs font-semibold" style={{ color: 'var(--color-emerald)' }}>
                      {new Date(visit.visit_date).toLocaleString('en-IN', { month: 'short' }).toUpperCase()}
                    </div>
                    <div className="text-lg font-bold leading-none" style={{ color: 'var(--color-ink)' }}>
                      {new Date(visit.visit_date).getDate()}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate" style={{ color: 'var(--color-ink)' }}>
                      {visit.property?.title ?? 'Property'}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                      {visit.start_time} · {visit.contact?.full_name ?? 'Contact'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Agents */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Users size={16} style={{ color: 'var(--color-champagne)' }} />
            <span className="text-sm font-semibold">Team Performance</span>
          </div>
          <div className="flex flex-col gap-3">
            {DEMO_MEMBERS.filter(m => m.role === 'agent').map((member, i) => {
              const agentLeads = DEMO_LEADS.filter(l => l.assigned_agent_id === member.user_id)
              const converted = agentLeads.filter(l => l.stage === 'converted').length
              const conversion = agentLeads.length > 0 ? Math.round((converted / agentLeads.length) * 100) : 0
              return (
                <div key={member.id} className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0"
                    style={{ background: i === 0 ? 'var(--color-emerald)' : 'var(--color-champagne)' }}
                  >
                    {member.profile?.full_name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{member.profile?.full_name}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>{agentLeads.length} leads · {converted} converted</div>
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--color-emerald)' }}>{conversion}%</div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
