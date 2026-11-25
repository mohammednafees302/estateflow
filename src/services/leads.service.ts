// EstateFlow Leads Service
// Handles dual-mode operations: Demo Store fallback when in sandbox; Supabase REST client in production.

import { isDemoActive, getLiveTenantContext } from './provider'
import {
  getDemoLeads,
  getDemoLeadById,
  addDemoLead,
  updateDemoLead,
  deleteDemoLead,
  addDemoLeadNote,
} from '@/lib/demo/store'
import { supabase } from '@/lib/supabase/client'
import type { Lead, LeadNote } from '@/types/database.types'

const LEAD_SELECT = `
  *,
  assigned_agent:profiles!leads_assigned_agent_id_fkey(*),
  property:properties(*),
  contact:contacts(*),
  lead_notes(*, author:profiles(*))
`

export async function fetchLeads(): Promise<Lead[]> {
  if (isDemoActive()) {
    return getDemoLeads()
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('leads')
    .select(LEAD_SELECT)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data as Lead[]) || []
}

export async function fetchLeadById(id: string): Promise<Lead | undefined> {
  if (isDemoActive()) {
    return getDemoLeadById(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('leads')
    .select(LEAD_SELECT)
    .eq('id', id)
    .single()

  if (error) {
    console.warn(`Lead ${id} not found:`, error)
    return undefined
  }
  return data as Lead
}

export async function createLead(lead: Partial<Lead> & { full_name: string }): Promise<Lead> {
  if (isDemoActive()) {
    return addDemoLead(lead)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()
  const {
    contact: _c,
    property: _p,
    assigned_agent: _a,
    lead_notes: _ln,
    id: _id,
    created_at: _ca,
    updated_at: _ua,
    ...cleanLead
  } = lead

  const insertPayload = {
    ...cleanLead,
    agency_id: lead.agency_id || ctx.agencyId,
    created_by: lead.created_by || ctx.userId,
    assigned_agent_id: lead.assigned_agent_id || ctx.userId,
    contact_id: lead.contact_id || null,
    property_id: lead.property_id || null,
  }

  const { data, error } = await supabase
    .from('leads')
    .insert(insertPayload)
    .select(LEAD_SELECT)
    .single()

  if (error) throw error
  return data as Lead
}

export async function updateLead(id: string, updates: Partial<Lead>): Promise<Lead | undefined> {
  if (isDemoActive()) {
    return updateDemoLead(id, updates)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const {
    contact: _c,
    property: _p,
    assigned_agent: _a,
    lead_notes: _ln,
    id: _id,
    agency_id: _agId,
    created_at: _ca,
    ...cleanUpdates
  } = updates

  const { data, error } = await supabase
    .from('leads')
    .update({
      ...cleanUpdates,
      assigned_agent_id: cleanUpdates.assigned_agent_id === '' ? null : cleanUpdates.assigned_agent_id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(LEAD_SELECT)
    .single()

  if (error) throw error
  return data as Lead
}

export async function deleteLead(id: string): Promise<boolean> {
  if (isDemoActive()) {
    return deleteDemoLead(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { error } = await supabase
    .from('leads')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}

export async function addLeadNote(leadId: string, content: string, authorName?: string): Promise<LeadNote | undefined> {
  if (isDemoActive()) {
    return addDemoLeadNote(leadId, content, authorName)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()

  const { data, error } = await supabase
    .from('lead_notes')
    .insert({
      lead_id: leadId,
      author_id: ctx.userId,
      content,
    })
    .select('*, author:profiles(*)')
    .single()

  if (error) throw error
  return data as LeadNote
}
