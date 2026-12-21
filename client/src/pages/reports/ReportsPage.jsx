import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCrm } from '@/context/CrmContext';
import { formatCurrency } from '@/lib/utils';

export function ReportsPage() {
  const { leads, bookings, payments, expenses, employees, monthlyTrends } = useCrm();

  const totalRevenue = payments.reduce((s, p) => s + p.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const netMargin = totalRevenue - totalExpenses;
  const conversionRate =
    leads.length > 0
      ? Math.round((leads.filter((l) => l.status === 'Converted').length / leads.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Sales conversion, revenue vs. expenses, and employee performance snapshots."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Lead Conversion Rate</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{conversionRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Verified Revenue</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">
              {formatCurrency(totalRevenue)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Logged Expenses</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {formatCurrency(totalExpenses)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Net Collected Cashflow</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-primary">
              {formatCurrency(netMargin)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>6-Month Revenue Performance</CardTitle>
          <CardDescription>Historical revenue figures in INR</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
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
                <Tooltip formatter={(val) => [formatCurrency(val), 'Revenue']} />
                <Bar dataKey="revenue" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Employee Sales Performance</CardTitle>
          <CardDescription>Active leads &amp; confirmed bookings by consultant</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                  <th className="px-5 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Assigned Leads</th>
                  <th className="px-4 py-2.5">Bookings</th>
                  <th className="px-5 py-2.5 text-right">Booking Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {employees
                  .filter((e) => e.department === 'Sales')
                  .map((emp) => {
                    const empLeads = leads.filter((l) => l.assignedTo === emp.id).length;
                    const empBookings = bookings.filter((b) => b.assignedTo === emp.id);
                    const value = empBookings.reduce((s, b) => s + b.totalAmount, 0);
                    return (
                      <tr key={emp.id}>
                        <td className="px-5 py-3 text-xs font-medium text-foreground">{emp.name}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{emp.role}</td>
                        <td className="px-4 py-3 text-xs tabular-nums">{empLeads}</td>
                        <td className="px-4 py-3 text-xs tabular-nums">{empBookings.length}</td>
                        <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums">
                          {formatCurrency(value)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
