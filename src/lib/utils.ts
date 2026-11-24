import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow, isAfter, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ── Currency Formatting ──
export function formatINR(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)} L`
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(0)}K`
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatINRFull(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

// ── Date Formatting ──
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'dd MMM yyyy')
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'dd MMM yyyy, hh:mm a')
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return formatDistanceToNow(d, { addSuffix: true })
}

export function isOverdue(date: string | Date): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date
  return isAfter(new Date(), d)
}

// ── String Utilities ──
export function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map(word => word[0])
    .join('')
    .toUpperCase()
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str
  return str.slice(0, maxLength) + '...'
}

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}

// ── Area Formatting ──
export function formatArea(sqft: number): string {
  if (sqft >= 43560) {
    return `${(sqft / 43560).toFixed(2)} acres`
  }
  return `${sqft.toLocaleString('en-IN')} sq.ft`
}

// ── Status Labels ──
export const PROPERTY_STATUS_LABELS: Record<string, string> = {
  available: 'Available',
  under_offer: 'Under Offer',
  sold: 'Sold',
  rented: 'Rented',
  archived: 'Archived',
}

export const LEAD_STAGE_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  site_visit: 'Site Visit',
  negotiation: 'Negotiation',
  converted: 'Converted',
  lost: 'Lost',
}

export const TASK_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const VISIT_STATUS_LABELS: Record<string, string> = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rescheduled: 'Rescheduled',
}

export const LISTING_TYPE_LABELS: Record<string, string> = {
  sale: 'For Sale',
  rent: 'For Rent',
  lease: 'For Lease',
}

export const PROPERTY_CATEGORY_LABELS: Record<string, string> = {
  apartment: 'Apartment',
  villa: 'Villa',
  plot: 'Plot / Land',
  commercial: 'Commercial',
  independent_house: 'Independent House',
  farmhouse: 'Farmhouse',
  studio: 'Studio',
}

export const LEAD_SOURCE_LABELS: Record<string, string> = {
  website: 'Website',
  referral: 'Referral',
  social_media: 'Social Media',
  walk_in: 'Walk-in',
  phone: 'Phone',
  portal: 'Property Portal',
  newspaper: 'Newspaper',
  other: 'Other',
}

export const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  agent: 'Agent',
  receptionist: 'Receptionist',
}

export const FURNISHING_STATUS_LABELS: Record<string, string> = {
  furnished: 'Furnished',
  semi_furnished: 'Semi Furnished',
  unfurnished: 'Unfurnished',
}

// ── Status badge CSS class helper ──
export function getPropertyStatusClass(status: string): string {
  const map: Record<string, string> = {
    available: 'badge-available',
    under_offer: 'badge-under-offer',
    sold: 'badge-sold',
    rented: 'badge-rented',
    archived: 'badge-archived',
  }
  return map[status] ?? 'badge-archived'
}

export function getLeadStageClass(stage: string): string {
  const map: Record<string, string> = {
    new: 'badge-new',
    contacted: 'badge-contacted',
    qualified: 'badge-qualified',
    site_visit: 'badge-site-visit',
    negotiation: 'badge-negotiation',
    converted: 'badge-converted',
    lost: 'badge-lost',
  }
  return map[stage] ?? 'badge-new'
}

export function getTaskStatusClass(status: string): string {
  const map: Record<string, string> = {
    pending: 'badge-pending',
    in_progress: 'badge-in-progress',
    completed: 'badge-completed',
    cancelled: 'badge-cancelled',
  }
  return map[status] ?? 'badge-pending'
}

export function getPriorityClass(priority: string): string {
  const map: Record<string, string> = {
    low: 'text-[#6B7280] bg-[#F9FAFB]',
    medium: 'text-[#D97706] bg-[#FFFBEB]',
    high: 'text-[#DC2626] bg-[#FEF2F2]',
    urgent: 'text-white bg-[#DC2626]',
  }
  return map[priority] ?? ''
}

// ── Generate unique reference ID ──
export function generateRefId(prefix: string = 'NR'): string {
  const year = new Date().getFullYear()
  const random = Math.floor(Math.random() * 9000) + 1000
  return `${prefix}-${year}-${random}`
}
