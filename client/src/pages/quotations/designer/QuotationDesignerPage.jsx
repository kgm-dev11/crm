import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { ForbiddenPage } from '@/pages/auth/ForbiddenPage';
import { SectionRichEditor } from './SectionRichEditor';
import { cn, formatCurrency, formatDateRange, generateId } from '@/lib/utils';

const ADDABLE_SECTIONS = [
  { type: 'custom_text', label: 'Custom Text Section' },
  { type: 'welcome', label: 'Welcome Message' },
  { type: 'destination_intro', label: 'Destination Intro' },
  { type: 'destination_gallery', label: 'Destination Photos' },
  { type: 'room_gallery', label: 'Room Photos' },
  { type: 'hotel_details', label: 'Hotel Details' },
  { type: 'transport', label: 'Transport Details' },
  { type: 'meals', label: 'Food & Meals' },
  { type: 'activities', label: 'Sightseeing & Activities' },
  { type: 'page_break', label: 'Page Break' },
];

export function QuotationDesignerPage() {
  const { quotationId, templateId } = useParams();
  const { can } = useAuth();
  const { toast } = useToast();

  const canEdit = can('quotation.edit_draft');
  const canDownloadPdf = can('quotation.download_pdf');

  const [payload, setPayload] = useState(null);
  const [title, setTitle] = useState('');
  const [sections, setSections] = useState([]);
  const [media, setMedia] = useState([]);
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [savedRev, setSavedRev] = useState(0);
  const [addType, setAddType] = useState('custom_text');

  const fileInputRef = useRef(null);

  const loadDesigner = useCallback(async () => {
    setLoading(true);
    try {
      const data = await crmApi.getDesignerPayload(quotationId, templateId);
      setPayload(data);
      setTitle(data.document.title || '');
      setSections(Array.isArray(data.document.sections) ? data.document.sections : []);
      setMedia(Array.isArray(data.media) ? data.media : []);
      setSavedRev(data.document.revisionNumber || 0);
      setActiveSectionId(data.document.sections?.[0]?.id || null);
      setIsDirty(false);
    } catch (err) {
      toast({
        title: 'Could not open designer',
        description: err.friendlyMessage || 'Failed to load quotation document.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [quotationId, templateId, toast]);

  useEffect(() => {
    if (canEdit) loadDesigner();
  }, [canEdit, loadDesigner]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  if (!canEdit) return <ForbiddenPage />;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        Loading Quotation Designer…
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Unable to load quotation template.
      </div>
    );
  }

  const { template, quotation } = payload;
  const activeSection = sections.find((s) => s.id === activeSectionId) || null;

  function updateSection(id, patch) {
    setIsDirty(true);
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function moveSection(index, delta) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= sections.length) return;
    setIsDirty(true);
    setSections((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  function duplicateSection(sec) {
    setIsDirty(true);
    const clone = {
      ...sec,
      id: generateId('sec'),
      title: `${sec.title} (Copy)`,
      images: Array.isArray(sec.images) ? [...sec.images] : [],
    };
    setSections((prev) => {
      const idx = prev.findIndex((s) => s.id === sec.id);
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      return copy;
    });
    setActiveSectionId(clone.id);
  }

  function deleteSection(id) {
    if (!window.confirm('Remove this section from the quotation document?')) return;
    setIsDirty(true);
    setSections((prev) => prev.filter((s) => s.id !== id));
    if (activeSectionId === id) setActiveSectionId(null);
  }

  function handleAddSection() {
    const meta = ADDABLE_SECTIONS.find((a) => a.type === addType) || ADDABLE_SECTIONS[0];
    const newSec = {
      id: generateId('sec'),
      type: meta.type,
      title: meta.type === 'page_break' ? 'Page Break' : meta.label,
      html: meta.type === 'page_break' ? '' : '<p>Add your custom description here…</p>',
      visible: true,
      images: [],
      layout: 'grid-2',
    };
    setIsDirty(true);
    setSections((prev) => [...prev, newSec]);
    setActiveSectionId(newSec.id);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await crmApi.saveDesignerDocument(quotationId, templateId, {
        title: title.trim() || `${quotation.destination} — ${template.name}`,
        sections,
      });
      setSavedRev(saved.revisionNumber);
      setIsDirty(false);
      toast({
        title: `Design saved (Rev v${saved.revisionNumber})`,
        description: 'Document customization saved without changing quotation totals.',
      });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err.friendlyMessage || 'Could not save document revision.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleExportPdf() {
    setExporting(true);
    try {
      if (isDirty) {
        const saved = await crmApi.saveDesignerDocument(quotationId, templateId, {
          title: title.trim() || `${quotation.destination} — ${template.name}`,
          sections,
        });
        setSavedRev(saved.revisionNumber);
        setIsDirty(false);
      }
      await crmApi.downloadDesignerPdf(
        quotationId,
        templateId,
        `PV-Holidays-${quotation.number}-${templateId}.pdf`
      );
      toast({
        title: 'A4 PDF downloaded',
        description: `Exported ${template.name} via local Chrome PDF engine.`,
      });
    } catch (err) {
      toast({
        title: 'PDF export failed',
        description: err.friendlyMessage || 'Could not generate PDF.',
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleUploadImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast({
        title: 'Unsupported file type',
        description: 'Upload JPEG, PNG, or WebP images only.',
        variant: 'error',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Maximum image size is 5 MB.',
        variant: 'error',
      });
      return;
    }

    setUploading(true);
    try {
      const asset = await crmApi.uploadDesignerMedia(quotationId, file, '');
      setMedia((prev) => [asset, ...prev]);
      if (activeSection && activeSection.type !== 'pricing' && activeSection.type !== 'page_break') {
        updateSection(activeSection.id, {
          images: [
            ...(activeSection.images || []),
            {
              assetId: asset.id,
              url: asset.url,
              caption: asset.filename.replace(/\.[^.]+$/, ''),
              widthPct: 100,
              heightPx: 180,
            },
          ],
        });
      }
      toast({
        title: 'Image uploaded',
        description: `Added ${asset.filename} to quotation media library.`,
      });
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: err.friendlyMessage || 'Could not upload image.',
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  }

  function attachExistingAsset(asset) {
    if (!activeSection || activeSection.type === 'pricing' || activeSection.type === 'page_break') {
      toast({
        title: 'Select a content section first',
        description: 'Click any section in the outline before inserting an image.',
        variant: 'error',
      });
      return;
    }
    updateSection(activeSection.id, {
      images: [
        ...(activeSection.images || []),
        {
          assetId: asset.id,
          url: asset.url,
          caption: asset.caption || asset.filename.replace(/\.[^.]+$/, ''),
          widthPct: 100,
          heightPx: 180,
        },
      ],
    });
  }

  function updateSectionImage(sec, imgIdx, patch) {
    const nextImgs = [...(sec.images || [])];
    nextImgs[imgIdx] = { ...nextImgs[imgIdx], ...patch };
    updateSection(sec.id, { images: nextImgs });
  }

  function removeSectionImage(sec, imgIdx) {
    const nextImgs = (sec.images || []).filter((_, i) => i !== imgIdx);
    updateSection(sec.id, { images: nextImgs });
  }

  const coverBannerClass =
    template.id === 'luxury-magazine'
      ? 'bg-gradient-to-br from-slate-900 to-slate-800 text-white border-b-4 border-amber-600'
      : template.id === 'holiday-explorer'
        ? 'bg-gradient-to-br from-teal-600 via-teal-700 to-amber-500 text-white rounded-b-xl'
        : 'bg-white text-slate-900 border-t-4 border-primary border-b border-border';

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-white px-4 py-2.5 shadow-subtle">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to={`/quotations/${quotationId}/designer`}
            onClick={(e) => {
              if (isDirty && !window.confirm('Discard unsaved design changes?')) {
                e.preventDefault();
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Gallery
          </Link>
          <span className="h-4 w-px bg-border" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-foreground">{template.name}</p>
              <Badge variant="neutral" className="text-[10px]">
                {savedRev > 0 ? `Rev v${savedRev}` : 'Unsaved draft'}
              </Badge>
              {isDirty && (
                <Badge variant="warning" className="text-[10px]">
                  Unsaved changes
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {quotation.number} · {quotation.customerName} · {quotation.destination}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={handleSave}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? 'Saving…' : 'Save Design'}
          </Button>
          {canDownloadPdf && (
            <Button size="sm" disabled={exporting} onClick={handleExportPdf}>
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exporting ? 'Exporting…' : 'Download A4 PDF'}
            </Button>
          )}
        </div>
      </div>

      {/* 3-Column Designer Workspace */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left: Section Outline & Add */}
        <div className="space-y-3 xl:col-span-3">
          <Card>
            <CardContent className="space-y-3 p-3.5">
              <p className="text-xs font-semibold text-foreground">Document Outline</p>
              <div className="max-h-[58vh] space-y-1 overflow-y-auto pr-0.5">
                {sections.map((sec, idx) => {
                  const isActive = sec.id === activeSectionId;
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setActiveSectionId(sec.id)}
                      className={cn(
                        'flex cursor-pointer items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-xs transition-colors',
                        isActive
                          ? 'border-primary bg-blue-50/70 font-medium text-primary'
                          : 'border-transparent hover:bg-slate-50',
                        sec.visible === false && 'opacity-50'
                      )}
                    >
                      <span className="truncate">
                        {sec.type === 'page_break' ? '— Page Break —' : sec.title || sec.type}
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); moveSection(idx, -1); }}
                          className="rounded p-0.5 hover:bg-white"
                          title="Move up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); moveSection(idx, 1); }}
                          className="rounded p-0.5 hover:bg-white"
                          title="Move down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSection(sec.id, { visible: sec.visible === false ? true : false });
                          }}
                          className="rounded p-0.5 hover:bg-white"
                          title="Toggle visibility"
                        >
                          {sec.visible === false ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <Label className="text-[11px]">Add Section / Page Break</Label>
                <div className="flex gap-1.5">
                  <Select
                    value={addType}
                    onChange={(e) => setAddType(e.target.value)}
                    className="h-8 flex-1 text-xs"
                  >
                    {ADDABLE_SECTIONS.map((a) => (
                      <option key={a.type} value={a.type}>
                        {a.label}
                      </option>
                    ))}
                  </Select>
                  <Button size="sm" variant="outline" className="h-8 px-2" onClick={handleAddSection}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Center: Live Editable A4 Canvas */}
        <div className="xl:col-span-6">
          <div className="mx-auto max-w-[780px] overflow-hidden rounded-lg border border-border bg-white shadow-sm">
            {sections
              .filter((s) => s.visible !== false)
              .map((sec) => {
                const isSelected = sec.id === activeSectionId;

                if (sec.type === 'page_break') {
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setActiveSectionId(sec.id)}
                      className={cn(
                        'flex cursor-pointer items-center justify-center border-y border-dashed border-slate-300 bg-slate-50 py-2 text-[10px] font-medium uppercase tracking-wider text-slate-400',
                        isSelected && 'bg-blue-50 text-primary'
                      )}
                    >
                      PDF Page Break
                    </div>
                  );
                }

                if (sec.type === 'cover') {
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setActiveSectionId(sec.id)}
                      className={cn(
                        'cursor-pointer p-7 transition-all',
                        coverBannerClass,
                        isSelected && 'ring-2 ring-inset ring-primary'
                      )}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-80">
                        PV Holidays &amp; Trips · {template.name}
                      </p>
                      <h1 className="mt-2 font-serif text-2xl font-bold">{sec.title}</h1>
                      <div
                        className="mt-1 text-xs opacity-90"
                        dangerouslySetInnerHTML={{ __html: sec.html || '' }}
                      />
                      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-current/15 pt-3 text-[11px] sm:grid-cols-4">
                        <div><span className="opacity-70">Guest</span><p className="font-semibold">{quotation.customerName}</p></div>
                        <div><span className="opacity-70">Ref</span><p className="font-mono font-semibold">{quotation.number}</p></div>
                        <div><span className="opacity-70">Dates</span><p className="font-semibold">{formatDateRange(quotation.travelDate, quotation.returnDate)}</p></div>
                        <div><span className="opacity-70">Total</span><p className="font-bold">{formatCurrency(quotation.totalAmount)}</p></div>
                      </div>
                    </div>
                  );
                }

                if (sec.type === 'pricing') {
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setActiveSectionId(sec.id)}
                      className={cn(
                        'border-b border-border p-5',
                        isSelected && 'bg-blue-50/20 ring-2 ring-inset ring-primary/40'
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <h2 className="text-sm font-bold text-foreground">{sec.title}</h2>
                        <Badge variant="neutral" className="gap-1 text-[10px]">
                          <Lock className="h-2.5 w-2.5" />
                          Locked to Backend Pricing Engine
                        </Badge>
                      </div>
                      <div className="space-y-1.5 rounded-lg border border-blue-200 bg-blue-50/60 p-4 text-xs">
                        <div className="flex justify-between"><span>Package Subtotal ({quotation.travellers} Pax)</span><strong>{formatCurrency(quotation.subtotalAmount)}</strong></div>
                        {quotation.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-700"><span>Special Discount</span><strong>− {formatCurrency(quotation.discountAmount)}</strong></div>
                        )}
                        <div className="flex justify-between"><span>Taxable Amount</span><strong>{formatCurrency(quotation.taxableAmount)}</strong></div>
                        <div className="flex justify-between"><span>Taxes &amp; GST</span><strong>{formatCurrency(quotation.taxAmount)}</strong></div>
                        <div className="mt-2 flex justify-between border-t-2 border-primary pt-2 text-sm font-bold text-primary">
                          <span>Total Package Price</span>
                          <span>{formatCurrency(quotation.totalAmount)}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={sec.id}
                    onClick={() => setActiveSectionId(sec.id)}
                    className={cn(
                      'border-b border-border p-5 transition-all',
                      template.id === 'holiday-explorer' && 'm-3 rounded-lg border border-teal-200 bg-teal-50/40',
                      isSelected && 'ring-2 ring-inset ring-primary/50'
                    )}
                  >
                    <h2 className="mb-2 text-sm font-bold text-foreground">{sec.title}</h2>
                    {isSelected ? (
                      <SectionRichEditor
                        html={sec.html || ''}
                        onChange={(nextHtml) => updateSection(sec.id, { html: nextHtml })}
                      />
                    ) : (
                      <div
                        className="prose prose-sm max-w-none cursor-text text-xs text-slate-700 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                        dangerouslySetInnerHTML={{ __html: sec.html || '<p>Click to edit…</p>' }}
                      />
                    )}

                    {Array.isArray(sec.images) && sec.images.length > 0 && (
                      <div
                        className={cn(
                          'mt-3 grid gap-2.5',
                          sec.layout === 'grid-3'
                            ? 'grid-cols-3'
                            : sec.layout === 'full'
                              ? 'grid-cols-1'
                              : 'grid-cols-2'
                        )}
                      >
                        {sec.images.map((img, i) => (
                          <figure key={`${img.assetId}-${i}`} className="overflow-hidden rounded-md border border-border bg-white">
                            <img
                              src={img.url}
                              alt={img.caption || 'Travel photo'}
                              style={{ height: `${img.heightPx || 160}px`, width: `${img.widthPct || 100}%` }}
                              className="object-cover"
                            />
                            {img.caption && (
                              <figcaption className="px-2 py-1 text-[10px] italic text-muted-foreground">
                                {img.caption}
                              </figcaption>
                            )}
                          </figure>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        {/* Right: Inspector & Media Library */}
        <div className="space-y-3 xl:col-span-3">
          <Card>
            <CardContent className="space-y-3 p-3.5">
              <p className="text-xs font-semibold text-foreground">Document Title</p>
              <Input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsDirty(true);
                }}
                className="h-8 text-xs"
              />
            </CardContent>
          </Card>

          {activeSection && (
            <Card>
              <CardContent className="space-y-3 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">Section Settings</p>
                  <div className="flex gap-1">
                    {activeSection.type !== 'cover' && activeSection.type !== 'pricing' && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2"
                          title="Duplicate section"
                          onClick={() => duplicateSection(activeSection)}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-red-600 hover:bg-red-50"
                          title="Delete section"
                          onClick={() => deleteSection(activeSection.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {activeSection.type !== 'page_break' && (
                  <div className="space-y-1">
                    <Label className="text-[11px]">Heading</Label>
                    <Input
                      value={activeSection.title || ''}
                      onChange={(e) => updateSection(activeSection.id, { title: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                )}

                {activeSection.type !== 'pricing' && activeSection.type !== 'page_break' && (
                  <div className="space-y-1">
                    <Label className="text-[11px]">Image Grid Layout</Label>
                    <Select
                      value={activeSection.layout || 'grid-2'}
                      onChange={(e) => updateSection(activeSection.id, { layout: e.target.value })}
                      className="h-8 text-xs"
                    >
                      <option value="full">Full Width (1 Column)</option>
                      <option value="grid-2">Grid (2 Columns)</option>
                      <option value="grid-3">Gallery (3 Columns)</option>
                    </Select>
                  </div>
                )}

                {Array.isArray(activeSection.images) && activeSection.images.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-2">
                    <p className="text-[11px] font-medium text-muted-foreground">Section Images</p>
                    {activeSection.images.map((img, i) => (
                      <div key={`${img.assetId}-${i}`} className="space-y-1.5 rounded border border-border bg-slate-50/70 p-2 text-[11px]">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-medium">Photo {i + 1}</span>
                          <button
                            type="button"
                            onClick={() => removeSectionImage(activeSection, i)}
                            className="text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                        <Input
                          placeholder="Caption…"
                          value={img.caption || ''}
                          onChange={(e) => updateSectionImage(activeSection, i, { caption: e.target.value })}
                          className="h-7 text-[11px]"
                        />
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">Height</span>
                          <input
                            type="range"
                            min="100"
                            max="360"
                            value={img.heightPx || 160}
                            onChange={(e) => updateSectionImage(activeSection, i, { heightPx: Number(e.target.value) })}
                            className="flex-1"
                          />
                          <span className="w-8 text-right font-mono text-[10px]">{img.heightPx || 160}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Media Library */}
          <Card>
            <CardContent className="space-y-3 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">Photographs</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadImage}
                  className="hidden"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[11px]"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                  Upload
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">
                JPEG, PNG, or WebP (max 5 MB). Stored on local disk, never base64 in Postgres.
              </p>

              {media.length === 0 ? (
                <div className="rounded-md border border-dashed border-slate-300 py-6 text-center text-[11px] text-muted-foreground">
                  <ImagePlus className="mx-auto mb-1 h-5 w-5 text-slate-400" />
                  No photos uploaded yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {media.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => attachExistingAsset(asset)}
                      className="group overflow-hidden rounded border border-border bg-white text-left hover:border-primary"
                      title="Click to insert into selected section"
                    >
                      <img src={asset.url} alt={asset.filename} className="h-16 w-full object-cover" />
                      <p className="truncate px-1.5 py-1 text-[10px] text-slate-600 group-hover:text-primary">
                        + Insert
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
