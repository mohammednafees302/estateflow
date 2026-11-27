export const PHONE_COUNTRY_CODES = [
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
  { code: '+86', label: '🇨🇳 +86' },
  { code: '+92', label: '🇵🇰 +92' },
  { code: '+880', label: '🇧🇩 +880' },
  { code: '+94', label: '🇱🇰 +94' },
  { code: '+977', label: '🇳🇵 +977' },
] as const

/** Keeps at most 10 numeric digits for national mobile number inputs. */
export function sanitizeTenDigitInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10)
}

/** Validates a 10-digit national mobile number, rejecting empty (if required) or dummy repeated digits. */
export function validateTenDigitPhone(digits: string, required = true): string | null {
  const clean = digits.replace(/\D/g, '')
  if (!clean) {
    return required ? 'Please enter a valid 10-digit mobile number.' : null
  }
  if (clean.length !== 10) {
    return 'Please enter a valid 10-digit mobile number (e.g. 9840012345).'
  }
  if (new Set(clean.slice(-8).split('')).size <= 1) {
    return 'Please enter a real mobile number (repeating dummy digits are not allowed).'
  }
  return null
}

/** Combines country code and 10 national digits; returns undefined if empty/incomplete (never bare "+91"). */
export function formatPhoneWithCountryCode(countryCode: string, digits: string): string | undefined {
  const clean = digits.replace(/\D/g, '')
  if (clean.length !== 10) return undefined
  return `${countryCode}${clean}`
}

/** Splits a stored E.164/formatted phone string into country code + up to 10 national digits. */
export function splitPhoneNumber(rawPhone?: string | null): {
  countryCode: string
  nationalDigits: string
} {
  const trimmed = (rawPhone || '').trim()
  if (!trimmed) {
    return { countryCode: '+91', nationalDigits: '' }
  }

  const byLength = [...PHONE_COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length)
  for (const entry of byLength) {
    if (trimmed.startsWith(entry.code)) {
      const restDigits = trimmed.slice(entry.code.length).replace(/\D/g, '').slice(0, 10)
      return { countryCode: entry.code, nationalDigits: restDigits }
    }
  }

  return {
    countryCode: '+91',
    nationalDigits: trimmed.replace(/\D/g, '').slice(-10),
  }
}

/** Returns true only when a stored phone number contains a complete 10-digit national subscriber number. */
export function isCompletePhoneNumber(rawPhone?: string | null): boolean {
  if (!rawPhone) return false
  return splitPhoneNumber(rawPhone).nationalDigits.length === 10
}
