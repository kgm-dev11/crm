import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LeadFormModal } from '@/components/leads/LeadFormModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { LEAD_SOURCES, LEAD_STATUSES } from '@/data/seedData';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDateRange } from '@/lib/utils';

const PAGE_SIZE = 7;

export function LeadsPage() {
  const navigate = useNavigate();
  const { leads, employees, updateLead, deleteLead, convertLeadToCustomerAndTrip, getEmployeeName } = useCrm();
  const { toast } = useToast();
  const [converting, setConverting] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [viewingLead, setViewingLead] = useState(null);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads
      .filter((l) => {
        if (statusFilter !== 'All' && l.status !== statusFilter) return false;
        if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
        if (ownerFilter !== 'All' && l.assignedTo !== ownerFilter) return false;
        if (!q) return true;
        return (
          l.customerName.toLowerCase().includes(q) ||
          l.destination.toLowerCase().includes(q) ||
          l.ref.toLowerCase().includes(q) ||
          l.phone.includes(q)
        );
      })
      .sort((a, b) => {
        let av = a[sortBy] ?? '';
        let bv = b[sortBy] ?? '';
        if (sortBy === 'budget') {
          av = Number(av) || 0;
          bv = Number(bv) || 0;
        }
        if (av < bv) return sortDir === 'asc' ? -1 : 1;
        if (av > bv) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
  }, [leads, search, statusFilter, sourceFilter, ownerFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedLeads = filteredLeads.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function toggleSort(column) {
    if (sortBy === column) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  }

  async function handleStatusChange(lead, nextStatus) {
    try {
      await updateLead(lead.id, { status: nextStatus });
      toast({
        title: 'Status updated',
        description: `${lead.customerName} moved to "${nextStatus}".`,
      });
    } catch (err) {
      toast({
        title: 'Failed to update status',
        description: err.friendlyMessage || 'Please try again.',
        variant: 'error',
      });
    }
  }

  async function handleAssignChange(lead, empId) {
    try {
      await updateLead(lead.id, { assignedTo: empId });
      toast({
        title: 'Assignee updated',
        description: `${lead.customerName} assigned to ${getEmployeeName(empId)}.`,
      });
    } catch (err) {
      toast({
        title: 'Failed to reassign lead',
        description: err.friendlyMessage || 'Please try again.',
        variant: 'error',
      });
    }
  }

  async function handleOpenCustomer(lead) {
    if (lead.customerId && lead.status === 'Converted') {
      setViewingLead(null);
      navigate(`/customers/${lead.customerId}`);
      return;
    }
    setConverting(true);
    try {
      const result = await convertLeadToCustomerAndTrip(lead.id);
      const custId = result?.customer?.id || lead.customerId;
      toast({
        title: 'Lead converted',
        description: result?.trip
          ? `Linked ${result.customer.code} & created trip ${result.trip.code}.`
          : `Customer ${result?.customer?.code || ''} linked.`,
      });
      if (custId) {
        setViewingLead(null);
        navigate(`/customers/${custId}`);
      }
    } catch (err) {
      toast({
        title: 'Conversion failed',
        description: err.friendlyMessage || 'Could not convert lead.',
        variant: 'error',
      });
    } finally {
      setConverting(false);
    }
  }

  async function handleDelete(lead) {
    try {
      await deleteLead(lead.id);
      if (viewingLead?.id === lead.id) setViewingLead(null);
      toast({
        title: 'Lead removed',
        description: `${lead.ref} (${lead.customerName}) has been deleted.`,
        variant: 'info',
      });
    } catch (err) {
      toast({
        title: 'Failed to delete lead',
        description: err.friendlyMessage || 'Please try again.',
        variant: 'error',
      });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads & Enquiries"
        description="Track incoming travel enquiries through qualification, quotation, negotiation, and booking conversion."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Lead
          </Button>
        }
      />

      {/* Pipeline Summary Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('All');
            setPage(1);
          }}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            statusFilter === 'All'
              ? 'border-primary bg-primary text-white'
              : 'border-border bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          All ({leads.length})
        </button>
        {LEAD_STATUSES.map((st) => {
          const count = leads.filter((l) => l.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === st
                  ? 'border-primary bg-blue-50 text-primary'
                  : 'border-border bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search name, ref, destination..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-8 text-xs"
            />
          </div>
          <Select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs"
          >
            <option value="All">All Sources</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </Select>
          <Select
            value={ownerFilter}
            onChange={(e) => {
              setOwnerFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs"
          >
            <option value="All">All Employees</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs"
          >
            <option value="All">All Statuses</option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Leads Table */}
      <Card>
        <CardContent className="p-0">
          {pagedLeads.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={UserPlus}
                title="No matching leads found"
                description="Try clearing your search filters or create a new enquiry."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('All');
                      setSourceFilter('All');
                      setOwnerFilter('All');
                    }}
                  >
                    Clear Filters
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('customerName')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Lead / Customer
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Destination &amp; Pax</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('travelDate')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Travel Dates
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('budget')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Budget
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Assigned</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pagedLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setViewingLead(lead)}
                          className="text-left text-xs font-semibold text-foreground hover:text-primary"
                        >
                          {lead.customerName}
                        </button>
                        <p className="text-[11px] text-muted-foreground">
                          {lead.ref} · {lead.source} · {lead.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-slate-800">{lead.destination}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {lead.adults}A{lead.children > 0 ? ` + ${lead.children}C` : ''}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDateRange(lead.travelDate, lead.returnDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                        {formatCurrency(lead.budget)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Assign ${lead.customerName}`}
                          value={lead.assignedTo}
                          onChange={(e) => handleAssignChange(lead, e.target.value)}
                          className="h-7 rounded-md border border-border bg-white px-2 text-xs text-slate-700 focus:border-primary focus:outline-none"
                        >
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.name.split(' ')[0]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Status for ${lead.customerName}`}
                          value={lead.status}
                          onChange={(e) => handleStatusChange(lead, e.target.value)}
                          className="h-7 rounded-md border border-border bg-white px-2 text-xs font-medium text-slate-700 focus:border-primary focus:outline-none"
                        >
                          {LEAD_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingLead(lead)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-foreground"
                            title="View lead details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLead(lead);
                              setFormOpen(true);
                            }}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-foreground"
                            title="Edit lead"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(lead)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Delete lead"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {filteredLeads.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredLeads.length)} of {filteredLeads.length}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <span className="px-1 font-medium text-foreground">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Lead Modal */}
      <LeadFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingLead(null);
        }}
        initialLead={editingLead}
      />

      {/* Lead Details Modal */}
      <Dialog
        open={Boolean(viewingLead)}
        onClose={() => setViewingLead(null)}
        title={viewingLead ? `${viewingLead.customerName} · ${viewingLead.ref}` : ''}
        description={viewingLead ? `${viewingLead.destination} · Source: ${viewingLead.source}` : ''}
        footer={
          viewingLead && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setEditingLead(viewingLead);
                  setViewingLead(null);
                  setFormOpen(true);
                }}
              >
                Edit Lead
              </Button>
              <Button disabled={converting} onClick={() => handleOpenCustomer(viewingLead)} className="gap-1.5">
                {converting
                  ? 'Converting…'
                  : viewingLead.customerId && viewingLead.status === 'Converted'
                    ? 'Open Customer Profile'
                    : 'Convert to Customer & Trip'}
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </>
          )
        }
      >
        {viewingLead && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={viewingLead.status} />
              <span className="text-xs text-muted-foreground">
                Assigned to <strong>{getEmployeeName(viewingLead.assignedTo)}</strong>
              </span>
            </div>

            <div className="grid gap-3 rounded-lg border border-border bg-slate-50/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Phone</p>
                <p className="mt-0.5 text-xs font-medium text-foreground">{viewingLead.phone}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Email</p>
                <p className="mt-0.5 text-xs font-medium text-foreground">
                  {viewingLead.email || '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Travel Dates</p>
                <p className="mt-0.5 text-xs font-medium text-foreground">
                  {formatDateRange(viewingLead.travelDate, viewingLead.returnDate)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Travellers</p>
                <p className="mt-0.5 text-xs font-medium text-foreground">
                  {viewingLead.adults} Adults, {viewingLead.children} Children
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Budget</p>
                <p className="mt-0.5 text-xs font-semibold text-foreground">
                  {formatCurrency(viewingLead.budget)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Lead Source</p>
                <p className="mt-0.5 text-xs font-medium text-foreground">{viewingLead.source}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-foreground">Enquiry Notes</p>
              <p className="mt-1 rounded-md border border-border bg-white p-3 text-xs leading-relaxed text-slate-600">
                {viewingLead.notes || 'No notes recorded yet.'}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
