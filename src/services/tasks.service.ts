// EstateFlow Tasks Service
// Handles dual-mode operations: Demo Store fallback when in sandbox; Supabase REST client in production.

import { isDemoActive, getLiveTenantContext } from './provider'
import {
  getDemoTasks,
  addDemoTask,
  updateDemoTask,
  deleteDemoTask,
} from '@/lib/demo/store'
import { supabase } from '@/lib/supabase/client'
import type { Task } from '@/types/database.types'

const TASK_SELECT = `
  *,
  assigned_to_profile:profiles!tasks_assigned_to_fkey(*),
  lead:leads(*),
  property:properties(*)
`

export async function fetchTasks(): Promise<Task[]> {
  if (isDemoActive()) {
    return getDemoTasks()
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_SELECT)
    .order('due_date', { ascending: true })

  if (error) throw error
  return (data as Task[]) || []
}

export async function createTask(task: Partial<Task> & { title: string }): Promise<Task> {
  if (isDemoActive()) {
    return addDemoTask(task)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()
  const {
    assigned_agent: _aa,
    assigned_to_profile: _atp,
    lead: _l,
    property: _p,
    id: _id,
    created_at: _ca,
    updated_at: _ua,
    ...cleanTask
  } = task

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      ...cleanTask,
      agency_id: task.agency_id || ctx.agencyId,
      created_by: task.created_by || ctx.userId,
      assigned_to: task.assigned_to || ctx.userId,
      lead_id: task.lead_id || null,
      property_id: task.property_id || null,
      due_date: task.due_date || null,
    })
    .select(TASK_SELECT)
    .single()

  if (error) throw error
  return data as Task
}

export async function updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined> {
  if (isDemoActive()) {
    return updateDemoTask(id, updates)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const {
    assigned_agent: _aa,
    assigned_to_profile: _atp,
    lead: _l,
    property: _p,
    id: _id,
    agency_id: _agId,
    created_at: _ca,
    ...cleanUpdates
  } = updates

  const { data, error } = await supabase
    .from('tasks')
    .update({ ...cleanUpdates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(TASK_SELECT)
    .single()

  if (error) throw error
  return data as Task
}

export async function deleteTask(id: string): Promise<boolean> {
  if (isDemoActive()) {
    return deleteDemoTask(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}
