import React from 'react'
import { PHONE_COUNTRY_CODES, sanitizeTenDigitInput } from '@/lib/phone'

interface PhoneNumberInputProps {
  countryCode: string
  onCountryCodeChange: (code: string) => void
  mobileNumber: string
  onMobileNumberChange: (digits: string) => void
  disabled?: boolean
  required?: boolean
  compact?: boolean
  placeholder?: string
  selectWidth?: string
}

/** Paired international country code selector and 10-digit mobile number input. */
export function PhoneNumberInput({
  countryCode,
  onCountryCodeChange,
  mobileNumber,
  onMobileNumberChange,
  disabled = false,
  required = false,
  compact = false,
  placeholder = '10-digit mobile number',
  selectWidth = '118px',
}: PhoneNumberInputProps) {
  const sizeClass = compact ? 'text-xs' : ''

  return (
    <div className="flex gap-2">
      <select
        aria-label="Country code"
        value={countryCode}
        onChange={e => onCountryCodeChange(e.target.value)}
        disabled={disabled}
        className={`luxury-input ${sizeClass}`}
        style={{ width: selectWidth, flexShrink: 0 }}
      >
        {PHONE_COUNTRY_CODES.map(c => (
          <option key={c.code} value={c.code}>
            {c.label}
          </option>
        ))}
      </select>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        required={required}
        maxLength={10}
        value={mobileNumber}
        onChange={e => onMobileNumberChange(sanitizeTenDigitInput(e.target.value))}
        placeholder={placeholder}
        className={`luxury-input ${sizeClass}`}
        style={{ flex: 1, minWidth: 0 }}
        disabled={disabled}
      />
    </div>
  )
}
