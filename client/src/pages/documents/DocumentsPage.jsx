import { useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useCrm } from '@/context/CrmContext';
import { formatDate } from '@/lib/utils';

export function DocumentsPage() {
  const { documents } = useCrm();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');

  const docTypes = ['Hotel Voucher', 'Quotation PDF', 'Receipt', 'Itinerary PDF'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (typeFilter !== 'All' && d.type !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.bookingRef.toLowerCase().includes(q)
      );
    });
  }, [documents, search, typeFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Documents & Vouchers"
        description="Central repository for hotel confirmations, travel itineraries, quotation PDFs, and payment receipts."
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search document, customer, booking..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="text-xs">
            <option value="All">All Types</option>
            {docTypes.map((t) => (
              <option key={t} value={t}>
                {t}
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
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Booking #</th>
                  <th className="px-4 py-3">Uploaded By</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary/70" />
                        <div>
                          <p className="text-xs font-medium text-foreground">{doc.title}</p>
                          <p className="text-[11px] text-muted-foreground">{doc.size}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral" className="text-[10px]">
                        {doc.type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{doc.customerName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {doc.bookingRef}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{doc.uploadedBy}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(doc.date)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <StatusBadge status={doc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
