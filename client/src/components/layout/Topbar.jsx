import { useMemo, useRef, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Database,
  FileSpreadsheet,
  LogOut,
  Menu,
  Plus,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { cn, formatCurrency, getInitials } from '@/lib/utils';

const ROUTE_META = {
  '/': { title: 'Dashboard', section: 'Workspace' },
  '/leads': { title: 'Leads & Enquiries', section: 'Workspace' },
  '/customers': { title: 'Customers', section: 'Workspace' },
  '/tasks': { title: 'Follow-ups & Tasks', section: 'Workspace' },
  '/packages': { title: 'Travel Packages', section: 'Sales & Bookings' },
  '/itineraries': { title: 'Itinerary Builder', section: 'Sales & Bookings' },
  '/quotations': { title: 'Quotations', section: 'Sales & Bookings' },
  '/bookings': { title: 'Bookings', section: 'Sales & Bookings' },
  '/operations': { title: 'Trip Operations', section: 'Operations' },
  '/suppliers': { title: 'Suppliers', section: 'Operations' },
  '/documents': { title: 'Documents & Vouchers', section: 'Operations' },
  '/finance/invoices': { title: 'Invoices', section: 'Finance' },
  '/finance/payments': { title: 'Payments', section: 'Finance' },
  '/finance/expenses': { title: 'Expenses', section: 'Finance' },
  '/reports': { title: 'Reports', section: 'Management' },
  '/employees': { title: 'Employees & Roles', section: 'Management' },
  '/settings': { title: 'Settings', section: 'Management' },
};

function resolveMeta(pathname) {
  if (ROUTE_META[pathname]) return ROUTE_META[pathname];
  if (pathname.startsWith('/customers/')) return { title: 'Customer Profile', section: 'Customers', parentPath: '/customers' };
  if (pathname.startsWith('/packages/')) return { title: 'Package Details', section: 'Travel Packages', parentPath: '/packages' };
  if (pathname.startsWith('/quotations/')) return { title: 'Quotation Preview', section: 'Quotations', parentPath: '/quotations' };
  if (pathname.startsWith('/bookings/')) return { title: 'Booking Details', section: 'Bookings', parentPath: '/bookings' };
  return { title: 'Dashboard', section: 'Workspace' };
}

export function Topbar({ onMenuClick, onQuickAddLead, health }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { leads, customers, bookings, quotations, activities } = useCrm();
  const meta = resolveMeta(pathname);

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    leads
      .filter((l) => l.customerName.toLowerCase().includes(q) || l.destination.toLowerCase().includes(q) || l.ref.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((l) =>
        results.push({ id: l.id, type: 'Lead', label: l.customerName, sub: `${l.ref} · ${l.destination}`, path: '/leads', icon: UserPlus })
      );
    customers
      .filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.phone.includes(q))
      .slice(0, 3)
      .forEach((c) =>
        results.push({ id: c.id, type: 'Customer', label: c.name, sub: `${c.code} · ${c.city}`, path: `/customers/${c.id}`, icon: Users })
      );
    quotations
      .filter((qt) => qt.number.toLowerCase().includes(q) || qt.customerName.toLowerCase().includes(q) || qt.destination.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((qt) =>
        results.push({ id: qt.id, type: 'Quotation', label: qt.number, sub: `${qt.customerName} · ${formatCurrency(qt.totalAmount)}`, path: `/quotations/${qt.id}`, icon: FileSpreadsheet })
      );
    bookings
      .filter((b) => b.ref.toLowerCase().includes(q) || b.customerName.toLowerCase().includes(q) || b.destination.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((b) =>
        results.push({ id: b.id, type: 'Booking', label: b.ref, sub: `${b.customerName} · ${b.destination}`, path: `/bookings/${b.id}`, icon: CalendarCheck2 })
      );
    return results;
  }, [query, leads, customers, quotations, bookings]);

  const dbDot =
    health.dbStatus === 'connected'
      ? 'bg-emerald-500'
      : health.dbStatus === 'unconfigured'
        ? 'bg-amber-500'
        : 'bg-slate-400';

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-white/95 px-4 backdrop-blur lg:px-6">
      {/* Left: Mobile toggle + Title & Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="hidden items-center gap-1 text-[11px] text-muted-foreground sm:flex">
            <span>PV Holidays</span>
            <ChevronRight className="h-3 w-3" />
            {meta.parentPath ? (
              <Link to={meta.parentPath} className="hover:text-foreground">
                {meta.section}
              </Link>
            ) : (
              <span>{meta.section}</span>
            )}
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-foreground">{meta.title}</span>
          </div>
          <p className="truncate text-sm font-semibold text-foreground sm:hidden">{meta.title}</p>
        </div>
      </div>

      {/* Center / Right Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden w-56 md:block lg:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search Arun, Munnar, QT-2026..."
            className="h-8 border-slate-200 bg-slate-50/70 pl-8 text-xs focus-visible:bg-white"
          />
          {searchOpen && query.trim().length > 0 && (
            <div className="absolute right-0 top-10 z-50 w-80 overflow-hidden rounded-lg border border-border bg-white shadow-lg">
              {searchResults.length === 0 ? (
                <p className="px-3.5 py-4 text-center text-xs text-muted-foreground">
                  No matching records for &ldquo;{query}&rdquo;
                </p>
              ) : (
                <ul className="divide-y divide-border py-1">
                  {searchResults.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={`${item.type}-${item.id}`}>
                        <button
                          type="button"
                          onClick={() => {
                            navigate(item.path);
                            setQuery('');
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-slate-50"
                        >
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-foreground">
                              {item.label}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">{item.sub}</p>
                          </div>
                          <Badge variant="neutral" className="text-[10px]">
                            {item.type}
                          </Badge>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Quick Action */}
        <Button size="sm" onClick={onQuickAddLead} className="h-8 gap-1.5 px-2.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Lead</span>
        </Button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative rounded-md p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-foreground"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-10 z-50 w-80 overflow-hidden rounded-lg border border-border bg-white shadow-lg">
              <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                <p className="text-xs font-semibold text-foreground">Recent Activity</p>
                <span className="text-[11px] text-muted-foreground">Live demo</span>
              </div>
              <ul className="max-h-72 divide-y divide-border overflow-y-auto">
                {activities.slice(0, 5).map((act) => (
                  <li key={act.id} className="px-3.5 py-2.5 hover:bg-slate-50">
                    <p className="text-xs font-medium text-foreground">{act.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{act.detail}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{act.time}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="hidden h-5 w-px bg-border sm:block" />

        {/* Profile Menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-2 rounded-md py-1 pl-1 pr-1.5 transition-colors hover:bg-slate-100"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              {getInitials(user?.fullName || 'PV')}
            </div>
            <div className="hidden text-left leading-tight xl:block">
              <p className="text-xs font-medium text-foreground">{user?.fullName || 'Employee'}</p>
              <p className="text-[10px] text-muted-foreground">{user?.primaryRole || 'Member'}</p>
            </div>
            <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground sm:block" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-lg border border-border bg-white shadow-lg">
              <div className="border-b border-border px-3.5 py-2.5">
                <p className="text-xs font-semibold text-foreground">{user?.fullName || 'Employee'}</p>
                <p className="text-[11px] text-muted-foreground">{user?.email || ''}</p>
                <Badge variant="default" className="mt-1.5 text-[10px]">
                  {user?.primaryRole || 'SALES'}
                </Badge>
              </div>
              <div className="border-b border-border px-3.5 py-2">
                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                  <span className={cn('h-1.5 w-1.5 rounded-full', dbDot)} />
                  <Database className="h-3 w-3" />
                  <span>DB: {health.dbStatus}</span>
                </div>
              </div>
              <div className="p-1">
                <Link
                  to="/employees"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-md px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                >
                  Employees &amp; Roles
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-md px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                >
                  Workspace Settings
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    setProfileOpen(false);
                    await logout();
                    navigate('/login', { replace: true });
                  }}
                  className="mt-0.5 flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
