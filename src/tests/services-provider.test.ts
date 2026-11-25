import { describe, it, expect, beforeEach } from 'vitest'

// Polyfill localStorage for headless test environment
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
  isDemoActive,
  propertiesService,
  leadsService,
  contactsService,
  tasksService,
  visitsService,
  activityService,
  teamService,
  settingsService,
  notificationsService,
} from '@/services'
import { resetDemoStore } from '@/lib/demo/store'

describe('EstateFlow Services & Dual-Mode Provider Architecture Suite', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('estateflow_demo_sandbox', 'true')
    resetDemoStore()
  })

  it('Provider: detects Demo Mode when sandbox flag is set', () => {
    expect(isDemoActive()).toBe(true)
  })

  it('Properties Service: dual-mode provider fetches, creates, updates, and deletes via demo store', async () => {
    const initialProps = await propertiesService.fetchProperties()
    expect(initialProps.length).toBeGreaterThan(0)

    // Create via service
    const created = await propertiesService.createProperty({
      title: 'Architectural Sea-Facing Villa',
      category: 'villa',
      listing_type: 'sale',
      price: 24000000,
      negotiable: true,
      address: 'ECR Golden Beach',
      city: 'Chennai',
      state: 'Tamil Nadu',
      amenities: ['Private Beach Access', 'Infinity Pool'],
    })

    expect(created.id).toBeDefined()
    expect(created.title).toBe('Architectural Sea-Facing Villa')

    // Fetch by ID via service
    const fetched = await propertiesService.fetchPropertyById(created.id)
    expect(fetched?.title).toBe('Architectural Sea-Facing Villa')

    // Update via service
    const updated = await propertiesService.updateProperty(created.id, {
      price: 23500000,
      status: 'under_offer',
    })
    expect(updated?.price).toBe(23500000)
    expect(updated?.status).toBe('under_offer')

    // Delete via service
    const deleted = await propertiesService.deleteProperty(created.id)
    expect(deleted).toBe(true)

    const afterDelete = await propertiesService.fetchPropertyById(created.id)
    expect(afterDelete).toBeUndefined()
  })

  it('Leads Service: fetches leads, creates prospects, updates stages, and records notes', async () => {
    const leads = await leadsService.fetchLeads()
    expect(leads.length).toBeGreaterThan(0)

    const newLead = await leadsService.createLead({
      full_name: 'Dr. Radhakrishnan',
      email: 'dr.radha@aims.org',
      phone: '+91 94440 12345',
      stage: 'new',
      priority: 'high',
      source: 'referral',
      budget_min: 15000000,
      budget_max: 30000000,
      notes: 'Interested in gated villa communities',
    })

    expect(newLead.id).toBeDefined()

    // Move stage
    const updatedLead = await leadsService.updateLead(newLead.id, { stage: 'site_visit' })
    expect(updatedLead?.stage).toBe('site_visit')

    // Add note
    const note = await leadsService.addLeadNote(newLead.id, 'Confirmed site visit for Saturday 11am', 'Arjun Krishnamurthy')
    expect(note).toBeDefined()
    expect(note?.content).toContain('Saturday 11am')
  })

  it('Contacts Service: creates and queries client contacts via service layer', async () => {
    const initialContacts = await contactsService.fetchContacts()
    expect(initialContacts.length).toBeGreaterThan(0)

    const created = await contactsService.createContact({
      full_name: 'Meenakshi Sundaram',
      phone: '+91 98840 77889',
      category: 'investor',
      city: 'Coimbatore',
    })

    expect(created.id).toBeDefined()
    const fetched = await contactsService.fetchContactById(created.id)
    expect(fetched?.category).toBe('investor')
  })

  it('Tasks Service: creates tasks and toggles completion status via service layer', async () => {
    const tasks = await tasksService.fetchTasks()
    expect(tasks.length).toBeGreaterThan(0)

    const newTask = await tasksService.createTask({
      title: 'Verify RERA registration certificate',
      priority: 'urgent',
      status: 'pending',
    })

    expect(newTask.id).toBeDefined()

    const updated = await tasksService.updateTask(newTask.id, { status: 'completed' })
    expect(updated?.status).toBe('completed')
  })

  it('Visits Service: schedules site visits via service layer', async () => {
    const visits = await visitsService.fetchVisits()
    expect(visits.length).toBeGreaterThan(0)

    const newVisit = await visitsService.createVisit({
      property_id: 'prop-001',
      contact_id: 'contact-001',
      agent_id: 'user-002',
      visit_date: '2026-11-29',
      start_time: '15:00',
      end_time: '16:00',
    })

    expect(newVisit.id).toBeDefined()
    expect(newVisit.start_time).toBe('15:00')
  })

  it('Activity Service: queries activity logs in demo mode', async () => {
    const logs = await activityService.fetchActivityLogs()
    expect(logs.length).toBeGreaterThan(0)
  })

  it('Team, Settings & Notifications Services: support dual-mode queries and updates in demo mode', async () => {
    const members = await teamService.fetchTeamMembers()
    expect(members.length).toBeGreaterThan(0)

    const inviteRes = await teamService.inviteAgencyMember({
      email: 'new.broker@nexusrealty.in',
      fullName: 'Priya Menon',
      role: 'agent',
      phone: '+919840011223',
    })
    expect(inviteRes.success).toBe(true)
    expect(inviteRes.role).toBe('agent')

    const updatedAgency = await settingsService.updateAgencySettings('demo-agency-001', {
      name: 'Nexus Realty Flagship',
      city: 'Chennai',
    })
    expect(updatedAgency.name).toBe('Nexus Realty Flagship')

    const searchRes = await notificationsService.globalSearch('Coimbatore')
    expect(searchRes.properties.length + searchRes.contacts.length).toBeGreaterThan(0)

    const notifs = await notificationsService.fetchNotifications()
    expect(notifs.length).toBeGreaterThan(0)
  })
})
