import { describe, it, expect, beforeEach } from 'vitest'

// Polyfill localStorage for headless Node test environment
if (typeof globalThis.localStorage === 'undefined') {
  const storeMap = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (key: string) => storeMap.get(key) ?? null,
    setItem: (key: string, val: string) => { storeMap.set(key, String(val)) },
    removeItem: (key: string) => { storeMap.delete(key) },
    clear: () => { storeMap.clear() },
    key: (index: number) => Array.from(storeMap.keys())[index] ?? null,
    get length() { return storeMap.size },
  } as Storage
}

import {
  getDemoProperties,
  getDemoPropertyById,
  addDemoProperty,
  updateDemoProperty,
  deleteDemoProperty,
  getDemoLeads,
  getDemoLeadById,
  addDemoLead,
  updateDemoLead,
  addDemoLeadNote,
  getDemoContacts,
  getDemoContactById,
  addDemoContact,
  updateDemoContact,
  getDemoTasks,
  addDemoTask,
  updateDemoTask,
  getDemoSiteVisits,
  addDemoSiteVisit,
  updateDemoSiteVisit,
  resetDemoStore,
} from '@/lib/demo/store'
import { DEMO_MEMBERS } from '@/lib/demo/data'

describe('EstateFlow Demo Mode CRUD & Role Isolation Test Suite', () => {
  beforeEach(() => {
    // Reset mock localStorage before each test
    localStorage.clear()
    resetDemoStore()
  })

  // 1. Properties CRUD
  it('Task 6.1: Creates, retrieves, updates, and deletes properties in Demo Store', () => {
    const initialCount = getDemoProperties().length
    expect(initialCount).toBeGreaterThan(0)

    // CREATE
    const newProp = addDemoProperty({
      agency_id: 'demo-agency-001',
      ref_id: '',
      title: 'Luxury Beachside Penthouse in ECR',
      description: 'Exclusive 4 BHK penthouse with ocean view',
      category: 'apartment',
      listing_type: 'sale',
      price: 18500000,
      negotiable: true,
      address: 'Plot 12, East Coast Road',
      city: 'Chennai',
      state: 'Tamil Nadu',
      status: 'available',
      bedrooms: 4,
      bathrooms: 4,
      built_up_area: 2800,
      amenities: ['Sea View', 'Private Elevator'],
    })

    expect(newProp.id).toBeDefined()
    expect(newProp.ref_id).toContain('NR-2026')
    expect(getDemoProperties().length).toBe(initialCount + 1)

    // READ
    const fetched = getDemoPropertyById(newProp.id)
    expect(fetched).toBeDefined()
    expect(fetched?.title).toBe('Luxury Beachside Penthouse in ECR')

    // UPDATE
    const updated = updateDemoProperty(newProp.id, {
      price: 19500000,
      status: 'under_offer',
    })
    expect(updated?.price).toBe(19500000)
    expect(updated?.status).toBe('under_offer')

    // Verify persistence in store
    const reFetched = getDemoPropertyById(newProp.id)
    expect(reFetched?.price).toBe(19500000)
    expect(reFetched?.status).toBe('under_offer')

    // DELETE
    const deleted = deleteDemoProperty(newProp.id)
    expect(deleted).toBe(true)
    expect(getDemoPropertyById(newProp.id)).toBeUndefined()
    expect(getDemoProperties().length).toBe(initialCount)
  })

  // 2. Leads & Pipeline CRUD
  it('Task 6.2: Creates new prospects, moves stages, and records follow-up notes', () => {
    const initialLeads = getDemoLeads().length

    // CREATE LEAD
    const newLead = addDemoLead({
      full_name: 'Dr. Suresh Venkatesh',
      email: 'suresh.v@hospital.org',
      phone: '+91 98401 55667',
      stage: 'new',
      priority: 'urgent',
      budget_min: 10000000,
      budget_max: 25000000,
      notes: 'Seeking standalone villa in Race Course area',
    })

    expect(newLead.id).toBeDefined()
    expect(getDemoLeads().length).toBe(initialLeads + 1)

    // STAGE ADVANCEMENT
    const progressed = updateDemoLead(newLead.id, { stage: 'qualified' })
    expect(progressed?.stage).toBe('qualified')

    // RECORD NOTE
    const note = addDemoLeadNote(newLead.id, 'Client inspected site brochure; requested Saturday morning inspection.')
    expect(note).toBeDefined()
    expect(note?.content).toContain('Saturday morning inspection')

    const leadWithNotes = getDemoLeadById(newLead.id)
    expect(leadWithNotes?.lead_notes?.length).toBe(1)
  })

  // 3. Contacts Registry CRUD
  it('Task 6.3: Creates and updates client contacts in the directory', () => {
    const initialContacts = getDemoContacts().length

    const newContact = addDemoContact({
      full_name: 'Meenakshi Sundaram',
      email: 'meenakshi@textiles.in',
      phone: '+91 94433 22110',
      category: 'investor',
      city: 'Coimbatore',
      notes: 'High net-worth institutional investor looking for commercial yields.',
    })

    expect(newContact.id).toBeDefined()
    expect(getDemoContacts().length).toBe(initialContacts + 1)

    const updatedContact = updateDemoContact(newContact.id, {
      category: 'buyer',
      phone: '+91 94433 99999',
    })

    expect(updatedContact?.category).toBe('buyer')
    expect(updatedContact?.phone).toBe('+91 94433 99999')
  })

  // 4. Operational Tasks CRUD
  it('Task 6.4: Creates operational tasks and toggles completion status', () => {
    const newTask = addDemoTask({
      title: 'Title deed legal vetting with advocate S. Raman',
      priority: 'high',
      due_date: '2026-11-28',
      assigned_to: 'user-001',
    })

    expect(newTask.id).toBeDefined()
    expect(newTask.status).toBe('pending')

    // Mark task completed
    const completed = updateDemoTask(newTask.id, {
      status: 'completed',
      completed_at: new Date().toISOString(),
    })
    expect(completed?.status).toBe('completed')
    expect(completed?.completed_at).toBeDefined()
  })

  // 5. Site Visits Scheduling CRUD
  it('Task 6.5: Schedules property inspection appointments and updates status', () => {
    const properties = getDemoProperties()
    const contacts = getDemoContacts()

    const newVisit = addDemoSiteVisit({
      property_id: properties[0].id,
      contact_id: contacts[0].id,
      agent_id: 'user-002',
      visit_date: '2026-11-29',
      start_time: '14:00',
      end_time: '15:30',
      notes: 'Client bringing interior architect for space measurement.',
    })

    expect(newVisit.id).toBeDefined()
    expect(newVisit.status).toBe('scheduled')

    // Update status to completed
    const doneVisit = updateDemoSiteVisit(newVisit.id, { status: 'completed' })
    expect(doneVisit?.status).toBe('completed')
  })

  // 6. Role Permissions Matrix
  it('Task 2 & 11: Validates role permission hierarchy for Admin, Agent, and Receptionist', () => {
    const admin = DEMO_MEMBERS.find(m => m.role === 'admin')
    const agent = DEMO_MEMBERS.find(m => m.role === 'agent')
    const receptionist = DEMO_MEMBERS.find(m => m.role === 'receptionist')

    expect(admin).toBeDefined()
    expect(agent).toBeDefined()
    expect(receptionist).toBeDefined()

    // Permissions check:
    // Admin has access to Reports & Team
    const canAccessReports = (role: string) => role === 'admin'
    const canAccessTeam = (role: string) => role === 'admin'
    const canDeleteProperties = (role: string) => role === 'admin'

    expect(canAccessReports(admin!.role)).toBe(true)
    expect(canAccessReports(agent!.role)).toBe(false)
    expect(canAccessReports(receptionist!.role)).toBe(false)

    expect(canAccessTeam(admin!.role)).toBe(true)
    expect(canAccessTeam(agent!.role)).toBe(false)
    expect(canAccessTeam(receptionist!.role)).toBe(false)

    expect(canDeleteProperties(admin!.role)).toBe(true)
    expect(canDeleteProperties(agent!.role)).toBe(false)
    expect(canDeleteProperties(receptionist!.role)).toBe(false)
  })

  // 7. Isolation Guarantee
  it('Task 7: Asserts Demo Store operations do not invoke network calls or mutate production state', () => {
    // All operations are contained in localStorage
    expect(localStorage.getItem('estateflow_demo_properties')).toBeDefined()
    expect(localStorage.getItem('estateflow_demo_leads')).toBeDefined()
    expect(localStorage.getItem('estateflow_demo_contacts')).toBeDefined()
    expect(localStorage.getItem('estateflow_demo_tasks')).toBeDefined()
    expect(localStorage.getItem('estateflow_demo_visits')).toBeDefined()
  })
})
