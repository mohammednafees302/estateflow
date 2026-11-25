// EstateFlow Notifications & Global Search Service
// Dual-mode queries for TopNav notifications and global CRM search.

import { isDemoActive } from './provider'
import { DEMO_NOTIFICATIONS } from '@/lib/demo/data'
import { getDemoProperties, getDemoLeads, getDemoContacts } from '@/lib/demo/store'
import { supabase } from '@/lib/supabase/client'
import type { Notification, Property, Lead, Contact } from '@/types/database.types'

export interface GlobalSearchResults {
  properties: Property[]
  leads: Lead[]
  contacts: Contact[]
}

export async function fetchNotifications(): Promise<Notification[]> {
  if (isDemoActive()) {
    return DEMO_NOTIFICATIONS
  }

  if (!supabase) return []

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) {
    console.warn('Failed to load notifications:', error.message)
    return []
  }

  return (data as Notification[]) || []
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (isDemoActive() || !supabase) return

  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
}

export async function markAllNotificationsRead(): Promise<void> {
  if (isDemoActive() || !supabase) return

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', user.id)
    .eq('is_read', false)
}

export async function globalSearch(rawQuery: string): Promise<GlobalSearchResults> {
  const query = rawQuery.trim()
  if (query.length < 2) {
    return { properties: [], leads: [], contacts: [] }
  }

  if (isDemoActive()) {
    const q = query.toLowerCase()
    return {
      properties: getDemoProperties()
        .filter(p =>
          p.title.toLowerCase().includes(q) ||
          p.ref_id.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
        )
        .slice(0, 3),
      leads: getDemoLeads()
        .filter(l =>
          l.full_name.toLowerCase().includes(q) ||
          (l.phone && l.phone.includes(query))
        )
        .slice(0, 3),
      contacts: getDemoContacts()
        .filter(c =>
          c.full_name.toLowerCase().includes(q) ||
          (c.city && c.city.toLowerCase().includes(q))
        )
        .slice(0, 3),
    }
  }

  if (!supabase) {
    return { properties: [], leads: [], contacts: [] }
  }

  // Strip PostgREST `.or()` filter delimiter characters from user input
  const safeQ = query.replace(/[,%()]/g, '')
  if (!safeQ) {
    return { properties: [], leads: [], contacts: [] }
  }

  const [propsRes, leadsRes, contactsRes] = await Promise.all([
    supabase
      .from('properties')
      .select('id, title, ref_id, city')
      .or(`title.ilike.%${safeQ}%,ref_id.ilike.%${safeQ}%,city.ilike.%${safeQ}%`)
      .limit(3),
    supabase
      .from('leads')
      .select('id, full_name, stage, phone')
      .or(`full_name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,email.ilike.%${safeQ}%`)
      .limit(3),
    supabase
      .from('contacts')
      .select('id, full_name, city, phone')
      .or(`full_name.ilike.%${safeQ}%,city.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`)
      .limit(3),
  ])

  return {
    properties: (propsRes.data as Property[]) || [],
    leads: (leadsRes.data as Lead[]) || [],
    contacts: (contactsRes.data as Contact[]) || [],
  }
}
