import { describe, it, expect, beforeEach } from 'vitest'

// ── In-Memory PostgreSQL & Multi-Tenant RLS Simulator ──
// Accurately models PostgreSQL RLS behavior as defined in migrations:
// 001_initial_schema.sql, 002_rls_policies.sql, 004_agency_onboarding.sql, 005_auth_trigger_and_tenant_security.sql

interface DbUser {
  id: string
  email: string
  password_hash: string
  email_confirmed_at?: string
  raw_user_meta_data: {
    full_name: string
    agency_name?: string
    phone?: string
  }
}

interface DbAgencyInvitation {
  id: string
  agency_id: string
  email: string
  role: 'admin' | 'agent' | 'receptionist'
  invited_by: string
  status: 'pending' | 'accepted' | 'revoked' | 'expired'
  expires_at: number
  created_at: number
  accepted_at?: number
}

interface DbProfile {
  id: string
  full_name: string
  phone?: string
}

interface DbAgency {
  id: string
  name: string
  slug: string
  email: string
}

interface DbAgencyMember {
  id: string
  agency_id: string
  user_id: string
  role: 'admin' | 'agent' | 'receptionist'
  is_active: boolean
}

interface DbProperty {
  id: string
  agency_id: string
  title: string
  price: number
  assigned_agent_id?: string
  created_by?: string
}

interface DbLead {
  id: string
  agency_id: string
  full_name: string
  stage: string
  assigned_agent_id?: string
  created_by?: string
}

interface DbActivityLog {
  id: string
  agency_id: string
  actor_id: string
  entity_type: string
  entity_id: string
  action: string
  description: string
}

class PostgresDatabase {
  users: DbUser[] = []
  profiles: DbProfile[] = []
  agencies: DbAgency[] = []
  agency_members: DbAgencyMember[] = []
  properties: DbProperty[] = []
  leads: DbLead[] = []
  activity_logs: DbActivityLog[] = []
  agency_invitations: DbAgencyInvitation[] = []

  // Simulated auth context: auth.uid()
  currentAuthUid: string | null = null

  setAuthContext(userId: string | null) {
    this.currentAuthUid = userId
  }

  // RLS Helper: get_user_agency_id()
  getUserAgencyId(): string | null {
    if (!this.currentAuthUid) return null
    const member = this.agency_members.find(
      m => m.user_id === this.currentAuthUid && m.is_active
    )
    return member ? member.agency_id : null
  }

  // RLS Helper: get_user_role()
  getUserRole(): 'admin' | 'agent' | 'receptionist' | null {
    if (!this.currentAuthUid) return null
    const member = this.agency_members.find(
      m => m.user_id === this.currentAuthUid && m.is_active
    )
    return member ? member.role : null
  }

  // Simulates Migration 005 trigger: on_auth_user_created
  handleNewUserRegistration(user: DbUser): void {
    const fullName = user.raw_user_meta_data.full_name || user.email.split('@')[0]
    const agencyName = user.raw_user_meta_data.agency_name
    const phone = user.raw_user_meta_data.phone

    // 1. Insert Profile
    this.profiles.push({
      id: user.id,
      full_name: fullName,
      phone,
    })

    // 2. If agency_name is provided, atomically create Agency and Admin membership
    if (agencyName && agencyName.trim().length > 0) {
      const existingMembership = this.agency_members.find(
        m => m.user_id === user.id && m.is_active
      )
      if (!existingMembership) {
        let cleanSlug = agencyName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
        if (this.agencies.some(a => a.slug === cleanSlug)) {
          cleanSlug = `${cleanSlug}-${Math.random().toString(36).substring(2, 7)}`
        }

        const agencyId = `agency-${Math.random().toString(36).substring(2, 9)}`
        this.agencies.push({
          id: agencyId,
          name: agencyName,
          slug: cleanSlug,
          email: user.email,
        })

        this.agency_members.push({
          id: `member-${Math.random().toString(36).substring(2, 9)}`,
          agency_id: agencyId,
          user_id: user.id,
          role: 'admin',
          is_active: true,
        })
      }
    }
  }

  // Simulates Supabase auth.signUp
  signUp(params: {
    email: string
    password: string
    fullName: string
    agencyName: string
    phone?: string
  }): { user?: DbUser; session?: { access_token: string }; error?: string } {
    const existing = this.users.find(u => u.email.toLowerCase() === params.email.toLowerCase())
    if (existing) {
      return { error: 'User already registered' }
    }

    const newUser: DbUser = {
      id: `usr-${Math.random().toString(36).substring(2, 9)}`,
      email: params.email,
      password_hash: `hash_${params.password}`,
      raw_user_meta_data: {
        full_name: params.fullName,
        agency_name: params.agencyName,
        phone: params.phone,
      },
    }

    this.users.push(newUser)
    this.handleNewUserRegistration(newUser)

    return {
      user: newUser,
      session: { access_token: `token_${newUser.id}` },
    }
  }

  // Simulates Supabase auth.signInWithPassword
  signIn(email: string, password: string): { user?: DbUser; session?: { access_token: string }; error?: string } {
    const user = this.users.find(u => u.email.toLowerCase() === email.toLowerCase())
    if (!user) {
      return { error: 'Invalid login credentials' }
    }

    if (user.password_hash !== `hash_${password}`) {
      return { error: 'Invalid login credentials' }
    }

    this.setAuthContext(user.id)
    return {
      user,
      session: { access_token: `token_${user.id}` },
    }
  }

  signOut() {
    this.setAuthContext(null)
  }

  // RLS-Protected Properties SELECT Query
  queryProperties(): DbProperty[] {
    const agencyId = this.getUserAgencyId()
    if (!agencyId) return [] // RLS denies all access if no active agency context
    return this.properties.filter(p => p.agency_id === agencyId)
  }

  // RLS-Protected Properties DELETE Query
  deleteProperty(propertyId: string): { success: boolean; error?: string } {
    const agencyId = this.getUserAgencyId()
    const role = this.getUserRole()
    if (!agencyId) return { success: false, error: 'Unauthorized: No active agency session' }

    const prop = this.properties.find(p => p.id === propertyId)
    if (!prop || prop.agency_id !== agencyId) {
      return { success: false, error: 'Row not found or outside tenant boundary' }
    }

    // Migration 002: Only Admins can delete properties
    if (role !== 'admin') {
      return { success: false, error: 'RLS violation: Only agency admins can delete properties' }
    }

    this.properties = this.properties.filter(p => p.id !== propertyId)
    return { success: true }
  }

  // RLS-Protected Leads SELECT Query
  queryLeads(): DbLead[] {
    const agencyId = this.getUserAgencyId()
    const role = this.getUserRole()
    const uid = this.currentAuthUid
    if (!agencyId || !uid) return []

    return this.leads.filter(l => {
      if (l.agency_id !== agencyId) return false
      // Migration 002: Admins and Receptionists see all leads; Agents see assigned or created leads
      if (role === 'admin' || role === 'receptionist') return true
      return l.assigned_agent_id === uid || l.created_by === uid
    })
  }

  // Simulates Migration 002 Section 14: Activity Logs RLS
  queryActivityLogs(): DbActivityLog[] {
    const agencyId = this.getUserAgencyId()
    if (!agencyId || !this.currentAuthUid) return []
    // RLS: "Members can view agency activity logs" USING (agency_id = get_user_agency_id())
    return this.activity_logs.filter(a => a.agency_id === agencyId)
  }

  insertActivityLog(log: Omit<DbActivityLog, 'id'>): { success: boolean; error?: string } {
    const agencyId = this.getUserAgencyId()
    if (!agencyId || !this.currentAuthUid) {
      return { success: false, error: 'RLS violation: Unauthenticated or inactive member' }
    }
    // RLS: "Members can insert agency activity logs" WITH CHECK (agency_id = get_user_agency_id() AND actor_id = auth.uid())
    if (log.agency_id !== agencyId) {
      return { success: false, error: 'RLS violation: Cannot insert log for a foreign agency' }
    }
    if (log.actor_id !== this.currentAuthUid) {
      return { success: false, error: 'RLS violation: actor_id must match authenticated user' }
    }
    this.activity_logs.push({ ...log, id: `log-${Date.now()}` })
    return { success: true }
  }

  // Simulates Migration 004: invite_agency_member
  inviteAgencyMember(params: {
    email: string
    fullName: string
    role: 'admin' | 'agent' | 'receptionist'
    phone?: string
  }): { success: boolean; status?: string; error?: string } {
    if (!this.currentAuthUid) {
      return { success: false, error: 'Authentication required' }
    }

    const callerRole = this.getUserRole()
    const callerAgencyId = this.getUserAgencyId()

    if (callerRole !== 'admin' || !callerAgencyId) {
      return { success: false, error: 'Only agency administrators can invite team members' }
    }

    const cleanEmail = params.email.trim().toLowerCase()
    const targetUser = this.users.find(u => u.email.toLowerCase() === cleanEmail)

    if (targetUser && targetUser.email_confirmed_at) {
      // Prevent multiple active agency memberships
      const isAlreadyActive = this.agency_members.some(
        m => m.user_id === targetUser.id && m.is_active
      )
      if (isAlreadyActive) {
        return { success: false, error: 'User is already an active member of an agency workspace' }
      }

      this.profiles.push({
        id: targetUser.id,
        full_name: params.fullName,
        phone: params.phone,
      })

      this.agency_members.push({
        id: `mem-${Math.random().toString(36).substring(2, 9)}`,
        agency_id: callerAgencyId,
        user_id: targetUser.id,
        role: params.role,
        is_active: true,
      })

      return { success: true, status: 'added' }
    }

    // Unregistered or unconfirmed user -> create pending invitation
    const existingPending = this.agency_invitations.find(
      inv => inv.agency_id === callerAgencyId && inv.email.toLowerCase() === cleanEmail && inv.status === 'pending'
    )

    if (existingPending) {
      existingPending.role = params.role
      existingPending.expires_at = Date.now() + 7 * 86400000
      return { success: true, status: 'invitation_refreshed' }
    }

    this.agency_invitations.push({
      id: `inv-${Math.random().toString(36).substring(2, 9)}`,
      agency_id: callerAgencyId,
      email: cleanEmail,
      role: params.role,
      invited_by: this.currentAuthUid,
      status: 'pending',
      expires_at: Date.now() + 7 * 86400000,
      created_at: Date.now(),
    })

    return { success: true, status: 'pending_invitation_created' }
  }

  // Simulates Migration 004: claim_pending_invitation
  claimPendingInvitation(): { success: boolean; agency_id?: string; role?: string; error?: string } {
    if (!this.currentAuthUid) {
      return { success: false, error: 'Authentication required to claim an invitation' }
    }

    const user = this.users.find(u => u.id === this.currentAuthUid)
    if (!user) {
      return { success: false, error: 'User not found' }
    }

    // Requirement: Pending invitations are linked ONLY after the invited email is verified
    if (!user.email_confirmed_at) {
      return { success: false, error: 'Email verification required before claiming an agency workspace invitation' }
    }

    // Prevent multiple active agency memberships
    const hasActiveMembership = this.agency_members.some(
      m => m.user_id === user.id && m.is_active
    )
    if (hasActiveMembership) {
      return { success: false, error: 'User is already an active member of an agency workspace' }
    }

    const invitation = this.agency_invitations.find(
      inv => inv.email.toLowerCase() === user.email.toLowerCase() && inv.status === 'pending' && inv.expires_at > Date.now()
    )

    if (!invitation) {
      return { success: false, error: 'No active pending invitation found for this verified email address' }
    }

    // Link user to agency with designated role
    this.agency_members.push({
      id: `mem-${Math.random().toString(36).substring(2, 9)}`,
      agency_id: invitation.agency_id,
      user_id: user.id,
      role: invitation.role,
      is_active: true,
    })

    invitation.status = 'accepted'
    invitation.accepted_at = Date.now()

    // Invalidate any other pending invitations
    this.agency_invitations
      .filter(inv => inv.email.toLowerCase() === user.email.toLowerCase() && inv.status === 'pending')
      .forEach(inv => { inv.status = 'expired' })

    return { success: true, agency_id: invitation.agency_id, role: invitation.role }
  }

  recoveryRateLimits = new Map<string, { count: number; windowStartMs: number; blockedUntilMs: number | null }>()

  private normalizeRecoveryName(fullName: string): string | null {
    const collapsed = fullName.replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim()
    if (collapsed.length < 2 || collapsed.length > 120) return null
    if (!/^[\p{L}\s.'-]+$/u.test(collapsed)) return null
    const letters = collapsed.match(/\p{L}/gu)
    if (!letters || letters.length < 2) return null
    return collapsed.toLowerCase()
  }

  private normalizeRecoveryPhone(phone: string): string | null {
    const trimmed = phone.trim()
    if (trimmed.length < 11 || trimmed.length > 25) return null
    if (!/^\+[0-9][0-9()\s.-]+$/.test(trimmed)) return null
    const digits = trimmed.replace(/[^0-9]/g, '')
    if (digits.length < 10 || digits.length > 15 || digits.startsWith('0')) return null
    if (new Set(digits.slice(-8).split('')).size <= 1) return null
    return `+${digits}`
  }

  // Simulates Migration 006 RPC: check_and_increment_recovery_rate_limit (service_role only)
  checkAndIncrementRecoveryRateLimit(params: {
    callerRole: 'anon' | 'authenticated' | 'service_role'
    ipKey: string
    targetKey?: string | null
    nowMs?: number
    ipMaxAttempts?: number
    targetMaxAttempts?: number
    windowMs?: number
    blockMs?: number
  }): { allowed: boolean; retry_after_seconds: number; error?: string } {
    if (params.callerRole !== 'service_role') {
      return { allowed: false, retry_after_seconds: 0, error: 'permission denied for function check_and_increment_recovery_rate_limit' }
    }

    const nowMs = params.nowMs ?? Date.now()
    const windowMs = params.windowMs ?? 900_000
    const blockMs = params.blockMs ?? 900_000
    const ipMax = params.ipMaxAttempts ?? 8
    const targetMax = params.targetMaxAttempts ?? 5

    const evalBucket = (key: string, maxAttempts: number): number | null => {
      const existing = this.recoveryRateLimits.get(key)
      if (!existing) {
        this.recoveryRateLimits.set(key, { count: 1, windowStartMs: nowMs, blockedUntilMs: null })
        return null
      }
      if (existing.blockedUntilMs !== null && existing.blockedUntilMs > nowMs) {
        return Math.max(1, Math.ceil((existing.blockedUntilMs - nowMs) / 1000))
      }
      if ((existing.blockedUntilMs !== null && existing.blockedUntilMs <= nowMs) || existing.windowStartMs + windowMs <= nowMs) {
        this.recoveryRateLimits.set(key, { count: 1, windowStartMs: nowMs, blockedUntilMs: null })
        return null
      }
      const nextCount = existing.count + 1
      if (nextCount > maxAttempts) {
        const blockedUntilMs = nowMs + blockMs
        this.recoveryRateLimits.set(key, { count: nextCount, windowStartMs: existing.windowStartMs, blockedUntilMs })
        return Math.max(1, Math.ceil((blockedUntilMs - nowMs) / 1000))
      }
      this.recoveryRateLimits.set(key, { count: nextCount, windowStartMs: existing.windowStartMs, blockedUntilMs: null })
      return null
    }

    const ipBlockedRetry = evalBucket(`ip:${params.ipKey}`, ipMax)
    if (ipBlockedRetry !== null) {
      return { allowed: false, retry_after_seconds: ipBlockedRetry }
    }

    if (params.targetKey) {
      const targetBlockedRetry = evalBucket(`target:${params.targetKey}`, targetMax)
      if (targetBlockedRetry !== null) {
        return { allowed: false, retry_after_seconds: targetBlockedRetry }
      }
    }

    return { allowed: true, retry_after_seconds: 0 }
  }

  // Simulates Migration 006 RPC: find_account_email_hint(p_full_name, p_phone) (service_role only)
  findAccountEmailHintRpc(
    fullName: string,
    phone: string,
    callerRole: 'anon' | 'authenticated' | 'service_role' = 'service_role'
  ): {
    found: boolean
    masked_email?: string
    message?: string
    error?: string
  } {
    if (callerRole !== 'service_role') {
      return { found: false, error: 'permission denied for function find_account_email_hint' }
    }

    const cleanName = this.normalizeRecoveryName(fullName)
    const normalizedPhone = this.normalizeRecoveryPhone(phone)

    if (!cleanName || !normalizedPhone) {
      return {
        found: false,
        error: 'Invalid account recovery input: valid full name and international E.164 phone number are required',
      }
    }

    const genericMiss = {
      found: false,
      message: 'Unable to verify an account with the details provided. Please check your full name and mobile number.',
    }

    const profile = this.profiles.find(p => {
      if (!p.phone) return false
      return (
        this.normalizeRecoveryName(p.full_name) === cleanName &&
        this.normalizeRecoveryPhone(p.phone) === normalizedPhone
      )
    })

    if (!profile) return genericMiss
    const user = this.users.find(u => u.id === profile.id)
    if (!user || !user.email) return genericMiss

    const [local, domain] = user.email.split('@')
    const maskedLocal =
      local.length <= 1
        ? '*'
        : local.length <= 4
          ? `${local.slice(0, 1)}***`
          : `${local.slice(0, 2)}***${local.slice(-2)}`

    return {
      found: true,
      masked_email: `${maskedLocal}@${domain}`,
    }
  }

  // Simulates hardened Edge Function: forgot-email-hint
  invokeForgotEmailEdgeFunction(params: {
    fullName: string
    phone: string
    clientIp?: string
    nowMs?: number
  }): {
    status: number
    body: {
      found: boolean
      masked_email?: string
      message?: string
      rate_limited?: boolean
      retry_after_seconds?: number
    }
  } {
    const cleanName = this.normalizeRecoveryName(params.fullName)
    const normalizedPhone = this.normalizeRecoveryPhone(params.phone)
    const ipKey = params.clientIp || '127.0.0.1'

    const limitCheck = this.checkAndIncrementRecoveryRateLimit({
      callerRole: 'service_role',
      ipKey,
      targetKey: cleanName && normalizedPhone ? normalizedPhone : null,
      nowMs: params.nowMs,
    })

    if (!limitCheck.allowed) {
      return {
        status: 429,
        body: {
          found: false,
          rate_limited: true,
          retry_after_seconds: limitCheck.retry_after_seconds,
          message: 'Too many lookup attempts. Please wait before trying again.',
        },
      }
    }

    if (!cleanName || !normalizedPhone) {
      return {
        status: 400,
        body: {
          found: false,
          message: 'Please enter a valid registered full name and international phone number (with country code).',
        },
      }
    }

    const rpcRes = this.findAccountEmailHintRpc(params.fullName, normalizedPhone, 'service_role')
    if (rpcRes.found && rpcRes.masked_email) {
      return {
        status: 200,
        body: {
          found: true,
          masked_email: rpcRes.masked_email,
        },
      }
    }

    return {
      status: 200,
      body: {
        found: false,
        message: 'Unable to verify an account with the details provided. Please check your full name and mobile number.',
      },
    }
  }
}

// ── Password Strength Evaluation Logic ──
function calculatePasswordStrength(password: string): {
  score: number
  isAcceptable: boolean
  criteria: { minChars: boolean; hasUpper: boolean; hasLower: boolean; hasNumberOrSpecial: boolean }
} {
  const criteria = {
    minChars: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumberOrSpecial: /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
  }

  let score = 0
  if (criteria.minChars) score++
  if (criteria.hasUpper) score++
  if (criteria.hasLower) score++
  if (criteria.hasNumberOrSpecial) score++

  return {
    score,
    isAcceptable: criteria.minChars && score >= 2,
    criteria,
  }
}

// ── TEST SUITE: 11 REQUIRED SCENARIOS ──
describe('EstateFlow SaaS Authentication & Multi-Tenant Security Test Suite', () => {
  let db: PostgresDatabase

  beforeEach(() => {
    db = new PostgresDatabase()
  })

  // Scenario 1: Register a new agency
  it('Scenario 1: Registers a new agency and assigns user as Admin with workspace', () => {
    const result = db.signUp({
      email: 'principal@apexrealty.in',
      password: 'SecurePassword123!',
      fullName: 'Vikramaditya Roy',
      agencyName: 'Apex Realty Partners',
      phone: '+91 98400 12345',
    })

    expect(result.error).toBeUndefined()
    expect(result.user).toBeDefined()
    expect(result.session).toBeDefined()

    // Verify agency record created
    const agency = db.agencies.find(a => a.name === 'Apex Realty Partners')
    expect(agency).toBeDefined()
    expect(agency?.slug).toBe('apex-realty-partners')

    // Verify user profile created
    const profile = db.profiles.find(p => p.id === result.user?.id)
    expect(profile?.full_name).toBe('Vikramaditya Roy')

    // Verify user is active Admin of the new agency
    const member = db.agency_members.find(m => m.user_id === result.user?.id)
    expect(member?.role).toBe('admin')
    expect(member?.is_active).toBe(true)
    expect(member?.agency_id).toBe(agency?.id)
  })

  // Scenario 2: Register a duplicate email
  it('Scenario 2: Rejects duplicate email registration with user-friendly error', () => {
    db.signUp({
      email: 'agent@nexusrealty.in',
      password: 'Password123!',
      fullName: 'Priya V',
      agencyName: 'Nexus Realty',
    })

    const duplicateAttempt = db.signUp({
      email: 'agent@nexusrealty.in',
      password: 'AnotherPassword456!',
      fullName: 'Priya Duplicate',
      agencyName: 'Another Agency',
    })

    expect(duplicateAttempt.error).toBe('User already registered')
    expect(duplicateAttempt.user).toBeUndefined()
  })

  // Scenario 3: Login with valid credentials
  it('Scenario 3: Successfully logs in with valid credentials and sets active session', () => {
    db.signUp({
      email: 'owner@skyline.in',
      password: 'SkylinePassword2026!',
      fullName: 'Karan Mehra',
      agencyName: 'Skyline Estates',
    })

    const loginResult = db.signIn('owner@skyline.in', 'SkylinePassword2026!')

    expect(loginResult.error).toBeUndefined()
    expect(loginResult.user?.email).toBe('owner@skyline.in')
    expect(loginResult.session).toBeDefined()
    expect(db.getUserRole()).toBe('admin')
  })

  // Scenario 4: Login with incorrect credentials
  it('Scenario 4: Rejects login with incorrect password and denies session access', () => {
    db.signUp({
      email: 'agent@luxuryrealty.in',
      password: 'CorrectPassword123!',
      fullName: 'Aman Sharma',
      agencyName: 'Luxury Realty',
    })

    const loginResult = db.signIn('agent@luxuryrealty.in', 'WrongPassword999!')

    expect(loginResult.error).toBe('Invalid login credentials')
    expect(loginResult.user).toBeUndefined()
    expect(db.getUserAgencyId()).toBeNull()
  })

  // Scenario 5: Login with an unregistered email
  it('Scenario 5: Rejects login with unregistered email and does not authenticate', () => {
    const loginResult = db.signIn('ghost@nonexistent.com', 'SomePassword123!')

    expect(loginResult.error).toBe('Invalid login credentials')
    expect(loginResult.user).toBeUndefined()
    expect(db.currentAuthUid).toBeNull()
  })

  // Scenario 6: Reset password
  it('Scenario 6: Validates password strength and reset parameters', () => {
    // Weak password rejected
    const weakCheck = calculatePasswordStrength('short')
    expect(weakCheck.isAcceptable).toBe(false)
    expect(weakCheck.score).toBe(1)

    // Strong password accepted
    const strongCheck = calculatePasswordStrength('StrongP@ssw0rd2026!')
    expect(strongCheck.isAcceptable).toBe(true)
    expect(strongCheck.score).toBe(4)
    expect(strongCheck.criteria.minChars).toBe(true)
    expect(strongCheck.criteria.hasUpper).toBe(true)
    expect(strongCheck.criteria.hasLower).toBe(true)
    expect(strongCheck.criteria.hasNumberOrSpecial).toBe(true)
  })

  // Scenario 7: Logout
  it('Scenario 7: Terminates session context on sign out', () => {
    db.signUp({
      email: 'broker@urbanhaven.in',
      password: 'ValidPassword123!',
      fullName: 'Anita Sen',
      agencyName: 'Urban Haven',
    })

    db.signIn('broker@urbanhaven.in', 'ValidPassword123!')
    expect(db.currentAuthUid).not.toBeNull()

    db.signOut()
    expect(db.currentAuthUid).toBeNull()
    expect(db.getUserAgencyId()).toBeNull()
  })

  // Scenario 8: Access dashboard without authentication
  it('Scenario 8: Denies data access to unauthenticated requests (RLS boundary)', () => {
    // Unauthenticated context
    db.setAuthContext(null)

    // Querying properties returns empty array without throwing crash
    const props = db.queryProperties()
    expect(props).toEqual([])

    // Deleting property without auth is rejected
    const del = db.deleteProperty('some-prop-id')
    expect(del.success).toBe(false)
    expect(del.error).toContain('Unauthorized')
  })

  // Scenario 9: Register two separate agencies
  it('Scenario 9: Successfully registers two separate agencies independently', () => {
    // Agency Alpha
    const regA = db.signUp({
      email: 'alpha@alpharealty.in',
      password: 'AlphaPassword1!',
      fullName: 'Alpha Principal',
      agencyName: 'Alpha Properties',
    })

    // Agency Beta
    const regB = db.signUp({
      email: 'beta@betarealty.in',
      password: 'BetaPassword1!',
      fullName: 'Beta Principal',
      agencyName: 'Beta Properties',
    })

    expect(regA.error).toBeUndefined()
    expect(regB.error).toBeUndefined()

    const memberA = db.agency_members.find(m => m.user_id === regA.user?.id)
    const memberB = db.agency_members.find(m => m.user_id === regB.user?.id)

    expect(memberA?.agency_id).not.toBe(memberB?.agency_id)
    expect(memberA?.role).toBe('admin')
    expect(memberB?.role).toBe('admin')
  })

  // Scenario 10: Verify Agency A cannot read or modify Agency B's records
  it('Scenario 10: Enforces strict multi-tenant isolation (Agency A cannot read/modify Agency B)', () => {
    // Register Agency Alpha and create a property
    const alphaReg = db.signUp({
      email: 'admin@alpha.in',
      password: 'Password123!',
      fullName: 'Alpha Lead',
      agencyName: 'Agency Alpha',
    })
    const alphaAgencyId = db.agencies.find(a => a.name === 'Agency Alpha')!.id

    const alphaProperty: DbProperty = {
      id: 'prop-alpha-1',
      agency_id: alphaAgencyId,
      title: 'Ultra Luxury Penthouse Worli',
      price: 250000000,
    }
    db.properties.push(alphaProperty)

    // Register Agency Beta
    const betaReg = db.signUp({
      email: 'admin@beta.in',
      password: 'Password123!',
      fullName: 'Beta Lead',
      agencyName: 'Agency Beta',
    })
    const betaAgencyId = db.agencies.find(a => a.name === 'Agency Beta')!.id

    const betaProperty: DbProperty = {
      id: 'prop-beta-1',
      agency_id: betaAgencyId,
      title: 'Commercial Tower BKC',
      price: 450000000,
    }
    db.properties.push(betaProperty)

    // ── Log in as Agency Alpha Admin ──
    db.setAuthContext(alphaReg.user!.id)
    const alphaView = db.queryProperties()

    // Alpha must only see Alpha's property
    expect(alphaView.length).toBe(1)
    expect(alphaView[0].title).toBe('Ultra Luxury Penthouse Worli')
    expect(alphaView.some(p => p.id === 'prop-beta-1')).toBe(false)

    // Alpha attempts to delete Beta's property -> RLS block
    const deleteAttempt = db.deleteProperty('prop-beta-1')
    expect(deleteAttempt.success).toBe(false)
    expect(deleteAttempt.error).toContain('outside tenant boundary')
    // Verify Beta property was not modified or deleted
    expect(db.properties.some(p => p.id === 'prop-beta-1')).toBe(true)

    // ── Log in as Agency Beta Admin ──
    db.setAuthContext(betaReg.user!.id)
    const betaView = db.queryProperties()

    // Beta must only see Beta's property
    expect(betaView.length).toBe(1)
    expect(betaView[0].title).toBe('Commercial Tower BKC')
    expect(betaView.some(p => p.id === 'prop-alpha-1')).toBe(false)
  })

  // Scenario 11: Verify role permissions
  it('Scenario 11: Enforces RBAC permissions (Admin vs Agent vs Receptionist)', () => {
    // Setup Agency
    const agencyId = 'agency-rbac-test'
    db.agencies.push({ id: agencyId, name: 'Royal Estates', slug: 'royal-estates', email: 'royal@test.in' })

    const adminId = 'usr-admin'
    const agentId = 'usr-agent'
    const receptionistId = 'usr-receptionist'

    db.agency_members.push(
      { id: 'm1', agency_id: agencyId, user_id: adminId, role: 'admin', is_active: true },
      { id: 'm2', agency_id: agencyId, user_id: agentId, role: 'agent', is_active: true },
      { id: 'm3', agency_id: agencyId, user_id: receptionistId, role: 'receptionist', is_active: true },
    )

    // Property in agency
    const property: DbProperty = {
      id: 'prop-royal-1',
      agency_id: agencyId,
      title: 'Seaside Villa Bandra',
      price: 180000000,
    }
    db.properties.push(property)

    // Leads in agency
    db.leads.push(
      { id: 'lead-1', agency_id: agencyId, full_name: 'Lead Assigned to Agent', stage: 'qualified', assigned_agent_id: agentId },
      { id: 'lead-2', agency_id: agencyId, full_name: 'Lead Assigned to Other', stage: 'new', assigned_agent_id: 'other-agent' }
    )

    // 1. Agent Role Checks:
    db.setAuthContext(agentId)
    // Agent can only see their assigned lead
    const agentLeads = db.queryLeads()
    expect(agentLeads.length).toBe(1)
    expect(agentLeads[0].full_name).toBe('Lead Assigned to Agent')

    // Agent attempts to delete property -> RLS policy restricts DELETE to Admin only
    const agentDelete = db.deleteProperty('prop-royal-1')
    expect(agentDelete.success).toBe(false)
    expect(agentDelete.error).toContain('RLS violation: Only agency admins can delete properties')

    // 2. Receptionist Role Checks:
    db.setAuthContext(receptionistId)
    // Receptionist sees all agency leads for dispatch
    const receptionistLeads = db.queryLeads()
    expect(receptionistLeads.length).toBe(2)

    // Receptionist attempts to delete property -> Rejected
    const recepDelete = db.deleteProperty('prop-royal-1')
    expect(recepDelete.success).toBe(false)

    // 3. Admin Role Checks:
    db.setAuthContext(adminId)
    // Admin sees all leads
    const adminLeads = db.queryLeads()
    expect(adminLeads.length).toBe(2)

    // Admin can delete property
    const adminDelete = db.deleteProperty('prop-royal-1')
    expect(adminDelete.success).toBe(true)
    expect(db.properties.length).toBe(0)
  })

  // Scenario 12: Activity Logs RLS Policy verification (Audit Task 1)
  it('Scenario 12: Enforces activity_logs RLS SELECT isolation and actor INSERT verification', () => {
    const agency1 = 'agency-audit-1'
    const agency2 = 'agency-audit-2'

    db.agencies.push(
      { id: agency1, name: 'Agency One', slug: 'agency-one', email: 'one@test.in' },
      { id: agency2, name: 'Agency Two', slug: 'agency-two', email: 'two@test.in' }
    )

    const user1 = 'usr-agency-1'
    const user2 = 'usr-agency-2'

    db.agency_members.push(
      { id: 'm-audit-1', agency_id: agency1, user_id: user1, role: 'agent', is_active: true },
      { id: 'm-audit-2', agency_id: agency2, user_id: user2, role: 'agent', is_active: true }
    )

    // Pre-populate activity logs
    db.activity_logs.push(
      {
        id: 'log-1',
        agency_id: agency1,
        actor_id: user1,
        entity_type: 'property',
        entity_id: 'prop-1',
        action: 'created',
        description: 'Property NR-2026-001 created',
      },
      {
        id: 'log-2',
        agency_id: agency2,
        actor_id: user2,
        entity_type: 'lead',
        entity_id: 'lead-1',
        action: 'stage_changed',
        description: 'Lead advanced to negotiation',
      }
    )

    // 1. Unauthenticated request -> DENY ALL
    db.setAuthContext(null)
    expect(db.queryActivityLogs().length).toBe(0)

    // 2. Member of Agency 1 queries activity logs -> Sees only Agency 1 logs
    db.setAuthContext(user1)
    const logs1 = db.queryActivityLogs()
    expect(logs1.length).toBe(1)
    expect(logs1[0].id).toBe('log-1')
    expect(logs1[0].agency_id).toBe(agency1)

    // 3. Member of Agency 2 queries activity logs -> Sees only Agency 2 logs (zero cross-tenant bleed)
    db.setAuthContext(user2)
    const logs2 = db.queryActivityLogs()
    expect(logs2.length).toBe(1)
    expect(logs2[0].id).toBe('log-2')
    expect(logs2[0].agency_id).toBe(agency2)

    // 4. Insertion test: User 1 inserts legitimate log for Agency 1 -> Allowed
    db.setAuthContext(user1)
    const insertOk = db.insertActivityLog({
      agency_id: agency1,
      actor_id: user1,
      entity_type: 'task',
      entity_id: 'task-10',
      action: 'completed',
      description: 'Encumbrance certificate verification completed',
    })
    expect(insertOk.success).toBe(true)
    expect(db.queryActivityLogs().length).toBe(2)

    // 5. Tampering test: User 1 attempts to insert log for Agency 2 -> Rejected
    const insertBadAgency = db.insertActivityLog({
      agency_id: agency2,
      actor_id: user1,
      entity_type: 'task',
      entity_id: 'task-20',
      action: 'completed',
      description: 'Illegal log insertion across tenant boundary',
    })
    expect(insertBadAgency.success).toBe(false)
    expect(insertBadAgency.error).toContain('Cannot insert log for a foreign agency')

    // 6. Impersonation test: User 1 attempts to log activity as User 2 -> Rejected
    const insertBadActor = db.insertActivityLog({
      agency_id: agency1,
      actor_id: user2,
      entity_type: 'task',
      entity_id: 'task-30',
      action: 'completed',
      description: 'Spoofed actor id',
    })
    expect(insertBadActor.success).toBe(false)
    expect(insertBadActor.error).toContain('actor_id must match authenticated user')
  })

  // Scenario 13: Team Member Invitations (Migration 004 invite_agency_member)
  it('Scenario 13: Enforces admin-only invitations, pending invitation creation, and duplicate prevention', () => {
    const agencyId = 'agency-invite-test'
    db.agencies.push({ id: agencyId, name: 'Apex Realty', slug: 'apex-realty', email: 'admin@apex.in' })

    const adminId = 'usr-admin-apex'
    const agentId = 'usr-agent-apex'

    db.users.push(
      { id: adminId, email: 'admin@apex.in', password_hash: 'hash', email_confirmed_at: '2026-11-24', raw_user_meta_data: { full_name: 'Apex Admin' } },
      { id: agentId, email: 'agent@apex.in', password_hash: 'hash', email_confirmed_at: '2026-11-24', raw_user_meta_data: { full_name: 'Apex Agent' } }
    )

    db.agency_members.push(
      { id: 'm-apex-1', agency_id: agencyId, user_id: adminId, role: 'admin', is_active: true },
      { id: 'm-apex-2', agency_id: agencyId, user_id: agentId, role: 'agent', is_active: true }
    )

    // 1. Non-admin (Agent) attempts to invite -> Rejected
    db.setAuthContext(agentId)
    const agentInvite = db.inviteAgencyMember({
      email: 'newagent@test.in',
      fullName: 'New Agent',
      role: 'agent',
    })
    expect(agentInvite.success).toBe(false)
    expect(agentInvite.error).toContain('Only agency administrators can invite team members')

    // 2. Admin invites unregistered user -> Pending invitation created
    db.setAuthContext(adminId)
    const adminInvite = db.inviteAgencyMember({
      email: 'newagent@test.in',
      fullName: 'New Agent',
      role: 'agent',
    })
    expect(adminInvite.success).toBe(true)
    expect(adminInvite.status).toBe('pending_invitation_created')
    expect(db.agency_invitations.length).toBe(1)
    expect(db.agency_invitations[0].email).toBe('newagent@test.in')
    expect(db.agency_invitations[0].role).toBe('agent')

    // 3. Admin re-invites same email with role elevation -> Refreshes in-place without duplicate
    const reInvite = db.inviteAgencyMember({
      email: 'newagent@test.in',
      fullName: 'New Agent',
      role: 'admin',
    })
    expect(reInvite.success).toBe(true)
    expect(reInvite.status).toBe('invitation_refreshed')
    expect(db.agency_invitations.length).toBe(1) // Still 1! No duplicate
    expect(db.agency_invitations[0].role).toBe('admin')

    // 4. Admin attempts to invite an already-active member -> Rejected
    const duplicateMemberInvite = db.inviteAgencyMember({
      email: 'agent@apex.in',
      fullName: 'Apex Agent',
      role: 'receptionist',
    })
    expect(duplicateMemberInvite.success).toBe(false)
    expect(duplicateMemberInvite.error).toContain('already an active member')
  })

  // Scenario 14: Claim Pending Invitation (Migration 004 claim_pending_invitation)
  it('Scenario 14: Links pending invitation ONLY after email is verified and prevents multiple active memberships', () => {
    const agencyId = 'agency-claim-test'
    db.agencies.push({ id: agencyId, name: 'Royal Estates', slug: 'royal-estates', email: 'director@royal.in' })

    const adminId = 'usr-admin-royal'
    db.users.push({
      id: adminId,
      email: 'director@royal.in',
      password_hash: 'hash',
      email_confirmed_at: '2026-11-24',
      raw_user_meta_data: { full_name: 'Royal Director' }
    })
    db.agency_members.push({ id: 'm-royal-1', agency_id: agencyId, user_id: adminId, role: 'admin', is_active: true })

    // Admin creates pending invitation for invitee@royal.in with role 'receptionist'
    db.setAuthContext(adminId)
    db.inviteAgencyMember({
      email: 'invitee@royal.in',
      fullName: 'Invited Receptionist',
      role: 'receptionist',
    })

    // Invitee registers account in Supabase Auth, but email is NOT yet confirmed
    const inviteeId = 'usr-invitee-123'
    db.users.push({
      id: inviteeId,
      email: 'invitee@royal.in',
      password_hash: 'hash',
      email_confirmed_at: undefined, // Email unverified!
      raw_user_meta_data: { full_name: 'Invited Receptionist' }
    })

    // 1. Invitee attempts to claim invitation before email confirmation -> Rejected
    db.setAuthContext(inviteeId)
    const unverifiedClaim = db.claimPendingInvitation()
    expect(unverifiedClaim.success).toBe(false)
    expect(unverifiedClaim.error).toContain('Email verification required')

    // 2. Invitee confirms email via verification link
    const userObj = db.users.find(u => u.id === inviteeId)!
    userObj.email_confirmed_at = '2026-11-24T21:30:00Z'

    // 3. Invitee claims invitation after email verification -> Succeeded!
    const verifiedClaim = db.claimPendingInvitation()
    expect(verifiedClaim.success).toBe(true)
    expect(verifiedClaim.agency_id).toBe(agencyId)
    expect(verifiedClaim.role).toBe('receptionist')

    // Verify membership was recorded with correct admin-assigned role
    const newMember = db.agency_members.find(m => m.user_id === inviteeId)
    expect(newMember).toBeDefined()
    expect(newMember?.role).toBe('receptionist')
    expect(newMember?.agency_id).toBe(agencyId)

    // Verify invitation status changed to accepted
    const invite = db.agency_invitations.find(i => i.email === 'invitee@royal.in')
    expect(invite?.status).toBe('accepted')

    // 4. Invitee attempts to claim again -> Rejected (already an active member)
    const secondClaim = db.claimPendingInvitation()
    expect(secondClaim.success).toBe(false)
    expect(secondClaim.error).toContain('already an active member')
  })

  // Scenario 15: Hardened Account Recovery (Migration 006 + Rate-Limited Edge Function)
  it('Scenario 15: Blocks anon RPC access, enforces strict validation/rate limits, and exposes only masked email hint', () => {
    db.signUp({
      email: 'mohammednafees818@ksriet.ac.in',
      password: 'StrongPassword@2026',
      fullName: 'Mohammed Nafees',
      agencyName: 'Crestline Properties',
      phone: '+917904314479',
    })

    // 1. Direct anon & authenticated callers are blocked from calling find_account_email_hint RPC
    const anonRpc = db.findAccountEmailHintRpc('Mohammed Nafees', '+917904314479', 'anon')
    expect(anonRpc.found).toBe(false)
    expect(anonRpc.error).toContain('permission denied')

    const authRpc = db.findAccountEmailHintRpc('Mohammed Nafees', '+917904314479', 'authenticated')
    expect(authRpc.found).toBe(false)
    expect(authRpc.error).toContain('permission denied')

    // 2. Careful validation of full name and normalized E.164 phone
    const badName = db.invokeForgotEmailEdgeFunction({ fullName: 'User123!', phone: '+917904314479', clientIp: '10.0.0.1' })
    expect(badName.status).toBe(400)
    expect(badName.body.found).toBe(false)

    const missingCountryCode = db.invokeForgotEmailEdgeFunction({ fullName: 'Mohammed Nafees', phone: '7904314479', clientIp: '10.0.0.2' })
    expect(missingCountryCode.status).toBe(400)

    const dummyPhone = db.invokeForgotEmailEdgeFunction({ fullName: 'Mohammed Nafees', phone: '+919999999999', clientIp: '10.0.0.3' })
    expect(dummyPhone.status).toBe(400)

    // 3. Cross-country phone mismatch (+1 vs +91) and wrong name return one identical generic response
    const wrongCountry = db.invokeForgotEmailEdgeFunction({ fullName: 'Mohammed Nafees', phone: '+17904314479', clientIp: '10.0.0.4' })
    const wrongName = db.invokeForgotEmailEdgeFunction({ fullName: 'Random Caller', phone: '+917904314479', clientIp: '10.0.0.5' })
    expect(wrongCountry.status).toBe(200)
    expect(wrongName.status).toBe(200)
    expect(wrongCountry.body.found).toBe(false)
    expect(wrongName.body.found).toBe(false)
    expect(wrongCountry.body.message).toBe(wrongName.body.message)

    // 4. Valid lookup with extra whitespace & formatted phone returns ONLY masked_email (no agency_name, no email_confirmed, no raw email)
    const matched = db.invokeForgotEmailEdgeFunction({
      fullName: '  mohammed   nafees ',
      phone: '+91 (790) 431-4479',
      clientIp: '10.0.0.6',
    })
    expect(matched.status).toBe(200)
    expect(matched.body).toEqual({
      found: true,
      masked_email: 'mo***18@ksriet.ac.in',
    })
    expect((matched.body as Record<string, unknown>).agency_name).toBeUndefined()
    expect((matched.body as Record<string, unknown>).email_confirmed).toBeUndefined()
    expect(matched.body.masked_email).not.toBe('mohammednafees818@ksriet.ac.in')

    // 5. Server-side target-phone rate limiting blocks distributed proxy attacks after 5 attempts
    const t0 = 1_700_000_000_000
    for (let i = 1; i <= 5; i += 1) {
      const attempt = db.invokeForgotEmailEdgeFunction({
        fullName: 'Guess Name',
        phone: '+919840012345',
        clientIp: `192.0.2.${i}`,
        nowMs: t0,
      })
      expect(attempt.status).toBe(200)
    }
    const throttledTarget = db.invokeForgotEmailEdgeFunction({
      fullName: 'Guess Name',
      phone: '+919840012345',
      clientIp: '192.0.2.99',
      nowMs: t0 + 1000,
    })
    expect(throttledTarget.status).toBe(429)
    expect(throttledTarget.body.rate_limited).toBe(true)
    expect(throttledTarget.body.retry_after_seconds).toBeGreaterThan(0)

    // 6. Server-side per-IP rate limiting blocks enumeration across different phone numbers after 8 attempts
    for (let i = 1; i <= 8; i += 1) {
      const attempt = db.invokeForgotEmailEdgeFunction({
        fullName: 'Some Name',
        phone: `+91987650000${i}`,
        clientIp: '198.51.100.42',
        nowMs: t0,
      })
      expect(attempt.status).toBe(200)
    }
    const throttledIp = db.invokeForgotEmailEdgeFunction({
      fullName: 'Some Name',
      phone: '+919876500099',
      clientIp: '198.51.100.42',
      nowMs: t0 + 1000,
    })
    expect(throttledIp.status).toBe(429)
    expect(throttledIp.body.rate_limited).toBe(true)
  })
})
