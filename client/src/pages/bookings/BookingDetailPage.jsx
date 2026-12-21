import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  Truck,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useCrm } from '@/context/CrmContext';
import { formatCurrency, formatDate, formatDateRange } from '@/lib/utils';

export function BookingDetailPage() {
  const { bookingId } = useParams();
  const { bookings, customers, quotations, payments, operations, getEmployeeName } = useCrm();
  const booking = bookings.find((b) => b.id === bookingId);

  if (!booking) {
    return (
      <EmptyState
        icon={CalendarCheck2}
        title="Booking not found"
        description="The requested booking record could not be located."
        action={
          <Link to="/bookings">
            <Button variant="outline" size="sm">
              Back to Bookings
            </Button>
          </Link>
        }
      />
    );
  }

  const customer = customers.find((c) => c.id === booking.customerId);
  const quotation = quotations.find((q) => q.id === booking.quotationId);
  const bookingPayments = payments.filter((p) => p.bookingId === booking.id);
  const ops = operations.find((o) => o.bookingId === booking.id);

  const opsDone = ops ? ops.checklist.filter((i) => i.done).length : 0;
  const opsTotal = ops ? ops.checklist.length : 0;

  return (
    <div className="space-y-5">
      <Link
        to="/bookings"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Bookings
      </Link>

      <PageHeader
        title={`${booking.ref} · ${booking.customerName}`}
        description={`${booking.destination} · ${formatDateRange(booking.travelDate, booking.returnDate)} · ${booking.travellers} travellers`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={booking.status} />
            {quotation && (
              <Link to={`/quotations/${quotation.id}`}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  View Quotation
                </Button>
              </Link>
            )}
            <Link to="/finance/payments">
              <Button size="sm" className="gap-1.5">
                <CreditCard className="h-3.5 w-3.5" />
                Record Payment
              </Button>
            </Link>
          </div>
        }
      />

      {/* Financial Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Booking Amount</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {formatCurrency(booking.totalAmount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Advance / Paid</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">
              {formatCurrency(booking.advancePaid)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Remaining Balance</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-600">
              {formatCurrency(booking.balance)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Customer & Quotation Info */}
        <Card>
          <CardHeader>
            <CardTitle>Linked Customer</CardTitle>
            <CardDescription>Owner: {getEmployeeName(booking.assignedTo)}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {customer ? (
              <>
                <div>
                  <p className="font-semibold text-foreground">{customer.name}</p>
                  <p className="text-muted-foreground">{customer.code}</p>
                </div>
                <p className="text-slate-600">{customer.phone}</p>
                <p className="text-slate-600">{customer.email}</p>
                <p className="text-slate-600">
                  {customer.city}
                  {customer.state ? `, ${customer.state}` : ''}
                </p>
                <Link
                  to={`/customers/${customer.id}`}
                  className="inline-flex items-center gap-1 pt-1 font-medium text-primary hover:underline"
                >
                  Open customer profile
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </>
            ) : (
              <p className="text-muted-foreground">{booking.customerName}</p>
            )}
          </CardContent>
        </Card>

        {/* Payment History */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>Immutable individual transaction records</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {bookingPayments.length === 0 ? (
              <p className="px-5 pb-5 text-xs text-muted-foreground">No payments recorded yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-5 py-2.5">Receipt #</th>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Reference</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-5 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bookingPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-mono text-xs font-medium">{p.receiptNumber}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{p.method}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{p.reference}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(p.date)}</td>
                      <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums text-emerald-600">
                        {formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Operations Snapshot */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" />
              Operations &amp; Travel Readiness
            </CardTitle>
            <CardDescription>
              {ops ? `${opsDone} of ${opsTotal} checklist items completed` : 'No operational record attached yet'}
            </CardDescription>
          </div>
          <Link to="/operations">
            <Button variant="outline" size="sm">
              Open Operations Board
            </Button>
          </Link>
        </CardHeader>
        {ops && (
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-border bg-slate-50/60 p-3 text-xs">
              <p className="text-[10px] uppercase text-muted-foreground">Hotel</p>
              <p className="mt-1 font-semibold text-foreground">{ops.hotelName}</p>
              <p className="mt-0.5 text-muted-foreground">#{ops.hotelConfirmationNo}</p>
            </div>
            <div className="rounded-md border border-border bg-slate-50/60 p-3 text-xs">
              <p className="text-[10px] uppercase text-muted-foreground">Vehicle &amp; Driver</p>
              <p className="mt-1 font-semibold text-foreground">{ops.driverName}</p>
              <p className="mt-0.5 text-muted-foreground">{ops.transportVehicle}</p>
            </div>
            <div className="rounded-md border border-border bg-slate-50/60 p-3 text-xs">
              <p className="text-[10px] uppercase text-muted-foreground">Pickup</p>
              <p className="mt-1 font-medium text-foreground">{ops.pickupInfo}</p>
            </div>
            <div className="rounded-md border border-border bg-slate-50/60 p-3 text-xs">
              <p className="text-[10px] uppercase text-muted-foreground">Checklist Status</p>
              <p className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {Math.round((opsDone / opsTotal) * 100)}% Ready
              </p>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
