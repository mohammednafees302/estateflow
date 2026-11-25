import React, { useState, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Eye, EyeOff, Loader2, ArrowRight, Building, CheckCircle2, Shield, Check, X, AlertCircle, UserCheck } from 'lucide-react'

interface PasswordCriteria {
  minChars: boolean
  hasUpper: boolean
  hasLower: boolean
  hasNumberOrSpecial: boolean
}

export function SignupPage() {
  const { signUp, isConfigured } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const initialMode = searchParams.get('mode') === 'join' ? 'join' : 'create'
  const initialEmail = searchParams.get('email') || ''

  const [signupMode, setSignupMode] = useState<'create' | 'join'>(initialMode)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(initialEmail)
  const [agencyName, setAgencyName] = useState('')
  const [phone, setPhone] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDuplicateEmail, setIsDuplicateEmail] = useState(false)
  const [successData, setSuccessData] = useState<{
    email: string
    agencyName?: string
    mode: 'create' | 'join'
    needsVerification: boolean
  } | null>(null)

  // Password criteria analysis
  const criteria: PasswordCriteria = useMemo(() => {
    return {
      minChars: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumberOrSpecial: /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
    }
  }, [password])

  // Password strength score 0-4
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
    setIsDuplicateEmail(false)

    // 1. Validation: Required fields
    if (!fullName.trim() || !email.trim() || (signupMode === 'create' && !agencyName.trim()) || !password) {
      setError('Please fill in all required fields.')
      return
    }

    // 2. Validation: Email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      setError('Please provide a valid corporate or work email address.')
      return
    }

    // 3. Validation: Password strength
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    if (strengthScore < 2) {
      setError('Please choose a stronger password containing both uppercase and lowercase letters or numbers.')
      return
    }

    // 4. Validation: Password match
    if (password !== confirmPassword) {
      setError('Password and confirmation password do not match.')
      return
    }

    // 5. Validation: Phone number (must be exactly 10 digits if provided)
    if (phone.trim()) {
      const digitsOnly = phone.trim().replace(/\D/g, '')
      if (digitsOnly.length !== 10) {
        setError('Please enter a valid 10-digit mobile number (e.g. 9876543210).')
        return
      }
    }

    // 6. Validation: Terms
    if (!acceptTerms) {
      setError('You must review and agree to the Terms of Service and Privacy Policy to create an agency.')
      return
    }

    setIsLoading(true)
    const res = await signUp({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      agencyName: signupMode === 'create' ? agencyName.trim() : undefined,
      phone: phone.trim() ? `${countryCode}${phone.trim()}` : undefined,
      acceptTerms: true,
    })
    setIsLoading(false)

    if (res.error) {
      // Friendly message for Supabase email rate limit
      if (res.error.toLowerCase().includes('rate limit') || res.error.toLowerCase().includes('email rate')) {
        setError('Too many sign-up attempts. Please wait a few minutes and try again, or check your inbox for a previous confirmation email.')
      } else {
        setError(res.error)
      }
      if (res.error.toLowerCase().includes('already exists') || res.error.toLowerCase().includes('already registered')) {
        setIsDuplicateEmail(true)
      }
    } else {
      if (res.needsEmailVerification) {
        setSuccessData({
          email: email.trim(),
          agencyName: signupMode === 'create' ? agencyName.trim() : undefined,
          mode: signupMode,
          needsVerification: true,
        })
      } else {
        // Instant verification (when email confirm is off), redirect to dashboard
        setSuccessData({
          email: email.trim(),
          agencyName: signupMode === 'create' ? agencyName.trim() : undefined,
          mode: signupMode,
          needsVerification: false,
        })
        setTimeout(() => {
          navigate('/dashboard')
        }, 1200)
      }
    }
  }

  // Success view (Email verification or workspace initialized)
  if (successData) {
    return (
      <div className="fade-in text-center p-6 sm:p-8 rounded-2xl border" style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border"
          style={{ backgroundColor: 'rgba(22, 133, 104, 0.2)', borderColor: '#168568', color: '#168568' }}
        >
          <CheckCircle2 size={32} />
        </div>

        <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--color-ink)' }}>
          {successData.needsVerification
            ? 'Verify Your Work Email'
            : successData.mode === 'join'
              ? 'Team Account Verified!'
              : 'Agency Workspace Provisioned!'}
        </h3>

        <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          {successData.needsVerification ? (
            successData.mode === 'join' ? (
              <>
                A confirmation link has been sent to <strong style={{ color: 'var(--color-ink)' }}>{successData.email}</strong>. Click the verification link in your inbox and sign in to automatically claim your invited team role.
              </>
            ) : (
              <>
                A secure confirmation link has been dispatched to <strong style={{ color: 'var(--color-ink)' }}>{successData.email}</strong>. Please check your inbox and click the verification link to activate your workspace <strong style={{ color: 'var(--color-ink)' }}>{successData.agencyName}</strong>.
              </>
            )
          ) : successData.mode === 'join' ? (
            <>Your team invitation has been linked and your role is active. Redirecting to your agency dashboard…</>
          ) : (
            <>
              Your agency command center for <strong style={{ color: 'var(--color-ink)' }}>{successData.agencyName}</strong> has been initialized with Administrator privileges. Redirecting to your dashboard…
            </>
          )}
        </p>

        <div className="flex flex-col gap-2.5">
          <Link
            to="/login"
            className="btn-primary w-full py-2.5 text-sm font-semibold"
          >
            Go to Sign In
          </Link>
          <button
            type="button"
            onClick={() => {
              setSuccessData(null)
              setError(null)
            }}
            className="text-xs hover:underline mt-2"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            Register another account
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="mb-4">
        <h2 className="text-2xl font-bold tracking-tight mb-1.5" style={{ color: 'var(--color-ink)' }}>
          {signupMode === 'create' ? 'Create Agency Account' : 'Join Agency Team'}
        </h2>
        <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          {signupMode === 'create'
            ? 'Initialize your multi-tenant real estate agency workspace with Admin privileges.'
            : 'Activate your Agent or Receptionist seat using the exact email invited by your Admin.'}
        </p>
      </div>

      {/* Onboarding Mode Selector */}
      <div
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border mb-5"
        style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}
      >
        <button
          type="button"
          onClick={() => { setSignupMode('create'); setError(null) }}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all"
          style={{
            backgroundColor: signupMode === 'create' ? '#168568' : 'transparent',
            color: signupMode === 'create' ? '#FFFFFF' : 'var(--color-ink-muted)',
          }}
        >
          <Building size={13} /> New Agency (Admin)
        </button>
        <button
          type="button"
          onClick={() => { setSignupMode('join'); setError(null) }}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all"
          style={{
            backgroundColor: signupMode === 'join' ? '#168568' : 'transparent',
            color: signupMode === 'join' ? '#FFFFFF' : 'var(--color-ink-muted)',
          }}
        >
          <UserCheck size={13} /> Invited Staff
        </button>
      </div>

      {/* Backend connection warning if missing */}
      {!isConfigured && (
        <div
          className="mb-5 p-3.5 rounded-xl border text-xs flex items-start gap-2.5"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderColor: 'rgba(245, 158, 11, 0.3)',
            color: '#F59E0B',
          }}
        >
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
          <div>
            <strong>Supabase Backend Unconfigured:</strong> Live registration requires database connection credentials (<code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>). To preview the app without backend setup, launch the <Link to="/demo" className="underline font-semibold text-amber-300">Demo Sandbox</Link>.
          </div>
        </div>
      )}

      {/* Error Feedback */}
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
          <div className="flex-1">
            <span>{error}</span>
            {isDuplicateEmail && (
              <div className="mt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 text-xs font-semibold underline text-white hover:text-emerald-300 transition-colors"
                >
                  Sign in with this email instead <ArrowRight size={13} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* Full Name – full width */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            Full Name *
          </label>
          <input
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            placeholder="e.g. Vikramaditya Roy"
            className="luxury-input"
            disabled={isLoading}
          />
        </div>

        {/* Phone Number – full width with country code */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            Phone Number
          </label>
          <div className="flex gap-2">
            <select
              value={countryCode}
              onChange={e => setCountryCode(e.target.value)}
              disabled={isLoading}
              className="luxury-input"
              style={{ width: '130px', flexShrink: 0 }}
            >
              <option value="+91">🇮🇳 +91</option>
              <option value="+1">🇺🇸 +1</option>
              <option value="+44">🇬🇧 +44</option>
              <option value="+971">🇦🇪 +971</option>
              <option value="+966">🇸🇦 +966</option>
              <option value="+65">🇸🇬 +65</option>
              <option value="+60">🇲🇾 +60</option>
              <option value="+61">🇦🇺 +61</option>
              <option value="+49">🇩🇪 +49</option>
              <option value="+33">🇫🇷 +33</option>
              <option value="+81">🇯🇵 +81</option>
              <option value="+86">🇨🇳 +86</option>
              <option value="+92">🇵🇰 +92</option>
              <option value="+880">🇧🇩 +880</option>
              <option value="+94">🇱🇰 +94</option>
              <option value="+977">🇳🇵 +977</option>
            </select>
            <input
              type="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="98400 12345"
              className="luxury-input"
              style={{ flex: 1, minWidth: 0 }}
              disabled={isLoading}
              maxLength={10}
            />
          </div>
        </div>

        {/* Agency Name (New Agency mode) or Invite Info (Join Staff mode) */}
        {signupMode === 'create' ? (
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
              Real Estate Agency Name *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={agencyName}
                onChange={e => setAgencyName(e.target.value)}
                placeholder="e.g. Apex Realty Partners"
                className="luxury-input"
                style={{ paddingLeft: '2.5rem' }}
                disabled={isLoading}
              />
              <Building size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
          </div>
        ) : (
          <div
            className="p-3 rounded-xl border text-xs leading-relaxed"
            style={{
              backgroundColor: 'rgba(22, 133, 104, 0.1)',
              borderColor: 'rgba(22, 133, 104, 0.3)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Enter the exact corporate email address invited by your Agency Admin. Your Agent or Receptionist role activates automatically after email verification.
          </div>
        )}

        {/* Work Email */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            Corporate Work Email *
          </label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => {
              setEmail(e.target.value)
              if (isDuplicateEmail) setIsDuplicateEmail(false)
            }}
            className="luxury-input"
            disabled={isLoading}
          />
        </div>

        {/* Password & Confirm Password Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Password */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
              Password (8+ chars) *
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
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
              Confirm Password *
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
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
        </div>

        {/* Password Strength Indicator */}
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

            {/* Progress bar */}
            <div className="h-1.5 w-full rounded-full bg-black/20 overflow-hidden mb-2.5">
              <div
                className="h-full transition-all duration-300"
                style={{ width: strengthLabel.width, backgroundColor: strengthLabel.color }}
              />
            </div>

            {/* Validation Checklist Badges */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="flex items-center gap-1.5" style={{ color: criteria.minChars ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.minChars ? <Check size={12} /> : <X size={12} />} At least 8 characters
              </div>
              <div className="flex items-center gap-1.5" style={{ color: criteria.hasUpper ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.hasUpper ? <Check size={12} /> : <X size={12} />} Uppercase letter (A-Z)
              </div>
              <div className="flex items-center gap-1.5" style={{ color: criteria.hasLower ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.hasLower ? <Check size={12} /> : <X size={12} />} Lowercase letter (a-z)
              </div>
              <div className="flex items-center gap-1.5" style={{ color: criteria.hasNumberOrSpecial ? '#10B981' : 'var(--color-ink-muted)' }}>
                {criteria.hasNumberOrSpecial ? <Check size={12} /> : <X size={12} />} Number or symbol
              </div>
            </div>
          </div>
        )}

        {/* Terms and Conditions Acceptance */}
        <div className="pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs leading-relaxed" style={{ color: 'var(--color-ink-secondary)' }}>
            <input
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={e => setAcceptTerms(e.target.checked)}
              className="mt-0.5 rounded accent-[#168568] flex-shrink-0"
            />
            <span>
              I accept the <span className="underline font-semibold" style={{ color: 'var(--color-ink)' }}>Master Services Agreement</span> and acknowledge that my agency workspace will enforce strict Row Level Security (RLS) tenant isolation.
            </span>
          </label>
        </div>

        {/* Security & Multi-tenant note */}
        <div className="flex items-center gap-2 pt-1 text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>
          <Shield size={14} className="text-emerald-500 flex-shrink-0" />
          <span>
            {signupMode === 'create'
              ? 'The registering user is designated as the primary Agency Administrator.'
              : 'Your Agent or Receptionist role is enforced securely by your Administrator invite.'}
          </span>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading || !isConfigured}
          className="btn-primary w-full py-3 mt-2 text-sm font-semibold shadow-lg transition-all"
          style={{ opacity: isLoading || !isConfigured ? 0.6 : 1 }}
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="animate-spin" /> {signupMode === 'create' ? 'Provisioning Agency Workspace…' : 'Activating Invited Account…'}
            </>
          ) : (
            <>
              {signupMode === 'create' ? 'Initialize Agency Workspace' : 'Create Invited Staff Account'} <ArrowRight size={15} />
            </>
          )}
        </button>
      </form>

      {/* Back to Login */}
      <div className="mt-6 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        Already have an active agency workspace?{' '}
        <Link to="/login" className="font-semibold underline hover:opacity-80 transition-opacity" style={{ color: '#168568' }}>
          Sign In
        </Link>
      </div>
    </div>
  )
}
