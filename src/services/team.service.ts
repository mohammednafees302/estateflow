// EstateFlow Team & Invitations Service
// Handles dual-mode operations: Demo fallback in sandbox; Supabase tables & RPCs in production.

import { isDemoActive, getLiveTenantContext } from './provider'
import { DEMO_MEMBERS } from '@/lib/demo/data'
import { supabase } from '@/lib/supabase/client'
import type { AgencyInvitation, AgencyMember, UserRole } from '@/types/database.types'

export interface InviteMemberParams {
  email: string
  fullName: string
  role: UserRole
  phone?: string
}

export interface InviteMemberResult {
  success: boolean
  status: 'added' | 'pending_invitation_created'
  email?: string
  role?: string
  member_id?: string
  message?: string
}

export async function fetchTeamMembers(): Promise<AgencyMember[]> {
  if (isDemoActive()) {
    return [...DEMO_MEMBERS]
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()

  const { data, error } = await supabase
    .from('agency_members')
    .select(`
      id,
      agency_id,
      user_id,
      role,
      is_active,
      joined_at,
      profile:profiles(*)
    `)
    .eq('agency_id', ctx.agencyId)
    .order('joined_at', { ascending: true })

  if (error) throw error
  return (data as unknown as AgencyMember[]) || []
}

export async function fetchPendingInvitations(): Promise<AgencyInvitation[]> {
  if (isDemoActive()) {
    return []
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('agency_invitations')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  if (error) {
    // Non-admin roles cannot read agency_invitations via RLS; fail gracefully
    console.warn('Unable to fetch pending invitations:', error.message)
    return []
  }
  return (data as AgencyInvitation[]) || []
}

export async function inviteAgencyMember(params: InviteMemberParams): Promise<InviteMemberResult> {
  const cleanEmail = params.email.trim().toLowerCase()
  const cleanName = params.fullName.trim()
  const cleanPhone = params.phone?.trim() || undefined

  if (isDemoActive()) {
    return {
      success: true,
      status: 'added',
      email: cleanEmail,
      role: params.role,
      member_id: `member-${Date.now()}`,
      message: `${cleanName} added to Demo team as ${params.role}.`,
    }
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase.rpc('invite_agency_member', {
    p_email: cleanEmail,
    p_full_name: cleanName,
    p_role: params.role,
    p_phone: cleanPhone || null,
  })

  if (error) throw new Error(error.message || 'Failed to dispatch invitation')

  const result = data as InviteMemberResult | null
  if (!result?.success) {
    throw new Error(result?.message || 'Invitation RPC did not return success')
  }

  return result
}

export async function revokeAgencyInvitation(invitationId: string): Promise<void> {
  if (isDemoActive()) return

  if (!supabase) throw new Error('Supabase client not initialized')

  const { error } = await supabase.rpc('revoke_agency_invitation', {
    p_invitation_id: invitationId,
  })

  if (error) throw new Error(error.message || 'Failed to revoke invitation')
}

export async function updateTeamMember(
  memberId: string,
  updates: { role?: UserRole; is_active?: boolean }
): Promise<AgencyMember> {
  if (isDemoActive()) {
    const found = DEMO_MEMBERS.find(m => m.id === memberId)
    if (!found) throw new Error('Member not found')
    return { ...found, ...updates }
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('agency_members')
    .update(updates)
    .eq('id', memberId)
    .select(`
      id,
      agency_id,
      user_id,
      role,
      is_active,
      joined_at,
      profile:profiles(*)
    `)
    .single()

  if (error) throw new Error(error.message || 'Failed to update team member')
  return data as unknown as AgencyMember
}
