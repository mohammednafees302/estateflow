// EstateFlow Properties Service
// Handles dual-mode operations: Demo Store fallback when in sandbox; Supabase REST client in production.

import { isDemoActive, getActiveAgencyId, getLiveTenantContext } from './provider'
import {
  getDemoProperties,
  getDemoPropertyById,
  addDemoProperty,
  updateDemoProperty,
  deleteDemoProperty,
} from '@/lib/demo/store'
import { supabase } from '@/lib/supabase/client'
import type { Property } from '@/types/database.types'

function generatePropertyRefId(): string {
  const year = new Date().getFullYear()
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `EF-${year}-${rand}`
}

export async function fetchProperties(): Promise<Property[]> {
  if (isDemoActive()) {
    return getDemoProperties()
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('properties')
    .select(`
      *,
      images:property_images(*),
      assigned_agent:profiles!properties_assigned_agent_id_fkey(*)
    `)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data as Property[]) || []
}

export async function fetchPropertyById(id: string): Promise<Property | undefined> {
  if (isDemoActive()) {
    return getDemoPropertyById(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { data, error } = await supabase
    .from('properties')
    .select(`
      *,
      images:property_images(*),
      assigned_agent:profiles!properties_assigned_agent_id_fkey(*)
    `)
    .eq('id', id)
    .single()

  if (error) {
    console.warn(`Property ${id} not found:`, error)
    return undefined
  }
  return data as Property
}

export async function createProperty(property: Partial<Property> & { title: string }): Promise<Property> {
  if (isDemoActive()) {
    return addDemoProperty({
      agency_id: property.agency_id || getActiveAgencyId(),
      ref_id: property.ref_id || '',
      title: property.title,
      description: property.description,
      category: property.category || 'apartment',
      listing_type: property.listing_type || 'sale',
      price: property.price || 0,
      negotiable: property.negotiable ?? false,
      address: property.address || '',
      city: property.city || 'Coimbatore',
      state: property.state || 'Tamil Nadu',
      postal_code: property.postal_code,
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      built_up_area: property.built_up_area,
      land_area: property.land_area,
      furnishing_status: property.furnishing_status,
      amenities: property.amenities || [],
      status: property.status || 'available',
      assigned_agent_id: property.assigned_agent_id,
      created_by: property.created_by,
      images: property.images,
      assigned_agent: property.assigned_agent,
    })
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const ctx = await getLiveTenantContext()
  const { images, assigned_agent: _agent, id: _id, created_at: _ca, updated_at: _ua, ...cleanPayload } = property

  const insertPayload = {
    ...cleanPayload,
    agency_id: property.agency_id || ctx.agencyId,
    created_by: property.created_by || ctx.userId,
    ref_id: property.ref_id?.trim() || generatePropertyRefId(),
    assigned_agent_id: property.assigned_agent_id || null,
  }

  const { data, error } = await supabase
    .from('properties')
    .insert(insertPayload)
    .select()
    .single()

  if (error) throw error
  const created = data as Property

  // Persist gallery image entries when supplied
  if (images && images.length > 0) {
    const imageRows = images.map((img, index) => ({
      property_id: created.id,
      url: img.url,
      is_primary: img.is_primary ?? index === 0,
      sort_order: img.sort_order ?? index,
    }))
    const { error: imgError } = await supabase.from('property_images').insert(imageRows)
    if (imgError) {
      console.warn('Property created, but failed to attach property_images:', imgError)
    }
  }

  return (await fetchPropertyById(created.id)) || created
}

export async function updateProperty(id: string, updates: Partial<Property>): Promise<Property | undefined> {
  if (isDemoActive()) {
    return updateDemoProperty(id, updates)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { images: _imgs, assigned_agent: _agent, id: _id, agency_id: _agId, created_at: _ca, ...cleanUpdates } = updates

  const { data, error } = await supabase
    .from('properties')
    .update({
      ...cleanUpdates,
      assigned_agent_id: cleanUpdates.assigned_agent_id === '' ? null : cleanUpdates.assigned_agent_id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(`
      *,
      images:property_images(*),
      assigned_agent:profiles!properties_assigned_agent_id_fkey(*)
    `)
    .single()

  if (error) throw error
  return data as Property
}

export async function deleteProperty(id: string): Promise<boolean> {
  if (isDemoActive()) {
    return deleteDemoProperty(id)
  }

  if (!supabase) throw new Error('Supabase client not initialized')

  const { error } = await supabase
    .from('properties')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}
