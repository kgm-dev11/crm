import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck2,
  CreditCard,
  FileSpreadsheet,
  Mail,
  MapPin,
  Phone,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/ui/empty-state';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDate, formatDateRange } from '@/lib/utils';

export function CustomerProfilePage() {
  const { customerId } = useParams();
  const { customers, quotations, bookings, payments, activities, addCustomerNote } = useCrm();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');

  const customer = customers.find((c) => c.id === customerId);
  const [noteDraft, setNoteDraft] = useState(customer?.notes || '');

  useEffect(() => {
    setNoteDraft(customer?.notes || '');
  }, [customer?.id, customer?.notes]);

  if (!customer) {
    return (
      <EmptyState
        icon={Users}
        title="Customer not found"
        description="The requested customer profile could not be found."
        action={
          <Link to="/customers">
            <Button variant="outline" size="sm">
              Back to Customers
            </Button>
          </Link>
        }
      />
    );
  }

  const customerQuotations = quotations.filter((q) => q.customerId === customer.id);
  const customerBookings = bookings.filter((b) => b.customerId === customer.id);
  const customerPayments = payments.filter((p) => p.customerId === customer.id);
  const customerActivities = activities.filter((a) => a.customerId === customer.id);

  const totalBooked = customerBookings.reduce((s, b) => s + b.totalAmount, 0);
  const totalPaid = customerPayments.reduce((s, p) => s + p.amount, 0);

  async function saveNotes() {
    try {
      await addCustomerNote(customer.id, noteDraft);
      toast({ title: 'Notes saved', description: `Updated notes for ${customer.name}.` });
    } catch (err) {
      toast({
        title: 'Failed to save notes',
        description: err.friendlyMessage || 'Please try again.',
        variant: 'error',
      });
    }
  }

  return (
    <div className="space-y-5">
      <div className="mb-1">
        <Link
          to="/customers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </Link>
      </div>

      <PageHeader
        title={customer.name}
        description={`${customer.code} · Customer since ${formatDate(customer.createdAt)}`}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/quotations">
              <Button variant="outline" size="sm">
                View Quotations
              </Button>
            </Link>
            <Link to="/itineraries">
              <Button size="sm">Open Itinerary Builder</Button>
            </Link>
          </div>
        }
      />

      {/* Profile Header Summary */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase text-muted-foreground">Phone</p>
              <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {customer.phone}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase text-muted-foreground">Email</p>
              <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {customer.email || '—'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase text-muted-foreground">Location</p>
              <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {customer.city}
                {customer.state ? `, ${customer.state}` : ''}
              </p>
            </div>
            <div className="sm:col-span-3">
              <p className="text-[11px] font-medium uppercase text-muted-foreground">Preferences</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                {customer.preferences || 'No specific preferences recorded.'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid grid-cols-2 gap-4 p-5">
            <div>
              <p className="text-[11px] uppercase text-muted-foreground">Total Booked</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                {formatCurrency(totalBooked)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-muted-foreground">Total Paid</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-600">
                {formatCurrency(totalPaid)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-muted-foreground">Trips / Bookings</p>
              <p className="mt-1 text-lg font-semibold text-foreground">{customerBookings.length}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-muted-foreground">Travellers</p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {customer.travellers.length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview & Travellers', count: customer.travellers.length },
          { id: 'quotations', label: 'Quotations', count: customerQuotations.length },
          { id: 'bookings', label: 'Bookings', count: customerBookings.length },
          { id: 'payments', label: 'Payments', count: customerPayments.length },
          { id: 'notes', label: 'Notes & Timeline' },
        ]}
      />

      {activeTab === 'overview' && (
        <Card>
          <CardHeader>
            <CardTitle>Traveller Information</CardTitle>
            <CardDescription>Registered family members / group travellers</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-5 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Relation</th>
                    <th className="px-4 py-2.5">Age / Gender</th>
                    <th className="px-5 py-2.5 text-right">ID Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customer.travellers.map((t, idx) => (
                    <tr key={`${t.name}-${idx}`}>
                      <td className="px-5 py-3 text-xs font-medium text-foreground">{t.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.relation}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {t.age ? `${t.age} yrs` : '—'} · {t.gender}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <StatusBadge
                          status={t.idProof.includes('Verified') ? 'Verified' : 'Pending'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'quotations' && (
        <Card>
          <CardContent className="p-0">
            {customerQuotations.length === 0 ? (
              <div className="p-6">
                <EmptyState icon={FileSpreadsheet} title="No quotations yet" description="Create a quotation for this customer from the Quotations page." />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-5 py-2.5">Quotation #</th>
                    <th className="px-4 py-2.5">Destination</th>
                    <th className="px-4 py-2.5">Travel Dates</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customerQuotations.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <Link to={`/quotations/${q.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                          {q.number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{q.destination}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateRange(q.travelDate, q.returnDate)}</td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums">{formatCurrency(q.totalAmount)}</td>
                      <td className="px-5 py-3 text-right"><StatusBadge status={q.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'bookings' && (
        <Card>
          <CardContent className="p-0">
            {customerBookings.length === 0 ? (
              <div className="p-6">
                <EmptyState icon={CalendarCheck2} title="No bookings yet" description="Confirmed trips will appear here." />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-5 py-2.5">Booking #</th>
                    <th className="px-4 py-2.5">Destination</th>
                    <th className="px-4 py-2.5">Total</th>
                    <th className="px-4 py-2.5">Balance</th>
                    <th className="px-5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customerBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <Link to={`/bookings/${b.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                          {b.ref}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{b.destination}</td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums">{formatCurrency(b.totalAmount)}</td>
                      <td className="px-4 py-3 text-xs font-medium tabular-nums">{formatCurrency(b.balance)}</td>
                      <td className="px-5 py-3 text-right"><StatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'payments' && (
        <Card>
          <CardContent className="p-0">
            {customerPayments.length === 0 ? (
              <div className="p-6">
                <EmptyState icon={CreditCard} title="No payments recorded" description="Payment history for this customer will appear here." />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-5 py-2.5">Receipt #</th>
                    <th className="px-4 py-2.5">Booking</th>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-5 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customerPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-mono text-xs font-medium text-foreground">{p.receiptNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{p.bookingRef}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{p.method}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(p.date)}</td>
                      <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums text-emerald-600">{formatCurrency(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'notes' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Customer Notes</CardTitle>
              <CardDescription>Internal preferences and follow-up context</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                rows={5}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add customer notes..."
              />
              <Button size="sm" onClick={saveNotes}>
                Save Notes
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity Timeline</CardTitle>
              <CardDescription>Interactions linked to {customer.name}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {customerActivities.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked activities yet.</p>
              ) : (
                customerActivities.map((act) => (
                  <div key={act.id} className="flex gap-2.5">
                    <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    <div>
                      <p className="text-xs font-medium text-foreground">{act.title}</p>
                      <p className="text-[11px] text-muted-foreground">{act.detail}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{act.time}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
