import { useMemo, useState } from 'react';
import { Mail, MapPin, Phone, Plus, Search, User } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { SUPPLIER_CATEGORIES } from '@/data/seedData';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';

const EMPTY_SUPPLIER = {
  name: '',
  category: 'Hotels',
  location: '',
  contactPerson: '',
  phone: '',
  email: '',
  notes: '',
};

export function SuppliersPage() {
  const { suppliers, addSupplier } = useCrm();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_SUPPLIER);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q)
      );
    });
  }, [suppliers, search, categoryFilter]);

  function handleCreate(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    addSupplier(form);
    toast({ title: 'Supplier added', description: `${form.name} (${form.category}).` });
    setForm(EMPTY_SUPPLIER);
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        description="Manage hotels, transport providers, tour operators, and activity partners."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Supplier
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search suppliers, cities, contacts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs">
            <option value="All">All Categories</option>
            {SUPPLIER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((s) => (
          <Card key={s.id}>
            <CardContent className="flex h-full flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="neutral" className="mb-1.5 text-[10px]">
                    {s.category}
                  </Badge>
                  <h3 className="text-sm font-semibold text-foreground">{s.name}</h3>
                </div>
                <StatusBadge status={s.status} />
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {s.location}
                </p>
                <p className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  {s.contactPerson}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {s.phone}
                </p>
                <p className="flex items-center gap-2 truncate">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {s.email}
                </p>
              </div>

              {s.notes && (
                <p className="mt-3 rounded-md border border-border bg-slate-50/70 p-2.5 text-[11px] leading-relaxed text-slate-600">
                  {s.notes}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Supplier"
        description="Register a new hotel, transport provider, tour operator, or activity vendor."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="supplier-form">
              Save Supplier
            </Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleCreate} className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label required>Supplier Name</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            >
              {SUPPLIER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Location</Label>
            <Input
              placeholder="City, State"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Contact Person</Label>
            <Input
              value={form.contactPerson}
              onChange={(e) => setForm((p) => ({ ...p, contactPerson: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Email</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Rate Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
