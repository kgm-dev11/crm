// Demonstration data for the initial Dashboard shell.
// Replace with live API calls once individual CRM modules are connected to Neon PostgreSQL.

export const DASHBOARD_KPIS = [
  {
    id: 'total-leads',
    label: 'Total Leads',
    value: '148',
    change: '+12.4%',
    trend: 'up',
    subtext: 'vs. last month',
  },
  {
    id: 'new-enquiries',
    label: 'New Enquiries',
    value: '24',
    change: '8 unassigned',
    trend: 'neutral',
    subtext: 'this week',
  },
  {
    id: 'confirmed-bookings',
    label: 'Confirmed Bookings',
    value: '36',
    change: '+6',
    trend: 'up',
    subtext: 'active this quarter',
  },
  {
    id: 'upcoming-trips',
    label: 'Upcoming Trips',
    value: '11',
    change: '4 departing soon',
    trend: 'neutral',
    subtext: 'next 14 days',
  },
  {
    id: 'revenue',
    label: 'Revenue (MTD)',
    value: 1845000,
    isCurrency: true,
    change: '+18.2%',
    trend: 'up',
    subtext: 'vs. last month',
  },
  {
    id: 'pending-payments',
    label: 'Pending Payments',
    value: 412500,
    isCurrency: true,
    change: '7 invoices due',
    trend: 'warning',
    subtext: 'balance receivable',
  },
];

export const FOLLOW_UP_REMINDERS = [
  {
    id: 'fu-1',
    leadRef: 'LD-2026-0412',
    customer: 'Ananya Sharma',
    destination: 'Kerala Backwaters (5N/6D)',
    dueLabel: 'Today, 4:00 PM',
    priority: 'High',
    channel: 'WhatsApp',
    assignee: 'Karthik R.',
  },
  {
    id: 'fu-2',
    leadRef: 'LD-2026-0409',
    customer: 'Rajesh & Family',
    destination: 'Dubai Family Escape (4N/5D)',
    dueLabel: 'Today, 5:30 PM',
    priority: 'Medium',
    channel: 'Call',
    assignee: 'Meera S.',
  },
  {
    id: 'fu-3',
    leadRef: 'LD-2026-0403',
    customer: 'Vikram Menon',
    destination: 'Singapore & Bintan (6N/7D)',
    dueLabel: 'Tomorrow, 11:00 AM',
    priority: 'Medium',
    channel: 'Email',
    assignee: 'Karthik R.',
  },
  {
    id: 'fu-4',
    leadRef: 'LD-2026-0398',
    customer: 'Priya Nair',
    destination: 'Kashmir Valley Retreat (5N/6D)',
    dueLabel: 'Dec 21, 10:30 AM',
    priority: 'Low',
    channel: 'Call',
    assignee: 'Divya P.',
  },
];

export const UPCOMING_TRIPS = [
  {
    id: 'bk-1',
    bookingRef: 'PVB-2026-0184',
    customer: 'Suresh Iyer (4 Adults)',
    destination: 'Munnar & Alleppey',
    dates: 'Dec 22 – Dec 27',
    status: 'Operations Ready',
    balance: 0,
  },
  {
    id: 'bk-2',
    bookingRef: 'PVB-2026-0189',
    customer: 'Neha Kulkarni (2 Adults)',
    destination: 'Bali Honeymoon',
    dates: 'Dec 24 – Dec 30',
    status: 'Confirmed',
    balance: 48000,
  },
  {
    id: 'bk-3',
    bookingRef: 'PVB-2026-0192',
    customer: 'Arjun & Group (8 Adults)',
    destination: 'Goa New Year Special',
    dates: 'Dec 29 – Jan 02',
    status: 'Pending Advance',
    balance: 92000,
  },
  {
    id: 'bk-4',
    bookingRef: 'PVB-2026-0195',
    customer: 'Lakshmi Narayanan (3 Adults, 1 Child)',
    destination: 'Ooty & Coorg',
    dates: 'Jan 03 – Jan 07',
    status: 'Confirmed',
    balance: 18500,
  },
];

export const RECENT_ACTIVITIES = [
  {
    id: 'act-1',
    title: 'Advance payment recorded',
    detail: '₹65,000 received via UPI for PVB-2026-0189 (Neha Kulkarni)',
    time: '18 min ago',
    type: 'payment',
  },
  {
    id: 'act-2',
    title: 'Quotation sent for approval',
    detail: 'QT-2026-0318 (2 options) emailed to Ananya Sharma — Kerala',
    time: '1 hour ago',
    type: 'quotation',
  },
  {
    id: 'act-3',
    title: 'Hotel reservation confirmed',
    detail: 'Confirmation #CGH-88412 received from Coconut Lagoon, Kumarakom',
    time: '2 hours ago',
    type: 'operations',
  },
  {
    id: 'act-4',
    title: 'New WhatsApp enquiry',
    detail: 'LD-2026-0415 — Thailand Group Tour (6 Adults, Feb 2027)',
    time: '3 hours ago',
    type: 'lead',
  },
];

export const PIPELINE_STAGES = [
  { stage: 'New Enquiries', count: 24, percentage: 100 },
  { stage: 'Qualified & Planning', count: 19, percentage: 79 },
  { stage: 'Quotation Sent', count: 14, percentage: 58 },
  { stage: 'Negotiation', count: 8, percentage: 33 },
  { stage: 'Converted Bookings', count: 6, percentage: 25 },
];
