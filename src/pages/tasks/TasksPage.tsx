import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, Search, CheckSquare, Clock, AlertTriangle, CheckCircle2,
  Calendar, User, Building2, Briefcase, Filter, X
} from 'lucide-react'
import { DEMO_TASKS, DEMO_MEMBERS, DEMO_LEADS, DEMO_PROPERTIES } from '@/lib/demo/data'
import { formatDate, formatRelativeTime, getPriorityClass, getTaskStatusClass, PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/lib/utils'
import type { Task, TaskPriority, TaskStatus } from '@/types/database.types'

const STATUS_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All Tasks' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
]

export function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>(DEMO_TASKS)
  const [activeTab, setActiveTab] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<string>('')
  const [assigneeFilter, setAssigneeFilter] = useState<string>('')
  const [showCreateModal, setShowCreateModal] = useState(false)

  // New task form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assignedTo, setAssignedTo] = useState(DEMO_MEMBERS[0]?.user_id || '')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [dueDate, setDueDate] = useState('')
  const [leadId, setLeadId] = useState('')
  const [propertyId, setPropertyId] = useState('')

  const todayStr = new Date().toISOString().split('T')[0]

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      // Search
      if (search) {
        const q = search.toLowerCase()
        const matchesTitle = task.title.toLowerCase().includes(q)
        const matchesDesc = (task.description ?? '').toLowerCase().includes(q)
        const assignee = task.assigned_to_profile || task.assigned_agent
        const matchesAssignee = (assignee?.full_name ?? '').toLowerCase().includes(q)
        if (!matchesTitle && !matchesDesc && !matchesAssignee) return false
      }

      // Priority
      if (priorityFilter && task.priority !== priorityFilter) return false

      // Assignee
      if (assigneeFilter && task.assigned_to !== assigneeFilter) return false

      // Tab filter
      const isOverdue = task.status !== 'completed' && task.due_date && task.due_date < todayStr
      if (activeTab === 'pending') return task.status === 'pending'
      if (activeTab === 'in_progress') return task.status === 'in_progress'
      if (activeTab === 'completed') return task.status === 'completed'
      if (activeTab === 'overdue') return isOverdue

      return true
    })
  }, [tasks, search, priorityFilter, assigneeFilter, activeTab, todayStr])

  const stats = useMemo(() => {
    const total = tasks.length
    const pending = tasks.filter(t => t.status === 'pending').length
    const inProgress = tasks.filter(t => t.status === 'in_progress').length
    const completed = tasks.filter(t => t.status === 'completed').length
    const overdue = tasks.filter(t => t.status !== 'completed' && t.due_date && t.due_date < todayStr).length
    return { total, pending, inProgress, completed, overdue }
  }, [tasks, todayStr])

  const toggleTaskStatus = (taskId: string) => {
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const nextStatus: TaskStatus = t.status === 'completed' ? 'pending' : 'completed'
        return {
          ...t,
          status: nextStatus,
          completed_at: nextStatus === 'completed' ? new Date().toISOString() : undefined,
        }
      }
      return t
    }))
  }

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    const assignedProfile = DEMO_MEMBERS.find(m => m.user_id === assignedTo)?.profile
    const relatedLead = DEMO_LEADS.find(l => l.id === leadId)
    const relatedProperty = DEMO_PROPERTIES.find(p => p.id === propertyId)

    const newTask: Task = {
      id: `task-${Date.now()}`,
      agency_id: 'agency-1',
      title: title.trim(),
      description: description.trim() || undefined,
      assigned_to: assignedTo,
      assigned_agent: assignedProfile,
      assigned_to_profile: assignedProfile,
      priority,
      status: 'pending',
      due_date: dueDate || undefined,
      lead_id: leadId || undefined,
      lead: relatedLead,
      property_id: propertyId || undefined,
      property: relatedProperty,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setTasks(prev => [newTask, ...prev])
    setShowCreateModal(false)
    setTitle('')
    setDescription('')
    setDueDate('')
    setLeadId('')
    setPropertyId('')
  }

  return (
    <div className="fade-in space-y-6">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="text-heading-2" style={{ color: 'var(--color-ink)' }}>Tasks & Follow-ups</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Track team operational workflows, customer follow-ups, and property deliverables
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90 shadow-sm"
          style={{ background: 'var(--color-emerald)' }}
        >
          <Plus size={16} /> New Task
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveTab('all')}
          className={`card cursor-pointer transition-all ${activeTab === 'all' ? 'ring-2' : ''}`}
          style={{ borderColor: activeTab === 'all' ? 'var(--color-emerald)' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Total Tasks</span>
            <CheckSquare size={16} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--color-ink)' }}>{stats.total}</div>
        </div>

        <div
          onClick={() => setActiveTab('pending')}
          className={`card cursor-pointer transition-all ${activeTab === 'pending' ? 'ring-2' : ''}`}
          style={{ borderColor: activeTab === 'pending' ? 'var(--color-emerald)' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Pending</span>
            <Clock size={16} style={{ color: '#D97706' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: '#D97706' }}>{stats.pending}</div>
        </div>

        <div
          onClick={() => setActiveTab('overdue')}
          className={`card cursor-pointer transition-all ${activeTab === 'overdue' ? 'ring-2' : ''}`}
          style={{ borderColor: activeTab === 'overdue' ? '#DC2626' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: '#DC2626' }}>
            <span>Overdue</span>
            <AlertTriangle size={16} style={{ color: '#DC2626' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: '#DC2626' }}>{stats.overdue}</div>
        </div>

        <div
          onClick={() => setActiveTab('completed')}
          className={`card cursor-pointer transition-all ${activeTab === 'completed' ? 'ring-2' : ''}`}
          style={{ borderColor: activeTab === 'completed' ? 'var(--color-emerald)' : 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Completed</span>
            <CheckCircle2 size={16} style={{ color: 'var(--color-emerald)' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--color-emerald)' }}>{stats.completed}</div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="card space-y-4">
        {/* Tab row */}
        <div className="flex border-b overflow-x-auto" style={{ borderColor: 'var(--color-border)' }}>
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? 'border-emerald-600 text-emerald-800 font-semibold'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
              style={{
                borderColor: activeTab === tab.key ? 'var(--color-emerald)' : 'transparent',
                color: activeTab === tab.key ? 'var(--color-emerald)' : 'var(--color-ink-muted)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter controls */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1" style={{ minWidth: 220 }}>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }} />
            <input
              type="text"
              placeholder="Search by title, description, or assignee..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%',
                paddingLeft: '2.25rem',
                paddingRight: '0.75rem',
                paddingTop: '0.5rem',
                paddingBottom: '0.5rem',
                fontSize: '0.8125rem',
                border: '1px solid var(--color-border)',
                borderRadius: 8,
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
                outline: 'none',
              }}
            />
          </div>

          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              fontSize: '0.8125rem',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              outline: 'none',
            }}
          >
            <option value="">All Priorities</option>
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={e => setAssigneeFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              fontSize: '0.8125rem',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              outline: 'none',
            }}
          >
            <option value="">All Assignees</option>
            {DEMO_MEMBERS.map(m => (
              <option key={m.user_id} value={m.user_id}>
                {m.profile?.full_name ?? 'Member'} ({m.role})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div className="card text-center py-12">
          <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-3" style={{ background: 'var(--color-ivory)' }}>
            <CheckSquare size={22} style={{ color: 'var(--color-ink-muted)' }} />
          </div>
          <h3 className="font-semibold text-base mb-1" style={{ color: 'var(--color-ink)' }}>No tasks found</h3>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            {search || priorityFilter || assigneeFilter ? 'Try clearing filters to see more tasks.' : 'Create your first task to get started.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map(task => {
            const isOverdue = task.status !== 'completed' && task.due_date && task.due_date < todayStr
            const isCompleted = task.status === 'completed'

            return (
              <div
                key={task.id}
                className="card card-hover flex items-start gap-3 p-4 transition-all"
                style={{
                  borderLeft: isOverdue ? '4px solid #DC2626' : isCompleted ? '4px solid var(--color-emerald)' : '4px solid var(--color-border)',
                  background: isCompleted ? 'rgba(23, 107, 82, 0.02)' : 'var(--color-surface)'
                }}
              >
                {/* Complete checkbox button */}
                <button
                  type="button"
                  onClick={() => toggleTaskStatus(task.id)}
                  className="mt-0.5 rounded flex items-center justify-center transition-colors focus:outline-none"
                  style={{
                    width: 20,
                    height: 20,
                    border: isCompleted ? 'none' : '2px solid var(--color-ink-muted)',
                    background: isCompleted ? 'var(--color-emerald)' : 'transparent',
                    color: 'white',
                  }}
                  title={isCompleted ? 'Mark as incomplete' : 'Mark as complete'}
                >
                  {isCompleted && <CheckCircle2 size={16} />}
                </button>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3
                      className={`font-semibold text-sm ${isCompleted ? 'line-through text-gray-400' : ''}`}
                      style={{ color: isCompleted ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
                    >
                      {task.title}
                    </h3>

                    {/* Priority badge */}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getPriorityClass(task.priority)}`}>
                      {PRIORITY_LABELS[task.priority]}
                    </span>

                    {/* Status badge */}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getTaskStatusClass(task.status)}`}>
                      {TASK_STATUS_LABELS[task.status]}
                    </span>

                    {/* Overdue alert */}
                    {isOverdue && (
                      <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium text-red-700 bg-red-100">
                        <AlertTriangle size={11} /> Overdue
                      </span>
                    )}
                  </div>

                  {task.description && (
                    <p className="text-xs mb-2 leading-relaxed" style={{ color: 'var(--color-ink-secondary)' }}>
                      {task.description}
                    </p>
                  )}

                  {/* Context Links & Metadata */}
                  <div className="flex flex-wrap items-center gap-4 text-xs mt-2" style={{ color: 'var(--color-ink-muted)' }}>
                    {/* Assignee */}
                    {(task.assigned_to_profile || task.assigned_agent) && (
                      <div className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--color-ink)' }}>
                        <User size={13} style={{ color: 'var(--color-ink-muted)' }} />
                        <span>{(task.assigned_to_profile || task.assigned_agent)?.full_name}</span>
                      </div>
                    )}

                    {/* Due Date */}
                    {task.due_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} />
                        <span className={isOverdue ? 'font-semibold text-red-600' : ''}>
                          Due {formatDate(task.due_date)}
                        </span>
                      </div>
                    )}

                    {/* Related Lead */}
                    {task.lead && (
                      <Link
                        to={`/leads/${task.lead.id}`}
                        className="flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--color-emerald)' }}
                      >
                        <Briefcase size={12} />
                        <span>Lead: {task.lead.full_name}</span>
                      </Link>
                    )}

                    {/* Related Property */}
                    {task.property && (
                      <Link
                        to={`/properties/${task.property.id}`}
                        className="flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        <Building2 size={12} />
                        <span>{task.property.title}</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* New Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card w-full max-w-lg shadow-xl animate-scale-in" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex items-center justify-between pb-3 border-b mb-4" style={{ borderColor: 'var(--color-border)' }}>
              <h2 className="font-bold text-base" style={{ color: 'var(--color-ink)' }}>Create New Task</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Follow up on price negotiation"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Description</label>
                <textarea
                  rows={3}
                  placeholder="Additional context, action steps or checklist..."
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Assignee *</label>
                  <select
                    value={assignedTo}
                    onChange={e => setAssignedTo(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  >
                    {DEMO_MEMBERS.map(m => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.profile?.full_name ?? 'Member'} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value as TaskPriority)}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8125rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    background: 'var(--color-surface)',
                    color: 'var(--color-ink)',
                    outline: 'none',
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Related Lead</label>
                  <select
                    value={leadId}
                    onChange={e => setLeadId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  >
                    <option value="">None</option>
                    {DEMO_LEADS.map(l => (
                      <option key={l.id} value={l.id}>{l.full_name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>Related Property</label>
                  <select
                    value={propertyId}
                    onChange={e => setPropertyId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.8125rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 8,
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      outline: 'none',
                    }}
                  >
                    <option value="">None</option>
                    {DEMO_PROPERTIES.map(p => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg text-sm border font-medium text-gray-600 hover:bg-gray-50"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ background: 'var(--color-emerald)' }}
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
