import { useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  Clock,
  CreditCard,
  IndianRupee,
  PlaneTakeoff,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useCrm } from '@/context/CrmContext';
import { formatCurrency, formatDateRange, formatShortDate } from '@/lib/utils';

export function DashboardPage() {
  const { openQuickLead } = useOutletContext();
  const {
    apiConnected,
    dashboardSummary,
    dashboardRevenue,
    upcomingTripsLive,
    leads,
    customers,
    quotations,
    bookings,
    payments,
    tasks,
    activities,
    monthlyTrends,
    popularDestinations,
    getEmployeeName,
  } = useCrm();

  const arunCustomer = customers.find((c) => c.code === 'PVC-2026-0041') || customers[0];
  const arunQuotation = quotations.find((q) => q.number === 'QT-2026-0301') || quotations[0];
  const arunBooking = bookings.find((b) => b.ref === 'PVB-2026-0181') || bookings[0];

  const metrics = useMemo(() => {
    if (apiConnected && dashboardSummary) {
      return dashboardSummary;
    }
    const activeEnquiries = leads.filter(
      (l) => !['Converted', 'Lost'].includes(l.status)
    ).length;
    const confirmedBookings = bookings.filter((b) =>
      ['Confirmed', 'In Progress', 'Completed'].includes(b.status)
    ).length;
    const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);
    const pendingPayments = bookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => sum + b.balance, 0);

    return {
      totalLeads: leads.length,
      activeEnquiries,
      confirmedBookings,
      totalRevenue,
      pendingPayments,
    };
  }, [apiConnected, dashboardSummary, leads, bookings, payments]);

  const funnelData = useMemo(() => {
    if (apiConnected && dashboardSummary?.funnel) {
      return dashboardSummary.funnel;
    }
    const groups = [
      { stage: 'New', count: leads.filter((l) => l.status === 'New').length },
      { stage: 'Contacted', count: leads.filter((l) => l.status === 'Contacted').length },
      { stage: 'Qualified', count: leads.filter((l) => ['Qualified', 'Quotation Pending'].includes(l.status)).length },
      { stage: 'Quoted', count: leads.filter((l) => ['Quotation Sent', 'Negotiation'].includes(l.status)).length },
      { stage: 'Converted', count: leads.filter((l) => l.status === 'Converted').length },
    ];
    return groups;
  }, [apiConnected, dashboardSummary, leads]);

  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'Completed').slice(0, 4),
    [tasks]
  );

  const upcomingTrips = useMemo(() => {
    if (apiConnected && upcomingTripsLive) {
      return upcomingTripsLive.slice(0, 4);
    }
    return bookings
      .filter((b) => ['Confirmed', 'In Progress', 'Pending'].includes(b.status))
      .slice(0, 4);
  }, [apiConnected, upcomingTripsLive, bookings]);

  const activeDestinations =
    apiConnected && dashboardRevenue?.popularDestinations?.length
      ? dashboardRevenue.popularDestinations
      : popularDestinations;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Real-time overview of enquiries, bookings, revenue, and trip operations across PV Holidays & Trips."
        actions={
          <>
            <Badge variant={apiConnected ? 'success' : 'neutral'} className="hidden px-2.5 py-1 sm:inline-flex">
              {apiConnected ? 'Live Neon PostgreSQL' : 'Demo Preview Mode'}
            </Badge>
            <Button size="sm" onClick={openQuickLead}>
              <Plus className="h-3.5 w-3.5" />
              New Enquiry
            </Button>
          </>
        }
      />

      {/* Demo Journey Quick Link Strip */}
      <Card className="border-blue-200/80 bg-blue-50/40">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="text-[10px]">
                Featured Demo Journey
              </Badge>
              <span className="text-xs font-semibold text-foreground">
                Arun Kumar · Munnar (4D / 3N · 4 Travellers)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              WhatsApp enquiry → Quotation QT-2026-0301 ({formatCurrency(48000)}) → Booking
              PVB-2026-0181 → Advance {formatCurrency(15000)} paid · Balance{' '}
              {formatCurrency(33000)}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {arunCustomer && (
              <Link to={`/customers/${arunCustomer.id}`}>
                <Button variant="outline" size="sm" className="h-7 text-xs">
                  Customer
                </Button>
              </Link>
            )}
            <Link to="/itineraries">
              <Button variant="outline" size="sm" className="h-7 text-xs">
                Itinerary
              </Button>
            </Link>
            {arunQuotation && (
              <Link to={`/quotations/${arunQuotation.id}`}>
                <Button variant="outline" size="sm" className="h-7 text-xs">
                  Quotation
                </Button>
              </Link>
            )}
            {arunBooking && (
              <Link to={`/bookings/${arunBooking.id}`}>
                <Button size="sm" className="h-7 gap-1 text-xs">
                  Booking
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 5 KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total Leads"
          value={metrics.totalLeads}
          change="+12.4%"
          trend="up"
          subtext="all pipeline stages"
          icon={Users}
        />
        <StatCard
          label="Active Enquiries"
          value={metrics.activeEnquiries}
          change="In progress"
          trend="neutral"
          subtext="awaiting closure"
          icon={UserPlus}
        />
        <StatCard
          label="Confirmed Bookings"
          value={metrics.confirmedBookings}
          change="Active"
          trend="up"
          subtext="confirmed & ongoing"
          icon={CalendarCheck2}
        />
        <StatCard
          label="Total Revenue"
          value={metrics.totalRevenue}
          isCurrency
          change="+18.2%"
          trend="up"
          subtext="verified payments"
          icon={IndianRupee}
        />
        <StatCard
          label="Pending Payments"
          value={metrics.pendingPayments}
          isCurrency
          change="Receivable"
          trend="warning"
          subtext="open booking balances"
          icon={CreditCard}
        />
      </section>

      {/* Charts Row 1: Monthly Booking Trends & Monthly Revenue */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Booking Trends</CardTitle>
            <CardDescription>Confirmed trips booked across the last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrends} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="bookingsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [`${val} bookings`, 'Bookings']}
                  />
                  <Area
                    type="monotone"
                    dataKey="bookings"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#bookingsFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue</CardTitle>
            <CardDescription>Total collections in INR (₹) by month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrends} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [formatCurrency(val), 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Charts Row 2: Lead Conversion Funnel & Popular Destinations */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Lead Conversion Funnel</CardTitle>
            <CardDescription>Live distribution across current CRM leads</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={funnelData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    width={78}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [`${val} leads`, 'Count']}
                  />
                  <Bar dataKey="count" fill="#3B82F6" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Popular Destinations</CardTitle>
            <CardDescription>Top-performing domestic and international packages</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeDestinations}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={106}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [`${val} bookings`, 'Total']}
                  />
                  <Bar dataKey="bookings" fill="#0F172A" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Lists Row: Recent Enquiries & Pending Follow-ups */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Enquiries</CardTitle>
              <CardDescription>Latest incoming customer leads</CardDescription>
            </div>
            <Link to="/leads" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Destination</th>
                    <th className="px-4 py-2.5">Budget</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Owner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {leads.slice(0, 5).map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <p className="text-xs font-medium text-foreground">{lead.customerName}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {lead.ref} · {lead.source}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{lead.destination}</td>
                      <td className="px-4 py-3 text-xs font-medium tabular-nums text-foreground">
                        {formatCurrency(lead.budget)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={lead.status} />
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-600">
                        {getEmployeeName(lead.assignedTo).split(' ')[0]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Pending Follow-ups</CardTitle>
              <CardDescription>Open reminders &amp; tasks</CardDescription>
            </div>
            <Link to="/tasks" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-md border border-border bg-slate-50/50 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium leading-snug text-foreground">{task.title}</p>
                  <StatusBadge status={task.status === 'Overdue' ? 'Overdue' : task.priority} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Due {formatShortDate(task.dueDate)}
                  </span>
                  <span>{getEmployeeName(task.assignedTo).split(' ')[0]}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Bottom Row: Upcoming Trips & Activity Timeline */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <PlaneTakeoff className="h-4 w-4 text-primary" />
                Upcoming Trips &amp; Recent Bookings
              </CardTitle>
              <CardDescription>Confirmed departures and remaining balance status</CardDescription>
            </div>
            <Link to="/bookings" className="text-xs font-medium text-primary hover:underline">
              All bookings
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2.5">Booking</th>
                    <th className="px-4 py-2.5">Destination</th>
                    <th className="px-4 py-2.5">Travel Dates</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {upcomingTrips.map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <Link
                          to={`/bookings/${bk.id}`}
                          className="text-xs font-medium text-foreground hover:text-primary"
                        >
                          {bk.customerName}
                        </Link>
                        <p className="font-mono text-[11px] text-muted-foreground">{bk.ref}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{bk.destination}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {formatDateRange(bk.travelDate, bk.returnDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={bk.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-xs font-medium tabular-nums">
                        {bk.balance === 0 ? (
                          <span className="text-emerald-600">Paid</span>
                        ) : (
                          formatCurrency(bk.balance)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest CRM updates across teams</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {activities.slice(0, 5).map((act) => (
              <div key={act.id} className="flex gap-2.5">
                <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary/80" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground">{act.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {act.detail}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{act.time}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
