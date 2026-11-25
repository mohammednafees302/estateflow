import React, { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth, type AccountHintResult } from '@/contexts/AuthContext'
import {
  ArrowLeft, ArrowRight, Loader2, Mail, CheckCircle2, KeyRound,
  Search, ShieldCheck, RefreshCw, Eye, EyeOff, Check, X, AlertCircle
} from 'lucide-react'

const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+971', label: '🇦🇪 +971' },
  { code: '+966', label: '🇸🇦 +966' },
  { code: '+65', label: '🇸🇬 +65' },
  { code: '+60', label: '🇲🇾 +60' },
  { code: '+61', label: '🇦🇺 +61' },
  { code: '+49', label: '🇩🇪 +49' },
  { code: '+33', label: '🇫🇷 +33' },
  { code: '+81', label: '🇯🇵 +81' },
  { code: '+92', label: '🇵🇰 +92' },
  { code: '+880', label: '🇧🇩 +880' },
  { code: '+94', label: '🇱🇰 +94' },
  { code: '+977', label: '🇳🇵 +977' },
]

export function ForgotPasswordPage() {
  const {
    resetPassword,
    sendOtpSignIn,
    verifyEmailOtp,
    resendVerificationEmail,
    findAccountEmailHint,
    updatePassword,
    isConfigured,
  } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [activeTab, setActiveTab] = useState<'reset' | 'find-email'>(
    searchParams.get('tab') === 'find-email' ? 'find-email' : 'reset'
  )

  // Tab 1: Password Reset / OTP State
  const [step, setStep] = useState<'request' | 'verify' | 'new-password' | 'done'>('request')
  const [verifyType, setVerifyType] = useState<'recovery' | 'email'>('recovery')
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [cooldown, setCooldown] = useState(0)

  // Step 3: Set New Password State
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Tab 2: Find Forgotten Email State
  const [lookupName, setLookupName] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [lookupPhone, setLookupPhone] = useState('')
  const [lookupResult, setLookupResult] = useState<AccountHintResult | null>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Real-time countdown timer for OTP / link resend
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown(prev => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const criteria = useMemo(() => ({
    minChars: newPassword.length >= 8,
    hasUpper: /[A-Z]/.test(newPassword),
    hasLower: /[a-z]/.test(newPassword),
    hasNumberOrSpecial: /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword),
  }), [newPassword])

  function mapAuthError(msg: string): string {
    const lower = msg.toLowerCase()
    if (lower.includes('rate limit') || lower.includes('security purposes') || lower.includes('too many')) {
      setCooldown(60)
      return 'Too many verification emails requested. Wait 60 seconds and try again, or verify your account in Supabase Auth.'
    }
    return msg
  }

  async function handleDispatchRecovery(mode: 'recovery' | 'email') {
    setError(null)
    setNotice(null)

    if (!isConfigured) {
      setError('Account recovery requires a connected Supabase backend.')
      return
    }

    const cleanEmail = email.trim()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid registered email address.')
      return
    }

    setIsLoading(true)
    const res = mode === 'recovery'
      ? await resetPassword(cleanEmail)
      : await sendOtpSignIn(cleanEmail)
    setIsLoading(false)

    if (res.error) {
      setError(mapAuthError(res.error))
      return
    }

    setVerifyType(mode)
    setStep('verify')
    setCooldown(60)
    setNotice(
      mode === 'recovery'
        ? `Verification instructions sent to ${cleanEmail}. Check Inbox & Junk folders.`
        : `One-time sign-in code sent to ${cleanEmail}. Check Inbox & Junk folders.`
    )
  }

  async function handleResendCode() {
    if (cooldown > 0 || !email.trim()) return
    await handleDispatchRecovery(verifyType)
  }

  async function handleResendConfirmation() {
    if (cooldown > 0 || !email.trim()) return
    setError(null)
    setNotice(null)
    setIsLoading(true)
    const res = await resendVerificationEmail(email.trim())
    setIsLoading(false)
    if (res.error) {
      setError(mapAuthError(res.error))
    } else {
      setCooldown(60)
      setNotice(`Account confirmation link resent to ${email.trim()}.`)
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)

    const cleanOtp = otpCode.trim()
    if (cleanOtp.length < 6) {
      setError('Please enter the 6-digit verification code from your email.')
      return
    }

    setIsLoading(true)
    const res = await verifyEmailOtp(email.trim(), cleanOtp, verifyType)
    setIsLoading(false)

    if (res.error) {
      setError(res.error)
      return
    }

    if (verifyType === 'email') {
      navigate('/dashboard')
    } else {
      setStep('new-password')
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (newPassword.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsLoading(true)
    const res = await updatePassword(newPassword)
    setIsLoading(false)

    if (res.error) {
      setError(res.error)
      return
    }

    setStep('done')
    setTimeout(() => navigate('/dashboard'), 1400)
  }

  async function handleLookupAccount(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLookupResult(null)

    if (lookupName.trim().length < 2) {
      setError('Please enter your registered full name.')
      return
    }
    const digits = lookupPhone.replace(/\D/g, '')
    if (digits.length !== 10) {
      setError('Please enter your registered 10-digit mobile number.')
      return
    }

    setIsLoading(true)
    const result = await findAccountEmailHint(lookupName.trim(), `${countryCode}${digits}`)
    setIsLoading(false)

    if (result.error) {
      if (result.error.includes('find_account_email_hint')) {
        setError('Account lookup RPC is not deployed in Supabase yet. Run migration 006_account_recovery_rpc.sql in Supabase SQL Editor.')
      } else {
        setError(result.error)
      }
      return
    }

    setLookupResult(result)
  }

  if (step === 'done') {
    return (
      <div className="fade-in text-center p-4 space-y-4">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto border"
          style={{ backgroundColor: 'rgba(22, 133, 104, 0.2)', borderColor: '#168568', color: '#168568' }}
        >
          <CheckCircle2 size={28} />
        </div>
        <h3 className="text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
          Password Updated & Verified
        </h3>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          Your credentials have been secured. Signing you into your agency workspace…
        </p>
        <Link to="/dashboard" className="btn-primary w-full py-2.5 text-sm font-semibold">
          Open Workspace
        </Link>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <Link
        to="/login"
        className="inline-flex items-center gap-1.5 text-xs font-semibold mb-4 hover:opacity-80 transition-opacity"
        style={{ color: '#10B981' }}
      >
        <ArrowLeft size={14} /> Back to Sign In
      </Link>

      <div className="mb-4">
        <h2 className="text-2xl font-bold tracking-tight mb-1" style={{ color: 'var(--color-ink)' }}>
          Account Assistance
        </h2>
        <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
          Recover a forgotten email, sign in with a one-time code, or reset your password.
        </p>
      </div>

      {/* Amazon-style Help Tabs */}
      {step === 'request' && (
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border mb-5"
          style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}
        >
          <button
            type="button"
            onClick={() => { setActiveTab('reset'); setError(null); setNotice(null) }}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all"
            style={{
              backgroundColor: activeTab === 'reset' ? '#168568' : 'transparent',
              color: activeTab === 'reset' ? '#FFFFFF' : 'var(--color-ink-muted)',
            }}
          >
            <KeyRound size={13} /> Reset Password / OTP
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('find-email'); setError(null); setNotice(null) }}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all"
            style={{
              backgroundColor: activeTab === 'find-email' ? '#168568' : 'transparent',
              color: activeTab === 'find-email' ? '#FFFFFF' : 'var(--color-ink-muted)',
            }}
          >
            <Search size={13} /> Forgot Email?
          </button>
        </div>
      )}

      {error && (
        <div
          className="mb-4 p-3.5 rounded-xl border text-xs flex items-start gap-2.5"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            borderColor: 'rgba(239, 68, 68, 0.3)',
            color: '#F87171',
          }}
        >
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          className="mb-4 p-3.5 rounded-xl border text-xs flex items-start gap-2.5"
          style={{
            backgroundColor: 'rgba(22, 133, 104, 0.15)',
            borderColor: 'rgba(16, 185, 129, 0.35)',
            color: '#34D399',
          }}
        >
          <CheckCircle2 size={15} className="mt-0.5 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: RESET PASSWORD & REAL-TIME OTP */}
      {activeTab === 'reset' && (
        <>
          {step === 'request' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
                    Registered Work Email *
                  </label>
                  <button
                    type="button"
                    onClick={() => { setActiveTab('find-email'); setError(null) }}
                    className="text-[11px] font-semibold hover:underline"
                    style={{ color: '#10B981' }}
                  >
                    Forgot email?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="luxury-input"
                    style={{ paddingLeft: '2.5rem' }}
                    disabled={isLoading}
                  />
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDispatchRecovery('recovery')}
                disabled={isLoading || cooldown > 0}
                className="btn-primary w-full py-2.5 text-sm font-semibold shadow-lg"
                style={{ opacity: isLoading || cooldown > 0 ? 0.65 : 1 }}
              >
                {isLoading ? (
                  <><Loader2 size={15} className="animate-spin" /> Sending Verification…</>
                ) : cooldown > 0 ? (
                  <>Wait {cooldown}s to Resend</>
                ) : (
                  <>Continue — Send Password Reset <ArrowRight size={15} /></>
                )}
              </button>

              <div className="relative my-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase">
                  <span className="px-2" style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-ink-muted)' }}>
                    Or sign in without password
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDispatchRecovery('email')}
                disabled={isLoading || cooldown > 0}
                className="btn-secondary w-full py-2.5 text-xs font-semibold"
              >
                <ShieldCheck size={14} className="text-emerald-500" />
                Get One-Time Sign-In Code (OTP)
              </button>
            </div>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="p-3.5 rounded-xl border text-xs leading-relaxed" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: 'var(--color-ink-secondary)' }}>
                <p>
                  We dispatched a verification email to <strong style={{ color: 'var(--color-ink)' }}>{email}</strong>.
                  Click the secure link inside your inbox, or enter the <strong>6-digit code</strong> below:
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
                  6-Digit Verification Code (OTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="luxury-input text-center font-mono text-base tracking-[0.35em]"
                  disabled={isLoading}
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || otpCode.length < 6}
                className="btn-primary w-full py-2.5 text-sm font-semibold"
                style={{ opacity: isLoading || otpCode.length < 6 ? 0.65 : 1 }}
              >
                {isLoading ? (
                  <><Loader2 size={15} className="animate-spin" /> Verifying Code…</>
                ) : (
                  <>Verify Code & Continue <ArrowRight size={15} /></>
                )}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={cooldown > 0 || isLoading}
                  className="inline-flex items-center gap-1 font-semibold hover:underline disabled:opacity-50"
                  style={{ color: '#10B981' }}
                >
                  <RefreshCw size={12} />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend verification email'}
                </button>

                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={cooldown > 0 || isLoading}
                  className="hover:underline disabled:opacity-50"
                  style={{ color: 'var(--color-ink-muted)' }}
                >
                  Resend signup confirm
                </button>
              </div>

              <button
                type="button"
                onClick={() => { setStep('request'); setOtpCode(''); setError(null) }}
                className="w-full text-center text-xs hover:underline pt-1"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                Use a different email address
              </button>
            </form>
          )}

          {step === 'new-password' && (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
                  New Password (8+ chars) *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="luxury-input"
                    style={{ paddingRight: '2.5rem' }}
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
                  Confirm New Password *
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="luxury-input"
                  disabled={isLoading}
                />
              </div>

              {newPassword && (
                <div className="grid grid-cols-2 gap-1.5 text-[10px] p-3 rounded-xl border" style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)' }}>
                  <div className="flex items-center gap-1" style={{ color: criteria.minChars ? '#10B981' : 'var(--color-ink-muted)' }}>
                    {criteria.minChars ? <Check size={12} /> : <X size={12} />} 8+ characters
                  </div>
                  <div className="flex items-center gap-1" style={{ color: criteria.hasUpper ? '#10B981' : 'var(--color-ink-muted)' }}>
                    {criteria.hasUpper ? <Check size={12} /> : <X size={12} />} Uppercase
                  </div>
                  <div className="flex items-center gap-1" style={{ color: criteria.hasLower ? '#10B981' : 'var(--color-ink-muted)' }}>
                    {criteria.hasLower ? <Check size={12} /> : <X size={12} />} Lowercase
                  </div>
                  <div className="flex items-center gap-1" style={{ color: criteria.hasNumberOrSpecial ? '#10B981' : 'var(--color-ink-muted)' }}>
                    {criteria.hasNumberOrSpecial ? <Check size={12} /> : <X size={12} />} Number / symbol
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full py-2.5 text-sm font-semibold"
              >
                {isLoading ? <><Loader2 size={15} className="animate-spin" /> Saving Password…</> : 'Save New Password & Sign In'}
              </button>
            </form>
          )}
        </>
      )}

      {/* TAB 2: FIND FORGOTTEN EMAIL BY NAME + PHONE */}
      {activeTab === 'find-email' && (
        <form onSubmit={handleLookupAccount} className="space-y-4">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
            Forgot which email address you registered with? Enter your <strong>Full Name</strong> and <strong>10-digit Mobile Number</strong> to look up your masked account hint in real time.
          </p>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
              Registered Full Name *
            </label>
            <input
              required
              value={lookupName}
              onChange={e => setLookupName(e.target.value)}
              placeholder="e.g. Mohammed Nafees"
              className="luxury-input text-xs"
              disabled={isLoading}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
              Registered Mobile Number *
            </label>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={e => setCountryCode(e.target.value)}
                disabled={isLoading}
                className="luxury-input text-xs"
                style={{ width: '115px', flexShrink: 0 }}
              >
                {COUNTRY_CODES.map(c => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
              <input
                type="tel"
                required
                maxLength={10}
                value={lookupPhone}
                onChange={e => setLookupPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit number"
                className="luxury-input text-xs"
                style={{ flex: 1, minWidth: 0 }}
                disabled={isLoading}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-2.5 text-sm font-semibold"
          >
            {isLoading ? (
              <><Loader2 size={15} className="animate-spin" /> Searching Accounts…</>
            ) : (
              <><Search size={14} /> Find My Account</>
            )}
          </button>

          {lookupResult && (
            <div
              className="p-4 rounded-xl border space-y-2.5 text-xs"
              style={{
                backgroundColor: lookupResult.found ? 'rgba(22, 133, 104, 0.14)' : 'rgba(245, 158, 11, 0.12)',
                borderColor: lookupResult.found ? '#168568' : 'rgba(245, 158, 11, 0.3)',
              }}
            >
              {lookupResult.found ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 size={15} /> Account Located
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${lookupResult.emailConfirmed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                      {lookupResult.emailConfirmed ? 'Email Verified' : 'Needs Verification'}
                    </span>
                  </div>
                  <div style={{ color: 'var(--color-ink)' }}>
                    Registered Email Hint: <strong className="font-mono text-emerald-400">{lookupResult.maskedEmail}</strong>
                  </div>
                  <div style={{ color: 'var(--color-ink-muted)' }}>
                    Workspace: <strong style={{ color: 'var(--color-ink-secondary)' }}>{lookupResult.agencyName}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('reset')
                      setStep('request')
                      setError(null)
                    }}
                    className="btn-secondary w-full py-2 text-xs font-semibold mt-1"
                  >
                    Proceed to Password Reset <ArrowRight size={13} />
                  </button>
                </>
              ) : (
                <div className="text-amber-400">
                  {lookupResult.message || 'No matching account found. Check your spelling and 10-digit number.'}
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  )
}
