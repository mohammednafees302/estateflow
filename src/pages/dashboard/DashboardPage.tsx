import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2, Briefcase, Calendar, TrendingUp, CheckCircle2,
  IndianRupee, ArrowUpRight, ArrowDownRight, Clock, AlertTriangle,
  Users, Eye, ArrowRight, Filter, Loader2, AlertCircle
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid
} from 'recharts'
import {
  propertiesService, leadsService, tasksService, visitsService, teamService
} from '@/services'
import {
  filterRecordsByPeriod,
  computeRealizedRevenue,
  computeMonthlyRevenue,
  computeLeadFunnel,
  computeAcquisitionChannels,
  computeAgentPerformance,
} from '@/lib/analytics'
import { useAuth } from '@/contexts/AuthContext'
import { formatINR, formatDate, isOverdue, LEAD_STAGE_LABELS } from '@/lib/utils'
import type { AgencyMember, Lead, Property, SiteVisit, Task } from '@/types/database.types'

const PERIOD_OPTIONS = [
  { label: 'Last 7 days', value: '7d' },
  { label: 'Last 30 days', value: '30d' },
  { label: 'Last 90 days', value: '90d' },
  { label: 'All Time', value: 'all' },
]

interface KpiCardProps {
  icon: React.ElementType
  label: string
  value: string
  subvalue?: string
  change?: number
  accentColor: string
  accentBg: string
}

function KpiCard({
  icon: Icon,
  label,
  value,
  subvalue,
  change,
  accentColor,
  accentBg
}: KpiCardProps) {
  const isPositive = (change ?? 0) >= 0

  return (
    <div className="card card-hover flex flex-col justify-between relative overflow-hidden select-none cursor-default">
      <div
        className="absolute top-0 left-0 right-0 h-[2px] opacity-80"
        style={{ backgroundColor: accentColor }}
      />

      <div className="flex items-start justify-between gap-2 mb-3">
        <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
          {label}
        </span>
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: accentBg, color: accentColor }}
        >
          <Icon size={17} />
        </div>
      </div>

      <div>
        <div className="text-2xl font-bold tracking-tight mb-1 select-none" style={{ color: 'var(--color-ink)' }}>
          {value}
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {change !== undefined && (
            <span
              className="inline-flex items-center font-semibold"
              style={{ color: isPositive ? '#10B981' : '#EF4444' }}
            >
              {isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
              {Math.abs(change)}%
            </span>
          )}
          <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>
            {subvalue || 'vs previous period'}
          </span>
        </div>
      </div>
    </div>
  )
}

const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div
        className="p-3 rounded-xl border shadow-xl text-xs space-y-1 z-50 backdrop-blur-md"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
      >
        <div className="font-semibold pb-1 border-b" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}>
          {label}
        </div>
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5" style={{ color: 'var(--color-ink-muted)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || p.fill }} />
              {p.name}:
            </span>
            <span className="font-bold" style={{ color: 'var(--color-ink)' }}>
              {p.name.toLowerCase().includes('revenue') || p.name.toLowerCase().includes('value')
                ? formatINR(p.value)
                : p.value}
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export function DashboardPage() {
  const { user, isDemoSandbox } = useAuth()
  const [period, setPeriod] = useState('all')
  const [properties, setProperties] = useState<Property[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [visits, setVisits] = useState<SiteVisit[]>([])
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [propsData, leadsData, tasksData, visitsData, teamData] = await Promise.all([
        propertiesService.fetchProperties(),
        leadsService.fetchLeads(),
        tasksService.fetchTasks(),
        visitsService.fetchVisits(),
        teamService.fetchTeamMembers(),
      ])
      setProperties(propsData)
      setLeads(leadsData)
      setTasks(tasksData)
      setVisits(visitsData)
      setMembers(teamData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load agency dashboard metrics.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
    function handleSync() {
      if (isDemoSandbox) loadDashboard()
    }
    window.addEventListener('estateflow_demo_sync', handleSync)
    return () => window.removeEventListener('estateflow_demo_sync', handleSync)
  }, [isDemoSandbox, loadDashboard])

  const periodLeads = useMemo(() => filterRecordsByPeriod(leads, period), [leads, period])
  const periodVisits = useMemo(() => filterRecordsByPeriod(visits, period), [visits, period])

  const totalPropertiesCount = properties.length
  const availablePropertiesCount = properties.filter(p => p.status === 'available').length
  const liquidityPct = totalPropertiesCount > 0
    ? ((availablePropertiesCount / totalPropertiesCount) * 100).toFixed(1)
    : '0.0'

  const activePipelineLeads = periodLeads.filter(l => !['converted', 'lost'].includes(l.stage))
  const highPriorityLeadsCount = activePipelineLeads.filter(l => l.priority === 'high' || l.priority === 'urgent').length
  const closedDealsCount = periodLeads.filter(l => l.stage === 'converted').length
  const upcomingVisits = periodVisits.filter(v => v.status === 'scheduled')
  const overdueTasks = tasks.filter(t => t.status !== 'completed' && t.due_date && isOverdue(t.due_date))

  const realizedRevenue = useMemo(
    () => computeRealizedRevenue(properties, periodLeads, isDemoSandbox),
    [properties, periodLeads, isDemoSandbox]
  )

  const monthlyRevenue = useMemo(
    () => computeMonthlyRevenue(properties, periodLeads, isDemoSandbox),
    [properties, periodLeads, isDemoSandbox]
  )

  const totalChartRevenue = useMemo(
    () => monthlyRevenue.reduce((sum, m) => sum + (Number(m.revenue) || 0), 0),
    [monthlyRevenue]
  )

  const leadFunnel = useMemo(() => computeLeadFunnel(periodLeads), [periodLeads])
  const acquisitionChannels = useMemo(() => computeAcquisitionChannels(periodLeads), [periodLeads])
  const agentPerformance = useMemo(
    () => computeAgentPerformance(members, periodLeads, periodVisits),
    [members, periodLeads, periodVisits]
  )

  const propertyStatusData = [
    { name: 'Available', value: availablePropertiesCount, color: '#168568' },
    { name: 'Under Offer', value: properties.filter(p => p.status === 'under_offer').length, color: '#C6A875' },
    { name: 'Sold', value: properties.filter(p => p.status === 'sold').length, color: '#8B5CF6' },
    { name: 'Rented', value: properties.filter(p => p.status === 'rented').length, color: '#3B82F6' },
  ]

  return (
    <div className="fade-in space-y-6">
      {/* Page Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              {user?.profile?.full_name ? `Welcome back, ${user.profile.full_name}` : 'Executive Overview'}
            </h1>
            <span
              className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border"
              style={{ backgroundColor: 'rgba(22, 133, 104, 0.15)', borderColor: '#168568', color: '#10B981' }}
            >
              {user?.role === 'admin' ? 'Admin Command' : user?.role === 'agent' ? 'Broker Workspace' : 'Front Desk'}
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            Operational metrics and transaction volume for {user?.agency?.name || 'your agency workspace'}.
          </p>
        </div>

        {/* Date Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
          <Filter size={13} className="ml-2 mr-1 hidden sm:block" style={{ color: 'var(--color-ink-muted)' }} />
          {PERIOD_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{
                backgroundColor: period === opt.value ? '#168568' : 'transparent',
                color: period === opt.value ? '#FFFFFF' : 'var(--color-ink-secondary)',
                boxShadow: period === opt.value ? '0 2px 8px rgba(22, 133, 104, 0.35)' : 'none',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
          <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading agency command overview…
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <KpiCard
              icon={Building2}
              label="Total Properties"
              value={String(totalPropertiesCount)}
              subvalue={`${totalPropertiesCount} portfolio asset${totalPropertiesCount === 1 ? '' : 's'}`}
              accentColor="#168568"
              accentBg="rgba(22, 133, 104, 0.15)"
            />

            <KpiCard
              icon={Eye}
              label="Available"
              value={String(availablePropertiesCount)}
              subvalue={`${liquidityPct}% portfolio liquidity`}
              accentColor="#3B82F6"
              accentBg="rgba(59, 130, 246, 0.15)"
            />

            <KpiCard
              icon={Briefcase}
              label="Active Leads"
              value={String(activePipelineLeads.length)}
              subvalue={`${highPriorityLeadsCount} high/urgent priority`}
              accentColor="#F59E0B"
              accentBg="rgba(245, 158, 11, 0.15)"
            />

            <KpiCard
              icon={Calendar}
              label="Site Visits"
              value={String(periodVisits.length)}
              subvalue={`${upcomingVisits.length} upcoming scheduled`}
              accentColor="#8B5CF6"
              accentBg="rgba(139, 92, 246, 0.15)"
            />

            <KpiCard
              icon={CheckCircle2}
              label="Closed Deals"
              value={String(closedDealsCount)}
              subvalue={`${closedDealsCount} converted deal${closedDealsCount === 1 ? '' : 's'}`}
              accentColor="#10B981"
              accentBg="rgba(16, 185, 129, 0.15)"
            />

            <KpiCard
              icon={IndianRupee}
              label="Revenue"
              value={formatINR(realizedRevenue)}
              subvalue="Realized sales volume"
              accentColor="#C6A875"
              accentBg="rgba(198, 168, 117, 0.15)"
            />
          </div>

          {/* Row 1: Monthly Revenue & Property Status */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="card lg:col-span-2 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Monthly Transaction Revenue</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                      INR Volume
                    </span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                    Past 6-month gross transacted deal volume across agency listings
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold" style={{ color: 'var(--color-champagne)' }}>
                    {formatINR(totalChartRevenue)} 6M Total
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-emerald-500 justify-end">
                    <TrendingUp size={12} /> {isDemoSandbox ? 'Simulated' : 'Live'}
                  </div>
                </div>
              </div>

              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyRevenue} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="emeraldRevenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#168568" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#168568" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                      axisLine={{ stroke: 'var(--color-border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={v => v === 0 ? '₹0' : formatINR(v)}
                      tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      width={68}
                    />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Transacted Revenue"
                      stroke="#168568"
                      strokeWidth={2.5}
                      fill="url(#emeraldRevenueGradient)"
                      dot={{ r: 3, fill: '#10B981', strokeWidth: 1.5, stroke: 'var(--color-surface)' }}
                      activeDot={{ r: 6, fill: 'var(--color-champagne)', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Portfolio Status Donut */}
            <div className="card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Portfolio Status</span>
                  <span className="text-xs font-mono" style={{ color: 'var(--color-ink-muted)' }}>{totalPropertiesCount} Units</span>
                </div>
                <p className="text-xs mb-4" style={{ color: 'var(--color-ink-muted)' }}>Inventory availability breakdown</p>
              </div>

              <div className="relative w-full h-44 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={totalPropertiesCount > 0 ? propertyStatusData : [{ name: 'No Listings', value: 1, color: '#334155' }]}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={totalPropertiesCount > 0 ? 4 : 0}
                      dataKey="value"
                      stroke="var(--color-surface)"
                      strokeWidth={2}
                    >
                      {(totalPropertiesCount > 0 ? propertyStatusData : [{ name: 'No Listings', value: 1, color: '#334155' }]).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    {totalPropertiesCount > 0 && <Tooltip content={<CustomChartTooltip />} />}
                  </PieChart>
                </ResponsiveContainer>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold tracking-tight leading-none" style={{ color: 'var(--color-ink)' }}>
                    {totalPropertiesCount}
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-wider mt-1" style={{ color: 'var(--color-ink-muted)' }}>
                    Listings
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                {propertyStatusData.map(d => (
                  <div key={d.name} className="flex items-center justify-between text-xs p-1.5 rounded-lg" style={{ backgroundColor: 'var(--color-surface-elevated)' }}>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="truncate text-[11px]" style={{ color: 'var(--color-ink-secondary)' }}>{d.name}</span>
                    </div>
                    <span className="font-bold text-[11px]" style={{ color: 'var(--color-ink)' }}>
                      {totalPropertiesCount > 0 ? Math.round((d.value / totalPropertiesCount) * 100) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Lead Funnel Pipeline & Acquisition Channels Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="card lg:col-span-2 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Lead Conversion Funnel</span>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                    Stage distribution and conversion velocity across sales pipeline
                  </p>
                </div>
                <Link to="/leads" className="text-xs font-semibold text-emerald-500 hover:underline flex items-center gap-1">
                  View Kanban <ArrowRight size={12} />
                </Link>
              </div>

              <div className="space-y-3 my-auto">
                {leadFunnel.map((step, idx) => {
                  const stageColors = ['#3B82F6', '#6366F1', '#D97706', '#8B5CF6', '#F97316', '#10B981']
                  const color = stageColors[idx % stageColors.length]
                  return (
                    <div key={step.stage} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold flex items-center gap-2" style={{ color: 'var(--color-ink)' }}>
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                          {step.stage}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>{step.count} Leads</span>
                          <span className="font-bold text-[11px] w-14 text-right" style={{ color: 'var(--color-ink)' }}>
                            {step.percentage}% share
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full overflow-hidden p-0.5" style={{ backgroundColor: 'var(--color-surface-elevated)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${step.percentage}%`,
                            backgroundColor: color,
                            boxShadow: step.percentage > 0 ? `0 0 8px ${color}55` : 'none',
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Acquisition Channels</span>
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Sources</span>
                </div>
                <p className="text-xs mb-3" style={{ color: 'var(--color-ink-muted)' }}>Where incoming leads originate</p>
              </div>

              {acquisitionChannels.length === 0 ? (
                <div className="py-12 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                  No lead acquisition channels recorded yet.
                </div>
              ) : (
                <>
                  <div className="w-full h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={acquisitionChannels}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={68}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="var(--color-surface)"
                          strokeWidth={2}
                        >
                          {acquisitionChannels.map((entry, index) => (
                            <Cell key={`channel-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                    {acquisitionChannels.map(ch => (
                      <div key={ch.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ch.color }} />
                          <span className="text-[11px]" style={{ color: 'var(--color-ink-secondary)' }}>{ch.name}</span>
                        </div>
                        <span className="font-semibold text-[11px]" style={{ color: 'var(--color-ink)' }}>{ch.value} enquiries</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Row 3: Agent Performance & Active Pipeline */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Agent Conversion Analytics</span>
                  <Users size={16} style={{ color: 'var(--color-champagne)' }} />
                </div>
                <p className="text-xs mb-4" style={{ color: 'var(--color-ink-muted)' }}>Active inquiries vs successfully closed deals</p>
              </div>

              {agentPerformance.length === 0 ? (
                <div className="py-16 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                  No team performance data available yet.
                </div>
              ) : (
                <>
                  <div className="w-full h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={agentPerformance} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                        <XAxis
                          dataKey="shortName"
                          tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                          axisLine={{ stroke: 'var(--color-border)' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip content={<CustomChartTooltip />} />
                        <Bar dataKey="activeLeads" name="Active Leads" fill="#168568" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="converted" name="Closed Deals" fill="var(--color-champagne)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex items-center justify-center gap-6 pt-3 border-t text-xs" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-[#168568]" />
                      <span style={{ color: 'var(--color-ink-muted)' }}>Active Pipeline</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded" style={{ backgroundColor: 'var(--color-champagne)' }} />
                      <span style={{ color: 'var(--color-ink-muted)' }}>Closed Deals</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="card lg:col-span-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Active High-Value Opportunities</span>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Leads in active negotiation and visit stages</p>
                  </div>
                  <Link to="/leads" className="text-xs font-semibold text-emerald-500 hover:underline">
                    View all ({periodLeads.length})
                  </Link>
                </div>

                {activePipelineLeads.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>No active opportunities in your pipeline yet.</p>
                    <Link to="/leads/new" className="btn-primary text-xs px-3.5 py-1.5 inline-flex items-center gap-1">
                      + Register First Lead
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                    {activePipelineLeads.slice(0, 4).map(lead => (
                      <div key={lead.id} className="py-3 flex items-center justify-between gap-4" style={{ borderColor: 'var(--color-border)' }}>
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white flex-shrink-0"
                            style={{ backgroundColor: '#168568' }}
                          >
                            {lead.full_name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/leads/${lead.id}`}
                              className="text-xs font-semibold hover:text-emerald-500 transition-colors block truncate"
                              style={{ color: 'var(--color-ink)' }}
                            >
                              {lead.full_name}
                            </Link>
                            <span className="text-[11px] truncate block" style={{ color: 'var(--color-ink-muted)' }}>
                              Assigned: {lead.assigned_agent?.full_name || 'Unassigned'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 flex-shrink-0">
                          {lead.budget_max && (
                            <span className="text-xs font-semibold" style={{ color: 'var(--color-champagne)' }}>
                              {formatINR(lead.budget_max)}
                            </span>
                          )}
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: lead.stage === 'negotiation' ? 'rgba(249, 115, 22, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                              color: lead.stage === 'negotiation' ? '#FB923C' : '#60A5FA',
                            }}
                          >
                            {LEAD_STAGE_LABELS[lead.stage]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 4: Overdue Follow-ups & Upcoming Site Visits */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} className="text-red-500" />
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Overdue Follow-ups & Tasks</span>
                </div>
                {overdueTasks.length > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-red-500/20 text-red-500 border border-red-500/30">
                    {overdueTasks.length} Action Required
                  </span>
                )}
              </div>

              {overdueTasks.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-2" />
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>All agent follow-ups are up to date!</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {overdueTasks.slice(0, 4).map(t => (
                    <div
                      key={t.id}
                      className="p-3 rounded-xl border flex items-start justify-between gap-3"
                      style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'rgba(239, 68, 68, 0.25)' }}
                    >
                      <div className="space-y-1 min-w-0">
                        <span className="text-xs font-semibold block truncate" style={{ color: 'var(--color-ink)' }}>{t.title}</span>
                        <span className="text-[11px] flex items-center gap-1" style={{ color: 'var(--color-ink-muted)' }}>
                          <Clock size={11} className="text-red-500" />
                          Due {formatDate(t.due_date!)} · {(t.assigned_to_profile || t.assigned_agent)?.full_name || 'Unassigned'}
                        </span>
                      </div>
                      <Link
                        to="/tasks"
                        className="btn-secondary px-2.5 py-1 text-[11px] font-semibold text-emerald-500 flex-shrink-0"
                      >
                        Resolve
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-emerald-500" />
                  <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Upcoming Property Appointments</span>
                </div>
                <Link to="/site-visits" className="text-xs text-emerald-500 hover:underline">
                  View Calendar
                </Link>
              </div>

              {upcomingVisits.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar size={32} className="mx-auto mb-2" style={{ color: 'var(--color-ink-muted)' }} />
                  <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>No scheduled visits upcoming.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingVisits.slice(0, 4).map(v => {
                    const visitDateObj = new Date(`${v.visit_date}T00:00:00`)
                    return (
                      <div
                        key={v.id}
                        className="p-3 rounded-xl border flex items-center gap-3.5"
                        style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}
                      >
                        <div
                          className="w-12 h-12 rounded-xl flex flex-col items-center justify-center flex-shrink-0 border"
                          style={{ backgroundColor: 'rgba(22, 133, 104, 0.15)', borderColor: 'rgba(22, 133, 104, 0.3)' }}
                        >
                          <span className="text-[9px] uppercase font-bold text-emerald-500">
                            {visitDateObj.toLocaleString('en-IN', { month: 'short' })}
                          </span>
                          <span className="text-base font-bold leading-none" style={{ color: 'var(--color-ink)' }}>
                            {visitDateObj.getDate()}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-semibold block truncate" style={{ color: 'var(--color-ink)' }}>
                            {v.property?.title || 'Property Inspection'}
                          </span>
                          <span className="text-[11px] block truncate" style={{ color: 'var(--color-ink-muted)' }}>
                            {v.start_time} · Client: {v.contact?.full_name || 'Private Prospect'}
                          </span>
                        </div>

                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                          Confirmed
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
