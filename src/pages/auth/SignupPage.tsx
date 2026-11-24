import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

export function SignupPage() {
  const { signUp, isDemo } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setIsLoading(true)
    const { error } = await signUp(email, password, fullName)
    if (error) {
      setError(error)
    } else if (!isDemo) {
      setSuccess(true)
    } else {
      navigate('/dashboard')
    }
    setIsLoading(false)
  }

  const inputStyle = {
    width: '100%',
    padding: '0.625rem 0.875rem',
    fontSize: '0.875rem',
    border: '1px solid var(--color-border)',
    borderRadius: '8px',
    background: 'var(--color-surface)',
    color: 'var(--color-ink)',
    outline: 'none',
  } as React.CSSProperties

  if (success) {
    return (
      <div className="text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ background: 'var(--color-emerald-light)' }}
        >
          <span style={{ color: 'var(--color-emerald)', fontSize: 28 }}>✓</span>
        </div>
        <h2 className="font-bold text-xl mb-2" style={{ color: 'var(--color-ink)' }}>Check your email</h2>
        <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          We've sent a verification link to <strong>{email}</strong>.
          Click the link to activate your account.
        </p>
        <Link
          to="/login"
          className="inline-block mt-6 text-sm font-medium hover:underline"
          style={{ color: 'var(--color-emerald)' }}
        >
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="font-bold mb-1" style={{ fontSize: '1.625rem', color: 'var(--color-ink)' }}>Create account</h1>
      <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>Set up your EstateFlow workspace</p>

      {isDemo && (
        <div
          className="rounded-lg p-3 mb-5 text-sm"
          style={{ background: 'var(--color-champagne-light)', color: 'var(--color-champagne)', border: '1px solid #D4B896' }}
        >
          <strong>Demo Mode —</strong> Sign up disabled. <Link to="/login" style={{ textDecoration: 'underline' }}>Sign in instead</Link>.
        </div>
      )}

      {error && (
        <div
          className="rounded-lg p-3 mb-5 text-sm"
          style={{ background: 'var(--color-danger-bg)', color: 'var(--color-danger)', border: '1px solid #FCA5A5' }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>Full name</label>
          <input type="text" autoComplete="name" required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Arjun Krishnamurthy" style={inputStyle}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>Email address</label>
          <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@agency.com" style={inputStyle}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>Password</label>
          <div className="relative">
            <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Min. 8 characters" style={{ ...inputStyle, paddingRight: '2.75rem' }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
            />
            <button type="button" onClick={() => setShowPassword(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }}>
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={isLoading}
          className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold text-sm text-white transition-colors mt-1"
          style={{ background: isLoading ? 'var(--color-emerald-muted)' : 'var(--color-emerald)', cursor: isLoading ? 'not-allowed' : 'pointer' }}
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          {isLoading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="text-center text-sm mt-6" style={{ color: 'var(--color-ink-muted)' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ color: 'var(--color-emerald)' }} className="hover:underline">Sign in</Link>
      </p>
    </div>
  )
}
