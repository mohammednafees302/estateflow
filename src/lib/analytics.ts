// Shared Analytics & KPI Aggregator for Dashboard & Reports
// Computes real metrics from Supabase data in production while preserving Demo Sandbox baselines.

import { DEMO_METRICS, DEMO_MONTHLY_REVENUE } from '@/lib/demo/data'
import { LEAD_SOURCE_LABELS, LEAD_STAGE_LABELS } from '@/lib/utils'
import type { AgencyMember, Lead, LeadStage, Property, SiteVisit } from '@/types/database.types'

const SOURCE_COLORS = ['#168568', '#C6A875', '#3B82F6', '#8B5CF6', '#EC4899', '#6366F1']

const FUNNEL_STAGES: LeadStage[] = [
  'new',
  'contacted',
  'qualified',
  'site_visit',
  'negotiation',
  'converted',
]

export function filterRecordsByPeriod<T extends { created_at: string }>(
  items: T[],
  period: string
): T[] {
  if (!period || period === 'all') return items

  const now = new Date()
  let cutoff: Date

  if (period === '7d') {
    cutoff = new Date(now.getTime() - 7 * 86_400_000)
  } else if (period === '30d') {
    cutoff = new Date(now.getTime() - 30 * 86_400_000)
  } else if (period === '90d' || period === 'quarter') {
    cutoff = new Date(now.getTime() - 90 * 86_400_000)
  } else {
    // 'ytd' or 'year'
    cutoff = new Date(now.getFullYear(), 0, 1)
  }

  return items.filter(item => {
    const dt = new Date(item.created_at)
    return !Number.isNaN(dt.getTime()) && dt >= cutoff
  })
}

export function computeRealizedRevenue(
  properties: Property[],
  leads: Lead[],
  isDemo: boolean
): number {
  const soldProperties = properties.filter(p => p.status === 'sold')
  const soldPropIds = new Set(soldProperties.map(p => p.id))

  const propertyRevenue = soldProperties.reduce((sum, p) => sum + (Number(p.price) || 0), 0)
  const convertedLeadRevenue = leads
    .filter(l => l.stage === 'converted' && (!l.property_id || !soldPropIds.has(l.property_id)))
    .reduce((sum, l) => sum + (Number(l.budget_max || l.budget_min) || 0), 0)

  const liveSum = propertyRevenue + convertedLeadRevenue
  return isDemo ? Math.max(DEMO_METRICS.revenue, liveSum) : liveSum
}

export function computeMonthlyRevenue(
  properties: Property[],
  leads: Lead[],
  isDemo: boolean
): { month: string; revenue: number; deals: number }[] {
  if (isDemo) {
    return DEMO_MONTHLY_REVENUE
  }

  const now = new Date()
  const buckets: { key: string; month: string; revenue: number; deals: number }[] = []

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const month = d.toLocaleString('en-IN', { month: 'short' })
    buckets.push({ key, month, revenue: 0, deals: 0 })
  }

  const soldPropIds = new Set<string>()
  for (const prop of properties) {
    if (prop.status !== 'sold') continue
    soldPropIds.add(prop.id)
    const dt = new Date(prop.updated_at || prop.created_at)
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
    const bucket = buckets.find(b => b.key === key)
    if (bucket) {
      bucket.revenue += Number(prop.price) || 0
      bucket.deals += 1
    }
  }

  for (const lead of leads) {
    if (lead.stage !== 'converted') continue
    if (lead.property_id && soldPropIds.has(lead.property_id)) continue
    const dt = new Date(lead.updated_at || lead.created_at)
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
    const bucket = buckets.find(b => b.key === key)
    if (bucket) {
      bucket.revenue += Number(lead.budget_max || lead.budget_min) || 0
      bucket.deals += 1
    }
  }

  return buckets.map(({ month, revenue, deals }) => ({ month, revenue, deals }))
}

export function computeLeadFunnel(leads: Lead[]): { stage: string; count: number; percentage: number }[] {
  const total = leads.length
  return FUNNEL_STAGES.map(stageKey => {
    const count = leads.filter(l => l.stage === stageKey).length
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0
    return {
      stage: LEAD_STAGE_LABELS[stageKey] || stageKey,
      count,
      percentage,
    }
  })
}

export function computeAcquisitionChannels(
  leads: Lead[]
): { name: string; value: number; color: string }[] {
  const counts: Record<string, number> = {}
  for (const lead of leads) {
    const key = lead.source || 'other'
    counts[key] = (counts[key] || 0) + 1
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([source, value], idx) => ({
      name: LEAD_SOURCE_LABELS[source] || source.replace('_', ' '),
      value,
      color: SOURCE_COLORS[idx % SOURCE_COLORS.length],
    }))
}

export function computeAgentPerformance(
  members: AgencyMember[],
  leads: Lead[],
  visits: SiteVisit[]
) {
  return members.map(m => {
    const fullName = m.profile?.full_name || 'Agent'
    const assignedLeads = leads.filter(l => l.assigned_agent_id === m.user_id)
    const activeLeads = assignedLeads.filter(l => !['converted', 'lost'].includes(l.stage)).length
    const convertedLeads = assignedLeads.filter(l => l.stage === 'converted')
    const assignedVisits = visits.filter(v => v.agent_id === m.user_id)
    const completedVisits = assignedVisits.filter(v => v.status === 'completed')
    const totalVolume = assignedLeads.reduce(
      (acc, l) => acc + (Number(l.budget_max || l.budget_min) || 0),
      0
    )

    return {
      id: m.user_id,
      name: fullName,
      shortName: fullName.split(' ')[0],
      role: m.role,
      activeLeads,
      leads: assignedLeads.length,
      converted: convertedLeads.length,
      conversions: convertedLeads.length,
      conversionRate:
        assignedLeads.length > 0
          ? ((convertedLeads.length / assignedLeads.length) * 100).toFixed(1)
          : '0.0',
      siteVisits: completedVisits.length,
      pipelineValue: totalVolume,
    }
  })
}
