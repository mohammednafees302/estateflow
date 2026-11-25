// EstateFlow Activity Logs Service
// Dual-mode activity tracking: fallback to demo activities or query Supabase activity_logs table.

import { isDemoActive, getLiveTenantContext } from './provider'
import { DEMO_ACTIVITY_LOGS } from '@/lib/demo/data'
import { supabase } from '@/lib/supabase/client'
import type { ActivityLog, ActivityEntityType, ActivityAction } from '@/types/database.types'

export async function fetchActivityLogs(): Promise<ActivityLog[]> {
  if (isDemoActive()) {
    return DEMO_ACTIVITY_LOGS
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('activity_logs')
    .select(`
      *,
      actor:profiles(*)
    `)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) throw error
  return (data as ActivityLog[]) || []
}

export async function fetchActivityByEntity(
  entityType: ActivityEntityType,
  entityId: string
): Promise<ActivityLog[]> {
  if (isDemoActive()) {
    return DEMO_ACTIVITY_LOGS.filter(a => a.entity_type === entityType && a.entity_id === entityId)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('activity_logs')
    .select(`
      *,
      actor:profiles(*)
    `)
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .order('created_at', { ascending: false })
    .limit(30)

  if (error) {
    console.warn('Failed to load entity activity logs:', error.message)
    return []
  }
  return (data as ActivityLog[]) || []
}

export async function logActivity(params: {
  agency_id?: string
  entity_type: ActivityEntityType
  entity_id: string
  action: ActivityAction
  description: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  if (isDemoActive()) {
    return
  }

  if (!supabase) return

  try {
    const ctx = await getLiveTenantContext()
    await supabase.from('activity_logs').insert({
      agency_id: params.agency_id || ctx.agencyId,
      actor_id: ctx.userId,
      entity_type: params.entity_type,
      entity_id: params.entity_id,
      action: params.action,
      description: params.description,
      metadata: params.metadata || {},
    })
  } catch (err) {
    console.warn('Failed to record activity log:', err)
  }
}
