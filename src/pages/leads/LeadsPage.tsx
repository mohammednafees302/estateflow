import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Briefcase, Columns3, List } from 'lucide-react'
import { DEMO_LEADS } from '@/lib/demo/data'
import { getLeadStageClass, LEAD_STAGE_LABELS, LEAD_SOURCE_LABELS, PRIORITY_LABELS, formatINR, formatDate } from '@/lib/utils'
import type { Lead, LeadStage } from '@/types/database.types'

const STAGES: LeadStage[] = ['new', 'contacted', 'qualified', 'site_visit', 'negotiation', 'converted', 'lost']

const STAGE_COLORS: Record<LeadStage, string> = {
  new: '#3B82F6', contacted: '#6366F1', qualified: '#D97706',
  site_visit: '#7C3AED', negotiation: '#EA580C', converted: '#16A34A', lost: '#DC2626',
}

export function LeadsPage() {
  const [view, setView] = useState<'kanban' | 'table'>('kanban')
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [leads, setLeads] = useState(DEMO_LEADS)

  const filtered = useMemo(() => leads.filter(l => {
    if (search && !(
      l.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (l.email ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (l.phone ?? '').includes(search)
    )) return false
    if (stageFilter && l.stage !== stageFilter) return false
    return true
  }), [leads, search, stageFilter])

  function moveLeadToStage(leadId: string, newStage: LeadStage) {
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, stage: newStage } : l))
  }

  const selectStyle = {
    padding: '0.5rem 0.75rem', fontSize: '0.8125rem',
    border: '1px solid var(--color-border)', borderRadius: 8,
    background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none',
  } as React.CSSProperties

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Leads</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>{filtered.length} leads in pipeline</p>
        </div>
        <Link to="/leads/new"
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
          style={{ background: 'var(--color-emerald)' }}>
          <Plus size={16} /> Add Lead
        </Link>
      </div>

      <div className="card mb-5">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1" style={{ minWidth: 200 }}>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input type="text" placeholder="Search leads…" value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...selectStyle, paddingLeft: '2.25rem', width: '100%' }} />
          </div>
          <select value={stageFilter} onChange={e => setStageFilter(e.target.value)} style={selectStyle}>
            <option value="">All Stages</option>
            {STAGES.map(s => <option key={s} value={s}>{LEAD_STAGE_LABELS[s]}</option>)}
          </select>
          <div className="flex gap-1">
            <button onClick={() => setView('kanban')} className="p-2 rounded-lg transition-colors"
              style={{ background: view === 'kanban' ? 'var(--color-emerald-light)' : 'transparent', color: view === 'kanban' ? 'var(--color-emerald)' : 'var(--color-ink-muted)' }}>
              <Columns3 size={16} />
            </button>
            <button onClick={() => setView('table')} className="p-2 rounded-lg transition-colors"
              style={{ background: view === 'table' ? 'var(--color-emerald-light)' : 'transparent', color: view === 'table' ? 'var(--color-emerald)' : 'var(--color-ink-muted)' }}>
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {view === 'kanban' ? (
        <KanbanBoard leads={filtered} onMoveStage={moveLeadToStage} />
      ) : (
        <LeadsTable leads={filtered} />
      )}
    </div>
  )
}

function KanbanBoard({ leads, onMoveStage }: { leads: Lead[]; onMoveStage: (id: string, stage: LeadStage) => void }) {
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<LeadStage | null>(null)

  function handleDragStart(e: React.DragEvent, leadId: string) {
    e.dataTransfer.setData('leadId', leadId)
    setDragging(leadId)
  }

  function handleDrop(e: React.DragEvent, stage: LeadStage) {
    e.preventDefault()
    const id = e.dataTransfer.getData('leadId')
    if (id) onMoveStage(id, stage)
    setDragging(null)
    setDragOver(null)
  }

  return (
    <div className="kanban-board overflow-x-auto pb-4">
      {STAGES.map(stage => {
        const stageLeads = leads.filter(l => l.stage === stage)
        const isDragTarget = dragOver === stage
        return (
          <div
            key={stage}
            className="kanban-column flex-shrink-0"
            onDragOver={e => { e.preventDefault(); setDragOver(stage) }}
            onDragLeave={() => setDragOver(null)}
            onDrop={e => handleDrop(e, stage)}
            style={{ borderColor: isDragTarget ? STAGE_COLORS[stage] : undefined, borderWidth: isDragTarget ? 2 : 1 }}
          >
            <div className="kanban-column-header">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: STAGE_COLORS[stage] }} />
              <span className="font-semibold text-sm" style={{ color: 'var(--color-ink)' }}>{LEAD_STAGE_LABELS[stage]}</span>
              <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full font-semibold"
                style={{ background: 'var(--color-ivory)', color: 'var(--color-ink-secondary)' }}>
                {stageLeads.length}
              </span>
            </div>
            <div className="kanban-column-body">
              {stageLeads.map(lead => (
                <div
                  key={lead.id}
                  className="kanban-card"
                  draggable
                  onDragStart={e => handleDragStart(e, lead.id)}
                  onDragEnd={() => { setDragging(null); setDragOver(null) }}
                  style={{ opacity: dragging === lead.id ? 0.5 : 1 }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Link to={`/leads/${lead.id}`}
                      className="font-semibold text-sm hover:underline"
                      style={{ color: 'var(--color-ink)' }}>
                      {lead.full_name}
                    </Link>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full font-medium flex-shrink-0`}
                      style={{
                        background: lead.priority === 'high' ? 'var(--color-danger-bg)' : lead.priority === 'medium' ? 'var(--color-warning-bg)' : 'var(--color-ivory)',
                        color: lead.priority === 'high' ? 'var(--color-danger)' : lead.priority === 'medium' ? 'var(--color-warning)' : 'var(--color-ink-muted)',
                      }}
                    >
                      {PRIORITY_LABELS[lead.priority]}
                    </span>
                  </div>
                  {lead.phone && <div className="text-xs mb-1" style={{ color: 'var(--color-ink-muted)' }}>{lead.phone}</div>}
                  {lead.budget_max && (
                    <div className="text-xs font-medium" style={{ color: 'var(--color-champagne)' }}>
                      Up to {formatINR(lead.budget_max)}
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-2 pt-2" style={{ borderTop: '1px solid var(--color-border)' }}>
                    <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{LEAD_SOURCE_LABELS[lead.source]}</span>
                    <span className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{lead.assigned_agent?.full_name?.split(' ')[0] ?? 'N/A'}</span>
                  </div>
                </div>
              ))}
              {stageLeads.length === 0 && (
                <div className="text-center py-6 text-xs" style={{ color: 'var(--color-ink-subtle)' }}>
                  Drop leads here
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function LeadsTable({ leads }: { leads: Lead[] }) {
  return (
    <div className="card overflow-hidden p-0">
      <table className="w-full text-sm">
        <thead>
          <tr style={{ borderBottom: '1px solid var(--color-border)', background: 'var(--color-ivory)' }}>
            {['Lead', 'Phone', 'Source', 'Budget', 'Stage', 'Priority', 'Agent', 'Follow-up'].map(h => (
              <th key={h} className="px-4 py-3 text-left font-semibold"
                style={{ color: 'var(--color-ink-secondary)', fontSize: '0.75rem', letterSpacing: '0.03em' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {leads.map(l => (
            <tr key={l.id} className="hover:bg-gray-50 transition-colors" style={{ borderBottom: '1px solid var(--color-border)' }}>
              <td className="px-4 py-3">
                <Link to={`/leads/${l.id}`} className="font-medium hover:underline" style={{ color: 'var(--color-emerald)' }}>{l.full_name}</Link>
                {l.email && <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>{l.email}</div>}
              </td>
              <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>{l.phone ?? '—'}</td>
              <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>{LEAD_SOURCE_LABELS[l.source]}</td>
              <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>
                {l.budget_max ? formatINR(l.budget_max) : '—'}
              </td>
              <td className="px-4 py-3">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getLeadStageClass(l.stage)}`}>
                  {LEAD_STAGE_LABELS[l.stage]}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="text-xs capitalize" style={{ color: 'var(--color-ink-secondary)' }}>{l.priority}</span>
              </td>
              <td className="px-4 py-3" style={{ color: 'var(--color-ink-secondary)' }}>{l.assigned_agent?.full_name ?? '—'}</td>
              <td className="px-4 py-3" style={{ color: 'var(--color-ink-muted)' }}>
                {l.next_follow_up ? formatDate(l.next_follow_up) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
