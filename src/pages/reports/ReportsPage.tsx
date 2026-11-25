import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Download, Printer, ShieldAlert, ArrowLeft, Loader2, AlertCircle
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts'
import {
  propertiesService, leadsService, visitsService, teamService
} from '@/services'
import {
  filterRecordsByPeriod,
  computeMonthlyRevenue,
  computeAcquisitionChannels,
  computeAgentPerformance,
} from '@/lib/analytics'
import { useAuth } from '@/contexts/AuthContext'
import { formatINR } from '@/lib/utils'
import type { AgencyMember, Lead, Property, SiteVisit } from '@/types/database.types'

const STATUS_COLORS: Record<string, string> = {
  available: '#168568',
  under_offer: '#C6A875',
  sold: '#8B5CF6',
  rented: '#3B82F6',
  archived: '#6B7280',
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

export function ReportsPage() {
  const { user, isDemoSandbox } = useAuth()
  const [timeRange, setTimeRange] = useState<'30d' | 'quarter' | 'year' | 'all'>('all')
  const [properties, setProperties] = useState<Property[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [visits, setVisits] = useState<SiteVisit[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadReportsData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [propsData, leadsData, teamData, visitsData] = await Promise.all([
        propertiesService.fetchProperties(),
        leadsService.fetchLeads(),
        teamService.fetchTeamMembers(),
        visitsService.fetchVisits(),
      ])
      setProperties(propsData)
      setLeads(leadsData)
      setMembers(teamData)
      setVisits(visitsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load agency reports.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.role === 'admin') {
      loadReportsData()
    } else {
      setIsLoading(false)
    }
  }, [user?.role, isDemoSandbox, loadReportsData])

  const filteredLeads = useMemo(() => filterRecordsByPeriod(leads, timeRange), [leads, timeRange])
  const filteredVisits = useMemo(() => filterRecordsByPeriod(visits, timeRange), [visits, timeRange])

  const propertyStatusData = useMemo(() => {
    const counts: Record<string, number> = {}
    properties.forEach(p => {
      counts[p.status] = (counts[p.status] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({
      name: name.replace('_', ' ').toUpperCase(),
      value,
      color: STATUS_COLORS[name] || '#6B7280',
    }))
  }, [properties])

  const leadSourceData = useMemo(
    () => computeAcquisitionChannels(filteredLeads),
    [filteredLeads]
  )

  const monthlyRevenue = useMemo(
    () => computeMonthlyRevenue(properties, filteredLeads, isDemoSandbox),
    [properties, filteredLeads, isDemoSandbox]
  )

  const totalRevenue = useMemo(
    () => monthlyRevenue.reduce((sum, m) => sum + (Number(m.revenue) || 0), 0),
    [monthlyRevenue]
  )

  const agentPerformance = useMemo(
    () => computeAgentPerformance(members, filteredLeads, filteredVisits),
    [members, filteredLeads, filteredVisits]
  )

  // Role Protection Guard (after all hooks)
  if (user && user.role !== 'admin') {
    return (
      <div className="fade-in max-w-md mx-auto my-16 text-center card p-8 border-red-500/20">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4 border"
          style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#EF4444' }}
        >
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--color-ink)' }}>Access Restricted</h2>
        <p className="text-xs mb-6 leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          The Financial Analytics and Agency Performance Reports module requires <strong>Administrator</strong> privileges. Your active role is <span className="uppercase font-semibold text-amber-500">{user.role}</span>.
        </p>
        <Link to="/dashboard" className="btn-primary text-xs w-full py-2.5 font-semibold">
          <ArrowLeft size={14} /> Return to Dashboard
        </Link>
      </div>
    )
  }

  function handleExportCSV() {
    const headers = ['Metric', 'Category', 'Value', 'Details']
    const rows: string[][] = []

    rows.push(['Properties', 'Total', String(properties.length), 'Active inventory assets'])
    propertyStatusData.forEach(p => {
      rows.push(['Property Status', p.name, String(p.value), 'Properties in status'])
    })

    rows.push(['Leads', 'Total', String(filteredLeads.length), `Captured inquiries (${timeRange})`])
    leadSourceData.forEach(s => {
      rows.push(['Lead Source', s.name, String(s.value), 'Leads from source'])
    })

    agentPerformance.forEach(a => {
      rows.push([
        'Agent Performance',
        a.name,
        `${a.conversions} closed`,
        `${a.conversionRate}% conversion, ${formatINR(a.pipelineValue)} pipeline`,
      ])
    })

    const csvContent = 'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `EstateFlow_Executive_Report_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  function handlePrint() {
    window.print()
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Reports & Business Intelligence</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              Agency Analytics
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Audit portfolio performance, broker yield, lead sources, and transacted deal values.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={timeRange}
            onChange={e => setTimeRange(e.target.value as typeof timeRange)}
            className="luxury-select text-xs"
          >
            <option value="all">All Time</option>
            <option value="year">Year to Date</option>
            <option value="quarter">Last 90 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>

          <button
            onClick={handleExportCSV}
            className="btn-secondary text-xs px-3.5 py-2 font-semibold inline-flex items-center gap-1.5"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={handlePrint}
            className="btn-secondary text-xs px-3.5 py-2 font-semibold inline-flex items-center gap-1.5"
          >
            <Printer size={14} /> Print Audit
          </button>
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
          <Loader2 size={16} className="animate-spin text-emerald-500" /> Generating executive analytics…
        </div>
      ) : (
        <>
          {/* Row 1: Revenue & Inventory Status */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Transacted Deal Revenue</h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Historical monthly closed deal values</p>
                </div>
                <span className="text-xs font-bold" style={{ color: 'var(--color-champagne)' }}>
                  {formatINR(totalRevenue)} Total
                </span>
              </div>

              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyRevenue} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="reportsRevenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#168568" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#168568" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} axisLine={{ stroke: 'var(--color-border)' }} tickLine={false} />
                    <YAxis tickFormatter={v => v === 0 ? '₹0' : formatINR(v)} tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }} axisLine={false} tickLine={false} width={68} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#168568" strokeWidth={2.5} fill="url(#reportsRevenueGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card space-y-4">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Inventory Status</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Distribution across asset lifecycle</p>
              </div>

              {propertyStatusData.length === 0 ? (
                <div className="py-12 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                  No properties registered yet.
                </div>
              ) : (
                <>
                  <div className="w-full h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={propertyStatusData}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={68}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="var(--color-surface)"
                          strokeWidth={2}
                        >
                          {propertyStatusData.map((entry, index) => (
                            <Cell key={`status-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
                    {propertyStatusData.map(d => (
                      <div key={d.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                          <span className="text-[11px]" style={{ color: 'var(--color-ink-secondary)' }}>{d.name}</span>
                        </div>
                        <span className="font-semibold text-[11px]" style={{ color: 'var(--color-ink)' }}>{d.value} Listings</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Row 2: Agent Performance Table */}
          <div className="card space-y-4">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-ink)' }}>Agent Productivity & Conversion</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>Individual metrics including pipeline management and completed visits</p>
            </div>

            {agentPerformance.length === 0 ? (
              <div className="py-8 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                No team members recorded yet.
              </div>
            ) : (
              <div className="table-container">
                <table className="luxury-table">
                  <thead>
                    <tr>
                      <th>Agent</th>
                      <th>Role</th>
                      <th>Assigned Leads</th>
                      <th>Completed Visits</th>
                      <th>Closed Deals</th>
                      <th>Conversion Rate</th>
                      <th>Managed Pipeline Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentPerformance.map(agent => (
                      <tr key={agent.id}>
                        <td className="font-bold text-xs" style={{ color: 'var(--color-ink)' }}>{agent.name}</td>
                        <td className="text-xs uppercase font-bold" style={{ color: 'var(--color-ink-muted)' }}>{agent.role}</td>
                        <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{agent.leads}</td>
                        <td className="text-xs" style={{ color: 'var(--color-ink-secondary)' }}>{agent.siteVisits}</td>
                        <td className="text-xs font-bold text-emerald-400">{agent.conversions}</td>
                        <td className="text-xs font-bold" style={{ color: 'var(--color-ink)' }}>{agent.conversionRate}%</td>
                        <td className="text-xs font-semibold" style={{ color: 'var(--color-champagne)' }}>
                          {agent.pipelineValue ? formatINR(agent.pipelineValue) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
