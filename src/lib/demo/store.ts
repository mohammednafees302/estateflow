// Reactive Demo Data Store for EstateFlow Demo Sandbox
// Persists modifications to localStorage while in Demo Mode, completely isolated from Supabase.

import {
  DEMO_PROPERTIES,
  DEMO_LEADS,
  DEMO_CONTACTS,
  DEMO_TASKS,
  DEMO_SITE_VISITS,
  DEMO_PROFILES,
} from './data'
import type {
  Property,
  Lead,
  Contact,
  Task,
  SiteVisit,
  LeadNote,
} from '@/types/database.types'

const STORAGE_KEYS = {
  PROPERTIES: 'estateflow_demo_properties',
  LEADS: 'estateflow_demo_leads',
  CONTACTS: 'estateflow_demo_contacts',
  TASKS: 'estateflow_demo_tasks',
  VISITS: 'estateflow_demo_visits',
}

const memoryStore = new Map<string, string>()

function loadFromStorage<T>(key: string, defaultData: T[]): T[] {
  try {
    if (typeof localStorage === 'undefined') {
      const mem = memoryStore.get(key)
      if (!mem) {
        memoryStore.set(key, JSON.stringify(defaultData))
        return defaultData
      }
      return JSON.parse(mem) as T[]
    }
    const raw = localStorage.getItem(key)
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(defaultData))
      return defaultData
    }
    return JSON.parse(raw) as T[]
  } catch (err) {
    console.warn(`Failed to parse ${key} from storage, using seed data`, err)
    return defaultData
  }
}

function saveToStorage<T>(key: string, data: T[]): void {
  try {
    const serialized = JSON.stringify(data)
    if (typeof localStorage === 'undefined') {
      memoryStore.set(key, serialized)
    } else {
      localStorage.setItem(key, serialized)
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('estateflow_demo_sync'))
    }
  } catch (err) {
    console.error(`Failed to save ${key} to storage`, err)
  }
}

// ── PROPERTIES CRUD ──
export function getDemoProperties(): Property[] {
  return loadFromStorage(STORAGE_KEYS.PROPERTIES, DEMO_PROPERTIES)
}

export function getDemoPropertyById(id: string): Property | undefined {
  const properties = getDemoProperties()
  return properties.find(p => p.id === id)
}

export function addDemoProperty(property: Omit<Property, 'id' | 'created_at' | 'updated_at'>): Property {
  const properties = getDemoProperties()
  const now = new Date().toISOString()
  const refIndex = properties.length + 1
  const refId = `NR-2026-${String(refIndex).padStart(3, '0')}`

  const newProperty: Property = {
    ...property,
    id: `prop-${Date.now()}`,
    ref_id: property.ref_id || refId,
    created_at: now,
    updated_at: now,
  }

  const updated = [newProperty, ...properties]
  saveToStorage(STORAGE_KEYS.PROPERTIES, updated)
  return newProperty
}

export function updateDemoProperty(id: string, updates: Partial<Property>): Property | undefined {
  const properties = getDemoProperties()
  const index = properties.findIndex(p => p.id === id)
  if (index === -1) return undefined

  const updatedProperty: Property = {
    ...properties[index],
    ...updates,
    updated_at: new Date().toISOString(),
  }

  properties[index] = updatedProperty
  saveToStorage(STORAGE_KEYS.PROPERTIES, properties)
  return updatedProperty
}

export function deleteDemoProperty(id: string): boolean {
  const properties = getDemoProperties()
  const filtered = properties.filter(p => p.id !== id)
  if (filtered.length === properties.length) return false
  saveToStorage(STORAGE_KEYS.PROPERTIES, filtered)
  return true
}

// ── LEADS CRUD ──
export function getDemoLeads(): Lead[] {
  return loadFromStorage(STORAGE_KEYS.LEADS, DEMO_LEADS)
}

export function getDemoLeadById(id: string): Lead | undefined {
  const leads = getDemoLeads()
  return leads.find(l => l.id === id)
}

export function addDemoLead(lead: Partial<Lead> & { full_name: string }): Lead {
  const leads = getDemoLeads()
  const now = new Date().toISOString()
  const assignedProfile = lead.assigned_agent_id
    ? DEMO_PROFILES.find(p => p.id === lead.assigned_agent_id)
    : DEMO_PROFILES[1]

  const newLead: Lead = {
    id: `lead-${Date.now()}`,
    agency_id: 'demo-agency-001',
    full_name: lead.full_name,
    email: lead.email || '',
    phone: lead.phone || '',
    stage: lead.stage || 'new',
    priority: lead.priority || 'medium',
    source: lead.source || 'website',
    budget_min: lead.budget_min || 5000000,
    budget_max: lead.budget_max || 15000000,
    notes: lead.notes || 'Looking for residential property in Coimbatore',
    property_id: lead.property_id || undefined,
    assigned_agent_id: lead.assigned_agent_id || 'user-002',
    assigned_agent: assignedProfile,
    created_at: now,
    updated_at: now,
    lead_notes: [],
  }

  const updated = [newLead, ...leads]
  saveToStorage(STORAGE_KEYS.LEADS, updated)
  return newLead
}

export function updateDemoLead(id: string, updates: Partial<Lead>): Lead | undefined {
  const leads = getDemoLeads()
  const index = leads.findIndex(l => l.id === id)
  if (index === -1) return undefined

  const updatedLead: Lead = {
    ...leads[index],
    ...updates,
    updated_at: new Date().toISOString(),
  }

  leads[index] = updatedLead
  saveToStorage(STORAGE_KEYS.LEADS, leads)
  return updatedLead
}

export function deleteDemoLead(id: string): boolean {
  const leads = getDemoLeads()
  const filtered = leads.filter(l => l.id !== id)
  if (filtered.length === leads.length) return false
  saveToStorage(STORAGE_KEYS.LEADS, filtered)
  return true
}

export function addDemoLeadNote(leadId: string, content: string, authorName: string = 'Arjun Krishnamurthy'): LeadNote | undefined {
  const leads = getDemoLeads()
  const lead = leads.find(l => l.id === leadId)
  if (!lead) return undefined

  const newNote: LeadNote = {
    id: `note-${Date.now()}`,
    lead_id: leadId,
    author_id: 'user-001',
    content,
    created_at: new Date().toISOString(),
    author: {
      id: 'user-001',
      full_name: authorName,
      created_at: '',
      updated_at: '',
    },
  }

  lead.lead_notes = [newNote, ...(lead.lead_notes || [])]
  lead.updated_at = new Date().toISOString()
  saveToStorage(STORAGE_KEYS.LEADS, leads)
  return newNote
}

// ── CONTACTS CRUD ──
export function getDemoContacts(): Contact[] {
  return loadFromStorage(STORAGE_KEYS.CONTACTS, DEMO_CONTACTS)
}

export function getDemoContactById(id: string): Contact | undefined {
  const contacts = getDemoContacts()
  return contacts.find(c => c.id === id)
}

export function addDemoContact(contact: Partial<Contact> & { full_name: string }): Contact {
  const contacts = getDemoContacts()
  const now = new Date().toISOString()

  const newContact: Contact = {
    id: `contact-${Date.now()}`,
    agency_id: 'demo-agency-001',
    full_name: contact.full_name,
    email: contact.email || '',
    phone: contact.phone || '',
    category: contact.category || 'buyer',
    address: contact.address || '',
    city: contact.city || 'Coimbatore',
    notes: contact.notes || '',
    created_at: now,
    updated_at: now,
  }

  const updated = [newContact, ...contacts]
  saveToStorage(STORAGE_KEYS.CONTACTS, updated)
  return newContact
}

export function updateDemoContact(id: string, updates: Partial<Contact>): Contact | undefined {
  const contacts = getDemoContacts()
  const index = contacts.findIndex(c => c.id === id)
  if (index === -1) return undefined

  const updatedContact: Contact = {
    ...contacts[index],
    ...updates,
    updated_at: new Date().toISOString(),
  }

  contacts[index] = updatedContact
  saveToStorage(STORAGE_KEYS.CONTACTS, contacts)
  return updatedContact
}

export function deleteDemoContact(id: string): boolean {
  const contacts = getDemoContacts()
  const filtered = contacts.filter(c => c.id !== id)
  if (filtered.length === contacts.length) return false
  saveToStorage(STORAGE_KEYS.CONTACTS, filtered)
  return true
}

// ── TASKS CRUD ──
export function getDemoTasks(): Task[] {
  return loadFromStorage(STORAGE_KEYS.TASKS, DEMO_TASKS)
}

export function addDemoTask(task: Partial<Task> & { title: string }): Task {
  const tasks = getDemoTasks()
  const now = new Date().toISOString()
  const assignedProfile = task.assigned_to
    ? DEMO_PROFILES.find(p => p.id === task.assigned_to) || DEMO_PROFILES[0]
    : DEMO_PROFILES[0]

  const newTask: Task = {
    id: `task-${Date.now()}`,
    agency_id: 'demo-agency-001',
    title: task.title,
    description: task.description || '',
    status: task.status || 'pending',
    priority: task.priority || 'medium',
    due_date: task.due_date || undefined,
    assigned_to: task.assigned_to || 'user-001',
    lead_id: task.lead_id || undefined,
    property_id: task.property_id || undefined,
    assigned_to_profile: assignedProfile,
    created_at: now,
    updated_at: now,
  }

  const updated = [newTask, ...tasks]
  saveToStorage(STORAGE_KEYS.TASKS, updated)
  return newTask
}

export function updateDemoTask(id: string, updates: Partial<Task>): Task | undefined {
  const tasks = getDemoTasks()
  const index = tasks.findIndex(t => t.id === id)
  if (index === -1) return undefined

  const updatedTask: Task = {
    ...tasks[index],
    ...updates,
    updated_at: new Date().toISOString(),
  }

  tasks[index] = updatedTask
  saveToStorage(STORAGE_KEYS.TASKS, tasks)
  return updatedTask
}

export function deleteDemoTask(id: string): boolean {
  const tasks = getDemoTasks()
  const filtered = tasks.filter(t => t.id !== id)
  if (filtered.length === tasks.length) return false
  saveToStorage(STORAGE_KEYS.TASKS, filtered)
  return true
}

// ── SITE VISITS CRUD ──
export function getDemoSiteVisits(): SiteVisit[] {
  return loadFromStorage(STORAGE_KEYS.VISITS, DEMO_SITE_VISITS)
}

export function addDemoSiteVisit(visit: Partial<SiteVisit> & { property_id: string; contact_id: string }): SiteVisit {
  const visits = getDemoSiteVisits()
  const now = new Date().toISOString()
  const property = getDemoPropertyById(visit.property_id) || DEMO_PROPERTIES[0]
  const contact = getDemoContactById(visit.contact_id) || DEMO_CONTACTS[0]
  const agentProfile = visit.agent_id
    ? DEMO_PROFILES.find(p => p.id === visit.agent_id) || DEMO_PROFILES[1]
    : DEMO_PROFILES[1]

  const newVisit: SiteVisit = {
    id: `visit-${Date.now()}`,
    agency_id: 'demo-agency-001',
    property_id: visit.property_id,
    contact_id: visit.contact_id,
    agent_id: visit.agent_id || 'user-002',
    visit_date: visit.visit_date || '2026-11-28',
    start_time: visit.start_time || '11:00',
    end_time: visit.end_time || '12:30',
    status: visit.status || 'scheduled',
    notes: visit.notes || '',
    property,
    contact,
    agent: agentProfile,
    created_at: now,
    updated_at: now,
  }

  const updated = [newVisit, ...visits]
  saveToStorage(STORAGE_KEYS.VISITS, updated)
  return newVisit
}

export function updateDemoSiteVisit(id: string, updates: Partial<SiteVisit>): SiteVisit | undefined {
  const visits = getDemoSiteVisits()
  const index = visits.findIndex(v => v.id === id)
  if (index === -1) return undefined

  const updatedVisit: SiteVisit = {
    ...visits[index],
    ...updates,
    updated_at: new Date().toISOString(),
  }

  visits[index] = updatedVisit
  saveToStorage(STORAGE_KEYS.VISITS, visits)
  return updatedVisit
}

export function deleteDemoSiteVisit(id: string): boolean {
  const visits = getDemoSiteVisits()
  const filtered = visits.filter(v => v.id !== id)
  if (filtered.length === visits.length) return false
  saveToStorage(STORAGE_KEYS.VISITS, filtered)
  return true
}

// ── RESET TO SEED ──
export function resetDemoStore(): void {
  saveToStorage(STORAGE_KEYS.PROPERTIES, DEMO_PROPERTIES)
  saveToStorage(STORAGE_KEYS.LEADS, DEMO_LEADS)
  saveToStorage(STORAGE_KEYS.CONTACTS, DEMO_CONTACTS)
  saveToStorage(STORAGE_KEYS.TASKS, DEMO_TASKS)
  saveToStorage(STORAGE_KEYS.VISITS, DEMO_SITE_VISITS)
}
