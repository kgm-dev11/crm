import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Download,
  Edit3,
  Eye,
  Loader2,
  Palette,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { ForbiddenPage } from '@/pages/auth/ForbiddenPage';
import { cn, formatCurrency, formatDateRange } from '@/lib/utils';

function TemplateMiniPreview({ template, quotation }) {
  if (template.id === 'luxury-magazine') {
    return (
      <div className="overflow-hidden rounded-t-lg border-b border-border bg-[#FAF8F5]">
        <div className="flex h-36 flex-col justify-between bg-gradient-to-br from-slate-900 to-slate-800 p-4 text-white border-b-4 border-amber-600">
          <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-amber-300">
            PV Holidays · Editorial
          </span>
          <div>
            <p className="font-serif text-lg leading-tight">
              {quotation?.destination || 'Munnar'}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-300">
              For {quotation?.customerName || 'Guest'}
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-slate-700 pt-2 text-[9px] text-slate-300">
            <span>{quotation?.number}</span>
            <span className="font-semibold text-amber-300">
              {formatCurrency(quotation?.totalAmount || 0)}
            </span>
          </div>
        </div>
        <div className="space-y-1.5 p-3">
          <div className="h-2 w-2/3 rounded bg-amber-200/70" />
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <div className="h-8 rounded bg-slate-200/80" />
            <div className="h-8 rounded bg-slate-200/80" />
          </div>
        </div>
      </div>
    );
  }

  if (template.id === 'holiday-explorer') {
    return (
      <div className="overflow-hidden rounded-t-lg border-b border-border bg-teal-50/60">
        <div className="flex h-36 flex-col justify-between rounded-b-xl bg-gradient-to-br from-teal-600 via-teal-700 to-amber-500 p-4 text-white">
          <span className="inline-block w-fit rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider">
            Holiday Explorer
          </span>
          <div>
            <p className="text-lg font-extrabold leading-tight">
              {quotation?.destination || 'Munnar'} Trip
            </p>
            <p className="mt-0.5 text-[10px] text-white/90">
              {quotation?.travellers || 4} Travellers · {quotation?.customerName || 'Guest'}
            </p>
          </div>
          <div className="flex gap-1.5">
            <span className="rounded bg-white/20 px-2 py-0.5 text-[9px] font-semibold">
              {quotation?.number}
            </span>
            <span className="rounded bg-amber-400/90 px-2 py-0.5 text-[9px] font-bold text-slate-900">
              {formatCurrency(quotation?.totalAmount || 0)}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-3">
          <div className="h-10 rounded-md border border-teal-200 bg-white" />
          <div className="h-10 rounded-md border border-teal-200 bg-white" />
          <div className="h-10 rounded-md border border-teal-200 bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-t-lg border-b border-border bg-white">
      <div className="flex h-36 flex-col justify-between border-t-4 border-primary bg-white p-4">
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[9px] font-bold uppercase tracking-wider text-primary">
              PV Holidays &amp; Trips
            </span>
            <p className="mt-1 text-base font-bold text-foreground">
              {quotation?.destination || 'Munnar'} Proposal
            </p>
          </div>
          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-primary">
            {quotation?.number}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-md border border-border bg-slate-50 p-2 text-[9px]">
          <div>
            <p className="text-muted-foreground">Prepared for</p>
            <p className="font-semibold text-foreground">{quotation?.customerName || 'Guest'}</p>
          </div>
          <div className="text-right">
            <p className="text-muted-foreground">Total Package</p>
            <p className="font-bold text-primary">
              {formatCurrency(quotation?.totalAmount || 0)}
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-1.5 border-t border-border bg-slate-50/70 p-3">
        <div className="h-2.5 w-full rounded bg-slate-200" />
        <div className="h-2.5 w-4/5 rounded bg-slate-200" />
        <div className="h-2.5 w-3/5 rounded bg-blue-200/80" />
      </div>
    </div>
  );
}

export function TemplateGalleryPage() {
  const { quotationId } = useParams();
  const { can } = useAuth();
  const { toast } = useToast();

  const canView = can('quotation.view');
  const canEdit = can('quotation.edit_draft');
  const canDownloadPdf = can('quotation.download_pdf');

  const [templates, setTemplates] = useState([]);
  const [quotation, setQuotation] = useState(null);
  const [savedDocs, setSavedDocs] = useState([]);
  const [selectedIds, setSelectedIds] = useState(['modern-professional']);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [previewPayload, setPreviewPayload] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tplRes, qtRes, docsRes] = await Promise.all([
        crmApi.getDesignerTemplates(),
        crmApi.getCustomerQuotationView(quotationId),
        crmApi.getDesignerSavedDocuments(quotationId),
      ]);
      setTemplates(tplRes.templates || []);
      setQuotation(qtRes);
      setSavedDocs(docsRes || []);
    } catch (err) {
      toast({
        title: 'Unable to load template gallery',
        description: err.friendlyMessage || 'Could not load quotation designer data.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [quotationId, toast]);

  useEffect(() => {
    if (canView) loadData();
  }, [canView, loadData]);

  if (!canView) return <ForbiddenPage />;

  function toggleSelected(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function openQuickPreview(tpl) {
    setPreviewTemplate(tpl);
    setPreviewLoading(true);
    setPreviewPayload(null);
    try {
      const data = await crmApi.getDesignerPayload(quotationId, tpl.id);
      setPreviewPayload(data);
    } catch (err) {
      toast({
        title: 'Preview failed',
        description: err.friendlyMessage || 'Could not load template preview.',
        variant: 'error',
      });
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleDownloadSelected() {
    if (selectedIds.length === 0) return;
    setDownloading(true);
    try {
      for (const tplId of selectedIds) {
        await crmApi.downloadDesignerPdf(
          quotationId,
          tplId,
          `PV-Holidays-${quotation?.number || 'QT'}-${tplId}.pdf`
        );
      }
      toast({
        title: selectedIds.length === 1 ? 'PDF downloaded' : `${selectedIds.length} separate PDFs downloaded`,
        description: 'Each selected design was exported as an individual A4 PDF.',
      });
    } catch (err) {
      toast({
        title: 'PDF export failed',
        description: err.friendlyMessage || 'Could not generate PDF with local Chrome.',
        variant: 'error',
      });
    } finally {
      setDownloading(false);
    }
  }

  function latestRevisionFor(tplId) {
    const match = savedDocs.find((d) => d.templateId === tplId && d.isActive);
    return match ? match.revisionNumber : null;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/quotations/${quotationId}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Quotation Preview
        </Link>

        {canDownloadPdf && (
          <Button
            size="sm"
            disabled={selectedIds.length === 0 || downloading || loading}
            onClick={handleDownloadSelected}
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {downloading
              ? 'Exporting A4 PDF(s)…'
              : `Download ${selectedIds.length || ''} Selected PDF${selectedIds.length === 1 ? '' : 's'}`}
          </Button>
        )}
      </div>

      <PageHeader
        title={`Quotation Designer — ${quotation?.number || ''}`}
        description={
          quotation
            ? `${quotation.customerName} · ${quotation.destination} · ${formatDateRange(quotation.travelDate, quotation.returnDate)} · ${formatCurrency(quotation.totalAmount)} (customer-safe)`
            : 'Choose one or more visual proposal templates. Pricing remains locked to the backend engine.'
        }
      />

      <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-slate-700">
        <Sparkles className="h-4 w-4 shrink-0 text-primary" />
        <span>
          Visual templates customize presentation only — they never alter quotation pricing, approval status, or Budget / Comfort / Premium alternatives.
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
          Loading template gallery…
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {templates.map((tpl) => {
            const isSelected = selectedIds.includes(tpl.id);
            const savedRev = latestRevisionFor(tpl.id);

            return (
              <Card
                key={tpl.id}
                className={cn(
                  'overflow-hidden bg-white transition-all',
                  isSelected ? 'border-primary ring-2 ring-primary/20' : 'border-border'
                )}
              >
                <TemplateMiniPreview template={tpl} quotation={quotation} />
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{tpl.name}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">{tpl.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSelected(tpl.id)}
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors',
                        isSelected
                          ? 'border-primary bg-primary text-white'
                          : 'border-slate-300 bg-white hover:border-primary'
                      )}
                      aria-label={`Select ${tpl.name}`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral" className="text-[10px]">
                      {tpl.category}
                    </Badge>
                    {savedRev && (
                      <Badge variant="success" className="text-[10px]">
                        Customized v{savedRev}
                      </Badge>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600">
                    <strong>Best for:</strong> {tpl.bestFor}
                  </p>

                  <div className="flex items-center gap-2 border-t border-border pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-xs"
                      onClick={() => openQuickPreview(tpl)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </Button>
                    {canEdit && (
                      <Link
                        to={`/quotations/${quotationId}/designer/${tpl.id}`}
                        className="flex-1"
                      >
                        <Button size="sm" className="w-full text-xs">
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Design
                        </Button>
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Preview Modal */}
      <Dialog
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={`Template Preview — ${previewTemplate?.name || ''}`}
        description="Customer-safe live preview using the exact quotation totals from the backend."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setPreviewTemplate(null)}>
              Close
            </Button>
            {canEdit && previewTemplate && (
              <Link to={`/quotations/${quotationId}/designer/${previewTemplate.id}`}>
                <Button>
                  <Palette className="h-3.5 w-3.5" />
                  Customize in Designer
                </Button>
              </Link>
            )}
          </>
        }
      >
        {previewLoading ? (
          <div className="flex items-center justify-center py-12 text-xs text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
            Rendering preview…
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto rounded-lg border border-border bg-slate-50/60 p-4">
            {(previewPayload?.document?.sections || [])
              .filter((s) => s.visible !== false && s.type !== 'page_break')
              .map((sec) => (
                <div key={sec.id} className="rounded-md border border-border bg-white p-3.5">
                  <p className="text-xs font-semibold text-foreground">{sec.title}</p>
                  {sec.type === 'pricing' ? (
                    <div className="mt-2 flex items-center justify-between rounded bg-blue-50/70 px-3 py-2 text-xs">
                      <span>Total Package Price (Customer-Facing)</span>
                      <strong className="text-primary">
                        {formatCurrency(previewPayload?.quotation?.totalAmount || 0)}
                      </strong>
                    </div>
                  ) : (
                    <div
                      className="prose prose-sm mt-1.5 max-w-none text-xs text-slate-700"
                      dangerouslySetInnerHTML={{ __html: sec.html || '' }}
                    />
                  )}
                </div>
              ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}
