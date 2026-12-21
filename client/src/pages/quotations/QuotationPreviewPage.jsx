import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  GitBranch,
  History,
  Loader2,
  Palette,
  Pencil,
  Plane,
  Printer,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { ForbiddenPage } from '@/pages/auth/ForbiddenPage';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, formatDate, formatDateRange } from '@/lib/utils';

export function QuotationPreviewPage() {
  const { quotationId } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const {
    apiConnected,
    quotations,
    customers,
    itineraries,
    refreshFromApi,
    updateQuotationStatus,
    approveQuotation,
    convertQuotationToBooking,
  } = useCrm();
  const canView = can('quotation.view');
  const canEditDraft = can('quotation.edit_draft');
  const canRevise = can('quotation.revise');
  const canApprovePerm = can('quotation.approve');
  const canConvertPerm = can('quotation.convert_booking');
  const canDuplicate = can('quotation.duplicate');
  const canDownloadPdf = can('quotation.download_pdf');
  const { toast } = useToast();
  const [busyAction, setBusyAction] = useState(null);
  const [customerView, setCustomerView] = useState(null);
  const [revisions, setRevisions] = useState([]);

  const internalRef = quotations.find((q) => q.id === quotationId);

  useEffect(() => {
    let active = true;
    if (!apiConnected || !quotationId) return;
    crmApi
      .getCustomerQuotationView(quotationId)
      .then((data) => {
        if (active) setCustomerView(data);
      })
      .catch(() => {
        if (active) setCustomerView(null);
      });
    crmApi
      .getQuotationRevisions(quotationId)
      .then((data) => {
        if (active) setRevisions(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setRevisions([]);
      });
    return () => {
      active = false;
    };
  }, [apiConnected, quotationId, internalRef?.status, internalRef?.currentVersion]);

  // Customer document renders from dedicated customer-safe API payload (no supplier costs or margins)
  const quotation = customerView
    ? { ...customerView, booking: internalRef?.booking || null, customerId: internalRef?.customerId, itineraryId: internalRef?.itineraryId }
    : internalRef;

  if (!canView) {
    return <ForbiddenPage />;
  }

  if (!quotation) {
    return (
      <EmptyState
        icon={FileSpreadsheet}
        title="Quotation not found"
        description="The requested quotation could not be found."
        action={
          <Link to="/quotations">
            <Button variant="outline" size="sm">
              Back to Quotations
            </Button>
          </Link>
        }
      />
    );
  }

  const customer = customers.find((c) => c.id === quotation.customerId);
  const itinerary = itineraries.find((i) => i.id === quotation.itineraryId);

  // Authoritative backend-calculated customer-facing amounts.
  // Internal supplier purchase costs and agency profit margin MUST NEVER appear on the customer PDF.
  const subtotalAmount = Number(quotation.subtotalAmount ?? 0);
  const discountAmount = Number(quotation.discountAmount ?? quotation.discount ?? 0);
  const taxableAmount = Number(
    quotation.taxableAmount ?? Math.max(0, subtotalAmount - discountAmount)
  );
  const taxAmount = Number(quotation.taxAmount ?? quotation.tax ?? 0);
  const totalAmount = Number(quotation.totalAmount ?? taxableAmount + taxAmount);

  const statusNormalized = String(quotation.status || '').toUpperCase();
  const isDraft = statusNormalized === 'DRAFT';
  const isApproved = statusNormalized === 'APPROVED';
  const canApprove = ['DRAFT', 'SENT', 'VIEWED'].includes(statusNormalized);

  async function handleMarkSent() {
    setBusyAction('send');
    try {
      await updateQuotationStatus(quotation.id, 'Sent');
      toast({
        title: 'Quotation marked as Sent',
        description: `${quotation.number} is now marked as Sent.`,
      });
    } catch (err) {
      toast({
        title: 'Failed to update status',
        description: err.friendlyMessage || 'Could not mark quotation as Sent.',
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleApprove() {
    setBusyAction('approve');
    try {
      await approveQuotation(quotation.id);
      toast({
        title: 'Quotation approved',
        description: `${quotation.number} has been approved internally.`,
      });
    } catch (err) {
      toast({
        title: 'Approval failed',
        description: err.friendlyMessage || 'Could not approve quotation.',
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConvertToBooking() {
    setBusyAction('convert');
    try {
      const booking = await convertQuotationToBooking(quotation.id);
      toast({
        title: 'Booking confirmed',
        description: `Created booking ${booking.bookingReference} from ${quotation.number}.`,
      });
      if (booking?.id) navigate(`/bookings/${booking.id}`);
    } catch (err) {
      toast({
        title: 'Conversion blocked',
        description: err.friendlyMessage || 'Could not convert quotation to booking.',
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownloadPdf() {
    setBusyAction('pdf');
    try {
      await crmApi.downloadQuotationPdf(quotation.id, `PV-Holidays-${quotation.number}.pdf`);
      toast({
        title: 'PDF downloaded',
        description: `Saved customer-safe PDF for ${quotation.number}.`,
      });
    } catch (err) {
      toast({
        title: 'PDF generation failed',
        description: err.friendlyMessage || 'Could not download quotation PDF.',
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDuplicate() {
    setBusyAction('duplicate');
    try {
      const copy = await crmApi.duplicateQuotation(quotation.id);
      await refreshFromApi();
      toast({
        title: 'Quotation duplicated',
        description: `Created new Draft ${copy.number} from ${quotation.number}.`,
      });
      if (copy?.id) navigate(`/quotations/${copy.id}`);
    } catch (err) {
      toast({
        title: 'Duplication failed',
        description: err.friendlyMessage || 'Could not duplicate quotation.',
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownloadRevisionPdf(versionNumber) {
    setBusyAction(`rev-pdf-${versionNumber}`);
    try {
      await crmApi.downloadRevisionPdf(
        quotation.id,
        versionNumber,
        `PV-Holidays-${quotation.number}-v${versionNumber}.pdf`
      );
      toast({
        title: `Revision v${versionNumber} PDF downloaded`,
        description: 'Generated from the immutable historical snapshot.',
      });
    } catch (err) {
      toast({
        title: 'PDF generation failed',
        description: err.friendlyMessage || 'Could not download revision PDF.',
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Internal Action Toolbar (never printed) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/quotations"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Quotations
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={quotation.status} />

          {canView && (
            <Link to={`/quotations/${quotation.id}/designer`}>
              <Button variant="outline" size="sm" disabled={busyAction !== null}>
                <Palette className="h-3.5 w-3.5 text-primary" />
                Design &amp; Templates
              </Button>
            </Link>
          )}

          {canEditDraft && isDraft && !quotation.booking && (
            <Link to={`/quotations/${quotation.id}/edit`}>
              <Button variant="outline" size="sm" disabled={busyAction !== null}>
                <Pencil className="h-3.5 w-3.5" />
                Edit Draft
              </Button>
            </Link>
          )}

          {canRevise && !isDraft && !quotation.booking && (
            <Link to={`/quotations/${quotation.id}/revise`}>
              <Button variant="outline" size="sm" disabled={busyAction !== null}>
                <GitBranch className="h-3.5 w-3.5" />
                Create Revision
              </Button>
            </Link>
          )}

          {canDuplicate && (
            <Button
              variant="outline"
              size="sm"
              disabled={busyAction !== null}
              onClick={handleDuplicate}
            >
              {busyAction === 'duplicate' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Duplicate
            </Button>
          )}

          {canEditDraft && isDraft && (
            <Button
              variant="outline"
              size="sm"
              disabled={busyAction !== null}
              onClick={handleMarkSent}
            >
              {busyAction === 'send' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Mark as Sent
            </Button>
          )}

          {canApprovePerm && canApprove && (
            <Button
              variant="outline"
              size="sm"
              disabled={busyAction !== null}
              onClick={handleApprove}
            >
              {busyAction === 'approve' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              Approve Quotation
            </Button>
          )}

          {canConvertPerm && isApproved && !quotation.booking && (
            <Button
              size="sm"
              disabled={busyAction !== null}
              onClick={handleConvertToBooking}
            >
              {busyAction === 'convert' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CalendarCheck2 className="h-3.5 w-3.5" />
              )}
              Convert to Booking
            </Button>
          )}

          {quotation.booking && (
            <Link to={`/bookings/${quotation.booking.id}`}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <CalendarCheck2 className="h-3.5 w-3.5 text-emerald-600" />
                View Booking ({quotation.booking.ref})
              </Button>
            </Link>
          )}

          {canDownloadPdf && (
            <Button
              size="sm"
              disabled={busyAction !== null}
              onClick={handleDownloadPdf}
            >
              {busyAction === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {busyAction === 'pdf' ? 'Generating…' : 'Download PDF'}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
        </div>
      </div>

      {/* Print-Friendly Branded Customer-Facing Document */}
      <Card className="print-container mx-auto max-w-4xl border-border bg-white shadow-sm">
        <CardContent className="space-y-6 p-6 sm:p-10">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-start">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
                <Plane className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  PV Holidays &amp; Trips
                </h1>
                <p className="text-xs text-muted-foreground">
                  Travel &amp; Tourism Specialists · Chennai, India
                </p>
                <p className="text-[11px] text-muted-foreground">
                  sales@pvholidays.in · +91 98400 11200
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Travel Quotation
              </p>
              <p className="font-mono text-base font-bold text-foreground">{quotation.number}</p>
              <p className="text-xs text-muted-foreground">
                Issued: {formatDate(quotation.createdDate)}
              </p>
              <p className="text-xs text-muted-foreground">
                Valid Until: {formatDate(quotation.validUntil || quotation.expiryDate)}
              </p>
            </div>
          </div>

          {/* Prepared For */}
          <div className="grid gap-4 rounded-lg border border-border bg-slate-50/70 p-4 sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                Prepared For
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">{quotation.customerName}</p>
              {customer && (
                <p className="text-xs text-muted-foreground">
                  {customer.phone} · {customer.city}
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                Destination &amp; Pax
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">{quotation.destination}</p>
              <p className="text-xs text-muted-foreground">{quotation.travellers} Travellers</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                Travel Dates
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {formatDateRange(quotation.travelDate, quotation.returnDate)}
              </p>
            </div>
          </div>

          {/* Package Scope (descriptions only — NO internal supplier costs or profit margin) */}
          {Array.isArray(quotation.items) && quotation.items.length > 0 && (
            <div>
              <h2 className="mb-2.5 text-sm font-semibold text-foreground">Included Services</h2>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {quotation.items.map((item) => (
                  <li
                    key={item.id || item.description}
                    className="flex items-start gap-2 rounded-md border border-border bg-slate-50/50 px-3 py-2 text-xs text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>
                      <strong className="text-foreground">{item.category}:</strong>{' '}
                      {item.description}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Customer-Facing Price Summary */}
          <div>
            <h2 className="mb-2.5 text-sm font-semibold text-foreground">Price Summary</h2>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-border bg-slate-50 text-[11px] font-medium uppercase text-muted-foreground">
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-right">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                <tr>
                  <td className="px-3 py-2.5 text-slate-700">
                    Package Subtotal ({quotation.travellers} Travellers)
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatCurrency(subtotalAmount)}
                  </td>
                </tr>
                {discountAmount > 0 && (
                  <tr>
                    <td className="px-3 py-2 text-emerald-700">Special Discount</td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-700">
                      − {formatCurrency(discountAmount)}
                    </td>
                  </tr>
                )}
                <tr className="bg-slate-50/50">
                  <td className="px-3 py-2 font-medium text-foreground">Taxable Amount</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {formatCurrency(taxableAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-slate-700">Taxes &amp; GST</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCurrency(taxAmount)}
                  </td>
                </tr>
                <tr className="border-t-2 border-slate-900 bg-blue-50/50">
                  <td className="px-3 py-3 text-sm font-bold text-foreground">
                    Total Package Cost
                  </td>
                  <td className="px-3 py-3 text-right text-base font-bold tabular-nums text-primary">
                    {formatCurrency(totalAmount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Linked Itinerary Summary */}
          {itinerary && (
            <div>
              <h2 className="mb-2.5 text-sm font-semibold text-foreground">Itinerary Summary</h2>
              <div className="space-y-2">
                {itinerary.days.map((d) => (
                  <div key={d.id} className="rounded-md border border-border px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-foreground">
                      Day {d.dayNumber}: {d.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {d.activities.join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inclusions & Exclusions */}
          <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Inclusions
              </h3>
              <ul className="space-y-1.5">
                {quotation.inclusions?.map((inc) => (
                  <li key={inc} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Exclusions
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {quotation.exclusions?.map((exc) => (
                  <li key={exc}>• {exc}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-border pt-4 text-[11px] text-muted-foreground">
            <p>
              <strong>Payment Terms:</strong> 30% advance to confirm booking; balance due 3 days
              prior to departure. Prices subject to room availability until advance confirmation.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Immutable Revision History (internal only, never printed) */}
      {revisions.length > 0 && (
        <Card className="no-print mx-auto max-w-4xl border-border bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">
                Revision History ({revisions.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-3 py-2">Version</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Created</th>
                    <th className="px-3 py-2">Note</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-right">Snapshot PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {revisions.map((rev) => (
                    <tr key={rev.id} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2.5 font-mono font-semibold text-foreground">
                        v{rev.versionNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={rev.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                        {formatDate(rev.createdAt)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{rev.changeNote || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatCurrency(rev.totalAmount)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {canDownloadPdf && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-[11px]"
                            disabled={busyAction !== null}
                            onClick={() => handleDownloadRevisionPdf(rev.versionNumber)}
                          >
                            {busyAction === `rev-pdf-${rev.versionNumber}` ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}
                            PDF v{rev.versionNumber}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
