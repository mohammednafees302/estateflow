// EstateFlow Site Visits Service
// Handles dual-mode operations: Demo Store fallback when in sandbox; Supabase REST client in production.

import { isDemoActive, getLiveTenantContext } from './provider'
import {
  getDemoSiteVisits,
  addDemoSiteVisit,
  updateDemoSiteVisit,
  deleteDemoSiteVisit,
} from '@/lib/demo/store'
import { supabase } from '@/lib/supabase/client'
import type { SiteVisit } from '@/types/database.types'

const VISIT_SELECT = `
  *,
  property:properties(*),
  contact:contacts(*),
  agent:profiles!site_visits_agent_id_fkey(*)
`

export async function fetchVisits(): Promise<SiteVisit[]> {
  if (isDemoActive()) {
    return getDemoSiteVisits()
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('site_visits')
    .select(VISIT_SELECT)
    .order('visit_date', { ascending: true })

  if (error) throw error
  return (data as SiteVisit[]) || []
}

export async function createVisit(visit: Partial<SiteVisit> & {
  property_id: string
  contact_id: string
  agent_id: string
  visit_date: string
  start_time: string
}): Promise<SiteVisit> {
  if (isDemoActive()) {
    return addDemoSiteVisit(visit)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()
  const {
    lead: _l,
    property: _p,
    contact: _c,
    agent: _a,
    agent_profile: _ap,
    id: _id,
    created_at: _ca,
    updated_at: _ua,
    ...cleanVisit
  } = visit

  const { data, error } = await supabase
    .from('site_visits')
    .insert({
      ...cleanVisit,
      agency_id: visit.agency_id || ctx.agencyId,
      created_by: visit.created_by || ctx.userId,
      lead_id: visit.lead_id || null,
      contact_id: visit.contact_id || null,
      agent_id: visit.agent_id || ctx.userId,
    })
    .select(VISIT_SELECT)
    .single()

  if (error) throw error
  return data as SiteVisit
}

export async function updateVisit(id: string, updates: Partial<SiteVisit>): Promise<SiteVisit | undefined> {
  if (isDemoActive()) {
    return updateDemoSiteVisit(id, updates)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const {
    lead: _l,
    property: _p,
    contact: _c,
    agent: _a,
    agent_profile: _ap,
    id: _id,
    agency_id: _agId,
    created_at: _ca,
    ...cleanUpdates
  } = updates

  const { data, error } = await supabase
    .from('site_visits')
    .update({ ...cleanUpdates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(VISIT_SELECT)
    .single()

  if (error) throw error
  return data as SiteVisit
}

export async function deleteVisit(id: string): Promise<boolean> {
  if (isDemoActive()) {
    return deleteDemoSiteVisit(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { error } = await supabase
    .from('site_visits')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}
