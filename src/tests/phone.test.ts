import { describe, it, expect } from 'vitest'
import {
  formatPhoneWithCountryCode,
  isCompletePhoneNumber,
  sanitizeTenDigitInput,
  splitPhoneNumber,
  validateTenDigitPhone,
} from '@/lib/phone'

describe('Phone Number Input Normalization & Validation Helpers', () => {
  it('prevents bare country codes without a 10-digit mobile number', () => {
    expect(validateTenDigitPhone('', true)).toContain('10-digit')
    expect(validateTenDigitPhone('98400', true)).toContain('10-digit')
    expect(validateTenDigitPhone('9999999999', true)).toContain('repeating dummy')
    expect(formatPhoneWithCountryCode('+91', '')).toBeUndefined()
    expect(formatPhoneWithCountryCode('+91', '12345')).toBeUndefined()
  })

  it('allows optional empty phone numbers cleanly without saving bare "+91"', () => {
    expect(validateTenDigitPhone('', false)).toBeNull()
    expect(validateTenDigitPhone('98400', false)).toContain('10-digit')
    expect(formatPhoneWithCountryCode('+91', '9840011223')).toBe('+919840011223')
  })

  it('splits complete and incomplete international phone strings accurately', () => {
    expect(splitPhoneNumber('+91')).toEqual({ countryCode: '+91', nationalDigits: '' })
    expect(splitPhoneNumber('+971501234567')).toEqual({ countryCode: '+971', nationalDigits: '501234567' })
    expect(splitPhoneNumber('+91 79043 14479')).toEqual({ countryCode: '+91', nationalDigits: '7904314479' })
    expect(isCompletePhoneNumber('+91')).toBe(false)
    expect(isCompletePhoneNumber('+917904314479')).toBe(true)
  })

  it('sanitizes pasted text to at most 10 numeric digits', () => {
    expect(sanitizeTenDigitInput('+91 98400-11223')).toBe('9198400112')
    expect(sanitizeTenDigitInput('98400 11223')).toBe('9840011223')
  })
})
