import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Eye,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { ForbiddenPage } from '@/pages/auth/ForbiddenPage';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, generateId } from '@/lib/utils';

const SERVICE_CATEGORIES = [
  'Hotel Accommodation',
  'Transportation',
  'Meals',
  'Activities & Sightseeing',
  'Flights',
  'Tickets & Entry Fees',
  'Tour Guide',
  'Other Services',
];

const UNIT_TYPES = [
  { value: 'PER_PERSON', label: 'Per Person' },
  { value: 'PER_ROOM', label: 'Room' },
  { value: 'PER_NIGHT', label: 'Night' },
  { value: 'PER_VEHICLE', label: 'Vehicle' },
  { value: 'PER_DAY', label: 'Day' },
  { value: 'PER_TRIP', label: 'Trip' },
  { value: 'PER_TICKET', label: 'Ticket' },
  { value: 'PER_MEAL', label: 'Meal' },
  { value: 'FIXED_PACKAGE', label: 'Fixed Package' },
  { value: 'OTHER', label: 'Other' },
];

const MARKUP_TYPES = [
  { value: 'NONE', label: 'No Markup' },
  { value: 'FIXED', label: 'Fixed (₹)' },
  { value: 'PERCENTAGE', label: 'Percentage (%)' },
  { value: 'MANUAL', label: 'Manual Selling Price' },
];

function createEmptyItem(category = 'Hotel Accommodation') {
  return {
    localId: generateId('li'),
    category,
    description: '',
    supplierName: '',
    unitType:
      category === 'Hotel Accommodation'
        ? 'PER_ROOM'
        : category === 'Transportation'
          ? 'PER_VEHICLE'
          : category === 'Meals'
            ? 'PER_MEAL'
            : category === 'Activities & Sightseeing'
              ? 'PER_PERSON'
              : 'FIXED_PACKAGE',
    quantity: 1,
    multiplier: 1,
    supplierCostPerUnit: 0,
    markupType: 'NONE',
    markupValue: 0,
    manualSellingPrice: '',
    isTaxable: true,
    internalNotes: '',
  };
}

function buildArunSampleItems() {
  return [
    {
      ...createEmptyItem('Hotel Accommodation'),
      description: 'Tea County Munnar — 2 Deluxe Rooms (3 Nights)',
      supplierName: 'KTDC Tea County',
      unitType: 'PER_ROOM',
      quantity: 2,
      multiplier: 3,
      supplierCostPerUnit: 3000,
    },
    {
      ...createEmptyItem('Transportation'),
      description: 'Private AC Innova Crysta (4 Days + Cochin Transfers)',
      supplierName: 'Kerala Scenic Drives',
      unitType: 'PER_VEHICLE',
      quantity: 1,
      multiplier: 4,
      supplierCostPerUnit: 2500,
    },
    {
      ...createEmptyItem('Meals'),
      description: 'Daily Breakfast & Dinner (Pure Veg)',
      supplierName: 'Tea County Kitchen',
      unitType: 'PER_PERSON',
      quantity: 4,
      multiplier: 1,
      supplierCostPerUnit: 1000,
    },
    {
      ...createEmptyItem('Activities & Sightseeing'),
      description: 'Eravikulam National Park & Mattupetty Boating',
      supplierName: 'Highrange Eco Trails',
      unitType: 'PER_PERSON',
      quantity: 4,
      multiplier: 1,
      supplierCostPerUnit: 750,
    },
  ];
}

export function QuotationBuilderPage({ mode = 'create' }) {
  const { quotationId } = useParams();
  const effectiveMode = quotationId ? (mode === 'revise' ? 'revise' : 'edit') : 'create';
  const isEditing = effectiveMode === 'edit';
  const isRevising = effectiveMode === 'revise';

  const navigate = useNavigate();
  const { can } = useAuth();
  const { apiConnected, customers, trips, itineraries, suppliers, refreshFromApi } = useCrm();
  const { toast } = useToast();

  const canSeeInternalCost = can('quotation.view_internal_cost');
  const canSeeProfit = can('quotation.view_profit');
  const canAccessMode = isRevising
    ? can('quotation.revise')
    : isEditing
      ? can('quotation.edit_draft')
      : can('quotation.create');

  const [sourceQuotation, setSourceQuotation] = useState(null);
  const [loadingSource, setLoadingSource] = useState(Boolean(quotationId));
  const [changeNote, setChangeNote] = useState('');

  const [customerId, setCustomerId] = useState('');
  const [tripId, setTripId] = useState('');
  const [itineraryId, setItineraryId] = useState('');
  const [optionLabel, setOptionLabel] = useState('Standard Option');
  const [destination, setDestination] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [validUntil, setValidUntil] = useState('2026-12-31');
  const [inclusionsText, setInclusionsText] = useState(
    'Hotel accommodation as specified\nPrivate AC transportation with driver & tolls\nDaily breakfast at hotel'
  );
  const [exclusionsText, setExclusionsText] = useState(
    'Airfare or train tickets\nPersonal expenses, tips & optional activities'
  );
  const [internalNotes, setInternalNotes] = useState('');

  const [items, setItems] = useState(() => [createEmptyItem('Hotel Accommodation')]);
  const [overallMargin, setOverallMargin] = useState(0);
  const [discountType, setDiscountType] = useState('NONE');
  const [discountValue, setDiscountValue] = useState(0);
  const [taxRate, setTaxRate] = useState('');
  const [taxInclusive, setTaxInclusive] = useState(false);

  const [previewTab, setPreviewTab] = useState(
    can('quotation.view_internal_cost') && can('quotation.view_profit') ? 'internal' : 'customer'
  );
  const [calcResult, setCalcResult] = useState(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [calcError, setCalcError] = useState('');
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);

  const debounceRef = useRef(null);

  // Initialize defaults from first available live trip/customer (create mode only)
  useEffect(() => {
    if (quotationId || tripId || !trips.length) return;
    const defaultTrip = trips.find((t) => t.tripCode === 'TRP-2026-0181') || trips[0];
    if (defaultTrip) {
      applyTripSelection(defaultTrip.id, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips, quotationId]);

  // Prefill existing quotation when editing a draft or creating a new revision
  useEffect(() => {
    if (!quotationId || !apiConnected) return;
    let active = true;
    setLoadingSource(true);
    crmApi
      .getQuotation(quotationId)
      .then((q) => {
        if (!active) return;
        setSourceQuotation(q);
        setCustomerId(q.customerId || '');
        setTripId(q.tripId || '');
        setItineraryId(q.itineraryId || '');
        setOptionLabel(q.optionTitle || 'Standard Option');
        setDestination(q.destination || '');
        setTravelDate(q.travelDate || '');
        setReturnDate(q.returnDate || '');
        setValidUntil(q.validUntil || '');
        setInclusionsText((q.inclusions || []).join('\n'));
        setExclusionsText((q.exclusions || []).join('\n'));
        setInternalNotes(q.termsNotes || '');

        const tripRow = trips.find((t) => t.id === q.tripId);
        if (tripRow) {
          setAdults(tripRow.adultsCount || 1);
          setChildren(tripRow.childrenCount || 0);
        }

        const cfg = q.pricingConfig || {};
        setTaxRate(cfg.taxRate !== null && cfg.taxRate !== undefined ? String(cfg.taxRate) : '');
        setTaxInclusive(Boolean(cfg.taxInclusive));
        setDiscountType(cfg.discountType || (q.discountAmount > 0 ? 'FIXED' : 'NONE'));
        setDiscountValue(cfg.discountValue ?? q.discountAmount ?? 0);
        setOverallMargin(cfg.overallMargin ?? 0);

        if (Array.isArray(cfg.items) && cfg.items.length > 0) {
          setItems(
            cfg.items.map((it) => ({
              localId: generateId('li'),
              category: it.category || 'Other Services',
              description: it.description || '',
              supplierName: it.supplierName || '',
              unitType: it.unitType || 'FIXED_PACKAGE',
              quantity: it.quantity || 1,
              multiplier: it.multiplier || 1,
              supplierCostPerUnit: it.supplierCostPerUnit ?? it.unitCost ?? 0,
              markupType: it.markupType || 'NONE',
              markupValue: it.markupValue ?? 0,
              manualSellingPrice:
                it.markupType === 'MANUAL' && it.sellingPriceTotal !== undefined
                  ? String(it.sellingPriceTotal)
                  : '',
              isTaxable: it.isTaxable !== false,
              internalNotes: '',
            }))
          );
        } else if (Array.isArray(q.items) && q.items.length > 0) {
          setItems(
            q.items.map((it) => ({
              localId: generateId('li'),
              category: it.category || 'Other Services',
              description: it.description || '',
              supplierName: '',
              unitType: 'FIXED_PACKAGE',
              quantity: it.quantity || 1,
              multiplier: 1,
              supplierCostPerUnit: it.unitCost ?? 0,
              markupType: 'NONE',
              markupValue: 0,
              manualSellingPrice: '',
              isTaxable: true,
              internalNotes: '',
            }))
          );
        }
        setIsDirty(false);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: 'Could not load quotation',
          description: err.friendlyMessage || 'Quotation not found.',
          variant: 'error',
        });
      })
      .finally(() => {
        if (active) setLoadingSource(false);
      });
    return () => {
      active = false;
    };
  }, [quotationId, apiConnected, trips, toast]);

  const applyTripSelection = useCallback(
    (selectedTripId, markDirty = true) => {
      setTripId(selectedTripId);
      const t = trips.find((row) => row.id === selectedTripId);
      if (!t) return;
      setCustomerId(t.customerId || '');
      setDestination(t.destination || '');
      setTravelDate(t.startDate || '');
      setReturnDate(t.endDate || '');
      setAdults(t.adultsCount || 1);
      setChildren(t.childrenCount || 0);
      const matchingItin = itineraries.find((i) => i.tripId === t.id);
      setItineraryId(matchingItin?.id || '');
      if (markDirty) setIsDirty(true);
    },
    [trips, itineraries]
  );

  const customerTrips = useMemo(() => {
    if (!customerId) return trips;
    return trips.filter((t) => t.customerId === customerId);
  }, [trips, customerId]);

  const selectedCustomer = customers.find((c) => c.id === customerId);

  const buildPricingPayload = useCallback(() => {
    return {
      marginAmount: Number(overallMargin) || 0,
      discountType,
      discountValue: discountType === 'NONE' ? 0 : Number(discountValue) || 0,
      taxRate: taxRate === '' ? null : Number(taxRate),
      taxInclusive,
      items: items.map((item) => ({
        category: item.category,
        description: item.description.trim() || `${item.category} Service`,
        unitType: item.unitType,
        quantity: Number(item.quantity),
        multiplier: Number(item.multiplier),
        supplierCostPerUnit: Number(item.supplierCostPerUnit),
        markupType: item.markupType,
        markupValue: item.markupType === 'FIXED' || item.markupType === 'PERCENTAGE' ? Number(item.markupValue) : 0,
        ...(item.markupType === 'MANUAL' && item.manualSellingPrice !== ''
          ? { manualSellingPrice: Number(item.manualSellingPrice) }
          : {}),
        isTaxable: item.isTaxable,
      })),
    };
  }, [items, overallMargin, discountType, discountValue, taxRate, taxInclusive]);

  // Debounced authoritative backend pricing calculation
  useEffect(() => {
    if (!apiConnected || items.length === 0) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setCalcLoading(true);
      setCalcError('');
      try {
        const res = await crmApi.calculateQuotation(buildPricingPayload());
        setCalcResult(res);
      } catch (err) {
        setCalcError(err.friendlyMessage || 'Invalid pricing input.');
      } finally {
        setCalcLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [apiConnected, items, overallMargin, discountType, discountValue, taxRate, taxInclusive, buildPricingPayload]);

  function updateItem(localId, field, value) {
    setIsDirty(true);
    setItems((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, [field]: value } : item))
    );
  }

  function addItem(category = 'Other Services') {
    setIsDirty(true);
    setItems((prev) => [...prev, createEmptyItem(category)]);
  }

  function removeItemConfirmed() {
    if (!confirmRemoveId) return;
    setIsDirty(true);
    setItems((prev) => prev.filter((i) => i.localId !== confirmRemoveId));
    setConfirmRemoveId(null);
  }

  function loadArunSample() {
    setIsDirty(true);
    setItems(buildArunSampleItems());
    setOverallMargin(7000);
    setDiscountType('NONE');
    setDiscountValue(0);
    setTaxRate('5');
    setTaxInclusive(false);
    setOptionLabel('Standard Family Package');
    toast({
      title: 'Sample items loaded',
      description: 'Arun Kumar Munnar example (₹35,000 cost + ₹7,000 markup).',
      variant: 'info',
    });
  }

  function handleBackClick(e) {
    if (isDirty && !window.confirm('You have unsaved quotation changes. Discard and leave?')) {
      e.preventDefault();
    }
  }

  async function handleSave() {
    if (!apiConnected) {
      toast({
        title: 'Backend unavailable',
        description: 'Start the Express server to save quotations to Neon PostgreSQL.',
        variant: 'error',
      });
      return;
    }
    if (!customerId || !tripId) {
      toast({
        title: 'Missing customer or trip',
        description: 'Select an existing customer and trip before saving.',
        variant: 'error',
      });
      return;
    }
    if (items.length === 0) {
      toast({
        title: 'Add at least one service item',
        description: 'A quotation requires at least one travel service line item.',
        variant: 'error',
      });
      return;
    }
    if (calcError) {
      toast({
        title: 'Fix pricing validation errors',
        description: calcError,
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...buildPricingPayload(),
        customerId,
        tripId,
        itineraryId: itineraryId || null,
        optionLabel: optionLabel.trim() || 'Standard Option',
        validUntil: validUntil || null,
        inclusions: inclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
        exclusions: exclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
        termsNotes: internalNotes.trim() || null,
        ...(changeNote.trim() ? { changeNote: changeNote.trim() } : {}),
      };

      let result;
      if (isEditing) {
        result = await crmApi.updateDraftQuotation(quotationId, payload);
        toast({
          title: 'Draft quotation updated',
          description: `${result.number} (v${result.currentVersion}) saved for ${formatCurrency(result.totalAmount)}.`,
        });
      } else if (isRevising) {
        result = await crmApi.createQuotationRevision(quotationId, payload);
        toast({
          title: `Revision v${result.currentVersion} created`,
          description: `Previous version preserved. ${result.number} v${result.currentVersion} saved as Draft.`,
        });
      } else {
        result = await crmApi.createQuotation(payload);
        toast({
          title: 'Quotation saved',
          description: `${result.number} created for ${formatCurrency(result.totalAmount)}.`,
        });
      }
      await refreshFromApi();
      setIsDirty(false);
      navigate(`/quotations/${result.id}`);
    } catch (err) {
      toast({
        title: 'Failed to save quotation',
        description: err.friendlyMessage || 'Please review all fields and try again.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  const totalTravellers = (Number(adults) || 0) + (Number(children) || 0);

  if (!canAccessMode) {
    return <ForbiddenPage />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/quotations"
          onClick={handleBackClick}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Quotations
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadArunSample}>
            <Calculator className="h-3.5 w-3.5" />
            Load Munnar Sample
          </Button>
          <Button size="sm" disabled={saving || calcLoading || Boolean(sourceQuotation?.booking)} onClick={handleSave}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving
              ? 'Saving…'
              : isRevising
                ? 'Save New Revision'
                : isEditing
                  ? 'Save Draft Changes'
                  : 'Save Quotation'}
          </Button>
        </div>
      </div>

      <PageHeader
        title={
          isRevising
            ? `Create Revision — ${sourceQuotation?.number || ''}`
            : isEditing
              ? `Edit Draft — ${sourceQuotation?.number || ''}`
              : 'Manual Quotation Builder'
        }
        description={
          isRevising
            ? `Creating a new Draft revision from v${sourceQuotation?.currentVersion || 1} (${sourceQuotation?.status || ''}). The previous version snapshot remains immutable.`
            : isEditing
              ? 'Update this Draft quotation. Totals are recalculated by the backend Decimal pricing engine.'
              : 'Build itemized quotations with separate internal supplier costs and customer selling prices, powered by the backend Decimal pricing engine.'
        }
      />

      {loadingSource && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading quotation details…
        </div>
      )}

      {sourceQuotation?.booking && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <Lock className="h-4 w-4 shrink-0" />
          This quotation is linked to booking <strong>{sourceQuotation.booking.ref}</strong> and cannot be edited or revised directly. Use Duplicate from the preview page instead.
        </div>
      )}

      {(isEditing || isRevising) && (
        <Card>
          <CardContent className="p-4">
            <div className="space-y-1.5">
              <Label>Revision / Change Note (Optional)</Label>
              <Input
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder={
                  isRevising
                    ? 'e.g. Upgraded hotel category per customer request'
                    : 'e.g. Adjusted sightseeing activities'
                }
              />
            </div>
          </CardContent>
        </Card>
      )}

      {!apiConnected && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Live pricing calculations and saving require the Express backend server (`npm run dev`).
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left Main Builder Column */}
        <div className="space-y-5 xl:col-span-8">
          {/* Section A — Customer & Trip Details */}
          <Card>
            <CardHeader>
              <CardTitle>Section A — Customer &amp; Trip Details</CardTitle>
              <CardDescription>Select an existing trip to auto-populate customer, dates, and pax.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label required>Customer</Label>
                <Select
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setIsDirty(true);
                    const match = trips.find((t) => t.customerId === e.target.value);
                    if (match) applyTripSelection(match.id);
                    else setTripId('');
                  }}
                >
                  <option value="">Select customer…</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label required>Trip</Label>
                <Select
                  value={tripId}
                  onChange={(e) => applyTripSelection(e.target.value)}
                >
                  <option value="">Select trip…</option>
                  {customerTrips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tripCode} — {t.destination}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Linked Itinerary</Label>
                <Select
                  value={itineraryId}
                  onChange={(e) => {
                    setItineraryId(e.target.value);
                    setIsDirty(true);
                  }}
                >
                  <option value="">None</option>
                  {itineraries.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Quotation Title / Option</Label>
                <Input
                  value={optionLabel}
                  onChange={(e) => {
                    setOptionLabel(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Standard Option"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Destination</Label>
                <Input value={destination} readOnly className="bg-slate-50/70" />
              </div>

              <div className="space-y-1.5">
                <Label>Valid Until</Label>
                <Input
                  type="date"
                  value={validUntil}
                  onChange={(e) => {
                    setValidUntil(e.target.value);
                    setIsDirty(true);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Travel Date</Label>
                <Input type="date" value={travelDate} readOnly className="bg-slate-50/70" />
              </div>

              <div className="space-y-1.5">
                <Label>Return Date</Label>
                <Input type="date" value={returnDate} readOnly className="bg-slate-50/70" />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <Label>Adults</Label>
                  <Input value={adults} readOnly className="bg-slate-50/70" />
                </div>
                <div className="space-y-1.5">
                  <Label>Kids</Label>
                  <Input value={children} readOnly className="bg-slate-50/70" />
                </div>
                <div className="space-y-1.5">
                  <Label>Total</Label>
                  <Input value={totalTravellers} readOnly className="bg-slate-50/70 font-semibold" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section B — Travel Service Line Items */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Section B — Travel Service Line Items</CardTitle>
                <CardDescription>
                  Enter internal supplier costs, unit multipliers (rooms × nights, vehicles × days), and markup rules.
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => addItem('Other Services')}>
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </CardHeader>

            <CardContent className="space-y-4">
              {items.length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-300 py-8 text-center text-xs text-muted-foreground">
                  No service items yet. Click &ldquo;Add Item&rdquo; or &ldquo;Load Munnar Sample&rdquo;.
                </p>
              ) : (
                items.map((item, idx) => {
                  const internalCalc = calcResult?.internal?.items?.[idx];
                  const customerCalc = calcResult?.customer?.items?.[idx];
                  return (
                    <div
                      key={item.localId}
                      className="rounded-lg border border-border bg-slate-50/40 p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="neutral">Item {idx + 1}</Badge>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                            <input
                              type="checkbox"
                              checked={item.isTaxable}
                              onChange={(e) => updateItem(item.localId, 'isTaxable', e.target.checked)}
                              className="rounded border-slate-300 text-primary focus:ring-primary"
                            />
                            Taxable
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(item.localId)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Remove service item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-1">
                          <Label>Category</Label>
                          <Select
                            value={item.category}
                            onChange={(e) => updateItem(item.localId, 'category', e.target.value)}
                            className="h-8 text-xs"
                          >
                            {SERVICE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label required>Service Description (Customer-facing)</Label>
                          <Input
                            value={item.description}
                            onChange={(e) => updateItem(item.localId, 'description', e.target.value)}
                            placeholder="e.g. Tea County Munnar — 2 Deluxe Rooms"
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Supplier (Internal)</Label>
                          <Input
                            list="supplier-options"
                            value={item.supplierName}
                            onChange={(e) => updateItem(item.localId, 'supplierName', e.target.value)}
                            placeholder="Optional supplier"
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <div className="space-y-1">
                          <Label>Unit Type</Label>
                          <Select
                            value={item.unitType}
                            onChange={(e) => updateItem(item.localId, 'unitType', e.target.value)}
                            className="h-8 text-xs"
                          >
                            {UNIT_TYPES.map((u) => (
                              <option key={u.value} value={u.value}>
                                {u.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label>Qty (rooms/veh/pax)</Label>
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            value={item.quantity}
                            onChange={(e) => updateItem(item.localId, 'quantity', e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Multiplier (nights/days)</Label>
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            value={item.multiplier}
                            onChange={(e) => updateItem(item.localId, 'multiplier', e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="inline-flex items-center gap-1 text-slate-700">
                            <Lock className="h-3 w-3 text-slate-400" />
                            Supplier Cost / Unit (₹)
                          </Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.supplierCostPerUnit}
                            onChange={(e) => updateItem(item.localId, 'supplierCostPerUnit', e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Markup Type</Label>
                          <Select
                            value={item.markupType}
                            onChange={(e) => updateItem(item.localId, 'markupType', e.target.value)}
                            className="h-8 text-xs"
                          >
                            {MARKUP_TYPES.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 border-t border-border/70 pt-3 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-wrap items-end gap-3">
                          {(item.markupType === 'FIXED' || item.markupType === 'PERCENTAGE') && (
                            <div className="w-36 space-y-1">
                              <Label>
                                {item.markupType === 'PERCENTAGE' ? 'Markup (%)' : 'Markup (₹)'}
                              </Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.markupValue}
                                onChange={(e) => updateItem(item.localId, 'markupValue', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          )}
                          {item.markupType === 'MANUAL' && (
                            <div className="w-44 space-y-1">
                              <Label>Manual Selling Total (₹)</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.manualSellingPrice}
                                onChange={(e) => updateItem(item.localId, 'manualSellingPrice', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          )}
                          <p className="pb-1 text-[11px] text-muted-foreground">
                            {item.quantity} × {item.multiplier} ={' '}
                            <strong className="text-foreground">
                              {Number(item.quantity || 1) * Number(item.multiplier || 1)} units
                            </strong>
                          </p>
                        </div>

                        {customerCalc && (
                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            {canSeeInternalCost && internalCalc && (
                              <div>
                                <span className="text-[10px] uppercase text-muted-foreground">Supplier</span>
                                <p className="font-medium tabular-nums text-slate-700">
                                  {formatCurrency(internalCalc.supplierCostTotal)}
                                </p>
                              </div>
                            )}
                            {canSeeProfit && internalCalc && (
                              <div>
                                <span className="text-[10px] uppercase text-muted-foreground">Margin</span>
                                <p
                                  className={`font-medium tabular-nums ${
                                    internalCalc.marginAmount >= 0 ? 'text-emerald-700' : 'text-red-600'
                                  }`}
                                >
                                  {formatCurrency(internalCalc.marginAmount)}
                                </p>
                              </div>
                            )}
                            <div>
                              <span className="text-[10px] uppercase text-muted-foreground">Selling</span>
                              <p className="font-semibold tabular-nums text-primary">
                                {formatCurrency(customerCalc.sellingPriceTotal)}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              <datalist id="supplier-options">
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </CardContent>
          </Card>

          {/* Section C — Overall Markup, Discount, Tax & Terms */}
          <Card>
            <CardHeader>
              <CardTitle>Section C — Quotation Markup, Discount &amp; Tax</CardTitle>
              <CardDescription>All calculations are validated and executed by the backend pricing engine.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Overall Margin (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={overallMargin}
                    onChange={(e) => {
                      setOverallMargin(e.target.value);
                      setIsDirty(true);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Discount Type</Label>
                  <Select
                    value={discountType}
                    onChange={(e) => {
                      setDiscountType(e.target.value);
                      setIsDirty(true);
                    }}
                  >
                    <option value="NONE">No Discount</option>
                    <option value="FIXED">Fixed (₹)</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{discountType === 'PERCENTAGE' ? 'Discount (%)' : 'Discount (₹)'}</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={discountType === 'NONE'}
                    value={discountValue}
                    onChange={(e) => {
                      setDiscountValue(e.target.value);
                      setIsDirty(true);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tax Rate (%)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="e.g. 5 (optional)"
                    value={taxRate}
                    onChange={(e) => {
                      setTaxRate(e.target.value);
                      setIsDirty(true);
                    }}
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={taxInclusive}
                  onChange={(e) => {
                    setTaxInclusive(e.target.checked);
                    setIsDirty(true);
                  }}
                  className="rounded border-slate-300 text-primary focus:ring-primary"
                />
                Selling prices are <strong>tax-inclusive</strong> (non-taxable items excluded automatically)
              </label>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Inclusions (one per line)</Label>
                  <Textarea
                    rows={3}
                    value={inclusionsText}
                    onChange={(e) => {
                      setInclusionsText(e.target.value);
                      setIsDirty(true);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Exclusions (one per line)</Label>
                  <Textarea
                    rows={3}
                    value={exclusionsText}
                    onChange={(e) => {
                      setExclusionsText(e.target.value);
                      setIsDirty(true);
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3 text-slate-400" />
                  Confidential Internal Notes (never shown to customer)
                </Label>
                <Textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => {
                    setInternalNotes(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Supplier negotiation notes, approval conditions..."
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Sticky Live Pricing Summary */}
        <div className="xl:col-span-4">
          <div className="sticky top-20 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm">Live Backend Summary</CardTitle>
                  {calcLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                </div>
                {canSeeInternalCost && canSeeProfit && (
                  <Tabs
                    activeTab={previewTab}
                    onChange={setPreviewTab}
                    className="mt-2 w-full justify-between"
                    tabs={[
                      { id: 'internal', label: 'Internal Cost View' },
                      { id: 'customer', label: 'Customer Preview' },
                    ]}
                  />
                )}
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                {calcError && (
                  <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2.5 text-red-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{calcError}</span>
                  </div>
                )}

                {!calcResult ? (
                  <p className="py-6 text-center text-muted-foreground">
                    Waiting for backend calculation…
                  </p>
                ) : canSeeInternalCost && canSeeProfit && previewTab === 'internal' && calcResult.internal ? (
                  <div className="space-y-2.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Supplier Cost</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(calcResult.internal.supplierCostTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Markup</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(calcResult.internal.grossMarginTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2">
                      <span className="text-muted-foreground">Selling Subtotal</span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(calcResult.customer.sellingSubtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount</span>
                      <span className="tabular-nums text-emerald-700">
                        − {formatCurrency(calcResult.customer.discountAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Taxable Amount</span>
                      <span className="tabular-nums">
                        {formatCurrency(calcResult.customer.taxableAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Tax ({calcResult.customer.taxRate}%{calcResult.customer.taxInclusive ? ' incl.' : ''})
                      </span>
                      <span className="tabular-nums">
                        {formatCurrency(calcResult.customer.taxAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-md bg-blue-50/70 px-3 py-2.5">
                      <span className="font-semibold text-foreground">Final Customer Price</span>
                      <span className="text-base font-bold tabular-nums text-primary">
                        {formatCurrency(calcResult.customer.totalAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-md border border-emerald-200 bg-emerald-50/50 px-3 py-2">
                      <span className="font-medium text-emerald-900">
                        Net Profit ({calcResult.internal.profitMarginPercent}%)
                      </span>
                      <span className="font-bold tabular-nums text-emerald-700">
                        {formatCurrency(calcResult.internal.netProfit)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      <Lock className="mr-1 inline h-3 w-3" />
                      Internal costs &amp; profit are never sent to the customer-facing preview.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-md border border-border bg-slate-50/70 p-3">
                      <p className="text-[10px] font-semibold uppercase text-primary">
                        PV Holidays &amp; Trips
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">
                        {selectedCustomer?.name || 'Customer'} · {destination || 'Destination'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {totalTravellers} Travellers · {optionLabel}
                      </p>
                    </div>

                    <ul className="space-y-1.5">
                      {calcResult.customer.items.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-[11px] text-slate-700">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                          <span>{item.description}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="space-y-1.5 border-t border-border pt-2.5">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Package Subtotal</span>
                        <span className="tabular-nums">
                          {formatCurrency(calcResult.customer.sellingSubtotal)}
                        </span>
                      </div>
                      {calcResult.customer.discountAmount > 0 && (
                        <div className="flex justify-between">
                          <span className="text-emerald-700">Discount</span>
                          <span className="tabular-nums text-emerald-700">
                            − {formatCurrency(calcResult.customer.discountAmount)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Taxes &amp; GST</span>
                        <span className="tabular-nums">
                          {formatCurrency(calcResult.customer.taxAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-900 pt-2 text-sm font-bold text-foreground">
                        <span>Total Package Cost</span>
                        <span className="tabular-nums text-primary">
                          {formatCurrency(calcResult.customer.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  className="mt-2 w-full"
                  disabled={saving || calcLoading || Boolean(calcError)}
                  onClick={handleSave}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  {saving ? 'Saving Quotation…' : 'Save & Open Preview'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Confirm Line-Item Removal */}
      <Dialog
        open={Boolean(confirmRemoveId)}
        onClose={() => setConfirmRemoveId(null)}
        title="Remove Service Item?"
        description="This item will be removed from the quotation draft."
        maxWidth="max-w-sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmRemoveId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={removeItemConfirmed}>
              Remove Item
            </Button>
          </>
        }
      >
        <p className="text-xs text-muted-foreground">
          The pricing summary will automatically recalculate on the backend after removal.
        </p>
      </Dialog>
    </div>
  );
}
