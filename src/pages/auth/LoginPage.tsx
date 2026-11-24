import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

export function LoginPage() {
  const { signIn, isDemo } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState(isDemo ? 'admin@nexusrealty.in' : '')
  const [password, setPassword] = useState(isDemo ? 'demo' : '')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setIsLoading(true)
    const { error } = await signIn(email, password)
    if (error) {
      setError(error)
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
    transition: 'border-color 150ms',
  } as React.CSSProperties

  return (
    <div>
      <h1 className="font-bold mb-1" style={{ fontSize: '1.625rem', color: 'var(--color-ink)' }}>Welcome back</h1>
      <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>Sign in to your EstateFlow account</p>

      {isDemo && (
        <div
          className="rounded-lg p-3 mb-5 text-sm"
          style={{ background: 'var(--color-champagne-light)', color: 'var(--color-champagne)', border: '1px solid #D4B896' }}
        >
          <strong>Demo Mode</strong> — Supabase not configured. Use any email & password.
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
          <label className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>Email address</label>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@agency.com"
            style={inputStyle}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>Password</label>
            <Link
              to="/forgot-password"
              className="text-xs hover:underline"
              style={{ color: 'var(--color-emerald)' }}
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ ...inputStyle, paddingRight: '2.75rem' }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(s => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--color-ink-muted)' }}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold text-sm text-white transition-colors mt-1"
          style={{
            background: isLoading ? 'var(--color-emerald-muted)' : 'var(--color-emerald)',
            cursor: isLoading ? 'not-allowed' : 'pointer',
          }}
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          {isLoading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="text-center text-sm mt-6" style={{ color: 'var(--color-ink-muted)' }}>
        New agency?{' '}
        <Link to="/signup" style={{ color: 'var(--color-emerald)' }} className="hover:underline">
          Create account
        </Link>
      </p>
    </div>
  )
}
