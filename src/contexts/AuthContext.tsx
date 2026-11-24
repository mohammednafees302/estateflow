import React, { createContext, useContext, useEffect, useState } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { DEMO_USER } from '@/lib/demo/data'
import type { Agency, AgencyMember, Profile, UserRole } from '@/types/database.types'

interface AuthUser {
  id: string
  email: string
  role: UserRole
  profile: Profile
  agency: Agency
  member: AgencyMember
}

interface AuthContextValue {
  user: AuthUser | null
  session: Session | null
  isLoading: boolean
  isDemo: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const isDemo = !isSupabaseConfigured

  useEffect(() => {
    if (isDemo) {
      // In demo mode, default to active demo session unless user explicitly logged out
      const stored = localStorage.getItem('estateflow_demo_session')
      if (stored !== 'logged_out') {
        setUser(DEMO_USER as AuthUser)
      }
      setIsLoading(false)
      return
    }

    // Real Supabase auth
    supabase!.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        await loadUserProfile(session.user)
      }
      setIsLoading(false)
    })

    const { data: { subscription } } = supabase!.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      if (session?.user) {
        await loadUserProfile(session.user)
      } else {
        setUser(null)
      }
      setIsLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [isDemo])

  async function loadUserProfile(supabaseUser: User) {
    try {
      const { data: member } = await supabase!
        .from('agency_members')
        .select('*, profile:profiles(*), agency:agencies(*)')
        .eq('user_id', supabaseUser.id)
        .eq('is_active', true)
        .single()

      if (member) {
        setUser({
          id: supabaseUser.id,
          email: supabaseUser.email ?? '',
          role: member.role as UserRole,
          profile: member.profile as Profile,
          agency: member.agency as Agency,
          member: member as AgencyMember,
        })
      }
    } catch {
      console.error('Failed to load user profile')
    }
  }

  async function signIn(email: string, password: string): Promise<{ error: string | null }> {
    if (isDemo) {
      // Demo mode: accept any credentials
      if (email && password) {
        localStorage.setItem('estateflow_demo_session', 'active')
        setUser(DEMO_USER as AuthUser)
        return { error: null }
      }
      return { error: 'Please enter email and password' }
    }

    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }

  async function signUp(email: string, password: string, fullName: string): Promise<{ error: string | null }> {
    if (isDemo) {
      return { error: 'Sign up is disabled in demo mode. Use admin@nexusrealty.in with any password.' }
    }

    const { error } = await supabase!.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    return { error: error?.message ?? null }
  }

  async function signOut() {
    if (isDemo) {
      localStorage.setItem('estateflow_demo_session', 'logged_out')
      setUser(null)
      return
    }
    await supabase!.auth.signOut()
    setUser(null)
    setSession(null)
  }

  async function resetPassword(email: string): Promise<{ error: string | null }> {
    if (isDemo) {
      return { error: null } // simulate success
    }

    const { error } = await supabase!.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error?.message ?? null }
  }

  return (
    <AuthContext.Provider value={{
      user,
      session,
      isLoading,
      isDemo,
      signIn,
      signUp,
      signOut,
      resetPassword,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
