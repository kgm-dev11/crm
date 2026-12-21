import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, Copy, Eye, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmActionModal } from '@/components/common/ConfirmActionModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs } from '@/components/ui/tabs';
import { QUOTATION_STATUSES } from '@/data/seedData';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, formatDate, formatDateRange } from '@/lib/utils';

const EMPTY_QT = {
  customerId: '',
  itineraryId: '',
  tripId: '',
  destination: '',
  travelDate: '2026-12-26',
  returnDate: '2026-12-29',
  travellers: 4,
  accommodationCost: 20000,
  transportCost: 10000,
  activityCost: 6000,
  otherCharges: 2000,
  profitMargin: 8000,
  discount: 0,
  tax: 2000,
  expiryDate: '2026-12-28',
  notes: '',
};

export function QuotationsPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const { quotations, customers, itineraries, addQuotation, updateQuotationStatus, refreshFromApi } = useCrm();
  const { toast } = useToast();
  const canCreate = can('quotation.create');
  const canEditDraft = can('quotation.edit_draft');
  const canApprove = can('quotation.approve');
  const canDuplicate = can('quotation.duplicate');
  const canArchive = can('quotation.archive');
  const canDelete = can('quotation.delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewTab, setViewTab] = useState('active');
  const [archivedQuotations, setArchivedQuotations] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_QT);

  async function loadArchived() {
    try {
      const list = await crmApi.getQuotations({ archived: 'true' });
      setArchivedQuotations(Array.isArray(list) ? list : []);
    } catch {
      setArchivedQuotations([]);
    }
  }

  useEffect(() => {
    if (viewTab === 'archived') loadArchived();
  }, [viewTab]);

  async function handleConfirm() {
    if (!confirmState) return;
    setActionLoading(true);
    try {
      const { mode, qt } = confirmState;
      if (mode === 'archive') {
        await crmApi.archiveQuotation(qt.id);
        toast({ title: 'Quotation archived', description: `${qt.number} moved to Archived Quotations.` });
      } else if (mode === 'restore') {
        await crmApi.restoreQuotation(qt.id);
        toast({ title: 'Quotation restored', description: `${qt.number} is active again.` });
      } else if (mode === 'delete') {
        await crmApi.deleteQuotation(qt.id);
        toast({ title: 'Quotation deleted', description: `${qt.number} was permanently deleted.` });
      }
      setConfirmState(null);
      await refreshFromApi();
      if (viewTab === 'archived') await loadArchived();
    } catch (err) {
      toast({
        title: 'Action failed',
        description: err.friendlyMessage || 'Could not complete action.',
        variant: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  }

  useEffect(() => {
    if (!builderOpen) return;
    const defaultItin = itineraries[0];
    const defaultCustomerId = defaultItin?.customerId || customers[0]?.id || '';
    setForm((prev) => ({
      ...prev,
      customerId: prev.customerId || defaultCustomerId,
      itineraryId: prev.itineraryId || defaultItin?.id || '',
      tripId: prev.tripId || defaultItin?.tripId || '',
      destination: prev.destination || defaultItin?.destination || 'Munnar (4D/3N)',
      travelDate: prev.travelDate || defaultItin?.travelDate || '2026-12-26',
      returnDate: prev.returnDate || defaultItin?.returnDate || '2026-12-29',
      travellers: prev.travellers || defaultItin?.travellers || 4,
    }));
  }, [builderOpen, customers, itineraries]);

  const sourceList = viewTab === 'archived' ? archivedQuotations : quotations;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceList.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.number.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.destination.toLowerCase().includes(q)
      );
    });
  }, [sourceList, search, statusFilter]);

  const calcTotal = useMemo(() => {
    const baseCost =
      Number(form.accommodationCost || 0) +
      Number(form.transportCost || 0) +
      Number(form.activityCost || 0) +
      Number(form.otherCharges || 0);
    const subtotal = baseCost + Number(form.profitMargin || 0);
    const total = subtotal - Number(form.discount || 0) + Number(form.tax || 0);
    const marginPct = subtotal > 0 ? Math.round((Number(form.profitMargin || 0) / subtotal) * 100) : 0;
    return { baseCost, subtotal, total, marginPct };
  }, [form]);

  async function handleCreateQuotation(e) {
    e.preventDefault();
    const selectedItin = itineraries.find((i) => i.id === form.itineraryId);
    const customer = customers.find((c) => c.id === form.customerId);
    const resolvedTripId = form.tripId || selectedItin?.tripId || '';

    try {
      const created = await addQuotation({
        ...form,
        tripId: resolvedTripId,
        customerName: customer?.name || 'Customer',
        travellers: Number(form.travellers),
        accommodationCost: Number(form.accommodationCost) || 0,
        transportCost: Number(form.transportCost) || 0,
        activityCost: Number(form.activityCost) || 0,
        otherCharges: Number(form.otherCharges) || 0,
        profitMargin: Number(form.profitMargin) || 0,
        discount: Number(form.discount) || 0,
        tax: Number(form.tax) || 0,
        totalAmount: calcTotal.total,
      });
      toast({
        title: 'Quotation generated',
        description: `${created?.number || ''} created for ${formatCurrency(created?.totalAmount ?? calcTotal.total)}.`,
      });
      setBuilderOpen(false);
      setForm(EMPTY_QT);
      if (created?.id) navigate(`/quotations/${created.id}`);
    } catch (err) {
      toast({
        title: 'Unable to generate quotation',
        description: err.friendlyMessage || 'Make sure a customer and linked itinerary/trip are selected.',
        variant: 'error',
      });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quotations"
        description="Build costed travel quotations with transparent margins, taxes, discounts, and print-ready previews."
        actions={
          canCreate && (
            <div className="flex items-center gap-2">
              <Link to="/quotations/new/alternatives">
                <Button variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  3-Option Quote
                </Button>
              </Link>
              <Link to="/quotations/new">
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  New Quotation
                </Button>
              </Link>
            </div>
          )
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-lg">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search quotation #, customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-xs"
              />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
              <option value="All">All Statuses</option>
              {QUOTATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>
          <Tabs
            activeTab={viewTab}
            onChange={setViewTab}
            tabs={[
              { id: 'active', label: `Active (${quotations.length})` },
              { id: 'archived', label: 'Archived' },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Quotation #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">Travel Dates</th>
                  <th className="px-4 py-3">Total Amount</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/quotations/${q.id}`}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {q.number}
                        </Link>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                          v{q.currentVersion || 1}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Created {formatDate(q.createdDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      {q.customerName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{q.destination}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDateRange(q.travelDate, q.returnDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {formatCurrency(q.totalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(q.expiryDate)}
                    </td>
                    <td className="px-4 py-3">
                      {canEditDraft ? (
                        <select
                          value={q.status}
                          onChange={async (e) => {
                            const nextStatus = e.target.value;
                            try {
                              await updateQuotationStatus(q.id, nextStatus);
                              toast({
                                title: 'Quotation status updated',
                                description: `${q.number} marked as ${nextStatus}.`,
                              });
                            } catch (err) {
                              toast({
                                title: 'Invalid status transition',
                                description:
                                  err.friendlyMessage ||
                                  `Cannot move ${q.number} to ${nextStatus}.`,
                                variant: 'error',
                              });
                            }
                          }}
                          className="h-7 rounded-md border border-border bg-white px-2 text-xs font-medium text-slate-700 focus:border-primary focus:outline-none"
                        >
                          {QUOTATION_STATUSES.filter((st) => st !== 'Approved' || canApprove || q.status === 'Approved').map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge status={q.status} />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {q.comparisonGroupId && (
                          <Link to={`/quotations/compare/${q.comparisonGroupId}`}>
                            <Button variant="outline" size="sm" className="h-7 px-2 text-xs">
                              Compare
                            </Button>
                          </Link>
                        )}
                        {canEditDraft && String(q.status || '').toUpperCase() === 'DRAFT' && !q.booking && (
                          <Link to={`/quotations/${q.id}/edit`}>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              title="Edit Draft"
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          </Link>
                        )}
                        {canDuplicate && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            title="Duplicate Quotation"
                            onClick={async () => {
                              try {
                                const copy = await crmApi.duplicateQuotation(q.id);
                                await refreshFromApi();
                                toast({
                                  title: 'Quotation duplicated',
                                  description: `Created Draft ${copy.number}.`,
                                });
                                if (copy?.id) navigate(`/quotations/${copy.id}`);
                              } catch (err) {
                                toast({
                                  title: 'Duplication failed',
                                  description: err.friendlyMessage || 'Could not duplicate quotation.',
                                  variant: 'error',
                                });
                              }
                            }}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        )}
                        {viewTab === 'archived' && canArchive && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs text-emerald-700"
                            onClick={() => setConfirmState({ mode: 'restore', qt: q })}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Restore
                          </Button>
                        )}
                        {viewTab === 'active' && canArchive && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs text-amber-700"
                            title="Archive Quotation"
                            onClick={() => setConfirmState({ mode: 'archive', qt: q })}
                          >
                            <Archive className="h-3 w-3" />
                          </Button>
                        )}
                        {viewTab === 'active' &&
                          canDelete &&
                          String(q.status || '').toUpperCase() === 'DRAFT' &&
                          !q.booking && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs text-red-600 hover:bg-red-50"
                              title="Delete Draft Quotation"
                              onClick={() => setConfirmState({ mode: 'delete', qt: q })}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        <Link to={`/quotations/${q.id}`}>
                          <Button variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-xs">
                            <Eye className="h-3 w-3" />
                            Preview
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Quotation Builder Modal */}
      <Dialog
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Quotation Builder"
        description="Select customer, link an itinerary, and configure cost breakdown, taxes, discounts, and margin."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setBuilderOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="qt-builder-form">
              Generate Quotation ({formatCurrency(calcTotal.total)})
            </Button>
          </>
        }
      >
        <form id="qt-builder-form" onSubmit={handleCreateQuotation} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label required>Customer</Label>
              <Select
                value={form.customerId}
                onChange={(e) => setForm((p) => ({ ...p, customerId: e.target.value }))}
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Link Itinerary</Label>
              <Select
                value={form.itineraryId}
                onChange={(e) => {
                  const chosen = itineraries.find((i) => i.id === e.target.value);
                  setForm((p) => ({
                    ...p,
                    itineraryId: e.target.value,
                    tripId: chosen?.tripId || '',
                    customerId: chosen?.customerId || p.customerId,
                    destination: chosen?.destination || p.destination,
                    travelDate: chosen?.travelDate || p.travelDate,
                    returnDate: chosen?.returnDate || p.returnDate,
                    travellers: chosen?.travellers || p.travellers,
                  }));
                }}
              >
                <option value="">None (custom)</option>
                {itineraries.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label required>Destination</Label>
              <Input
                value={form.destination}
                onChange={(e) => setForm((p) => ({ ...p, destination: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Travellers</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.travellers}
                  onChange={(e) => setForm((p) => ({ ...p, travellers: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Expiry Date</Label>
                <Input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-slate-50/70 p-4">
            <p className="mb-3 text-xs font-semibold text-foreground">Cost Breakdown (INR)</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Accommodation (₹)</Label>
                <Input
                  type="number"
                  value={form.accommodationCost}
                  onChange={(e) => setForm((p) => ({ ...p, accommodationCost: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Transport (₹)</Label>
                <Input
                  type="number"
                  value={form.transportCost}
                  onChange={(e) => setForm((p) => ({ ...p, transportCost: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Activities (₹)</Label>
                <Input
                  type="number"
                  value={form.activityCost}
                  onChange={(e) => setForm((p) => ({ ...p, activityCost: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Other Charges (₹)</Label>
                <Input
                  type="number"
                  value={form.otherCharges}
                  onChange={(e) => setForm((p) => ({ ...p, otherCharges: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Agency Margin (₹)</Label>
                <Input
                  type="number"
                  value={form.profitMargin}
                  onChange={(e) => setForm((p) => ({ ...p, profitMargin: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Discount (₹)</Label>
                <Input
                  type="number"
                  value={form.discount}
                  onChange={(e) => setForm((p) => ({ ...p, discount: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Tax / GST (₹)</Label>
                <Input
                  type="number"
                  value={form.tax}
                  onChange={(e) => setForm((p) => ({ ...p, tax: e.target.value }))}
                />
              </div>
              <div className="flex flex-col justify-end rounded-md border border-blue-200 bg-white px-3 py-2">
                <span className="text-[10px] uppercase text-muted-foreground">
                  Total · Margin {calcTotal.marginPct}%
                </span>
                <span className="text-base font-bold tabular-nums text-primary">
                  {formatCurrency(calcTotal.total)}
                </span>
              </div>
            </div>
          </div>
        </form>
      </Dialog>

      <ConfirmActionModal
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirm}
        loading={actionLoading}
        mode={confirmState?.mode || 'archive'}
        title={
          confirmState?.mode === 'delete'
            ? 'Delete Draft Quotation?'
            : confirmState?.mode === 'restore'
              ? 'Restore Quotation?'
              : 'Archive Quotation?'
        }
        description="Confirm this action carefully before proceeding."
        recordLabel={confirmState?.qt?.number}
        recordMeta={
          confirmState?.qt
            ? `${confirmState.qt.customerName} · ${confirmState.qt.destination} · ${formatCurrency(confirmState.qt.totalAmount)}`
            : ''
        }
        confirmLabel={
          confirmState?.mode === 'delete'
            ? 'Delete Quotation'
            : confirmState?.mode === 'restore'
              ? 'Restore Quotation'
              : 'Archive Quotation'
        }
      />
    </div>
  );
}
