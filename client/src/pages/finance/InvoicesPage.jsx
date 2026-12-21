import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDate } from '@/lib/utils';

export function InvoicesPage() {
  const { invoices, bookings, addInvoice } = useCrm();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    bookingId: bookings[0]?.id || '',
    amount: bookings[0]?.totalAmount || 0,
    dueDate: '2026-12-28',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.number.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.bookingRef.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const totals = useMemo(() => {
    const billed = invoices.reduce((s, i) => s + i.amount, 0);
    const collected = invoices.reduce((s, i) => s + i.paidAmount, 0);
    return { billed, collected, outstanding: billed - collected };
  }, [invoices]);

  function handleCreate(e) {
    e.preventDefault();
    addInvoice(form);
    toast({ title: 'Invoice created', description: `Invoice issued for ${formatCurrency(form.amount)}.` });
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices"
        description="Track issued customer invoices, due dates, and payment settlement status."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create Invoice
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Billed</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCurrency(totals.billed)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Collected</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">
              {formatCurrency(totals.collected)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Outstanding</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-600">
              {formatCurrency(totals.outstanding)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search invoice #, customer, booking..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
            <option value="All">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Unpaid">Unpaid</option>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-foreground">
                      {inv.number}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      {inv.customerName}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/bookings/${inv.bookingId}`}
                        className="font-mono text-xs text-primary hover:underline"
                      >
                        {inv.bookingRef}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums">
                      {formatCurrency(inv.amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-emerald-700">
                      {formatCurrency(inv.paidAmount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <StatusBadge status={inv.status} />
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
        title="Create Invoice"
        description="Issue a new invoice linked to an existing booking."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="inv-form">
              Issue Invoice
            </Button>
          </>
        }
      >
        <form id="inv-form" onSubmit={handleCreate} className="grid gap-3.5">
          <div className="space-y-1.5">
            <Label required>Booking</Label>
            <Select
              value={form.bookingId}
              onChange={(e) => {
                const bk = bookings.find((b) => b.id === e.target.value);
                setForm((p) => ({
                  ...p,
                  bookingId: e.target.value,
                  amount: bk?.totalAmount || 0,
                }));
              }}
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.ref} — {b.customerName} ({formatCurrency(b.totalAmount)})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label required>Invoice Amount (₹)</Label>
            <Input
              type="number"
              min="1"
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label required>Due Date</Label>
            <Input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
