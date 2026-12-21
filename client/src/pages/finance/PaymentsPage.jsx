import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Printer, Receipt, Search } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PAYMENT_METHODS } from '@/data/seedData';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, formatDate } from '@/lib/utils';

export function PaymentsPage() {
  const { apiConnected, payments, bookings, recordPayment } = useCrm();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(false);

  const [form, setForm] = useState({
    bookingId: bookings[0]?.id || '',
    amount: bookings[0]?.balance || 33000,
    method: 'UPI',
    date: '2026-12-19',
    reference: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'All' && p.method !== methodFilter) return false;
      if (!q) return true;
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q) ||
        p.bookingRef.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q)
      );
    });
  }, [payments, search, methodFilter]);

  const totalCollected = payments.reduce((s, p) => s + p.amount, 0);

  async function handleRecord(e) {
    e.preventDefault();
    if (!Number(form.amount) || Number(form.amount) <= 0) return;
    try {
      await recordPayment(form);
      toast({
        title: 'Payment recorded',
        description: `${formatCurrency(form.amount)} via ${form.method} saved to immutable ledger.`,
      });
      setModalOpen(false);
      setForm((p) => ({ ...p, reference: '', notes: '' }));
    } catch (err) {
      toast({
        title: 'Unable to record payment',
        description: err.friendlyMessage || 'Please check the amount and try again.',
        variant: 'error',
      });
    }
  }

  async function openReceipt(payment) {
    if (!apiConnected) {
      toast({
        title: 'Receipt requires live database',
        description: 'Start the backend server to load official payment receipts.',
        variant: 'info',
      });
      return;
    }
    setReceiptLoading(true);
    try {
      const data = await crmApi.getPaymentReceipt(payment.id);
      setReceipt(data);
    } catch (err) {
      toast({
        title: 'Failed to load receipt',
        description: err.friendlyMessage || 'Could not retrieve receipt details.',
        variant: 'error',
      });
    } finally {
      setReceiptLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        description="Immutable transaction ledger recording every advance, milestone, and balance payment in INR."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Record Payment
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Verified Collections</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">
              {formatCurrency(totalCollected)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Transactions</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {payments.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search receipt #, customer, UTR..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="text-xs">
            <option value="All">All Payment Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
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
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Method &amp; Ref</th>
                  <th className="px-4 py-3">Transaction Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-foreground">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      {p.customerName}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/bookings/${p.bookingId}`}
                        className="font-mono text-xs text-primary hover:underline"
                      >
                        {p.bookingRef}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-800">{p.method}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{p.reference}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(p.date)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold tabular-nums text-emerald-600">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs"
                        disabled={receiptLoading}
                        onClick={() => openReceipt(p)}
                      >
                        <Receipt className="h-3 w-3" />
                        Receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Payment"
        description="Adds a new transaction record and automatically updates the booking and invoice balance."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="pay-form">
              Save Payment
            </Button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handleRecord} className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label required>Booking</Label>
            <Select
              value={form.bookingId}
              onChange={(e) => {
                const bk = bookings.find((b) => b.id === e.target.value);
                setForm((p) => ({
                  ...p,
                  bookingId: e.target.value,
                  amount: bk?.balance || 0,
                }));
              }}
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.ref} — {b.customerName} (Balance: {formatCurrency(b.balance)})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label required>Amount (₹)</Label>
            <Input
              type="number"
              min="1"
              required
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Method</Label>
            <Select
              value={form.method}
              onChange={(e) => setForm((p) => ({ ...p, method: e.target.value }))}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Transaction Date</Label>
            <Input
              type="date"
              value={form.date}
              onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>UTR / Reference #</Label>
            <Input
              placeholder="e.g. UPI/635298449911"
              value={form.reference}
              onChange={(e) => setForm((p) => ({ ...p, reference: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
        </form>
      </Dialog>

      {/* Official Payment Receipt Modal */}
      <Dialog
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title={receipt ? `Payment Receipt · ${receipt.receiptNumber}` : ''}
        description={receipt ? `Booking ${receipt.bookingRef} · ${receipt.destination}` : ''}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setReceipt(null)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Receipt
            </Button>
          </>
        }
      >
        {receipt && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-slate-50/70 p-4">
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Received From</p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {receipt.customer?.fullName || receipt.customerName}
                </p>
                <p className="text-muted-foreground">{receipt.customer?.phone}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase text-muted-foreground">Payment Date</p>
                <p className="mt-0.5 font-medium text-foreground">{formatDate(receipt.date)}</p>
                <p className="text-muted-foreground">{receipt.method}</p>
              </div>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border bg-white">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-muted-foreground">Amount Received</span>
                <span className="text-sm font-bold tabular-nums text-emerald-600">
                  {formatCurrency(receipt.amount)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-muted-foreground">Total Booking Value</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(receipt.bookingTotal)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-muted-foreground">Total Paid to Date</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(receipt.totalPaidToDate)}
                </span>
              </div>
              <div className="flex justify-between bg-slate-50/60 px-4 py-2.5">
                <span className="font-semibold text-foreground">Remaining Balance</span>
                <span className="font-bold tabular-nums text-amber-700">
                  {formatCurrency(receipt.remainingBalance)}
                </span>
              </div>
            </div>

            {receipt.reference && (
              <p className="text-[11px] text-muted-foreground">
                Transaction Ref: <span className="font-mono">{receipt.reference}</span>
              </p>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
