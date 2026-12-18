import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Landing, LoginPage, RegisterPage } from './pages/outer';
import {
  BookingDetailPage,
  CheckoutPage,
  CustomerDashboardPage,
  ServiceDetailPage,
  ServicesPage
} from './pages/customer';
import {
  ProviderDashboardPage,
  ProviderJobsPage,
  ProviderKycPage,
  ProviderServicesPage,
  ProviderWalletPage
} from './pages/provider';
import {
  AdminBookingsPage,
  AdminDashboardPage,
  AdminEarningsPage,
  AdminPaymentsPage,
  AdminProvidersPage,
  AdminServicesPage,
  AdminUsersPage,
  AdminWithdrawalsPage
} from './pages/admin';
import { ProtectedRoute, Shell } from './components/ui';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route path="/customer/services" element={
          <ProtectedRoute role="customer">
            <Shell role="customer" title="Browse services">
              <ServicesPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/customer" element={
          <ProtectedRoute role="customer">
            <Shell role="customer" title="Customer dashboard">
              <CustomerDashboardPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/customer/bookings" element={
          <ProtectedRoute role="customer">
            <Shell role="customer" title="My bookings">
              <CustomerDashboardPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/customer/bookings/:id" element={
          <ProtectedRoute role="customer">
            <Shell role="customer" title="Booking details">
              <BookingDetailPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/services/:id" element={
          <ProtectedRoute role="customer">
            <Shell role="customer" title="Service details">
              <ServiceDetailPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/checkout/:id" element={
          <ProtectedRoute role="customer">
            <Shell role="customer" title="Checkout">
              <CheckoutPage />
            </Shell>
          </ProtectedRoute>
        } />

        <Route path="/provider" element={
          <ProtectedRoute role="provider">
            <Shell role="provider" title="Provider dashboard">
              <ProviderDashboardPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/provider/jobs" element={
          <ProtectedRoute role="provider">
            <Shell role="provider" title="My jobs">
              <ProviderJobsPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/provider/kyc" element={
          <ProtectedRoute role="provider">
            <Shell role="provider" title="KYC and documents">
              <ProviderKycPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/provider/wallet" element={
          <ProtectedRoute role="provider">
            <Shell role="provider" title="Wallet and earnings">
              <ProviderWalletPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/provider/services" element={
          <ProtectedRoute role="provider">
            <Shell role="provider" title="My services">
              <ProviderServicesPage />
            </Shell>
          </ProtectedRoute>
        } />

        <Route path="/admin" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Admin dashboard">
              <AdminDashboardPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/users" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="User management">
              <AdminUsersPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/providers" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Provider management">
              <AdminProvidersPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/services" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Service management">
              <AdminServicesPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/bookings" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Booking management">
              <AdminBookingsPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/payments" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Payment management">
              <AdminPaymentsPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/withdrawals" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Withdrawal management">
              <AdminWithdrawalsPage />
            </Shell>
          </ProtectedRoute>
        } />
        <Route path="/admin/earnings" element={
          <ProtectedRoute role="admin">
            <Shell role="admin" title="Company earnings">
              <AdminEarningsPage />
            </Shell>
          </ProtectedRoute>
        } />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}