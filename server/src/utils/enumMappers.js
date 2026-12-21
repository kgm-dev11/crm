export const LEAD_STATUS_TO_LABEL = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Qualified',
  QUOTATION_PENDING: 'Quotation Pending',
  QUOTATION_SENT: 'Quotation Sent',
  NEGOTIATION: 'Negotiation',
  CONVERTED: 'Converted',
  LOST: 'Lost',
};

export const LABEL_TO_LEAD_STATUS = Object.fromEntries(
  Object.entries(LEAD_STATUS_TO_LABEL).map(([k, v]) => [v.toLowerCase(), k])
);

export const TASK_TYPE_TO_LABEL = {
  CALL: 'Call',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  MEETING: 'Meeting',
  PAYMENT_FOLLOW_UP: 'Payment Follow-up',
  SUPPLIER: 'Supplier',
  INTERNAL: 'Internal',
};

export const LABEL_TO_TASK_TYPE = Object.fromEntries(
  Object.entries(TASK_TYPE_TO_LABEL).map(([k, v]) => [v.toLowerCase(), k])
);

export const TASK_STATUS_TO_LABEL = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  OVERDUE: 'Overdue',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const LABEL_TO_TASK_STATUS = Object.fromEntries(
  Object.entries(TASK_STATUS_TO_LABEL).map(([k, v]) => [v.toLowerCase(), k])
);

export const TASK_PRIORITY_TO_LABEL = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const LABEL_TO_TASK_PRIORITY = Object.fromEntries(
  Object.entries(TASK_PRIORITY_TO_LABEL).map(([k, v]) => [v.toLowerCase(), k])
);

export const PACKAGE_STATUS_TO_LABEL = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  ARCHIVED: 'Archived',
};

export const LABEL_TO_PACKAGE_STATUS = Object.fromEntries(
  Object.entries(PACKAGE_STATUS_TO_LABEL).map(([k, v]) => [v.toLowerCase(), k])
);

export const BOOKING_STATUS_TO_LABEL = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const QUOTATION_STATUS_TO_LABEL = {
  DRAFT: 'Draft',
  SENT: 'Sent',
  VIEWED: 'Viewed',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
};

export const LABEL_TO_QUOTATION_STATUS = Object.fromEntries(
  Object.entries(QUOTATION_STATUS_TO_LABEL).map(([k, v]) => [v.toLowerCase(), k])
);

export function normalizeEnumInput(raw, labelMap, fallback) {
  if (!raw) return fallback;
  const upper = String(raw).trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (Object.values(labelMap).includes(upper)) return upper;
  return labelMap[String(raw).trim().toLowerCase()] || fallback;
}

export function decimalToNumber(val) {
  if (val === null || val === undefined) return 0;
  return Number(val.toString());
}

export function dateToIsoDate(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  return val.toISOString().slice(0, 10);
}
