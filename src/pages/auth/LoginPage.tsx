import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Eye, EyeOff, Loader2, ArrowRight, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react'

export function LoginPage() {
  const { signIn, resendVerificationEmail, isConfigured } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResendMessage(null)

    if (!email.trim() || !password.trim()) {
      setError('Please provide both email and password.')
      return
    }

    setIsLoading(true)
    const { error: authError } = await signIn(email, password)
    setIsLoading(false)

    if (authError) {
      setError(authError)
    } else {
      navigate('/dashboard')
    }
  }

  async function handleResendConfirm() {
    if (!email.trim()) return
    setResendMessage(null)
    const { error: resendErr } = await resendVerificationEmail(email)
    if (resendErr) {
      setResendMessage(resendErr)
    } else {
      setResendMessage('Confirmation link dispatched. Check Inbox & Junk folders.')
    }
  }


  return (
    <div className="fade-in">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-ink)' }}>
          Welcome back
        </h2>
        <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          Sign in to access your agency workspace and operations.
        </p>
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
          <div className="leading-relaxed">
            <strong>Production Mode Notice:</strong> Supabase credentials are not detected in <code className="font-mono">.env</code>. Live sign-in requires valid database authentication. You can launch the separate <Link to="/demo" className="underline font-semibold text-amber-300">Offline Demo Sandbox</Link> to explore with sample data.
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
          <div className="flex-1 space-y-1.5">
            <span>{error}</span>
            {error.toLowerCase().includes('not been verified') && (
              <div>
                <button
                  type="button"
                  onClick={handleResendConfirm}
                  className="text-xs font-semibold underline text-emerald-400 hover:text-emerald-300"
                >
                  Resend confirmation email →
                </button>
              </div>
            )}
            {resendMessage && (
              <div className="text-xs text-emerald-400">{resendMessage}</div>
            )}
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Email */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
            Work Email Address
          </label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="luxury-input"
            disabled={isLoading}
          />
        </div>

        {/* Password */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium hover:underline transition-colors"
              style={{ color: '#168568' }}
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="luxury-input"
              style={{ paddingRight: '2.75rem' }}
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword(s => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Remember Me */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer select-none text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={e => setRememberMe(e.target.checked)}
              className="rounded accent-[#168568]"
            />
            Remember this device for 30 days
          </label>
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
              <Loader2 size={16} className="animate-spin" /> Authenticating Credentials…
            </>
          ) : (
            <>
              Sign In to Workspace <ArrowRight size={15} />
            </>
          )}
        </button>

        {/* Amazon-style Account Recovery Help Link */}
        <div className="flex items-center justify-between text-[11px] pt-1">
          <Link
            to="/forgot-password?tab=find-email"
            className="hover:underline transition-colors"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            Forgot your email? Find account
          </Link>
          <Link
            to="/forgot-password"
            className="font-semibold hover:underline transition-colors"
            style={{ color: '#10B981' }}
          >
            Sign in with OTP code
          </Link>
        </div>

      </form>

      {/* Separate, Clearly Labeled Demo Sandbox Entry Point */}
      <div className="mt-5 pt-4 border-t" style={{ borderColor: 'var(--color-border)' }}>
        <div className="p-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(198, 168, 117, 0.15)', color: 'var(--color-champagne)' }}>
              <Sparkles size={16} />
            </div>
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                Offline Demo Sandbox
              </div>
              <div className="text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>
                Explore simulated data for Nexus Realty
              </div>
            </div>
          </div>
          <Link
            to="/demo"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border hover:border-[#168568] transition-colors"
            style={{ backgroundColor: 'var(--color-surface-elevated)', borderColor: 'var(--color-border)', color: 'var(--color-champagne)' }}
          >
            Launch Demo →
          </Link>
        </div>
      </div>

      {/* Link to Signup */}
      <div className="mt-6 text-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        Don't have an agency workspace yet?{' '}
        <Link to="/signup" className="font-semibold underline hover:opacity-80 transition-opacity" style={{ color: '#168568' }}>
          Create Agency Account
        </Link>
      </div>
    </div>
  )
}
