// EstateFlow Settings & Profile Service
// Persists agency configuration, alert preferences, and user profile updates to Supabase.

import { isDemoActive } from './provider'
import { supabase } from '@/lib/supabase/client'
import type { Agency, Profile } from '@/types/database.types'

export interface UpdateAgencyPayload {
  name: string
  email?: string
  phone?: string
  city?: string
  address?: string
  state?: string
  settings?: Record<string, unknown>
}

export interface UpdateProfilePayload {
  full_name: string
  phone?: string
}

export async function updateAgencySettings(
  agencyId: string,
  payload: UpdateAgencyPayload
): Promise<Agency> {
  if (isDemoActive()) {
    return {
      id: agencyId || 'demo-agency-001',
      name: payload.name,
      slug: 'demo-agency',
      email: payload.email,
      phone: payload.phone,
      city: payload.city,
      address: payload.address,
      state: payload.state,
      settings: payload.settings || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  }

  if (!supabase) throw new Error('Supabase client not initialized')
  if (!agencyId) throw new Error('No active agency ID found')

  const { data, error } = await supabase
    .from('agencies')
    .update({
      name: payload.name.trim(),
      email: payload.email?.trim() || null,
      phone: payload.phone?.trim() || null,
      city: payload.city?.trim() || null,
      address: payload.address?.trim() || null,
      state: payload.state?.trim() || null,
      ...(payload.settings ? { settings: payload.settings } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', agencyId)
    .select()
    .single()

  if (error) throw new Error(error.message || 'Failed to update agency settings')
  return data as Agency
}

export async function updateUserProfile(
  userId: string,
  payload: UpdateProfilePayload
): Promise<Profile> {
  if (isDemoActive()) {
    return {
      id: userId,
      full_name: payload.full_name,
      phone: payload.phone,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  }

  if (!supabase) throw new Error('Supabase client not initialized')
  if (!userId) throw new Error('No active user ID found')

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: payload.full_name.trim(),
      phone: payload.phone?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select()
    .single()

  if (error) throw new Error(error.message || 'Failed to update user profile')
  return data as Profile
}
