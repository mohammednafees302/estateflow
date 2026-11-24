import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Loader2, ArrowLeft } from 'lucide-react'

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setIsLoading(true)
    const { error } = await resetPassword(email)
    if (error) setError(error)
    else setSent(true)
    setIsLoading(false)
  }

  if (sent) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: 'var(--color-emerald-light)' }}>
          <span style={{ color: 'var(--color-emerald)', fontSize: 28 }}>✓</span>
        </div>
        <h2 className="font-bold text-xl mb-2">Check your email</h2>
        <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>We sent a password reset link to <strong>{email}</strong></p>
        <Link to="/login" className="inline-flex items-center gap-2 mt-6 text-sm font-medium hover:underline" style={{ color: 'var(--color-emerald)' }}>
          <ArrowLeft size={14} /> Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="font-bold mb-1" style={{ fontSize: '1.625rem', color: 'var(--color-ink)' }}>Reset password</h1>
      <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>Enter your email and we'll send a reset link</p>

      {error && (
        <div className="rounded-lg p-3 mb-4 text-sm" style={{ background: 'var(--color-danger-bg)', color: 'var(--color-danger)' }}>{error}</div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Email address</label>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@agency.com"
            style={{ width: '100%', padding: '0.625rem 0.875rem', fontSize: '0.875rem', border: '1px solid var(--color-border)', borderRadius: 8, background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none' }}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-emerald)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
          />
        </div>
        <button type="submit" disabled={isLoading}
          className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold text-sm text-white"
          style={{ background: 'var(--color-emerald)', cursor: isLoading ? 'not-allowed' : 'pointer' }}
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          {isLoading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <Link to="/login" className="inline-flex items-center gap-2 mt-5 text-sm hover:underline" style={{ color: 'var(--color-emerald)' }}>
        <ArrowLeft size={14} /> Back to sign in
      </Link>
    </div>
  )
}
