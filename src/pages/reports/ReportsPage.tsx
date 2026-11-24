import React, { useState, useMemo } from 'react'
import {
  Download, Printer, TrendingUp, DollarSign, Users, Building2,
  Calendar, CheckCircle, PieChart as PieChartIcon, BarChart2
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts'
import {
  DEMO_MONTHLY_REVENUE, DEMO_LEAD_FUNNEL, DEMO_PROPERTIES,
  DEMO_LEADS, DEMO_MEMBERS, DEMO_TASKS, DEMO_SITE_VISITS
} from '@/lib/demo/data'
import { formatINR } from '@/lib/utils'

const STATUS_COLORS: Record<string, string> = {
  available: '#10B981',
  under_offer: '#F59E0B',
  sold: '#3B82F6',
  rented: '#8B5CF6',
  archived: '#6B7280',
}

const SOURCE_COLORS = ['#176B52', '#3B82F6', '#F59E0B', '#8B5CF6', '#EC4899', '#6366F1']

export function ReportsPage() {
  const [timeRange, setTimeRange] = useState<'30d' | 'quarter' | 'year' | 'all'>('year')

  // Properties breakdown
  const propertyStatusData = useMemo(() => {
    const counts: Record<string, number> = {}
    DEMO_PROPERTIES.forEach(p => {
      counts[p.status] = (counts[p.status] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({
      name: name.replace('_', ' ').toUpperCase(),
      value,
      color: STATUS_COLORS[name] || '#6B7280',
    }))
  }, [])

  // Lead Sources breakdown
  const leadSourceData = useMemo(() => {
    const counts: Record<string, number> = {}
    DEMO_LEADS.forEach(l => {
      counts[l.source] = (counts[l.source] || 0) + 1
    })
    return Object.entries(counts).map(([name, value], i) => ({
      name: name.replace('_', ' ').toUpperCase(),
      value,
      color: SOURCE_COLORS[i % SOURCE_COLORS.length],
    }))
  }, [])

  // Agent Performance summary
  const agentPerformance = useMemo(() => {
    return DEMO_MEMBERS.map(m => {
      const assignedLeads = DEMO_LEADS.filter(l => l.assigned_agent_id === m.user_id)
      const convertedLeads = assignedLeads.filter(l => l.stage === 'converted')
      const assignedVisits = DEMO_SITE_VISITS.filter(v => v.agent_id === m.user_id)
      const completedVisits = assignedVisits.filter(v => v.status === 'completed')
      const totalVolume = assignedLeads.reduce((acc, l) => acc + (l.budget_max || l.budget_min || 0), 0)

      return {
        id: m.user_id,
        name: m.profile?.full_name ?? 'Agent',
        role: m.role,
        leads: assignedLeads.length,
        conversions: convertedLeads.length,
        conversionRate: assignedLeads.length > 0 ? ((convertedLeads.length / assignedLeads.length) * 100).toFixed(1) : '0',
        siteVisits: completedVisits.length,
        pipelineValue: totalVolume,
      }
    })
  }, [])

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Metric', 'Category', 'Value', 'Details']
    const rows: string[][] = []

    rows.push(['Properties', 'Total', String(DEMO_PROPERTIES.length), 'Active inventory'])
    propertyStatusData.forEach(p => {
      rows.push(['Property Status', p.name, String(p.value), 'Properties in this status'])
    })

    rows.push(['Leads', 'Total', String(DEMO_LEADS.length), 'All captured leads'])
    leadSourceData.forEach(s => {
      rows.push(['Lead Source', s.name, String(s.value), 'Leads from source'])
    })

    agentPerformance.forEach(a => {
      rows.push(['Agent Performance', a.name, `${a.conversions} closed`, `${a.conversionRate}% conv rate, ${formatINR(a.pipelineValue)} pipeline`])
    })

    const csvContent = 'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `estateflow-analytics-report-${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Reports & Analytics</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Agency performance indicators, revenue velocity, conversion funnels, and agent productivity
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm border font-medium bg-white hover:bg-gray-50 transition-colors shadow-sm"
            style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}
          >
            <Printer size={15} /> Print
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90 shadow-sm"
            style={{ background: 'var(--color-emerald)' }}
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {/* Date Filter selector */}
      <div className="card flex items-center justify-between flex-wrap gap-4 py-3">
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
          Reporting Period:
        </div>
        <div className="flex gap-2">
          {[
            { key: '30d', label: 'Last 30 Days' },
            { key: 'quarter', label: 'This Quarter' },
            { key: 'year', label: 'This Year' },
            { key: 'all', label: 'All Time' },
          ].map(opt => (
            <button
              key={opt.key}
              onClick={() => setTimeRange(opt.key as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                timeRange === opt.key
                  ? 'text-white'
                  : 'border text-gray-600 hover:bg-gray-50'
              }`}
              style={{
                background: timeRange === opt.key ? 'var(--color-emerald)' : 'transparent',
                borderColor: timeRange === opt.key ? 'var(--color-emerald)' : 'var(--color-border)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Booked Deal Value</span>
            <DollarSign size={16} style={{ color: '#2563EB' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: '#2563EB' }}>₹12.4 Cr</div>
          <div className="text-xs mt-1 text-emerald-600 font-medium">+18.5% vs previous period</div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Realized Revenue (Commission)</span>
            <TrendingUp size={16} style={{ color: 'var(--color-emerald)' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--color-emerald)' }}>₹24.8 L</div>
          <div className="text-xs mt-1 text-emerald-600 font-medium">Standard 2.0% agency take-rate</div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Avg Lead Conversion Rate</span>
            <Users size={16} style={{ color: '#8B5CF6' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: '#8B5CF6' }}>24.2%</div>
          <div className="text-xs mt-1 text-gray-500">From initial enquiry to closed deal</div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Tours Conducted</span>
            <CheckCircle size={16} style={{ color: '#D97706' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: '#D97706' }}>
            {DEMO_SITE_VISITS.filter(v => v.status === 'completed').length} Tours
          </div>
          <div className="text-xs mt-1 text-gray-500">92% completion rate</div>
        </div>
      </div>

      {/* Revenue Velocity Chart */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Revenue Trends: Booked Deal Value vs Commission</h3>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Comparing gross transacted property value with realized agency revenue</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 320 }}>
          <ResponsiveContainer>
            <AreaChart data={DEMO_MONTHLY_REVENUE} margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#176B52" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#176B52" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorDeals" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#E5E7EB' }} tick={{ fontSize: 12, fill: '#6B7280' }} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: '#6B7280' }}
                tickFormatter={(val: number) => `₹${val / 100000}L`}
              />
              <Tooltip formatter={(value: any) => [formatINR(Number(value) || 0), '']} />
              <Legend />
              <Area type="monotone" dataKey="revenue" name="Realized Commission" stroke="#176B52" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
              <Area type="monotone" dataKey="deals" name="Deals Closed Count" stroke="#2563EB" strokeWidth={2} fillOpacity={0.2} fill="url(#colorDeals)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Grid: Lead Funnel & Property Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline Conversion Funnel */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Lead Pipeline Funnel</h3>
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Conversion drop-off across CRM pipeline stages</p>
            </div>
            <BarChart2 size={16} style={{ color: 'var(--color-ink-muted)' }} />
          </div>

          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={DEMO_LEAD_FUNNEL} layout="vertical" margin={{ left: 30, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                <XAxis type="number" hide />
                <YAxis dataKey="stage" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#374151' }} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--color-emerald)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lead Source Breakdown */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Acquisition Channel Share</h3>
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Distribution of inbound customer enquiries</p>
            </div>
            <PieChartIcon size={16} style={{ color: 'var(--color-ink-muted)' }} />
          </div>

          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={leadSourceData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {leadSourceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Agent Performance Table */}
      <div className="card space-y-4">
        <div>
          <h3 className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>Agent Performance & Productivity</h3>
          <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Individual agent sales quota, lead closing ratios, and property tour activity</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}>
                <th className="py-2.5 px-3 font-semibold">Agent Name</th>
                <th className="py-2.5 px-3 font-semibold">Role</th>
                <th className="py-2.5 px-3 font-semibold text-center">Active Leads</th>
                <th className="py-2.5 px-3 font-semibold text-center">Deals Closed</th>
                <th className="py-2.5 px-3 font-semibold text-center">Conversion Rate</th>
                <th className="py-2.5 px-3 font-semibold text-center">Tours Done</th>
                <th className="py-2.5 px-3 font-semibold text-right">Pipeline Volume</th>
              </tr>
            </thead>
            <tbody>
              {agentPerformance.map(agent => (
                <tr key={agent.id} className="border-b hover:bg-gray-50/50 transition-colors" style={{ borderColor: 'var(--color-border)' }}>
                  <td className="py-3 px-3 font-semibold" style={{ color: 'var(--color-ink)' }}>{agent.name}</td>
                  <td className="py-3 px-3 capitalize" style={{ color: 'var(--color-ink-muted)' }}>{agent.role}</td>
                  <td className="py-3 px-3 text-center font-medium">{agent.leads}</td>
                  <td className="py-3 px-3 text-center font-medium text-emerald-700">{agent.conversions}</td>
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full font-semibold text-emerald-800 bg-emerald-50">
                      {agent.conversionRate}%
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center font-medium">{agent.siteVisits}</td>
                  <td className="py-3 px-3 text-right font-bold" style={{ color: 'var(--color-ink)' }}>
                    {formatINR(agent.pipelineValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
