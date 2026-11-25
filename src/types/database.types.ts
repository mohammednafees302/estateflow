// Database Types for EstateFlow
// These match the Supabase PostgreSQL schema

export type UserRole = 'admin' | 'agent' | 'receptionist'

export type PropertyStatus = 'available' | 'under_offer' | 'sold' | 'rented' | 'archived'
export type PropertyCategory = 'apartment' | 'villa' | 'plot' | 'commercial' | 'independent_house' | 'farmhouse' | 'studio'
export type ListingType = 'sale' | 'rent' | 'lease'
export type FurnishingStatus = 'furnished' | 'semi_furnished' | 'unfurnished'

export type LeadStage = 'new' | 'contacted' | 'qualified' | 'site_visit' | 'negotiation' | 'converted' | 'lost'
export type LeadPriority = 'low' | 'medium' | 'high' | 'urgent'
export type LeadSource = 'website' | 'referral' | 'social_media' | 'walk_in' | 'phone' | 'portal' | 'newspaper' | 'other'

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export type VisitStatus = 'scheduled' | 'completed' | 'cancelled' | 'rescheduled'

export type ContactCategory = 'buyer' | 'seller' | 'tenant' | 'investor' | 'owner' | 'other'

export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired'

export type ActivityEntityType = 'property' | 'lead' | 'contact' | 'task' | 'site_visit'
export type ActivityAction = 'created' | 'updated' | 'deleted' | 'stage_changed' | 'assigned' | 'note_added' | 'completed' | 'scheduled'

export interface Agency {
  id: string
  name: string
  slug: string
  logo_url?: string
  phone?: string
  email?: string
  address?: string
  city?: string
  state?: string
  settings?: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Profile {
  id: string
  full_name: string
  email?: string
  avatar_url?: string
  phone?: string
  created_at: string
  updated_at?: string
}

export interface AgencyMember {
  id: string
  agency_id: string
  user_id: string
  role: UserRole
  is_active: boolean
  joined_at: string
  created_at?: string
  profile: Profile
}

export interface AgencyInvitation {
  id: string
  agency_id: string
  email: string
  role: UserRole
  invited_by: string
  token: string
  status: InvitationStatus
  expires_at: string
  created_at: string
  accepted_at?: string
}

export interface Property {
  id: string
  agency_id: string
  ref_id: string
  title: string
  description?: string
  category: PropertyCategory
  listing_type: ListingType
  price: number
  negotiable: boolean
  address: string
  city: string
  state: string
  postal_code?: string
  bedrooms?: number
  bathrooms?: number
  built_up_area?: number
  land_area?: number
  furnishing_status?: FurnishingStatus
  amenities: string[]
  status: PropertyStatus
  assigned_agent_id?: string
  created_by?: string
  created_at: string
  updated_at: string
  // Relations
  images?: PropertyImage[]
  assigned_agent?: Profile
}

export interface PropertyImage {
  id: string
  property_id: string
  url: string
  is_primary: boolean
  sort_order: number
  created_at: string
}

export interface Contact {
  id: string
  agency_id: string
  full_name: string
  phone?: string
  email?: string
  category: ContactCategory
  address?: string
  city?: string
  notes?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface Lead {
  id: string
  agency_id: string
  contact_id?: string
  property_id?: string
  assigned_agent_id?: string
  full_name: string
  phone?: string
  email?: string
  source: LeadSource
  budget_min?: number
  budget_max?: number
  preferred_property_type?: PropertyCategory
  preferred_location?: string
  priority: LeadPriority
  stage: LeadStage
  next_follow_up?: string
  notes?: string
  created_by?: string
  created_at: string
  updated_at: string
  // Relations
  contact?: Contact
  property?: Property
  assigned_agent?: Profile
  lead_notes?: LeadNote[]
}

export interface LeadNote {
  id: string
  lead_id: string
  author_id: string
  content: string
  created_at: string
  author?: Profile
}

export interface Task {
  id: string
  agency_id: string
  title: string
  description?: string
  assigned_to?: string
  lead_id?: string
  property_id?: string
  priority: TaskPriority
  status: TaskStatus
  due_date?: string
  created_by?: string
  created_at: string
  updated_at: string
  completed_at?: string
  // Relations
  assigned_agent?: Profile
  assigned_to_profile?: Profile
  lead?: Lead
  property?: Property
}

export interface SiteVisit {
  id: string
  agency_id: string
  lead_id?: string
  property_id: string
  contact_id?: string
  agent_id?: string
  visit_date: string
  start_time: string
  end_time?: string
  status: VisitStatus
  notes?: string
  created_by?: string
  created_at: string
  updated_at: string
  // Relations
  lead?: Lead
  property?: Property
  contact?: Contact
  agent?: Profile
  agent_profile?: Profile
}

export interface ActivityLog {
  id: string
  agency_id: string
  actor_id?: string
  entity_type: ActivityEntityType
  entity_id: string
  action: ActivityAction
  description?: string
  metadata?: Record<string, unknown>
  created_at: string
  actor?: Profile
}

export interface Notification {
  id: string
  user_id: string
  agency_id: string
  type: string
  title: string
  body: string
  is_read: boolean
  link?: string
  created_at: string
}

// API Response types
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

export interface ApiError {
  message: string
  code?: string
}

// Dashboard types
export interface DashboardMetrics {
  total_properties: number
  available_properties: number
  active_leads: number
  site_visits: number
  closed_deals: number
  revenue: number
  period_start: string
  period_end: string
}

export interface LeadConversionData {
  stage: LeadStage
  count: number
}

export interface MonthlyRevenue {
  month: string
  revenue: number
  deals: number
}

export interface AgentPerformance {
  agent_id: string
  agent_name: string
  leads: number
  conversions: number
  visits: number
}
