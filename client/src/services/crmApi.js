import { api } from './api';

function triggerBlobDownload(response, fallbackFilename) {
  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export const crmApi = {
  // Authentication (Phase 6A)
  login: async (payload) => (await api.post('/auth/login', payload)).data.data,
  logout: async () => (await api.post('/auth/logout')).data,
  getMe: async () => (await api.get('/auth/me')).data.data,
  changePassword: async (payload) => (await api.post('/auth/change-password', payload)).data,

  // Employees & Administration
  getEmployees: async () => (await api.get('/employees')).data.data,
  createEmployee: async (payload) => (await api.post('/employees', payload)).data.data,
  updateEmployeeStatus: async (id, isActive) =>
    (await api.patch(`/employees/${id}/status`, { isActive })).data.data,
  updateEmployeeRole: async (id, role) =>
    (await api.patch(`/employees/${id}/role`, { role })).data.data,
  resetEmployeePassword: async (id, newPassword) =>
    (await api.post(`/employees/${id}/reset-password`, { newPassword })).data,
  getAuditLogs: async () => (await api.get('/employees/audit-logs')).data.data,

  // Customers
  getCustomers: async (params) => (await api.get('/customers', { params })).data.data,
  getCustomer: async (id) => (await api.get(`/customers/${id}`)).data.data,
  createCustomer: async (payload) => (await api.post('/customers', payload)).data.data,
  updateCustomer: async (id, payload) => (await api.put(`/customers/${id}`, payload)).data.data,
  archiveCustomer: async (id) => (await api.post(`/customers/${id}/archive`)).data.data,
  restoreCustomer: async (id) => (await api.post(`/customers/${id}/restore`)).data.data,
  deleteCustomer: async (id) => (await api.delete(`/customers/${id}`)).data.data,

  // Leads
  getLeads: async (params) => (await api.get('/leads', { params })).data.data,
  getLead: async (id) => (await api.get(`/leads/${id}`)).data.data,
  createLead: async (payload) => (await api.post('/leads', payload)).data.data,
  updateLead: async (id, payload) => (await api.put(`/leads/${id}`, payload)).data.data,
  updateLeadStatus: async (id, status) =>
    (await api.patch(`/leads/${id}/status`, { status })).data.data,
  deleteLead: async (id) => (await api.delete(`/leads/${id}`)).data.data,
  convertLead: async (id, payload = {}) => (await api.post(`/leads/${id}/convert`, payload)).data.data,
  getLeadActivities: async (id) => (await api.get(`/leads/${id}/activities`)).data.data,
  addLeadActivity: async (id, payload) => (await api.post(`/leads/${id}/activities`, payload)).data.data,

  // Trips
  getTrips: async (params) => (await api.get('/trips', { params })).data.data,
  createTrip: async (payload) => (await api.post('/trips', payload)).data.data,

  // Itineraries
  getItineraries: async () => (await api.get('/itineraries')).data.data,
  createItinerary: async (payload) => (await api.post('/itineraries', payload)).data.data,
  updateItinerary: async (id, payload) => (await api.put(`/itineraries/${id}`, payload)).data.data,

  // Quotations
  getQuotations: async (params) => (await api.get('/quotations', { params })).data.data,
  archiveQuotation: async (id) => (await api.post(`/quotations/${id}/archive`)).data.data,
  restoreQuotation: async (id) => (await api.post(`/quotations/${id}/restore`)).data.data,
  deleteQuotation: async (id) => (await api.delete(`/quotations/${id}`)).data.data,
  getQuotation: async (id) => (await api.get(`/quotations/${id}`)).data.data,
  getCustomerQuotationView: async (id) =>
    (await api.get(`/quotations/${id}/customer-view`)).data.data,
  calculateQuotation: async (payload) =>
    (await api.post('/quotations/calculate', payload)).data.data,
  createQuotation: async (payload) => (await api.post('/quotations', payload)).data.data,
  createQuotationAlternatives: async (payload) =>
    (await api.post('/quotations/alternatives', payload)).data.data,
  getQuotationGroup: async (groupId) =>
    (await api.get(`/quotations/groups/${groupId}`)).data.data,
  getCustomerQuotationGroup: async (groupId) =>
    (await api.get(`/quotations/groups/${groupId}/customer-view`)).data.data,
  selectGroupOption: async (groupId, quotationId) =>
    (await api.post(`/quotations/groups/${groupId}/select`, { quotationId })).data.data,
  downloadQuotationPdf: async (id, fallbackFilename = 'quotation.pdf') => {
    const response = await api.get(`/quotations/${id}/pdf`, { responseType: 'blob' });
    triggerBlobDownload(response, fallbackFilename);
  },
  downloadComparisonPdf: async (groupId, fallbackFilename = 'quotation-comparison.pdf') => {
    const response = await api.get(`/quotations/groups/${groupId}/pdf`, { responseType: 'blob' });
    triggerBlobDownload(response, fallbackFilename);
  },
  // Phase 5B.5: Editing, Revisions & Duplication
  updateDraftQuotation: async (id, payload) =>
    (await api.put(`/quotations/${id}`, payload)).data.data,
  createQuotationRevision: async (id, payload) =>
    (await api.post(`/quotations/${id}/revisions`, payload)).data.data,
  getQuotationRevisions: async (id) =>
    (await api.get(`/quotations/${id}/revisions`)).data.data,
  getQuotationRevision: async (id, versionNumber) =>
    (await api.get(`/quotations/${id}/revisions/${versionNumber}`)).data.data,
  downloadRevisionPdf: async (id, versionNumber, fallbackFilename = 'quotation-revision.pdf') => {
    const response = await api.get(`/quotations/${id}/revisions/${versionNumber}/pdf`, {
      responseType: 'blob',
    });
    triggerBlobDownload(response, fallbackFilename);
  },
  duplicateQuotation: async (id, payload = {}) =>
    (await api.post(`/quotations/${id}/duplicate`, payload)).data.data,
  duplicateQuotationGroup: async (groupId, payload = {}) =>
    (await api.post(`/quotations/groups/${groupId}/duplicate`, payload)).data.data,

  // Phase 7A: Quotation Designer (OSS TipTap + Puppeteer/Chrome)
  getDesignerTemplates: async () =>
    (await api.get('/quotation-designer/templates')).data.data,
  getDesignerSavedDocuments: async (quotationId) =>
    (await api.get(`/quotation-designer/${quotationId}/documents`)).data.data,
  getDesignerPayload: async (quotationId, templateId) =>
    (await api.get(`/quotation-designer/${quotationId}/templates/${templateId}`)).data.data,
  saveDesignerDocument: async (quotationId, templateId, payload) =>
    (await api.put(`/quotation-designer/${quotationId}/templates/${templateId}`, payload)).data.data,
  uploadDesignerMedia: async (quotationId, file, caption = '', documentId = null) => {
    const fd = new FormData();
    fd.append('image', file);
    if (caption) fd.append('caption', caption);
    if (documentId) fd.append('documentId', documentId);
    return (
      await api.post(`/quotation-designer/${quotationId}/media`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.data;
  },
  updateDesignerMediaCaption: async (assetId, caption) =>
    (await api.patch(`/quotation-designer/media/${assetId}`, { caption })).data.data,
  deleteDesignerMedia: async (assetId) =>
    (await api.delete(`/quotation-designer/media/${assetId}`)).data.data,
  downloadDesignerPdf: async (quotationId, templateId, fallbackFilename = 'proposal.pdf') => {
    const response = await api.get(
      `/quotation-designer/${quotationId}/templates/${templateId}/pdf`,
      { responseType: 'blob' }
    );
    triggerBlobDownload(response, fallbackFilename);
  },
  updateQuotationStatus: async (id, status) =>
    (await api.patch(`/quotations/${id}/status`, { status })).data.data,
  approveQuotation: async (id) => (await api.post(`/quotations/${id}/approve`)).data.data,
  convertQuotationToBooking: async (id, payload = {}) =>
    (await api.post(`/quotations/${id}/convert-to-booking`, payload)).data.data,

  // Bookings
  getBookings: async () => (await api.get('/bookings')).data.data,
  getBooking: async (id) => (await api.get(`/bookings/${id}`)).data.data,
  updateBookingStatus: async (id, status, note) =>
    (await api.patch(`/bookings/${id}/status`, { status, note })).data.data,

  // Payments
  getPayments: async (params) => (await api.get('/payments', { params })).data.data,
  recordPayment: async (payload) => (await api.post('/payments', payload)).data,
  getPaymentReceipt: async (id) => (await api.get(`/payments/${id}/receipt`)).data.data,

  // Operations
  getOperations: async () => (await api.get('/operations')).data.data,
  addHotelReservation: async (bookingId, payload) =>
    (await api.post(`/operations/${bookingId}/hotel`, payload)).data.data,
  addVehicleAssignment: async (bookingId, payload) =>
    (await api.post(`/operations/${bookingId}/vehicle`, payload)).data.data,
  addOperationalTask: async (bookingId, label) =>
    (await api.post(`/operations/${bookingId}/tasks`, { label })).data.data,
  toggleOperationalTask: async (taskId) =>
    (await api.patch(`/operations/tasks/${taskId}/toggle`)).data.data,

  // Tasks
  getTasks: async (params) => (await api.get('/tasks', { params })).data.data,
  createTask: async (payload) => (await api.post('/tasks', payload)).data.data,
  updateTask: async (id, payload) => (await api.put(`/tasks/${id}`, payload)).data.data,
  toggleTaskComplete: async (id) => (await api.patch(`/tasks/${id}/complete`)).data.data,

  // Travel Packages
  getPackages: async (params) => (await api.get('/packages', { params })).data.data,
  getPackage: async (id) => (await api.get(`/packages/${id}`)).data.data,
  createPackage: async (payload) => (await api.post('/packages', payload)).data.data,
  updatePackage: async (id, payload) => (await api.put(`/packages/${id}`, payload)).data.data,
  archivePackage: async (id) => (await api.post(`/packages/${id}/archive`)).data.data,
  restorePackage: async (id) => (await api.post(`/packages/${id}/restore`)).data.data,
  deletePackage: async (id) => (await api.delete(`/packages/${id}`)).data.data,

  // Dashboard
  getDashboardSummary: async () => (await api.get('/dashboard/summary')).data.data,
  getDashboardRevenue: async () => (await api.get('/dashboard/revenue')).data.data,
  getRecentActivities: async () => (await api.get('/dashboard/recent-activities')).data.data,
  getUpcomingTrips: async () => (await api.get('/dashboard/upcoming-trips')).data.data,
};
