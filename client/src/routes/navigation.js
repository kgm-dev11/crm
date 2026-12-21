import {
  BarChart3,
  Building2,
  CalendarCheck2,
  CheckSquare,
  Compass,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Map,
  Receipt,
  Settings,
  UserPlus,
  Users,
  UserCog,
  Wallet,
} from 'lucide-react';

export const NAVIGATION_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { title: 'Dashboard', path: '/', icon: LayoutDashboard },
      { title: 'Leads & Enquiries', path: '/leads', icon: UserPlus },
      { title: 'Customers', path: '/customers', icon: Users },
      { title: 'Follow-ups & Tasks', path: '/tasks', icon: CheckSquare },
    ],
  },
  {
    label: 'Sales & Bookings',
    items: [
      { title: 'Travel Packages', path: '/packages', icon: Compass },
      { title: 'Itinerary Builder', path: '/itineraries', icon: Map },
      { title: 'Quotations', path: '/quotations', icon: FileSpreadsheet },
      { title: 'Bookings', path: '/bookings', icon: CalendarCheck2 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { title: 'Trip Operations', path: '/operations', icon: FileText },
      { title: 'Suppliers', path: '/suppliers', icon: Building2 },
      { title: 'Documents & Vouchers', path: '/documents', icon: FolderOpen },
    ],
  },
  {
    label: 'Finance',
    items: [
      { title: 'Invoices', path: '/finance/invoices', icon: Receipt },
      { title: 'Payments', path: '/finance/payments', icon: CreditCard },
      { title: 'Expenses', path: '/finance/expenses', icon: Wallet },
    ],
  },
  {
    label: 'Management',
    items: [
      { title: 'Reports', path: '/reports', icon: BarChart3 },
      { title: 'Employees & Roles', path: '/employees', icon: UserCog },
      { title: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];
