import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, Search, CheckSquare, Clock, AlertTriangle, CheckCircle2,
  Building2, Briefcase, X, Loader2, AlertCircle, Trash2
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { tasksService, teamService, leadsService, propertiesService, activityService } from '@/services'
import {
  formatDate, PRIORITY_LABELS, isOverdue
} from '@/lib/utils'
import type {
  AgencyMember, Lead, Property, Task, TaskPriority, TaskStatus
} from '@/types/database.types'

const STATUS_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All Tasks' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
]

export function TasksPage() {
  const { user, isDemoSandbox } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [tasks, setTasks] = useState<Task[]>([])
  const [members, setMembers] = useState<AgencyMember[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<string>('')
  const [assigneeFilter, setAssigneeFilter] = useState<string>('')
  const [showCreateModal, setShowCreateModal] = useState(false)

  // New task form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assignedTo, setAssignedTo] = useState(user?.id || '')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [dueDate, setDueDate] = useState('')
  const [leadId, setLeadId] = useState('')
  const [propertyId, setPropertyId] = useState('')

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [tasksData, teamData, leadsData, propsData] = await Promise.all([
        tasksService.fetchTasks(),
        teamService.fetchTeamMembers(),
        leadsService.fetchLeads(),
        propertiesService.fetchProperties(),
      ])
      setTasks(tasksData)
      setMembers(teamData)
      setLeads(leadsData)
      setProperties(propsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
    function handleSync() {
      if (isDemoSandbox) loadData()
    }
    window.addEventListener('estateflow_demo_sync', handleSync)
    return () => window.removeEventListener('estateflow_demo_sync', handleSync)
  }, [isDemoSandbox, loadData])

  useEffect(() => {
    if (user?.id && !assignedTo) {
      setAssignedTo(user.id)
    }
  }, [user?.id, assignedTo])

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      if (search) {
        const q = search.toLowerCase()
        const matchesTitle = task.title.toLowerCase().includes(q)
        const matchesDesc = (task.description ?? '').toLowerCase().includes(q)
        const assignee = task.assigned_to_profile || task.assigned_agent
        const matchesAssignee = (assignee?.full_name ?? '').toLowerCase().includes(q)
        if (!matchesTitle && !matchesDesc && !matchesAssignee) return false
      }

      if (priorityFilter && task.priority !== priorityFilter) return false
      if (assigneeFilter && task.assigned_to !== assigneeFilter) return false

      const taskIsOverdue = task.status !== 'completed' && task.due_date && isOverdue(task.due_date)
      if (activeTab === 'pending') return task.status === 'pending'
      if (activeTab === 'in_progress') return task.status === 'in_progress'
      if (activeTab === 'completed') return task.status === 'completed'
      if (activeTab === 'overdue') return taskIsOverdue

      return true
    })
  }, [tasks, search, priorityFilter, assigneeFilter, activeTab])

  const stats = useMemo(() => {
    const total = tasks.length
    const pending = tasks.filter(t => t.status === 'pending').length
    const inProgress = tasks.filter(t => t.status === 'in_progress').length
    const completed = tasks.filter(t => t.status === 'completed').length
    const overdue = tasks.filter(t => t.status !== 'completed' && t.due_date && isOverdue(t.due_date)).length
    return { total, pending, inProgress, completed, overdue }
  }, [tasks])

  async function toggleTaskStatus(taskId: string) {
    const task = tasks.find(t => t.id === taskId)
    if (!task) return

    const nextStatus: TaskStatus = task.status === 'completed' ? 'pending' : 'completed'
    const nextCompletedAt = nextStatus === 'completed' ? new Date().toISOString() : undefined

    setError(null)
    setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: nextStatus, completed_at: nextCompletedAt } : t)))

    try {
      const updated = await tasksService.updateTask(taskId, {
        status: nextStatus,
        completed_at: nextCompletedAt,
      })
      if (updated) {
        setTasks(prev => prev.map(t => (t.id === taskId ? updated : t)))
      }
      if (user?.agency?.id && nextStatus === 'completed') {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'task',
          entity_id: taskId,
          action: 'completed',
          description: `Completed task "${task.title}"`,
        })
      }
    } catch (err) {
      setTasks(prev => prev.map(t => (t.id === taskId ? task : t)))
      setError(err instanceof Error ? err.message : 'Unable to update task status.')
    }
  }

  async function handleDeleteTask(taskId: string) {
    setError(null)
    try {
      await tasksService.deleteTask(taskId)
      setTasks(prev => prev.filter(t => t.id !== taskId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete task.')
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const created = await tasksService.createTask({
        agency_id: user?.agency?.id,
        title: title.trim(),
        description: description.trim() || undefined,
        assigned_to: assignedTo || user?.id || undefined,
        priority,
        status: 'pending',
        due_date: dueDate || undefined,
        lead_id: leadId || undefined,
        property_id: propertyId || undefined,
      })

      setTasks(prev => [created, ...prev])
      if (user?.agency?.id && created.id) {
        await activityService.logActivity({
          agency_id: user.agency.id,
          entity_type: 'task',
          entity_id: created.id,
          action: 'created',
          description: `Created operational task "${created.title}"`,
        })
      }

      setShowCreateModal(false)
      setTitle('')
      setDescription('')
      setDueDate('')
      setLeadId('')
      setPropertyId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>Tasks & Operations</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: '#10B981' }}>
              {tasks.length} Operational Items
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
            Coordinate agent follow-ups, legal diligence, document dispatch, and property marketing.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg"
        >
          <Plus size={16} /> New Operational Task
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border text-xs flex items-center gap-2 text-red-400 border-red-500/30 bg-red-500/10">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveTab('all')}
          className={`card card-hover p-4 cursor-pointer transition-all ${activeTab === 'all' ? 'border-[#168568]' : ''}`}
          style={{ borderColor: activeTab === 'all' ? '#168568' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--color-ink-muted)' }}>
            <span className="font-bold uppercase tracking-wider text-[10px]">Total Workflows</span>
            <CheckSquare size={15} />
          </div>
          <div className="text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>{stats.total}</div>
        </div>

        <div
          onClick={() => setActiveTab('pending')}
          className={`card card-hover p-4 cursor-pointer transition-all ${activeTab === 'pending' ? 'border-amber-500' : ''}`}
          style={{ borderColor: activeTab === 'pending' ? '#F59E0B' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs text-amber-500 mb-1">
            <span className="font-bold uppercase tracking-wider text-[10px]">Pending</span>
            <Clock size={15} />
          </div>
          <div className="text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>{stats.pending}</div>
        </div>

        <div
          onClick={() => setActiveTab('overdue')}
          className={`card card-hover p-4 cursor-pointer transition-all ${activeTab === 'overdue' ? 'border-red-500' : ''}`}
          style={{ borderColor: activeTab === 'overdue' ? '#EF4444' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs text-red-500 mb-1">
            <span className="font-bold uppercase tracking-wider text-[10px]">Overdue Action</span>
            <AlertTriangle size={15} />
          </div>
          <div className="text-2xl font-bold text-red-500">{stats.overdue}</div>
        </div>

        <div
          onClick={() => setActiveTab('completed')}
          className={`card card-hover p-4 cursor-pointer transition-all ${activeTab === 'completed' ? 'border-emerald-500' : ''}`}
          style={{ borderColor: activeTab === 'completed' ? '#10B981' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs text-emerald-500 mb-1">
            <span className="font-bold uppercase tracking-wider text-[10px]">Completed</span>
            <CheckCircle2 size={15} />
          </div>
          <div className="text-2xl font-bold text-emerald-500">{stats.completed}</div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="card p-4 space-y-4">
        <div className="flex border-b overflow-x-auto gap-2" style={{ borderColor: 'var(--color-border)' }}>
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? 'border-[#168568] text-emerald-500'
                  : 'border-transparent hover:text-emerald-500'
              }`}
              style={{ color: activeTab === tab.key ? '#10B981' : 'var(--color-ink-muted)' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search tasks by title, assignee, or deliverables…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="luxury-input text-xs"
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>

          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={e => setAssigneeFilter(e.target.value)}
            className="luxury-select text-xs"
          >
            <option value="">All Agents</option>
            {members.map(m => (
              <option key={m.user_id} value={m.user_id}>
                {m.profile?.full_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="card py-16 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <Loader2 size={16} className="animate-spin text-emerald-500" /> Loading agency tasks…
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="empty-state card">
            <div className="empty-state-icon">
              <CheckSquare size={26} />
            </div>
            <div className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>
              {tasks.length === 0 ? 'No tasks scheduled yet' : 'No operational tasks match filters'}
            </div>
            <p className="text-xs max-w-sm" style={{ color: 'var(--color-ink-muted)' }}>
              {tasks.length === 0
                ? 'Create follow-up reminders, legal verification checklists, or client call tasks.'
                : 'Try adjusting your search or filter tabs.'}
            </p>
            {tasks.length === 0 && (
              <button onClick={() => setShowCreateModal(true)} className="btn-primary text-xs px-4 py-2 font-semibold inline-flex items-center gap-1.5">
                <Plus size={14} /> Create First Task
              </button>
            )}
          </div>
        ) : (
          filteredTasks.map(task => {
            const isTaskOverdue = task.status !== 'completed' && task.due_date && isOverdue(task.due_date)
            const isCompleted = task.status === 'completed'
            const assignee = task.assigned_to_profile || task.assigned_agent
            const canDelete = isAdmin || task.created_by === user?.id

            return (
              <div
                key={task.id}
                className="card card-hover p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                style={{
                  borderColor: isTaskOverdue ? 'rgba(239, 68, 68, 0.4)' : 'var(--color-border)',
                }}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    onClick={() => toggleTaskStatus(task.id)}
                    className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors border ${
                      isCompleted
                        ? 'bg-[#168568] border-[#168568] text-white'
                        : 'hover:border-[#168568] text-transparent'
                    }`}
                    style={{ borderColor: !isCompleted ? 'var(--color-border)' : undefined }}
                    title={isCompleted ? 'Mark incomplete' : 'Mark complete'}
                    aria-label={isCompleted ? 'Mark incomplete' : 'Mark complete'}
                  >
                    ✓
                  </button>

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs font-semibold"
                        style={{
                          color: isCompleted ? 'var(--color-ink-muted)' : 'var(--color-ink)',
                          textDecoration: isCompleted ? 'line-through' : 'none',
                        }}
                      >
                        {task.title}
                      </span>

                      <span
                        className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded"
                        style={{
                          backgroundColor: task.priority === 'urgent' || task.priority === 'high'
                            ? 'rgba(239, 68, 68, 0.2)'
                            : 'rgba(245, 158, 11, 0.2)',
                          color: task.priority === 'urgent' || task.priority === 'high'
                            ? '#EF4444'
                            : '#F59E0B',
                        }}
                      >
                        {PRIORITY_LABELS[task.priority]}
                      </span>

                      {isTaskOverdue && (
                        <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-red-500/20 text-red-500 border border-red-500/30">
                          Overdue
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-xs line-clamp-1" style={{ color: 'var(--color-ink-muted)' }}>{task.description}</p>
                    )}

                    <div className="flex items-center gap-3 pt-1 text-[11px] flex-wrap" style={{ color: 'var(--color-ink-muted)' }}>
                      {task.due_date && (
                        <span className="flex items-center gap-1">
                          <Clock size={11} className={isTaskOverdue ? 'text-red-500' : ''} />
                          Due {formatDate(task.due_date)}
                        </span>
                      )}

                      {task.lead && (
                        <Link to={`/leads/${task.lead.id}`} className="hover:text-emerald-500 flex items-center gap-1">
                          <Briefcase size={11} className="text-amber-500" />
                          {task.lead.full_name}
                        </Link>
                      )}

                      {task.property && (
                        <Link to={`/properties/${task.property.id}`} className="hover:text-emerald-500 flex items-center gap-1">
                          <Building2 size={11} className="text-emerald-500" />
                          {task.property.title.slice(0, 30)}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Assignee Avatar & Delete */}
                <div className="flex items-center gap-3 self-end sm:self-center flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs text-white shadow"
                      style={{ backgroundColor: '#168568' }}
                      title={`Assigned to ${assignee?.full_name || 'Unassigned'}`}
                    >
                      {assignee?.full_name?.charAt(0) || 'A'}
                    </div>
                    <span className="text-xs hidden md:block" style={{ color: 'var(--color-ink-secondary)' }}>
                      {assignee?.full_name || 'Unassigned'}
                    </span>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task.id)}
                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Delete Task"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Create Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>Create Operational Task</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{ color: 'var(--color-ink-muted)' }}
                className="hover:opacity-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Title *</label>
                <input
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Verify Encumbrance Certificate for Saibaba Colony flat"
                  className="luxury-input text-xs"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Additional context, action steps, or bank branch coordinates…"
                  className="luxury-input text-xs"
                  disabled={isSubmitting}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value as TaskPriority)}
                    className="luxury-select text-xs w-full"
                    disabled={isSubmitting}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="luxury-input text-xs"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Assign Staff</label>
                <select
                  value={assignedTo}
                  onChange={e => setAssignedTo(e.target.value)}
                  className="luxury-select text-xs w-full"
                  disabled={isSubmitting}
                >
                  <option value="">Assign to me</option>
                  {members.filter(m => m.is_active).map(m => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.profile?.full_name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {leads.length > 0 && (
                  <div>
                    <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Linked Lead</label>
                    <select
                      value={leadId}
                      onChange={e => setLeadId(e.target.value)}
                      className="luxury-select text-xs w-full"
                      disabled={isSubmitting}
                    >
                      <option value="">None</option>
                      {leads.map(l => (
                        <option key={l.id} value={l.id}>{l.full_name}</option>
                      ))}
                    </select>
                  </div>
                )}
                {properties.length > 0 && (
                  <div>
                    <label className="text-xs font-semibold uppercase mb-1 block" style={{ color: 'var(--color-ink-muted)' }}>Linked Property</label>
                    <select
                      value={propertyId}
                      onChange={e => setPropertyId(e.target.value)}
                      className="luxury-select text-xs w-full"
                      disabled={isSubmitting}
                    >
                      <option value="">None</option>
                      {properties.map(p => (
                        <option key={p.id} value={p.id}>{p.ref_id} — {p.title}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary text-xs px-3.5 py-2"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary text-xs px-5 py-2 font-semibold inline-flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 size={12} className="animate-spin" />}
                  {isSubmitting ? 'Creating…' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
