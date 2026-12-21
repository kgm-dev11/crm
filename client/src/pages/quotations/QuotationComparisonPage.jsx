import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Plane,
  Printer,
  Star,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { ForbiddenPage } from '@/pages/auth/ForbiddenPage';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, formatDate, formatDateRange } from '@/lib/utils';
import { cn } from '@/lib/utils';

const TIER_STYLES = {
  BUDGET: { label: 'Budget', accent: 'border-slate-200', badge: 'neutral' },
  COMFORT: { label: 'Comfort', accent: 'border-blue-300 ring-1 ring-blue-100', badge: 'default' },
  PREMIUM: { label: 'Premium', accent: 'border-indigo-200', badge: 'warning' },
};

export function QuotationComparisonPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const { refreshFromApi } = useCrm();
  const { toast } = useToast();
  const canView = can('quotation.view');
  const canEditDraft = can('quotation.edit_draft');
  const canApprovePerm = can('quotation.approve');
  const canConvertPerm = can('quotation.convert_booking');
  const canDuplicate = can('quotation.duplicate');
  const canDownloadPdf = can('quotation.download_pdf');

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadGroup = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Uses customer-safe projection — supplier costs and internal profit never leave the server
      const data = await crmApi.getCustomerQuotationGroup(groupId);
      setGroup(data);
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load quotation comparison.');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  async function handleSelect(quotationId, label) {
    setBusyId(`select-${quotationId}`);
    try {
      await crmApi.selectGroupOption(groupId, quotationId);
      await loadGroup();
      await refreshFromApi();
      toast({
        title: `${label} option selected`,
        description: 'Preferred option recorded for this customer comparison group.',
      });
    } catch (err) {
      toast({
        title: 'Selection failed',
        description: err.friendlyMessage || 'Could not select option.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleApprove(alt) {
    setBusyId(`approve-${alt.id}`);
    try {
      await crmApi.approveQuotation(alt.id);
      await loadGroup();
      await refreshFromApi();
      toast({
        title: `${alt.optionType} option approved`,
        description: `${alt.number} is approved and ready for booking conversion.`,
      });
    } catch (err) {
      toast({
        title: 'Approval failed',
        description: err.friendlyMessage || 'Could not approve option.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConvert(alt) {
    setBusyId(`convert-${alt.id}`);
    try {
      const booking = await crmApi.convertQuotationToBooking(alt.id);
      await loadGroup();
      await refreshFromApi();
      toast({
        title: 'Booking confirmed',
        description: `Created booking ${booking.bookingReference} from ${alt.number}.`,
      });
      if (booking?.id) navigate(`/bookings/${booking.id}`);
    } catch (err) {
      toast({
        title: 'Conversion blocked',
        description: err.friendlyMessage || 'Could not convert option to booking.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  if (!canView) {
    return <ForbiddenPage />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        Loading comparison…
      </div>
    );
  }

  if (error || !group) {
    return (
      <EmptyState
        title="Comparison group unavailable"
        description={error || 'This quotation comparison could not be found.'}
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

  const groupBooked = Boolean(group.bookedQuotationId);

  async function handleDownloadPdf() {
    setBusyId('pdf');
    try {
      await crmApi.downloadComparisonPdf(
        groupId,
        `PV-Holidays-Comparison-${group.customerName}.pdf`
      );
      toast({
        title: 'Comparison PDF downloaded',
        description: 'Saved customer-safe 3-option comparison PDF.',
      });
    } catch (err) {
      toast({
        title: 'PDF generation failed',
        description: err.friendlyMessage || 'Could not download comparison PDF.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDuplicateGroup() {
    setBusyId('duplicate-group');
    try {
      const copy = await crmApi.duplicateQuotationGroup(groupId);
      await refreshFromApi();
      toast({
        title: 'Comparison group duplicated',
        description: 'Created a new 3-option Draft comparison group.',
      });
      if (copy?.groupId) navigate(`/quotations/compare/${copy.groupId}`);
    } catch (err) {
      toast({
        title: 'Duplication failed',
        description: err.friendlyMessage || 'Could not duplicate comparison group.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/quotations"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Quotations
        </Link>
        <div className="flex items-center gap-2">
          {canDuplicate && (
            <Button variant="outline" size="sm" disabled={busyId !== null} onClick={handleDuplicateGroup}>
              {busyId === 'duplicate-group' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Duplicate Group
            </Button>
          )}
          {canDownloadPdf && (
            <Button size="sm" disabled={busyId !== null} onClick={handleDownloadPdf}>
              {busyId === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {busyId === 'pdf' ? 'Generating…' : 'Download PDF'}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
        </div>
      </div>

      {/* Branded Header */}
      <Card className="print-container bg-white">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
              <Plane className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                PV Holidays &amp; Trips — Package Comparison
              </h1>
              <p className="text-xs text-muted-foreground">
                Prepared for <strong className="text-foreground">{group.customerName}</strong> ·{' '}
                {group.destination} · {formatDateRange(group.travelDate, group.returnDate)} ·{' '}
                {group.travellers} Travellers
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <Badge variant={groupBooked ? 'success' : group.selectedOptionType ? 'default' : 'warning'}>
              {groupBooked
                ? 'Option Booked'
                : group.selectedOptionType
                  ? `${group.selectedOptionType} Selected`
                  : 'Awaiting Selection'}
            </Badge>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Valid until: {formatDate(group.validUntil)}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 3-Column Responsive Comparison */}
      <div className="grid gap-4 lg:grid-cols-3">
        {group.alternatives.map((alt) => {
          const tier = TIER_STYLES[alt.optionType] || TIER_STYLES.BUDGET;
          const isSelected = Boolean(alt.selectedForGroup);
          const isBooked = Boolean(alt.booking);
          const statusUpper = String(alt.status || '').toUpperCase();
          const canApprove = ['DRAFT', 'SENT', 'VIEWED'].includes(statusUpper);

          return (
            <Card
              key={alt.id}
              className={cn(
                'flex flex-col bg-white transition-all',
                tier.accent,
                isSelected && 'ring-2 ring-primary'
              )}
            >
              <CardHeader className="border-b border-border pb-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={tier.badge}>{tier.label}</Badge>
                  <div className="flex items-center gap-1.5">
                    {isSelected && (
                      <Badge variant="default" className="gap-1 text-[10px]">
                        <Star className="h-2.5 w-2.5 fill-current" />
                        Selected
                      </Badge>
                    )}
                    <StatusBadge status={alt.status} />
                  </div>
                </div>
                <CardTitle className="mt-2 text-base">{alt.optionTitle}</CardTitle>
                <p className="font-mono text-[11px] text-muted-foreground">{alt.number}</p>
                {alt.customerDescription && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {alt.customerDescription}
                  </p>
                )}

                <div className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Total Package Price
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-foreground">
                    {formatCurrency(alt.totalAmount)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Subtotal {formatCurrency(alt.subtotalAmount)}
                    {alt.discountAmount > 0 ? ` · Discount −${formatCurrency(alt.discountAmount)}` : ''}
                    {alt.taxAmount > 0 ? ` · Tax ${formatCurrency(alt.taxAmount)}` : ''}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-4 p-5 text-xs">
                <div>
                  <p className="mb-1.5 font-semibold text-foreground">Included Services</p>
                  <ul className="space-y-1.5">
                    {(alt.items || []).map((item) => (
                      <li key={item.id} className="flex items-start gap-2 text-slate-700">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>
                          <strong>{item.category}:</strong> {item.description}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {alt.inclusions?.length > 0 && (
                  <div>
                    <p className="mb-1 font-semibold text-emerald-700">Inclusions</p>
                    <ul className="space-y-1 text-slate-600">
                      {alt.inclusions.map((inc) => (
                        <li key={inc}>• {inc}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {alt.exclusions?.length > 0 && (
                  <div>
                    <p className="mb-1 font-semibold text-slate-500">Exclusions</p>
                    <ul className="space-y-1 text-slate-500">
                      {alt.exclusions.map((exc) => (
                        <li key={exc}>• {exc}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Action buttons (hidden in print) */}
                <div className="no-print mt-auto space-y-2 border-t border-border pt-4">
                  {isBooked ? (
                    <Link to={`/bookings/${alt.booking.id}`} className="block">
                      <Button variant="outline" size="sm" className="w-full gap-1.5">
                        <CalendarCheck2 className="h-3.5 w-3.5 text-emerald-600" />
                        View Booking ({alt.booking.ref})
                      </Button>
                    </Link>
                  ) : (
                    <>
                      {canEditDraft && !isSelected && !groupBooked && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          disabled={busyId !== null}
                          onClick={() => handleSelect(alt.id, tier.label)}
                        >
                          {busyId === `select-${alt.id}` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          Select {tier.label}
                        </Button>
                      )}

                      {canApprovePerm && isSelected && canApprove && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          disabled={busyId !== null}
                          onClick={() => handleApprove(alt)}
                        >
                          {busyId === `approve-${alt.id}` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          Approve {tier.label}
                        </Button>
                      )}

                      {canConvertPerm && isSelected && statusUpper === 'APPROVED' && !groupBooked && (
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={busyId !== null}
                          onClick={() => handleConvert(alt)}
                        >
                          {busyId === `convert-${alt.id}` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          Convert {tier.label} to Booking
                        </Button>
                      )}

                      {groupBooked && !isBooked && (
                        <p className="text-center text-[11px] text-muted-foreground">
                          Another alternative in this group is already booked.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-[11px] text-muted-foreground">
        <strong>Payment Terms:</strong> 30% advance upon confirmation; remaining balance due 3 days
        before departure. Room availability is subject to confirmation until advance payment is received.
      </p>
    </div>
  );
}
