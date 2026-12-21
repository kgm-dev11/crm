// =========================================================================
// PV Holidays & Trips CRM — Phase 6A Canonical Roles & Permission Matrix
// =========================================================================

export const ROLES = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  SALES: 'SALES',
  OPERATIONS: 'OPERATIONS',
  ACCOUNTS: 'ACCOUNTS',
};

// Map legacy seeded role names (Phase 3) to canonical Phase 6A role codes
// without deleting or breaking existing UserRoleAssignment records.
export const ROLE_NAME_ALIAS = {
  OWNER: ROLES.OWNER,
  Owner: ROLES.OWNER,
  ADMIN: ROLES.ADMIN,
  Administrator: ROLES.ADMIN,
  SALES: ROLES.SALES,
  'Sales Manager': ROLES.SALES,
  'Travel Consultant': ROLES.SALES,
  OPERATIONS: ROLES.OPERATIONS,
  'Operations Lead': ROLES.OPERATIONS,
  ACCOUNTS: ROLES.ACCOUNTS,
  'Finance Executive': ROLES.ACCOUNTS,
};

export const PERMISSIONS = [
  // Dashboard & Reports
  { code: 'dashboard.view', module: 'dashboard', description: 'View dashboard overview metrics' },
  { code: 'report.view_sales', module: 'reports', description: 'View sales & lead reports' },
  { code: 'report.view_finance', module: 'reports', description: 'View revenue, profit & financial reports' },

  // Leads
  { code: 'lead.view', module: 'leads', description: 'View leads and enquiries' },
  { code: 'lead.create', module: 'leads', description: 'Create new leads' },
  { code: 'lead.edit', module: 'leads', description: 'Edit lead details and status' },
  { code: 'lead.delete', module: 'leads', description: 'Delete leads' },
  { code: 'lead.convert', module: 'leads', description: 'Convert leads into customers and trips' },

  // Customers & Travellers
  { code: 'customer.view', module: 'customers', description: 'View customer profiles and history' },
  { code: 'customer.create', module: 'customers', description: 'Create customer profiles' },
  { code: 'customer.edit', module: 'customers', description: 'Edit customer profiles' },
  { code: 'customer.archive', module: 'customers', description: 'Archive and restore customer profiles' },
  { code: 'customer.delete', module: 'customers', description: 'Permanently delete unused customer profiles' },

  // Trips, Packages & Itineraries
  { code: 'trip.view', module: 'trips', description: 'View trips' },
  { code: 'trip.create', module: 'trips', description: 'Create trips' },
  { code: 'trip.edit', module: 'trips', description: 'Edit trips' },
  { code: 'itinerary.view', module: 'itineraries', description: 'View itineraries' },
  { code: 'itinerary.create', module: 'itineraries', description: 'Create itineraries' },
  { code: 'itinerary.edit', module: 'itineraries', description: 'Edit itineraries' },
  { code: 'package.view', module: 'packages', description: 'View travel packages' },
  { code: 'package.manage', module: 'packages', description: 'Create and edit travel packages' },
  { code: 'package.archive', module: 'packages', description: 'Archive and restore travel packages' },
  { code: 'package.delete', module: 'packages', description: 'Permanently delete unused travel packages' },

  // Tasks & Follow-ups
  { code: 'task.view', module: 'tasks', description: 'View tasks and follow-ups' },
  { code: 'task.manage', module: 'tasks', description: 'Create, edit and complete tasks' },

  // Fine-grained Quotation Permissions (Phase 6A Section 6)
  { code: 'quotation.view', module: 'quotations', description: 'View customer-facing quotation details' },
  { code: 'quotation.create', module: 'quotations', description: 'Create single and 3-option quotations' },
  { code: 'quotation.edit_draft', module: 'quotations', description: 'Edit draft quotations' },
  { code: 'quotation.revise', module: 'quotations', description: 'Create revisions of sent/viewed quotations' },
  { code: 'quotation.approve', module: 'quotations', description: 'Approve quotations for booking conversion' },
  { code: 'quotation.convert_booking', module: 'quotations', description: 'Convert approved quotations into bookings' },
  { code: 'quotation.duplicate', module: 'quotations', description: 'Duplicate quotations and comparison groups' },
  { code: 'quotation.view_internal_cost', module: 'quotations', description: 'View internal supplier purchase costs' },
  { code: 'quotation.view_profit', module: 'quotations', description: 'View internal markup, margin and profit' },
  { code: 'quotation.download_pdf', module: 'quotations', description: 'Download customer-safe quotation PDFs' },
  { code: 'quotation.archive', module: 'quotations', description: 'Archive and restore quotations' },
  { code: 'quotation.delete', module: 'quotations', description: 'Permanently delete unconverted draft quotations' },

  // Bookings & Operations
  { code: 'booking.view', module: 'bookings', description: 'View bookings' },
  { code: 'booking.update_status', module: 'bookings', description: 'Update booking status' },
  { code: 'operation.view', module: 'operations', description: 'View trip operations dashboard' },
  { code: 'operation.manage', module: 'operations', description: 'Manage hotels, vehicles, and checklists' },

  // Suppliers
  { code: 'supplier.view', module: 'suppliers', description: 'View suppliers' },
  { code: 'supplier.manage', module: 'suppliers', description: 'Create and edit suppliers' },

  // Finance (Payments, Invoices, Expenses)
  { code: 'payment.view', module: 'finance', description: 'View payments and receipts' },
  { code: 'payment.record', module: 'finance', description: 'Record customer payments' },
  { code: 'invoice.view', module: 'finance', description: 'View invoices' },
  { code: 'invoice.manage', module: 'finance', description: 'Create and manage invoices' },
  { code: 'expense.view', module: 'finance', description: 'View expenses' },
  { code: 'expense.manage', module: 'finance', description: 'Record and manage expenses' },

  // Administration
  { code: 'employee.view', module: 'employees', description: 'View employees directory' },
  { code: 'employee.manage', module: 'employees', description: 'Create, activate/deactivate and assign roles' },
  { code: 'employee.manage_owner', module: 'employees', description: 'Manage OWNER accounts and full permissions' },
  { code: 'settings.manage', module: 'settings', description: 'Manage system settings' },
  { code: 'audit.view', module: 'audit', description: 'View security and business audit logs' },
];

export const ALL_PERMISSION_CODES = PERMISSIONS.map((p) => p.code);

export const ROLE_PERMISSION_MATRIX = {
  [ROLES.OWNER]: ALL_PERMISSION_CODES,

  [ROLES.ADMIN]: ALL_PERMISSION_CODES.filter((code) => code !== 'employee.manage_owner'),

  [ROLES.SALES]: [
    'dashboard.view',
    'report.view_sales',
    'lead.view',
    'lead.create',
    'lead.edit',
    'lead.convert',
    'customer.view',
    'customer.create',
    'customer.edit',
    'trip.view',
    'trip.create',
    'trip.edit',
    'itinerary.view',
    'itinerary.create',
    'itinerary.edit',
    'package.view',
    'task.view',
    'task.manage',
    // Quotations: NO view_internal_cost, NO view_profit, NO approve, NO convert_booking
    'quotation.view',
    'quotation.create',
    'quotation.edit_draft',
    'quotation.revise',
    'quotation.duplicate',
    'quotation.download_pdf',
    'booking.view',
    'employee.view',
  ],

  [ROLES.OPERATIONS]: [
    'dashboard.view',
    'customer.view',
    'trip.view',
    'itinerary.view',
    'package.view',
    'task.view',
    'task.manage',
    'quotation.view',
    'quotation.download_pdf',
    'booking.view',
    'booking.update_status',
    'operation.view',
    'operation.manage',
    'supplier.view',
    'supplier.manage',
    'employee.view',
  ],

  [ROLES.ACCOUNTS]: [
    'dashboard.view',
    'report.view_finance',
    'customer.view',
    'trip.view',
    'quotation.view',
    'quotation.view_internal_cost',
    'quotation.view_profit',
    'quotation.download_pdf',
    'booking.view',
    'payment.view',
    'payment.record',
    'invoice.view',
    'invoice.manage',
    'expense.view',
    'expense.manage',
    'supplier.view',
    'employee.view',
  ],
};

export function resolveCanonicalRole(roleName) {
  return ROLE_NAME_ALIAS[roleName] || null;
}

export function getPermissionsForRoles(roleNames = []) {
  const permSet = new Set();
  for (const name of roleNames) {
    const canonical = resolveCanonicalRole(name);
    if (!canonical) continue;
    const list = ROLE_PERMISSION_MATRIX[canonical] || [];
    for (const code of list) permSet.add(code);
  }
  return Array.from(permSet);
}
