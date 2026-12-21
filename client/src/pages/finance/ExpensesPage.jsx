import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { EXPENSE_CATEGORIES } from '@/data/seedData';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDate } from '@/lib/utils';

const EMPTY_EXPENSE = {
  category: 'Hotel Payout',
  description: '',
  bookingRef: 'PVB-2026-0181',
  amount: '',
  date: '2026-12-19',
};

export function ExpensesPage() {
  const { expenses, bookings, addExpense } = useCrm();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EXPENSE);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.bookingRef.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [expenses, search, categoryFilter]);

  const totalExpense = filtered.reduce((s, e) => s + e.amount, 0);

  function handleCreate(e) {
    e.preventDefault();
    if (!form.description.trim() || !Number(form.amount)) return;
    addExpense(form);
    toast({ title: 'Expense recorded', description: `${form.category} — ${formatCurrency(form.amount)}.` });
    setForm(EMPTY_EXPENSE);
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expenses"
        description="Log supplier payouts, permits, and operational costs linked to bookings for margin analysis."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-xl">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search description, booking #..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-xs"
              />
            </div>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs">
              <option value="All">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase text-muted-foreground">Filtered Total</p>
            <p className="text-lg font-semibold tabular-nums text-foreground">
              {formatCurrency(totalExpense)}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Badge variant="neutral" className="text-[10px]">
                        {exp.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-800">{exp.description}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {exp.bookingRef}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(exp.date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold tabular-nums text-foreground">
                      {formatCurrency(exp.amount)}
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
        title="Add Expense"
        description="Record a supplier or operational expense against a booking."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="exp-form">
              Save Expense
            </Button>
          </>
        }
      >
        <form id="exp-form" onSubmit={handleCreate} className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Booking Ref</Label>
            <Select
              value={form.bookingRef}
              onChange={(e) => setForm((p) => ({ ...p, bookingRef: e.target.value }))}
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.ref}>
                  {b.ref} — {b.customerName}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label required>Description</Label>
            <Input
              required
              placeholder="e.g. Tea County Munnar balance payout"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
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
            <Label>Date</Label>
            <Input
              type="date"
              value={form.date}
              onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
            />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
