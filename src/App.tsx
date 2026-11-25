import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/contexts/AuthContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthLayout } from '@/components/layout/AuthLayout'

// Eager Auth Pages (critical first-paint paths)
import { LoginPage } from '@/pages/auth/LoginPage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { DemoSandboxPage } from '@/pages/auth/DemoSandboxPage'

// Route-split Functional CRM Modules
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage').then(m => ({ default: m.DashboardPage })))
const PropertiesPage = lazy(() => import('@/pages/properties/PropertiesPage').then(m => ({ default: m.PropertiesPage })))
const PropertyDetailPage = lazy(() => import('@/pages/properties/PropertyDetailPage').then(m => ({ default: m.PropertyDetailPage })))
const CreatePropertyPage = lazy(() => import('@/pages/properties/CreatePropertyPage').then(m => ({ default: m.CreatePropertyPage })))
const LeadsPage = lazy(() => import('@/pages/leads/LeadsPage').then(m => ({ default: m.LeadsPage })))
const LeadDetailPage = lazy(() => import('@/pages/leads/LeadDetailPage').then(m => ({ default: m.LeadDetailPage })))
const ContactsPage = lazy(() => import('@/pages/contacts/ContactsPage').then(m => ({ default: m.ContactsPage })))
const ContactDetailPage = lazy(() => import('@/pages/contacts/ContactDetailPage').then(m => ({ default: m.ContactDetailPage })))
const TasksPage = lazy(() => import('@/pages/tasks/TasksPage').then(m => ({ default: m.TasksPage })))
const SiteVisitsPage = lazy(() => import('@/pages/site-visits/SiteVisitsPage').then(m => ({ default: m.SiteVisitsPage })))
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage').then(m => ({ default: m.ReportsPage })))
const TeamPage = lazy(() => import('@/pages/team/TeamPage').then(m => ({ default: m.TeamPage })))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage').then(m => ({ default: m.SettingsPage })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function PageFallback() {
  return (
    <div className="py-16 flex items-center justify-center text-xs" style={{ color: 'var(--color-ink-muted)' }}>
      Loading module…
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              {/* Public Authentication Routes */}
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/demo" element={<DemoSandboxPage />} />
              </Route>

              {/* Authenticated Application Routes */}
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />

                {/* Properties */}
                <Route path="/properties" element={<PropertiesPage />} />
                <Route path="/properties/new" element={<CreatePropertyPage />} />
                <Route path="/properties/:id" element={<PropertyDetailPage />} />
                <Route path="/properties/:id/edit" element={<CreatePropertyPage />} />

                {/* Leads */}
                <Route path="/leads" element={<LeadsPage />} />
                <Route path="/leads/new" element={<LeadsPage />} />
                <Route path="/leads/:id" element={<LeadDetailPage />} />

                {/* Contacts */}
                <Route path="/contacts" element={<ContactsPage />} />
                <Route path="/contacts/new" element={<ContactsPage />} />
                <Route path="/contacts/:id" element={<ContactDetailPage />} />

                {/* Operations */}
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/site-visits" element={<SiteVisitsPage />} />

                {/* Management & Analytics */}
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/team" element={<TeamPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              {/* Catch-all redirect */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
