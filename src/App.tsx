import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/contexts/AuthContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthLayout } from '@/components/layout/AuthLayout'

// Auth Pages
import { LoginPage } from '@/pages/auth/LoginPage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'

// Dashboard & Functional Modules
import { DashboardPage } from '@/pages/dashboard/DashboardPage'
import { PropertiesPage } from '@/pages/properties/PropertiesPage'
import { PropertyDetailPage } from '@/pages/properties/PropertyDetailPage'
import { CreatePropertyPage } from '@/pages/properties/CreatePropertyPage'
import { LeadsPage } from '@/pages/leads/LeadsPage'
import { LeadDetailPage } from '@/pages/leads/LeadDetailPage'
import { ContactsPage } from '@/pages/contacts/ContactsPage'
import { ContactDetailPage } from '@/pages/contacts/ContactDetailPage'
import { TasksPage } from '@/pages/tasks/TasksPage'
import { SiteVisitsPage } from '@/pages/site-visits/SiteVisitsPage'
import { ReportsPage } from '@/pages/reports/ReportsPage'
import { TeamPage } from '@/pages/team/TeamPage'
import { SettingsPage } from '@/pages/settings/SettingsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Authentication Routes */}
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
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
              <Route path="/leads/:id" element={<LeadDetailPage />} />

              {/* Contacts */}
              <Route path="/contacts" element={<ContactsPage />} />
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
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
