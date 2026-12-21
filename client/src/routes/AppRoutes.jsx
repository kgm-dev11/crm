import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { LoginPage } from '@/pages/auth/LoginPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { LeadsPage } from '@/pages/leads/LeadsPage';
import { CustomersPage } from '@/pages/customers/CustomersPage';
import { CustomerProfilePage } from '@/pages/customers/CustomerProfilePage';
import { TasksPage } from '@/pages/tasks/TasksPage';
import { PackagesPage } from '@/pages/packages/PackagesPage';
import { PackageDetailPage } from '@/pages/packages/PackageDetailPage';
import { ItineraryBuilderPage } from '@/pages/itinerary/ItineraryBuilderPage';
import { QuotationsPage } from '@/pages/quotations/QuotationsPage';
import { QuotationBuilderPage } from '@/pages/quotations/QuotationBuilderPage';
import { ThreeOptionBuilderPage } from '@/pages/quotations/ThreeOptionBuilderPage';
import { QuotationComparisonPage } from '@/pages/quotations/QuotationComparisonPage';
import { QuotationPreviewPage } from '@/pages/quotations/QuotationPreviewPage';
import { TemplateGalleryPage } from '@/pages/quotations/designer/TemplateGalleryPage';
import { QuotationDesignerPage } from '@/pages/quotations/designer/QuotationDesignerPage';
import { BookingsPage } from '@/pages/bookings/BookingsPage';
import { BookingDetailPage } from '@/pages/bookings/BookingDetailPage';
import { TripOperationsPage } from '@/pages/operations/TripOperationsPage';
import { SuppliersPage } from '@/pages/suppliers/SuppliersPage';
import { DocumentsPage } from '@/pages/documents/DocumentsPage';
import { InvoicesPage } from '@/pages/finance/InvoicesPage';
import { PaymentsPage } from '@/pages/finance/PaymentsPage';
import { ExpensesPage } from '@/pages/finance/ExpensesPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { EmployeesPage } from '@/pages/employees/EmployeesPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/leads" element={<LeadsPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/:customerId" element={<CustomerProfilePage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/packages/:packageId" element={<PackageDetailPage />} />
        <Route path="/itineraries" element={<ItineraryBuilderPage />} />
        <Route path="/quotations" element={<QuotationsPage />} />
        <Route path="/quotations/new" element={<QuotationBuilderPage />} />
        <Route path="/quotations/new/alternatives" element={<ThreeOptionBuilderPage />} />
        <Route path="/quotations/compare/:groupId" element={<QuotationComparisonPage />} />
        <Route path="/quotations/:quotationId/edit" element={<QuotationBuilderPage />} />
        <Route path="/quotations/:quotationId/revise" element={<QuotationBuilderPage mode="revise" />} />
        <Route path="/quotations/:quotationId/designer" element={<TemplateGalleryPage />} />
        <Route path="/quotations/:quotationId/designer/:templateId" element={<QuotationDesignerPage />} />
        <Route path="/quotations/:quotationId" element={<QuotationPreviewPage />} />
        <Route path="/bookings" element={<BookingsPage />} />
        <Route path="/bookings/:bookingId" element={<BookingDetailPage />} />
        <Route path="/operations" element={<TripOperationsPage />} />
        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/finance/invoices" element={<InvoicesPage />} />
        <Route path="/finance/payments" element={<PaymentsPage />} />
        <Route path="/finance/expenses" element={<ExpensesPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
