import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Search } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { BOOKING_STATUSES } from '@/data/seedData';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDateRange } from '@/lib/utils';

export function BookingsPage() {
  const { bookings, updateBookingStatus } = useCrm();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.ref.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.destination.toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bookings"
        description="Manage confirmed reservations, advance payments, remaining balances, and trip lifecycle statuses."
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search booking #, customer, destination..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
            <option value="All">All Statuses</option>
            {BOOKING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Booking #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Destination &amp; Pax</th>
                  <th className="px-4 py-3">Travel Dates</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Advance Paid</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link
                        to={`/bookings/${b.id}`}
                        className="font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        {b.ref}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      <Link to={`/customers/${b.customerId}`} className="hover:text-primary">
                        {b.customerName}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-800">{b.destination}</p>
                      <p className="text-[11px] text-muted-foreground">{b.travellers} travellers</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDateRange(b.travelDate, b.returnDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums">
                      {formatCurrency(b.totalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium tabular-nums text-emerald-700">
                      {formatCurrency(b.advancePaid)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium tabular-nums">
                      {b.balance === 0 ? (
                        <span className="text-emerald-600">Settled</span>
                      ) : (
                        <span className="text-amber-700">{formatCurrency(b.balance)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={b.status}
                        onChange={async (e) => {
                          const nextStatus = e.target.value;
                          try {
                            await updateBookingStatus(b.id, nextStatus);
                            toast({
                              title: 'Booking status updated',
                              description: `${b.ref} marked as ${nextStatus}.`,
                            });
                          } catch (err) {
                            toast({
                              title: 'Failed to update booking status',
                              description: err.friendlyMessage || 'Please try again.',
                              variant: 'error',
                            });
                          }
                        }}
                        className="h-7 rounded-md border border-border bg-white px-2 text-xs font-medium text-slate-700 focus:border-primary focus:outline-none"
                      >
                        {BOOKING_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/bookings/${b.id}`}>
                        <Button variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-xs">
                          <Eye className="h-3 w-3" />
                          View
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
