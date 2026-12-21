import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowRight, BedDouble, Car, Clock, Compass, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmActionModal } from '@/components/common/ConfirmActionModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { formatCurrency } from '@/lib/utils';

const EMPTY_PKG = {
  name: '',
  destination: '',
  category: 'Family',
  durationDays: 4,
  durationNights: 3,
  startingPrice: 12000,
  accommodation: '',
  transportation: '',
  activitiesText: '',
  description: '',
};

export function PackagesPage() {
  const { can } = useAuth();
  const { packages, addPackage, refreshFromApi } = useCrm();
  const { toast } = useToast();
  const canArchive = can('package.archive');
  const canDelete = can('package.delete');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewTab, setViewTab] = useState('active');
  const [archivedPackages, setArchivedPackages] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PKG);

  const loadArchived = useCallback(async () => {
    try {
      const list = await crmApi.getPackages({ archived: 'true' });
      setArchivedPackages(Array.isArray(list) ? list : []);
    } catch {
      setArchivedPackages([]);
    }
  }, []);

  useEffect(() => {
    if (viewTab === 'archived') loadArchived();
  }, [viewTab, loadArchived]);

  const sourceList = viewTab === 'archived' ? archivedPackages : packages;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceList.filter((pkg) => {
      if (categoryFilter !== 'All' && pkg.category !== categoryFilter) return false;
      if (viewTab === 'active' && statusFilter !== 'All' && pkg.status !== statusFilter) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.destination.toLowerCase().includes(q) ||
        pkg.code.toLowerCase().includes(q)
      );
    });
  }, [sourceList, viewTab, search, categoryFilter, statusFilter]);

  async function handleConfirm() {
    if (!confirmState) return;
    setActionLoading(true);
    try {
      const { mode, pkg } = confirmState;
      if (mode === 'archive') {
        await crmApi.archivePackage(pkg.id);
        toast({ title: 'Package archived', description: `${pkg.name} moved to Archived Packages.` });
      } else if (mode === 'restore') {
        await crmApi.restorePackage(pkg.id);
        toast({ title: 'Package restored', description: `${pkg.name} is active again.` });
      } else if (mode === 'delete') {
        await crmApi.deletePackage(pkg.id);
        toast({ title: 'Package deleted', description: `${pkg.name} was permanently removed.` });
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

  function handleCreate(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.destination.trim()) return;
    addPackage({
      ...form,
      activities: form.activitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    toast({ title: 'Package created', description: `${form.name} added to catalogue.` });
    setForm(EMPTY_PKG);
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Travel Packages"
        description="Reusable domestic and international holiday templates with starting prices, accommodation, and transport."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create Package
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search packages or destinations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-xs"
              />
            </div>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs">
              <option value="All">All Categories</option>
              <option value="Family">Family</option>
              <option value="Classic">Classic</option>
              <option value="Honeymoon">Honeymoon</option>
              <option value="Group">Group</option>
              <option value="International">International</option>
            </Select>
            {viewTab === 'active' && (
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            )}
          </div>
          <Tabs
            activeTab={viewTab}
            onChange={setViewTab}
            tabs={[
              { id: 'active', label: `Active (${packages.length})` },
              { id: 'archived', label: 'Archived' },
            ]}
          />
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No packages found"
          description="Try another filter or add a new package to the catalogue."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((pkg) => (
            <Card key={pkg.id} className="flex flex-col transition-colors hover:border-slate-300">
              <CardContent className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-medium text-muted-foreground">
                      {pkg.code} · {pkg.category}
                    </p>
                    <Link
                      to={`/packages/${pkg.id}`}
                      className="mt-1 block text-sm font-semibold text-foreground hover:text-primary"
                    >
                      {pkg.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">{pkg.destination}</p>
                  </div>
                  <StatusBadge status={pkg.status} />
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {pkg.description}
                </p>

                <div className="mt-3.5 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {pkg.durationDays} Days / {pkg.durationNights} Nights
                  </p>
                  <p className="flex items-start gap-2">
                    <BedDouble className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="line-clamp-1">{pkg.accommodation}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <Car className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="line-clamp-1">{pkg.transportation}</span>
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                  {pkg.activities.slice(0, 3).map((act) => (
                    <Badge key={act} variant="neutral" className="text-[10px]">
                      {act}
                    </Badge>
                  ))}
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-border pt-3.5">
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Starting from</p>
                    <p className="text-base font-semibold tabular-nums text-foreground">
                      {formatCurrency(pkg.startingPrice)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        / pax
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {viewTab === 'archived' && canArchive && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs text-emerald-700"
                        onClick={() => setConfirmState({ mode: 'restore', pkg })}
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
                        title="Archive Package"
                        onClick={() => setConfirmState({ mode: 'archive', pkg })}
                      >
                        <Archive className="h-3 w-3" />
                      </Button>
                    )}
                    {viewTab === 'active' && canDelete && (pkg.usageCount || 0) === 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs text-red-600 hover:bg-red-50"
                        title="Delete Unused Package"
                        onClick={() => setConfirmState({ mode: 'delete', pkg })}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                    <Link
                      to={`/packages/${pkg.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Travel Package"
        description="Add a reusable package template to the PV Holidays catalogue."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="pkg-form">
              Save Package
            </Button>
          </>
        }
      >
        <form id="pkg-form" onSubmit={handleCreate} className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label required>Package Name</Label>
            <Input
              required
              placeholder="e.g. Wayanad Nature Escape"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label required>Destination</Label>
            <Input
              required
              placeholder="Wayanad, Kerala"
              value={form.destination}
              onChange={(e) => setForm((p) => ({ ...p, destination: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="Family">Family</option>
              <option value="Classic">Classic</option>
              <option value="Honeymoon">Honeymoon</option>
              <option value="Group">Group</option>
              <option value="International">International</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Days</Label>
              <Input
                type="number"
                min="1"
                value={form.durationDays}
                onChange={(e) => setForm((p) => ({ ...p, durationDays: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Nights</Label>
              <Input
                type="number"
                min="0"
                value={form.durationNights}
                onChange={(e) => setForm((p) => ({ ...p, durationNights: e.target.value }))}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Starting Price (₹ / pax)</Label>
            <Input
              type="number"
              min="0"
              value={form.startingPrice}
              onChange={(e) => setForm((p) => ({ ...p, startingPrice: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Accommodation Details</Label>
            <Input
              placeholder="3★/4★ Resort with breakfast"
              value={form.accommodation}
              onChange={(e) => setForm((p) => ({ ...p, accommodation: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Transportation</Label>
            <Input
              placeholder="Private AC Innova with airport transfers"
              value={form.transportation}
              onChange={(e) => setForm((p) => ({ ...p, transportation: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Key Activities (comma separated)</Label>
            <Input
              placeholder="Edakkal Caves, Banasura Dam, Bamboo Rafting"
              value={form.activitiesText}
              onChange={(e) => setForm((p) => ({ ...p, activitiesText: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Short summary for consultants and customers..."
            />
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
            ? 'Delete Travel Package?'
            : confirmState?.mode === 'restore'
              ? 'Restore Travel Package?'
              : 'Archive Travel Package?'
        }
        description="Confirm this action carefully before proceeding."
        recordLabel={confirmState?.pkg?.name}
        recordMeta={confirmState?.pkg ? `${confirmState.pkg.code} · ${confirmState.pkg.destination}` : ''}
        confirmLabel={
          confirmState?.mode === 'delete'
            ? 'Delete Package'
            : confirmState?.mode === 'restore'
              ? 'Restore Package'
              : 'Archive Package'
        }
      />
    </div>
  );
}
