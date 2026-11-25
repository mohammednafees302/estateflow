// EstateFlow Dual-Mode Provider Abstraction
// Detects whether the active context is the local Demo Sandbox or live Supabase backend.

import { supabase, isSupabaseConfigured } from '@/lib/supabase/client'

export interface LiveTenantContext {
  userId: string
  agencyId: string
}

export function isDemoActive(): boolean {
  if (typeof window === 'undefined') return true
  const demoFlag = localStorage.getItem('estateflow_demo_sandbox') === 'true'
  // Active demo flag OR unconfigured Supabase client routes to Demo Store
  return demoFlag || !isSupabaseConfigured || !supabase
}

export function getActiveAgencyId(): string {
  if (isDemoActive()) {
    return 'demo-agency-001'
  }
  return ''
}

/**
 * Resolves the authenticated Supabase user ID and active agency_id for RLS-safe writes.
 */
export async function getLiveTenantContext(): Promise<LiveTenantContext> {
  if (!supabase) throw new Error('Supabase client not initialized')

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    throw new Error('Authentication required. Please sign in again.')
  }

  const { data: member, error: memberError } = await supabase
    .from('agency_members')
    .select('agency_id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .limit(1)
    .single()

  if (memberError || !member?.agency_id) {
    throw new Error('No active agency workspace membership found for this account.')
  }

  return {
    userId: user.id,
    agencyId: member.agency_id,
  }
}
