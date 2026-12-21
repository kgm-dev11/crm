import { Badge } from '@/components/ui/badge';

const STATUS_STYLE_MAP = {
  // Lead statuses
  New: 'default',
  Contacted: 'neutral',
  Qualified: 'default',
  'Quotation Pending': 'warning',
  'Quotation Sent': 'warning',
  Negotiation: 'warning',
  Converted: 'success',
  Lost: 'danger',

  // Quotation statuses
  Draft: 'neutral',
  Sent: 'default',
  Viewed: 'warning',
  Approved: 'success',
  Rejected: 'danger',
  Expired: 'neutral',

  // Booking statuses
  Pending: 'warning',
  Confirmed: 'default',
  'In Progress': 'warning',
  Completed: 'success',
  Cancelled: 'danger',

  // Tasks & Priorities
  High: 'danger',
  Urgent: 'danger',
  Medium: 'warning',
  Low: 'neutral',
  Overdue: 'danger',

  // Payments / Invoices
  Paid: 'success',
  'Partially Paid': 'warning',
  Unpaid: 'danger',
  Issued: 'default',
  Verified: 'success',
  Recorded: 'default',
  Refunded: 'danger',

  // Suppliers / Packages / Ops
  Active: 'success',
  Inactive: 'neutral',
  Ready: 'success',
  'Action Needed': 'warning',
  Requested: 'warning',
};

export function StatusBadge({ status, className }) {
  const variant = STATUS_STYLE_MAP[status] || 'neutral';
  return (
    <Badge variant={variant} className={className}>
      {status}
    </Badge>
  );
}
