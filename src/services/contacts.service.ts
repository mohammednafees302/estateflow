// EstateFlow Contacts Service
// Handles dual-mode operations: Demo Store fallback when in sandbox; Supabase REST client in production.

import { isDemoActive, getLiveTenantContext } from './provider'
import {
  getDemoContacts,
  getDemoContactById,
  addDemoContact,
  updateDemoContact,
  deleteDemoContact,
} from '@/lib/demo/store'
import { supabase } from '@/lib/supabase/client'
import type { Contact } from '@/types/database.types'

export async function fetchContacts(): Promise<Contact[]> {
  if (isDemoActive()) {
    return getDemoContacts()
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data as Contact[]) || []
}

export async function fetchContactById(id: string): Promise<Contact | undefined> {
  if (isDemoActive()) {
    return getDemoContactById(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    console.warn(`Contact ${id} not found:`, error)
    return undefined
  }
  return data as Contact
}

export async function createContact(contact: Partial<Contact> & { full_name: string }): Promise<Contact> {
  if (isDemoActive()) {
    return addDemoContact(contact)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()
  const { id: _id, created_at: _ca, updated_at: _ua, ...cleanContact } = contact

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      ...cleanContact,
      agency_id: contact.agency_id || ctx.agencyId,
      created_by: contact.created_by || ctx.userId,
    })
    .select()
    .single()

  if (error) throw error
  return data as Contact
}

export async function updateContact(id: string, updates: Partial<Contact>): Promise<Contact | undefined> {
  if (isDemoActive()) {
    return updateDemoContact(id, updates)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { id: _id, agency_id: _agId, created_at: _ca, ...cleanUpdates } = updates

  const { data, error } = await supabase
    .from('contacts')
    .update({ ...cleanUpdates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as Contact
}

export async function deleteContact(id: string): Promise<boolean> {
  if (isDemoActive()) {
    return deleteDemoContact(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { error } = await supabase
    .from('contacts')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}
