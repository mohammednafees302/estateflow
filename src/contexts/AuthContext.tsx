import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import {
  FunctionsHttpError,
  FunctionsRelayError,
  FunctionsFetchError,
  type User,
  type Session,
} from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { DEMO_MEMBERS, DEMO_PROFILES, DEMO_AGENCY } from '@/lib/demo/data'
import type { Agency, AgencyMember, Profile, UserRole } from '@/types/database.types'

export interface AuthUser {
  id: string
  email: string
  role: UserRole
  profile: Profile
  agency: Agency
  member: AgencyMember
}

export interface SignUpParams {
  email: string
  password: string
  fullName: string
  agencyName?: string
  phone?: string
  acceptTerms?: boolean
}

export interface AccountHintResult {
  found: boolean
  maskedEmail?: string
  message?: string
  rateLimited?: boolean
  retryAfterSeconds?: number
  error?: string
}

interface AuthContextValue {
  user: AuthUser | null
  session: Session | null
  isLoading: boolean
  isConfigured: boolean
  isDemoSandbox: boolean
  configMessage: string | null
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signInWithOAuth: (provider: 'google') => Promise<{ error: string | null }>
  signUp: (params: SignUpParams) => Promise<{ error: string | null; needsEmailVerification?: boolean }>
  signOut: () => Promise<void>
  refreshUser: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  sendOtpSignIn: (email: string) => Promise<{ error: string | null }>
  verifyEmailOtp: (email: string, token: string, type: 'recovery' | 'email' | 'signup') => Promise<{ error: string | null }>
  resendVerificationEmail: (email: string) => Promise<{ error: string | null }>
  findAccountEmailHint: (fullName: string, phone: string) => Promise<AccountHintResult>
  updatePassword: (password: string) => Promise<{ error: string | null }>
  enterDemoSandbox: (role?: UserRole) => void
  exitDemoSandbox: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDemoSandbox, setIsDemoSandbox] = useState<boolean>(() => {
    return localStorage.getItem('estateflow_demo_sandbox') === 'true'
  })

  const isConfigured = isSupabaseConfigured
  const configMessage = !isConfigured
    ? 'Supabase backend not connected. VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing in .env.'
    : null

  // Securely query agency membership and role from the database (never client-trusted)
  const loadUserProfile = useCallback(async (supabaseUser: User) => {
    if (!supabase) return

    try {
      const { data: member, error } = await supabase
        .from('agency_members')
        .select(`
          id,
          agency_id,
          user_id,
          role,
          is_active,
          joined_at,
          profile:profiles(*),
          agency:agencies(*)
        `)
        .eq('user_id', supabaseUser.id)
        .eq('is_active', true)
        .single()

      if (error || !member) {
        // If user just verified email and logged in for first time, check if onboarding was queued in user metadata
        const metaAgencyName = supabaseUser.user_metadata?.agency_name
        const metaFullName = supabaseUser.user_metadata?.full_name || supabaseUser.email?.split('@')[0]
        const metaPhone = supabaseUser.user_metadata?.phone

        if (metaAgencyName) {
          const cleanSlug = metaAgencyName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '')

          // Try onboarding RPC
          const { error: rpcError } = await supabase.rpc('create_agency_with_admin', {
            p_agency_name: metaAgencyName,
            p_agency_slug: cleanSlug,
            p_full_name: metaFullName,
            p_phone: metaPhone || null,
          })

          if (!rpcError) {
            // Re-query newly created membership
            const { data: newMember } = await supabase
              .from('agency_members')
              .select(`
                id,
                agency_id,
                user_id,
                role,
                is_active,
                joined_at,
                profile:profiles(*),
                agency:agencies(*)
              `)
              .eq('user_id', supabaseUser.id)
              .eq('is_active', true)
              .single()

            if (newMember) {
              setUser({
                id: supabaseUser.id,
                email: supabaseUser.email ?? '',
                role: newMember.role as UserRole,
                profile: newMember.profile as unknown as Profile,
                agency: newMember.agency as unknown as Agency,
                member: newMember as unknown as AgencyMember,
              })
              return
            }
          }
        }

        // Check if there is an active pending invitation to claim for this verified user
        const { data: claimData, error: claimError } = await supabase.rpc('claim_pending_invitation')
        if (!claimError && claimData && (claimData as { success?: boolean }).success) {
          const { data: claimedMember } = await supabase
            .from('agency_members')
            .select(`
              id,
              agency_id,
              user_id,
              role,
              is_active,
              joined_at,
              profile:profiles(*),
              agency:agencies(*)
            `)
            .eq('user_id', supabaseUser.id)
            .eq('is_active', true)
            .single()

          if (claimedMember) {
            setUser({
              id: supabaseUser.id,
              email: supabaseUser.email ?? '',
              role: claimedMember.role as UserRole,
              profile: claimedMember.profile as unknown as Profile,
              agency: claimedMember.agency as unknown as Agency,
              member: claimedMember as unknown as AgencyMember,
            })
            return
          }
        }

        // If profile exists without agency, set minimal info
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', supabaseUser.id)
          .single()

        if (profile) {
          setUser({
            id: supabaseUser.id,
            email: supabaseUser.email ?? '',
            role: 'agent',
            profile,
            agency: { id: '', name: 'Pending Agency Assignment', slug: 'pending', created_at: '', updated_at: '' },
            member: { id: '', agency_id: '', user_id: supabaseUser.id, role: 'agent', is_active: false, joined_at: '', profile },
          })
        }
        return
      }

      setUser({
        id: supabaseUser.id,
        email: supabaseUser.email ?? '',
        role: member.role as UserRole,
        profile: member.profile as unknown as Profile,
        agency: member.agency as unknown as Agency,
        member: member as unknown as AgencyMember,
      })
    } catch (err) {
      console.error('Failed to load verified agency profile:', err)
      setUser(null)
    }
  }, [])

  // Initialize Auth state
  useEffect(() => {
    // 1. If explicit Demo Sandbox was launched
    if (isDemoSandbox) {
      const storedRole = (localStorage.getItem('estateflow_demo_persona') as UserRole) || 'admin'
      const member = DEMO_MEMBERS.find(m => m.role === storedRole) || DEMO_MEMBERS[0]
      setUser({
        id: member.user_id,
        email: `${member.role}@nexusrealty.in`,
        role: member.role,
        profile: member.profile || DEMO_PROFILES[0],
        agency: DEMO_AGENCY,
        member,
      })
      setIsLoading(false)
      return
    }

    // 2. Production mode without Supabase configuration
    if (!isConfigured || !supabase) {
      setUser(null)
      setSession(null)
      setIsLoading(false)
      return
    }

    // 3. Genuine Supabase Auth session initialization
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        await loadUserProfile(session.user)
      } else {
        setUser(null)
      }
      setIsLoading(false)
    }).catch(err => {
      console.error('Error fetching Supabase session:', err)
      setUser(null)
      setIsLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      if (session?.user) {
        await loadUserProfile(session.user)
      } else {
        setUser(null)
      }
      setIsLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [isConfigured, isDemoSandbox, loadUserProfile])

  // Genuine Production Login — NEVER accepts arbitrary emails/passwords
  async function signIn(email: string, password: string): Promise<{ error: string | null }> {
    if (isDemoSandbox) {
      return { error: 'Currently in Demo Sandbox. Use Exit Demo Sandbox to return to production login.' }
    }

    if (!isConfigured || !supabase) {
      return {
        error: 'Authentication service is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env, or explore the isolated Demo Sandbox via the link below.'
      }
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      return { error: 'Please enter both email and password.' }
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })

      if (error) {
        // Map common Supabase Auth errors to user-friendly messages
        if (error.message.includes('Invalid login credentials')) {
          return { error: 'Invalid email address or password. Please verify your credentials.' }
        }
        if (error.message.includes('Email not confirmed')) {
          return { error: 'Your email has not been verified yet. Please check your inbox for the confirmation link.' }
        }
        return { error: error.message }
      }

      if (data.user) {
        await loadUserProfile(data.user)
      }

      return { error: null }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred during sign in.'
      return { error: message }
    }
  }

  // Google OAuth Authentication
  async function signInWithOAuth(provider: 'google'): Promise<{ error: string | null }> {
    if (!isConfigured || !supabase) {
      return { error: 'OAuth is unavailable: Supabase credentials are missing.' }
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      })
      if (error) return { error: error.message }
      return { error: null }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to initiate OAuth sign-in.'
      return { error: message }
    }
  }

  // Genuine SaaS Registration with Multi-Tenant Agency Provisioning
  async function signUp({
    email,
    password,
    fullName,
    agencyName,
    phone,
    acceptTerms = true,
  }: SignUpParams): Promise<{ error: string | null; needsEmailVerification?: boolean }> {
    if (!acceptTerms) {
      return { error: 'You must accept the Terms and Conditions to create an agency workspace.' }
    }

    if (!isConfigured || !supabase) {
      return {
        error: 'Agency registration requires an active Supabase backend. Please configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.'
      }
    }

    const trimmedEmail = email.trim()
    const trimmedName = fullName.trim()
    const trimmedAgency = agencyName?.trim() || ''
    const trimmedPhone = phone?.trim()

    try {
      const metadata: Record<string, string | null> = {
        full_name: trimmedName,
        phone: trimmedPhone || null,
      }
      // Only attach agency_name when initializing a brand-new Admin workspace.
      // Invited members omit agency_name so claim_pending_invitation() links them as Agent/Receptionist.
      if (trimmedAgency) {
        metadata.agency_name = trimmedAgency
      }

      // 1. Create account on Supabase Auth with metadata for the PostgreSQL trigger
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: metadata,
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      })

      if (authError) {
        // Specific duplicate email handling
        if (
          authError.message.toLowerCase().includes('already registered') ||
          authError.message.toLowerCase().includes('user already exists')
        ) {
          return { error: 'An account with this email address already exists. Please sign in instead.' }
        }
        return { error: authError.message }
      }

      if (!authData.user) {
        return { error: 'Failed to create user account. Please check your details and retry.' }
      }

      // Check if email confirmation is required (session is null when email confirm is enabled)
      const needsEmailVerification = !authData.session

      // 2. If session is immediately available (email confirmation off in Supabase), provision agency or claim invite
      if (authData.session) {
        if (trimmedAgency) {
          const slug = trimmedAgency
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '')

          const { error: rpcError } = await supabase.rpc('create_agency_with_admin', {
            p_agency_name: trimmedAgency,
            p_agency_slug: slug,
            p_full_name: trimmedName,
            p_phone: trimmedPhone || null,
          })

          if (rpcError) {
            console.warn('RPC create_agency_with_admin fallback notice:', rpcError)
          }
        }

        await loadUserProfile(authData.user)
      }

      return { error: null, needsEmailVerification }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred during agency registration.'
      return { error: message }
    }
  }

  // Refresh current live user profile & agency details from Supabase
  const refreshUser = useCallback(async () => {
    if (isDemoSandbox || !supabase) return
    const { data: { user: supaUser } } = await supabase.auth.getUser()
    if (supaUser) {
      await loadUserProfile(supaUser)
    }
  }, [isDemoSandbox, loadUserProfile])

  // Sign out of production session
  async function signOut() {
    if (isDemoSandbox) {
      exitDemoSandbox()
      return
    }

    if (supabase) {
      await supabase.auth.signOut()
    }
    setUser(null)
    setSession(null)
  }

  // Forgot Password / Password Reset Link Request
  async function resetPassword(email: string): Promise<{ error: string | null }> {
    if (!isConfigured || !supabase) {
      return { error: 'Password reset requires a connected Supabase backend.' }
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) return { error: error.message }
      return { error: null }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send password reset email.'
      return { error: message }
    }
  }

  // Update Password (when arriving from reset email link or recovery OTP)
  async function updatePassword(password: string): Promise<{ error: string | null }> {
    if (!isConfigured || !supabase) {
      return { error: 'Password update requires a connected Supabase backend.' }
    }

    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) return { error: error.message }
      return { error: null }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update password.'
      return { error: message }
    }
  }

  // Amazon-style Passwordless OTP Sign-In
  async function sendOtpSignIn(email: string): Promise<{ error: string | null }> {
    if (!isConfigured || !supabase) {
      return { error: 'OTP sign-in requires a connected Supabase backend.' }
    }

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      })
      if (error) return { error: error.message }
      return { error: null }
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Failed to send one-time verification code.' }
    }
  }

  // Verify 6-digit Email OTP (for password recovery, OTP login, or signup confirmation)
  async function verifyEmailOtp(
    email: string,
    token: string,
    type: 'recovery' | 'email' | 'signup'
  ): Promise<{ error: string | null }> {
    if (!isConfigured || !supabase) {
      return { error: 'Verification requires a connected Supabase backend.' }
    }

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type,
      })
      if (error) return { error: error.message }
      if (data.user && type !== 'recovery') {
        await loadUserProfile(data.user)
      }
      return { error: null }
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Invalid or expired verification code.' }
    }
  }

  // Resend Account Confirmation Email
  async function resendVerificationEmail(email: string): Promise<{ error: string | null }> {
    if (!isConfigured || !supabase) {
      return { error: 'Email verification requires a connected Supabase backend.' }
    }

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      })
      if (error) return { error: error.message }
      return { error: null }
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Failed to resend verification email.' }
    }
  }

  // Real-time Privacy-Preserving Email Hint Lookup via Rate-Limited Edge Function
  async function findAccountEmailHint(fullName: string, phone: string): Promise<AccountHintResult> {
    if (!isConfigured || !supabase) {
      return { found: false, error: 'Account lookup requires a connected Supabase backend.' }
    }

    const collapsedName = fullName.replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim()
    if (collapsedName.length < 2 || collapsedName.length > 120 || !/^[\p{L}\s.'-]+$/u.test(collapsedName)) {
      return { found: false, error: 'Please enter a valid registered full name (letters only).' }
    }
    const nameLetters = collapsedName.match(/\p{L}/gu)
    if (!nameLetters || nameLetters.length < 2) {
      return { found: false, error: 'Please enter a valid registered full name (at least 2 letters).' }
    }

    const trimmedPhone = phone.trim()
    const phoneDigits = trimmedPhone.replace(/[^0-9]/g, '')
    if (
      !trimmedPhone.startsWith('+') ||
      !/^\+[0-9][0-9()\s.-]+$/.test(trimmedPhone) ||
      phoneDigits.length < 10 ||
      phoneDigits.length > 15 ||
      phoneDigits.startsWith('0') ||
      new Set(phoneDigits.slice(-8).split('')).size <= 1
    ) {
      return {
        found: false,
        error: 'Please enter a valid registered phone number with country code (e.g. +91 9840012345).',
      }
    }

    try {
      const { data, error } = await supabase.functions.invoke('forgot-email-hint', {
        body: {
          fullName: collapsedName,
          phone: `+${phoneDigits}`,
        },
      })

      if (error) {
        if (error instanceof FunctionsHttpError) {
          const response = error.context as Response
          const status = response?.status
          const retryHeader = Number(response?.headers?.get('Retry-After') || '0')
          let payload: {
            message?: string
            rate_limited?: boolean
            retry_after_seconds?: number
          } | null = null

          try {
            payload = await response.json()
          } catch {
            payload = null
          }

          if (status === 429 || payload?.rate_limited) {
            const retryAfter = Math.max(
              1,
              Number(payload?.retry_after_seconds) || retryHeader || 60
            )
            return {
              found: false,
              rateLimited: true,
              retryAfterSeconds: retryAfter,
              error:
                payload?.message ||
                'Too many account lookup attempts. Please wait before trying again.',
            }
          }

          return {
            found: false,
            error:
              payload?.message ||
              'Unable to complete account lookup. Please verify your details and try again.',
          }
        }

        if (error instanceof FunctionsRelayError || error instanceof FunctionsFetchError) {
          return {
            found: false,
            error:
              'Account recovery service is unavailable. Ensure Edge Function "forgot-email-hint" is deployed in Supabase.',
          }
        }

        return { found: false, error: 'Unable to complete account lookup right now.' }
      }

      const row = data as {
        found?: boolean
        masked_email?: string
        message?: string
      } | null

      if (row?.found === true && typeof row.masked_email === 'string' && row.masked_email.includes('@')) {
        return {
          found: true,
          maskedEmail: row.masked_email,
        }
      }

      return {
        found: false,
        message:
          row?.message ||
          'Unable to verify an account with the details provided. Please check your full name and mobile number.',
      }
    } catch {
      return {
        found: false,
        error: 'Unable to complete account lookup right now. Please try again later.',
      }
    }
  }

  // Isolated Demo Sandbox controls
  function enterDemoSandbox(role: UserRole = 'admin') {
    localStorage.setItem('estateflow_demo_sandbox', 'true')
    localStorage.setItem('estateflow_demo_persona', role)
    setIsDemoSandbox(true)

    const member = DEMO_MEMBERS.find(m => m.role === role) || DEMO_MEMBERS[0]
    setUser({
      id: member.user_id,
      email: `${role}@nexusrealty.in`,
      role,
      profile: member.profile || DEMO_PROFILES[0],
      agency: DEMO_AGENCY,
      member,
    })
  }

  function exitDemoSandbox() {
    localStorage.removeItem('estateflow_demo_sandbox')
    localStorage.removeItem('estateflow_demo_persona')
    setIsDemoSandbox(false)
    setUser(null)
    setSession(null)
  }

  return (
    <AuthContext.Provider value={{
      user,
      session,
      isLoading,
      isConfigured,
      isDemoSandbox,
      configMessage,
      signIn,
      signInWithOAuth,
      signUp,
      signOut,
      refreshUser,
      resetPassword,
      sendOtpSignIn,
      verifyEmailOtp,
      resendVerificationEmail,
      findAccountEmailHint,
      updatePassword,
      enterDemoSandbox,
      exitDemoSandbox,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
