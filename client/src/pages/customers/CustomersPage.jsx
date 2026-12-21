import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowRight, Mail, MapPin, Phone, RotateCcw, Search, Trash2, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmActionModal } from '@/components/common/ConfirmActionModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, getInitials } from '@/lib/utils';

export function CustomersPage() {
  const { can } = useAuth();
  const { customers, bookings, payments, refreshFromApi } = useCrm();
  const { toast } = useToast();
  const canArchive = can('customer.archive');
  const canDelete = can('customer.delete');

  const [search, setSearch] = useState('');
  const [viewTab, setViewTab] = useState('active');
  const [archivedCustomers, setArchivedCustomers] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadArchived = useCallback(async () => {
    try {
      const list = await crmApi.getCustomers({ archived: 'true', limit: 100 });
      setArchivedCustomers(Array.isArray(list) ? list : []);
    } catch {
      setArchivedCustomers([]);
    }
  }, []);

  useEffect(() => {
    if (viewTab === 'archived') loadArchived();
  }, [viewTab, loadArchived]);

  const sourceList = viewTab === 'archived' ? archivedCustomers : customers;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sourceList;
    return sourceList.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.city?.toLowerCase().includes(q)
    );
  }, [sourceList, search]);

  async function handleConfirm() {
    if (!confirmState) return;
    setActionLoading(true);
    try {
      const { mode, customer } = confirmState;
      if (mode === 'archive') {
        await crmApi.archiveCustomer(customer.id);
        toast({ title: 'Customer archived', description: `${customer.name} moved to Archived Customers.` });
      } else if (mode === 'restore') {
        await crmApi.restoreCustomer(customer.id);
        toast({ title: 'Customer restored', description: `${customer.name} is active again.` });
      } else if (mode === 'delete') {
        await crmApi.deleteCustomer(customer.id);
        toast({ title: 'Customer deleted', description: `${customer.name} was permanently removed.` });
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Unified customer directory with traveller details, booking history, quotations, and payment ledgers."
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search customers by name, code, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Tabs
            activeTab={viewTab}
            onChange={setViewTab}
            tabs={[
              { id: 'active', label: `Active (${customers.length})` },
              { id: 'archived', label: 'Archived' },
            ]}
          />
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Try another search query or link a customer from the Leads module."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((customer) => {
            const customerBookings = bookings.filter((b) => b.customerId === customer.id);
            const totalPaid = payments
              .filter((p) => p.customerId === customer.id)
              .reduce((sum, p) => sum + p.amount, 0);

            return (
              <Card key={customer.id} className="transition-colors hover:border-slate-300">
                <CardContent className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-primary">
                        {getInitials(customer.name)}
                      </div>
                      <div>
                        <Link
                          to={`/customers/${customer.id}`}
                          className="text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {customer.name}
                        </Link>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {customer.code}
                        </p>
                      </div>
                    </div>
                    <Badge variant="neutral">{customer.travellers.length} pax</Badge>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {customer.phone}
                    </p>
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {customer.email || '—'}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {customer.city}
                      {customer.state ? `, ${customer.state}` : ''}
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border border-border bg-slate-50/70 p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Bookings</p>
                      <p className="font-semibold text-foreground">{customerBookings.length}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Total Paid</p>
                      <p className="font-semibold tabular-nums text-foreground">
                        {formatCurrency(totalPaid)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {viewTab === 'archived' && canArchive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs text-emerald-700"
                          onClick={() => setConfirmState({ mode: 'restore', customer })}
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </Button>
                      )}
                      {viewTab === 'active' && canArchive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs text-amber-700"
                          onClick={() => setConfirmState({ mode: 'archive', customer })}
                        >
                          <Archive className="h-3 w-3" />
                          Archive
                        </Button>
                      )}
                      {viewTab === 'active' && canDelete && customerBookings.length === 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs text-red-600 hover:bg-red-50"
                          title="Delete unused customer"
                          onClick={() => setConfirmState({ mode: 'delete', customer })}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <Link
                      to={`/customers/${customer.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      View profile
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirm}
        loading={actionLoading}
        mode={confirmState?.mode || 'archive'}
        title={
          confirmState?.mode === 'delete'
            ? 'Delete Customer?'
            : confirmState?.mode === 'restore'
              ? 'Restore Customer?'
              : 'Archive Customer?'
        }
        description="Confirm this action carefully before proceeding."
        recordLabel={confirmState?.customer?.name}
        recordMeta={confirmState?.customer ? `${confirmState.customer.code} · ${confirmState.customer.phone}` : ''}
        confirmLabel={
          confirmState?.mode === 'delete'
            ? 'Delete Customer'
            : confirmState?.mode === 'restore'
              ? 'Restore Customer'
              : 'Archive Customer'
        }
      />
    </div>
  );
}
