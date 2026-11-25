import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ArrowLeft, Loader2, Mail, CheckCircle2 } from 'lucide-react'

export function ForgotPasswordPage() {
  const { resetPassword, isConfigured } = useAuth()
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!isConfigured) {
      setError('Password recovery requires a connected Supabase backend. Please configure .env.')
      return
    }

    if (!email.trim()) {
      setError('Please provide your registered work email.')
      return
    }

    setIsLoading(true)
    const { error: resetError } = await resetPassword(email.trim())
    setIsLoading(false)

    if (resetError) {
      setError(resetError)
    } else {
      setSubmitted(true)
    }
  }

  if (submitted) {
    return (
      <div className="fade-in text-center p-6 rounded-2xl border" style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4 border"
          style={{ backgroundColor: 'rgba(22, 133, 104, 0.2)', borderColor: '#168568', color: '#168568' }}
        >
          <CheckCircle2 size={28} />
        </div>
        <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--color-ink)' }}>
          Reset Link Sent
        </h3>
        <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          If an account exists with <strong>{email}</strong>, we have sent instructions to reset your password.
        </p>
        <Link
          to="/login"
          className="btn-primary w-full py-2.5 text-sm font-semibold"
        >
          Back to Sign In
        </Link>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <Link
        to="/login"
        className="inline-flex items-center gap-1.5 text-xs font-semibold mb-6 hover:opacity-80 transition-opacity"
        style={{ color: '#168568' }}
      >
        <ArrowLeft size={14} /> Back to Sign In
      </Link>

      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-ink)' }}>
          Reset your password
        </h2>
        <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          Enter your registered work email address and we'll send you a secure link to reset your credentials.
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
            Registered Work Email
          </label>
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
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full py-3 mt-2 text-sm font-semibold shadow-lg transition-all"
          style={{ opacity: isLoading ? 0.7 : 1 }}
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Dispatching Link…
            </>
          ) : (
            'Send Recovery Instructions'
          )}
        </button>
      </form>
    </div>
  )
}
