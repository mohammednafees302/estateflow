import React, { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase/client'
import { Eye, EyeOff, Loader2, ArrowRight, CheckCircle2, Check, X, AlertCircle } from 'lucide-react'

export function ResetPasswordPage() {
  const { updatePassword, isConfigured } = useAuth()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [hasRecoverySession, setHasRecoverySession] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setCheckingSession(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active) {
        setHasRecoverySession(Boolean(session))
        setCheckingSession(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || Boolean(session))) {
        setHasRecoverySession(Boolean(session))
        setCheckingSession(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const criteria = useMemo(() => ({
    minChars: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumberOrSpecial: /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
  }), [password])

  const strengthScore = useMemo(() => {
    if (!password) return 0
    let score = 0
    if (criteria.minChars) score += 1
    if (criteria.hasUpper) score += 1
    if (criteria.hasLower) score += 1
    if (criteria.hasNumberOrSpecial) score += 1
    return score
  }, [password, criteria])

  const strengthLabel = useMemo(() => {
    if (!password) return { label: 'Enter password', color: 'var(--color-ink-muted)', width: '0%' }
    if (strengthScore <= 1) return { label: 'Weak', color: '#EF4444', width: '25%' }
    if (strengthScore === 2) return { label: 'Fair', color: '#F59E0B', width: '50%' }
    if (strengthScore === 3) return { label: 'Good', color: 'var(--color-champagne)', width: '75%' }
    return { label: 'Strong', color: '#10B981', width: '100%' }
  }, [password, strengthScore])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!isConfigured) {
      setError('Password update requires a connected Supabase backend.')
      return
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsLoading(true)
    const { error: updateError } = await updatePassword(password)
    setIsLoading(false)

    if (updateError) {
      setError(updateError)
    } else {
      setIsSuccess(true)
      setTimeout(() => {
        navigate('/dashboard')
      }, 1500)
    }
  }

  if (checkingSession) {
    return (
      <div className="py-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        <Loader2 size={16} className="animate-spin text-emerald-500" /> Validating recovery link…
      </div>
    )
  }

  if (!hasRecoverySession && !isSuccess) {
    return (
      <div className="fade-in text-center space-y-4">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center mx-auto border"
          style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: 'rgba(245, 158, 11, 0.35)', color: '#F59E0B' }}
        >
          <AlertCircle size={24} />
        </div>
        <h3 className="text-lg font-bold" style={{ color: 'var(--color-ink)' }}>
          Recovery Link Expired or Missing
        </h3>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          Please request a fresh verification link or one-time code to reset your EstateFlow password.
        </p>
        <Link to="/forgot-password" className="btn-primary w-full py-2.5 text-xs font-semibold">
          Go to Account Assistance
        </Link>
      </div>
    )
  }

  if (isSuccess) {
    return (
      <div className="fade-in text-center p-4 space-y-4">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto border"
          style={{ backgroundColor: 'rgba(22, 133, 104, 0.2)', borderColor: '#168568', color: '#168568' }}
        >
          <CheckCircle2 size={28} />
        </div>
        <h3 className="text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
          Password Successfully Reset
        </h3>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          Your new credentials have been updated securely in Supabase. Entering your workspace…
        </p>
        <Link to="/dashboard" className="btn-primary w-full py-2.5 text-sm font-semibold">
          Open Workspace
        </Link>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-ink)' }}>
          Set new password
        </h2>
        <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          Enter a strong new password for your EstateFlow agency account.
        </p>
      </div>

      {error && (
        <div
          className="mb-5 p-3.5 rounded-xl border text-sm flex items-start gap-2.5"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            borderColor: 'rgba(239, 68, 68, 0.3)',
            color: '#F87171',
          }}
        >
          <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-2 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            New Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="luxury-input"
              style={{ paddingRight: '2.5rem' }}
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword(s => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            Confirm New Password
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="luxury-input"
              style={{ paddingRight: '2.5rem' }}
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(s => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
            >
              {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {password && (
          <div className="p-3 rounded-xl border text-xs" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--color-ink-secondary)' }}>
                Password Security:
              </span>
              <span className="text-[11px] font-bold" style={{ color: strengthLabel.color }}>
                {strengthLabel.label}
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-black/20 overflow-hidden mb-2.5">
              <div
                className="h-full transition-all duration-300"
                style={{ width: strengthLabel.width, backgroundColor: strengthLabel.color }}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="flex items-center gap-1.5" style={{ color: criteria.minChars ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.minChars ? <Check size={12} /> : <X size={12} />} At least 8 characters
              </div>
              <div className="flex items-center gap-1.5" style={{ color: criteria.hasUpper ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.hasUpper ? <Check size={12} /> : <X size={12} />} Uppercase letter
              </div>
              <div className="flex items-center gap-1.5" style={{ color: criteria.hasLower ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.hasLower ? <Check size={12} /> : <X size={12} />} Lowercase letter
              </div>
              <div className="flex items-center gap-1.5" style={{ color: criteria.hasNumberOrSpecial ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.hasNumberOrSpecial ? <Check size={12} /> : <X size={12} />} Number or symbol
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full py-3 mt-2 text-sm font-semibold shadow-lg transition-all"
          style={{ opacity: isLoading ? 0.7 : 1 }}
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Updating Password…
            </>
          ) : (
            <>
              Update Credentials <ArrowRight size={15} />
            </>
          )}
        </button>
      </form>
    </div>
  )
}
