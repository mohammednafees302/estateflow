import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
}

const GENERIC_UNSUCCESSFUL_MESSAGE =
  'Unable to verify an account with the details provided. Please check your full name and mobile number.'

const GENERIC_VALIDATION_MESSAGE =
  'Please enter a valid registered full name and international phone number (with country code).'

const MAX_BODY_BYTES = 2048
const IP_MAX_ATTEMPTS = 8
const TARGET_MAX_ATTEMPTS = 5
const WINDOW_SECONDS = 900
const BLOCK_SECONDS = 900

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  })
}

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 31 || code === 127) return true
  }
  return false
}

function normalizeAndValidateName(rawName: unknown): string | null {
  if (typeof rawName !== 'string') return null
  if (hasControlCharacters(rawName)) return null

  const collapsed = rawName
    .replace(/\u2019/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

  if (collapsed.length < 2 || collapsed.length > 120) return null
  if (!/^[\p{L}\s.'-]+$/u.test(collapsed)) return null

  const letters = collapsed.match(/\p{L}/gu)
  if (!letters || letters.length < 2) return null

  return collapsed
}

function normalizeAndValidatePhone(rawPhone: unknown): string | null {
  if (typeof rawPhone !== 'string') return null
  if (hasControlCharacters(rawPhone)) return null

  const trimmed = rawPhone.trim()
  if (trimmed.length < 11 || trimmed.length > 25) return null
  if (!/^\+[0-9][0-9()\s.-]+$/.test(trimmed)) return null

  const digits = trimmed.replace(/[^0-9]/g, '')
  if (digits.length < 10 || digits.length > 15 || digits.startsWith('0')) {
    return null
  }

  // Reject junk numbers whose trailing 8 subscriber digits are identical
  const trailingEight = digits.slice(-8)
  if (new Set(trailingEight.split('')).size <= 1) {
    return null
  }

  return `+${digits}`
}

function extractClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp

  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp

  const forwardedFor = req.headers.get('x-forwarded-for')
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim()
    if (first) return first
  }

  return 'unknown-client'
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

function maskLocalPart(localPart: string): string {
  if (localPart.length <= 1) return '*'
  if (localPart.length <= 4) return `${localPart.slice(0, 1)}***`
  return `${localPart.slice(0, 2)}***${localPart.slice(-2)}`
}

// Defense-in-depth guard: never let an unmasked email reach the browser
function ensureMaskedEmailHint(candidate: unknown): string | null {
  if (typeof candidate !== 'string') return null
  const trimmed = candidate.trim()
  const atIndex = trimmed.indexOf('@')
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return null

  const localPart = trimmed.slice(0, atIndex)
  const domainPart = trimmed.slice(atIndex + 1)
  if (!domainPart || domainPart.includes('@')) return null

  const safeLocal = localPart.includes('***') || localPart === '*'
    ? localPart
    : maskLocalPart(localPart)

  return `${safeLocal}@${domainPart}`
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { found: false, message: 'Method not allowed.' },
      405,
      { Allow: 'POST, OPTIONS' }
    )
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const rateLimitPepper = Deno.env.get('RECOVERY_RATE_LIMIT_PEPPER') || 'estateflow-recovery-pepper-v1'

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { found: false, message: 'Account recovery service is temporarily unavailable.' },
      503
    )
  }

  const contentLength = Number(req.headers.get('content-length') || '0')
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ found: false, message: GENERIC_VALIDATION_MESSAGE }, 400)
  }

  let parsedBody: unknown
  try {
    const rawText = await req.text()
    if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ found: false, message: GENERIC_VALIDATION_MESSAGE }, 400)
    }
    parsedBody = JSON.parse(rawText)
  } catch {
    return jsonResponse({ found: false, message: GENERIC_VALIDATION_MESSAGE }, 400)
  }

  if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
    return jsonResponse({ found: false, message: GENERIC_VALIDATION_MESSAGE }, 400)
  }

  const body = parsedBody as { fullName?: unknown; phone?: unknown }
  const normalizedName = normalizeAndValidateName(body.fullName)
  const normalizedPhone = normalizeAndValidatePhone(body.phone)

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const clientIp = extractClientIp(req)
  const ipHash = await sha256Hex(`${rateLimitPepper}:ip:${clientIp}`)

  // Always enforce IP rate limiting, even on invalid input, to throttle malformed fuzzing
  const targetHash = normalizedPhone
    ? await sha256Hex(`${rateLimitPepper}:phone:${normalizedPhone}`)
    : null

  const { data: limitData, error: limitError } = await supabaseAdmin.rpc(
    'check_and_increment_recovery_rate_limit',
    {
      p_ip_hash: ipHash,
      p_target_hash: normalizedName && normalizedPhone ? targetHash : null,
      p_ip_max_attempts: IP_MAX_ATTEMPTS,
      p_target_max_attempts: TARGET_MAX_ATTEMPTS,
      p_window_seconds: WINDOW_SECONDS,
      p_block_seconds: BLOCK_SECONDS,
    }
  )

  if (limitError) {
    // Fail closed if server-side rate-limit state cannot be verified
    return jsonResponse(
      { found: false, message: 'Account recovery service is temporarily unavailable.' },
      503
    )
  }

  const rateResult = limitData as { allowed?: boolean; retry_after_seconds?: number } | null
  if (!rateResult?.allowed) {
    const retryAfter = Math.max(1, Number(rateResult?.retry_after_seconds) || BLOCK_SECONDS)
    return jsonResponse(
      {
        found: false,
        rate_limited: true,
        retry_after_seconds: retryAfter,
        message: 'Too many lookup attempts. Please wait before trying again.',
      },
      429,
      { 'Retry-After': String(retryAfter) }
    )
  }

  if (!normalizedName || !normalizedPhone) {
    return jsonResponse({ found: false, message: GENERIC_VALIDATION_MESSAGE }, 400)
  }

  const { data: lookupData, error: lookupError } = await supabaseAdmin.rpc(
    'find_account_email_hint',
    {
      p_full_name: normalizedName,
      p_phone: normalizedPhone,
    }
  )

  if (lookupError) {
    return jsonResponse(
      { found: false, message: 'Unable to complete account lookup right now. Please try again later.' },
      500
    )
  }

  const result = lookupData as { found?: boolean; masked_email?: unknown } | null
  if (result?.found === true) {
    const maskedEmail = ensureMaskedEmailHint(result.masked_email)
    if (maskedEmail) {
      // Strict allowlist response: only masked_email is ever returned
      return jsonResponse({
        found: true,
        masked_email: maskedEmail,
      })
    }
  }

  return jsonResponse({
    found: false,
    message: GENERIC_UNSUCCESSFUL_MESSAGE,
  })
})
